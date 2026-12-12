import SwiftUI
import SwiftData

@main
@MainActor
struct FastwellApp: App {
    private let container: ModelContainer
    @State private var store = StoreManager()
    @State private var controller: FastingController
    @State private var router = AppRouter()

    init() {
        // SwiftData's default store lives in Application Support, which doesn't exist on first launch.
        try? FileManager.default.createDirectory(at: .applicationSupportDirectory, withIntermediateDirectories: true)
        do {
            container = try ModelContainer(for: FastSession.self, WeightEntry.self)
        } catch {
            // A corrupt store should never brick the app; fall back to memory and log it.
            container = try! ModelContainer(for: FastSession.self, WeightEntry.self,
                                            configurations: ModelConfiguration(isStoredInMemoryOnly: true))
        }
        _controller = State(initialValue: FastingController(context: container.mainContext))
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

    enum Tab: Hashable { case timer, history, learn, profile }

    func showPaywall(from source: String) {
        paywallSource = source
        Analytics.log(.paywallShown, ["source": source])
    }
}
