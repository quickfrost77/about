import WidgetKit
import SwiftUI
import ActivityKit

@main
struct BloomfastWidgetsBundle: WidgetBundle {
    var body: some Widget {
        FastingStatusWidget()
        FastingLiveActivity()
    }
}

// MARK: - Home Screen / Lock Screen widget

struct FastingEntry: TimelineEntry {
    let date: Date
    let state: SharedFastState
}

struct FastingProvider: TimelineProvider {
    private let appGroup = "group.app.bloomfast"

    func placeholder(in context: Context) -> FastingEntry {
        FastingEntry(date: Date(), state: SharedFastState(activeStart: Date().addingTimeInterval(-9 * 3600), goalHours: 16, planName: "16:8", streak: 5))
    }

    func getSnapshot(in context: Context, completion: @escaping (FastingEntry) -> Void) {
        completion(context.isPreview ? placeholder(in: context) : FastingEntry(date: Date(), state: loadState()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<FastingEntry>) -> Void) {
        let state = loadState()
        let now = Date()
        // Refresh every 15 minutes so the ring and stage stay current; text timers tick on their own.
        let entries = (0..<8).map { FastingEntry(date: now.addingTimeInterval(Double($0) * 900), state: state) }
        completion(Timeline(entries: entries, policy: .atEnd))
    }

    private func loadState() -> SharedFastState {
        guard let data = UserDefaults(suiteName: appGroup)?.data(forKey: SharedFastState.storageKey),
              let state = try? JSONDecoder().decode(SharedFastState.self, from: data) else { return .idle }
        return state
    }
}

struct FastingStatusWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "FastingStatus", provider: FastingProvider()) { entry in
            FastingWidgetView(entry: entry)
                .containerBackground(.fill.tertiary, for: .widget)
                .widgetURL(URL(string: "bloomfast://timer"))
        }
        .configurationDisplayName("Fasting timer")
        .description("See your fast at a glance.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular])
    }
}

private let rose = Color(red: 0.93, green: 0.33, blue: 0.52)
private let flame = LinearGradient(colors: [rose, Color(red: 0.55, green: 0.27, blue: 0.69)],
                                   startPoint: .topLeading, endPoint: .bottomTrailing)

struct FastingWidgetView: View {
    let entry: FastingEntry
    @Environment(\.widgetFamily) private var family

    private var record: FastRecord? {
        entry.state.activeStart.map { FastRecord(start: $0, goalHours: entry.state.goalHours, planID: "") }
    }

    var body: some View {
        switch family {
        case .accessoryCircular: circular
        case .accessoryRectangular: rectangular
        case .systemMedium: medium
        default: small
        }
    }

    private var progress: Double { record.map { min(FastingEngine.progress(of: $0, now: entry.date), 1) } ?? 0 }

    private var circular: some View {
        Gauge(value: progress) {
            Image(systemName: "flame.fill")
        } currentValueLabel: {
            if let record { Text(record.goalDate, style: .timer).monospacedDigit() } else { Image(systemName: "flame") }
        }
        .gaugeStyle(.accessoryCircularCapacity)
    }

    private var rectangular: some View {
        VStack(alignment: .leading) {
            if let record {
                Text("Fasting · \(entry.state.planName)").font(.headline)
                Text(timerInterval: record.start...Date.distantFuture, countsDown: false).monospacedDigit()
                ProgressView(value: progress)
            } else {
                Text("Not fasting").font(.headline)
                Text("Streak: \(entry.state.streak) days")
            }
        }
    }

    private var small: some View {
        ZStack {
            Circle().stroke(.quaternary, lineWidth: 10)
            Circle().trim(from: 0, to: progress)
                .stroke(flame, style: StrokeStyle(lineWidth: 10, lineCap: .round))
                .rotationEffect(.degrees(-90))
            VStack(spacing: 2) {
                if let record {
                    Text(entry.state.planName).font(.caption2).foregroundStyle(.secondary)
                    Text(timerInterval: record.start...Date.distantFuture, countsDown: false)
                        .font(.system(.headline, design: .rounded)).monospacedDigit()
                        .multilineTextAlignment(.center)
                } else {
                    Image(systemName: "flame.fill").foregroundStyle(flame)
                    Text("Ready").font(.headline)
                }
            }
            .padding(12)
        }
        .padding(4)
    }

    private var medium: some View {
        HStack(spacing: 16) {
            small.frame(width: 120)
            VStack(alignment: .leading, spacing: 6) {
                if let record {
                    let stage = FastingEngine.stage(of: record, now: entry.date)
                    Label(LocalizedStringKey(stage.title), systemImage: stage.symbol).font(.headline)
                    Text("Goal at \(record.goalDate.formatted(date: .omitted, time: .shortened))").font(.subheadline).foregroundStyle(.secondary)
                } else {
                    Text("Tap to start your \(entry.state.planName) fast").font(.headline)
                }
                Label("\(entry.state.streak) day streak", systemImage: "flame.fill").font(.subheadline).foregroundStyle(flame)
            }
            Spacer(minLength: 0)
        }
    }
}

// MARK: - Live Activity (Lock Screen + Dynamic Island)

struct FastingLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: FastingActivityAttributes.self) { context in
            HStack(spacing: 14) {
                Image(systemName: "flame.fill").font(.title).foregroundStyle(flame)
                VStack(alignment: .leading, spacing: 4) {
                    Text("Fasting · \(context.attributes.planName)").font(.headline)
                    ProgressView(timerInterval: context.state.start...context.state.goal, countsDown: false) {
                        EmptyView()
                    } currentValueLabel: {
                        EmptyView()
                    }
                    .tint(rose)
                }
                Text(timerInterval: context.state.start...Date.distantFuture, countsDown: false)
                    .font(.title2.bold().monospacedDigit())
                    .frame(width: 110, alignment: .trailing)
            }
            .padding()
            .activityBackgroundTint(Color.black.opacity(0.6))
            .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Label(context.attributes.planName, systemImage: "flame.fill").foregroundStyle(rose)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Text(timerInterval: context.state.start...Date.distantFuture, countsDown: false)
                        .monospacedDigit().frame(width: 90)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    ProgressView(timerInterval: context.state.start...context.state.goal, countsDown: false) {
                        Text("Goal at \(context.state.goal.formatted(date: .omitted, time: .shortened))").font(.caption)
                    }
                    .tint(rose)
                }
            } compactLeading: {
                Image(systemName: "flame.fill").foregroundStyle(rose)
            } compactTrailing: {
                Text(timerInterval: context.state.start...Date.distantFuture, countsDown: false)
                    .monospacedDigit().frame(width: 56)
            } minimal: {
                Image(systemName: "flame.fill").foregroundStyle(rose)
            }
        }
    }
}
