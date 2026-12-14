// Needs analysis: how much cover, for which goals, at what budget.
// Every assumption is listed in `assumptions` so the agent (and the PDF) can show it.

import type { ClientProfile, GoalKey } from "./types";
import { short } from "../lib/format";

export const ASSUME = {
  inflation: 0.06,
  educationInflation: 0.08,
  educationAge: 18,
  marriageAge: 25,
  annuityYield: 0.065,
};

export interface ChildGoal {
  index: number;
  name: string;
  age: number;
  yearsToEducation: number;
  educationFuture: number;
  yearsToMarriage: number;
  marriageFuture: number;
}

export interface Priority {
  goal: GoalKey;
  weight: number;
  reason: string;
}

export interface Needs {
  lifeStage: string;
  dependents: number;
  incomeMultiple: number;
  protectionNeed: number;
  protectionGap: number;
  childGoals: ChildGoal[];
  retirement: { yearsToRetire: number; monthlyAtRetirement: number; corpus: number } | null;
  budget: number;
  budgetSuggested: boolean;
  budgetShare: number;
  priorities: Priority[];
  assumptions: string[];
}

export const GOAL_LABEL: Record<GoalKey, string> = {
  protection: "Family protection",
  childEducation: "Child education",
  childMarriage: "Child marriage",
  retirement: "Retirement pension",
  wealth: "Wealth creation",
  regularIncome: "Regular income",
  taxSaving: "Tax saving",
  legacy: "Legacy for heirs",
  health: "Health & critical illness",
};

const fv = (amount: number, rate: number, years: number) => amount * Math.pow(1 + rate, Math.max(0, years));

export function lifeStage(p: ClientProfile): string {
  if (p.age >= 60) return "Retired";
  if (p.age >= 50) return "Pre-retirement";
  if (p.children.length) {
    const youngest = Math.min(...p.children.map((c) => c.age));
    return youngest < 18 ? (p.age < 40 ? "Young family" : "Established family") : "Empty nest ahead";
  }
  if (p.spouseAge !== null) return "Young couple";
  return p.age < 30 ? "Young earner" : "Single professional";
}

export function incomeMultiple(age: number): number {
  if (age < 35) return 15;
  if (age < 45) return 12;
  if (age < 55) return 10;
  return 6;
}

export function analyseNeeds(p: ClientProfile): Needs {
  const dependents = p.children.length + (p.spouseAge !== null && !p.spouseWorking ? 1 : 0);
  const mult = incomeMultiple(p.age);
  const protectionNeed = p.annualIncome > 0 ? p.annualIncome * mult + p.loans : p.loans;
  const protectionGap = Math.max(0, protectionNeed - p.existingCover - p.savings * 0.5);

  const childGoals: ChildGoal[] = p.children.map((c, i) => {
    const yEdu = Math.max(0, ASSUME.educationAge - c.age);
    const yMar = Math.max(0, ASSUME.marriageAge - c.age);
    return {
      index: i,
      name: c.name || `Child ${i + 1}`,
      age: c.age,
      yearsToEducation: yEdu,
      educationFuture: Math.round(fv(p.educationCost, ASSUME.educationInflation, yEdu)),
      yearsToMarriage: yMar,
      marriageFuture: Math.round(fv(p.marriageCost, ASSUME.inflation, yMar)),
    };
  });

  let retirement: Needs["retirement"] = null;
  const wantsRetirement = p.goals.includes("retirement") || p.age >= 40;
  if (wantsRetirement && p.retireAge > p.age) {
    const years = p.retireAge - p.age;
    const monthlyToday = p.retirementMonthly || Math.round((p.monthlyExpenses || p.annualIncome / 24) * 0.7);
    const monthlyAt = Math.round(fv(monthlyToday, ASSUME.inflation, years));
    retirement = { yearsToRetire: years, monthlyAtRetirement: monthlyAt, corpus: Math.round((monthlyAt * 12) / ASSUME.annuityYield) };
  }

  const budgetSuggested = !(p.budgetAnnual > 0);
  const budget = budgetSuggested ? Math.max(24000, Math.round((p.annualIncome * 0.12) / 1000) * 1000) : p.budgetAnnual;

  const priorities = rankPriorities(p, { dependents, protectionGap, retirement });

  const assumptions = [
    `Life cover need = ${mult}× annual income for age ${p.age}${p.loans ? " + outstanding loans" : ""}, less existing cover and half of savings.`,
    `Education cost grows ${ASSUME.educationInflation * 100}% a year; needed at age ${ASSUME.educationAge}.`,
    `Wedding cost and living costs grow ${ASSUME.inflation * 100}% a year; wedding at age ${ASSUME.marriageAge}.`,
    `Retirement corpus sized to pay the monthly need at an annuity yield of ${ASSUME.annuityYield * 100}%.`,
    budgetSuggested
      ? `No budget given: suggested ${short(budget)} a year (about 12% of income).`
      : `Premium budget given by client: ${short(budget)} a year.`,
  ];

  return {
    lifeStage: lifeStage(p),
    dependents,
    incomeMultiple: mult,
    protectionNeed,
    protectionGap,
    childGoals,
    retirement,
    budget,
    budgetSuggested,
    budgetShare: p.annualIncome > 0 ? budget / p.annualIncome : 0,
    priorities,
    assumptions,
  };
}

