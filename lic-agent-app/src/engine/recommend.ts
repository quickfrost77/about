// Scores every plan for a client, suggests a ready configuration for each,
// and groups them by category. Pure and deterministic: AI only re-words and re-ranks within this.

import type { Plan } from "./plan";
import type { CategoryKey, ClientProfile, GoalKey, LineResult, PolicyLine } from "./types";
import type { Needs } from "./needs";
import { GOAL_LABEL } from "./needs";
import { amountForPremium, eligibility, illustrate, minAmountOf, yearlyPremiumFor, type CalcSettings, DEFAULT_SETTINGS } from "./calc";
import { roundSA, short, uid } from "../lib/format";

export interface Suggestion {
  plan: Plan;
  score: number;
  eligible: boolean;
  reasons: string[];
  cautions: string[];
  line: PolicyLine | null;
  result: LineResult | null;
  matchedGoals: GoalKey[];
}

export interface Recommendation {
  all: Suggestion[];
  top: Suggestion[];
  byCategory: { category: CategoryKey; items: Suggestion[] }[];
}

const CATEGORY_ORDER: CategoryKey[] = ["protection", "child", "savings", "lifelong", "moneyback", "pension", "market", "health"];

function pick<T>(xs: T[], pref: "short" | "medium" | "long" | "any", fallback: "low" | "mid" | "high" = "mid"): T {
  if (!xs.length) throw new Error("empty");
  const mode = pref === "short" ? "low" : pref === "long" ? "high" : pref === "medium" ? "mid" : fallback;
  if (mode === "low") return xs[0];
  if (mode === "high") return xs[xs.length - 1];
  return xs[Math.floor((xs.length - 1) / 2)];
}

function closest(xs: number[], target: number): number {
  return xs.reduce((best, x) => (Math.abs(x - target) < Math.abs(best - target) ? x : best), xs[0]);
}

/** Choose who is insured, the term, PPT and amount that best fit this client. */
export function suggestLine(plan: Plan, c: ClientProfile, needs: Needs, budgetShare: number): PolicyLine | null {
  let insured: PolicyLine["insured"] = "self";
  let age = c.age;
  let gender = c.gender;
  if (plan.insured === "child") {
    const kids = c.children
      .map((k, i) => ({ k, i }))
      .filter(({ k }) => k.age >= plan.entryAge[0] && k.age <= plan.entryAge[1] && plan.terms(k.age).length)
      .sort((a, b) => a.k.age - b.k.age);
    if (!kids.length) return null;
    insured = kids[0].i;
    age = kids[0].k.age;
    gender = kids[0].k.gender ?? "male";
  }
  if (plan.gender && plan.gender !== gender) return null;
  if (age < plan.entryAge[0] || age > plan.entryAge[1]) return null;
  const terms = plan.terms(age);
  if (!terms.length) return null;

  let term: number;
  const retireIn = Math.max(5, c.retireAge - c.age);
  switch (plan.category) {
    case "protection": {
      const youngest = c.children.length ? Math.min(...c.children.map((k) => k.age)) : null;
      const until = Math.max(c.retireAge, youngest !== null ? c.age + (25 - youngest) : 0, 60);
      term = closest(terms, until - age);
      break;
    }
    case "child":
      term = closest(terms, Math.max(18 - age, terms[0]));
      break;
    case "pension":
      term = closest(terms, c.age >= 55 ? 0 : retireIn);
      break;
    case "market":
      term = closest(terms, 15);
      break;
    case "lifelong":
      term = terms[0];
      break;
    default: {
      const goalYears = c.goals.includes("retirement") ? retireIn : c.pptPreference === "short" ? 12 : c.pptPreference === "long" ? 25 : 18;
      term = closest(terms, goalYears);
    }
  }
  const allPpts = plan.ppts(term, age);
  if (!allPpts.length) return null;
  // Prefer regular / limited pay; single premium only when it is the only way to buy the plan.
  const ppts = allPpts.some((n) => n > 1) ? allPpts.filter((n) => n > 1) : allPpts;
  let ppt = plan.category === "protection" ? ppts[ppts.length - 1] : pick(ppts, c.pptPreference, "mid");

  const g = gender;
  const option = plan.defaultOption;
  const min = minAmountOf(plan, age);
  let amount: number;
  if (plan.category === "protection") {
    amount = needs.protectionGap > 0 ? needs.protectionGap : min;
  } else if (plan.inputKind === "purchasePrice") {
    amount = Math.max(min, Math.min(c.savings * 0.4, needs.retirement?.corpus ?? c.savings * 0.4));
  } else if (plan.inputKind === "annualPremium") {
    amount = Math.max(min, ppt === 1 ? Math.min(c.savings * 0.3, budgetShare * 5) : budgetShare);
  } else if (plan.category === "child" && insured !== "self") {
    const goal = needs.childGoals.find((x) => x.index === insured);
    const target = goal ? goal.educationFuture : min;
    const affordable = amountForPremium(plan, ppt === 1 ? Math.min(c.savings * 0.3, budgetShare * 5) : budgetShare, age, term, ppt, g, false, option);
    amount = Math.min(target, affordable);
  } else if (plan.category === "health") {
    amount = Math.max(min, 10e5);
  } else if (ppt === 1) {
    amount = amountForPremium(plan, Math.min(c.savings * 0.3, budgetShare * 5), age, term, ppt, g, c.smoker, option);
  } else {
    amount = amountForPremium(plan, budgetShare, age, term, ppt, g, c.smoker, option);
  }
  // If the minimum is out of reach at this paying term, pay over more years instead.
  if (amount < min && plan.inputKind === "sumAssured" && ppt !== 1 && plan.category !== "protection" && plan.category !== "health") {
    for (const n of ppts.filter((x) => x > ppt)) {
      const a = amountForPremium(plan, budgetShare, age, term, n, g, insured === "self" && c.smoker, option);
      if (a >= min) { ppt = n; amount = a; break; }
    }
  }
  amount = roundSA(Math.max(min, amount));
  if (plan.maxAmount) amount = Math.min(plan.maxAmount, amount);

  return { id: uid(), planId: plan.id, amount, term, ppt, mode: "yearly", premiumOverride: null, insured, option };
}

