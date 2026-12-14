// The shape of a plan in the catalog. Plans are data plus a few small functions
// (allowed terms, premium rate, benefit schedule) so each plan's rules stay in one place.

import type { CategoryKey, Gender, GoalKey, InputKind } from "./types";

export interface RateQuery {
  age: number;
  term: number;
  ppt: number;
  gender: Gender;
  smoker: boolean;
  amount: number;
  option?: string;
}

export interface Benefits {
  /** Guaranteed survival payouts, as % of basic sum assured, by policy year. */
  survival?: (term: number, ppt: number, entryAge: number, option?: string) => { year: number; pct: number }[];
  /** % of basic sum assured paid at maturity (before bonus / additions). */
  maturityPct: number | ((term: number, option?: string) => number);
  /** Maturity pays back total premiums instead (return-of-premium term). */
  maturityReturnsPremium?: boolean;
  /** Whole-life plans: nothing is paid when the illustrated horizon (age 100) ends. */
  noMaturity?: boolean;
  /** Guaranteed addition per ₹1000 basic sum assured, earned in policy year `year`. */
  ga?: (year: number, term: number, ppt: number) => number;
  /** Guaranteed addition each year as % of total tabular annual premiums paid so far. */
  gaOnPremiums?: { pct: (term: number) => number; duringPptOnly?: boolean };
  /** Projected simple reversionary bonus per ₹1000 per year (participating plans). */
  srb?: (term: number, ppt: number, sumAssured: number) => number;
  /** Projected final additional bonus per ₹1000 at maturity. */
  fab?: (term: number, sumAssured: number) => number;
  /** Sum assured on death = max(deathMinPct% × BSA, deathMultipleAP × annual premium). */
  deathMinPct: number;
  deathMultipleAP: number;
  /** For single premium: sum assured on death is at least this multiple of the single premium (default 1.25). */
  deathMultipleSP?: number;
  /** Custom sum assured on death as % of BSA by policy year (overrides deathMinPct). */
  deathPct?: (year: number, term: number) => number;
  /** Death benefit adds accrued guaranteed additions / bonus. */
  deathAddsAccruals: boolean;
  /** Free cover that continues after maturity (e.g. Jeevan Anand). */
  coverAfterMaturity?: { pct: number; tillAge: number };
  /** Yearly income as % of BSA from policy year startYear, until tillAge or endYear. */
  income?: { startYear: (ppt: number) => number; pct: number; tillAge?: number; endYear?: (term: number) => number };
  /** Annuity per ₹1000 purchase price per year, starting after `deferment` years. */
  annuity?: { rate: (age: number, deferment: number, option?: string) => number; returnsPrice: (option?: string) => boolean };
  /** Unit linked: fund grows at these net yearly rates (IRDAI 4% / 8% gross scenarios). */
  ulip?: {
    netLow: number;
    netHigh: number;
    /** Sum assured as a multiple of annual (or single) premium, by entry age. */
    saMultiple: (age: number) => number;
    /** Guaranteed additions credited to the fund in a year, as % of one annual premium. */
    additions?: (year: number, ppt: number, premium: number) => number;
  };
  /** Health plans: lump sum on diagnosis instead of life cover. */
  healthCover?: boolean;
}

export interface Plan {
  id: string;
  name: string;
  planNo: string;
  uin: string;
  category: CategoryKey;
  participating: boolean;
  /** Short line under the name. */
  tagline: string;
  /** Who should buy it, in one sentence. */
  bestFor: string;
  highlights: string[];
  watchouts: string[];
  riders: string[];
  /** How well the plan serves each goal, 0..1. */
  goals: Partial<Record<GoalKey, number>>;
  inputKind: InputKind;
  insured: "self" | "child";
  /** Entry age range of the life assured, in completed years. */
  entryAge: [number, number];
  maxMaturityAge: number;
  minMaturityAge?: number;
  /** Policy terms allowed at this entry age (already filtered for maturity age). */
  terms: (age: number) => number[];
  /** Premium paying terms allowed for a policy term at an entry age. 1 = single premium. */
  ppts: (term: number, age: number) => number[];
  minAmount: number;
  /** Minimum amount when it depends on entry age (else minAmount). */
  minFor?: (age: number) => number;
  /** Plan variants (survival or death benefit options) that change premium and benefits. */
  options?: { id: string; label: string }[];
  defaultOption?: string;
  /** Plans open to one gender only (e.g. Bima Lakshmi for women). */
  gender?: Gender;
  maxAmount?: number;
  /** Indicative yearly premium per ₹1000 of `amount` (yearly mode, before GST). */
  rate: (q: RateQuery) => number;
  benefits: Benefits;
  /** Where the rules and sample premiums came from. */
  sources: string[];
  /** How sure we are of the premium calibration. */
  premiumConfidence: "brochure" | "approximate";
  sellingChannel: "agent" | "online" | "both";
}

