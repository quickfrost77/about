import SwiftUI
import SwiftData
import StoreKit

struct TimerView: View {
    @Environment(FastingController.self) private var controller
    @Environment(StoreManager.self) private var store
    @Environment(AppRouter.self) private var router
    @Environment(\.requestReview) private var requestReview
    @AppStorage(SettingsKey.selectedPlanID) private var selectedPlanID = FastingPlan.defaultPlan.id
    @AppStorage(SettingsKey.lifeStage) private var lifeStageRaw = LifeStage.notTracking.rawValue
    @AppStorage(SettingsKey.lastPeriodStart) private var lastPeriodSeconds: Double = 0
    @AppStorage(SettingsKey.cycleLength) private var cycleLength = 28
    @AppStorage(SettingsKey.periodLength) private var periodLength = 5
    @AppStorage(SettingsKey.adaptToCycle) private var adaptToCycle = true
    @AppStorage(SettingsKey.suggestionOverrideDay) private var overrideDay = ""

    @Query(filter: #Predicate<FastSession> { $0.end != nil }, sort: \FastSession.start, order: .reverse)
    private var finished: [FastSession]

    @State private var showStartEditor = false
    @State private var confirmEndEarly = false
    @State private var showPeriodSheet = false
    @ScaledMetric(relativeTo: .largeTitle) private var clockSize: CGFloat = 46
    @ScaledMetric(relativeTo: .largeTitle) private var idleClockSize: CGFloat = 40

    private var plan: FastingPlan { FreeTier.effectivePlan(selectedID: selectedPlanID, isPremium: store.isPremium) }

    private var lifeStage: LifeStage { LifeStage(rawValue: lifeStageRaw) ?? .notTracking }

    private var cycle: CycleSettings {
        CycleSettings(lastPeriodStart: lastPeriodSeconds > 0 ? Date(timeIntervalSince1970: lastPeriodSeconds) : nil,
                      cycleLength: cycleLength, periodLength: periodLength)
    }

    /// Today's hormone-aware suggestion; nil when the user doesn't track her cycle or life stage.
    private func currentSuggestion(on date: Date) -> FastSuggestion? {
        guard adaptToCycle, lifeStage != .notTracking else { return nil }
        return HormoneAwareGuide.suggestion(stage: lifeStage, cycle: cycle, basePlan: plan, on: date)
    }

    private func usesSuggestion(_ suggestion: FastSuggestion?, on date: Date) -> Bool {
        suggestion?.isGentler == true && overrideDay != CycleProfile.dayKey(date)
    }

    /// The plan the Start button uses: the gentler suggestion unless she chose to keep her plan today.
    private func todaysPlan(on date: Date) -> FastingPlan {
        let suggestion = currentSuggestion(on: date)
        return usesSuggestion(suggestion, on: date) ? suggestion?.plan ?? plan : plan
    }

    private func startFast(at date: Date = Date()) {
        // No analytics here about the cycle suggestion: it only appears in certain cycle
        // phases, so even a count would hint at her cycle.
        controller.start(plan: todaysPlan(on: Date()), at: date, isPremium: store.isPremium)
    }

    var body: some View {
        NavigationStack {
            TimelineView(.periodic(from: .now, by: 1)) { context in
                GeometryReader { proxy in
                    // The ring takes at most ~40% of the visible height, so the stage card and the
                    // times fit on smaller iPhones too.
                    let ringSize = max(180, min(290, proxy.size.height * 0.42, proxy.size.width - 80))
                    ScrollView {
                        // The idle screen with a cycle suggestion is tighter so the forecast fits above the tab bar.
                        VStack(spacing: controller.activeFast == nil && currentSuggestion(on: context.date) != nil ? 18 : 24) {
                            if let fast = controller.activeFast {
                                activeContent(fast: fast.record, now: context.date, ringSize: ringSize)
                            } else {
                                idleContent(now: context.date, ringSize: ringSize)
                            }
                        }
                        .padding(20)
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    // The main action during a fast stays above the tab bar on every iPhone size.
                    if let fast = controller.activeFast {
                        endButton(fast: fast.record, now: context.date)
                    }
                }
            }
            .navigationTitle(controller.activeFast == nil ? Text("Ready to fast") : Text("Fasting"))
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    streakBadge
                }
            }
            .sheet(isPresented: Binding(get: { router.showPlans }, set: { router.showPlans = $0 }),
                   onDismiss: { router.showPendingPaywall() }) { PlansView() }
            .sheet(isPresented: $showStartEditor) {
                StartTimeEditor(initial: controller.activeFast?.start ?? Date(), isActive: controller.activeFast != nil) { date in
                    if controller.activeFast != nil {
                        controller.updateStart(date, isPremium: store.isPremium)
                    } else {
                        startFast(at: date)
                    }
                }
                .presentationDetents([.medium])
            }
            .sheet(isPresented: $showPeriodSheet) { PeriodDateSheet() }
            .sheet(item: Binding(get: { controller.justFinished }, set: { controller.justFinished = $0 })) { session in
                FastSummaryView(session: session) {
                    if controller.consumeReviewRequest() {
                        Analytics.log(.reviewRequested)
                        requestReview()
                    }
                }
                .presentationDetents([.large])
            }
            .confirmationDialog("End your fast early?", isPresented: $confirmEndEarly, titleVisibility: .visible) {
                // Ending early saves the fast, so it isn't styled as destructive; discarding is.
                Button("End fast") { controller.end() }
                Button("Discard this fast", role: .destructive) { controller.cancelActive() }
                Button("Keep going", role: .cancel) {}
            } message: {
                Text("You haven't reached your goal yet. Ending now still saves your progress.")
            }
        }
    }

