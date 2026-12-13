import SwiftUI
import SwiftData
import Charts

struct HistoryView: View {
    @Environment(StoreManager.self) private var store
    @Environment(FastingController.self) private var controller
    @Environment(AppRouter.self) private var router
    @Query(sort: \FastSession.start, order: .reverse) private var sessions: [FastSession]
    @State private var editing: FastSession?

    private var records: [FastRecord] { sessions.map(\.record) }
    private var stats: FastingEngine.Stats { FastingEngine.stats(records) }

    private var visibleSessions: [FastSession] {
        let visible = Set(FreeTier.visibleRecords(records, isPremium: store.isPremium).map(\.id))
        return sessions.filter { visible.contains($0.id) && $0.end != nil }
    }

    private var hiddenCount: Int {
        sessions.filter { $0.end != nil }.count - visibleSessions.count
    }

    var body: some View {
        NavigationStack {
            List {
                Section { statsGrid }
                    .listRowInsets(EdgeInsets())
                    .listRowBackground(Color.clear)

                if !store.isPremium {
                    Section {
                        Button { router.showPaywall(from: "insights") } label: {
                            HStack(spacing: 10) {
                                Label("Unlock averages, best streaks and goal success", systemImage: "lock.fill")
                                    .font(.subheadline.weight(.medium))
                                    .foregroundStyle(.primary)
                                    .multilineTextAlignment(.leading)
                                Spacer(minLength: 4)
                                PremiumBadge()
                                Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(.tertiary)
                                    .accessibilityHidden(true)
                            }
                        }
                    }
                }

                Section("Last 7 days") { WeeklyChart(totals: FastingEngine.dailyTotals(records, days: 7), goal: sessions.first?.goalHours ?? 16) }

                if store.isPremium {
                    Section("Last 30 days") { WeeklyChart(totals: FastingEngine.dailyTotals(records, days: 30), goal: sessions.first?.goalHours ?? 16) }
                }

                Section {
                    NavigationLink { WeightView() } label: {
                        Label("Weight", systemImage: "scalemass")
                    }
                }

                Section("Fasts") {
                    if visibleSessions.isEmpty {
                        ContentUnavailableView("No fasts yet", systemImage: "timer",
                                               description: Text("Finished fasts will appear here."))
                    }
                    ForEach(visibleSessions) { session in
                        Button { editing = session } label: {
                            FastRow(session: session)
                                .foregroundStyle(.primary)
                                .contentShape(Rectangle())
                        }
                        .accessibilityHint(Text("Edit this fast"))
                    }
                    .onDelete { offsets in
                        offsets.map { visibleSessions[$0] }.forEach(controller.delete)
                    }
                    if hiddenCount > 0 {
                        PremiumLockedCard(title: "\(hiddenCount) older fasts",
                                          message: "Free accounts show the last 7 days. Premium keeps your full history.",
                                          source: "history_locked", grouped: true)
                            .listRowInsets(EdgeInsets())
                            .listRowBackground(Color.clear)
                    }
                }
            }
            .navigationTitle("Progress")
            .sheet(item: $editing) { EditFastView(session: $0) }
        }
    }

    private var statsGrid: some View {
        VStack(spacing: 12) {
            LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 12) {
                StatTile(title: "Current streak", value: "\(stats.currentStreak)", unit: dayUnit(stats.currentStreak), symbol: "flame.fill")
                StatTile(title: "Fasts", value: "\(stats.totalFasts)", unit: "total", symbol: "checkmark.circle")
                if store.isPremium {
                    StatTile(title: "Average", value: stats.averageHours.formatted(.number.precision(.fractionLength(1))), unit: "hours", symbol: "clock")
                    StatTile(title: "Longest", value: stats.longestHours.formatted(.number.precision(.fractionLength(1))), unit: "hours", symbol: "trophy")
                    StatTile(title: "Goal success", value: stats.completionRate.formatted(.percent.precision(.fractionLength(0))), unit: "", symbol: "target")
                    StatTile(title: "Best streak", value: "\(stats.longestStreak)", unit: dayUnit(stats.longestStreak), symbol: "star")
                }
            }
        }
    }

    /// "day" or "days". English and German (the app's two languages) both use the
    /// singular only for exactly one.
    private func dayUnit(_ count: Int) -> LocalizedStringKey { count == 1 ? "day" : "days" }
}

