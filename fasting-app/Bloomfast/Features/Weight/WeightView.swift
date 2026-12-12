import SwiftUI
import SwiftData
import Charts

struct WeightView: View {
    @Environment(StoreManager.self) private var store
    @Environment(\.modelContext) private var context
    @AppStorage(SettingsKey.weightUnit) private var unitRaw = WeightUnit.localeDefault.rawValue
    @AppStorage(SettingsKey.healthSyncEnabled) private var healthSync = false
    @Query(sort: \WeightEntry.date) private var entries: [WeightEntry]
    @State private var showAdd = false

    private var unit: WeightUnit { WeightUnit(rawValue: unitRaw) ?? .kilograms }

    var body: some View {
        Group {
            if store.isPremium {
                content
            } else {
                ScrollView {
                    PremiumLockedCard(title: "Track your weight",
                                      message: "See how fasting moves the scale with a clear trend chart, synced with Apple Health.",
                                      source: "weight")
                        .padding()
                }
            }
        }
        .navigationTitle("Weight")
    }

    private var content: some View {
        List {
            if entries.count >= 2, let first = entries.first, let last = entries.last {
                Section {
                    let change = unit.fromKilograms(last.kilograms - first.kilograms)
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Change since \(first.date.formatted(date: .abbreviated, time: .omitted))")
                            .font(.caption).foregroundStyle(.secondary)
                        Text(verbatim: (change > 0 ? "+" : "") + change.formatted(.number.precision(.fractionLength(1))) + " " + unit.symbol)
                            .font(.title.bold())
                            .foregroundStyle(change <= 0 ? AnyShapeStyle(Theme.eatingGradient) : AnyShapeStyle(.primary))
                    }
                    Chart(entries) { entry in
                        LineMark(x: .value("Date", entry.date), y: .value("Weight", unit.fromKilograms(entry.kilograms)))
                            .interpolationMethod(.catmullRom)
                            .foregroundStyle(Theme.fastingGradient)
                        PointMark(x: .value("Date", entry.date), y: .value("Weight", unit.fromKilograms(entry.kilograms)))
                            .foregroundStyle(Theme.accent)
                    }
                    .chartYScale(domain: .automatic(includesZero: false))
                    .frame(height: 200)
                }
            }
            Section("Entries") {
                if entries.isEmpty {
                    ContentUnavailableView("No weigh-ins yet", systemImage: "scalemass", description: Text("Add your first entry to start your trend."))
                }
                ForEach(entries.reversed()) { entry in
                    HStack {
                        Text(entry.date.formatted(date: .abbreviated, time: .omitted))
                        Spacer()
                        Text(verbatim: unit.fromKilograms(entry.kilograms).formatted(.number.precision(.fractionLength(1))) + " " + unit.symbol)
                            .monospacedDigit()
                    }
                }
                .onDelete { offsets in
                    let reversed = Array(entries.reversed())
                    offsets.forEach { context.delete(reversed[$0]) }
                    try? context.save()
                }
            }
        }
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                Button { showAdd = true } label: { Image(systemName: "plus") }
                    .accessibilityLabel(Text("Add weight"))
            }
        }
        .sheet(isPresented: $showAdd) {
            AddWeightView(unit: unit, last: entries.last.map { unit.fromKilograms($0.kilograms) }) { value, date in
                let kilograms = unit.toKilograms(value)
                context.insert(WeightEntry(date: date, kilograms: kilograms))
                try? context.save()
                if healthSync { Task { await HealthKitManager.shared.saveWeight(kilograms: kilograms, date: date) } }
            }
            .presentationDetents([.medium])
        }
    }
}

private struct AddWeightView: View {
    let unit: WeightUnit
    let onSave: (Double, Date) -> Void
    // Text, not a number binding: a number field only updates when editing is committed,
    // and the decimal keypad has no Return key, so Save could store the old value.
    @State private var text: String
    @State private var date = Date()
    @Environment(\.dismiss) private var dismiss

    init(unit: WeightUnit, last: Double?, onSave: @escaping (Double, Date) -> Void) {
        self.unit = unit
        self.onSave = onSave
        let start = last ?? (unit == .kilograms ? 75 : 165)
        _text = State(initialValue: start.formatted(.number.precision(.fractionLength(1)).grouping(.never)))
    }

    /// The typed weight, accepting "79.6" and "79,6" whatever the phone's region.
    private var value: Double? {
        // Weights never need thousands separators, so either mark is the decimal point.
        let normalized = text.trimmingCharacters(in: .whitespaces).replacingOccurrences(of: ",", with: ".")
        guard let parsed = Double(normalized), parsed > 0, parsed < 1_000 else { return nil }
        return parsed
    }

    var body: some View {
        NavigationStack {
            Form {
                HStack {
                    TextField("Weight", text: $text)
                        .keyboardType(.decimalPad)
                        .accessibilityIdentifier("weight.field")
                        .font(.title.bold())
                    Text(unit.symbol).foregroundStyle(.secondary)
                }
                DatePicker("Date", selection: $date, in: ...Date(), displayedComponents: .date)
            }
            .navigationTitle("Add weight")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") {
                        guard let value else { return }
                        onSave(value, date)
                        dismiss()
                    }
                    .disabled(value == nil)
                }
            }
        }
    }
}
