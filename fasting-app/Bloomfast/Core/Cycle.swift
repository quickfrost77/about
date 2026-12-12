import Foundation

/// Where someone is in life, hormonally. Drives plan suggestions and copy.
public enum LifeStage: String, CaseIterable, Codable, Sendable, Identifiable {
    case cycling, irregular, perimenopause, menopause, notTracking
    public var id: String { rawValue }

    public var title: String {
        switch self {
        case .cycling: "I have a regular cycle"
        case .irregular: "My cycle is irregular"
        case .perimenopause: "I'm in perimenopause"
        case .menopause: "I'm past menopause"
        case .notTracking: "I'd rather not track this"
        }
    }

    public var shortTitle: String {
        switch self {
        case .cycling: "Regular cycle"
        case .irregular: "Irregular cycle"
        case .perimenopause: "Perimenopause"
        case .menopause: "Menopause"
        case .notTracking: "Not tracking"
        }
    }

    public var symbol: String {
        switch self {
        case .cycling: "arrow.triangle.2.circlepath"
        case .irregular: "waveform.path"
        case .perimenopause: "thermometer.sun"
        case .menopause: "leaf"
        case .notTracking: "hand.raised"
        }
    }

    public var tracksCycle: Bool { self == .cycling }
}

/// Phases of a menstrual cycle, estimated from the last period start and the
/// typical cycle length. Estimates only: real cycles vary month to month.
public enum CyclePhase: String, CaseIterable, Codable, Sendable {
    case menstrual, follicular, ovulatory, earlyLuteal, lateLuteal

    public var title: String {
        switch self {
        case .menstrual: "Period"
        case .follicular: "Follicular phase"
        case .ovulatory: "Around ovulation"
        case .earlyLuteal: "Luteal phase"
        case .lateLuteal: "Pre-period week"
        }
    }

    public var symbol: String {
        switch self {
        case .menstrual: "drop.fill"
        case .follicular: "leaf.fill"
        case .ovulatory: "sun.max.fill"
        case .earlyLuteal: "moon.fill"
        case .lateLuteal: "moon.zzz.fill"
        }
    }

    /// Typical days in a 28-day cycle, for the Learn screen.
    public var typicalDays: String {
        switch self {
        case .menstrual: "Days 1–5"
        case .follicular: "Days 6–12"
        case .ovulatory: "Days 13–15"
        case .earlyLuteal: "Days 16–21"
        case .lateLuteal: "Days 22–28"
        }
    }

    public var detail: String {
        switch self {
        case .menstrual: "Hormones are at their lowest. Energy can dip, so many women prefer shorter fasts, more rest and iron-rich meals."
        case .follicular: "Estrogen rises and energy usually follows. Many women find this the easiest time for their regular or longer fasts."
        case .ovulatory: "Estrogen peaks around ovulation. A flexible window for many women; keep protein and hydration up."
        case .earlyLuteal: "Progesterone rises and appetite can climb. Balanced, protein-rich meals help keep fasting comfortable."
        case .lateLuteal: "Hormones fall before your period. Cravings, low mood and poor sleep are common, so a shorter fast is still a win."
        }
    }
}

/// Turns days with period flow (for example from Apple Health) into period start
/// dates and an average cycle length.
public enum PeriodHistory {
    /// Days with flow more than `gapDays` apart start a new period.
    public static func periodStarts(fromFlowDays days: [Date], gapDays: Int = 3, calendar: Calendar = .current) -> [Date] {
        let sorted = Set(days.map { calendar.startOfDay(for: $0) }).sorted()
        var starts: [Date] = []
        var previous: Date?
        for day in sorted {
            if let previous, let gap = calendar.dateComponents([.day], from: previous, to: day).day, gap <= gapDays {
                // Same period.
            } else {
                starts.append(day)
            }
            previous = day
        }
        return starts
    }

    /// Mean length of recent cycles, ignoring gaps outside 21–40 days (a missed log, not a cycle).
    public static func averageCycleLength(starts: [Date], recent: Int = 6, calendar: Calendar = .current) -> Int? {
        let sorted = starts.sorted()
        guard sorted.count >= 2 else { return nil }
        let lengths = zip(sorted, sorted.dropFirst())
            .compactMap { calendar.dateComponents([.day], from: $0, to: $1).day }
            .filter { (21...40).contains($0) }
            .suffix(recent)
        guard !lengths.isEmpty else { return nil }
        return Int((Double(lengths.reduce(0, +)) / Double(lengths.count)).rounded())
    }
}

public struct CycleSettings: Codable, Equatable, Sendable {
    public var lastPeriodStart: Date?
    public var cycleLength: Int
    public var periodLength: Int

    public init(lastPeriodStart: Date? = nil, cycleLength: Int = 28, periodLength: Int = 5) {
        self.lastPeriodStart = lastPeriodStart
        self.cycleLength = min(max(cycleLength, 21), 40)
        self.periodLength = min(max(periodLength, 2), 8)
    }

    /// 1-based day of the current (projected) cycle, or nil without a period date.
    public func cycleDay(on date: Date, calendar: Calendar = .current) -> Int? {
        guard let lastPeriodStart else { return nil }
        let start = calendar.startOfDay(for: lastPeriodStart)
        let day = calendar.startOfDay(for: date)
        guard let elapsed = calendar.dateComponents([.day], from: start, to: day).day, elapsed >= 0 else { return nil }
        return elapsed % cycleLength + 1
    }

