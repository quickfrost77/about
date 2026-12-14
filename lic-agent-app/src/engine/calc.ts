// Premium and benefit illustration for one policy line, and the combined view of a package.

import { maturityPctOf, type Plan } from "./plan";
import type { ClientProfile, ComboResult, GoalKey, LineResult, Mode, PolicyLine, YearRow } from "./types";

export interface CalcSettings {
  /** GST on individual life premiums. 0 since 22 Sep 2025. */
  gstRate: number;
  /** Multiply projected bonus rates by this factor (1 = latest declared rates continue). */
  bonusFactor: number;
  startYear: number;
}

export const APPROX_PREMIUM = "Premium is an approximation: confirm on LIC's premium calculator";
export const APPROX_PENSION = "Pension amount is an approximation: confirm on LIC's annuity quotation";
/** Approximation notes are shown as a tag, not as a blocking warning. */
export const isApproxNote = (w: string) => w === APPROX_PREMIUM || w === APPROX_PENSION;

export const DEFAULT_SETTINGS: CalcSettings = { gstRate: 0, bonusFactor: 1, startYear: new Date().getFullYear() };

export const MODE_INFO: Record<Mode, { label: string; perYear: number; factor: number }> = {
  // LIC mode rebates: yearly 2%, half-yearly 1%, quarterly / monthly (NACH) nil, relative to tabular premium.
  yearly: { label: "Yearly", perYear: 1, factor: 1 },
  "half-yearly": { label: "Half-yearly", perYear: 2, factor: 0.99 / 0.98 },
  quarterly: { label: "Quarterly", perYear: 4, factor: 1 / 0.98 },
  monthly: { label: "Monthly (NACH)", perYear: 12, factor: 1 / 0.98 },
};

export function insuredOf(line: PolicyLine, client: ClientProfile): { name: string; age: number; gender: ClientProfile["gender"] } {
  if (line.insured === "self") return { name: client.name || "Client", age: client.age, gender: client.gender };
  const c = client.children[line.insured];
  return c
    ? { name: c.name || `Child ${line.insured + 1}`, age: c.age, gender: c.gender ?? "male" }
    : { name: "Child", age: 5, gender: "male" };
}

/** Yearly premium (yearly mode, no GST) for an amount, from the plan's rate table. */
export function yearlyPremiumFor(plan: Plan, amount: number, age: number, term: number, ppt: number, gender: ClientProfile["gender"], smoker: boolean, option?: string): number {
  if (plan.inputKind !== "sumAssured") return amount; // amount already is the premium / price
  const r = plan.rate({ age, term, ppt, gender, smoker, amount, option: option ?? plan.defaultOption });
  return Math.round((r * amount) / 1000);
}

/** Inverse of yearlyPremiumFor: the sum assured a yearly premium buys (premium is linear in SA). */
export function amountForPremium(plan: Plan, premium: number, age: number, term: number, ppt: number, gender: ClientProfile["gender"], smoker: boolean, option?: string): number {
  if (plan.inputKind !== "sumAssured") return premium;
  // Rates can step down at higher sum assured (rebates), so refine once at the first estimate.
  const q = { age, term, ppt, gender, smoker, option: option ?? plan.defaultOption };
  let r = plan.rate({ ...q, amount: 1e6 });
  if (r <= 0) return 0;
  const first = (premium * 1000) / r;
  r = plan.rate({ ...q, amount: first });
  return r > 0 ? (premium * 1000) / r : 0;
}

export function minAmountOf(plan: Plan, age: number): number {
  return plan.minFor ? plan.minFor(age) : plan.minAmount;
}

