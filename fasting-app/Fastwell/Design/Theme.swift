import SwiftUI

enum Theme {
    static let accent = Color("AccentColor")
    static let fastingGradient = LinearGradient(colors: [Color(red: 0.98, green: 0.45, blue: 0.29), Color(red: 0.93, green: 0.23, blue: 0.47)],
                                                startPoint: .topLeading, endPoint: .bottomTrailing)
    static let eatingGradient = LinearGradient(colors: [Color(red: 0.20, green: 0.74, blue: 0.56), Color(red: 0.13, green: 0.55, blue: 0.74)],
                                               startPoint: .topLeading, endPoint: .bottomTrailing)
    static let premiumGradient = LinearGradient(colors: [Color(red: 0.99, green: 0.74, blue: 0.27), Color(red: 0.98, green: 0.45, blue: 0.29)],
                                                startPoint: .leading, endPoint: .trailing)
    static let cornerRadius: CGFloat = 20
}

struct CardModifier: ViewModifier {
    func body(content: Content) -> some View {
        content
            .padding()
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color(.secondarySystemBackground), in: RoundedRectangle(cornerRadius: Theme.cornerRadius, style: .continuous))
    }
}

extension View {
    func card() -> some View { modifier(CardModifier()) }
}

struct PrimaryButtonStyle: ButtonStyle {
    var gradient: LinearGradient = Theme.fastingGradient

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.headline)
            .foregroundStyle(.white)
            .frame(maxWidth: .infinity, minHeight: 54)
            .background(gradient, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .opacity(configuration.isPressed ? 0.85 : 1)
            .scaleEffect(configuration.isPressed ? 0.98 : 1)
            .animation(.easeOut(duration: 0.15), value: configuration.isPressed)
    }
}

struct PremiumBadge: View {
    var body: some View {
        Label("Premium", systemImage: "crown.fill")
            .font(.caption2.weight(.bold))
            .foregroundStyle(.white)
            .padding(.horizontal, 8)
            .padding(.vertical, 3)
            .background(Theme.premiumGradient, in: Capsule())
    }
}

struct ProgressRing: View {
    var progress: Double
    var lineWidth: CGFloat = 22
    var gradient: LinearGradient = Theme.fastingGradient

    var body: some View {
        ZStack {
            Circle().stroke(.quaternary, lineWidth: lineWidth)
            Circle()
                .trim(from: 0, to: min(max(progress, 0), 1))
                .stroke(gradient, style: StrokeStyle(lineWidth: lineWidth, lineCap: .round))
                .rotationEffect(.degrees(-90))
                .animation(.easeInOut(duration: 0.6), value: progress)
        }
        .accessibilityElement()
        .accessibilityLabel(Text("Fast progress"))
        .accessibilityValue(Text(progress.formatted(.percent.precision(.fractionLength(0)))))
    }
}

extension Double {
    /// "16h" or "16.5h"
    var hoursLabel: String {
        truncatingRemainder(dividingBy: 1) == 0 ? "\(Int(self))h" : String(format: "%.1fh", self)
    }
}
