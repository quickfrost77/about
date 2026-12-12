import Foundation

/// Keys for @AppStorage values, kept in one place to avoid typos.
enum SettingsKey {
    static let hasOnboarded = "hasOnboarded"
    static let selectedPlanID = "selectedPlanID"
    static let goal = "goal"
    static let experience = "experience"
    static let hasHealthCaution = "hasHealthCaution"
    static let weightUnit = "weightUnit"
    static let reminderEnabled = "reminderEnabled"
    static let reminderMinutes = "reminderMinutes" // minutes after midnight
    static let stageAlertsEnabled = "stageAlertsEnabled"
    static let liveActivityEnabled = "liveActivityEnabled"
    static let healthSyncEnabled = "healthSyncEnabled"
    static let completedFastCount = "completedFastCount"
}

enum AppConfig {
    /// Must match the App Group in both targets' entitlements and project.yml.
    static let appGroup = "group.app.fastwell"
    static let supportEmail = "support@fastwell.app"
    static let privacyURL = URL(string: "https://quickfrost77.github.io/about/fasting-app/legal/privacy.html")!
    static let termsURL = URL(string: "https://quickfrost77.github.io/about/fasting-app/legal/terms.html")!
    /// Apple's standard EULA; replace with termsURL if you upload custom terms.
    static let appleEULA = URL(string: "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/")!

    static var sharedDefaults: UserDefaults { UserDefaults(suiteName: appGroup) ?? .standard }
}
