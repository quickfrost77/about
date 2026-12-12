import Foundation
import os

/// Minimal, privacy-friendly analytics seam. Events go to the unified log today;
/// plug in TelemetryDeck, RevenueCat or Firebase in `send` without touching call
/// sites. Never pass health data (weights, fast lengths) as parameters.
enum Analytics {
    enum Event: String {
        case onboardingStarted, onboardingCompleted
        case paywallShown, paywallDismissed
        case purchaseStarted, purchaseCompleted, purchaseCancelled, productsFailed, restoreTapped
        case fastStarted, fastEnded, fastGoalReached
        case reviewRequested
    }

    private static let logger = Logger(subsystem: "app.fastwell", category: "analytics")

    static func log(_ event: Event, _ parameters: [String: String] = [:]) {
        logger.info("\(event.rawValue, privacy: .public) \(parameters.description, privacy: .public)")
        send(event, parameters)
    }

    private static func send(_ event: Event, _ parameters: [String: String]) {
        // Integrate your analytics provider here.
    }
}