export function scorePlan(plan: Plan, c: ClientProfile, needs: Needs, s: CalcSettings = DEFAULT_SETTINGS): Suggestion {
  const share = needs.budget * (plan.category === "protection" ? 0.3 : 0.4);
  const line = suggestLine(plan, c, needs, share);
  const base: Suggestion = { plan, score: 0, eligible: false, reasons: [], cautions: [], line: null, result: null, matchedGoals: [] };
  if (!line) {
    base.cautions.push(
      plan.insured === "child"
        ? c.children.length ? "No child is in this plan's entry age range" : "Needs a child as the life assured"
        : plan.gender && plan.gender !== c.gender
          ? `Only for ${plan.gender === "female" ? "women" : "men"}`
          : `Entry age ${plan.entryAge[0]}–${plan.entryAge[1]}; client is ${c.age}`,
    );
    return base;
  }
  const kid = line.insured === "self" ? null : c.children[line.insured];
  const errs = eligibility(plan, kid ? kid.age : c.age, line.term, line.ppt, line.amount, kid ? kid.gender ?? "male" : c.gender);
  if (errs.length) {
    base.cautions.push(...errs);
    return base;
  }
  const result = illustrate(plan, line, c, s);

  // Goal fit: strongest match counts most, breadth adds a little.
  let primary = 0, breadthNum = 0, breadthDen = 0;
  const matched: GoalKey[] = [];
  for (const pr of needs.priorities) {
    const fit = plan.goals[pr.goal] ?? 0;
    primary = Math.max(primary, pr.weight * fit);
    breadthNum += pr.weight * fit;
    breadthDen += pr.weight;
    if (fit >= 0.6) matched.push(pr.goal);
  }
  let score = 0.7 * primary + 0.3 * (breadthDen ? breadthNum / breadthDen : 0);

  // Suitability adjustments
  const cautions: string[] = [];
  if (plan.category === "market") score *= c.risk === "conservative" ? 0.35 : c.risk === "moderate" ? 0.85 : 1.08;
  if (!plan.participating && plan.category !== "protection" && c.risk === "conservative") score *= 1.06;
  if (plan.sellingChannel === "online") { score *= 0.85; cautions.push("Sold online only (on LIC's website)"); }
  if (plan.category === "pension" && plan.inputKind === "purchasePrice" && c.savings < plan.minAmount) {
    score *= 0.4;
    cautions.push(`Needs a lump sum of at least ${short(plan.minAmount)}`);
  }
  if (line.ppt === 1 && plan.inputKind !== "purchasePrice") {
    const lump = result.totalPremium;
    if (lump > c.savings * 0.5) { score *= 0.6; cautions.push(`Single premium of ${short(lump)} needs a lump sum from savings`); }
  }
  if (plan.category === "lifelong" && c.age > 55) score *= 0.8;
  if (plan.benefits.annuity && c.age + line.term < 50) {
    score *= 0.3;
    cautions.push("An immediate or near-term pension suits people close to retirement");
  }
  const outgo = result.annualOutgo;
  const affordability = outgo <= needs.budget * 0.6 ? 1 : outgo <= needs.budget ? 0.92 : outgo <= needs.budget * 1.5 ? 0.65 : 0.4;
  if (plan.inputKind !== "purchasePrice") score *= affordability;
  if (affordability < 0.9 && plan.inputKind !== "purchasePrice") cautions.push(`Premium ${short(outgo)}/yr is above the comfortable share of the budget`);

  const reasons: string[] = [];
  const who = result.insuredName;
  if (plan.category === "protection") {
    reasons.push(`${short(result.sumAssured)} life cover for ${short(outgo)} a year${needs.protectionGap > 0 ? `, closing the ${short(needs.protectionGap)} gap` : ""}`);
  } else if (result.maturityProjected > 0) {
    reasons.push(`${short(result.maturityProjected)} expected at maturity in ${s.startYear + line.term - 1}${result.maturityGuaranteed ? ` (${short(result.maturityGuaranteed)} guaranteed)` : ""}`);
  }
  if (plan.benefits.income) {
    const yearly = (plan.benefits.income.pct / 100) * result.sumAssured;
    const forLife = plan.benefits.income.tillAge !== undefined || plan.category === "lifelong";
    reasons.push(`${short(yearly)} every year${forLife ? " for life" : ""} from ${s.startYear + plan.benefits.income.startYear(line.ppt) - 1}`);
  }
  if (plan.benefits.annuity) {
    const first = result.rows.find((r) => r.payout > 0);
    if (first) reasons.push(`Pension about ${short(first.payout)} a year (${short(first.payout / 12)} a month) for life`);
  }
  if (plan.insured === "child") reasons.push(`Policy on ${who}'s life (age ${result.insuredAge})`);
  for (const gk of matched.slice(0, 2)) {
    const pr = needs.priorities.find((p) => p.goal === gk);
    if (pr && plan.category !== "protection") reasons.push(`Serves ${GOAL_LABEL[gk].toLowerCase()}: ${pr.reason.toLowerCase()}`);
  }
  if (plan.highlights[0]) reasons.push(plan.highlights[0]);

  return {
    plan,
    score: Math.max(5, Math.min(98, Math.round(score * 100))),
    eligible: true,
    reasons: reasons.slice(0, 4),
    cautions: [...cautions, ...result.warnings.filter((w) => !cautions.includes(w))],
    line,
    result,
    matchedGoals: matched,
  };
}

export function recommend(plans: Plan[], c: ClientProfile, needs: Needs, s: CalcSettings = DEFAULT_SETTINGS): Recommendation {
  const all = plans.map((p) => scorePlan(p, c, needs, s)).sort((a, b) => Number(b.eligible) - Number(a.eligible) || b.score - a.score);
  const eligible = all.filter((x) => x.eligible);
  const byCategory = CATEGORY_ORDER.map((category) => ({ category, items: eligible.filter((x) => x.plan.category === category) })).filter((g) => g.items.length);
  byCategory.sort((a, b) => b.items[0].score - a.items[0].score);
  return { all, top: eligible.slice(0, 5), byCategory };
}

/** Premium for an amount using the plan's own rate (for the combo builder's budget split). */
export function premiumOf(plan: Plan, line: PolicyLine, c: ClientProfile): number {
  const age = line.insured === "self" ? c.age : c.children[line.insured]?.age ?? c.age;
  return yearlyPremiumFor(plan, line.amount, age, line.term, line.ppt, c.gender, line.insured === "self" && c.smoker, line.option);
}
