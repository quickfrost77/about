import SwiftUI

/// Free educational content. It builds trust, gives App Store reviewers context,
/// and is the main organic-search hook for the companion website.
struct LearnView: View {
    var body: some View {
        NavigationStack {
            List {
                Section {
                    ForEach(CyclePhase.allCases, id: \.self) { phase in
                        HStack(alignment: .top, spacing: 14) {
                            Image(systemName: phase.symbol)
                                .font(.callout)
                                .foregroundStyle(.white)
                                .frame(width: 32, height: 32)
                                .background(Theme.color(for: phase).gradient, in: Circle())
                                .accessibilityHidden(true)
                            VStack(alignment: .leading, spacing: 4) {
                                HStack {
                                    Text(LocalizedStringKey(phase.title)).font(.headline)
                                    Spacer()
                                    Text(LocalizedStringKey(phase.typicalDays)).font(.caption).foregroundStyle(.secondary)
                                }
                                Text(LocalizedStringKey(phase.detail)).font(.subheadline).foregroundStyle(.secondary)
                            }
                        }
                        .padding(.vertical, 4)
                        .accessibilityElement(children: .combine)
                    }
                } header: {
                    Text("Your cycle")
                } footer: {
                    Text("Days are for a typical 28-day cycle. Yours may differ.")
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
                    ForEach(FastingStage.allCases) { stage in
                        HStack(alignment: .top, spacing: 14) {
                            Image(systemName: stage.symbol)
                                .font(.title3)
                                .frame(width: 32)
                                .foregroundStyle(Theme.fastingGradient)
                                .accessibilityHidden(true)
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
                        .accessibilityElement(children: .combine)
                    }
                } header: {
                    Text("Body stages")
                } footer: {
                    Text("Timings are typical and vary from person to person. See Sources below.")
                }

                Section {
                    ForEach(HealthSource.all) { source in
                        SourceLink(source: source)
                    }
                } header: {
                    Text("Sources")
                } footer: {
                    Text("Bloomfast's guidance is based on these public health sources and research reviews. Research on fasting in women is still limited.")
                }

                Section {
                    Text("Bloomfast provides general wellness information, not medical advice. Talk to a healthcare professional before starting any fasting routine, especially if you are pregnant, under 18, have diabetes, take medication, or have a history of eating disorders.")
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
        Article(id: "cycle", title: "Fasting and your cycle", symbol: "arrow.triangle.2.circlepath", paragraphs: [
            "Your hormones change across your cycle, and so can how fasting feels. Many women find fasting easiest in the two weeks after their period and harder in the week before it.",
            "Research on cycle-synced fasting is still early, so Bloomfast treats it as a gentle guide, not a rule. We never suggest a longer fast than your plan, only shorter ones on days that are often harder.",
            "During your period and the week before it, a shorter fast is still a win. Focus on sleep, hydration and meals with protein, iron and fibre.",
            "If your periods stop, become irregular or change a lot after you start fasting, take a break and talk to your doctor.",
        ]),
        Article(id: "menopause", title: "Fasting in perimenopause and menopause", symbol: "thermometer.sun", paragraphs: [
            "In perimenopause, hormones can swing from week to week. Sleep, hot flushes and stress often make long fasts harder, so shorter fasts done consistently usually work better.",
            "After menopause, many women notice changes in weight around the middle and in blood sugar. A steady routine like 14:10 or 16:8 can help with structure and late-night snacking.",
            "Fasting is one tool. Strength training, enough protein and good sleep matter at least as much in this stage of life.",
            "If you take hormone therapy or medication, or have a condition like diabetes, check with your doctor before changing how you eat.",
        ]),
        Article(id: "protein", title: "Protein and strength after 40", symbol: "dumbbell", paragraphs: [
            "Muscle naturally declines with age, and the drop in estrogen around menopause can speed it up. Keeping muscle helps your metabolism, your bones and your balance.",
            "Aim for protein at every meal in your eating window: eggs, yoghurt, fish, poultry, tofu, beans or lentils. Many women find a protein-rich first meal keeps hunger steady.",
            "Two or three short strength sessions a week, with weights, bands or your own body weight, make a real difference over time.",
        ]),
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
                Image(systemName: article.symbol).font(.largeTitle).foregroundStyle(Theme.fastingGradient)
                    .accessibilityHidden(true)
                Text(LocalizedStringKey(article.title)).font(.largeTitle.bold()).accessibilityAddTraits(.isHeader)
                ForEach(article.paragraphs, id: \.self) { paragraph in
                    Text(LocalizedStringKey(paragraph)).font(.body)
                }
                VStack(alignment: .leading, spacing: 12) {
                    Text("Sources").font(.headline).accessibilityAddTraits(.isHeader)
                    ForEach(HealthSource.forArticle(article.id)) { source in
                        SourceLink(source: source)
                    }
                }
                .padding(.top, 8)
            }
            .padding(24)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .navigationBarTitleDisplayMode(.inline)
    }
}
