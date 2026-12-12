import Foundation

/// Body stages shown while fasting. Hour thresholds are typical ranges from fasting
/// research and vary per person; copy is deliberately cautious ("may", "tends to")
/// so it reads as education, not a medical claim (App Store guideline 1.4.1).
public enum FastingStage: Int, CaseIterable, Codable, Sendable, Identifiable {
    case digesting
    case bloodSugarSettling
    case glycogenUse
    case fatBurning
    case metabolicSwitch
    case ketosis
    case deepFast
    case extendedFast

    public var id: Int { rawValue }

    public var startHour: Double {
        switch self {
        case .digesting: 0
        case .bloodSugarSettling: 4
        case .glycogenUse: 8
        case .fatBurning: 12
        case .metabolicSwitch: 14
        case .ketosis: 18
        case .deepFast: 24
        case .extendedFast: 48
        }
    }

    public var title: String {
        switch self {
        case .digesting: "Digesting"
        case .bloodSugarSettling: "Blood sugar settling"
        case .glycogenUse: "Using stored energy"
        case .fatBurning: "Fat burning ramps up"
        case .metabolicSwitch: "Metabolic switch"
        case .ketosis: "Ketones rising"
        case .deepFast: "Deep fast"
        case .extendedFast: "Extended fast"
        }
    }

    public var detail: String {
        switch self {
        case .digesting:
            "Your body is processing your last meal. Blood sugar and insulin rise, then begin to settle."
        case .bloodSugarSettling:
            "Insulin falls back toward baseline. Many people notice fewer cravings once this passes."
        case .glycogenUse:
            "With no new food coming in, your body draws on glycogen stored in the liver."
        case .fatBurning:
            "As glycogen runs lower, your body tends to lean more on fat for fuel."
        case .metabolicSwitch:
            "Ketone production starts to rise for many people. Stay hydrated and keep electrolytes up."
        case .ketosis:
            "Ketone levels keep rising. For most people, full ketosis takes longer than a day. Some report steady energy and focus here."
        case .deepFast:
            "Researchers study cellular clean-up (autophagy) in longer fasts, but its timing in humans isn't well known. Listen to your body."
        case .extendedFast:
            "Fasts this long should be cleared with a doctor first. Stop if you feel unwell."
        }
    }

    public var symbol: String {
        switch self {
        case .digesting: "fork.knife"
        case .bloodSugarSettling: "drop"
        case .glycogenUse: "bolt.batteryblock"
        case .fatBurning: "flame"
        case .metabolicSwitch: "arrow.triangle.2.circlepath"
        case .ketosis: "sparkles"
        case .deepFast: "leaf"
        case .extendedFast: "moon.stars"
        }
    }

    public static func stage(forElapsedHours hours: Double) -> FastingStage {
        allCases.last { hours >= $0.startHour } ?? .digesting
    }

    public var next: FastingStage? { FastingStage(rawValue: rawValue + 1) }
}
