// Builds three ready packages (combinations of policies) that fit the client's budget.

import type { Plan } from "./plan";
import type { CategoryKey, ClientProfile, ComboResult, PolicyLine } from "./types";
import type { Needs } from "./needs";
import type { Recommendation, Suggestion } from "./recommend";
import { amountForPremium, combine, eligibility, illustrate, isApproxNote, minAmountOf, type CalcSettings, DEFAULT_SETTINGS } from "./calc";
import { roundSA, uid } from "../lib/format";

export interface ComboTemplate {
  id: string;
  name: string;
  tagline: string;
  /** Share of budget for the term plan (cap); the rest is split over slots by weight. */
  protectionCap: number;
  /** Cover this fraction of the protection gap with term insurance. */
  gapCover: number;
  slots: { categories: CategoryKey[]; weight: number; guaranteedOnly?: boolean }[];
}

export function templatesFor(c: ClientProfile, needs: Needs): ComboTemplate[] {
  const hasKids = c.children.some((k) => k.age < 13);
  const wantsRetire = needs.priorities.some((p) => p.goal === "retirement");
  const wantsIncome = needs.priorities.some((p) => p.goal === "regularIncome");
  const protect = needs.protectionGap > 0;

  const growth: CategoryKey[] = ["savings", "lifelong", "moneyback"];
  const second: CategoryKey[] = hasKids ? ["child"] : wantsRetire ? ["pension", "lifelong"] : wantsIncome ? ["lifelong", "moneyback"] : ["savings", "lifelong"];

  if (!protect && c.age >= 50) {
    return [
      { id: "income", name: "Pension for life", tagline: "Turns savings into income you cannot outlive", protectionCap: 0, gapCover: 0, slots: [{ categories: ["pension"], weight: 1 }, { categories: ["lifelong", "savings"], weight: 0.6 }] },
      { id: "balanced", name: "Balanced plan", tagline: "Income now, a lump sum for the family later", protectionCap: 0, gapCover: 0, slots: [{ categories: ["lifelong", "savings"], weight: 1 }, { categories: ["pension"], weight: 0.7 }] },
      { id: "guaranteed", name: "Guaranteed savings", tagline: "Only guaranteed, non-market returns", protectionCap: 0, gapCover: 0, slots: [{ categories: ["savings", "moneyback", "lifelong"], weight: 1, guaranteedOnly: true }] },
    ];
  }
  return [
    {
      id: "balanced",
      name: "Balanced family plan",
      tagline: "Protection, savings and the next big goal in one package",
      protectionCap: 0.3,
      gapCover: 1,
      slots: [{ categories: second, weight: 1 }, { categories: growth, weight: 0.9 }],
    },
    {
      id: "shield",
      name: "Maximum protection",
      tagline: "Largest cover first, then a steady savings plan",
      protectionCap: 0.45,
      gapCover: 1.25,
      slots: [{ categories: hasKids ? ["child", "savings"] : ["savings", "moneyback"], weight: 1 }],
    },
    {
      id: "guaranteed",
      name: "Guaranteed wealth",
      tagline: "Fixed, guaranteed payouts with term cover alongside",
      protectionCap: 0.2,
      gapCover: 0.6,
      slots: [{ categories: hasKids ? ["child", "lifelong"] : ["lifelong", "savings"], weight: 1, guaranteedOnly: true }, { categories: ["savings", "moneyback", "lifelong"], weight: 0.7, guaranteedOnly: true }],
    },
  ];
}

/** Best eligible plan in these categories. Plans already used by an earlier package rank a little lower, for variety. */
function bestIn(rec: Recommendation, cats: CategoryKey[], taken: Set<string>, guaranteedOnly = false, usedBefore: Set<string> = new Set()): Suggestion | null {
  const pool = rec.all.filter(
    (s) => s.eligible && cats.includes(s.plan.category) && !taken.has(s.plan.id) && (!guaranteedOnly || (!s.plan.participating && s.plan.category !== "market")),
  );
  const score = (x: Suggestion) => x.score * (usedBefore.has(x.plan.id) ? 0.85 : 1);
  return pool.sort((a, b) => score(b) - score(a))[0] ?? null;
}

/**
 * Size a line to a yearly premium. If the plan's minimum would cost more than that at the suggested
 * paying term, try longer paying terms (lower yearly premium) before giving up.
 */
