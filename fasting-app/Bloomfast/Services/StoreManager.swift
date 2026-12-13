import Foundation
import StoreKit
import Observation

/// StoreKit 2 purchase flow and entitlement state. No server needed: entitlements
/// come from on-device, Apple-signed transactions (`Transaction.currentEntitlements`).
@MainActor
@Observable
final class StoreManager {
    enum PurchaseOutcome { case purchased, cancelled, pending }

    private(set) var products: [Product] = []
    private(set) var purchasedProductIDs: Set<String> = []
    private(set) var introOfferEligibility: [String: Bool] = [:]
    private(set) var isLoadingProducts = false
    private(set) var loadError: String?

    @ObservationIgnored private var updatesTask: Task<Void, Never>?

    #if DEBUG
    /// Debug-only overrides used by screenshot mode and UI tests (see ScreenshotMode.swift).
    var debugPremium: Bool?
    var debugOptions: [PaywallOption]?

    var isPremium: Bool { debugPremium ?? !purchasedProductIDs.isEmpty }

    /// What the paywall shows: real App Store products, or sample data in screenshot mode.
    var paywallOptions: [PaywallOption] {
        debugOptions ?? products.map { PaywallOption(product: $0, hasTrial: hasFreeTrial($0)) }
    }
    #else
    var isPremium: Bool { !purchasedProductIDs.isEmpty }

    var paywallOptions: [PaywallOption] {
        products.map { PaywallOption(product: $0, hasTrial: hasFreeTrial($0)) }
    }
    #endif

    var yearly: Product? { products.first { $0.id == ProductID.yearly } }
    var monthly: Product? { products.first { $0.id == ProductID.monthly } }
    var lifetime: Product? { products.first { $0.id == ProductID.lifetime } }

    init() {
        updatesTask = observeTransactionUpdates()
        Task {
            // Entitlements are on-device and fast; check them before the network product fetch
            // so a paying user never looks free on a slow or offline launch.
            await refreshEntitlements()
            await loadProducts()
        }
    }

    deinit { updatesTask?.cancel() }

    func loadProducts() async {
        guard !isLoadingProducts else { return }
        isLoadingProducts = true
        defer { isLoadingProducts = false }
        do {
            let loaded = try await Product.products(for: ProductID.all)
            // Check trial eligibility before publishing the products, so the paywall never
            // flashes a no-trial version (and a different button) while this resolves.
            for product in loaded {
                if let subscription = product.subscription {
                    introOfferEligibility[product.id] = await subscription.isEligibleForIntroOffer
                }
            }
            products = loaded.sorted { ProductID.sortIndex($0.id) < ProductID.sortIndex($1.id) }
            loadError = products.isEmpty ? String(localized: "Plans are unavailable right now. Please try again later.") : nil
        } catch {
            loadError = String(localized: "Couldn't reach the App Store. Check your connection and try again.")
            Analytics.log(.productsFailed, ["error": error.localizedDescription])
        }
    }

    /// `source` is where the paywall was opened (onboarding, cycle_forecast, ...) so the
    /// funnel can be read per entry point.
    func purchase(_ product: Product, source: String = "unknown") async throws -> PurchaseOutcome {
        let info = ["product": product.id, "source": source, "trial": hasFreeTrial(product) ? "yes" : "no"]
        Analytics.log(.purchaseStarted, info)
        let result = try await product.purchase()
        switch result {
        case .success(let verification):
            let transaction = try checkVerified(verification)
            await transaction.finish()
            await refreshEntitlements()
            Analytics.log(.purchaseCompleted, info)
            return .purchased
        case .pending:
            Analytics.log(.purchasePending, info)
            return .pending
        case .userCancelled:
            Analytics.log(.purchaseCancelled, info)
            return .cancelled
        @unknown default:
            return .cancelled
        }
    }

    /// Restore is required by App Review for any app selling subscriptions.
    func restore() async {
        try? await AppStore.sync()
        await refreshEntitlements()
        Analytics.log(.restoreTapped, ["premium": isPremium ? "yes" : "no"])
    }

    func refreshEntitlements() async {
        var active = Set<String>()
        for await result in Transaction.currentEntitlements {
            // currentEntitlements already leaves out expired subscriptions and keeps those in a
            // billing grace period, so expiry dates aren't checked again here.
            guard case .verified(let transaction) = result, transaction.revocationDate == nil else { continue }
            active.insert(transaction.productID)
        }
        purchasedProductIDs = active
        AppConfig.sharedDefaults.set(!active.isEmpty, forKey: "isPremium")
    }

    func hasFreeTrial(_ product: Product) -> Bool {
        guard let offer = product.subscription?.introductoryOffer, offer.paymentMode == .freeTrial else { return false }
        return introOfferEligibility[product.id] ?? false
    }

