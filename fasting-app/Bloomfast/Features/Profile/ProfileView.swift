import SwiftUI
import StoreKit

struct ProfileView: View {
    @Environment(StoreManager.self) private var store
    @Environment(AppRouter.self) private var router
    @Environment(FastingController.self) private var controller
    @Environment(\.openURL) private var openURL

    @AppStorage(SettingsKey.weightUnit) private var unitRaw = WeightUnit.localeDefault.rawValue
    @AppStorage(SettingsKey.reminderEnabled) private var reminderEnabled = false
    @AppStorage(SettingsKey.reminderMinutes) private var reminderMinutes = 20 * 60
    @AppStorage(SettingsKey.stageAlertsEnabled) private var stageAlerts = true
    @AppStorage(SettingsKey.liveActivityEnabled) private var liveActivity = true
    @AppStorage(SettingsKey.healthSyncEnabled) private var healthSync = false
    @AppStorage(SettingsKey.hasOnboarded) private var hasOnboarded = true
    @AppStorage(SettingsKey.lifeStage) private var lifeStageRaw = LifeStage.notTracking.rawValue
    @AppStorage(SettingsKey.analyticsEnabled) private var analyticsEnabled = true
    @AppStorage(SettingsKey.hasHealthCaution) private var hasHealthCaution = false
    @AppStorage(SettingsKey.onboardingRestarted) private var onboardingRestarted = false

    @State private var showManageSubscriptions = false
    @State private var isRestoring = false
    @State private var restoreMessage: String?
    @State private var confirmRestart = false
    @State private var notificationsBlocked = false
    @State private var healthBlocked = false

    var body: some View {
        NavigationStack {
            Form {
                premiumSection

                Section {
                    NavigationLink {
                        CycleSettingsView()
                    } label: {
                        LabeledContent {
                            Text(LocalizedStringKey((LifeStage(rawValue: lifeStageRaw) ?? .notTracking).shortTitle))
                        } label: {
                            Label("Cycle & life stage", systemImage: "camera.macro")
                        }
                    }
                    Toggle(isOn: $hasHealthCaution) {
                        Label("A health condition applies to me", systemImage: "stethoscope")
                    }
                } header: {
                    Text("Your body")
                } footer: {
                    Text("For example pregnancy, diabetes or a history of eating disorders. Bloomfast then asks you to check with your doctor before fasts longer than 14 hours.")
                }

                Section("Reminders") {
                    Toggle("Daily start reminder", isOn: $reminderEnabled)
                        .onChange(of: reminderEnabled) { _, enabled in
                            Task {
                                if enabled, await NotificationManager.requestAuthorization() {
                                    NotificationManager.scheduleDailyReminder(minutesAfterMidnight: reminderMinutes)
                                } else {
                                    reminderEnabled = false
                                    NotificationManager.cancelDailyReminder()
                                    // Turned on, but iOS said no: she declined earlier, so explain where to change it.
                                    if enabled { notificationsBlocked = true }
                                }
                            }
                        }
                    if reminderEnabled {
                        DatePicker("Time", selection: reminderTime, displayedComponents: .hourAndMinute)
                    }
                    PremiumToggle(title: "Body-stage alerts", isOn: $stageAlerts, source: "stage_alerts")
                        .onChange(of: stageAlerts) { controller.applySettingsToActiveFast(isPremium: store.isPremium) }
                    PremiumToggle(title: "Lock Screen timer", isOn: $liveActivity, source: "live_activity")
                        .onChange(of: liveActivity) { controller.applySettingsToActiveFast(isPremium: store.isPremium) }
                }

                Section("Health") {
                    Picker("Weight unit", selection: $unitRaw) {
                        ForEach(WeightUnit.allCases) { Text($0.symbol).tag($0.rawValue) }
                    }
                    if HealthKitManager.shared.isAvailable {
                        PremiumToggle(title: "Sync weight with Apple Health", isOn: $healthSync, source: "health_sync")
                            .onChange(of: healthSync) { _, enabled in
                                // Stays on only if she allowed Bloomfast to save weight in Health.
                                if enabled {
                                    Task {
                                        let allowed = await HealthKitManager.shared.requestAuthorization()
                                        healthSync = allowed
                                        if !allowed { healthBlocked = true }
                                    }
                                }
                            }
                    }
                }

                Section {
                    Toggle("Share anonymous usage data", isOn: $analyticsEnabled)
                        .onChange(of: analyticsEnabled) { _, enabled in Analytics.setEnabled(enabled) }
                } header: {
                    Text("Privacy")
                } footer: {
                    Text("Counts like \"a fast was started\" help us improve Bloomfast. Never your health or cycle data, never linked to you, never used for ads.")
                }

                Section("Support") {
                    // Apple's in-app review prompt is rate-limited and may show nothing on a tap,
                    // so the button opens the App Store's review page instead.
                    if let url = AppConfig.writeReviewURL {
                        Link("Rate Bloomfast", destination: url)
                    }
                    Button("Contact support") {
                        if let url = URL(string: "mailto:\(AppConfig.supportEmail)") { openURL(url) }
                    }
                    Link("Privacy Policy", destination: AppConfig.privacyURL)
                    Link("Terms of Use", destination: AppConfig.termsURL)
                    Button("Restart onboarding") { confirmRestart = true }
                }

                Section {
                    Text("Bloomfast is a wellness app and does not provide medical advice. Consult a doctor before fasting if you have a medical condition, are pregnant or breastfeeding, are under 18, or have a history of eating disorders.")
                        .font(.footnote).foregroundStyle(.secondary)
                } footer: {
                    Text(versionString).frame(maxWidth: .infinity)
                }
            }
            .navigationTitle("Me")
            .manageSubscriptionsSheet(isPresented: $showManageSubscriptions)
            .confirmationDialog("Restart onboarding?", isPresented: $confirmRestart, titleVisibility: .visible) {
                Button("Restart") {
                    onboardingRestarted = true
                    hasOnboarded = false
                }
                Button("Cancel", role: .cancel) {}
            } message: {
                Text("Your fasts stay. You'll answer a few questions again and can pick a new plan.")
            }
            .alert("Notifications are off", isPresented: $notificationsBlocked) {
                Button("Open Settings") {
                    if let url = URL(string: UIApplication.openNotificationSettingsURLString) { openURL(url) }
                }
                Button("Cancel", role: .cancel) {}
            } message: {
                Text("To get reminders, allow notifications for Bloomfast in Settings.")
            }
            .alert("Apple Health access is off", isPresented: $healthBlocked) {
                Button("OK", role: .cancel) {}
            } message: {
                Text("To save your weight in Apple Health, open the Health app, tap your profile picture, then Apps → Bloomfast, and allow Weight.")
            }
            .alert("Restore purchases", isPresented: Binding(get: { restoreMessage != nil }, set: { if !$0 { restoreMessage = nil } })) {
                Button("OK", role: .cancel) {}
            } message: {
                Text(restoreMessage ?? "")
            }
        }
    }