function rankPriorities(
  p: ClientProfile,
  n: { dependents: number; protectionGap: number; retirement: Needs["retirement"] },
): Priority[] {
  const chosen = new Set<GoalKey>(p.goals);
  const out: Priority[] = [];
  const add = (goal: GoalKey, weight: number, reason: string) => out.push({ goal, weight: Math.min(1, weight), reason });

  if (n.protectionGap > 0 && (n.dependents > 0 || p.loans > 0)) {
    add("protection", 1, `${short(n.protectionGap)} cover gap with ${n.dependents || "no"} dependents${p.loans ? " and loans" : ""}`);
  } else if (chosen.has("protection")) {
    add("protection", 0.7, "Client asked for life cover");
  } else if (p.annualIncome > 0 && p.age < 55) {
    add("protection", 0.35, "Earning member: some term cover is always sensible");
  }

  const kids = p.children.filter((c) => c.age < 18);
  if (kids.length && (chosen.has("childEducation") || !p.goals.length || chosen.size === 0)) {
    add("childEducation", 0.9, `${kids.length} child${kids.length > 1 ? "ren" : ""} under 18`);
  } else if (chosen.has("childEducation")) add("childEducation", 0.85, "Client goal");

  if (chosen.has("childMarriage") && p.children.length) add("childMarriage", 0.6, "Client goal");
  if (chosen.has("retirement") || (n.retirement && p.age >= 40)) {
    add("retirement", p.age >= 45 ? 0.9 : 0.75, n.retirement ? `${n.retirement.yearsToRetire} years to retirement` : "Client goal");
  }
  if (chosen.has("regularIncome")) add("regularIncome", 0.75, "Wants a steady yearly income");
  if (chosen.has("wealth")) add("wealth", p.risk === "conservative" ? 0.6 : 0.75, `${p.risk} risk appetite`);
  if (chosen.has("legacy")) add("legacy", 0.6, "Wants to leave money to heirs");
  if (chosen.has("health")) add("health", 0.6, "Worried about critical illness costs");
  if (chosen.has("taxSaving")) add("taxSaving", 0.35, "Tax deductions (old regime only)");

  // Sensible defaults when the agent ticked nothing
  if (!p.goals.length) {
    if (!out.some((x) => x.goal === "wealth")) add("wealth", 0.45, "Default: build guaranteed savings");
    if (p.age >= 35 && !out.some((x) => x.goal === "retirement")) add("retirement", 0.5, "Default: plan for retirement");
  }
  return out.sort((a, b) => b.weight - a.weight);
}