    // MARK: Active fast

    @ViewBuilder
    private func activeContent(fast: FastRecord, now: Date, ringSize: CGFloat) -> some View {
        let progress = FastingEngine.progress(of: fast, now: now)
        let stage = FastingEngine.stage(of: fast, now: now)
        let reached = progress >= 1

        ZStack {
            ProgressRing(progress: progress)
            VStack(spacing: 6) {
                Text(reached ? "Goal reached" : "Elapsed")
                    .font(.subheadline.weight(.medium)).foregroundStyle(.secondary)
                Text(FastingEngine.clock(fast.duration(now: now)))
                    .font(.system(size: clockSize, weight: .bold, design: .rounded))
                    .monospacedDigit()
                    .lineLimit(1).minimumScaleFactor(0.5)
                    .contentTransition(.numericText())
                if reached {
                    Text("+\(FastingEngine.clock(fast.duration(now: now) - fast.goalDuration))")
                        .font(.headline).foregroundStyle(Theme.fastingGradient).monospacedDigit()
                } else {
                    Text("\(FastingEngine.clock(FastingEngine.remaining(of: fast, now: now))) left")
                        .font(.headline).foregroundStyle(.secondary).monospacedDigit()
                }
            }
            .padding(.horizontal, 30)
        }
        .frame(width: ringSize, height: ringSize)
        .padding(.top, 8)

        HStack {
            Button { showStartEditor = true } label: {
                timeColumn(title: "Started", date: fast.start, editable: true)
            }
            .buttonStyle(.plain)
            .accessibilityHint(Text("Edit start time"))
            Divider().frame(height: 36)
            timeColumn(title: "Goal", date: fast.goalDate, editable: false)
        }
        .card()

        StageCard(stage: stage, elapsedHours: fast.duration(now: now) / 3600)
    }

    private func endButton(fast: FastRecord, now: Date) -> some View {
        let reached = FastingEngine.progress(of: fast, now: now) >= 1
        return Button(reached ? "End fast" : "End fast early") {
            if reached { controller.end() } else { confirmEndEarly = true }
        }
        .buttonStyle(PrimaryButtonStyle(gradient: reached ? Theme.fastingGradient : Theme.eatingGradient))
        .padding(.horizontal, 20)
        .padding(.top, 8)
        .padding(.bottom, 8)
        .background(Color(.systemBackground))
    }

    // MARK: Idle

