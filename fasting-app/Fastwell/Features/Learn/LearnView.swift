import SwiftUI

/// Free educational content. It builds trust, gives App Store reviewers context,
/// and is the main organic-search hook for the companion website.
struct LearnView: View {
    var body: some View {
        NavigationStack {
            List {
                Section("Body stages") {
                    ForEach(FastingStage.allCases) { stage in
                        HStack(alignment: .top, spacing: 14) {
                            Image(systemName: stage.symbol)
                                .font(.title3)
                                .frame(width: 32)
                                .foregroundStyle(Theme.fastingGradient)
                            VStack(alignment: .leading, spacing: 4) {
                                HStack {
                                    Text(LocalizedStringKey(stage.title)).font(.headline)
                                    Spacer()
                                    Text("\(Int(stage.startHour))h+").font(.caption.monospacedDigit()).foregroundStyle(.secondary)
                                }
                                Text(LocalizedStringKey(stage.detail)).font(.subheadline).foregroundStyle(.secondary)
                            }
                        }
                        .padding(.vertical, 4)
                    }
                }

                Section("Guides") {
                    ForEach(Article.all) { article in
                        NavigationLink {
                            ArticleView(article: article)
                        } label: {
                            Label(LocalizedStringKey(article.title), systemImage: article.symbol)
                        }
                    }
                }

                Section {
                    Text("Fastwell provides general wellness information, not medical advice. Talk to a healthcare professional before starting any fasting routine, especially if you are pregnant, under 18, have diabetes, take medication, or have a history of eating disorders.")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }
            }
            .navigationTitle("Learn")
        }
    }
}

struct Article: Identifiable {
    let id: String
    let title: String
    let symbol: String
    let paragraphs: [String]

    static let all: [Article] = [
        Article(id: "start", title: "Your first week of fasting", symbol: "1.circle", paragraphs: [
            "Start with a plan that feels almost too easy, like 12:12 or 14:10. Consistency matters more than length.",
            "Most of your fast happens while you sleep. Finish dinner a little earlier and push breakfast back a little later.",
            "Hunger comes in waves and usually passes within 20 minutes. Water, sparkling water, black coffee and plain tea are fine during a fast.",
            "After a week of comfortable fasts, add an hour. Repeat until you reach the plan you chose.",
        ]),
        Article(id: "break", title: "How to break a fast", symbol: "fork.knife", paragraphs: [
            "Break your fast with a balanced meal: protein, vegetables, healthy fats and some fibre-rich carbohydrates.",
            "After longer fasts, start with a smaller portion and eat slowly. Very large, sugary meals can leave you tired.",
            "Your eating window is not a race. Aim for regular meals that keep you satisfied until your next fast.",
        ]),
        Article(id: "hydration", title: "Hydration and electrolytes", symbol: "drop", paragraphs: [
            "Drink water throughout your fast. Thirst is often mistaken for hunger.",
            "On longer fasts, headaches or light-headedness can be a sign you need salt. A pinch of salt in water often helps.",
            "Stop your fast if you feel dizzy, faint or unwell, and speak to a doctor if it keeps happening.",
        ]),
        Article(id: "exercise", title: "Exercise while fasting", symbol: "figure.walk", paragraphs: [
            "Walking, yoga and light training are well tolerated by most people during a fast.",
            "For hard workouts, many people prefer to train near the end of a fast and eat shortly afterwards.",
            "Prioritise protein in your eating window to protect muscle while you lose fat.",
        ]),
        Article(id: "plateau", title: "Getting past a plateau", symbol: "chart.line.flattrend.xyaxis", paragraphs: [
            "Weight naturally moves up and down from day to day. Look at the trend over two to three weeks, not single weigh-ins.",
            "Check what you eat in your window. Fasting works best alongside whole foods and enough protein.",
            "Sleep and stress matter. A consistent bedtime often makes fasting easier and more effective.",
        ]),
    ]
}

private struct ArticleView: View {
    let article: Article

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Image(systemName: article.symbol).font(.system(size: 40)).foregroundStyle(Theme.fastingGradient)
                Text(LocalizedStringKey(article.title)).font(.largeTitle.bold())
                ForEach(article.paragraphs, id: \.self) { paragraph in
                    Text(LocalizedStringKey(paragraph)).font(.body)
                }
            }
            .padding(24)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .navigationBarTitleDisplayMode(.inline)
    }
}
