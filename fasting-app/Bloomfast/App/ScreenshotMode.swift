#if DEBUG
import Foundation
import SwiftData

/// Debug-only: launch with `-screenshot <scene>` to open a screen with realistic
/// sample data in an in-memory store. Used by the CI screenshot job and by the
/// UI tests (BloomfastUITests), see .github/workflows/bloomfast-ios.yml.
/// Never compiled into Release builds.
enum ScreenshotMode {
    enum Scene: String {
        case welcome, lifestage, plan, today, timer, paywall, progress, plans, learn, profile, summary
        /// UI tests: a brand-new install (no settings, no fasts), starting at the welcome screen.
        case fresh
        /// UI tests: an onboarded free user on cycle day 25 with two weeks of history and no fast running.
        case home
    }

    static let scene: Scene? = {
        let args = ProcessInfo.processInfo.arguments
        guard let index = args.firstIndex(of: "-screenshot"), index + 1 < args.count else { return nil }
        return Scene(rawValue: args[index + 1])
    }()

    static var isActive: Bool { scene != nil }

    /// Full insights are shown on the progress and profile screens; elsewhere the
    /// free tier is shown so the upsell cards appear.
    static var isPremium: Bool { scene.map { [.progress, .profile, .summary, .today].contains($0) } ?? false }

    static var onboardingStep: OnboardingView.Step? {
        switch scene {
        case .welcome, .fresh: .welcome
        case .lifestage: .lifeStage
        case .plan: .plan
        default: nil
        }
    }

    @MainActor
    static func prepare(context: ModelContext, store: StoreManager, router: AppRouter) {
        guard let scene else { return }
        let defaults = UserDefaults.standard
        // Start every run from a clean slate so earlier runs on the same simulator can't leak in.
        if let bundleID = Bundle.main.bundleIdentifier { defaults.removePersistentDomain(forName: bundleID) }
        store.debugPremium = isPremium
        store.debugOptions = PaywallOption.samples
        if scene == .fresh { return }

        defaults.set(onboardingStep == nil, forKey: SettingsKey.hasOnboarded)
        defaults.set(FastingPlan.defaultPlan.id, forKey: SettingsKey.selectedPlanID)
        defaults.set(WeightUnit.kilograms.rawValue, forKey: SettingsKey.weightUnit)
        defaults.set(true, forKey: SettingsKey.reminderEnabled)
        defaults.set(isPremium, forKey: SettingsKey.stageAlertsEnabled)
        defaults.set(isPremium, forKey: SettingsKey.healthSyncEnabled)
        // A regular 28-day cycle on day 25 (the week before a period), so the
        // Timer shows a gentler suggestion and a varied 7-day forecast.
        let calendar = Calendar.current
        let periodStart = calendar.date(byAdding: .day, value: -24, to: calendar.startOfDay(for: Date())) ?? Date()
        defaults.set(onboardingStep == nil || onboardingStep == .plan ? LifeStage.cycling.rawValue : LifeStage.notTracking.rawValue,
                     forKey: SettingsKey.lifeStage)
        defaults.set(periodStart.timeIntervalSince1970, forKey: SettingsKey.lastPeriodStart)
        defaults.set(28, forKey: SettingsKey.cycleLength)
        defaults.set(5, forKey: SettingsKey.periodLength)
        defaults.set(true, forKey: SettingsKey.adaptToCycle)
        defaults.removeObject(forKey: SettingsKey.suggestionOverrideDay)

        seed(context: context, latest: scene == .summary ? .justEnded : [.today, .home].contains(scene) ? .endedEarlier : .active)

        switch scene {
        case .progress: router.selectedTab = .history
        case .learn: router.selectedTab = .learn
        case .profile: router.selectedTab = .profile
        case .paywall: router.paywallSource = "screenshot"
        case .plans: router.showPlans = true
        default: break
        }
    }

    /// The fast to show in the "Goal reached" summary sheet.
    @MainActor
    static func summarySession(context: ModelContext) -> FastSession? {
        guard scene == .summary else { return nil }
        var descriptor = FetchDescriptor<FastSession>(sortBy: [SortDescriptor(\.start, order: .reverse)])
        descriptor.fetchLimit = 1
        let session = try? context.fetch(descriptor).first
        session?.feeling = 5
        return session
    }

    private enum LatestFast { case active, justEnded, endedEarlier }

    @MainActor
    private static func seed(context: ModelContext, latest: LatestFast) {
        let calendar = Calendar.current
        let now = Date()
        let today = calendar.startOfDay(for: now)
        // Oldest first. One short fast breaks the streak so the numbers look real.
        let hours: [Double] = [16.2, 15.1, 16.5, 17.0, 14.0, 16.0, 18.2, 16.4, 16.8, 16.1, 17.5, 16.0, 16.3]
        let feelings = [4, 3, 4, 5, 2, 4, 5, 4, 4, 5, 4, 4, 5]
        for (index, duration) in hours.enumerated() {
            let daysAgo = hours.count - index
            guard let day = calendar.date(byAdding: .day, value: -daysAgo, to: today),
                  let end = calendar.date(bySettingHour: 12, minute: 30, second: 0, of: day) else { continue }
            let session = FastSession(start: end.addingTimeInterval(-duration * 3600), goalHours: 16, planID: "16-8")
            session.end = end
            session.feeling = feelings[index]
            context.insert(session)
        }
        switch latest {
        case .active:
            context.insert(FastSession(start: now.addingTimeInterval(-(12 * 3600 + 37 * 60)), goalHours: 16, planID: "16-8"))
        case .justEnded, .endedEarlier:
            // A fast that just ended (summary sheet) or ended this morning (idle Timer).
            let end = latest == .justEnded ? now : now.addingTimeInterval(-(3 * 3600 + 12 * 60))
            let session = FastSession(start: end.addingTimeInterval(-(16 * 3600 + 24 * 60)), goalHours: 16, planID: "16-8")
            session.end = end
            session.feeling = 4
            context.insert(session)
        }

        let weights: [Double] = [82.4, 82.1, 82.3, 81.8, 81.5, 81.6, 81.1, 80.9, 80.7, 80.8, 80.3, 80.1, 79.8, 79.6]
        for (index, kilograms) in weights.enumerated() {
            guard let date = calendar.date(byAdding: .day, value: -(weights.count - 1 - index), to: today) else { continue }
            context.insert(WeightEntry(date: date.addingTimeInterval(7 * 3600), kilograms: kilograms))
        }
        try? context.save()
    }
}
#endif
