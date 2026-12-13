import SwiftUI

struct PlansView: View {
    @Environment(StoreManager.self) private var store
    @Environment(AppRouter.self) private var router
    @Environment(FastingController.self) private var controller
    @Environment(\.dismiss) private var dismiss
    @AppStorage(SettingsKey.selectedPlanID) private var selectedPlanID = FastingPlan.defaultPlan.id
    @AppStorage(SettingsKey.hasHealthCaution) private var hasHealthCaution = false
    @State private var customHours: Double = 15
    /// A long plan waiting for her to confirm she has checked with her doctor.
    @State private var planToConfirm: FastingPlan?

    /// With a health condition, fasts longer than this ask for a doctor check first.
    private static let cautionLimitHours = 14.0

    var body: some View {
        NavigationStack {
            List {
                Section {
                    ForEach(FastingPlan.presets) { plan in
                        Button { choose(plan) } label: { row(plan) }
                            .buttonStyle(.plain)
                            .accessibilityAddTraits(isCurrent(plan) ? .isSelected : [])
                    }
                } footer: {
                    Text("Extended fasts (24h+) are not for everyone. Check with your doctor first.")
                }

                Section("Custom") {
                    VStack(alignment: .leading, spacing: 8) {
                        HStack {
                            Text("Fast for \(customHours.hoursLabel)").font(.headline)
                            Spacer()
                            if !store.isPremium { PremiumBadge() }
                        }
                        Slider(value: $customHours, in: 10...72, step: 0.5)
                            .accessibilityLabel(Text("Fast length"))
                            .accessibilityValue(Text(customHours.hoursLabel))
                        Button("Use custom plan") { choose(FastingPlan.custom(hours: customHours)) }
                            .buttonStyle(.borderedProminent)
                    }
                    .padding(.vertical, 4)
                }
            }
            .navigationTitle("Choose a plan")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } }
            }
            .confirmationDialog("Check with your doctor first", isPresented: Binding(get: { planToConfirm != nil },
                                                                                      set: { if !$0 { planToConfirm = nil } }),
                                titleVisibility: .visible, presenting: planToConfirm) { plan in
                Button("I've checked with my doctor") { choose(plan, confirmed: true) }
                Button("Cancel", role: .cancel) {}
            } message: { _ in
                Text("You told us a health condition applies to you. Please talk to your doctor before fasting longer than 14 hours.")
            }
        }
    }

    private func row(_ plan: FastingPlan) -> some View {
        HStack(spacing: 14) {
            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: 8) {
                    Text(plan.name).font(.title3.bold())
                    Text(LocalizedStringKey(plan.difficulty.label))
                        .font(.caption.weight(.medium))
                        .padding(.horizontal, 6).padding(.vertical, 2)
                        .background(Color(.tertiarySystemFill), in: Capsule())
                    if plan.isPremium && !store.isPremium { PremiumBadge() }
                }
                Text(LocalizedStringKey(plan.summary)).font(.subheadline).foregroundStyle(.secondary)
            }
            Spacer()
            if isCurrent(plan) {
                Image(systemName: "checkmark.circle.fill").font(.title2).foregroundStyle(Theme.fastingGradient)
            }
        }
        .contentShape(Rectangle())
        .padding(.vertical, 4)
    }

    private func isCurrent(_ plan: FastingPlan) -> Bool {
        plan.id == FreeTier.effectivePlan(selectedID: selectedPlanID, isPremium: store.isPremium).id
    }

    private func choose(_ plan: FastingPlan, confirmed: Bool = false) {
        if hasHealthCaution && plan.fastingHours > Self.cautionLimitHours && !confirmed {
            planToConfirm = plan
            return
        }
        guard FreeTier.canUse(plan, isPremium: store.isPremium) else {
            // Remember the plan she tapped: if she buys, she lands on it (PaywallView applies it).
            // Her current plan stays until then.
            UserDefaults.standard.set(plan.id, forKey: SettingsKey.planAwaitingPurchase)
            // The paywall opens after this sheet has gone (see TimerView's onDismiss).
            router.pendingPaywallSource = "plan_\(plan.id)"
            dismiss()
            return
        }
        selectedPlanID = plan.id
        controller.publishSharedState(isPremium: store.isPremium)
        dismiss()
    }
}
