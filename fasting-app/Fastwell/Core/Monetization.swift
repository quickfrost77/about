import Foundation

/// App Store Connect product identifiers. Keep in sync with `Fastwell.storekit`
/// and docs/02-monetization-strategy.md.
public enum ProductID {
    public static let monthly = "app.fastwell.premium.monthly"
    public static let yearly = "app.fastwell.premium.yearly"
    public static let lifetime = "app.fastwell.premium.lifetime"
    public static let subscriptionGroup = "Fastwell Premium"

    public static let all: [String] = [yearly, monthly, lifetime]

    /// Paywall display order: best value first.
    public static func sortIndex(_ id: String) -> Int { all.firstIndex(of: id) ?? all.count }
}

/// What the free tier can and cannot do. Centralised so every gate in the UI
/// asks the same question and pricing experiments change one file.
public enum PremiumFeature: String, CaseIterable, Sendable {
    case advancedPlans
    case customPlans
    case fullHistory
    case insights
    case weightTracking
    case stageAlerts
    case liveActivity
    case healthSync

    public var title: String {
        switch self {
        case .advancedPlans: "18:6, 20:4, OMAD and 36h plans"
        case .customPlans: "Custom fast lengths"
        case .fullHistory: "Unlimited history"
        case .insights: "Trends, streaks and insights"
        case .weightTracking: "Weight tracking"
        case .stageAlerts: "Body-stage alerts"
        case .liveActivity: "Lock Screen Live Activity"
        case .healthSync: "Apple Health sync"
        }
    }

    public var symbol: String {
        switch self {
        case .advancedPlans: "timer"
        case .customPlans: "slider.horizontal.3"
        case .fullHistory: "calendar"
        case .insights: "chart.bar.xaxis"
        case .weightTracking: "scalemass"
        case .stageAlerts: "bell.badge"
        case .liveActivity: "lock.iphone"
        case .healthSync: "heart.text.square"
        }
    }
}

public enum FreeTier {
    /// Days of history a free user can see.
    public static let historyDays = 7

    public static func canUse(_ plan: FastingPlan, isPremium: Bool) -> Bool {
        isPremium || !plan.isPremium
    }

    public static func visibleRecords(_ records: [FastRecord], isPremium: Bool, calendar: Calendar = .current, now: Date = Date()) -> [FastRecord] {
        guard !isPremium else { return records }
        guard let cutoff = calendar.date(byAdding: .day, value: -historyDays, to: calendar.startOfDay(for: now)) else { return records }
        return records.filter { $0.start >= cutoff || $0.isActive }
    }
}
