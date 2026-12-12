import Foundation

/// Value-type snapshot of one fast, used by the engine, widgets and tests so that
/// the business logic does not depend on SwiftData.
public struct FastRecord: Identifiable, Codable, Hashable, Sendable {
    public var id: UUID
    public var start: Date
    public var end: Date?
    public var goalHours: Double
    public var planID: String

    public init(id: UUID = UUID(), start: Date, end: Date? = nil, goalHours: Double, planID: String) {
        self.id = id
        self.start = start
        self.end = end
        self.goalHours = goalHours
        self.planID = planID
    }

    public var isActive: Bool { end == nil }

    public func duration(now: Date = Date()) -> TimeInterval {
        max(0, (end ?? now).timeIntervalSince(start))
    }

    public var goalDuration: TimeInterval { goalHours * 3600 }

    public var goalDate: Date { start.addingTimeInterval(goalDuration) }

    /// A finished fast counts as completed when it reached its goal.
    /// One minute of tolerance avoids penalising someone who ends a hair early.
    public var reachedGoal: Bool {
        guard let end else { return false }
        return end.timeIntervalSince(start) >= goalDuration - 60
    }
}

/// State shared with the widget extension through the App Group.
public struct SharedFastState: Codable, Equatable, Sendable {
    public var activeStart: Date?
    public var goalHours: Double
    public var planName: String
    public var streak: Int

    public init(activeStart: Date?, goalHours: Double, planName: String, streak: Int) {
        self.activeStart = activeStart
        self.goalHours = goalHours
        self.planName = planName
        self.streak = streak
    }

    public static let idle = SharedFastState(activeStart: nil, goalHours: 16, planName: "16:8", streak: 0)
    public static let storageKey = "sharedFastState"
}