    @ViewBuilder
    private func idleContent(now: Date, ringSize: CGFloat) -> some View {
        let lastEnd = finished.first?.end
        let suggestion = currentSuggestion(on: now)
        let useSuggestion = usesSuggestion(suggestion, on: now)
        let today = useSuggestion ? suggestion?.plan ?? plan : plan
        let showForecast = suggestion != nil && lifeStage.tracksCycle && cycle.lastPeriodStart != nil
        let compact = suggestion != nil
        ZStack {
            ProgressRing(progress: 0, lineWidth: compact ? 16 : 22, gradient: Theme.eatingGradient, isActive: false)
            VStack(spacing: compact ? 4 : 6) {
                Image(systemName: "fork.knife").font(compact ? .title3 : .title2).foregroundStyle(Theme.eatingGradient)
                    .accessibilityHidden(true)
                if let lastEnd {
                    Text("Eating for").font(.subheadline).foregroundStyle(.secondary)
                    Text(FastingEngine.clock(now.timeIntervalSince(lastEnd)))
                        .font(.system(size: compact ? idleClockSize * 0.8 : idleClockSize, weight: .bold, design: .rounded)).monospacedDigit()
                        .lineLimit(1).minimumScaleFactor(0.6)
                } else {
                    Text("Your first fast").font(.title3.bold())
                }
            }
            .padding(.horizontal, compact ? 20 : 28)
        }
        .frame(width: compact ? 170 : ringSize, height: compact ? 170 : ringSize)
        .padding(.top, 8)

        if let suggestion {
            TodaySuggestionCard(suggestion: suggestion, basePlan: plan, stage: lifeStage, usingSuggestion: useSuggestion,
                                onKeepPlan: { overrideDay = CycleProfile.dayKey(now) },
                                onUseSuggestion: { overrideDay = "" },
                                onAddPeriod: { showPeriodSheet = true })
        }

        Button("Start \(today.name) fast") { startFast() }
            .buttonStyle(PrimaryButtonStyle())

        Button { showStartEditor = true } label: {
            Text("I started earlier")
                .frame(maxWidth: .infinity, minHeight: 44)
                .contentShape(Rectangle())
        }
        .font(.subheadline.weight(.medium))
        .foregroundStyle(.secondary)

        if showForecast {
            CycleForecastStrip(days: HormoneAwareGuide.forecast(stage: lifeStage, cycle: cycle, basePlan: plan, days: 7, from: now),
                               isLocked: !store.isPremium) {
                router.showPaywall(from: "cycle_forecast")
            }
        }

        Button { router.showPlans = true } label: {
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text("Your plan").font(.caption).foregroundStyle(.secondary)
                    Text(plan.name).font(.title2.bold())
                    Text(LocalizedStringKey(plan.summary)).font(.footnote).foregroundStyle(.secondary).multilineTextAlignment(.leading)
                }
                Spacer()
                Image(systemName: "chevron.right").foregroundStyle(.tertiary)
            }
            .card()
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("timer.planCard")

        if !store.isPremium && !showForecast {
            PremiumLockedCard(title: "Go further with Premium",
                              message: "Unlock your 7-day cycle forecast, period sync with Apple Health, longer plans and body-stage alerts.",
                              source: "timer_upsell")
        }
    }

    private var streakBadge: some View {
        let streak = FastingEngine.currentStreak(finished.map(\.record))
        return HStack(spacing: 4) {
            Image(systemName: "flame.fill")
            Text("\(streak)").monospacedDigit()
        }
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(streak > 0 ? AnyShapeStyle(Theme.fastingGradient) : AnyShapeStyle(.secondary))
            .accessibilityLabel(Text("Current streak: \(streak) days"))
    }

    /// "Started" (tappable, wrapped in a Button by the caller) or "Goal" (plain text, not a dimmed button).
    private func timeColumn(title: LocalizedStringKey, date: Date, editable: Bool) -> some View {
        VStack(spacing: 4) {
            HStack(spacing: 4) {
                Text(title).font(.caption).foregroundStyle(.secondary)
                if editable { Image(systemName: "pencil").font(.caption2).foregroundStyle(.secondary).accessibilityHidden(true) }
            }
            Text(date.formatted(.dateTime.weekday(.abbreviated).hour().minute())).font(.headline)
        }
        .frame(maxWidth: .infinity, minHeight: 44)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }
}