    private func observeTransactionUpdates() -> Task<Void, Never> {
        Task.detached { [weak self] in
            for await result in Transaction.updates {
                if case .verified(let transaction) = result {
                    await transaction.finish()
                }
                await self?.refreshEntitlements()
            }
        }
    }

    private func checkVerified<T>(_ result: VerificationResult<T>) throws -> T {
        switch result {
        case .unverified(_, let error): throw error
        case .verified(let value): return value
        }
    }
}

// MARK: - Paywall display model

/// A purchasable plan as the paywall displays it. Built from a StoreKit `Product`,
/// or from sample values so the paywall can be previewed without the App Store.
struct PaywallOption: Identifiable, Equatable {
    let id: String
    let name: String
    let price: String
    let priceValue: Decimal
    /// "year" / "month"; nil for one-time purchases.
    let period: String?
    let weeklyPrice: String?
    let trialLength: String?
    /// Length of the free trial in days, for the dated trial line and the reminder.
    let trialDays: Int?
    let hasTrial: Bool

    var isSubscription: Bool { period != nil }

    init(id: String, name: String, price: String, priceValue: Decimal, period: String?,
         weeklyPrice: String?, trialLength: String?, trialDays: Int?, hasTrial: Bool) {
        self.id = id
        self.name = name
        self.price = price
        self.priceValue = priceValue
        self.period = period
        self.weeklyPrice = weeklyPrice
        self.trialLength = trialLength
        self.trialDays = trialDays
        self.hasTrial = hasTrial
    }

    init(product: Product, hasTrial: Bool) {
        let isMonthly = product.subscription?.subscriptionPeriod.unit == .month
            && product.subscription?.subscriptionPeriod.value == 1
        self.init(id: product.id, name: product.displayName, price: product.displayPrice, priceValue: product.price,
                  period: product.subscription == nil ? nil : product.periodLabel,
                  weeklyPrice: isMonthly ? nil : product.weeklyEquivalent,
                  trialLength: product.trialLength, trialDays: product.trialDays, hasTrial: hasTrial)
    }

    /// US prices from docs/02-monetization-strategy.md.
    static let samples: [PaywallOption] = [
        PaywallOption(id: ProductID.yearly, name: "Yearly", price: "$49.99", priceValue: 49.99, period: String(localized: "year"),
                      weeklyPrice: "$0.96", trialLength: String(localized: "\(Int(7))-day"), trialDays: 7, hasTrial: true),
        PaywallOption(id: ProductID.monthly, name: "Monthly", price: "$9.99", priceValue: 9.99, period: String(localized: "month"),
                      weeklyPrice: nil, trialLength: nil, trialDays: nil, hasTrial: false),
        PaywallOption(id: ProductID.lifetime, name: "Lifetime", price: "$99.99", priceValue: 99.99, period: nil,
                      weeklyPrice: nil, trialLength: nil, trialDays: nil, hasTrial: false),
    ]
}

// MARK: - Price formatting helpers used by the paywall

extension Product {
    var periodLabel: String {
        guard let period = subscription?.subscriptionPeriod else { return String(localized: "one-time") }
        switch period.unit {
        case .day: return period.value == 7 ? String(localized: "week") : String(localized: "day")
        case .week: return String(localized: "week")
        case .month: return period.value == 12 ? String(localized: "year") : String(localized: "month")
        case .year: return String(localized: "year")
        @unknown default: return ""
        }
    }

    /// Price divided into weeks, e.g. "$0.96 / week" for a $49.99 yearly plan.
    var weeklyEquivalent: String? {
        guard let period = subscription?.subscriptionPeriod else { return nil }
        let weeks: Decimal
        switch period.unit {
        case .year: weeks = 52 * Decimal(period.value)
        case .month: weeks = Decimal(period.value) * 52 / 12
        case .week: weeks = Decimal(period.value)
        case .day: weeks = Decimal(period.value) / 7
        @unknown default: return nil
        }
        guard weeks > 0 else { return nil }
        return (price / weeks).formatted(priceFormatStyle)
    }

    var trialDays: Int? {
        guard let offer = subscription?.introductoryOffer, offer.paymentMode == .freeTrial else { return nil }
        let value = offer.period.value
        switch offer.period.unit {
        case .day: return value
        case .week: return value * 7
        case .month, .year:
            let now = Date()
            let component: Calendar.Component = offer.period.unit == .month ? .month : .year
            guard let end = Calendar.current.date(byAdding: component, value: value, to: now) else { return nil }
            return Calendar.current.dateComponents([.day], from: now, to: end).day
        @unknown default: return nil
        }
    }

    var trialLength: String? {
        guard let offer = subscription?.introductoryOffer, offer.paymentMode == .freeTrial else { return nil }
        let value = offer.period.value
        switch offer.period.unit {
        case .day: return String(localized: "\(value)-day")
        case .week: return String(localized: "\(value * 7)-day")
        case .month: return String(localized: "\(value)-month")
        case .year: return String(localized: "\(value)-year")
        @unknown default: return nil
        }
    }
}