    public func phase(on date: Date, calendar: Calendar = .current) -> CyclePhase? {
        guard let day = cycleDay(on: date, calendar: calendar) else { return nil }
        // Ovulation is typically ~14 days before the next period.
        let ovulationDay = cycleLength - 14
        if day <= periodLength { return .menstrual }
        if day < ovulationDay - 1 { return .follicular }
        if day <= ovulationDay + 1 { return .ovulatory }
        if day > cycleLength - 7 { return .lateLuteal }
        return .earlyLuteal
    }

    public func nextPeriodStart(after date: Date, calendar: Calendar = .current) -> Date? {
        guard let day = cycleDay(on: date, calendar: calendar) else { return nil }
        return calendar.date(byAdding: .day, value: cycleLength - day + 1, to: calendar.startOfDay(for: date))
    }
}

/// Today's recommended fast, adapted to life stage and cycle phase.
public struct FastSuggestion: Equatable, Sendable {
    public var plan: FastingPlan
    public var headline: String
    public var message: String
    public var phase: CyclePhase?
    public var cycleDay: Int?
    /// True when the suggestion is shorter than the user's chosen plan.
    public var isGentler: Bool
}

/// Hormone-aware suggestions. The research on cycle-synced fasting is thin, so the
/// rules are deliberately conservative: never suggest more than the user's own
/// plan, offer shorter fasts when many women report fasting feels harder, and
/// always frame it as a suggestion the user can ignore.
public enum HormoneAwareGuide {
    /// Daily plans a suggestion can resolve to, shortest first.
    static let dailyPlans: [FastingPlan] = FastingPlan.presets.filter { !$0.isExtended }

    public static func cap(for stage: LifeStage, phase: CyclePhase?) -> Double? {
        switch stage {
        case .cycling:
            switch phase {
            case .menstrual: return 14
            case .lateLuteal: return 13
            case .earlyLuteal: return 15
            case .follicular, .ovulatory, .none: return nil
            }
        // Matches the onboarding cap: daily fasts beyond 16h tend to hurt sleep and stress.
        case .perimenopause: return 16
        case .irregular, .menopause, .notTracking: return nil
        }
    }

    public static func suggestion(stage: LifeStage, cycle: CycleSettings, basePlan: FastingPlan,
                                  on date: Date = Date(), calendar: Calendar = .current) -> FastSuggestion {
        let phase = stage.tracksCycle ? cycle.phase(on: date, calendar: calendar) : nil
        let day = stage.tracksCycle ? cycle.cycleDay(on: date, calendar: calendar) : nil
        var plan = basePlan
        if let cap = cap(for: stage, phase: phase), basePlan.fastingHours > cap {
            plan = dailyPlans.last { $0.fastingHours <= cap } ?? FastingPlan.custom(hours: cap)
        }
        let gentler = plan.fastingHours < basePlan.fastingHours
        return FastSuggestion(plan: plan, headline: headline(stage: stage, phase: phase),
                              message: message(stage: stage, phase: phase, gentler: gentler),
                              phase: phase, cycleDay: day, isGentler: gentler)
    }

    /// Suggestions for the next `days` days (premium forecast).
    public static func forecast(stage: LifeStage, cycle: CycleSettings, basePlan: FastingPlan, days: Int,
                                from date: Date = Date(), calendar: Calendar = .current) -> [(date: Date, suggestion: FastSuggestion)] {
        (0..<days).compactMap { offset in
            guard let day = calendar.date(byAdding: .day, value: offset, to: calendar.startOfDay(for: date)) else { return nil }
            return (day, suggestion(stage: stage, cycle: cycle, basePlan: basePlan, on: day, calendar: calendar))
        }
    }

    static func headline(stage: LifeStage, phase: CyclePhase?) -> String {
        if let phase { return phase.title }
        switch stage {
        case .perimenopause: return "Perimenopause"
        case .menopause: return "Menopause"
        case .irregular: return "Listen to your body"
        case .cycling: return "Add your last period"
        case .notTracking: return "Today's fast"
        }
    }

    static func message(stage: LifeStage, phase: CyclePhase?, gentler: Bool) -> String {
        switch (stage, phase) {
        case (.cycling, .menstrual?):
            return gentler ? "Many women prefer a gentler fast during their period. Rest, hydrate and eat iron-rich foods."
                           : "Go easy on yourself this week. Rest, hydrate and eat iron-rich foods."
        case (.cycling, .follicular?):
            return "Energy often rises after your period. Many women find longer fasts feel easiest now."
        case (.cycling, .ovulatory?):
            return "Your most flexible window for many women. Keep protein up in your eating window."
        case (.cycling, .earlyLuteal?):
            return gentler ? "Appetite can climb after ovulation. A slightly shorter fast keeps things sustainable."
                           : "Appetite can climb after ovulation. Keep meals balanced and protein-rich."
        case (.cycling, .lateLuteal?):
            return "Cravings and low energy are common in the week before a period. A shorter fast is still a win."
        case (.cycling, nil):
            return "Add the start date of your last period to get suggestions for each phase of your cycle."
        case (.perimenopause, _):
            return gentler ? "Shorter, consistent fasts tend to be easier on sleep and stress. Prioritise protein and strength training."
                           : "Consistency beats length. Prioritise protein, strength training and sleep."
        case (.menopause, _):
            return "Fasting can support steady energy after menopause. Pair it with protein at every meal and strength training."
        case (.irregular, _):
            return "Your cycle varies, so follow your energy. Shorten your fast on harder days. That's still progress."
        case (.notTracking, _):
            return "Stick with your plan and adjust when you need to."
        }
    }
}
