import Foundation
import os
import TelemetryDeck

/// Privacy-friendly product analytics via TelemetryDeck (anonymous, no tracking,
/// GDPR-compliant without a consent banner). Users can switch it off in Me →
/// Privacy. Rules for call sites:
/// - Never pass health data (weights, fast lengths, cycle dates, life stage answers),
///   or anything that hints at them (such as events that only fire in one cycle phase).
/// - Event names describe funnel steps; parameters are coarse labels only.
enum Analytics {
    enum Event: String {
        case onboardingStarted, onboardingCompleted
        case paywallShown, paywallDismissed
        case purchaseStarted, purchaseCompleted, purchasePending, purchaseCancelled, productsFailed, restoreTapped
        case fastStarted, fastEnded, fastGoalReached
        case reviewRequested
        /// Onboarding screen views, to see where people drop off. Step names only, never answers.
        case onboardingStep
    }

    private static let logger = Logger(subsystem: "app.bloomfast", category: "analytics")
    private static var isConfigured = false

    static var isEnabled: Bool {
        UserDefaults.standard.object(forKey: SettingsKey.analyticsEnabled) as? Bool ?? true
    }

    /// Call once at launch. Does nothing until a TelemetryDeck App ID is set in AppConfig.
    static func configure() {
        guard !isConfigured, isEnabled, !AppConfig.telemetryDeckAppID.isEmpty else { return }
        #if DEBUG
        if ScreenshotMode.isActive { return }
        #endif
        let config = TelemetryDeck.Config(appID: AppConfig.telemetryDeckAppID)
        config.defaultSignalPrefix = "Bloomfast."
        TelemetryDeck.initialize(config: config)
        isConfigured = true
    }

    static func setEnabled(_ enabled: Bool) {
        UserDefaults.standard.set(enabled, forKey: SettingsKey.analyticsEnabled)
        if enabled {
            configure()
        } else if isConfigured {
            TelemetryDeck.terminate()
            isConfigured = false
        }
    }

    static func log(_ event: Event, _ parameters: [String: String] = [:]) {
        logger.info("\(event.rawValue, privacy: .public) \(parameters.description, privacy: .public)")
        guard isConfigured, isEnabled else { return }
        TelemetryDeck.signal(event.rawValue, parameters: parameters)
    }
}
