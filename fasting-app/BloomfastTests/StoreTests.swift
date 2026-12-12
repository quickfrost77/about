// Purchase and entitlement tests against the local StoreKit configuration
// (Bloomfast.storekit). They need the iOS app, so SwiftPM (Linux/macOS) skips them.
#if !canImport(BloomfastCore) && canImport(StoreKitTest)
import XCTest
import StoreKit
import StoreKitTest
@testable import Bloomfast

@MainActor
final class StoreTests: XCTestCase {
    private var session: SKTestSession!

    override func setUp() async throws {
        session = try SKTestSession(configurationFileNamed: "Bloomfast")
        session.resetToDefaultState()
        session.disableDialogs = true
        session.clearTransactions()
    }

    override func tearDown() async throws {
        session?.clearTransactions()
        session = nil
    }

    func testProductsLoadWithTrialOnYearly() async throws {
        let store = StoreManager()
        await store.loadProducts()
        XCTAssertEqual(store.products.map(\.id), [ProductID.yearly, ProductID.monthly, ProductID.lifetime])
        let yearly = try XCTUnwrap(store.yearly)
        XCTAssertTrue(store.hasFreeTrial(yearly), "New customers get the yearly free trial")
        XCTAssertFalse(store.hasFreeTrial(try XCTUnwrap(store.monthly)))
        XCTAssertEqual(store.paywallOptions.count, 3)
        XCTAssertNil(store.loadError)
    }

    func testYearlyPurchaseUnlocksPremiumUntilItExpires() async throws {
        let store = StoreManager()
        await store.loadProducts()
        await store.refreshEntitlements()
        XCTAssertFalse(store.isPremium)

        let outcome = try await store.purchase(try XCTUnwrap(store.yearly))
        XCTAssertEqual(outcome, .purchased)
        XCTAssertTrue(store.isPremium)

        try session.expireSubscription(productIdentifier: ProductID.yearly)
        await store.refreshEntitlements()
        XCTAssertFalse(store.isPremium, "An expired subscription must lock Premium again")
    }

    func testLifetimePurchaseUnlocksPremium() async throws {
        let store = StoreManager()
        await store.loadProducts()
        let outcome = try await store.purchase(try XCTUnwrap(store.lifetime))
        XCTAssertEqual(outcome, .purchased)
        XCTAssertTrue(store.isPremium)
    }

    func testRefundLocksPremium() async throws {
        let store = StoreManager()
        await store.loadProducts()
        _ = try await store.purchase(try XCTUnwrap(store.monthly))
        XCTAssertTrue(store.isPremium)

        let transaction = try XCTUnwrap(session.allTransactions().first { $0.productIdentifier == ProductID.monthly })
        try session.refundTransaction(identifier: UInt(transaction.identifier))
        await store.refreshEntitlements()
        XCTAssertFalse(store.isPremium, "A refunded purchase must lock Premium again")
    }
}
#endif
