import SwiftUI

/// The idle Timer screen's "Today" card: cycle phase or life stage, a short
/// explanation and, on days many women find harder, a gentler fast than the plan.
struct TodaySuggestionCard: View {
    let suggestion: FastSuggestion
    let basePlan: FastingPlan
    let stage: LifeStage
    let usingSuggestion: Bool
    let onKeepPlan: () -> Void
    let onUseSuggestion: () -> Void
    let onAddPeriod: () -> Void

    private var tint: Color { suggestion.phase.map(Theme.color(for:)) ?? Theme.rose }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 12) {
                Image(systemName: suggestion.phase?.symbol ?? stage.symbol)
                    .font(.title3)
                    .foregroundStyle(.white)
                    .frame(width: 42, height: 42)
                    .background(tint.gradient, in: Circle())
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 2) {
                    if let cycleDay = suggestion.cycleDay {
                        Text("Today · Day \(cycleDay)").font(.caption).foregroundStyle(.secondary)
                    } else {
                        Text("Today").font(.caption).foregroundStyle(.secondary)
                    }
                    Text(LocalizedStringKey(suggestion.headline)).font(.headline)
                }
            }
            Text(LocalizedStringKey(suggestion.message))
                .font(.subheadline)
                .foregroundStyle(.secondary)
                .fixedSize(horizontal: false, vertical: true)

            if stage.tracksCycle && suggestion.phase == nil {
                Button(action: onAddPeriod) {
                    Label("Add period date", systemImage: "calendar.badge.plus").font(.subheadline.weight(.semibold))
                        .frame(minHeight: 44).contentShape(Rectangle())
                }
            } else if suggestion.isGentler {
                Divider()
                if usingSuggestion {
                    HStack {
                        // Text in the primary colour (the phase colours are too light for text in
                        // one appearance or the other); the phase colour stays on the icon.
                        Label {
                            Text("Suggested today: \(suggestion.plan.name)").foregroundStyle(.primary)
                        } icon: {
                            Image(systemName: "sparkles").foregroundStyle(tint)
                        }
                        .font(.subheadline.weight(.semibold))
                        Spacer()
                        Button(action: onKeepPlan) {
                            Text("Keep \(basePlan.name)").frame(minHeight: 44).contentShape(Rectangle())
                        }
                        .font(.subheadline.weight(.medium))
                    }
                } else {
                    HStack {
                        Text("Keeping \(basePlan.name) today").font(.subheadline).foregroundStyle(.secondary)
                        Spacer()
                        Button(action: onUseSuggestion) {
                            Text("Use \(suggestion.plan.name)").frame(minHeight: 44).contentShape(Rectangle())
                        }
                        .font(.subheadline.weight(.medium))
                    }
                }
            }
        }
        .card()
        .accessibilityElement(children: .contain)
    }
}

/// Premium: the next 7 days of suggested fasts, coloured by cycle phase.
struct CycleForecastStrip: View {
    let days: [(date: Date, suggestion: FastSuggestion)]
    let isLocked: Bool
    let onUnlock: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("Your next 7 days").font(.headline)
                Spacer()
                if isLocked { PremiumBadge() }
            }
            HStack(spacing: 4) {
                ForEach(Array(days.enumerated()), id: \.offset) { _, item in
                    VStack(spacing: 6) {
                        Text(item.date.formatted(.dateTime.weekday(.narrow))).font(.caption2).foregroundStyle(.secondary)
                        Text(item.date.formatted(.dateTime.day())).font(.subheadline.weight(.semibold))
                        Image(systemName: item.suggestion.phase?.symbol ?? "circle")
                            .font(.caption)
                            .foregroundStyle(.white)
                            .frame(width: 30, height: 30)
                            .background((item.suggestion.phase.map(Theme.color(for:)) ?? .gray).gradient, in: Circle())
                        Text(item.suggestion.plan.fastingHours.hoursLabel)
                            .font(.caption.weight(.semibold))
                            .monospacedDigit()
                    }
                    .frame(maxWidth: .infinity)
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel(Text(item.date, format: .dateTime.weekday(.wide).day()) + Text(verbatim: ": ")
                                        + Text(LocalizedStringKey(item.suggestion.headline)) + Text(verbatim: ", " + item.suggestion.plan.name))
                }
            }
            .blur(radius: isLocked ? 7 : 0)
            // The blur only hides it visually; VoiceOver must not read the locked days either.
            .accessibilityHidden(isLocked)
            .overlay {
                if isLocked {
                    Button(action: onUnlock) {
                        Label("Unlock your cycle forecast", systemImage: "lock.fill")
                            .font(.subheadline.weight(.semibold))
                            .padding(.horizontal, 16)
                            .padding(.vertical, 10)
                            .background(.regularMaterial, in: Capsule())
                    }
                    .buttonStyle(.plain)
                }
            }
            Text("Estimates only. Real cycles vary.")
                .font(.caption)
                .foregroundStyle(.secondary)
        }
        .card()
    }
}

