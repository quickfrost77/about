import SwiftUI
import SwiftData

@main
@MainActor
struct BloomfastApp: App {
    private let container: ModelContainer
    @State private var store: StoreManager
    @State private var controller: FastingController
    @State private var router: AppRouter

    init() {
        // SwiftData's default store lives in Application Support, which doesn't exist on first launch.
        try? FileManager.default.createDirectory(at: .applicationSupportDirectory, withIntermediateDirectories: true)

        var inMemory = false
        #if DEBUG
        inMemory = ScreenshotMode.isActive
        #endif
        container = Self.makeContainer(inMemory: inMemory)

        Analytics.configure()
        let store = StoreManager()
        let router = AppRouter()
        #if DEBUG
        ScreenshotMode.prepare(context: container.mainContext, store: store, router: router)
        #endif
        let controller = FastingController(context: container.mainContext)
        #if DEBUG
        controller.justFinished = ScreenshotMode.summarySession(context: container.mainContext)
        #endif

        _store = State(initialValue: store)
        _router = State(initialValue: router)
        _controller = State(initialValue: controller)
    }

    private static func makeContainer(inMemory: Bool) -> ModelContainer {
        let schema = Schema([FastSession.self, WeightEntry.self])
        if !inMemory, let container = try? ModelContainer(for: schema) {
            return container
        }
        // A corrupt store should never brick the app; fall back to memory.
        return try! ModelContainer(for: schema, configurations: ModelConfiguration(isStoredInMemoryOnly: true))
    }

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(store)
                .environment(controller)
                .environment(router)
                .tint(Theme.accent)
        }
        .modelContainer(container)
    }
}

/// App-wide navigation state, mainly who asked for the paywall (for analytics).
@MainActor
@Observable
final class AppRouter {
    var paywallSource: String?
    var selectedTab: Tab = .timer
    var showPlans = false
    /// A paywall requested from inside another sheet. It is shown once that sheet has closed,
    /// because SwiftUI drops a second sheet presented while the first is still dismissing.
    var pendingPaywallSource: String?

    enum Tab: Hashable { case timer, history, learn, profile }

    /// PaywallView logs `paywallShown` itself when it appears.
    func showPaywall(from source: String) {
        paywallSource = source
    }

    /// Call from a sheet's onDismiss to show a paywall queued with `pendingPaywallSource`.
    func showPendingPaywall() {
        guard let source = pendingPaywallSource else { return }
        pendingPaywallSource = nil
        showPaywall(from: source)
    }
}