export function eligibility(plan: Plan, age: number, term: number, ppt: number, amount: number, gender?: ClientProfile["gender"]): string[] {
  const errs: string[] = [];
  if (plan.gender && gender && gender !== plan.gender) errs.push(`Only for ${plan.gender === "female" ? "women" : "men"}`);
  if (age < plan.entryAge[0] || age > plan.entryAge[1]) errs.push(`Entry age must be ${plan.entryAge[0]}–${plan.entryAge[1]}`);
  const terms = plan.terms(age);
  if (!terms.includes(term)) errs.push(terms.length ? `Term must be one of ${summarise(terms)} years at age ${age}` : `No term available at age ${age}`);
  const ppts = plan.ppts(term, age);
  if (!ppts.includes(ppt)) errs.push(ppts.length ? `Premium paying term for ${term} years: ${summarise(ppts)}` : `No premium paying term for ${term} years at age ${age}`);
  const min = minAmountOf(plan, age);
  if (amount < min) errs.push(`Minimum ${label(plan)} is ₹${min.toLocaleString("en-IN")}`);
  if (plan.maxAmount && amount > plan.maxAmount) errs.push(`Maximum ${label(plan)} is ₹${plan.maxAmount.toLocaleString("en-IN")}`);
  return errs;
}

function label(plan: Plan) {
  return plan.inputKind === "sumAssured" ? "sum assured" : plan.inputKind === "annualPremium" ? "annual premium" : "purchase price";
}

function summarise(xs: number[]): string {
  if (!xs.length) return "none";
  const contiguous = xs.every((x, i) => i === 0 || x === xs[i - 1] + 1);
  return contiguous && xs.length > 2 ? `${xs[0]}–${xs[xs.length - 1]}` : xs.join(", ");
}

/** Internal rate of return of yearly cash flows (index = end of year). Bisection; null if none. */
export function irr(flows: number[]): number | null {
  const npv = (r: number) => flows.reduce((s, f, i) => s + f / Math.pow(1 + r, i), 0);
  if (!flows.some((f) => f > 0) || !flows.some((f) => f < 0)) return null;
  let lo = -0.99, hi = 1;
  let flo = npv(lo), fhi = npv(hi);
  if (flo * fhi > 0) return null;
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2;
    const fm = npv(mid);
    if (Math.abs(fm) < 1e-6) return mid;
    if (fm * flo < 0) { hi = mid; fhi = fm; } else { lo = mid; flo = fm; }
  }
  return (lo + hi) / 2;
}

