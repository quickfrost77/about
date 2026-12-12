import SwiftUI

struct RootView: View {
    @AppStorage(SettingsKey.hasOnboarded) private var hasOnboarded = false
    @Environment(StoreManager.self) private var store
    @Environment(FastingController.self) private var controller
    @Environment(AppRouter.self) private var router
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        @Bindable var router = router
        TabView(selection: $router.selectedTab) {
            TimerView()
                .tabItem { Label("Fast", systemImage: "timer") }
                .tag(AppRouter.Tab.timer)
            HistoryView()
                .tabItem { Label("Progress", systemImage: "chart.bar.fill") }
                .tag(AppRouter.Tab.history)
            LearnView()
                .tabItem { Label("Learn", systemImage: "book.fill") }
                .tag(AppRouter.Tab.learn)
            ProfileView()
                .tabItem { Label("Me", systemImage: "person.crop.circle") }
                .tag(AppRouter.Tab.profile)
        }
        .fullScreenCover(isPresented: Binding(get: { !hasOnboarded }, set: { hasOnboarded = !$0 })) {
            OnboardingView()
        }
        .sheet(isPresented: Binding(get: { router.paywallSource != nil && hasOnboarded },
                                    set: { if !$0 { router.paywallSource = nil } })) {
            PaywallView(source: router.paywallSource ?? "unknown")
        }
        .onChange(of: scenePhase) { _, phase in
            guard phase == .active else { return }
            controller.reloadActive()
            Task {
                await store.refreshEntitlements()
                controller.publishSharedState(isPremium: store.isPremium)
                if store.isPremium { await CycleSync.run() }
            }
        }
        .onChange(of: store.isPremium) { _, premium in
            // Buying, a lapse or a refund changes which plan runs and what the widget shows.
            controller.publishSharedState(isPremium: premium)
            controller.applySettingsToActiveFast(isPremium: premium)
        }
        .onOpenURL { url in
            // Widgets link to bloomfast://timer.
            if url.host == "timer" { router.selectedTab = .timer }
        }
    }
}
