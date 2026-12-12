import SwiftUI
import StoreKit

struct ProfileView: View {
    @Environment(StoreManager.self) private var store
    @Environment(AppRouter.self) private var router
    @Environment(\.openURL) private var openURL
    @Environment(\.requestReview) private var requestReview

    @AppStorage(SettingsKey.weightUnit) private var unitRaw = WeightUnit.localeDefault.rawValue
    @AppStorage(SettingsKey.reminderEnabled) private var reminderEnabled = false
    @AppStorage(SettingsKey.reminderMinutes) private var reminderMinutes = 20 * 60
    @AppStorage(SettingsKey.stageAlertsEnabled) private var stageAlerts = false
    @AppStorage(SettingsKey.liveActivityEnabled) private var liveActivity = true
    @AppStorage(SettingsKey.healthSyncEnabled) private var healthSync = false
    @AppStorage(SettingsKey.hasOnboarded) private var hasOnboarded = true

    @State private var showManageSubscriptions = false
    @State private var isRestoring = false

    var body: some View {
        NavigationStack {
            Form {
                premiumSection

                Section("Reminders") {
                    Toggle("Daily start reminder", isOn: $reminderEnabled)
                        .onChange(of: reminderEnabled) { _, enabled in
                            Task {
                                if enabled, await NotificationManager.requestAuthorization() {
                                    NotificationManager.scheduleDailyReminder(minutesAfterMidnight: reminderMinutes)
                                } else {
                                    reminderEnabled = false
                                    NotificationManager.cancelDailyReminder()
                                }
                            }
                        }
                    if reminderEnabled {
                        DatePicker("Time", selection: reminderTime, displayedComponents: .hourAndMinute)
                    }
                    premiumToggle("Body-stage alerts", isOn: $stageAlerts, source: "stage_alerts")
                    premiumToggle("Lock Screen timer", isOn: $liveActivity, source: "live_activity")
                }

                Section("Health") {
                    Picker("Weight unit", selection: $unitRaw) {
                        ForEach(WeightUnit.allCases) { Text($0.symbol).tag($0.rawValue) }
                    }
                    if HealthKitManager.shared.isAvailable {
                        premiumToggle("Sync weight with Apple Health", isOn: $healthSync, source: "health_sync")
                            .onChange(of: healthSync) { _, enabled in
                                if enabled { Task { healthSync = await HealthKitManager.shared.requestAuthorization() } }
                            }
                    }
                }

                Section("Support") {
                    Button("Rate Fastwell") { requestReview() }
                    Button("Contact support") {
                        if let url = URL(string: "mailto:\(AppConfig.supportEmail)") { openURL(url) }
                    }
                    Link("Privacy Policy", destination: AppConfig.privacyURL)
                    Link("Terms of Use", destination: AppConfig.termsURL)
                    Button("Restart onboarding") { hasOnboarded = false }
                }

                Section {
                    Text("Fastwell is a wellness app and does not provide medical advice. Consult a doctor before fasting if you have a medical condition, are pregnant or breastfeeding, are under 18, or have a history of eating disorders.")
                        .font(.footnote).foregroundStyle(.secondary)
                } footer: {
                    Text(versionString).frame(maxWidth: .infinity)
                }
            }
            .navigationTitle("Me")
            .manageSubscriptionsSheet(isPresented: $showManageSubscriptions)
        }
    }

    @ViewBuilder
    private var premiumSection: some View {
        Section {
            if store.isPremium {
                HStack {
                    Image(systemName: "crown.fill").foregroundStyle(Theme.premiumGradient).font(.title2)
                    VStack(alignment: .leading) {
                        Text("Fastwell Premium").font(.headline)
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
                    }
                }
                .disabled(isRestoring)
            }
        }
    }

    private func premiumToggle(_ title: LocalizedStringKey, isOn: Binding<Bool>, source: String) -> some View {
        Toggle(isOn: Binding(get: { store.isPremium && isOn.wrappedValue }, set: { newValue in
            if store.isPremium { isOn.wrappedValue = newValue } else { router.showPaywall(from: source) }
        })) {
            HStack { Text(title); if !store.isPremium { PremiumBadge() } }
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
        return "Fastwell \(version) (\(build))"
    }
}
