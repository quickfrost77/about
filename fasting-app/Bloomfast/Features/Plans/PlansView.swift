import SwiftUI

struct PlansView: View {
    @Environment(StoreManager.self) private var store
    @Environment(AppRouter.self) private var router
    @Environment(FastingController.self) private var controller
    @Environment(\.dismiss) private var dismiss
    @AppStorage(SettingsKey.selectedPlanID) private var selectedPlanID = FastingPlan.defaultPlan.id
    @State private var customHours: Double = 15

    var body: some View {
        NavigationStack {
            List {
                Section {
                    ForEach(FastingPlan.presets) { plan in
                        Button { choose(plan) } label: { row(plan) }
                            .buttonStyle(.plain)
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
            if plan.id == FreeTier.effectivePlan(selectedID: selectedPlanID, isPremium: store.isPremium).id {
                Image(systemName: "checkmark.circle.fill").font(.title2).foregroundStyle(Theme.fastingGradient)
            }
        }
        .contentShape(Rectangle())
        .padding(.vertical, 4)
    }

    private func choose(_ plan: FastingPlan) {
        guard FreeTier.canUse(plan, isPremium: store.isPremium) else {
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