    @ViewBuilder
    private var premiumSection: some View {
        Section {
            if store.isPremium {
                HStack {
                    Image(systemName: "crown.fill").foregroundStyle(Theme.premiumGradient).font(.title2)
                    VStack(alignment: .leading) {
                        Text("Bloomfast Premium").font(.headline)
                        Text("All features unlocked. Thank you!").font(.subheadline).foregroundStyle(.secondary)
                    }
                }
                if !store.purchasedProductIDs.contains(ProductID.lifetime) {
                    Button("Manage subscription") { showManageSubscriptions = true }
                }
            } else {
                Button { router.showPaywall(from: "profile") } label: {
                    HStack {
                        Image(systemName: "crown.fill").foregroundStyle(Theme.premiumGradient).font(.title2)
                        VStack(alignment: .leading) {
                            Text("Upgrade to Premium").font(.headline).foregroundStyle(.primary)
                            Text("Unlock every plan, insights and alerts.").font(.subheadline).foregroundStyle(.secondary)
                        }
                        Spacer()
                        Image(systemName: "chevron.right").foregroundStyle(.tertiary)
                    }
                }
                Button(isRestoring ? "Restoring…" : "Restore purchases") {
                    Task {
                        isRestoring = true
                        await store.restore()
                        isRestoring = false
                        restoreMessage = store.isPremium ? String(localized: "Your purchase has been restored. Welcome back!")
                                                         : String(localized: "No previous purchases were found for this Apple ID.")
                    }
                }
                .disabled(isRestoring)
            }
        }
    }

    private var reminderTime: Binding<Date> {
        Binding {
            Calendar.current.date(bySettingHour: reminderMinutes / 60, minute: reminderMinutes % 60, second: 0, of: Date()) ?? Date()
        } set: { date in
            let parts = Calendar.current.dateComponents([.hour, .minute], from: date)
            reminderMinutes = (parts.hour ?? 20) * 60 + (parts.minute ?? 0)
            NotificationManager.scheduleDailyReminder(minutesAfterMidnight: reminderMinutes)
        }
    }

    private var versionString: String {
        let version = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "1.0"
        let build = Bundle.main.infoDictionary?["CFBundleVersion"] as? String ?? "1"
        return "Bloomfast \(version) (\(build))"
    }
}
