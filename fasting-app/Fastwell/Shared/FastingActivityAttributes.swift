import Foundation
#if canImport(ActivityKit)
import ActivityKit

/// Shared between the app (which starts the Live Activity) and the widget
/// extension (which renders it). Compiled into both targets.
struct FastingActivityAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var start: Date
        var goal: Date
    }

    var planName: String
}
#endif
