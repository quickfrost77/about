import Foundation
import SwiftData

@Model
final class FastSession {
    var id: UUID = UUID()
    var start: Date = Date()
    var end: Date?
    var goalHours: Double = 16
    var planID: String = FastingPlan.defaultPlan.id
    var note: String?
    /// 1 (rough) ... 5 (great), asked when a fast ends.
    var feeling: Int?

    init(start: Date, goalHours: Double, planID: String) {
        self.id = UUID()
        self.start = start
        self.goalHours = goalHours
        self.planID = planID
    }

    var record: FastRecord {
        FastRecord(id: id, start: start, end: end, goalHours: goalHours, planID: planID)
    }

    var planName: String { FastingPlan.plan(withID: planID)?.name ?? "\(Int(goalHours))h" }
}

@Model
final class WeightEntry {
    var id: UUID = UUID()
    var date: Date = Date()
    var kilograms: Double = 0

    init(date: Date, kilograms: Double) {
        self.id = UUID()
        self.date = date
        self.kilograms = kilograms
    }
}

enum WeightUnit: String, CaseIterable, Identifiable {
    case kilograms, pounds
    var id: String { rawValue }

    static let poundsPerKilogram = 2.20462262

    var symbol: String { self == .kilograms ? "kg" : "lb" }

    func fromKilograms(_ kg: Double) -> Double { self == .kilograms ? kg : kg * Self.poundsPerKilogram }
    func toKilograms(_ value: Double) -> Double { self == .kilograms ? value : value / Self.poundsPerKilogram }

    /// Pounds for the US, Liberia and Myanmar; kilograms elsewhere (UK users can switch).
    static var localeDefault: WeightUnit {
        Locale.current.measurementSystem == .us ? .pounds : .kilograms
    }
}
