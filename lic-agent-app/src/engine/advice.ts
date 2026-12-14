// Advice text built from the engine's numbers alone (used when no AI is available,
// and as the safe fallback for any field the AI leaves out).

import type { Advice } from "../ai/offline";
import type { AdviceInput } from "../ai/prompts";
import type { ClientProfile, ComboResult } from "./types";
import type { Needs } from "./needs";
import { GOAL_LABEL } from "./needs";
import type { Recommendation } from "./recommend";
import { CATEGORY_INFO } from "./plan";
import { short } from "../lib/format";

export function pickRecommended(combos: ComboResult[], needs: Needs): ComboResult | null {
  if (!combos.length) return null;
  const wanted = needs.priorities.filter((p) => p.weight >= 0.5).map((p) => p.goal);
  const scoreOf = (c: ComboResult) => {
    const covered = wanted.filter((g) => c.goalsCovered.includes(g)).length / Math.max(1, wanted.length);
    const fit = c.annualOutgo <= needs.budget * 1.05 ? 1 : c.annualOutgo <= needs.budget * 1.25 ? 0.8 : 0.5;
    const protect = needs.protectionGap > 0 ? Math.min(1, c.initialCover / (needs.protectionGap + 1)) : 1;
    return covered * 0.5 + fit * 0.3 + protect * 0.2;
  };
  return [...combos].sort((a, b) => scoreOf(b) - scoreOf(a))[0];
}

export function engineAdvice(c: ClientProfile, needs: Needs, rec: Recommendation, combos: ComboResult[]): Advice {
  const first = c.name.split(" ")[0] || "The client";
  const best = pickRecommended(combos, needs);
  const outgo = best?.annualOutgo ?? 0;
  const goals = needs.priorities.slice(0, 3).map((p) => GOAL_LABEL[p.goal].toLowerCase());
  const headline = best
    ? `${short(best.initialCover)} family cover and ${short(best.totalPayoutProjected)} expected back for ${short(outgo)} a year`
    : `A plan for ${first}'s family`;
  const gapLine = needs.protectionGap > 0 ? `a life-cover gap of ${short(needs.protectionGap)}` : "adequate existing life cover";
  const summary = best
    ? `At ${c.age}, ${first} has ${gapLine} and wants to plan for ${goals.join(", ") || "the family's future"}. The "${best.name}" package uses ${best.lines.length} LIC polic${best.lines.length > 1 ? "ies" : "y"} to cover these for about ${short(outgo / 12)} a month, ${outgo > needs.budget * 1.02 ? `slightly above the ${short(needs.budget)} yearly budget` : `within the ${short(needs.budget)} yearly budget`}.`
    : `Add the client's age, income and budget to see a recommendation.`;

  const comboPitches = combos.map((k) => ({
    comboId: k.id,
    pitch: `${k.tagline}. ${short(k.initialCover)} life cover; you pay ${short(k.annualOutgo)} a year and can expect about ${short(k.totalPayoutProjected)} back over the policy terms (${short(k.totalPayout)} guaranteed).`,
    bestFor: k.id === "shield" ? "Families with loans" : k.id === "guaranteed" ? "Safety-first savers" : k.id === "income" ? "Retirees with savings" : "Most families",
  }));

  const talkingPoints: string[] = [];
  const term = best?.lines.find((l) => rec.all.find((s) => s.plan.id === l.planId)?.plan.category === "protection");
  if (term) talkingPoints.push(`Term cover of ${short(term.sumAssured)} costs about ₹${Math.max(1, Math.round(term.annualOutgo / 365))} a day: the cheapest way to close the protection gap.`);
  const child = best?.lines.find((l) => l.line.insured !== "self");
  if (child) talkingPoints.push(`${child.planName} is on ${child.insuredName}'s life and matures in ${new Date().getFullYear() + child.maturityYear - 1}, when ${child.insuredName} is ${child.insuredAge + child.maturityYear}.`);
  if (best && best.totalPayout > 0) talkingPoints.push(`Guaranteed payouts of ${short(best.totalPayout)} do not depend on bonus; bonus adds about ${short(best.totalPayoutProjected - best.totalPayout)} more at current rates.`);
  talkingPoints.push("Yearly mode is about 2% cheaper than monthly; suggest it if cash flow allows.");
  if (needs.budgetSuggested) talkingPoints.push(`No budget was given; the plan assumes ${short(needs.budget)} a year. Confirm it with the client.`);

  const objections = [
    { question: "Why not just put the money in an FD or mutual fund?", answer: "Those grow money but give no life cover. This package protects the family from day one and still returns a lump sum; keep investing separately for higher-risk growth." },
    { question: "Are the maturity amounts guaranteed?", answer: "The sum assured and any guaranteed additions are guaranteed. Bonus amounts are projected at current rates and are not guaranteed; the proposal shows both separately." },
    { question: "What if I can't pay premiums one year?", answer: "There is a grace period, and after a few years the policy gets a surrender value and can continue as paid-up. Revival is allowed within the policy rules." },
  ];

  return {
    headline,
    summary,
    recommendedComboId: best?.id ?? "",
    comboPitches,
    ranking: rec.top.map((s) => s.plan.id),
    planNotes: rec.top.map((s) => ({ planId: s.plan.id, why: s.reasons[0] ?? s.plan.bestFor })),
    talkingPoints: talkingPoints.slice(0, 5),
    objections,
    missingInfo: [],
    source: "engine",
  };
}

