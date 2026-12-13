import Foundation

/// Keys for @AppStorage values, kept in one place to avoid typos.
enum SettingsKey {
    static let hasOnboarded = "hasOnboarded"
    static let selectedPlanID = "selectedPlanID"
    static let goal = "goal"
    static let experience = "experience"
    static let hasHealthCaution = "hasHealthCaution"
    static let onboardingRestarted = "onboardingRestarted"
    /// A Premium plan she tapped before buying; applied if the purchase goes through.
    static let planAwaitingPurchase = "planAwaitingPurchase"
    static let weightUnit = "weightUnit"
    static let reminderEnabled = "reminderEnabled"
    static let reminderMinutes = "reminderMinutes" // minutes after midnight
    static let stageAlertsEnabled = "stageAlertsEnabled"
    static let liveActivityEnabled = "liveActivityEnabled"
    static let healthSyncEnabled = "healthSyncEnabled"
    static let completedFastCount = "completedFastCount"
    static let analyticsEnabled = "analyticsEnabled"
    // Cycle and life stage
    static let lifeStage = "lifeStage"
    static let lastPeriodStart = "lastPeriodStart" // seconds since 1970; 0 = unknown
    static let cycleLength = "cycleLength"
    static let periodLength = "periodLength"
    static let adaptToCycle = "adaptToCycle"
    static let cycleHealthSync = "cycleHealthSync"
    /// ISO day ("2026-03-14") on which the user chose their own plan over the suggestion.
    static let suggestionOverrideDay = "suggestionOverrideDay"
}

enum AppConfig {
    /// Must match the App Group in both targets' entitlements and project.yml.
    static let appGroup = "group.app.bloomfast"
    static let supportEmail = "support@bloomfast.app"
    /// The numeric App Store ID (App Store Connect → App Information → Apple ID).
    /// Empty until the app record exists; "Rate Bloomfast" stays hidden until then.
    static let appStoreID = ""
    static let privacyURL = URL(string: "https://quickfrost77.github.io/about/fasting-app/legal/privacy.html")!
    static let termsURL = URL(string: "https://quickfrost77.github.io/about/fasting-app/legal/terms.html")!
    /// Apple's standard EULA, linked from our terms page.
    static let appleEULA = URL(string: "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/")!
    /// TelemetryDeck App ID (free tier covers launch volumes). Empty = analytics off.
    /// Create the app at dashboard.telemetrydeck.com and paste its ID here.
    static let telemetryDeckAppID = ""

    static var writeReviewURL: URL? {
        appStoreID.isEmpty ? nil : URL(string: "https://apps.apple.com/app/id\(appStoreID)?action=write-review")
    }

    static var sharedDefaults: UserDefaults { UserDefaults(suiteName: appGroup) ?? .standard }
}

/// Reads and writes the user's cycle profile from UserDefaults (on-device only).
enum CycleProfile {
    static var lifeStage: LifeStage {
        get { LifeStage(rawValue: UserDefaults.standard.string(forKey: SettingsKey.lifeStage) ?? "") ?? .notTracking }
        set { UserDefaults.standard.set(newValue.rawValue, forKey: SettingsKey.lifeStage) }
    }

    static var settings: CycleSettings {
        get {
            let defaults = UserDefaults.standard
            let seconds = defaults.double(forKey: SettingsKey.lastPeriodStart)
            return CycleSettings(lastPeriodStart: seconds > 0 ? Date(timeIntervalSince1970: seconds) : nil,
                                 cycleLength: defaults.object(forKey: SettingsKey.cycleLength) as? Int ?? 28,
                                 periodLength: defaults.object(forKey: SettingsKey.periodLength) as? Int ?? 5)
        }
        set {
            let defaults = UserDefaults.standard
            defaults.set(newValue.lastPeriodStart?.timeIntervalSince1970 ?? 0, forKey: SettingsKey.lastPeriodStart)
            defaults.set(newValue.cycleLength, forKey: SettingsKey.cycleLength)
            defaults.set(newValue.periodLength, forKey: SettingsKey.periodLength)
        }
    }

    static var adaptToCycle: Bool {
        UserDefaults.standard.object(forKey: SettingsKey.adaptToCycle) as? Bool ?? true
    }

    static func dayKey(_ date: Date) -> String {
        date.formatted(Date.ISO8601FormatStyle(timeZone: .current).year().month().day())
    }

    /// Today's suggestion, or nil when adaptation is off.
    static func suggestion(basePlan: FastingPlan, on date: Date = Date()) -> FastSuggestion? {
        guard adaptToCycle, lifeStage != .notTracking else { return nil }
        return HormoneAwareGuide.suggestion(stage: lifeStage, cycle: settings, basePlan: basePlan, on: date)
    }
}

/// Pulls period dates from Apple Health (Premium, opt-in). Data stays on device.
enum CycleSync {
    @MainActor
    static func run() async {
        guard UserDefaults.standard.bool(forKey: SettingsKey.cycleHealthSync),
              let latest = await HealthKitManager.shared.latestCycle() else { return }
        var settings = CycleProfile.settings
        // Never replace a newer date she entered herself with an older one from Health.
        if let current = settings.lastPeriodStart, latest.start < current { return }
        settings.lastPeriodStart = latest.start
        if let length = latest.averageLength { settings.cycleLength = length }
        CycleProfile.settings = settings
    }
}