function sized(plan: Plan, base: PolicyLine, premium: number, c: ClientProfile): PolicyLine | null {
  const kid = base.insured === "self" ? null : c.children[base.insured];
  const age = kid ? kid.age : c.age;
  const gender = kid ? kid.gender ?? "male" : c.gender;
  const smoker = base.insured === "self" && c.smoker;
  const min = minAmountOf(plan, age);
  let ppt = base.ppt;
  let amount = plan.inputKind === "purchasePrice" || base.ppt === 1 ? base.amount : amountForPremium(plan, premium, age, base.term, ppt, gender, smoker, base.option);
  if (amount < min && plan.inputKind === "sumAssured" && base.ppt !== 1) {
    const longer = plan.ppts(base.term, age).filter((n) => n > base.ppt).sort((a, b) => a - b);
    for (const n of longer) {
      const a = amountForPremium(plan, premium, age, base.term, n, gender, smoker, base.option);
      if (a >= min) { ppt = n; amount = a; break; }
    }
  }
  amount = roundSA(amount);
  if (amount < min) amount = min;
  if (plan.maxAmount) amount = Math.min(plan.maxAmount, amount);
  const line = { ...base, id: uid(), amount, ppt };
  return eligibility(plan, age, line.term, line.ppt, line.amount, gender).length ? null : line;
}

export function buildCombos(rec: Recommendation, plans: Map<string, Plan>, c: ClientProfile, needs: Needs, s: CalcSettings = DEFAULT_SETTINGS): ComboResult[] {
  const out: ComboResult[] = [];
  const seen = new Set<string>();
  const usedBefore = new Set<string>();
  for (const t of templatesFor(c, needs)) {
    const lines: PolicyLine[] = [];
    const taken = new Set<string>();
    let budget = needs.budget;

    if (t.protectionCap > 0 && needs.protectionGap > 0) {
      const term = bestIn(rec, ["protection"], taken);
      if (term?.line && term.result) {
        const plan = term.plan;
        let amount = roundSA(Math.max(minAmountOf(plan, c.age), needs.protectionGap * t.gapCover));
        let line: PolicyLine = { ...term.line, id: uid(), amount };
        let r = illustrate(plan, line, c, s);
        const cap = needs.budget * t.protectionCap;
        if (r.annualOutgo > cap) {
          amount = roundSA(Math.max(minAmountOf(plan, c.age), (amount * cap) / r.annualOutgo));
          line = { ...line, amount };
          r = illustrate(plan, line, c, s);
        }
        if (!r.warnings.some((w) => !isApproxNote(w))) {
          lines.push(line);
          taken.add(plan.id);
          budget -= r.annualOutgo;
        }
      }
    }

    // Fill slots with the rest of the budget
    const slotPicks = t.slots
      .map((slot) => ({ slot, pick: null as Suggestion | null }))
      .map((x) => {
        const p = bestIn(rec, x.slot.categories, taken, x.slot.guaranteedOnly, usedBefore);
        if (p) taken.add(p.plan.id);
        return { ...x, pick: p };
      })
      .filter((x) => x.pick?.line);
    const totalW = slotPicks.reduce((t2, x) => t2 + x.slot.weight, 0) || 1;
    // Each slot gets its weighted share of what is left; a skipped slot leaves its share to the next.
    let wLeft = totalW;
    let left = Math.max(0, budget);
    const slotLines: { line: PolicyLine; plan: Plan }[] = [];
    for (const { slot, pick } of slotPicks) {
      const share = left * (slot.weight / wLeft);
      wLeft -= slot.weight;
      const plan = pick!.plan;
      const line = sized(plan, pick!.line!, share, c);
      if (!line) continue;
      const r = illustrate(plan, line, c, s);
      // Skip a slot whose minimum premium blows its share by more than 30%
      if (plan.inputKind !== "purchasePrice" && r.annualOutgo > share * 1.3 && lines.length) continue;
      lines.push(line);
      slotLines.push({ line, plan });
      if (plan.inputKind !== "purchasePrice" && line.ppt !== 1) left -= r.annualOutgo;
    }
    // Put meaningful unspent budget into the first savings line.
    const first = slotLines.find((x) => x.plan.inputKind === "sumAssured" && x.line.ppt !== 1);
    if (first && left > needs.budget * 0.1) {
      const cur = illustrate(first.plan, first.line, c, s).yearlyPremium;
      const bigger = sized(first.plan, first.line, cur + left, c);
      if (bigger && bigger.ppt === first.line.ppt) lines[lines.indexOf(first.line)] = bigger;
    }
    if (!lines.length) continue;

    const key = lines.map((l) => l.planId).sort().join("+");
    if (seen.has(key)) continue;
    seen.add(key);
    for (const l of lines) usedBefore.add(l.planId);
    const results = lines.map((l) => illustrate(plans.get(l.planId)!, l, c, s));
    out.push(combine(t.id, t.name, t.tagline, results, plans, c, s));
  }
  return out;
}

/** Recompute a package after the agent edits its lines. */
export function recompute(combo: Pick<ComboResult, "id" | "name" | "tagline">, lines: PolicyLine[], plans: Map<string, Plan>, c: ClientProfile, s: CalcSettings = DEFAULT_SETTINGS): ComboResult {
  const results = lines.filter((l) => plans.has(l.planId)).map((l) => illustrate(plans.get(l.planId)!, l, c, s));
  return combine(combo.id, combo.name, combo.tagline, results, plans, c, s);
}
