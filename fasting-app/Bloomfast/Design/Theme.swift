import SwiftUI

enum Theme {
    static let accent = Color("AccentColor")
    static let rose = Color(red: 0.93, green: 0.33, blue: 0.52)
    static let plum = Color(red: 0.55, green: 0.27, blue: 0.69)
    // Gradient stops are chosen so white button text meets WCAG AA (4.5:1) on every stop.
    static let fastingGradient = LinearGradient(colors: [Color(red: 0.82, green: 0.22, blue: 0.42), plum],
                                                startPoint: .topLeading, endPoint: .bottomTrailing)
    static let eatingGradient = LinearGradient(colors: [Color(red: 0.10, green: 0.48, blue: 0.42), Color(red: 0.10, green: 0.42, blue: 0.60)],
                                               startPoint: .topLeading, endPoint: .bottomTrailing)
    /// Gold. Too light for white text, so text on it uses `onPremium`.
    static let premiumGradient = LinearGradient(colors: [Color(red: 0.99, green: 0.72, blue: 0.33), Color(red: 0.95, green: 0.42, blue: 0.47)],
                                                startPoint: .leading, endPoint: .trailing)
    /// Text on the gold premium gradient (8.7:1 and 5.1:1 at its two ends).
    static let onPremium = Color.black.opacity(0.85)
    static let cornerRadius: CGFloat = 20

    static func color(for phase: CyclePhase) -> Color {
        switch phase {
        case .menstrual: Color(red: 0.89, green: 0.27, blue: 0.38)
        case .follicular: Color(red: 0.30, green: 0.68, blue: 0.48)
        case .ovulatory: Color(red: 0.96, green: 0.64, blue: 0.20)
        case .earlyLuteal: Color(red: 0.55, green: 0.52, blue: 0.86)
        case .lateLuteal: Color(red: 0.55, green: 0.27, blue: 0.69)
        }
    }
}

struct CardModifier: ViewModifier {
    var background: Color

    func body(content: Content) -> some View {
        content
            .padding()
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(background, in: RoundedRectangle(cornerRadius: Theme.cornerRadius, style: .continuous))
    }
}

extension View {
    /// A rounded card. On a plain background use the default; inside a grouped List or Form
    /// use `grouped: true`, because the default grey is the same colour as the list itself.
    func card(grouped: Bool = false) -> some View {
        modifier(CardModifier(background: grouped ? Color(.secondarySystemGroupedBackground) : Color(.secondarySystemBackground)))
    }
}

struct PrimaryButtonStyle: ButtonStyle {
    var gradient: LinearGradient = Theme.fastingGradient
    var foreground: Color = .white

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.headline)
            .foregroundStyle(foreground)
            .multilineTextAlignment(.center)
            .padding(.horizontal, 12)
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
            .foregroundStyle(Theme.onPremium)
            .padding(.horizontal, 8)
            .padding(.vertical, 3)
            .background(Theme.premiumGradient, in: Capsule())
    }
}

struct ProgressRing: View {
    var progress: Double
    var lineWidth: CGFloat = 22
    var gradient: LinearGradient = Theme.fastingGradient
    /// False when no fast is running, so VoiceOver doesn't read "0%".
    var isActive = true
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        ZStack {
            Circle().stroke(.quaternary, lineWidth: lineWidth)
            Circle()
                .trim(from: 0, to: min(max(progress, 0), 1))
                .stroke(gradient, style: StrokeStyle(lineWidth: lineWidth, lineCap: .round))
                .rotationEffect(.degrees(-90))
                .animation(reduceMotion ? nil : .easeInOut(duration: 0.6), value: progress)
        }
        .accessibilityElement()
        .accessibilityLabel(Text("Fast progress"))
        .accessibilityValue(isActive ? Text(progress.formatted(.percent.precision(.fractionLength(0)))) : Text("No fast running"))
    }
}

extension Double {
    /// "16h" or "16.5h"
    var hoursLabel: String {
        truncatingRemainder(dividingBy: 1) == 0 ? "\(Int(self))h" : String(format: "%.1fh", self)
    }
}