export const CATEGORY_INFO: Record<CategoryKey, { label: string; blurb: string; color: string }> = {
  protection: { label: "Pure protection", blurb: "Big life cover for a small premium", color: "#0b7a4b" },
  savings: { label: "Savings & endowment", blurb: "Guaranteed lump sum with life cover", color: "#1f6feb" },
  child: { label: "Child future", blurb: "Education and marriage funds for children", color: "#c2410c" },
  moneyback: { label: "Money back", blurb: "Cash at regular intervals during the term", color: "#7c3aed" },
  lifelong: { label: "Lifelong income", blurb: "Yearly income to age 100 plus cover", color: "#0e7490" },
  pension: { label: "Retirement & pension", blurb: "Pension for life", color: "#b45309" },
  market: { label: "Market-linked", blurb: "Wealth from equity/debt funds (ULIP)", color: "#be185d" },
  health: { label: "Health", blurb: "Lump sum on serious illness", color: "#4d7c0f" },
};

/** Range helper: [a, a+1, ..., b]. */
export function range(a: number, b: number): number[] {
  const out: number[] = [];
  for (let i = a; i <= b; i++) out.push(i);
  return out;
}

/**
 * Interpolating rate table, calibrated from the "sample premium" tables in LIC sales brochures.
 * points: yearly premium per ₹1000 at (age, term). Interpolates linearly in age within a term,
 * and between terms on premium × term (close to linear), or on log premium for single premiums. Extrapolates in age by
 * the nearest slope, never below the youngest rate.
 */
export function tableRate(points: { age: number; term: number; rate: number }[], across: "total" | "log" = "total") {
  const terms = [...new Set(points.map((p) => p.term))].sort((a, b) => a - b);
  const byTerm = new Map<number, { age: number; rate: number }[]>();
  for (const t of terms) byTerm.set(t, points.filter((p) => p.term === t).sort((a, b) => a.age - b.age));

  const atTerm = (t: number, age: number): number => {
    const ps = byTerm.get(t)!;
    if (ps.length === 1) return ps[0].rate;
    let i = ps.findIndex((p) => p.age >= age);
    if (i === -1) i = ps.length - 1;
    if (i === 0) i = 1;
    const a = ps[i - 1], b = ps[i];
    const r = a.rate + ((b.rate - a.rate) * (age - a.age)) / (b.age - a.age);
    return Math.max(r, ps[0].rate * 0.97);
  };

  return (age: number, term: number): number => {
    if (terms.length === 1) return atTerm(terms[0], age);
    let j = terms.findIndex((t) => t >= term);
    if (j === -1) j = terms.length - 1;
    if (j === 0) j = 1;
    const t0 = terms[j - 1], t1 = terms[j];
    if (across === "log") {
      // Single premiums fall roughly geometrically with term.
      const l0 = Math.log(atTerm(t0, age)), l1 = Math.log(atTerm(t1, age));
      return Math.exp(l0 + ((l1 - l0) * (term - t0)) / (t1 - t0));
    }
    const v0 = atTerm(t0, age) * t0, v1 = atTerm(t1, age) * t1;
    const v = v0 + ((v1 - v0) * (term - t0)) / (t1 - t0);
    return Math.max(v / term, 0.01);
  };
}

/** Maturity % of BSA for a plan, term and option. */
export function maturityPctOf(b: Benefits, term: number, option?: string): number {
  return typeof b.maturityPct === "function" ? b.maturityPct(term, option) : b.maturityPct;
}

/** Piecewise-linear interpolation through [x, y] points, extrapolating with the end slopes. */
export function interp(points: [number, number][], x: number): number {
  const ps = [...points].sort((a, b) => a[0] - b[0]);
  if (ps.length === 1) return ps[0][1];
  let i = ps.findIndex((p) => p[0] >= x);
  if (i === -1) i = ps.length - 1;
  if (i === 0) i = 1;
  const [x0, y0] = ps[i - 1], [x1, y1] = ps[i];
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}