/** Compact, number-rich input for the AI advisor. */
export function adviceInput(c: ClientProfile, needs: Needs, rec: Recommendation, combos: ComboResult[]): AdviceInput {
  return {
    client: {
      name: c.name || "Client",
      age: c.age,
      gender: c.gender,
      smoker: c.smoker,
      city: c.city,
      occupation: c.occupation,
      income: short(c.annualIncome) + "/yr",
      spouse: c.spouseAge !== null ? `${c.spouseAge}, ${c.spouseWorking ? "working" : "not working"}` : "none",
      children: c.children.map((k) => `${k.name || "child"} ${k.age}`),
      existingCover: short(c.existingCover),
      loans: short(c.loans),
      savings: short(c.savings),
      goals: c.goals,
      risk: c.risk,
      premiumPreference: c.pptPreference,
      notes: c.notes,
    },
    needs: {
      lifeStage: needs.lifeStage,
      protectionNeed: short(needs.protectionNeed),
      protectionGap: short(needs.protectionGap),
      budget: short(needs.budget) + "/yr" + (needs.budgetSuggested ? " (suggested, not given)" : ""),
      childGoals: needs.childGoals.map((g) => `${g.name}: education ${short(g.educationFuture)} in ${g.yearsToEducation} yrs`),
      retirement: needs.retirement ? `${short(needs.retirement.monthlyAtRetirement)}/month needed in ${needs.retirement.yearsToRetire} yrs` : "n/a",
      priorities: needs.priorities.map((p) => `${p.goal} (${p.reason})`),
    },
    candidates: rec.all
      .filter((s) => s.eligible)
      .slice(0, 10)
      .map((s) => ({
        planId: s.plan.id,
        name: `${s.plan.name} (Plan ${s.plan.planNo})`,
        category: CATEGORY_INFO[s.plan.category].label,
        score: s.score,
        reasons: s.reasons,
        cautions: s.cautions,
        config: s.result
          ? `on ${s.result.insuredName} (${s.result.insuredAge}), ${s.plan.inputKind === "sumAssured" ? "SA" : s.plan.inputKind === "annualPremium" ? "premium" : "price"} ${short(s.line!.amount)}, term ${s.line!.term}, pay ${s.line!.ppt === 1 ? "once" : s.line!.ppt + " yrs"}, ${short(s.result.annualOutgo)}/yr, guaranteed back ${short(s.result.totalPayout)}, expected back ${short(s.result.totalPayoutProjected)}`
          : "",
      })),
    combos: combos.map((k) => ({
      comboId: k.id,
      name: k.name,
      plans: k.lines.map((l) => `${l.planName} ${short(l.sumAssured)} on ${l.insuredName}`),
      yearlyOutgo: short(k.annualOutgo),
      lifeCover: short(k.initialCover),
      totalPaid: short(k.totalPremium),
      guaranteedBack: short(k.totalPayout),
      expectedBack: short(k.totalPayoutProjected),
      goals: k.goalsCovered,
    })),
  };
}
