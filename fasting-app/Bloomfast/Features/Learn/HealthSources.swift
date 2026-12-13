import SwiftUI

/// Where Bloomfast's health information comes from. App Review (guideline 1.4.1) asks
/// health apps to cite their sources in the app and link to them.
struct HealthSource: Identifiable, Hashable {
    let id: String
    let name: String
    let publisher: String
    let url: URL

    static let menstrualCycle = HealthSource(
        id: "owh-cycle", name: "Your menstrual cycle", publisher: "U.S. Office on Women's Health",
        url: URL(string: "https://www.womenshealth.gov/menstrual-cycle/your-menstrual-cycle")!)
    static let menopauseBasics = HealthSource(
        id: "owh-menopause", name: "Menopause basics", publisher: "U.S. Office on Women's Health",
        url: URL(string: "https://www.womenshealth.gov/menopause/menopause-basics")!)
    static let nhsMenopause = HealthSource(
        id: "nhs-menopause", name: "Menopause and perimenopause", publisher: "NHS (UK)",
        url: URL(string: "https://www.nhs.uk/conditions/menopause-and-perimenopause/")!)
    static let deCabo2019 = HealthSource(
        id: "nejm-2019", name: "de Cabo R, Mattson MP. Effects of Intermittent Fasting on Health, Aging, and Disease",
        publisher: "New England Journal of Medicine, 2019",
        url: URL(string: "https://doi.org/10.1056/NEJMra1905136")!)
    static let anton2018 = HealthSource(
        id: "obesity-2018", name: "Anton SD et al. Flipping the Metabolic Switch: Understanding and Applying the Health Benefits of Fasting",
        publisher: "Obesity, 2018",
        url: URL(string: "https://doi.org/10.1002/oby.22065")!)
    static let nhsEatingDisorders = HealthSource(
        id: "nhs-eating-disorders", name: "Eating disorders", publisher: "NHS (UK)",
        url: URL(string: "https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/behaviours/eating-disorders/overview/")!)

    static let all: [HealthSource] = [menstrualCycle, menopauseBasics, nhsMenopause, deCabo2019, anton2018, nhsEatingDisorders]

    /// Sources behind each Learn article (by Article.id).
    static func forArticle(_ id: String) -> [HealthSource] {
        switch id {
        case "cycle": [menstrualCycle, deCabo2019]
        case "menopause": [menopauseBasics, nhsMenopause]
        case "protein": [nhsMenopause]
        case "start", "break", "hydration", "exercise", "plateau": [deCabo2019, anton2018]
        default: all
        }
    }
}

/// A tappable source: name, publisher and the link's host, opening in the browser.
struct SourceLink: View {
    let source: HealthSource

    var body: some View {
        Link(destination: source.url) {
            HStack(alignment: .firstTextBaseline, spacing: 10) {
                Image(systemName: "link").foregroundStyle(.tint).accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 2) {
                    Text(verbatim: source.name).font(.subheadline).foregroundStyle(.primary)
                    Text(verbatim: source.publisher).font(.caption).foregroundStyle(.secondary)
                }
                Spacer(minLength: 0)
                Image(systemName: "arrow.up.right").font(.caption).foregroundStyle(.tertiary).accessibilityHidden(true)
            }
            .contentShape(Rectangle())
        }
        .accessibilityHint(Text("Opens in Safari"))
    }
}
