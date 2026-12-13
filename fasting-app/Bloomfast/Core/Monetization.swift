import Foundation

/// App Store Connect product identifiers. Keep in sync with `Bloomfast.storekit`
/// and docs/02-monetization-strategy.md.
public enum ProductID {
    public static let monthly = "app.bloomfast.premium.monthly"
    public static let yearly = "app.bloomfast.premium.yearly"
    public static let lifetime = "app.bloomfast.premium.lifetime"
    public static let subscriptionGroup = "Bloomfast Premium"

    public static let all: [String] = [yearly, monthly, lifetime]

    /// Paywall display order: best value first.
    public static func sortIndex(_ id: String) -> Int { all.firstIndex(of: id) ?? all.count }
}

/// What the free tier can and cannot do. Centralised so every gate in the UI
/// asks the same question and pricing experiments change one file.
public enum PremiumFeature: String, CaseIterable, Sendable {
    case cycleForecast
    case cycleSync
    case advancedPlans
    case stageAlerts
    case liveActivity
    case insights
    case weightTracking
    case fullHistory
    case customPlans

    public var title: String {
        switch self {
        case .cycleForecast: "7-day cycle forecast"
        case .cycleSync: "Period dates from Apple Health"
        case .advancedPlans: "18:6, 20:4, OMAD and 36h plans"
        case .stageAlerts: "Body-stage alerts"
        case .liveActivity: "Lock Screen Live Activity"
        case .insights: "Trends, streaks and insights"
        case .weightTracking: "Weight tracking with Apple Health"
        case .fullHistory: "Unlimited history"
        case .customPlans: "Custom fast lengths"
        }
    }

    public var symbol: String {
        switch self {
        case .cycleForecast: "calendar.badge.clock"
        case .cycleSync: "heart.text.square"
        case .advancedPlans: "timer"
        case .stageAlerts: "bell.badge"
        case .liveActivity: "lock.iphone"
        case .insights: "chart.bar.xaxis"
        case .weightTracking: "scalemass"
        case .fullHistory: "calendar"
        case .customPlans: "slider.horizontal.3"
        }
    }
}

public enum FreeTier {
    /// Days of history a free user can see.
    public static let historyDays = 7

    public static func canUse(_ plan: FastingPlan, isPremium: Bool) -> Bool {
        isPremium || !plan.isPremium
    }

    /// The plan the app actually runs: her chosen plan, or the default free plan when
    /// the chosen one is Premium and she isn't (never bought, or the subscription lapsed).
    /// The Timer, the plan list and the widget all use this so they always agree.
    public static func effectivePlan(selectedID: String?, isPremium: Bool) -> FastingPlan {
        let chosen = selectedID.flatMap(FastingPlan.plan(withID:)) ?? .defaultPlan
        return canUse(chosen, isPremium: isPremium) ? chosen : .defaultPlan
    }

    public static func visibleRecords(_ records: [FastRecord], isPremium: Bool, calendar: Calendar = .current, now: Date = Date()) -> [FastRecord] {
        guard !isPremium else { return records }
        guard let cutoff = calendar.date(byAdding: .day, value: -historyDays, to: calendar.startOfDay(for: now)) else { return records }
        return records.filter { $0.start >= cutoff || $0.isActive }
    }
}

/// Paywall numbers, kept out of the view so they can be unit tested.
public enum PaywallMath {
    /// Whole-percent saving of a yearly plan against twelve monthly payments, rounded down
    /// so the badge never overstates it. Nil when there is no saving.
    /// (Goes through Double: `NSDecimalNumber.intValue` is unreliable for the long
    /// mantissas that Decimal division produces, which left the badge empty.)
    public static func yearlySavingPercent(monthly: Decimal, yearly: Decimal) -> Int? {
        let twelveMonths = NSDecimalNumber(decimal: monthly * 12).doubleValue
        let year = NSDecimalNumber(decimal: yearly).doubleValue
        guard twelveMonths > 0, year > 0 else { return nil }
        let percent = Int(((twelveMonths - year) / twelveMonths * 100).rounded(.down))
        return percent > 0 ? percent : nil
    }

    /// When a free trial that starts now ends, and when the reminder (2 days before) goes out.
    public static func trialDates(days: Int, from start: Date = Date(), calendar: Calendar = .current) -> (reminder: Date, end: Date) {
        let end = calendar.date(byAdding: .day, value: days, to: start) ?? start
        let reminder = calendar.date(byAdding: .day, value: max(days - 2, 1), to: start) ?? start
        return (reminder, end)
    }
}

/// What the paywall leads with: where it was opened and what she told us in onboarding.
/// Copy describes what the app does, never health effects.
public enum PaywallPitch: Equatable, Sendable {
    case unlockPlan(name: String)
    case cycle, perimenopause, menopause, forecast, history, insights, weight, generic

    public static func make(source: String, lifeStage: LifeStage, plan: FastingPlan) -> PaywallPitch {
        switch source {
        case "cycle_forecast": return .forecast
        case "cycle_sync": return .cycle
        case "history_locked": return .history
        case "insights": return .insights
        case "weight", "health_sync": return .weight
        default: break
        }
        if source.hasPrefix("plan_"), let tapped = FastingPlan.plan(withID: String(source.dropFirst(5))), tapped.isPremium {
            return .unlockPlan(name: tapped.name)
        }
        if source == "onboarding", plan.isPremium { return .unlockPlan(name: plan.name) }
        switch lifeStage {
        case .cycling: return .cycle
        case .perimenopause: return .perimenopause
        case .menopause: return .menopause
        case .irregular, .notTracking: return .generic
        }
    }

    /// Every Premium feature, the ones that matter most for this pitch first.
    /// The cycle features only work with a regular cycle, so they go last for everyone else.
    public func features(lifeStage: LifeStage) -> [PremiumFeature] {
        let lead: [PremiumFeature]
        switch self {
        case .unlockPlan: lead = [.advancedPlans, .customPlans, .stageAlerts, .insights]
        case .cycle, .forecast: lead = [.cycleForecast, .cycleSync, .advancedPlans, .insights]
        case .perimenopause: lead = [.stageAlerts, .insights, .liveActivity, .weightTracking]
        case .menopause: lead = [.insights, .weightTracking, .stageAlerts, .liveActivity]
        case .history: lead = [.fullHistory, .insights]
        case .insights: lead = [.insights, .fullHistory]
        case .weight: lead = [.weightTracking, .insights]
        case .generic:
            lead = lifeStage == .cycling ? [.cycleForecast, .advancedPlans, .insights, .stageAlerts]
                                         : [.advancedPlans, .insights, .stageAlerts, .liveActivity]
        }
        let cycleOnly: Set<PremiumFeature> = [.cycleForecast, .cycleSync]
        let rest = PremiumFeature.allCases.filter { !lead.contains($0) }
        let ordered = lead + rest
        guard lifeStage != .cycling else { return ordered }
        return ordered.filter { !cycleOnly.contains($0) } + ordered.filter { cycleOnly.contains($0) }
    }
}
