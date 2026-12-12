import SwiftUI
import StoreKit
import UserNotifications

/// Custom paywall that follows App Review guideline 3.1.2: price and billing period
/// are the most prominent terms, trial length is stated, and Restore, Terms and
/// Privacy links are always visible.
struct PaywallView: View {
    let source: String
    var onFinish: (() -> Void)?

    @Environment(StoreManager.self) private var store
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL

    @State private var selectedID: String = ProductID.yearly
    @State private var isPurchasing = false
    @State private var errorMessage: String?
    @State private var didClose = false
    @State private var restoreMessage: String?

    private var options: [PaywallOption] { store.paywallOptions }
    private var selected: PaywallOption? { options.first { $0.id == selectedID } }

    var body: some View {
        ZStack(alignment: .topTrailing) {
            ScrollView {
                VStack(spacing: 24) {
                    header
                    features
                    plans
                    if let selected, selected.hasTrial {
                        TrialTimeline(trialLength: selected.trialLength ?? "")
                    }
                }
                .padding(.horizontal, 20)
                .padding(.top, 48)
                .padding(.bottom, 24)
            }
            .safeAreaInset(edge: .bottom) { footer }

            Button {
                close(purchased: false)
            } label: {
                Image(systemName: "xmark")
                    .font(.body.weight(.semibold))
                    .foregroundStyle(.secondary)
                    .padding(10)
                    .background(.thinMaterial, in: Circle())
            }
            .accessibilityLabel(Text("Close"))
            .padding()
        }
        .task {
            if options.isEmpty { await store.loadProducts() }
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
        .onChange(of: store.isPremium) { _, premium in
            if premium { close(purchased: true) }
        }
    }

    private var header: some View {
        VStack(spacing: 10) {
            Image(systemName: "crown.fill")
                .font(.system(size: 44))
                .foregroundStyle(Theme.premiumGradient)
            Text("Unlock Bloomfast Premium")
                .font(.largeTitle.bold())
                .multilineTextAlignment(.center)
            Text("Your cycle forecast, every plan, and insights that keep you on track.")
                .font(.body)
                .foregroundStyle(.secondary)
                .multilineTextAlignment(.center)
        }
    }

    private var features: some View {
        VStack(alignment: .leading, spacing: 12) {
            ForEach(PremiumFeature.allCases, id: \.self) { feature in
                Label {
                    Text(LocalizedStringKey(feature.title))
                } icon: {
                    Image(systemName: feature.symbol).foregroundStyle(Theme.fastingGradient)
                }
                .font(.subheadline.weight(.medium))
            }
        }
        .card()
    }

    @ViewBuilder
    private var plans: some View {
        if options.isEmpty {
            VStack(spacing: 12) {
                if let error = store.loadError {
                    Text(error).font(.footnote).foregroundStyle(.secondary).multilineTextAlignment(.center)
                    Button("Try again") { Task { await store.loadProducts() } }
                } else {
                    ProgressView()
                }
            }
            .frame(maxWidth: .infinity, minHeight: 120)
        } else {
            VStack(spacing: 12) {
                ForEach(options) { option in
                    PlanOption(option: option, isSelected: option.id == selectedID, badge: badge(for: option))
                        .onTapGesture { selectedID = option.id }
                }
            }
        }
    }

    private func badge(for option: PaywallOption) -> String? {
        guard option.id == ProductID.yearly,
              let monthly = options.first(where: { $0.id == ProductID.monthly }), monthly.priceValue > 0 else { return nil }
        let yearlyFromMonthly = monthly.priceValue * 12
        let saving = (yearlyFromMonthly - option.priceValue) / yearlyFromMonthly
        let percent = Int(truncating: NSDecimalNumber(decimal: saving * 100))
        return percent > 0 ? String(localized: "Save \(percent)%") : nil
    }

    private var footer: some View {
        VStack(spacing: 10) {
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
            .disabled(selected == nil || isPurchasing)

            Text(billingTerms)
                .font(.caption)
                .foregroundStyle(.secondary)
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)

            HStack(spacing: 16) {
                Button("Restore") {
                    Task {
                        await store.restore()
                        if !store.isPremium { restoreMessage = String(localized: "No previous purchases were found for this Apple ID.") }
                    }
                }
                Button("Terms") { openURL(AppConfig.termsURL) }
                Button("Privacy") { openURL(AppConfig.privacyURL) }
            }
            .font(.caption.weight(.medium))
            .foregroundStyle(.secondary)
        }
        .padding(.horizontal, 20)
        .padding(.top, 12)
        .padding(.bottom, 8)
        .background(.bar)
    }