/// Me → Cycle & life stage.
struct CycleSettingsView: View {
    @AppStorage(SettingsKey.lifeStage) private var lifeStageRaw = LifeStage.notTracking.rawValue
    @AppStorage(SettingsKey.lastPeriodStart) private var lastPeriodSeconds: Double = 0
    @AppStorage(SettingsKey.cycleLength) private var cycleLength = 28
    @AppStorage(SettingsKey.periodLength) private var periodLength = 5
    @AppStorage(SettingsKey.adaptToCycle) private var adaptToCycle = true
    @AppStorage(SettingsKey.cycleHealthSync) private var healthSync = false

    private var stage: LifeStage { LifeStage(rawValue: lifeStageRaw) ?? .notTracking }
    private var settings: CycleSettings {
        CycleSettings(lastPeriodStart: lastPeriodSeconds > 0 ? Date(timeIntervalSince1970: lastPeriodSeconds) : nil,
                      cycleLength: cycleLength, periodLength: periodLength)
    }

    var body: some View {
        Form {
            Section {
                Picker("Life stage", selection: $lifeStageRaw) {
                    ForEach(LifeStage.allCases) { stage in
                        Text(LocalizedStringKey(stage.shortTitle)).tag(stage.rawValue)
                    }
                }
                Toggle("Adapt fasts to my body", isOn: $adaptToCycle)
            } footer: {
                Text("On days many women find harder, Bloomfast suggests a gentler fast. It never suggests more than your plan.")
            }

            if stage.tracksCycle {
                Section("Cycle") {
                    if lastPeriodSeconds > 0 {
                        DatePicker("Last period started", selection: periodDate, in: ...Date(), displayedComponents: .date)
                    } else {
                        Button("Add last period date") { lastPeriodSeconds = Calendar.current.startOfDay(for: Date()).timeIntervalSince1970 }
                    }
                    Stepper("Cycle length: \(cycleLength) days", value: $cycleLength, in: 21...40)
                    Stepper("Period length: \(periodLength) days", value: $periodLength, in: 2...8)
                    if let phase = settings.phase(on: Date()), let next = settings.nextPeriodStart(after: Date()) {
                        LabeledContent {
                            Text(LocalizedStringKey(phase.title))
                        } label: {
                            Text("Today")
                        }
                        LabeledContent {
                            Text(next.formatted(date: .abbreviated, time: .omitted))
                        } label: {
                            Text("Next period (estimate)")
                        }
                    }
                }
                if HealthKitManager.shared.isAvailable {
                    Section {
                        PremiumToggle(title: "Sync period dates from Apple Health", isOn: $healthSync, source: "cycle_sync")
                            .onChange(of: healthSync) { _, enabled in
                                guard enabled else { return }
                                Task {
                                    healthSync = await HealthKitManager.shared.requestCycleAuthorization()
                                    await CycleSync.run()
                                }
                            }
                    } footer: {
                        Text("Reads the period days you log in Apple Health to keep your cycle up to date. Your cycle data never leaves this device.")
                    }
                }
            }

            Section {
                Text("Cycle estimates are for wellness only. They are not a method of contraception and do not diagnose any condition.")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }
        }
        .navigationTitle("Cycle & life stage")
        .navigationBarTitleDisplayMode(.inline)
    }

    private var periodDate: Binding<Date> {
        Binding {
            Date(timeIntervalSince1970: lastPeriodSeconds)
        } set: { date in
            lastPeriodSeconds = Calendar.current.startOfDay(for: date).timeIntervalSince1970
        }
    }
}

/// Quick entry from the Timer when a cycling user hasn't added a period date.
struct PeriodDateSheet: View {
    @AppStorage(SettingsKey.lastPeriodStart) private var lastPeriodSeconds: Double = 0
    @AppStorage(SettingsKey.cycleLength) private var cycleLength = 28
    @State private var date = Date()
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    DatePicker("First day of your last period", selection: $date,
                               in: Date().addingTimeInterval(-90 * 86_400)...Date(), displayedComponents: .date)
                        .datePickerStyle(.graphical)
                }
                Section {
                    Stepper("Cycle length: \(cycleLength) days", value: $cycleLength, in: 21...40)
                } footer: {
                    Text("Not sure? 28 days is a good place to start. You can change it any time in Me.")
                }
            }
            .navigationTitle("Last period")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") {
                        lastPeriodSeconds = Calendar.current.startOfDay(for: date).timeIntervalSince1970
                        dismiss()
                    }
                }
            }
        }
    }
}

/// A toggle that opens the paywall for free users instead of switching on.
struct PremiumToggle: View {
    @Environment(StoreManager.self) private var store
    @Environment(AppRouter.self) private var router
    let title: LocalizedStringKey
    @Binding var isOn: Bool
    let source: String

    var body: some View {
        Toggle(isOn: Binding(get: { store.isPremium && isOn }, set: { newValue in
            if store.isPremium { isOn = newValue } else { router.showPaywall(from: source) }
        })) {
            HStack {
                Text(title)
                if !store.isPremium { PremiumBadge() }
            }
        }
    }
}
