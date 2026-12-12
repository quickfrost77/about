import SwiftUI

/// Quiz-style onboarding. Personalised questions raise trial starts because the
/// paywall arrives after the user has invested in a plan made "for them".
struct OnboardingView: View {
    enum Step: Int, CaseIterable { case welcome, lifeStage, cycle, goal, experience, safety, plan, reminders, paywall }

    @Environment(StoreManager.self) private var store
    @Environment(FastingController.self) private var controller
    @Environment(AppRouter.self) private var router
    @AppStorage(SettingsKey.hasOnboarded) private var hasOnboarded = false
    @AppStorage(SettingsKey.selectedPlanID) private var selectedPlanID = FastingPlan.defaultPlan.id
    @AppStorage(SettingsKey.goal) private var storedGoal = FastingGoal.loseWeight.rawValue
    @AppStorage(SettingsKey.experience) private var storedExperience = FastingExperience.new.rawValue
    @AppStorage(SettingsKey.hasHealthCaution) private var hasHealthCaution = false
    @AppStorage(SettingsKey.reminderEnabled) private var reminderEnabled = false
    @AppStorage(SettingsKey.reminderMinutes) private var reminderMinutes = 20 * 60
    @AppStorage(SettingsKey.lifeStage) private var storedLifeStage = LifeStage.notTracking.rawValue
    @AppStorage(SettingsKey.lastPeriodStart) private var lastPeriodSeconds: Double = 0
    @AppStorage(SettingsKey.cycleLength) private var cycleLength = 28

    @State private var step: Step = Self.initialStep
    @State private var goal: FastingGoal? = Self.initialStep == .welcome ? nil : .loseWeight
    @State private var experience: FastingExperience? = Self.initialStep == .welcome ? nil : FastingExperience.some
    @State private var lifeStage: LifeStage? = Self.initialStep == .welcome ? nil : .cycling
    @State private var periodDate = Calendar.current.date(byAdding: .day, value: -10, to: Date()) ?? Date()

    private static var initialStep: Step {
        #if DEBUG
        return ScreenshotMode.onboardingStep ?? .welcome
        #else
        return .welcome
        #endif
    }
    @State private var cautions: Set<HealthCaution> = []

    private var recommended: FastingPlan {
        PlanRecommender.recommend(goal: goal ?? .loseWeight, experience: experience ?? .new, cautions: cautions,
                                  lifeStage: lifeStage ?? .notTracking)
    }

    var body: some View {
        VStack(spacing: 0) {
            if step != .welcome && step != .paywall {
                HStack(spacing: 12) {
                    Button { back() } label: {
                        Image(systemName: "chevron.left")
                            .font(.body.weight(.semibold))
                            .frame(width: 44, height: 44)
                            .contentShape(Rectangle())
                    }
                    .accessibilityLabel(Text("Back"))
                    .accessibilityIdentifier("onboarding.back")
                    ProgressView(value: Double(step.rawValue), total: Double(Step.paywall.rawValue))
                        .tint(Theme.accent)
                }
                .padding(.leading, 12)
                .padding(.trailing, 24)
                .padding(.top, 4)
            }
            Group {
                switch step {
                case .welcome: welcome
                case .lifeStage: lifeStageStep
                case .cycle: cycleStep
                case .goal: goalStep
                case .experience: experienceStep
                case .safety: safetyStep
                case .plan: planStep
                case .reminders: remindersStep
                case .paywall:
                    PaywallView(source: "onboarding") { finish() }
                }
            }
            .transition(.asymmetric(insertion: .move(edge: .trailing).combined(with: .opacity), removal: .opacity))
        }
        .animation(.easeInOut(duration: 0.25), value: step)
        .interactiveDismissDisabled()
        .onAppear { Analytics.log(.onboardingStarted) }
    }

    // MARK: Steps

    private var welcome: some View {
        VStack(spacing: 24) {
            Spacer()
            ZStack {
                ProgressRing(progress: 0.7, lineWidth: 26).frame(width: 180, height: 180)
                Image(systemName: "camera.macro").font(.system(size: 60)).foregroundStyle(Theme.fastingGradient)
            }
            Text("Fasting designed around a woman's body").font(.largeTitle.bold()).multilineTextAlignment(.center)
            Text("Gentle plans that adapt to your cycle, perimenopause or menopause, with a timer and progress you can see.")
                .font(.title3).foregroundStyle(.secondary).multilineTextAlignment(.center)
            Spacer()
            Button("Get started") { next() }.buttonStyle(PrimaryButtonStyle())
            Text("Bloomfast is for healthy adults and doesn't replace medical advice.")
                .font(.caption).foregroundStyle(.secondary).multilineTextAlignment(.center)
        }
        .padding(24)
    }

