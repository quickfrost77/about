import XCTest
#if canImport(BloomfastCore)
import BloomfastCore
#else
@testable import Bloomfast
#endif

final class CycleTests: XCTestCase {
    private var calendar: Calendar = {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "UTC")!
        return calendar
    }()

    private func day(_ d: Int, month: Int = 3) -> Date {
        calendar.date(from: DateComponents(year: 2026, month: month, day: d, hour: 9))!
    }

    private var cycle: CycleSettings { CycleSettings(lastPeriodStart: day(1), cycleLength: 28, periodLength: 5) }

    func testCycleDayWrapsAround() {
        XCTAssertEqual(cycle.cycleDay(on: day(1), calendar: calendar), 1)
        XCTAssertEqual(cycle.cycleDay(on: day(28), calendar: calendar), 28)
        XCTAssertEqual(cycle.cycleDay(on: day(29), calendar: calendar), 1)
        XCTAssertNil(cycle.cycleDay(on: day(28, month: 2), calendar: calendar), "dates before the period start have no cycle day")
        XCTAssertNil(CycleSettings().cycleDay(on: day(5), calendar: calendar))
    }

    func testPhasesFor28DayCycle() {
        let phases = (1...28).map { cycle.phase(on: day($0), calendar: calendar)! }
        XCTAssertEqual(phases[0..<5].allSatisfy { $0 == .menstrual }, true)
        XCTAssertEqual(phases[5], .follicular)        // day 6
        XCTAssertEqual(phases[12], .ovulatory)        // day 13
        XCTAssertEqual(phases[14], .ovulatory)        // day 15
        XCTAssertEqual(phases[15], .earlyLuteal)      // day 16
        XCTAssertEqual(phases[20], .earlyLuteal)      // day 21
        XCTAssertEqual(phases[21], .lateLuteal)       // day 22
        XCTAssertEqual(phases[27], .lateLuteal)       // day 28
        XCTAssertEqual(Set(phases), Set(CyclePhase.allCases), "every phase appears in a typical cycle")
    }

    func testShortAndLongCyclesProduceValidPhases() {
        for length in [21, 24, 35, 40] {
            let settings = CycleSettings(lastPeriodStart: day(1), cycleLength: length)
            for offset in 0..<length {
                let date = calendar.date(byAdding: .day, value: offset, to: day(1))!
                XCTAssertNotNil(settings.phase(on: date, calendar: calendar), "length \(length) day \(offset + 1)")
            }
            XCTAssertEqual(settings.phase(on: day(1), calendar: calendar), .menstrual)
        }
    }

    func testSettingsAreClamped() {
        XCTAssertEqual(CycleSettings(cycleLength: 10).cycleLength, 21)
        XCTAssertEqual(CycleSettings(cycleLength: 60).cycleLength, 40)
        XCTAssertEqual(CycleSettings(periodLength: 20).periodLength, 8)
    }

    func testNextPeriod() {
        XCTAssertEqual(cycle.nextPeriodStart(after: day(10), calendar: calendar), calendar.startOfDay(for: day(29)))
    }

    func testSuggestionsNeverExceedChosenPlan() {
        let plans = FastingPlan.presets.filter { !$0.isExtended }
        for stage in LifeStage.allCases {
            for plan in plans {
                for offset in 0..<28 {
                    let date = calendar.date(byAdding: .day, value: offset, to: day(1))!
                    let s = HormoneAwareGuide.suggestion(stage: stage, cycle: cycle, basePlan: plan, on: date, calendar: calendar)
                    XCTAssertLessThanOrEqual(s.plan.fastingHours, plan.fastingHours)
                    XCTAssertEqual(s.isGentler, s.plan.fastingHours < plan.fastingHours)
                    XCTAssertFalse(s.message.isEmpty)
                }
            }
        }
    }

    func testCyclingSuggestions() {
        let base = FastingPlan.defaultPlan // 16:8
        func suggestion(_ d: Int) -> FastSuggestion {
            HormoneAwareGuide.suggestion(stage: .cycling, cycle: cycle, basePlan: base, on: day(d), calendar: calendar)
        }
        XCTAssertEqual(suggestion(2).plan.id, "14-10")    // period
        XCTAssertEqual(suggestion(8).plan.id, "16-8")     // follicular: own plan
        XCTAssertEqual(suggestion(14).plan.id, "16-8")    // ovulatory
        XCTAssertEqual(suggestion(18).plan.id, "14-10")   // early luteal: cap 15
        XCTAssertEqual(suggestion(25).plan.id, "12-12")   // late luteal: cap 13
        XCTAssertEqual(suggestion(25).cycleDay, 25)
        XCTAssertTrue(suggestion(25).isGentler)
        XCTAssertFalse(suggestion(8).isGentler)
        XCTAssertEqual(suggestion(25).headline, CyclePhase.lateLuteal.title)
    }

    func testCyclingWithoutDateAsksForIt() {
        let s = HormoneAwareGuide.suggestion(stage: .cycling, cycle: CycleSettings(), basePlan: .defaultPlan, on: day(5), calendar: calendar)
        XCTAssertNil(s.phase)
        XCTAssertEqual(s.plan, .defaultPlan)
        XCTAssertEqual(s.headline, "Add your last period")
    }

    func testOtherStages() {
        let twenty = FastingPlan.plan(withID: "20-4")!
        XCTAssertEqual(HormoneAwareGuide.suggestion(stage: .perimenopause, cycle: cycle, basePlan: twenty, on: day(5), calendar: calendar).plan.id, "16-8")
        XCTAssertFalse(HormoneAwareGuide.suggestion(stage: .perimenopause, cycle: cycle, basePlan: .defaultPlan, on: day(5), calendar: calendar).isGentler,
                       "a perimenopausal 16:8 plan is left alone, so she isn't nudged every day")
        XCTAssertEqual(HormoneAwareGuide.suggestion(stage: .menopause, cycle: cycle, basePlan: twenty, on: day(5), calendar: calendar).plan.id, "20-4")
        XCTAssertNil(HormoneAwareGuide.suggestion(stage: .menopause, cycle: cycle, basePlan: twenty, on: day(5), calendar: calendar).phase,
                     "cycle phases are only shown to people who track a cycle")
    }

    func testForecast() {
        let forecast = HormoneAwareGuide.forecast(stage: .cycling, cycle: cycle, basePlan: .defaultPlan, days: 7, from: day(20), calendar: calendar)
        XCTAssertEqual(forecast.count, 7)
        XCTAssertEqual(forecast.first?.suggestion.phase, .earlyLuteal)
        XCTAssertEqual(forecast.last?.suggestion.phase, .lateLuteal)
    }

    func testPerimenopauseCapsRecommendation() {
        XCTAssertEqual(PlanRecommender.recommend(goal: .longevity, experience: .experienced, cautions: [], lifeStage: .perimenopause).id, "16-8")
        XCTAssertEqual(PlanRecommender.recommend(goal: .longevity, experience: .experienced, cautions: []).id, "20-4")
        XCTAssertEqual(PlanRecommender.recommend(goal: .longevity, experience: .experienced, cautions: [.tryingToConceive],
                                                 lifeStage: .cycling).id, "12-12", "trying to conceive gets the gentlest plan")
    }

    func testPeriodStartsGroupsFlowDays() {
        // Two periods logged in Health: 1–5 March and 29 March–2 April, with a missed day.
        let flow = [day(1), day(2), day(3), day(5), day(29), day(30), day(31), day(2, month: 4)]
        let starts = PeriodHistory.periodStarts(fromFlowDays: flow, calendar: calendar)
        XCTAssertEqual(starts, [calendar.startOfDay(for: day(1)), calendar.startOfDay(for: day(29))])
        XCTAssertEqual(PeriodHistory.averageCycleLength(starts: starts, calendar: calendar), 28)
    }

    func testAverageCycleLengthIgnoresMissedMonths() {
        // 1 March, 31 March (30 days), then nothing until 29 May (59 days: a missed log, not a cycle).
        let starts = [day(1), day(31), day(29, month: 5)]
        XCTAssertEqual(PeriodHistory.averageCycleLength(starts: starts, calendar: calendar), 30)
        XCTAssertNil(PeriodHistory.averageCycleLength(starts: [day(1)], calendar: calendar))
        XCTAssertTrue(PeriodHistory.periodStarts(fromFlowDays: [], calendar: calendar).isEmpty)
    }
}
