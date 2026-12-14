// Client profile defaults, a worked sample, and merging AI / parser output into a profile.

import type { Child, ClientProfile, GoalKey } from "./types";
import { GOAL_KEYS } from "../ai/prompts";

export function emptyProfile(): ClientProfile {
  return {
    name: "",
    age: 30,
    gender: "male",
    smoker: false,
    city: "",
    occupation: "",
    phone: "",
    annualIncome: 0,
    spouseAge: null,
    spouseWorking: false,
    children: [],
    existingCover: 0,
    existingPolicies: "",
    loans: 0,
    savings: 0,
    monthlyExpenses: 0,
    goals: [],
    educationCost: 2000000,
    marriageCost: 1500000,
    retireAge: 60,
    retirementMonthly: 0,
    incomeMonthly: 0,
    risk: "moderate",
    budgetAnnual: 0,
    pptPreference: "any",
    notes: "",
  };
}

export const SAMPLE_NOTES =
  "Ramesh Kumar, 34, software engineer in Chennai, earns 14 lakh a year. Wife Priya 31 is a homemaker. Two kids: Aarav 6 and Diya 2. Home loan of 35 lakh outstanding. Has a 25 lakh term plan from office and 3 lakh in FDs. Wants money for the kids' college, a pension after 60, and only safe guaranteed returns. Can pay about 10,000 a month. Non-smoker.";

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() && !isNaN(Number(v)) ? Number(v) : null);
const text = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, 400) : null);

/** Merge extracted fields (from AI or the offline parser) into a profile. Unknown fields are ignored. */
export function mergeExtracted(base: ClientProfile, x: Record<string, unknown>): { profile: ClientProfile; filled: string[]; missing: string[] } {
  const p: ClientProfile = { ...base, children: [...base.children], goals: [...base.goals] };
  const filled: string[] = [];
  const setNum = (k: keyof ClientProfile, min = 0, max = 1e12) => {
    const v = num(x[k]);
    if (v !== null && v >= min && v <= max) {
      (p as unknown as Record<string, unknown>)[k] = Math.round(v);
      filled.push(k);
    }
  };
  const setText = (k: keyof ClientProfile) => {
    const v = text(x[k]);
    if (v) {
      (p as unknown as Record<string, unknown>)[k] = v;
      filled.push(k);
    }
  };
  setText("name");
  setNum("age", 0, 99);
  if (x.gender === "male" || x.gender === "female") { p.gender = x.gender; filled.push("gender"); }
  if (typeof x.smoker === "boolean") { p.smoker = x.smoker; filled.push("smoker"); }
  setText("city");
  setText("occupation");
  setNum("annualIncome");
  const sa = num(x.spouseAge);
  if (sa !== null && sa > 15 && sa < 100) { p.spouseAge = Math.round(sa); filled.push("spouseAge"); }
  if (typeof x.spouseWorking === "boolean") { p.spouseWorking = x.spouseWorking; filled.push("spouseWorking"); }
  if (Array.isArray(x.children) && x.children.length) {
    const kids: Child[] = [];
    for (const c of x.children.slice(0, 6)) {
      const age = num((c as Record<string, unknown>)?.age);
      if (age === null || age < 0 || age > 30) continue;
      const g = (c as Record<string, unknown>).gender;
      kids.push({ name: text((c as Record<string, unknown>).name) ?? "", age: Math.round(age), gender: g === "female" ? "female" : g === "male" ? "male" : undefined });
    }
    if (kids.length) { p.children = kids; filled.push("children"); }
  }
  setNum("existingCover");
  setText("existingPolicies");
  setNum("loans");
  setNum("savings");
  setNum("monthlyExpenses");
  if (Array.isArray(x.goals)) {
    const g = x.goals.filter((k): k is GoalKey => GOAL_KEYS.includes(k as GoalKey));
    if (g.length) { p.goals = [...new Set(g)]; filled.push("goals"); }
  }
  setNum("educationCost");
  setNum("marriageCost");
  setNum("retireAge", 40, 80);
  setNum("retirementMonthly");
  setNum("incomeMonthly");
  if (x.risk === "conservative" || x.risk === "moderate" || x.risk === "aggressive") { p.risk = x.risk; filled.push("risk"); }
  setNum("budgetAnnual");
  if (x.pptPreference === "short" || x.pptPreference === "medium" || x.pptPreference === "long" || x.pptPreference === "any") { p.pptPreference = x.pptPreference; filled.push("pptPreference"); }
  const n = text(x.notes);
  if (n) p.notes = n;
  const missing = Array.isArray(x.missing) ? x.missing.filter((m): m is string => typeof m === "string").slice(0, 5) : [];
  return { profile: p, filled, missing };
}