struct StageCard: View {
    let stage: FastingStage
    let elapsedHours: Double

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Image(systemName: stage.symbol).font(.title2).foregroundStyle(Theme.fastingGradient)
                VStack(alignment: .leading) {
                    Text("Body stage").font(.caption).foregroundStyle(.secondary)
                    Text(LocalizedStringKey(stage.title)).font(.headline)
                }
            }
            Text(LocalizedStringKey(stage.detail)).font(.subheadline).foregroundStyle(.secondary)
            if let next = stage.next {
                let hours = max(0, next.startHour - elapsedHours)
                ProgressView(value: (elapsedHours - stage.startHour) / (next.startHour - stage.startHour)) {
                    Text("Next: \(Text(LocalizedStringKey(next.title))) in \(hours.formatted(.number.precision(.fractionLength(0...1))))h")
                        .font(.caption).foregroundStyle(.secondary)
                }
                .tint(Theme.accent)
            }
        }
        .card()
    }
}

private struct StartTimeEditor: View {
    let initial: Date
    let isActive: Bool
    let onSave: (Date) -> Void
    @State private var date: Date
    @Environment(\.dismiss) private var dismiss

    init(initial: Date, isActive: Bool, onSave: @escaping (Date) -> Void) {
        self.initial = initial
        self.isActive = isActive
        self.onSave = onSave
        _date = State(initialValue: initial)
    }

    var body: some View {
        NavigationStack {
            Form {
                DatePicker("Started at", selection: $date, in: Date().addingTimeInterval(-72 * 3600)...Date())
                    .datePickerStyle(.graphical)
            }
            .navigationTitle(isActive ? Text("Edit start time") : Text("Start earlier"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button(isActive ? "Save" : "Start") { onSave(date); dismiss() }
                }
            }
        }
    }
}

struct FastSummaryView: View {
    @Bindable var session: FastSession
    let onDone: () -> Void
    @Environment(\.dismiss) private var dismiss
    @Environment(\.modelContext) private var context

    @ScaledMetric(relativeTo: .largeTitle) private var clockSize: CGFloat = 44

    var body: some View {
        let record = session.record
        ScrollView {
        VStack(spacing: 20) {
            Image(systemName: record.reachedGoal ? "trophy.fill" : "checkmark.circle.fill")
                .font(.system(size: 64))
                .accessibilityHidden(true)
                .foregroundStyle(record.reachedGoal ? AnyShapeStyle(Theme.premiumGradient) : AnyShapeStyle(Theme.eatingGradient))
                .padding(.top, 32)
            Text(record.reachedGoal ? "Goal reached!" : "Fast saved").font(.largeTitle.bold())
            Text(FastingEngine.clock(record.duration())).font(.system(size: clockSize, weight: .bold, design: .rounded)).monospacedDigit()
                .lineLimit(1).minimumScaleFactor(0.5)
            Text(record.reachedGoal ? "Great work. Break your fast gently with protein and vegetables."
                                    : "Every fast counts. Try a slightly shorter goal next time if this felt hard.")
                .multilineTextAlignment(.center).foregroundStyle(.secondary)

            VStack(spacing: 10) {
                Text("How do you feel?").font(.headline)
                HStack(spacing: 14) {
                    ForEach(1...5, id: \.self) { value in
                        Button {
                            session.feeling = value
                            try? context.save()
                        } label: {
                            Text(["😣", "😕", "😐", "🙂", "😄"][value - 1])
                                .font(.system(size: 36))
                                .opacity(session.feeling == nil || session.feeling == value ? 1 : 0.35)
                        }
                        .accessibilityLabel(Text("Feeling \(value) of 5"))
                        .accessibilityAddTraits(session.feeling == value ? .isSelected : [])
                    }
                }
            }
            .frame(maxWidth: .infinity)
            .card()
        }
        .padding(24)
        }
        .scrollBounceBehavior(.basedOnSize)
        .safeAreaInset(edge: .bottom) {
            Button("Done") { dismiss(); onDone() }
                .buttonStyle(PrimaryButtonStyle())
                .padding(.horizontal, 24)
                .padding(.vertical, 8)
                .background(Color(.systemBackground))
        }
    }
}