private struct StatTile: View {
    let title: LocalizedStringKey
    let value: String
    let unit: LocalizedStringKey
    let symbol: String

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Label(title, systemImage: symbol).font(.caption).foregroundStyle(.secondary)
            HStack(alignment: .firstTextBaseline, spacing: 4) {
                Text(value).font(.title.bold()).monospacedDigit()
                Text(unit).font(.caption).foregroundStyle(.secondary)
            }
        }
        .card(grouped: true)
        .accessibilityElement(children: .combine)
    }
}

struct WeeklyChart: View {
    let totals: [FastingEngine.DayTotal]
    let goal: Double

    var body: some View {
        Chart {
            ForEach(totals) { total in
                BarMark(x: .value("Day", total.day, unit: .day), y: .value("Hours", total.hours))
                    .foregroundStyle(total.hours >= goal ? Theme.fastingGradient : Theme.eatingGradient)
                    .cornerRadius(4)
            }
            RuleMark(y: .value("Goal", goal))
                .foregroundStyle(.secondary)
                .lineStyle(StrokeStyle(lineWidth: 1, dash: [4, 4]))
                .annotation(position: .top, alignment: .leading) {
                    Text("Goal \(goal.hoursLabel)").font(.caption2).foregroundStyle(.secondary)
                }
        }
        .chartXAxis {
            AxisMarks(values: .stride(by: .day, count: totals.count > 7 ? 7 : 1)) { _ in
                AxisValueLabel(format: totals.count > 7 ? .dateTime.day().month(.abbreviated) : .dateTime.weekday(.narrow))
            }
        }
        .frame(height: 180)
        .padding(.vertical, 8)
    }
}

private struct FastRow: View {
    let session: FastSession

    var body: some View {
        let record = session.record
        HStack(spacing: 12) {
            Image(systemName: record.reachedGoal ? "checkmark.circle.fill" : "circle.dashed")
                .font(.title2)
                .accessibilityLabel(record.reachedGoal ? Text("Goal reached") : Text("Ended early"))
                .foregroundStyle(record.reachedGoal ? AnyShapeStyle(Theme.fastingGradient) : AnyShapeStyle(.secondary))
            VStack(alignment: .leading, spacing: 2) {
                Text(record.start.formatted(.dateTime.weekday(.wide).day().month())).font(.headline)
                Text("\(session.planName) · \(record.start.formatted(date: .omitted, time: .shortened)) – \((record.end ?? Date()).formatted(date: .omitted, time: .shortened))")
                    .font(.caption).foregroundStyle(.secondary)
            }
            Spacer()
            Text((record.duration() / 3600).formatted(.number.precision(.fractionLength(1))) + "h")
                .font(.headline.monospacedDigit())
        }
    }
}

/// Changes are kept as a draft and only saved with Save, so swiping the sheet away or
/// tapping Cancel leaves the fast as it was.
private struct EditFastView: View {
    let session: FastSession
    @Environment(\.dismiss) private var dismiss
    @Environment(\.modelContext) private var context
    @Environment(FastingController.self) private var controller

    @State private var start: Date
    @State private var end: Date
    @State private var note: String
    @State private var confirmDelete = false

    init(session: FastSession) {
        self.session = session
        _start = State(initialValue: session.start)
        _end = State(initialValue: session.end ?? Date())
        _note = State(initialValue: session.note ?? "")
    }

    private var hasChanges: Bool {
        start != session.start || end != (session.end ?? end) || note != (session.note ?? "")
    }

    var body: some View {
        NavigationStack {
            Form {
                DatePicker("Start", selection: $start, in: ...end)
                DatePicker("End", selection: $end, in: start...Date())
                Section("Note") {
                    TextField("How did it go?", text: $note, axis: .vertical)
                }
                Section {
                    Button("Delete fast", role: .destructive) { confirmDelete = true }
                }
            }
            .navigationTitle("Edit fast")
            .navigationBarTitleDisplayMode(.inline)
            .interactiveDismissDisabled(hasChanges)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") {
                        session.start = start
                        session.end = max(end, start)
                        session.note = note.isEmpty ? nil : note
                        try? context.save()
                        controller.publishSharedState()
                        dismiss()
                    }
                }
            }
            .confirmationDialog("Delete this fast?", isPresented: $confirmDelete, titleVisibility: .visible) {
                Button("Delete fast", role: .destructive) {
                    controller.delete(session)
                    dismiss()
                }
                Button("Cancel", role: .cancel) {}
            } message: {
                Text("This can't be undone.")
            }
        }
    }
}
