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

    func start(plan: FastingPlan, at start: Date = Date(), isPremium: Bool) {
        guard activeFast == nil else { return }
        let session = FastSession(start: min(start, Date()), goalHours: plan.fastingHours, planID: plan.id)
        context.insert(session)
        try? context.save()
        activeFast = session

        let defaults = UserDefaults.standard
        let record = session.record
        Task {
            // People who skipped reminders in onboarding still need the "goal reached" alert,
            // so ask here (only if never asked), then schedule once the answer is in.
            await NotificationManager.requestAuthorizationIfUndetermined()
            NotificationManager.scheduleFast(record, planName: plan.name, includeStages: isPremium && Self.stageAlertsOn)
        }
        if isPremium && defaults.object(forKey: SettingsKey.liveActivityEnabled) as? Bool ?? true {
            LiveActivityManager.start(record: session.record, planName: plan.name)
        }
        publishSharedState()
        Analytics.log(.fastStarted, ["plan": plan.id])
    }

    /// Changes the start time of the running fast (people often forget to tap Start).
    func updateStart(_ date: Date, isPremium: Bool) {
        guard let fast = activeFast else { return }
        fast.start = min(date, Date())
        try? context.save()
        NotificationManager.scheduleFast(fast.record, planName: fast.planName,
                                         includeStages: isPremium && Self.stageAlertsOn)
        if isPremium { LiveActivityManager.start(record: fast.record, planName: fast.planName) }
        publishSharedState()
    }

    func end(at end: Date = Date()) {
        guard let fast = activeFast else { return }
        fast.end = max(fast.start, min(end, Date()))
        try? context.save()
        activeFast = nil
        justFinished = fast

        NotificationManager.cancelFast()
        LiveActivityManager.endAll()
        if fast.record.reachedGoal {
            let defaults = UserDefaults.standard
            defaults.set(defaults.integer(forKey: SettingsKey.completedFastCount) + 1, forKey: SettingsKey.completedFastCount)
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

    /// Ask for a rating only after a success moment: the 3rd, 10th and 30th completed fast.
    var shouldRequestReview: Bool {
        [3, 10, 30].contains(UserDefaults.standard.integer(forKey: SettingsKey.completedFastCount))
    }

    func publishSharedState() {
        let state = SharedFastState(
            activeStart: activeFast?.start,
            goalHours: activeFast?.goalHours ?? (FastingPlan.plan(withID: UserDefaults.standard.string(forKey: SettingsKey.selectedPlanID) ?? "")?.fastingHours ?? 16),
            planName: activeFast?.planName ?? FastingPlan.plan(withID: UserDefaults.standard.string(forKey: SettingsKey.selectedPlanID) ?? "")?.name ?? "16:8",
            streak: FastingEngine.currentStreak(allRecords())
        )
        if let data = try? JSONEncoder().encode(state) {
            AppConfig.sharedDefaults.set(data, forKey: SharedFastState.storageKey)
        }
        WidgetCenter.shared.reloadAllTimelines()
    }
}
