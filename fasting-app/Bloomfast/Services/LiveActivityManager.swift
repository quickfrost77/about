import Foundation
import ActivityKit

enum LiveActivityManager {
    static func start(record: FastRecord, planName: String) {
        guard ActivityAuthorizationInfo().areActivitiesEnabled else { return }
        endAll()
        let attributes = FastingActivityAttributes(planName: planName)
        let state = FastingActivityAttributes.ContentState(start: record.start, goal: record.goalDate)
        // Stale shortly after the goal so the Lock Screen doesn't show an old fast forever.
        let content = ActivityContent(state: state, staleDate: record.goalDate.addingTimeInterval(6 * 3600))
        _ = try? Activity.request(attributes: attributes, content: content)
    }

    static func endAll() {
        for activity in Activity<FastingActivityAttributes>.activities {
            Task { await activity.end(nil, dismissalPolicy: .immediate) }
        }
    }
}