    private var ctaTitle: String {
        guard let selected else { return String(localized: "Continue") }
        if selected.hasTrial, let length = selected.trialLength {
            return String(localized: "Start \(length) free trial")
        }
        return selected.period == nil ? String(localized: "Buy once") : String(localized: "Continue")
    }

    private var billingTerms: String {
        guard let selected else { return "" }
        guard let period = selected.period else {
            return String(localized: "\(selected.price) once. Yours forever, no subscription.")
        }
        if selected.hasTrial, let length = selected.trialLength {
            return String(localized: "\(length) free trial, then \(selected.price) per \(period). Cancel anytime in Settings at least 24 hours before the trial ends.")
        }
        return String(localized: "\(selected.price) per \(period). Renews automatically. Cancel anytime in Settings.")
    }

    private func purchase() async {
        guard let product = store.products.first(where: { $0.id == selectedID }) else { return }
        isPurchasing = true
        defer { isPurchasing = false }
        do {
            let hadTrial = store.hasFreeTrial(product)
            if try await store.purchase(product) == .purchased {
                if hadTrial, let offer = product.subscription?.introductoryOffer {
                    let days = offer.period.unit == .week ? offer.period.value * 7 : offer.period.value
                    // The paywall promises this reminder, so make sure we're allowed to send it.
                    Task {
                        await NotificationManager.requestAuthorizationIfUndetermined()
                        TrialReminder.schedule(trialDays: days)
                    }
                }
                close(purchased: true)
            }
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    private func close(purchased: Bool) {
        guard !didClose else { return }
        didClose = true
        if !purchased { Analytics.log(.paywallDismissed, ["source": source]) }
        onFinish?()
        dismiss()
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
            VStack(alignment: .leading, spacing: 3) {
                HStack(spacing: 6) {
                    Text(option.name).font(.headline)
                    if let badge {
                        Text(badge)
                            .font(.caption2.weight(.bold))
                            .foregroundStyle(.white)
                            .padding(.horizontal, 7).padding(.vertical, 2)
                            .background(Theme.fastingGradient, in: Capsule())
                    }
                }
                if option.hasTrial, let length = option.trialLength {
                    Text("\(length) free trial").font(.caption).foregroundStyle(.secondary)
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
        .padding()
        .background(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .strokeBorder(isSelected ? AnyShapeStyle(Theme.fastingGradient) : AnyShapeStyle(.quaternary), lineWidth: isSelected ? 2.5 : 1)
        )
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }
}

/// "How your trial works" timeline: transparency here measurably reduces refund
/// requests and trial-cancellation anxiety.
private struct TrialTimeline: View {
    let trialLength: String

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("How your free trial works").font(.headline)
            row(symbol: "lock.open.fill", title: "Today", text: "Get full access to every Premium feature.")
            row(symbol: "bell.fill", title: "2 days before it ends", text: "We'll send you a reminder.")
            row(symbol: "crown.fill", title: "When the trial ends", text: "Your subscription starts unless you cancel.")
        }
        .card()
    }

    private func row(symbol: String, title: LocalizedStringKey, text: LocalizedStringKey) -> some View {
        HStack(alignment: .top, spacing: 12) {
            Image(systemName: symbol).foregroundStyle(Theme.fastingGradient).frame(width: 24)
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.subheadline.weight(.semibold))
                Text(text).font(.footnote).foregroundStyle(.secondary)
            }
        }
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
    @Environment(AppRouter.self) private var router

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack { Text(title).font(.headline); Spacer(); PremiumBadge() }
            Text(message).font(.subheadline).foregroundStyle(.secondary)
            Button("Unlock with Premium") { router.showPaywall(from: source) }
                .buttonStyle(PrimaryButtonStyle(gradient: Theme.premiumGradient))
        }
        .card()
    }
}
