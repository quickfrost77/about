import Foundation
import ActivityKit

enum LiveActivityManager {
    static func start(record: FastRecord, planName: String) {
        guard ActivityAuthorizationInfo().areActivitiesEnabled else { return }
        // Already showing this exact fast: leave it, so re-applying settings doesn't flicker.
        let current = Activity<FastingActivityAttributes>.activities
        if current.count == 1, let activity = current.first, activity.activityState == .active,
           activity.attributes.planName == planName,
           activity.content.state.start == record.start, activity.content.state.goal == record.goalDate {
            return
        }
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
