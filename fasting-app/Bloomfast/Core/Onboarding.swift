import Foundation

public enum FastingGoal: String, CaseIterable, Codable, Sendable, Identifiable {
    case loseWeight, moreEnergy, metabolicHealth, longevity, discipline
    public var id: String { rawValue }

    public var title: String {
        switch self {
        case .loseWeight: "Lose weight"
        case .moreEnergy: "Have more energy"
        case .metabolicHealth: "Improve metabolic health"
        case .longevity: "Healthy aging"
        case .discipline: "Build a healthy routine"
        }
    }

    public var symbol: String {
        switch self {
        case .loseWeight: "scalemass"
        case .moreEnergy: "bolt.heart"
        case .metabolicHealth: "waveform.path.ecg"
        case .longevity: "leaf"
        case .discipline: "checkmark.seal"
        }
    }
}

public enum FastingExperience: String, CaseIterable, Codable, Sendable, Identifiable {
    case new, some, experienced
    public var id: String { rawValue }

    public var title: String {
        switch self {
        case .new: "I'm new to fasting"
        case .some: "I've tried it a few times"
        case .experienced: "I fast regularly"
        }
    }
}

/// Health conditions that call for caution. Choosing any of them steers the user
/// to the gentlest plan and a "talk to your doctor" notice.
public enum HealthCaution: String, CaseIterable, Codable, Sendable, Identifiable {
    case under18, pregnant, tryingToConceive, eatingDisorder, diabetesOrMedication
    public var id: String { rawValue }

    public var title: String {
        switch self {
        case .under18: "I'm under 18"
        case .pregnant: "I'm pregnant or breastfeeding"
        case .tryingToConceive: "I'm trying to get pregnant"
        case .eatingDisorder: "I have or had an eating disorder"
        case .diabetesOrMedication: "I have diabetes or take medication that affects blood sugar"
        }
    }
}

public enum PlanRecommender {
    public static func recommend(goal: FastingGoal, experience: FastingExperience, cautions: Set<HealthCaution>,
                                 lifeStage: LifeStage = .notTracking) -> FastingPlan {
        func preset(_ id: String) -> FastingPlan { FastingPlan.plan(withID: id) ?? .defaultPlan }
        if !cautions.isEmpty { return preset("12-12") }
        let plan = baseRecommendation(goal: goal, experience: experience, preset: preset)
        // Longer daily fasts can be harder on sleep and stress during perimenopause.
        if lifeStage == .perimenopause && plan.fastingHours > 16 { return preset("16-8") }
        return plan
    }

    private static func baseRecommendation(goal: FastingGoal, experience: FastingExperience,
                                           preset: (String) -> FastingPlan) -> FastingPlan {
        switch experience {
        case .new:
            return goal == .loseWeight ? preset("14-10") : preset("12-12")
        case .some:
            return preset("16-8")
        case .experienced:
            switch goal {
            case .loseWeight, .metabolicHealth: return preset("18-6")
            case .longevity: return preset("20-4")
            case .moreEnergy, .discipline: return preset("16-8")
            }
        }
    }
}
