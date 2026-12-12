import Foundation

/// A fasting protocol such as 16:8. Text fields hold English source strings that
/// double as localization keys in `Localizable.xcstrings`.
public struct FastingPlan: Identifiable, Codable, Hashable, Sendable {
    public enum Difficulty: Int, Codable, Sendable, Comparable {
        case beginner = 1, intermediate, advanced, expert

        public static func < (lhs: Self, rhs: Self) -> Bool { lhs.rawValue < rhs.rawValue }

        public var label: String {
            switch self {
            case .beginner: "Beginner"
            case .intermediate: "Intermediate"
            case .advanced: "Advanced"
            case .expert: "Expert"
            }
        }
    }

    public let id: String
    public let name: String
    public let fastingHours: Double
    public let difficulty: Difficulty
    public let isPremium: Bool
    public let summary: String

    public init(id: String, name: String, fastingHours: Double, difficulty: Difficulty, isPremium: Bool, summary: String) {
        self.id = id
        self.name = name
        self.fastingHours = fastingHours
        self.difficulty = difficulty
        self.isPremium = isPremium
        self.summary = summary
    }

    /// Eating window for daily plans; zero for plans of 24 hours or more.
    public var eatingHours: Double { max(0, 24 - fastingHours) }

    public var isExtended: Bool { fastingHours >= 24 }

    public static let presets: [FastingPlan] = [
        FastingPlan(id: "12-12", name: "12:12", fastingHours: 12, difficulty: .beginner, isPremium: false,
                    summary: "A gentle start: fast overnight and skip late-night snacks."),
        FastingPlan(id: "14-10", name: "14:10", fastingHours: 14, difficulty: .beginner, isPremium: false,
                    summary: "Push breakfast back a little. Easy to keep every day."),
        FastingPlan(id: "16-8", name: "16:8", fastingHours: 16, difficulty: .intermediate, isPremium: false,
                    summary: "The most popular plan. Eat within an 8-hour window."),
        FastingPlan(id: "18-6", name: "18:6", fastingHours: 18, difficulty: .advanced, isPremium: true,
                    summary: "A longer daily fast for steadier fat-burning hours."),
        FastingPlan(id: "20-4", name: "20:4", fastingHours: 20, difficulty: .advanced, isPremium: true,
                    summary: "Two compact meals in a 4-hour window."),
        FastingPlan(id: "omad", name: "OMAD", fastingHours: 23, difficulty: .expert, isPremium: true,
                    summary: "One meal a day. For experienced fasters."),
        FastingPlan(id: "36h", name: "36h", fastingHours: 36, difficulty: .expert, isPremium: true,
                    summary: "Skip a full day of eating, once a week at most."),
    ]

    public static let defaultPlan = presets.first { $0.id == "16-8" }!

    public static func plan(withID id: String) -> FastingPlan? {
        if let preset = presets.first(where: { $0.id == id }) { return preset }
        if id.hasPrefix("custom-"), let hours = Double(id.dropFirst("custom-".count)) {
            return custom(hours: hours)
        }
        return nil
    }

    /// A user-defined fast. Custom plans are a premium feature.
    public static func custom(hours: Double) -> FastingPlan {
        let clamped = min(max(hours, 10), 72)
        let rounded = (clamped * 2).rounded() / 2
        let name = rounded.truncatingRemainder(dividingBy: 1) == 0 ? "\(Int(rounded))h" : String(format: "%.1fh", rounded)
        return FastingPlan(id: "custom-\(rounded)", name: name, fastingHours: rounded,
                           difficulty: rounded >= 23 ? .expert : rounded >= 18 ? .advanced : .intermediate,
                           isPremium: true, summary: "Your own fasting length.")
    }
}
