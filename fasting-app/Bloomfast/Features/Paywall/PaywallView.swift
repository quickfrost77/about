import SwiftUI
import StoreKit
import UserNotifications

/// Custom paywall that follows App Review guideline 3.1.2: price and billing period
/// are the most prominent terms, trial length and end date are stated next to the
/// button, and Restore, Terms and Privacy links are always visible.
/// It leads with what matters to her: where it was opened from, her life stage and plan.
struct PaywallView: View {
    let source: String
    var onFinish: (() -> Void)?

    @Environment(StoreManager.self) private var store
    @Environment(FastingController.self) private var controller
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL
    @AppStorage(SettingsKey.lifeStage) private var lifeStageRaw = LifeStage.notTracking.rawValue
    @AppStorage(SettingsKey.selectedPlanID) private var selectedPlanID = FastingPlan.defaultPlan.id

    @State private var selectedID: String = ProductID.yearly
    @State private var isPurchasing = false
    @State private var isRestoring = false
    @State private var errorMessage: String?
    @State private var didClose = false
    @State private var didLogShown = false
    @State private var restoreMessage: String?
    @State private var showPending = false
    @State private var showAllFeatures = false
    @State private var notificationsDenied = false

    private var options: [PaywallOption] { store.paywallOptions }
    private var selected: PaywallOption? { options.first { $0.id == selectedID } }
    private var lifeStage: LifeStage { LifeStage(rawValue: lifeStageRaw) ?? .notTracking }
    private var pitch: PaywallPitch {
        PaywallPitch.make(source: source, lifeStage: lifeStage,
                          plan: FastingPlan.plan(withID: selectedPlanID) ?? .defaultPlan)
    }