    private var lifeStageStep: some View {
        question("Where are you in life right now?", subtitle: "Hormones change how fasting feels. Your answer stays on this device.") {
            ForEach(LifeStage.allCases) { option in
                ChoiceRow(title: LocalizedStringKey(option.title), symbol: option.symbol, isSelected: lifeStage == option) {
                    lifeStage = option
                    storedLifeStage = option.rawValue
                }
            }
        } canContinue: { lifeStage != nil }
    }

    private var cycleStep: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("When did your last period start?").font(.largeTitle.bold()).padding(.top, 8)
            Text("We use it to estimate your cycle phase and suggest gentler fasts on harder days.")
                .foregroundStyle(.secondary)
            ScrollView {
                VStack(spacing: 12) {
                    DatePicker("First day of your last period", selection: $periodDate,
                               in: Date().addingTimeInterval(-90 * 86_400)...Date(), displayedComponents: .date)
                        .card()
                    Stepper("Cycle length: \(cycleLength) days", value: $cycleLength, in: 21...40)
                        .card()
                    Text("Not sure? 28 days is a good place to start. You can change it any time in Me.")
                        .font(.footnote).foregroundStyle(.secondary)
                }
            }
            Button("Continue") {
                lastPeriodSeconds = Calendar.current.startOfDay(for: periodDate).timeIntervalSince1970
                next()
            }
            .buttonStyle(PrimaryButtonStyle())
            Button("I don't remember") { next() }
                .frame(maxWidth: .infinity)
                .foregroundStyle(.secondary)
        }
        .padding(24)
    }

    private var goalStep: some View {
        question("What's your main goal?") {
            ForEach(FastingGoal.allCases) { option in
                ChoiceRow(title: LocalizedStringKey(option.title), symbol: option.symbol, isSelected: goal == option) {
                    goal = option
                    storedGoal = option.rawValue
                }
            }
        } canContinue: { goal != nil }
    }

    private var experienceStep: some View {
        question("How familiar are you with fasting?") {
            ForEach(FastingExperience.allCases) { option in
                ChoiceRow(title: LocalizedStringKey(option.title), symbol: nil, isSelected: experience == option) {
                    experience = option
                    storedExperience = option.rawValue
                }
            }
        } canContinue: { experience != nil }
    }

    private var safetyStep: some View {
        question("Does any of this apply to you?", subtitle: "Select all that apply. Your answers stay on this device.") {
            ForEach(HealthCaution.allCases) { option in
                ChoiceRow(title: LocalizedStringKey(option.title), symbol: nil, isSelected: cautions.contains(option), multiSelect: true) {
                    if cautions.contains(option) { cautions.remove(option) } else { cautions.insert(option) }
                }
            }
            if !cautions.isEmpty {
                Label("Please talk to your doctor before fasting. We'll start you on the gentlest plan.", systemImage: "stethoscope")
                    .font(.footnote)
                    .foregroundStyle(.orange)
                    .padding(.top, 4)
            }
        } canContinue: { true }
    }

    private var planStep: some View {
        VStack(spacing: 20) {
            Spacer()
            Text("Your recommended plan").font(.title2.weight(.semibold)).foregroundStyle(.secondary)
            Text(recommended.name).font(.system(size: 72, weight: .bold, design: .rounded)).foregroundStyle(Theme.fastingGradient)
            Text(LocalizedStringKey(recommended.summary)).font(.title3).multilineTextAlignment(.center)
            HStack(spacing: 24) {
                stat(value: recommended.fastingHours.hoursLabel, label: "fasting")
                if recommended.eatingHours > 0 { stat(value: recommended.eatingHours.hoursLabel, label: "eating") }
                stat(value: String(localized: String.LocalizationValue(recommended.difficulty.label)), label: "level")
            }
            .card()
            if recommended.isPremium && !store.isPremium {
                Label("\(recommended.name) is part of Premium. You can start with \(FastingPlan.defaultPlan.name) for free.",
                      systemImage: "crown")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .multilineTextAlignment(.leading)
            }
            if let note = adaptationNote {
                Label(note, systemImage: "sparkles")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .multilineTextAlignment(.leading)
            }
            Spacer()
            Button("Use this plan") {
                selectedPlanID = recommended.id
                hasHealthCaution = !cautions.isEmpty
                next()
            }
            .buttonStyle(PrimaryButtonStyle())
        }
        .padding(24)
    }

    private var remindersStep: some View {
        VStack(spacing: 20) {
            Spacer()
            Image(systemName: "bell.badge.fill").font(.system(size: 60)).foregroundStyle(Theme.fastingGradient)
            Text("Stay on track with reminders").font(.title.bold()).multilineTextAlignment(.center)
            Text("We'll tell you when your fast is complete and remind you when it's time to start.")
                .foregroundStyle(.secondary).multilineTextAlignment(.center)
            DatePicker("Start my fast at", selection: reminderTime, displayedComponents: .hourAndMinute)
                .card()
            Spacer()
            Button("Turn on reminders") {
                Task {
                    let granted = await NotificationManager.requestAuthorization()
                    reminderEnabled = granted
                    if granted { NotificationManager.scheduleDailyReminder(minutesAfterMidnight: reminderMinutes) }
                    next()
                }
            }
            .buttonStyle(PrimaryButtonStyle())
            Button("Not now") { next() }.foregroundStyle(.secondary)
        }
        .padding(24)
    }

    // MARK: Helpers

    private var adaptationNote: LocalizedStringKey? {
        switch lifeStage ?? .notTracking {
        case .cycling: "On days many women find harder, like your period or the week before, we'll suggest a gentler fast."
        case .perimenopause: "We keep daily fasts to 16 hours or less in perimenopause, when long fasts are often harder."
        case .menopause: "We'll pair your fasts with protein and strength tips for after menopause."
        case .irregular: "Shorten your fast whenever your body asks. It still counts."
        case .notTracking: nil
        }
    }

    private var reminderTime: Binding<Date> {
        Binding {
            Calendar.current.date(bySettingHour: reminderMinutes / 60, minute: reminderMinutes % 60, second: 0, of: Date()) ?? Date()
        } set: { date in
            let parts = Calendar.current.dateComponents([.hour, .minute], from: date)
            reminderMinutes = (parts.hour ?? 20) * 60 + (parts.minute ?? 0)
        }
    }

    private func stat(value: String, label: LocalizedStringKey) -> some View {
        VStack(spacing: 4) {
            Text(value).font(.title3.bold()).lineLimit(1).minimumScaleFactor(0.6)
            Text(label).font(.caption).foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity)
    }

    private func question<Content: View>(_ title: LocalizedStringKey, subtitle: LocalizedStringKey? = nil,
                                         @ViewBuilder content: () -> Content, canContinue: () -> Bool) -> some View {
        VStack(alignment: .leading, spacing: 16) {
            Text(title).font(.largeTitle.bold()).padding(.top, 8)
            if let subtitle { Text(subtitle).foregroundStyle(.secondary) }
            ScrollView { VStack(spacing: 12) { content() } }
            Button("Continue") { next() }
                .buttonStyle(PrimaryButtonStyle())
                .disabled(!canContinue())
                .opacity(canContinue() ? 1 : 0.4)
        }
        .padding(24)
    }

    private func next() {
        guard var nextStep = Step(rawValue: step.rawValue + 1) else { return finish() }
        // Only people with a regular cycle are asked for period dates.
        if nextStep == .cycle && lifeStage?.tracksCycle != true { nextStep = .goal }
        // Someone who already pays (e.g. restarting onboarding) never sees the paywall again.
        if nextStep == .paywall && store.isPremium { return finish() }
        step = nextStep
    }

    private func back() {
        guard var previous = Step(rawValue: step.rawValue - 1) else { return }
        if previous == .cycle && lifeStage?.tracksCycle != true { previous = .lifeStage }
        step = previous
    }

    private func finish() {
        // Life stage is health-adjacent, so it is not sent to analytics.
        Analytics.log(.onboardingCompleted, ["goal": storedGoal, "plan": selectedPlanID])
        hasOnboarded = true
        // Land on the Timer, even when onboarding was restarted from Me.
        router.selectedTab = .timer
        controller.publishSharedState(isPremium: store.isPremium)
    }
}

private struct ChoiceRow: View {
    let title: LocalizedStringKey
    let symbol: String?
    let isSelected: Bool
    var multiSelect = false
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 14) {
                if let symbol {
                    Image(systemName: symbol).font(.title3).frame(width: 28).foregroundStyle(Theme.fastingGradient)
                }
                Text(title).font(.body.weight(.medium)).foregroundStyle(.primary).multilineTextAlignment(.leading)
                Spacer()
                Image(systemName: isSelected ? (multiSelect ? "checkmark.square.fill" : "checkmark.circle.fill") : (multiSelect ? "square" : "circle"))
                    .font(.title3)
                    .foregroundStyle(isSelected ? AnyShapeStyle(Theme.fastingGradient) : AnyShapeStyle(.tertiary))
            }
            .padding()
            .background(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .fill(Color(.secondarySystemBackground))
            )
            .overlay(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .strokeBorder(isSelected ? AnyShapeStyle(Theme.fastingGradient) : AnyShapeStyle(.clear), lineWidth: 2)
            )
        }
        .buttonStyle(.plain)
        // Read the choice once, without the decorative symbol and check-mark names.
        .accessibilityLabel(Text(title))
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }
}
