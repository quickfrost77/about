import Foundation
import HealthKit

/// Writes weight entries to Apple Health, reads the latest weight back and, if the
/// user turns on cycle sync, reads period days to estimate her cycle.
/// HealthKit has no "fasting" sample type, so fasts stay in the app's own store.
@MainActor
final class HealthKitManager {
    static let shared = HealthKitManager()

    private let store = HKHealthStore()
    private let bodyMass = HKQuantityType(.bodyMass)
    private let menstrualFlow = HKCategoryType(.menstrualFlow)

    var isAvailable: Bool { HKHealthStore.isHealthDataAvailable() }

    func requestAuthorization() async -> Bool {
        guard isAvailable else { return false }
        do {
            try await store.requestAuthorization(toShare: [bodyMass], read: [bodyMass])
            return true
        } catch {
            return false
        }
    }

    func saveWeight(kilograms: Double, date: Date) async {
        guard isAvailable, store.authorizationStatus(for: bodyMass) == .sharingAuthorized else { return }
        let quantity = HKQuantity(unit: .gramUnit(with: .kilo), doubleValue: kilograms)
        let sample = HKQuantitySample(type: bodyMass, quantity: quantity, start: date, end: date)
        try? await store.save(sample)
    }

    func latestWeightKilograms() async -> Double? {
        guard isAvailable else { return nil }
        let descriptor = HKSampleQueryDescriptor(
            predicates: [.quantitySample(type: bodyMass)],
            sortDescriptors: [SortDescriptor(\.endDate, order: .reverse)],
            limit: 1
        )
        guard let sample = try? await descriptor.result(for: store).first else { return nil }
        return sample.quantity.doubleValue(for: .gramUnit(with: .kilo))
    }

    /// Read-only access to period data. Asked only when the user turns on cycle sync.
    func requestCycleAuthorization() async -> Bool {
        guard isAvailable else { return false }
        do {
            try await store.requestAuthorization(toShare: [], read: [menstrualFlow])
            return true
        } catch {
            return false
        }
    }

    /// The latest period start and average cycle length from the last six months of
    /// period days logged in Health. Nil when nothing is logged or access was denied
    /// (HealthKit doesn't reveal which).
    func latestCycle(lookbackDays: Int = 180) async -> (start: Date, averageLength: Int?)? {
        guard isAvailable else { return nil }
        let end = Date()
        guard let start = Calendar.current.date(byAdding: .day, value: -lookbackDays, to: end) else { return nil }
        let descriptor = HKSampleQueryDescriptor(
            predicates: [.categorySample(type: menstrualFlow, predicate: HKQuery.predicateForSamples(withStart: start, end: end))],
            sortDescriptors: [SortDescriptor(\.startDate)]
        )
        guard let samples = try? await descriptor.result(for: store) else { return nil }
        let noFlow = HKCategoryValueMenstrualFlow.none.rawValue
        let flowDays = samples.filter { $0.value != noFlow }.map(\.startDate)
        let starts = PeriodHistory.periodStarts(fromFlowDays: flowDays)
        guard let latest = starts.last else { return nil }
        return (latest, PeriodHistory.averageCycleLength(starts: starts))
    }
}