export function illustrate(plan: Plan, line: PolicyLine, client: ClientProfile, s: CalcSettings = DEFAULT_SETTINGS): LineResult {
  const who = insuredOf(line, client);
  const b = plan.benefits;
  const warnings = eligibility(plan, who.age, line.term, line.ppt, line.amount, who.gender);
  const smoker = line.insured === "self" ? client.smoker : false;
  const option = line.option ?? plan.defaultOption;

  const estimatedYearly = yearlyPremiumFor(plan, line.amount, who.age, line.term, line.ppt, who.gender, smoker, option);
  const mode = MODE_INFO[line.ppt === 1 ? "yearly" : line.mode];
  const override = line.premiumOverride && line.premiumOverride > 0 ? line.premiumOverride : null;
  const gst = 1 + s.gstRate;
  const installment = override ?? Math.round(((estimatedYearly * mode.factor) / mode.perYear) * gst);
  const annualOutgo = installment * mode.perYear;
  const yearlyPremium = override ? Math.round((override * mode.perYear) / gst) : estimatedYearly;

  // Sum assured: for ULIPs it is a multiple of premium; annuities have none.
  const sa =
    plan.inputKind === "sumAssured" ? line.amount : b.ulip ? line.amount * b.ulip.saMultiple(who.age) : line.amount;
  const k = sa / 1000;

  const lastAge = Math.max(
    who.age + line.term,
    b.coverAfterMaturity ? b.coverAfterMaturity.tillAge : 0,
    b.income?.tillAge ?? 0,
    b.annuity ? 100 : 0,
  );
  const horizon = Math.max(line.term, lastAge - who.age);

  const rows: YearRow[] = [];
  let paid = 0, accGA = 0, accBonus = 0, fundLow = 0, fundHigh = 0;
  const survival = new Map<number, number>();
  for (const sv of b.survival?.(line.term, line.ppt, who.age, option) ?? []) survival.set(sv.year, (survival.get(sv.year) ?? 0) + sv.pct);
  const srb = (b.srb?.(line.term, line.ppt, sa) ?? 0) * s.bonusFactor;
  const matPct = maturityPctOf(b, line.term, option);
  const fab = (b.fab?.(line.term, sa) ?? 0) * s.bonusFactor;
  let maturityG = 0, maturityP = 0;
  const flowsG: number[] = new Array(horizon + 1).fill(0);
  const flowsP: number[] = new Array(horizon + 1).fill(0);

  for (let y = 1; y <= horizon; y++) {
    const age = who.age + y - 1;
    const inTerm = y <= line.term;
    const premium = y <= line.ppt ? annualOutgo : 0;
    paid += premium;
    flowsG[y - 1] -= premium;
    flowsP[y - 1] -= premium;

    if (inTerm) {
      accGA += (b.ga?.(y, line.term, line.ppt) ?? 0) * k;
      if (b.gaOnPremiums && (!b.gaOnPremiums.duringPptOnly || y <= line.ppt)) {
        accGA += (b.gaOnPremiums.pct(line.term) / 100) * yearlyPremium * Math.min(y, line.ppt);
      }
      accBonus += srb * k;
    }
    let payout = 0, payoutP = 0;
    const sv = survival.get(y);
    if (sv && inTerm) { payout += (sv / 100) * sa; }
    const inc = b.income;
    if (inc && y >= inc.startYear(line.ppt) && (inc.tillAge === undefined || age < inc.tillAge) && (!inc.endYear || y <= inc.endYear(line.term))) {
      payout += (inc.pct / 100) * sa;
    }
    if (b.annuity && y > line.term) payout += (b.annuity.rate(who.age, line.term, option) / 1000) * line.amount;

    if (b.ulip && inTerm) {
      const p = y <= line.ppt ? yearlyPremium : 0;
      const add = ((b.ulip.additions?.(y, line.ppt, yearlyPremium) ?? 0) / 100) * yearlyPremium;
      fundLow = (fundLow + p * 0.97) * (1 + b.ulip.netLow) + add;
      fundHigh = (fundHigh + p * 0.97) * (1 + b.ulip.netHigh) + add;
    }

    payoutP = payout;
    if (y === line.term && !b.annuity && !b.noMaturity) {
      if (b.ulip) {
        maturityG = 0;
        maturityP = Math.round(fundHigh);
        payoutP += maturityP;
      } else if (b.maturityReturnsPremium) {
        maturityG = maturityP = Math.round(paid / gst);
        payout += maturityG; payoutP += maturityG;
      } else if (matPct > 0 || accGA > 0) {
        maturityG = Math.round((matPct / 100) * sa + accGA);
        maturityP = Math.round(maturityG + accBonus + fab * k);
        payout += maturityG; payoutP += maturityP;
      }
    }

    // Death benefit in this policy year
    let cover = 0, coverP = 0;
    if (b.healthCover) {
      cover = coverP = 0;
    } else if (b.annuity) {
      cover = coverP = b.annuity.returnsPrice(option) ? line.amount : 0;
    } else if (b.ulip) {
      const floor = (1.05 * paid) / gst;
      cover = Math.max(sa, fundLow, floor); coverP = Math.max(sa, fundHigh, floor);
      if (!inTerm) cover = coverP = 0;
    } else if (inTerm) {
      const pctOnDeath = b.deathPct ? b.deathPct(y, line.term) : b.deathMinPct;
      const mult = line.ppt === 1 ? b.deathMultipleSP ?? 1.25 : b.deathMultipleAP;
      const soD = Math.max((pctOnDeath / 100) * sa, mult * yearlyPremium);
      cover = Math.max(soD, 1.05 * paid) + (b.deathAddsAccruals ? accGA : 0);
      coverP = cover + (b.deathAddsAccruals ? accBonus + (fab ? fab * k * Math.min(1, y / line.term) : 0) : 0);
    } else if (b.coverAfterMaturity && age < b.coverAfterMaturity.tillAge) {
      cover = coverP = (b.coverAfterMaturity.pct / 100) * sa;
    }

    flowsG[y] += payout;
    flowsP[y] += payoutP;
    rows.push({
      year: y,
      calendarYear: s.startYear + y - 1,
      age,
      premium: Math.round(premium),
      payout: Math.round(payout),
      payoutProjected: Math.round(payoutP),
      cover: Math.round(cover),
      coverProjected: Math.round(coverP),
    });
  }

  const totalPremium = rows.reduce((t, r) => t + r.premium, 0);
  const totalPayout = rows.reduce((t, r) => t + r.payout, 0);
  const totalPayoutProjected = rows.reduce((t, r) => t + r.payoutProjected, 0);
  if (plan.premiumConfidence === "approximate") {
    if (b.annuity) warnings.push(APPROX_PENSION);
    else if (!override) warnings.push(APPROX_PREMIUM);
  }

  return {
    line,
    planId: plan.id,
    planName: plan.name,
    sumAssured: Math.round(sa),
    yearlyPremium,
    installment,
    installmentsPerYear: line.ppt === 1 ? 1 : mode.perYear,
    annualOutgo: line.ppt === 1 ? totalPremium : annualOutgo,
    premiumIsEstimate: !override,
    rows,
    totalPremium,
    totalPayout,
    totalPayoutProjected,
    maturityYear: line.term,
    maturityGuaranteed: maturityG,
    maturityProjected: maturityP,
    initialCover: rows[0]?.cover ?? 0,
    irrGuaranteed: totalPayout > 0 ? irr(flowsG) : null,
    irrProjected: totalPayoutProjected > 0 ? irr(flowsP) : null,
    insuredName: who.name,
    insuredAge: who.age,
    warnings,
  };
}

