import Foundation

/// Pure functions behind the timer, streaks and statistics.
public enum FastingEngine {
    public static func progress(of record: FastRecord, now: Date = Date()) -> Double {
        guard record.goalDuration > 0 else { return 0 }
        return record.duration(now: now) / record.goalDuration
    }

    public static func remaining(of record: FastRecord, now: Date = Date()) -> TimeInterval {
        max(0, record.goalDuration - record.duration(now: now))
    }

    public static func stage(of record: FastRecord, now: Date = Date()) -> FastingStage {
        FastingStage.stage(forElapsedHours: record.duration(now: now) / 3600)
    }

    /// Consecutive calendar days, ending today or yesterday, on which a fast that
    /// reached its goal finished. A streak survives until a full day is missed.
    public static func currentStreak(_ records: [FastRecord], calendar: Calendar = .current, now: Date = Date()) -> Int {
        let days = Set(records.filter(\.reachedGoal).compactMap { $0.end.map { calendar.startOfDay(for: $0) } })
        guard !days.isEmpty else { return 0 }
        var day = calendar.startOfDay(for: now)
        if !days.contains(day) {
            guard let yesterday = calendar.date(byAdding: .day, value: -1, to: day), days.contains(yesterday) else { return 0 }
            day = yesterday
        }
        var streak = 0
        while days.contains(day) {
            streak += 1
            guard let previous = calendar.date(byAdding: .day, value: -1, to: day) else { break }
            day = previous
        }
        return streak
    }

    public static func longestStreak(_ records: [FastRecord], calendar: Calendar = .current) -> Int {
        let days = Set(records.filter(\.reachedGoal).compactMap { $0.end.map { calendar.startOfDay(for: $0) } }).sorted()
        var best = 0
        var run = 0
        var previous: Date?
        for day in days {
            if let previous, calendar.dateComponents([.day], from: previous, to: day).day == 1 {
                run += 1
            } else {
                run = 1
            }
            best = max(best, run)
            previous = day
        }
        return best
    }

    public struct Stats: Equatable, Sendable {
        public var totalFasts: Int
        public var completedFasts: Int
        public var totalHours: Double
        public var averageHours: Double
        public var longestHours: Double
        public var completionRate: Double
        public var currentStreak: Int
        public var longestStreak: Int
    }

    public static func stats(_ records: [FastRecord], calendar: Calendar = .current, now: Date = Date()) -> Stats {
        let finished = records.filter { !$0.isActive }
        let hours = finished.map { $0.duration() / 3600 }
        let completed = finished.filter(\.reachedGoal).count
        let total = hours.reduce(0, +)
        return Stats(
            totalFasts: finished.count,
            completedFasts: completed,
            totalHours: total,
            averageHours: finished.isEmpty ? 0 : total / Double(finished.count),
            longestHours: hours.max() ?? 0,
            completionRate: finished.isEmpty ? 0 : Double(completed) / Double(finished.count),
            currentStreak: currentStreak(records, calendar: calendar, now: now),
            longestStreak: longestStreak(records, calendar: calendar)
        )
    }

    public struct DayTotal: Identifiable, Equatable, Sendable {
        public var day: Date
        public var hours: Double
        public var id: Date { day }
    }

    /// Hours fasted per day for the last `days` days (oldest first). A fast is
    /// attributed to the day it ended, which is how people talk about their fasts.
    public static func dailyTotals(_ records: [FastRecord], days: Int, calendar: Calendar = .current, now: Date = Date()) -> [DayTotal] {
        let today = calendar.startOfDay(for: now)
        var totals: [Date: Double] = [:]
        for record in records {
            guard let end = record.end else { continue }
            totals[calendar.startOfDay(for: end), default: 0] += record.duration() / 3600
        }
        return (0..<days).reversed().compactMap { offset in
            guard let day = calendar.date(byAdding: .day, value: -offset, to: today) else { return nil }
            return DayTotal(day: day, hours: totals[day] ?? 0)
        }
    }

    /// Formats a duration as H:MM:SS (or HH:MM:SS).
    public static func clock(_ interval: TimeInterval) -> String {
        let seconds = Int(max(0, interval))
        return String(format: "%d:%02d:%02d", seconds / 3600, (seconds % 3600) / 60, seconds % 60)
    }
}
