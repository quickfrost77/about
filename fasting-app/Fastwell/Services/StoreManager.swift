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

    var isPremium: Bool { !purchasedProductIDs.isEmpty }

    var yearly: Product? { products.first { $0.id == ProductID.yearly } }
    var monthly: Product? { products.first { $0.id == ProductID.monthly } }
    var lifetime: Product? { products.first { $0.id == ProductID.lifetime } }

    init() {
        updatesTask = observeTransactionUpdates()
        Task {
            await loadProducts()
            await refreshEntitlements()
        }
    }

    deinit { updatesTask?.cancel() }

    func loadProducts() async {
        guard !isLoadingProducts else { return }
        isLoadingProducts = true
        defer { isLoadingProducts = false }
        do {
            let loaded = try await Product.products(for: ProductID.all)
            products = loaded.sorted { ProductID.sortIndex($0.id) < ProductID.sortIndex($1.id) }
            loadError = products.isEmpty ? String(localized: "Plans are unavailable right now. Please try again later.") : nil
            for product in products {
                if let subscription = product.subscription {
                    introOfferEligibility[product.id] = await subscription.isEligibleForIntroOffer
                }
            }
        } catch {
            loadError = String(localized: "Couldn't reach the App Store. Check your connection and try again.")
            Analytics.log(.productsFailed, ["error": error.localizedDescription])
        }
    }

    func purchase(_ product: Product) async throws -> PurchaseOutcome {
        Analytics.log(.purchaseStarted, ["product": product.id])
        let result = try await product.purchase()
        switch result {
        case .success(let verification):
            let transaction = try checkVerified(verification)
            await transaction.finish()
            await refreshEntitlements()
            Analytics.log(.purchaseCompleted, ["product": product.id])
            return .purchased
        case .pending:
            return .pending
        case .userCancelled:
            Analytics.log(.purchaseCancelled, ["product": product.id])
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
            guard case .verified(let transaction) = result, transaction.revocationDate == nil else { continue }
            if let expiration = transaction.expirationDate, expiration < Date() { continue }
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