/** Combine policy lines into one package: totals and a year-by-year table. */
export function combine(id: string, name: string, tagline: string, lines: LineResult[], plans: Map<string, Plan>, client: ClientProfile, s: CalcSettings = DEFAULT_SETTINGS): ComboResult {
  const horizon = Math.max(0, ...lines.map((l) => l.rows.length));
  const rows: YearRow[] = [];
  for (let y = 1; y <= horizon; y++) {
    const r: YearRow = { year: y, calendarYear: s.startYear + y - 1, age: client.age + y - 1, premium: 0, payout: 0, payoutProjected: 0, cover: 0, coverProjected: 0 };
    for (const l of lines) {
      const x = l.rows[y - 1];
      if (!x) continue;
      r.premium += x.premium;
      r.payout += x.payout;
      r.payoutProjected += x.payoutProjected;
      if (l.line.insured === "self") { r.cover += x.cover; r.coverProjected += x.coverProjected; }
    }
    rows.push(r);
  }
  const goals = new Set<GoalKey>();
  for (const l of lines) {
    const p = plans.get(l.planId);
    if (!p) continue;
    for (const [g, w] of Object.entries(p.goals)) if ((w ?? 0) >= 0.6) goals.add(g as GoalKey);
  }
  // Return on the savings part only: term and health premiums buy cover, not returns.
  const flows = new Array(horizon + 1).fill(0);
  for (const l of lines) {
    const cat = plans.get(l.planId)?.category;
    if (cat === "protection" || cat === "health") continue;
    l.rows.forEach((x, i) => { flows[i] -= x.premium; flows[i + 1] += x.payoutProjected; });
  }
  const totalPremium = rows.reduce((t, r) => t + r.premium, 0);
  const totalPayout = rows.reduce((t, r) => t + r.payout, 0);
  const totalPayoutProjected = rows.reduce((t, r) => t + r.payoutProjected, 0);
  return {
    id,
    name,
    tagline,
    lines,
    annualOutgo: lines.reduce((t, l) => t + (l.line.ppt === 1 ? 0 : l.annualOutgo), 0),
    totalPremium,
    totalPayout,
    totalPayoutProjected,
    initialCover: rows[0]?.cover ?? 0,
    rows,
    goalsCovered: [...goals],
    irrProjected: totalPayoutProjected > 0 ? irr(flows) : null,
  };
}