    var body: some View {
        ZStack(alignment: .topTrailing) {
            ScrollView {
                VStack(spacing: 20) {
                    header
                    plans
                    features
                    if let selected, selected.hasTrial, let days = selected.trialDays {
                        TrialTimeline(days: days, notificationsDenied: notificationsDenied)
                    }
                }
                .padding(.horizontal, 20)
                .padding(.top, 44)
                .padding(.bottom, 24)
            }
            .safeAreaInset(edge: .bottom) { footer }

            Button {
                close(purchased: false)
            } label: {
                Image(systemName: "xmark")
                    .font(.body.weight(.semibold))
                    .foregroundStyle(.secondary)
                    .frame(width: 34, height: 34)
                    .background(.thinMaterial, in: Circle())
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
            }
            .accessibilityLabel(Text("Close"))
            .padding(.trailing, 8)
            .padding(.top, 4)
        }
        .onAppear {
            // Logged here rather than by whoever opened it, so the onboarding paywall counts too.
            guard !didLogShown else { return }
            didLogShown = true
            Analytics.log(.paywallShown, ["source": source])
        }
        .task {
            if options.isEmpty { await store.loadProducts() }
            let status = await UNUserNotificationCenter.current().notificationSettings().authorizationStatus
            notificationsDenied = status == .denied
        }
        .alert("Purchase failed", isPresented: Binding(get: { errorMessage != nil }, set: { if !$0 { errorMessage = nil } })) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(errorMessage ?? "")
        }
        .alert("Restore purchases", isPresented: Binding(get: { restoreMessage != nil }, set: { if !$0 { restoreMessage = nil } })) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(restoreMessage ?? "")
        }
        .alert("Waiting for approval", isPresented: $showPending) {
            Button("OK", role: .cancel) {}
        } message: {
            Text("Your purchase is waiting for approval. Premium unlocks as soon as it's confirmed.")
        }
        .onChange(of: store.isPremium) { _, premium in
            if premium { close(purchased: true) }
        }
    }

    // MARK: Header

    private var header: some View {
        VStack(spacing: 8) {
            Image(systemName: "crown.fill")
                .font(.largeTitle)
                .foregroundStyle(Theme.premiumGradient)
                .accessibilityHidden(true)
            headline
                .font(.title.bold())
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityAddTraits(.isHeader)
                .accessibilityIdentifier("paywall.headline")
            subtitle
                .font(.body)
                .foregroundStyle(.secondary)
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    private var headline: Text {
        switch pitch {
        case .unlockPlan(let name): Text("Unlock your \(name) plan")
        case .cycle: Text("Plan your fasts around your cycle")
        case .perimenopause: Text("Fasting that fits perimenopause")
        case .menopause: Text("A steady routine after menopause")
        case .forecast: Text("See your next 7 days")
        case .history: Text("Keep your full history")
        case .insights: Text("See your trends and streaks")
        case .weight: Text("Track your weight trend")
        case .generic: Text("Unlock Bloomfast Premium")
        }
    }

    private var subtitle: Text {
        switch pitch {
        case .cycle, .forecast: Text("Your cycle forecast, every plan, and insights that keep you on track.")
        default: Text("Every plan, body-stage alerts and insights that keep you on track.")
        }
    }

    // MARK: Plans

    @ViewBuilder
    private var plans: some View {
        if options.isEmpty {
            VStack(spacing: 12) {
                if let error = store.loadError {
                    Text(error).font(.footnote).foregroundStyle(.secondary).multilineTextAlignment(.center)
                    Button("Try again") { Task { await store.loadProducts() } }
                        .frame(minHeight: 44)
                } else {
                    ProgressView()
                }
            }
            .frame(maxWidth: .infinity, minHeight: 120)
        } else {
            VStack(spacing: 10) {
                ForEach(options) { option in
                    let isSelected = option.id == selectedID
                    Button {
                        selectedID = option.id
                    } label: {
                        PlanOption(option: option, isSelected: isSelected, badge: badge(for: option))
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(isSelected ? .isSelected : [])
                }
            }
        }
    }

    private func badge(for option: PaywallOption) -> String? {
        guard option.id == ProductID.yearly,
              let monthly = options.first(where: { $0.id == ProductID.monthly }),
              let percent = PaywallMath.yearlySavingPercent(monthly: monthly.priceValue, yearly: option.priceValue)
        else { return nil }
        return String(localized: "Save \(percent)%")
    }

    // MARK: Features

    private var features: some View {
        let all = pitch.features(lifeStage: lifeStage)
        let shown = showAllFeatures ? all : Array(all.prefix(4))
        return VStack(alignment: .leading, spacing: 12) {
            Text("Premium includes").font(.headline).accessibilityAddTraits(.isHeader)
            ForEach(shown, id: \.self) { feature in
                Label {
                    Text(LocalizedStringKey(feature.title))
                } icon: {
                    Image(systemName: feature.symbol)
                        .foregroundStyle(Theme.fastingGradient)
                        .frame(width: 24)
                }
                .font(.subheadline.weight(.medium))
            }
            if shown.count < all.count {
                Button {
                    withAnimation { showAllFeatures = true }
                } label: {
                    Text("See all \(all.count) features")
                        .font(.subheadline.weight(.semibold))
                        .frame(minHeight: 44)
                        .contentShape(Rectangle())
                }
            }
        }
        .card()
    }

    // MARK: Footer

    private var footer: some View {
        VStack(spacing: 8) {
            if let selected {
                Text(priceLine(for: selected))
                    .font(.footnote.weight(.semibold))
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("paywall.priceLine")
            }
            Button {
                Task { await purchase() }
            } label: {
                if isPurchasing {
                    ProgressView().tint(.white)
                } else {
                    Text(ctaTitle)
                }
            }
            .buttonStyle(PrimaryButtonStyle())
            .disabled(selected == nil || isPurchasing || isRestoring)

            if let cancelTerms {
                Text(cancelTerms)
                    .font(.caption)
                    .foregroundStyle(.secondary)
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
            }

            HStack(spacing: 8) {
                Button {
                    Task { await restore() }
                } label: {
                    Group {
                        if isRestoring { ProgressView() } else { Text("Restore") }
                    }
                    .footerLinkFrame()
                }
                .disabled(isRestoring || isPurchasing)
                Button { openURL(AppConfig.termsURL) } label: { Text("Terms").footerLinkFrame() }
                Button { openURL(AppConfig.privacyURL) } label: { Text("Privacy").footerLinkFrame() }
            }
            .font(.caption.weight(.medium))
            .foregroundStyle(.secondary)
        }
        .padding(.horizontal, 20)
        .padding(.top, 10)
        .background(.bar)
    }

    private var ctaTitle: String {
        guard let selected else { return String(localized: "Continue") }
        if selected.hasTrial, let length = selected.trialLength {
            return String(localized: "Start \(length) free trial")
        }
        if let period = selected.period {
            return String(localized: "Subscribe for \(selected.price) per \(period)")
        }
        return String(localized: "Buy once")
    }

    /// What she pays and when, right above the button.
    private func priceLine(for option: PaywallOption) -> String {
        guard let period = option.period else {
            return String(localized: "\(option.price) once. Yours forever, no subscription.")
        }
        if option.hasTrial, let days = option.trialDays {
            let end = PaywallMath.trialDates(days: days).end.formatted(.dateTime.day().month(.abbreviated))
            return String(localized: "No payment today. Free until \(end), then \(option.price) per \(period).")
        }
        return String(localized: "\(option.price) per \(period). Renews automatically.")
    }

    private var cancelTerms: String? {
        guard let selected, selected.isSubscription else { return nil }
        return selected.hasTrial
            ? String(localized: "Cancel anytime in Settings at least 24 hours before the trial ends.")
            : String(localized: "Cancel anytime in Settings.")
    }

    // MARK: Actions

    private func purchase() async {
        guard let product = store.products.first(where: { $0.id == selectedID }) else { return }
        let trialDays = selected?.hasTrial == true ? selected?.trialDays : nil
        isPurchasing = true
        defer { isPurchasing = false }
        do {
            switch try await store.purchase(product, source: source) {
            case .purchased:
                if let trialDays {
                    // The paywall promises this reminder, so make sure we're allowed to send it.
                    Task {
                        await NotificationManager.requestAuthorizationIfUndetermined()
                        TrialReminder.schedule(trialDays: trialDays)
                    }
                }
                close(purchased: true)
            case .pending:
                // Ask to Buy or extra bank authentication: Premium unlocks via Transaction.updates later.
                showPending = true
            case .cancelled:
                break
            }
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    private func restore() async {
        isRestoring = true
        defer { isRestoring = false }
        await store.restore()
        if !store.isPremium { restoreMessage = String(localized: "No previous purchases were found for this Apple ID.") }
    }

    private func close(purchased: Bool) {
        guard !didClose else { return }
        didClose = true
        let awaiting = UserDefaults.standard.string(forKey: SettingsKey.planAwaitingPurchase)
        UserDefaults.standard.removeObject(forKey: SettingsKey.planAwaitingPurchase)
        if purchased, let awaiting, FastingPlan.plan(withID: awaiting) != nil {
            // She opened this paywall by tapping a Premium plan: switch to it now she has it.
            selectedPlanID = awaiting
            controller.publishSharedState(isPremium: true)
        }
        if !purchased { Analytics.log(.paywallDismissed, ["source": source]) }
        onFinish?()
        dismiss()
    }
}

private extension View {
    /// Restore / Terms / Privacy: small text, but a full 44 pt touch target.
    func footerLinkFrame() -> some View {
        frame(minWidth: 64, minHeight: 44).contentShape(Rectangle())
    }
}

private struct PlanOption: View {
    let option: PaywallOption
    let isSelected: Bool
    let badge: String?

    var body: some View {
        HStack(spacing: 14) {
            Image(systemName: isSelected ? "checkmark.circle.fill" : "circle")
                .font(.title2)
                .foregroundStyle(isSelected ? AnyShapeStyle(Theme.fastingGradient) : AnyShapeStyle(.tertiary))
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 3) {
                HStack(spacing: 6) {
                    Text(option.name).font(.headline)
                    if let badge {
                        Text(badge)
                            .font(.caption2.weight(.bold))
                            .foregroundStyle(.white)
                            .padding(.horizontal, 7).padding(.vertical, 2)
                            .background(Theme.fastingGradient, in: Capsule())
                            .accessibilityIdentifier("paywall.saveBadge")
                    }
                }
                if option.hasTrial, let length = option.trialLength {
                    if let weekly = option.weeklyPrice {
                        Text("\(length) free trial · \(weekly) per week").font(.caption).foregroundStyle(.secondary)
                    } else {
                        Text("\(length) free trial").font(.caption).foregroundStyle(.secondary)
                    }
                } else if let weekly = option.weeklyPrice {
                    Text("\(weekly) per week").font(.caption).foregroundStyle(.secondary)
                }
            }
            Spacer()
            VStack(alignment: .trailing, spacing: 2) {
                Text(option.price).font(.headline)
                Text(option.period.map { String(localized: "per \($0)") } ?? String(localized: "one-time"))
                    .font(.caption).foregroundStyle(.secondary)
            }
        }
        .padding(14)
        .background(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .strokeBorder(isSelected ? AnyShapeStyle(Theme.fastingGradient) : AnyShapeStyle(.quaternary), lineWidth: isSelected ? 2.5 : 1)
        )
        .contentShape(Rectangle())
    }
}

/// "How your free trial works", with real dates. Transparency here reduces refund
/// requests and trial-cancellation anxiety, and the reminder promise is only made
/// when notifications can actually be sent.
private struct TrialTimeline: View {
    let days: Int
    let notificationsDenied: Bool

    var body: some View {
        let dates = PaywallMath.trialDates(days: days)
        VStack(alignment: .leading, spacing: 14) {
            Text("How your free trial works").font(.headline).accessibilityAddTraits(.isHeader)
            row(symbol: "lock.open.fill", title: Text("Today"), text: Text("Get full access to every Premium feature."))
            row(symbol: "bell.fill", title: Text(dates.reminder, format: .dateTime.weekday(.wide).day().month(.wide)),
                text: notificationsDenied
                    ? Text("Turn on notifications for Bloomfast in Settings and we'll remind you before the trial ends.")
                    : Text("We'll send you a reminder."))
            row(symbol: "crown.fill", title: Text(dates.end, format: .dateTime.weekday(.wide).day().month(.wide)),
                text: Text("Your subscription starts unless you cancel."))
        }
        .card()
    }

    private func row(symbol: String, title: Text, text: Text) -> some View {
        HStack(alignment: .top, spacing: 12) {
            Image(systemName: symbol).foregroundStyle(Theme.fastingGradient).frame(width: 24).accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                title.font(.subheadline.weight(.semibold))
                text.font(.footnote).foregroundStyle(.secondary)
            }
        }
        .accessibilityElement(children: .combine)
    }
}

enum TrialReminder {
    static func schedule(trialDays: Int) {
        let center = UNUserNotificationCenter.current()
        let content = UNMutableNotificationContent()
        content.title = String(localized: "Your free trial ends in 2 days")
        content.body = String(localized: "Keep Premium to stay on track, or cancel anytime in Settings.")
        let seconds = TimeInterval(max(trialDays - 2, 1) * 24 * 3600)
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: seconds, repeats: false)
        center.add(UNNotificationRequest(identifier: "trial.reminder", content: content, trigger: trigger))
    }
}

/// Small inline call-to-action used by gated features.
struct PremiumLockedCard: View {
    let title: LocalizedStringKey
    let message: LocalizedStringKey
    let source: String
    /// True inside a grouped List, where the default card colour would match the list.
    var grouped = false
    @Environment(AppRouter.self) private var router

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack { Text(title).font(.headline); Spacer(); PremiumBadge() }
            Text(message).font(.subheadline).foregroundStyle(.secondary)
            Button("Unlock with Premium") { router.showPaywall(from: source) }
                .buttonStyle(PrimaryButtonStyle(gradient: Theme.premiumGradient, foreground: Theme.onPremium))
        }
        .card(grouped: grouped)
    }
}
