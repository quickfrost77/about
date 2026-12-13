import XCTest
#if canImport(BloomfastCore)
import BloomfastCore
#else
@testable import Bloomfast
#endif

final class FastingEngineTests: XCTestCase {
    private var calendar: Calendar = {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "UTC")!
        return calendar
    }()

    private func date(_ day: Int, _ hour: Int, _ minute: Int = 0) -> Date {
        calendar.date(from: DateComponents(year: 2026, month: 3, day: day, hour: hour, minute: minute))!
    }

    private func fast(endDay: Int, endHour: Int = 12, hours: Double, goal: Double = 16) -> FastRecord {
        let end = date(endDay, endHour)
        return FastRecord(start: end.addingTimeInterval(-hours * 3600), end: end, goalHours: goal, planID: "16-8")
    }

    // MARK: Progress and stages

    func testProgressAndRemaining() {
        let record = FastRecord(start: date(10, 20), goalHours: 16, planID: "16-8")
        let now = date(11, 4) // 8h in
        XCTAssertEqual(FastingEngine.progress(of: record, now: now), 0.5, accuracy: 0.0001)
        XCTAssertEqual(FastingEngine.remaining(of: record, now: now), 8 * 3600, accuracy: 0.5)
        XCTAssertEqual(FastingEngine.stage(of: record, now: now), .glycogenUse)
    }

    func testRemainingNeverNegative() {
        let record = FastRecord(start: date(10, 0), goalHours: 16, planID: "16-8")
        XCTAssertEqual(FastingEngine.remaining(of: record, now: date(11, 0)), 0)
        XCTAssertGreaterThan(FastingEngine.progress(of: record, now: date(11, 0)), 1)
    }

    func testStageThresholds() {
        XCTAssertEqual(FastingStage.stage(forElapsedHours: 0), .digesting)
        XCTAssertEqual(FastingStage.stage(forElapsedHours: 3.99), .digesting)
        XCTAssertEqual(FastingStage.stage(forElapsedHours: 12), .fatBurning)
        XCTAssertEqual(FastingStage.stage(forElapsedHours: 17), .metabolicSwitch)
        XCTAssertEqual(FastingStage.stage(forElapsedHours: 30), .deepFast)
        XCTAssertEqual(FastingStage.stage(forElapsedHours: 100), .extendedFast)
        XCTAssertNil(FastingStage.extendedFast.next)
        let starts = FastingStage.allCases.map(\.startHour)
        XCTAssertEqual(starts, starts.sorted(), "stages must be ordered by start hour")
    }

    func testReachedGoalTolerance() {
        XCTAssertTrue(fast(endDay: 10, hours: 15.99).reachedGoal)
        XCTAssertFalse(fast(endDay: 10, hours: 15.5).reachedGoal)
        XCTAssertFalse(FastRecord(start: date(10, 0), goalHours: 16, planID: "16-8").reachedGoal)
    }

    // MARK: Streaks

    func testStreakCountsConsecutiveDaysEndingToday() {
        let records = [fast(endDay: 8, hours: 16), fast(endDay: 9, hours: 17), fast(endDay: 10, hours: 16)]
        XCTAssertEqual(FastingEngine.currentStreak(records, calendar: calendar, now: date(10, 20)), 3)
    }

    func testStreakSurvivesUntilDayIsMissed() {
        let records = [fast(endDay: 8, hours: 16), fast(endDay: 9, hours: 16)]
        XCTAssertEqual(FastingEngine.currentStreak(records, calendar: calendar, now: date(10, 9)), 2)
        XCTAssertEqual(FastingEngine.currentStreak(records, calendar: calendar, now: date(11, 9)), 0)
    }

    func testIncompleteFastBreaksStreak() {
        let records = [fast(endDay: 8, hours: 16), fast(endDay: 9, hours: 10), fast(endDay: 10, hours: 16)]
        XCTAssertEqual(FastingEngine.currentStreak(records, calendar: calendar, now: date(10, 20)), 1)
        XCTAssertEqual(FastingEngine.longestStreak(records, calendar: calendar), 1)
    }

    func testLongestStreak() {
        let records = [1, 2, 3, 5, 6].map { fast(endDay: $0, hours: 16) }
        XCTAssertEqual(FastingEngine.longestStreak(records, calendar: calendar), 3)
        XCTAssertEqual(FastingEngine.longestStreak([], calendar: calendar), 0)
    }

    func testTwoFastsSameDayCountOnce() {
        let records = [fast(endDay: 10, endHour: 8, hours: 16), fast(endDay: 10, endHour: 23, hours: 14, goal: 14)]
        XCTAssertEqual(FastingEngine.currentStreak(records, calendar: calendar, now: date(10, 23, 30)), 1)
    }

    // MARK: Stats

    func testStats() {
        let active = FastRecord(start: date(10, 20), goalHours: 16, planID: "16-8")
        let records = [fast(endDay: 8, hours: 16), fast(endDay: 9, hours: 12), fast(endDay: 10, hours: 20), active]
        let stats = FastingEngine.stats(records, calendar: calendar, now: date(10, 21))
        XCTAssertEqual(stats.totalFasts, 3)
        XCTAssertEqual(stats.completedFasts, 2)
        XCTAssertEqual(stats.totalHours, 48, accuracy: 0.001)
        XCTAssertEqual(stats.averageHours, 16, accuracy: 0.001)
        XCTAssertEqual(stats.longestHours, 20, accuracy: 0.001)
        XCTAssertEqual(stats.completionRate, 2.0 / 3.0, accuracy: 0.001)
        XCTAssertEqual(stats.currentStreak, 1)
    }

    func testStatsEmpty() {
        let stats = FastingEngine.stats([], calendar: calendar, now: date(10, 0))
        XCTAssertEqual(stats.totalFasts, 0)
        XCTAssertEqual(stats.averageHours, 0)
        XCTAssertEqual(stats.completionRate, 0)
    }

    func testDailyTotals() {
        let records = [fast(endDay: 9, hours: 16), fast(endDay: 10, hours: 14), fast(endDay: 2, hours: 16)]
        let totals = FastingEngine.dailyTotals(records, days: 7, calendar: calendar, now: date(10, 18))
        XCTAssertEqual(totals.count, 7)
        XCTAssertEqual(totals.first?.day, date(4, 0))
        XCTAssertEqual(totals.last?.hours ?? 0, 14, accuracy: 0.001)
        XCTAssertEqual(totals[5].hours, 16, accuracy: 0.001)
        XCTAssertEqual(totals.map(\.hours).reduce(0, +), 30, accuracy: 0.001, "fast outside the window is excluded")
    }

    func testClockFormatting() {
        XCTAssertEqual(FastingEngine.clock(0), "0:00:00")
        XCTAssertEqual(FastingEngine.clock(16 * 3600 + 5 * 60 + 9), "16:05:09")
        XCTAssertEqual(FastingEngine.clock(-5), "0:00:00")
    }

    // MARK: Plans, recommendations, free tier

    func testPlanLookupAndCustom() {
        XCTAssertEqual(FastingPlan.plan(withID: "16-8")?.fastingHours, 16)
        XCTAssertEqual(FastingPlan.defaultPlan.eatingHours, 8)
        let custom = FastingPlan.custom(hours: 15.3)
        XCTAssertEqual(custom.fastingHours, 15.5)
        XCTAssertEqual(FastingPlan.plan(withID: custom.id), custom)
        XCTAssertEqual(FastingPlan.custom(hours: 200).fastingHours, 72)
        XCTAssertEqual(FastingPlan.custom(hours: 18).name, "18h")
        XCTAssertNil(FastingPlan.plan(withID: "nope"))
        XCTAssertEqual(Set(FastingPlan.presets.map(\.id)).count, FastingPlan.presets.count)
    }

    func testFreePlansExistForEveryBeginner() {
        let free = FastingPlan.presets.filter { !$0.isPremium }
        XCTAssertTrue(free.contains(FastingPlan.defaultPlan), "16:8 must stay free: it is the plan people search for")
        XCTAssertTrue(free.allSatisfy { FreeTier.canUse($0, isPremium: false) })
        XCTAssertFalse(FreeTier.canUse(FastingPlan.plan(withID: "20-4")!, isPremium: false))
        XCTAssertTrue(FreeTier.canUse(FastingPlan.plan(withID: "20-4")!, isPremium: true))
    }

    func testEffectivePlanFallsBackForFreeUsers() {
        // A free user whose saved plan is Premium (recommended in onboarding, or a lapsed
        // subscription) runs 16:8 everywhere; buying again restores her choice.
        XCTAssertEqual(FreeTier.effectivePlan(selectedID: "18-6", isPremium: false).id, "16-8")
        XCTAssertEqual(FreeTier.effectivePlan(selectedID: "18-6", isPremium: true).id, "18-6")
        XCTAssertEqual(FreeTier.effectivePlan(selectedID: "custom-15", isPremium: false).id, "16-8")
        XCTAssertEqual(FreeTier.effectivePlan(selectedID: "14-10", isPremium: false).id, "14-10")
        XCTAssertEqual(FreeTier.effectivePlan(selectedID: nil, isPremium: false).id, "16-8")
        XCTAssertEqual(FreeTier.effectivePlan(selectedID: "nope", isPremium: true).id, "16-8")
    }

    func testYearlySavingBadge() {
        // $49.99 a year against 12 x $9.99 = $119.88 saves 58.3%, shown as 58.
        XCTAssertEqual(PaywallMath.yearlySavingPercent(monthly: Decimal(string: "9.99")!, yearly: Decimal(string: "49.99")!), 58)
        XCTAssertEqual(PaywallMath.yearlySavingPercent(monthly: Decimal(string: "4.99")!, yearly: Decimal(string: "39.99")!), 33)
        XCTAssertNil(PaywallMath.yearlySavingPercent(monthly: 5, yearly: 60))
        XCTAssertNil(PaywallMath.yearlySavingPercent(monthly: 0, yearly: 49))
    }

    func testTrialDates() {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "Europe/Berlin")!
        let start = calendar.date(from: DateComponents(year: 2026, month: 12, day: 13, hour: 9))!
        let dates = PaywallMath.trialDates(days: 7, from: start, calendar: calendar)
        XCTAssertEqual(calendar.component(.day, from: dates.end), 20)
        XCTAssertEqual(calendar.component(.day, from: dates.reminder), 18)
    }

    func testPaywallPitchFollowsSourceAndLifeStage() {
        let free = FastingPlan.defaultPlan
        let premium = FastingPlan.plan(withID: "18-6")!
        XCTAssertEqual(PaywallPitch.make(source: "onboarding", lifeStage: .menopause, plan: premium), .unlockPlan(name: "18:6"))
        XCTAssertEqual(PaywallPitch.make(source: "onboarding", lifeStage: .perimenopause, plan: free), .perimenopause)
        XCTAssertEqual(PaywallPitch.make(source: "onboarding", lifeStage: .cycling, plan: free), .cycle)
        XCTAssertEqual(PaywallPitch.make(source: "plan_20-4", lifeStage: .cycling, plan: free), .unlockPlan(name: "20:4"))
        XCTAssertEqual(PaywallPitch.make(source: "cycle_forecast", lifeStage: .cycling, plan: free), .forecast)
        XCTAssertEqual(PaywallPitch.make(source: "profile", lifeStage: .notTracking, plan: free), .generic)

        // Every feature is listed exactly once, and cycle features never lead for non-cycling users.
        for stage in LifeStage.allCases {
            let features = PaywallPitch.perimenopause.features(lifeStage: stage)
            XCTAssertEqual(Set(features), Set(PremiumFeature.allCases))
            XCTAssertEqual(features.count, PremiumFeature.allCases.count)
            if stage != .cycling { XCTAssertFalse(features.prefix(4).contains(.cycleForecast)) }
        }
        XCTAssertEqual(PaywallPitch.cycle.features(lifeStage: .cycling).first, .cycleForecast)
    }

    func testRecommendations() {
        XCTAssertEqual(PlanRecommender.recommend(goal: .loseWeight, experience: .experienced, cautions: [.pregnant]).id, "12-12")
        XCTAssertEqual(PlanRecommender.recommend(goal: .loseWeight, experience: .new, cautions: []).id, "14-10")
        XCTAssertEqual(PlanRecommender.recommend(goal: .moreEnergy, experience: .some, cautions: []).id, "16-8")
        XCTAssertEqual(PlanRecommender.recommend(goal: .metabolicHealth, experience: .experienced, cautions: []).id, "18-6")
        for goal in FastingGoal.allCases {
            for experience in FastingExperience.allCases {
                let plan = PlanRecommender.recommend(goal: goal, experience: experience, cautions: [])
                XCTAssertLessThan(plan.fastingHours, 24, "never recommend an extended fast during onboarding")
            }
        }
    }

    func testFreeTierHistoryWindow() {
        let old = fast(endDay: 1, hours: 16)
        let recent = fast(endDay: 9, hours: 16)
        let now = date(10, 12)
        XCTAssertEqual(FreeTier.visibleRecords([old, recent], isPremium: false, calendar: calendar, now: now), [recent])
        XCTAssertEqual(FreeTier.visibleRecords([old, recent], isPremium: true, calendar: calendar, now: now).count, 2)
    }

    func testProductIDsOrderedBestValueFirst() {
        XCTAssertEqual(ProductID.all.first, ProductID.yearly)
        XCTAssertLessThan(ProductID.sortIndex(ProductID.yearly), ProductID.sortIndex(ProductID.monthly))
        XCTAssertEqual(ProductID.sortIndex("unknown"), ProductID.all.count)
    }

    func testSharedStateRoundTrip() throws {
        let state = SharedFastState(activeStart: date(10, 20), goalHours: 18, planName: "18:6", streak: 4)
        let decoded = try JSONDecoder().decode(SharedFastState.self, from: JSONEncoder().encode(state))
        XCTAssertEqual(decoded, state)
    }
}
