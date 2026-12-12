import Foundation
import SwiftData
import WidgetKit
import Observation

/// Starts and ends fasts and keeps every side effect in step: notifications,
/// Live Activity, the widget's shared state and the review prompt.
@MainActor
@Observable
final class FastingController {
    private let context: ModelContext
    private(set) var activeFast: FastSession?
    /// Set when a fast ends so the UI can show the summary sheet.
    var justFinished: FastSession?
    /// Set when the fast that just ended was the 3rd, 10th or 30th to reach its goal.
    private var reviewDue = false

    init(context: ModelContext) {
        self.context = context
        reloadActive()
    }

    func reloadActive() {
        var descriptor = FetchDescriptor<FastSession>(predicate: #Predicate { $0.end == nil },
                                                      sortBy: [SortDescriptor(\.start, order: .reverse)])
        descriptor.fetchLimit = 1
        activeFast = try? context.fetch(descriptor).first
    }

    /// Stage alerts are a headline Premium feature, so they default to on.
    static var stageAlertsOn: Bool {
        UserDefaults.standard.object(forKey: SettingsKey.stageAlertsEnabled) as? Bool ?? true
    }

    static var liveActivityOn: Bool {
        UserDefaults.standard.object(forKey: SettingsKey.liveActivityEnabled) as? Bool ?? true
    }

    func start(plan: FastingPlan, at start: Date = Date(), isPremium: Bool) {
        guard activeFast == nil else { return }
        let session = FastSession(start: min(start, Date()), goalHours: plan.fastingHours, planID: plan.id)
        context.insert(session)
        try? context.save()
        activeFast = session

        let record = session.record
        Task {
            // People who skipped reminders in onboarding still need the "goal reached" alert,
            // so ask here (only if never asked), then schedule once the answer is in.
            await NotificationManager.requestAuthorizationIfUndetermined()
            NotificationManager.scheduleFast(record, planName: plan.name, includeStages: isPremium && Self.stageAlertsOn)
        }
        if isPremium && Self.liveActivityOn {
            LiveActivityManager.start(record: session.record, planName: plan.name)
        }
        publishSharedState(isPremium: isPremium)
        Analytics.log(.fastStarted, ["plan": plan.id])
    }

    /// Changes the start time of the running fast (people often forget to tap Start).
    func updateStart(_ date: Date, isPremium: Bool) {
        guard let fast = activeFast else { return }
        fast.start = min(date, Date())
        try? context.save()
        applySettingsToActiveFast(isPremium: isPremium)
        publishSharedState(isPremium: isPremium)
    }

    /// Re-applies alerts and the Lock Screen timer to the running fast, e.g. after its
    /// start time changes or she turns stage alerts or the Lock Screen timer on or off.
    func applySettingsToActiveFast(isPremium: Bool) {
        guard let fast = activeFast else { return }
        NotificationManager.scheduleFast(fast.record, planName: fast.planName,
                                         includeStages: isPremium && Self.stageAlertsOn)
        if isPremium && Self.liveActivityOn {
            LiveActivityManager.start(record: fast.record, planName: fast.planName)
        } else {
            LiveActivityManager.endAll()
        }
    }

    func end(at end: Date = Date()) {
        guard let fast = activeFast else { return }
        fast.end = max(fast.start, min(end, Date()))
        try? context.save()
        activeFast = nil
        justFinished = fast

        NotificationManager.cancelFast()
        LiveActivityManager.endAll()
        reviewDue = false
        if fast.record.reachedGoal {
            let defaults = UserDefaults.standard
            let count = defaults.integer(forKey: SettingsKey.completedFastCount) + 1
            defaults.set(count, forKey: SettingsKey.completedFastCount)
            reviewDue = [3, 10, 30].contains(count)
            Analytics.log(.fastGoalReached, ["plan": fast.planID])
        }
        publishSharedState()
        Analytics.log(.fastEnded, ["plan": fast.planID])
    }

    func cancelActive() {
        guard let fast = activeFast else { return }
        context.delete(fast)
        try? context.save()
        activeFast = nil
        NotificationManager.cancelFast()
        LiveActivityManager.endAll()
        publishSharedState()
    }

    func delete(_ session: FastSession) {
        if session.id == activeFast?.id { cancelActive(); return }
        context.delete(session)
        try? context.save()
        publishSharedState()
    }

    func allRecords() -> [FastRecord] {
        let descriptor = FetchDescriptor<FastSession>(sortBy: [SortDescriptor(\.start, order: .reverse)])
        return ((try? context.fetch(descriptor)) ?? []).map(\.record)
    }

    /// Ask for a rating only right after a success moment: the 3rd, 10th and 30th fast
    /// that reached its goal. Returns true once per milestone.
    func consumeReviewRequest() -> Bool {
        defer { reviewDue = false }
        return reviewDue
    }

    /// Writes what the widgets show. `isPremium` defaults to the last known entitlement.
    func publishSharedState(isPremium: Bool? = nil) {
        let premium = isPremium ?? AppConfig.sharedDefaults.bool(forKey: "isPremium")
        let plan = FreeTier.effectivePlan(selectedID: UserDefaults.standard.string(forKey: SettingsKey.selectedPlanID),
                                          isPremium: premium)
        let state = SharedFastState(
            activeStart: activeFast?.start,
            goalHours: activeFast?.goalHours ?? plan.fastingHours,
            planName: activeFast?.planName ?? plan.name,
            streak: FastingEngine.currentStreak(allRecords())
        )
        if let data = try? JSONEncoder().encode(state) {
            AppConfig.sharedDefaults.set(data, forKey: SharedFastState.storageKey)
        }
        WidgetCenter.shared.reloadAllTimelines()
    }
}
