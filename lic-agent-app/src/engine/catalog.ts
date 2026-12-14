// The LIC plan catalog: current individual plans (as listed on licindia.in in December 2026),
// with rules from each plan's sales brochure and premiums calibrated to the brochure's
// sample premium table. Where a brochure prints only one age or one term, the gaps are filled
// with a documented model and the plan is marked premiumConfidence "approximate".

import { interp, range, tableRate, type Plan, type RateQuery } from "./plan";

const page = (slug: string) => `https://licindia.in/web/guest/${slug}`;
const BROCHURE = "Sample premiums: LIC sales brochure (from 22/09/2025 onwards)";
const BONUS = "Bonus rates: LIC valuation as at 31-03-2026, declared 10-06-2026 (secondary summary; LIC's circular is not public)";

/** Brochure sample premiums [age, term, premium] for a sum assured → yearly premium per ₹1000. */
function per1000(sa: number, rows: [number, number, number][]) {
  return rows.map(([age, term, premium]) => ({ age, term, rate: (premium / sa) * 1000 }));
}

/** High sum assured rebate in ₹ per ₹1000 BSA: [from sum assured, rebate]. */
function hsa(bands: [number, number][]) {
  return (sa: number) => bands.reduce((r, [from, v]) => (sa >= from ? v : r), 0);
}

/** Simple reversionary bonus per ₹1000 by term band: [max term, below ₹5 lakh, ₹5 lakh and above]. */
function srbBands(bands: [number, number, number][]) {
  return (term: number, _ppt: number, sa: number) => {
    const b = bands.find(([max]) => term <= max) ?? bands[bands.length - 1];
    return sa >= 5e5 ? b[2] : b[1];
  };
}

/**
 * Final additional bonus is not published for the current (7xx) plans. We assume half of the
 * last ladder LIC published for its older endowment groups (₹ per 1000 SA by term).
 */
export const FAB_SHARE = 0.5;
const FAB_LADDER: [number, number][] = [[15, 20], [20, 70], [25, 450], [30, 1100], [35, 2300]];
const fab = (term: number) => (term < 15 ? 0 : interp(FAB_LADDER, Math.min(term, 35)) * FAB_SHARE);

const annuityDue = (n: number, i: number) => {
  const v = 1 / (1 + i);
  return n <= 1 ? 1 : (1 - v ** n) / (1 - v);
};

/** Terms between min and max whose maturity age falls in [minMat, maxMat]. */
const within = (age: number, min: number, max: number, maxMat: number, minMat = 0) => range(Math.max(min, minMat - age), Math.min(max, maxMat - age));

const uniqSorted = (xs: (number | null | false)[]) => [...new Set(xs.filter((x): x is number => typeof x === "number" && x > 0))].sort((a, b) => a - b);

/** Age effect for non-par guaranteed-addition plans, from New Bima Jyoti's brochure table (1.00 at 35). */
const NONPAR_AGE: [number, number][] = [[20, 0.9845], [30, 0.989], [40, 1.0111], [50, 1.0811]];
const nonParAge = (age: number) => Math.max(0.97, interp(NONPAR_AGE, age) / interp(NONPAR_AGE, 35));

/**
 * Term insurance. Brochures print premiums at one term (20 years) for ages 20/30/40.
 * Other terms use the rate at a shifted "effective age" (the midpoint of cover moves by half the
 * extra years, plus a little for rising mortality), extrapolated exponentially past the last age.
 * Women: 3-year age setback. Tobacco: +60%. Limited / single pay from annuity factors fitted to
 * the brochure ratios (within 2%).
 */
function termRate(base: [number, number][], baseTerm: number) {
  const pts = [...base].sort((a, b) => a[0] - b[0]);
  const [a1, r1] = pts[pts.length - 2], [a2, r2] = pts[pts.length - 1];
  const growth = Math.log(r2 / r1) / (a2 - a1);
  const at = (age: number) => (age <= a2 ? Math.max(interp(pts, age), pts[0][1] * 0.9) : r2 * Math.exp(growth * (age - a2)));
  return (q: RateQuery) => {
    const age = q.age - (q.gender === "female" ? 3 : 0);
    let r = at(age + (q.term - baseTerm) * 0.55);
    if (q.smoker) r *= 1.6;
    if (q.ppt === 1) r *= annuityDue(q.term, 0.065) ** 0.89 * 1.12;
    else if (q.ppt < q.term) r *= (annuityDue(q.term, 0.065) / annuityDue(q.ppt, 0.065)) ** 0.89;
    return r;
  };
}

/** Solve for the yield i (0..20%) at which f(i) hits target; f must fall as i rises. */
function solveYield(f: (i: number) => number, target: number): number {
  let lo = 0.0001, hi = 0.2;
  for (let k = 0; k < 80; k++) {
    const mid = (lo + hi) / 2;
    if (f(mid) > target) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

const TERM_WATCH = [
  "Premium shown is for a non-smoker; tobacco users pay more after medical tests",
  "No maturity value: pure protection",
];
const PAR_WATCH = "Bonus is not guaranteed: expected values use the latest declared rates";
const FAB_WATCH = "Final additional bonus is assumed (LIC has not published it for this plan)";

// ───────────────────────────── Savings & endowment ─────────────────────────────

const endowment714 = tableRate(per1000(2e5, [[20, 15, 14543], [20, 25, 8369], [20, 35, 5949], [30, 15, 14592], [30, 25, 8497], [30, 35, 6213], [40, 15, 14847], [40, 25, 8987], [40, 35, 6958]]));
const anand715 = tableRate(per1000(2e5, [[20, 15, 16229], [20, 25, 9339], [20, 35, 6517], [30, 15, 16885], [30, 25, 9810], [30, 35, 6968], [40, 15, 18012], [40, 25, 10711], [40, 35, 7918], [50, 15, 19914], [50, 25, 12397]]));
const labh736 = tableRate(per1000(2e5, [[20, 16, 17718], [20, 21, 11623], [20, 25, 9908], [30, 16, 17767], [30, 21, 11701], [30, 25, 10025], [40, 16, 18012], [40, 21, 12054], [40, 25, 10476], [50, 16, 18855], [50, 21, 13083], [50, 25, 11682]]));
const lakshya733 = tableRate(per1000(2e5, [[20, 13, 20217], [20, 15, 16670], [20, 20, 11711], [20, 25, 9006], [30, 13, 20286], [30, 15, 16758], [30, 20, 11858], [30, 25, 9222], [40, 13, 20678], [40, 15, 17209], [40, 20, 12495], [40, 25, 10074], [50, 13, 22030], [50, 15, 18698]]));
const spe717 = tableRate(per1000(1e5, [[10, 10, 77910], [10, 15, 66650], [10, 25, 50005], [20, 10, 77985], [20, 15, 66775], [20, 25, 50255], [30, 10, 78010], [30, 15, 66865], [30, 25, 50695], [40, 10, 78180], [40, 15, 67335], [40, 25, 52340], [50, 10, 78800], [50, 15, 68800], [50, 25, 56160], [60, 10, 79965], [60, 15, 71405]]), "log");
const jyoti890 = tableRate(per1000(1e6, [[20, 15, 122300], [20, 18, 93200], [20, 20, 82550], [30, 15, 122850], [30, 18, 93900], [30, 20, 83400], [40, 15, 125600], [40, 18, 97200], [40, 20, 87150], [50, 15, 134300], [50, 18, 106650], [50, 20, 97500]]));

// Nav Jeevan Shree: brochure prints age 35 only (₹5 lakh, option I), by paying term and term.
const NJS_PPT: Record<number, { terms: [number, number]; maxEntry: number }> = {
  6: { terms: [10, 20], maxEntry: 60 },
  8: { terms: [15, 20], maxEntry: 60 },
  10: { terms: [15, 20], maxEntry: 60 },
  12: { terms: [16, 20], maxEntry: 59 },
  15: { terms: [18, 20], maxEntry: 57 },
};
const njsAt35 = (() => {
  const t6: [number, number][] = [[10, 202.7], [15, 186.85], [20, 153.5]];
  const t8: [number, number][] = [[15, 141.85], [20, 120.7]];
  const t10: [number, number][] = [[15, 125.65], [20, 111.2]];
  const shape = (t: number) => interp(t10, t) / interp(t10, 20); // ppt 12 and 15 print only term 20
  return (ppt: number, term: number) =>
    ppt === 6 ? interp(t6, term) : ppt === 8 ? interp(t8, term) : ppt === 10 ? interp(t10, term) : (ppt === 12 ? 96.15 : 83.75) * shape(term);
})();

// Bima Platinum: brochure prints term 30 only (₹3 lakh) by age and paying term. Other terms are
// priced at the yield implied by the brochure (income 10% from end of PPT, 70% booster, BSA + GA).
const PLAT_PPT: Record<number, { minEntry: number; maxEntry: number }> = { 7: { minEntry: 11, maxEntry: 55 }, 10: { minEntry: 8, maxEntry: 55 }, 12: { minEntry: 6, maxEntry: 53 }, 15: { minEntry: 3, maxEntry: 50 }, 18: { minEntry: 0, maxEntry: 47 } };
const platinum30 = tableRate(per1000(3e5, [[15, 7, 81810], [15, 10, 54735], [15, 12, 43020], [15, 15, 32145], [15, 18, 24990], [25, 7, 83145], [25, 10, 55275], [25, 12, 43290], [25, 15, 32220], [25, 18, 25005], [35, 7, 87495], [35, 10, 57015], [35, 12, 44160], [35, 15, 32445], [35, 18, 25005], [45, 7, 100365], [45, 10, 62025], [45, 12, 46770], [45, 15, 33465], [45, 18, 25425]]));
const platinumModel = (T: number, n: number, i: number) => {
  const v = 1 / (1 + i);
  let pv = 700 * v ** (n + 5) + 1000 * v ** T;
  for (let y = n; y <= T - 1; y++) pv += 100 * v ** y;
  return pv / (annuityDue(n, i) - ((0.07 * n * (n + 1)) / 2) * v ** T);
};
const PLAT_YIELD = solveYield((i) => platinumModel(30, 10, i), 55275 / 300);

// Bima Lakshmi: women only, term 25, brochure prints age 35 (₹2 lakh) by paying term and option.
const LAKSHMI: Record<string, [number, number][]> = {
  A: [[7, 47840], [8, 40990], [9, 35880], [10, 34480], [11, 30890], [12, 27990], [13, 25600], [14, 23590], [15, 22590]],
  B: [[7, 56700], [8, 50190], [9, 45350], [10, 44940], [11, 41470], [12, 38660], [13, 36340], [14, 34390], [15, 33780]],
  C: [[7, 54470], [8, 48230], [9, 43580], [10, 43190], [11, 39860], [12, 37160], [13, 34940], [14, 33060], [15, 32480]],
};

// ───────────────────────────── Lifelong income ─────────────────────────────

const umang745 = tableRate(per1000(2e5, [[20, 15, 16542], [20, 20, 11407], [20, 25, 8536], [20, 30, 6840], [30, 15, 16542], [30, 20, 11407], [30, 25, 8595], [30, 30, 7027], [40, 15, 16542], [40, 20, 11476], [40, 25, 9036], [40, 30, 7664], [50, 15, 16542], [50, 20, 12368]]));
const UMANG_SRB: Record<number, [number | null, number, number, number]> = {
  // policy term bands: up to 55, 56-70, 71-85, 86+ (₹ per 1000, SA below ₹5 lakh; +2 at ₹5 lakh and above)
  15: [49, 58, 65, 74],
  20: [48, 53, 60, 68],
  25: [47, 48, 54, 63],
  30: [null, 47, 48, 58],
};
const UMANG_PPT: Record<number, { minEntry: number; maxEntry: number }> = { 15: { minEntry: 3, maxEntry: 55 }, 20: { minEntry: 0, maxEntry: 50 }, 25: { minEntry: 0, maxEntry: 45 }, 30: { minEntry: 0, maxEntry: 40 } };
const utsav771 = tableRate(per1000(5e5, [[10, 5, 109575], [10, 8, 72600], [10, 12, 44250], [10, 16, 29900], [30, 5, 110150], [30, 8, 72600], [30, 12, 44275], [30, 16, 30025], [50, 5, 118625], [50, 8, 72600], [50, 12, 45225], [50, 16, 33475]]));

// ───────────────────────────── Money back ─────────────────────────────

const mb720 = tableRate(per1000(2e5, [[20, 20, 15896], [30, 20, 16082], [40, 20, 16846], [50, 20, 18679]]));
const mb721 = tableRate(per1000(2e5, [[20, 25, 12299], [30, 25, 12573], [40, 25, 13465], [45, 25, 14298]]));
const shree748 = tableRate(per1000(1e6, [[20, 14, 108780], [20, 16, 91483], [20, 18, 78890], [20, 20, 70168], [20, 24, 55125], [20, 28, 44982], [30, 14, 109270], [30, 16, 92071], [30, 18, 79576], [30, 20, 71050], [30, 24, 56301], [30, 28, 46501], [40, 14, 111622], [40, 16, 94717], [40, 18, 82516], [40, 20, 74382], [40, 24, 60172], [40, 28, 51009], [50, 14, 118580], [50, 16, 101969], [50, 18, 90111]]));
const SHREE: Record<number, { maxEntry: number; sb: number; mat: number }> = {
  14: { maxEntry: 55, sb: 30, mat: 40 }, 16: { maxEntry: 53, sb: 35, mat: 30 }, 18: { maxEntry: 51, sb: 40, mat: 20 },
  20: { maxEntry: 49, sb: 45, mat: 10 }, 24: { maxEntry: 45, sb: 45, mat: 10 }, 28: { maxEntry: 41, sb: 45, mat: 10 },
};

// ───────────────────────────── Child ─────────────────────────────

// Amritbaal: brochure prints a 5-year-old, term 20 (₹5 lakh). GA ₹80/1000 every year, so other
// terms are priced at the brochure's implied yield.
const AMRIT_V = 1 / 1.055;
const amritBase = (T: number, n: number) => (1000 * (1 + 0.08 * T) * AMRIT_V ** T) / annuityDue(n, 0.055);
const AMRIT_CAL_LTD = 199.25 / amritBase(20, 5);
const AMRIT_CAL_SP = 778.45 / amritBase(20, 1);
const childMB732 = tableRate(per1000(2e5, [[0, 25, 9006], [5, 20, 11682], [10, 15, 16395], [12, 13, 19002]]));
const TARUN: Record<string, ReturnType<typeof tableRate>> = {
  "1": tableRate(per1000(2e5, [[0, 25, 9114], [4, 21, 11505], [8, 17, 15464], [12, 13, 22854]])),
  "2": tableRate(per1000(2e5, [[0, 25, 9310], [4, 21, 11809], [8, 17, 15925], [12, 13, 23628]])),
  "3": tableRate(per1000(2e5, [[0, 25, 9516], [4, 21, 12113], [8, 17, 16386], [12, 13, 24392]])),
  "4": tableRate(per1000(2e5, [[0, 25, 9722], [4, 21, 12407], [8, 17, 16846], [12, 13, 25166]])),
};
const TARUN_SB: Record<string, number> = { "1": 0, "2": 5, "3": 10, "4": 15 };
const TARUN_MAT: Record<string, number> = { "1": 100, "2": 75, "3": 50, "4": 25 };
const childSrb = srbBands([[15, 35, 37], [20, 39, 41], [99, 45, 47]]);

// ───────────────────────────── Term ─────────────────────────────

const yuva875 = termRate([[20, 4550 / 5000], [30, 5950 / 5000], [40, 11700 / 5000]], 20);
const digi876 = termRate([[20, 3600 / 5000], [30, 4700 / 5000], [40, 9400 / 5000]], 20);
const tech954 = termRate([[20, 7047 / 10000], [30, 9135 / 10000], [40, 17889 / 10000]], 20);
const saral859 = termRate([[25, 3.85], [30, 4.67], [35, 6.11], [40, 8.34], [45, 11.66]], 25);
const raksha894 = termRate([[20, 2290 / 500], [30, 2730 / 500], [40, 4435 / 500]], 20);
const kavach887 = termRate([[20, 12600 / 20000], [30, 19000 / 20000], [40, 43600 / 20000]], 20);

// ───────────────────────────── Pension ─────────────────────────────
// Annuity brochures print rates at age 60 only (₹10 lakh). Age curves are an approximation:
// life-only rates rise with age; return-of-price rates are nearly flat.

const lifeOnly = (at60: number) => (age: number) => {
  const d = age - 60;
  return d < 0 ? at60 + 0.8 * d : at60 + 1.1 * d + 0.045 * d * d;
};
const withReturn = (at60: number, slope = 0.2) => (age: number) => at60 + slope * (age - 60);
const AKSHAY: Record<string, (age: number) => number> = { A: lifeOnly(86.1), F: withReturn(64.0), J: withReturn(63.3, 0.15) };
const SMART: Record<string, (age: number) => number> = { A: lifeOnly(85.0), F: withReturn(64.9) };
const SARAL_PENSION: Record<string, (age: number) => number> = { I: withReturn(62.3), II: withReturn(61.6, 0.15) };

const NPP_REG: [number, number, number][] = [[6, 6, 5], [10, 10, 10], [11, 15, 4], [16, 20, 5.5], [21, 25, 7], [26, 30, 8.75], [31, 35, 10.75], [36, 40, 13], [41, 42, 15.5]];
const NPP_SP: [number, number, number][] = [[6, 6, 4], [10, 10, 5], [11, 15, 1.25], [16, 20, 1.5], [21, 25, 2], [26, 30, 2.5], [31, 35, 3], [36, 40, 3.75], [41, 42, 4.5]];
const bandPct = (bands: [number, number, number][], y: number) => bands.find(([a, b]) => y >= a && y <= b)?.[2] ?? 0;

// ULIP fund growth: IRDAI illustrations at 4% and 8% gross, less fund and policy charges.
const ULIP_LOW = 0.024, ULIP_HIGH = 0.062;

const cancer908M = tableRate(per1000(5e6, [[20, 10, 4700], [20, 15, 4950], [35, 10, 8050], [35, 15, 9100], [50, 10, 25400], [50, 15, 32800], [60, 10, 73050], [60, 15, 89150], [65, 10, 114150]]));
const cancer908F = tableRate(per1000(5e6, [[20, 10, 5250], [20, 15, 6100], [35, 10, 15200], [35, 15, 17600], [50, 10, 37750], [50, 15, 41600], [60, 10, 60500], [60, 15, 66750], [65, 10, 75800]]));

const STD_RIDERS = ["Accidental Death & Disability Benefit", "Accident Benefit", "New Term Assurance", "Critical Illness Health"];

export const PLANS: Plan[] = [
  // ───── Protection ─────
  {
    id: "yuva-term", name: "Yuva Term", planNo: "875", uin: "512N355V02", category: "protection", participating: false,
    tagline: "Pure term cover from ₹50 lakh, sold through agents",
    bestFor: "Earning members aged 18–45 who need a large cover for their family at the lowest cost.",
    highlights: ["Level cover from ₹50 lakh up to ₹5 crore", "Pay regular, for 10 or 15 years, or once", "Increasing-cover option (+10% a year from year 6 to 15)"],
    watchouts: TERM_WATCH, riders: ["Accident Benefit"],
    goals: { protection: 1, legacy: 0.45, taxSaving: 0.3 },
    inputKind: "sumAssured", insured: "self", entryAge: [18, 45], maxMaturityAge: 75, minMaturityAge: 33,
    terms: (age) => within(age, 15, 40, 75, 33),
    ppts: (t) => uniqSorted([1, 10, t >= 20 && 15, t]),
    minAmount: 50e5, maxAmount: 5e7,
    rate: yuva875,
    benefits: { maturityPct: 0, deathMinPct: 100, deathMultipleAP: 7, deathAddsAccruals: false },
    sources: [page("lic-s-yuva-term-875-512n355v01"), BROCHURE + " (₹50 lakh, term 20, non-smoker male)"],
    premiumConfidence: "approximate", sellingChannel: "agent",
  },
  {
    id: "digi-term", name: "Digi Term", planNo: "876", uin: "512N356V02", category: "protection", participating: false,
    tagline: "The online version of Yuva Term, at a lower premium",
    bestFor: "Clients who will buy on LIC's website themselves.",
    highlights: ["Same cover as Yuva Term at about 20% less premium", "Level or increasing cover", "Bought online only"],
    watchouts: [...TERM_WATCH, "Sold only on LIC's website, not through agents"], riders: ["Accident Benefit"],
    goals: { protection: 1, legacy: 0.45, taxSaving: 0.3 },
    inputKind: "sumAssured", insured: "self", entryAge: [18, 45], maxMaturityAge: 75, minMaturityAge: 33,
    terms: (age) => within(age, 15, 40, 75, 33),
    ppts: (t) => uniqSorted([1, 10, t >= 20 && 15, t]),
    minAmount: 50e5, maxAmount: 5e7,
    rate: digi876,
    benefits: { maturityPct: 0, deathMinPct: 100, deathMultipleAP: 7, deathAddsAccruals: false },
    sources: [page("lic-s-digi-term-876-512n356v01"), BROCHURE + " (₹50 lakh, term 20, non-smoker male)"],
    premiumConfidence: "approximate", sellingChannel: "online",
  },
  {
    id: "new-tech-term", name: "New Tech-Term", planNo: "954", uin: "512N351V02", category: "protection", participating: false,
    tagline: "Online term cover up to age 80",
    bestFor: "Older clients (up to 65) buying online who want cover till 80.",
    highlights: ["Entry up to age 65, cover up to age 80", "Level or increasing cover", "Lower rates for women and non-smokers"],
    watchouts: [...TERM_WATCH, "Sold only on LIC's website, not through agents"], riders: ["Accident Benefit"],
    goals: { protection: 1, legacy: 0.45, taxSaving: 0.3 },
    inputKind: "sumAssured", insured: "self", entryAge: [18, 65], maxMaturityAge: 80,
    terms: (age) => within(age, 10, 40, 80),
    ppts: (t) => uniqSorted([1, t >= 15 && t - 10, t - 5, t]),
    minAmount: 50e5,
    rate: tech954,
    benefits: { maturityPct: 0, deathMinPct: 100, deathMultipleAP: 7, deathAddsAccruals: false },
    sources: [page("lic-s-new-tech-term-954-512n351v01"), BROCHURE + " (₹1 crore, term 20, non-smoker male)"],
    premiumConfidence: "approximate", sellingChannel: "online",
  },
  {
    id: "saral-jeevan-bima", name: "Saral Jeevan Bima", planNo: "859", uin: "512N341V01", category: "protection", participating: false,
    tagline: "Simple standard term cover from ₹5 lakh to ₹25 lakh",
    bestFor: "Smaller covers, self-employed and first-time buyers up to age 65.",
    highlights: ["Cover ₹5–25 lakh, same rules at every insurer", "Entry up to 65, cover to 70", "Regular, 5 or 10 year, or single premium"],
    watchouts: ["45-day waiting period: only accidental death is covered at first", "Maximum cover ₹25 lakh", "No maturity value"], riders: [],
    goals: { protection: 0.9, legacy: 0.35, taxSaving: 0.3 },
    inputKind: "sumAssured", insured: "self", entryAge: [18, 65], maxMaturityAge: 70,
    terms: (age) => within(age, 5, 40, 70),
    ppts: (t) => uniqSorted([1, t >= 10 && 5, t >= 15 && 10, t]),
    minAmount: 5e5, maxAmount: 25e5,
    rate: saral859,
    benefits: { maturityPct: 0, deathMinPct: 100, deathMultipleAP: 10, deathAddsAccruals: false },
    sources: [page("lic-s-saral-jeevan-bima"), BROCHURE + " (₹10 lakh, term 25)"],
    premiumConfidence: "approximate", sellingChannel: "both",
  },
  {
    id: "jeevan-raksha", name: "Jeevan Raksha", planNo: "894", uin: "512N368V01", category: "protection", participating: false,
    tagline: "Small-ticket level term cover from ₹5 lakh, launched 2026",
    bestFor: "Young earners who want ₹5–24 lakh of cover until 60 on a small budget.",
    highlights: ["Cover ₹5–24 lakh until age 60", "Premiums from about ₹2,300 a year", "Lower rates for bigger covers"],
    watchouts: ["Cover ends at age 60", "Maximum ₹24 lakh across all Jeevan Raksha policies", "No maturity value"], riders: ["Accident Benefit"],
    goals: { protection: 0.9, legacy: 0.3, taxSaving: 0.3 },
    inputKind: "sumAssured", insured: "self", entryAge: [18, 45], maxMaturityAge: 60, minMaturityAge: 33,
    terms: (age) => within(age, 15, 42, 60, 33),
    ppts: (t) => uniqSorted([1, 10, t >= 20 && 15, t]),
    minAmount: 5e5, maxAmount: 24e5,
    rate: raksha894,
    benefits: { maturityPct: 0, deathMinPct: 100, deathMultipleAP: 7, deathAddsAccruals: false },
    sources: [page("lic-s-jeevan-raksha"), BROCHURE + " (₹5 lakh, term 20, non-smoker male)"],
    premiumConfidence: "approximate", sellingChannel: "both",
  },
  {
    id: "bima-kavach", name: "Bima Kavach", planNo: "887", uin: "512N360V01", category: "protection", participating: false,
    tagline: "High-value term cover from ₹2 crore, up to age 100",
    bestFor: "High earners and business owners who need ₹2 crore or more of cover.",
    highlights: ["Cover from ₹2 crore, no upper limit", "Can cover until age 100", "Level or increasing cover"],
    watchouts: [...TERM_WATCH, "Minimum cover ₹2 crore needs income proof"], riders: ["Accident Benefit"],
    goals: { protection: 1, legacy: 0.55, taxSaving: 0.3 },
    inputKind: "sumAssured", insured: "self", entryAge: [18, 65], maxMaturityAge: 100, minMaturityAge: 28,
    terms: (age) => within(age, 10, 82, 100, 28),
    ppts: (t) => uniqSorted([1, 5, t >= 15 && 10, t >= 20 && 15, t]),
    minAmount: 2e7,
    rate: kavach887,
    benefits: { maturityPct: 0, deathMinPct: 100, deathMultipleAP: 7, deathAddsAccruals: false },
    sources: [page("lic-s-bima-kavach"), BROCHURE + " (₹2 crore, term 20, non-smoker male)"],
    premiumConfidence: "approximate", sellingChannel: "both",
  },

  // ───── Savings & endowment ─────
  {
    id: "new-endowment", name: "New Endowment Plan", planNo: "714", uin: "512N277V03", category: "savings", participating: true,
    tagline: "Classic savings with bonus and life cover",
    bestFor: "Disciplined long-term savers who want a lump sum on a chosen date.",
    highlights: ["Sum assured plus bonuses at maturity", "Terms from 12 to 35 years", "Loan facility after 2 years"],
    watchouts: [PAR_WATCH, FAB_WATCH, "Premium is paid for the whole term"], riders: [...STD_RIDERS, "Premium Waiver Benefit"],
    goals: { wealth: 0.65, childEducation: 0.5, childMarriage: 0.55, protection: 0.3, taxSaving: 0.6, legacy: 0.3 },
    inputKind: "sumAssured", insured: "self", entryAge: [8, 50], maxMaturityAge: 75, minMaturityAge: 20,
    terms: (age) => within(age, 12, 35, 75, 20),
    ppts: (t) => [t],
    minAmount: 2e5,
    rate: (q) => endowment714(q.age, q.term) - hsa([[5e5, 2.5], [1e6, 4]])(q.amount),
    benefits: { maturityPct: 100, srb: srbBands([[15, 35, 37], [20, 39, 41], [99, 45, 47]]), fab, deathMinPct: 100, deathMultipleAP: 7, deathAddsAccruals: true },
    sources: [page("lic-s-new-endowment-plan-714-512n277v03"), BROCHURE, BONUS],
    premiumConfidence: "brochure", sellingChannel: "agent",
  },
  {
    id: "new-jeevan-anand", name: "New Jeevan Anand", planNo: "715", uin: "512N279V03", category: "savings", participating: true,
    tagline: "Endowment plus free life cover for life after maturity",
    bestFor: "Family men and women who want savings now and a legacy for heirs later.",
    highlights: ["Maturity: sum assured plus bonuses", "Cover of 100% sum assured continues for life after maturity, free", "Death cover 125% of sum assured during the term"],
    watchouts: [PAR_WATCH, FAB_WATCH, "Premium is paid for the whole term"], riders: STD_RIDERS,
    goals: { wealth: 0.6, legacy: 0.85, protection: 0.4, taxSaving: 0.6, childMarriage: 0.45, retirement: 0.3 },
    inputKind: "sumAssured", insured: "self", entryAge: [18, 50], maxMaturityAge: 75,
    terms: (age) => within(age, 15, 35, 75),
    ppts: (t) => [t],
    minAmount: 2e5,
    rate: (q) => anand715(q.age, q.term) - hsa([[5e5, 2.5], [1e6, 4]])(q.amount),
    benefits: { maturityPct: 100, srb: srbBands([[15, 38, 40], [20, 42, 44], [99, 46, 48]]), fab, deathMinPct: 125, deathMultipleAP: 7, deathAddsAccruals: true, coverAfterMaturity: { pct: 100, tillAge: 100 } },
    sources: [page("lic-s-new-jeevan-anand-715%09512n279v03"), BROCHURE, BONUS],
    premiumConfidence: "brochure", sellingChannel: "agent",
  },
  {
    id: "jeevan-labh", name: "Jeevan Labh", planNo: "736", uin: "512N304V03", category: "savings", participating: true,
    tagline: "Pay for fewer years, get a larger bonus-rich lump sum",
    bestFor: "Earners in their prime who want to finish paying before retirement.",
    highlights: ["Pay 10, 15 or 16 years for a 16, 21 or 25 year policy", "Among LIC's highest bonus rates", "Sum assured plus bonuses at maturity"],
    watchouts: [PAR_WATCH, FAB_WATCH], riders: [...STD_RIDERS.slice(0, 3), "Premium Waiver Benefit"],
    goals: { wealth: 0.85, taxSaving: 0.6, childEducation: 0.5, childMarriage: 0.55, protection: 0.3, retirement: 0.35 },
    inputKind: "sumAssured", insured: "self", entryAge: [8, 59], maxMaturityAge: 75,
    terms: (age) => [16, 21, 25].filter((t) => age <= ({ 16: 59, 21: 54, 25: 50 } as Record<number, number>)[t] && age + t <= 75),
    ppts: (t) => [({ 16: 10, 21: 15, 25: 16 } as Record<number, number>)[t]].filter(Boolean),
    minAmount: 2e5,
    rate: (q) => labh736(q.age, q.term) - hsa([[5e5, 2], [1e6, 3], [1.5e6, 3.5]])(q.amount),
    benefits: {
      maturityPct: 100,
      srb: (term, _ppt, sa) => {
        const row = term <= 16 ? [40, 42, 43] : term <= 21 ? [44, 46, 47] : [47, 49, 50];
        return sa >= 1e6 ? row[2] : sa >= 5e5 ? row[1] : row[0];
      },
      fab, deathMinPct: 100, deathMultipleAP: 7, deathAddsAccruals: true,
    },
    sources: [page("lic-s-jeevan-labh-plan-736-512n304v03"), BROCHURE, BONUS],
    premiumConfidence: "brochure", sellingChannel: "agent",
  },
  {
    id: "jeevan-lakshya", name: "Jeevan Lakshya", planNo: "733", uin: "512N297V03", category: "savings", participating: true,
    tagline: "If the parent dies, the family gets 10% a year and the full goal amount still arrives",
    bestFor: "Parents saving for a fixed goal such as a child's education, who want the goal protected.",
    highlights: ["On death: 10% of sum assured every year until maturity, then 110% plus bonuses", "No more premiums after death", "Pay for 3 years less than the term"],
    watchouts: [PAR_WATCH, FAB_WATCH, "Maturity by age 65"], riders: [...STD_RIDERS.slice(0, 3), "Premium Waiver Benefit"],
    goals: { childEducation: 0.95, childMarriage: 0.75, protection: 0.55, wealth: 0.5, taxSaving: 0.5 },
    inputKind: "sumAssured", insured: "self", entryAge: [18, 50], maxMaturityAge: 65, minMaturityAge: 31,
    terms: (age) => within(age, 13, 25, 65, 31),
    ppts: (t) => [t - 3],
    minAmount: 2e5,
    rate: (q) => lakshya733(q.age, q.term) - hsa([[5e5, 4], [1e6, 5]])(q.amount),
    benefits: {
      maturityPct: 100, srb: srbBands([[15, 38, 40], [20, 42, 44], [99, 46, 48]]), fab,
      deathMinPct: 100, deathPct: (y, T) => 110 + 10 * Math.max(0, T - y), deathMultipleAP: 7, deathAddsAccruals: true,
    },
    sources: [page("lic-s-jeevan-lakshya-733-512n297v03"), BROCHURE, BONUS],
    premiumConfidence: "brochure", sellingChannel: "agent",
  },
  {
    id: "single-premium-endowment", name: "Single Premium Endowment", planNo: "717", uin: "512N283V03", category: "savings", participating: true,
    tagline: "Invest a lump sum once, get it back with bonus",
    bestFor: "Clients with idle savings (bonus, inheritance, FD maturity) who want guaranteed capital plus bonus.",
    highlights: ["One premium, no renewals to remember", "Sum assured plus bonuses at maturity", "Can be bought for a child from 30 days old"],
    watchouts: [PAR_WATCH, FAB_WATCH, "Life cover is small compared with the premium"], riders: [],
    goals: { wealth: 0.7, childEducation: 0.5, childMarriage: 0.45, legacy: 0.3 },
    inputKind: "sumAssured", insured: "self", entryAge: [0, 65], maxMaturityAge: 75, minMaturityAge: 18,
    terms: (age) => within(age, 10, 25, 75, 18),
    ppts: () => [1],
    minAmount: 1e5,
    rate: (q) => spe717(q.age, q.term) - hsa([[2e5, 20], [3e5, 30], [5e5, 40]])(q.amount),
    benefits: { maturityPct: 100, srb: srbBands([[15, 38, 40], [20, 43, 45], [99, 48, 50]]), fab, deathMinPct: 100, deathMultipleAP: 1.25, deathMultipleSP: 1.25, deathAddsAccruals: true },
    sources: [page("lic-s-single-premium-endowment-plan-717-512n283v03"), BROCHURE + " (₹1 lakh)", BONUS],
    premiumConfidence: "brochure", sellingChannel: "agent",
  },
  {
    id: "nav-jeevan-shree", name: "Nav Jeevan Shree", planNo: "912", uin: "512N387V02", category: "savings", participating: false,
    tagline: "Fully guaranteed maturity: guaranteed additions of 8.5–9.5% of premiums every year",
    bestFor: "Conservative savers who want every rupee of the maturity amount guaranteed.",
    highlights: ["Guaranteed additions each year on total premiums paid", "Pay for 6, 8, 10, 12 or 15 years", "Maturity fully guaranteed, no bonus risk"],
    watchouts: ["Minimum sum assured ₹5 lakh", "Returns fixed at purchase; they will not rise with interest rates"], riders: STD_RIDERS,
    goals: { wealth: 0.85, childEducation: 0.55, childMarriage: 0.55, taxSaving: 0.45, retirement: 0.35 },
    inputKind: "sumAssured", insured: "self", entryAge: [0, 60], maxMaturityAge: 75, minMaturityAge: 18,
    terms: (age) => uniqSorted(Object.values(NJS_PPT).filter((p) => age <= p.maxEntry).flatMap((p) => within(age, p.terms[0], p.terms[1], 75, 18))),
    ppts: (t, age) => Object.entries(NJS_PPT).filter(([, p]) => t >= p.terms[0] && t <= p.terms[1] && age <= p.maxEntry).map(([n]) => Number(n)),
    minAmount: 5e5,
    rate: (q) => njsAt35(q.ppt, q.term) * nonParAge(q.age),
    benefits: { maturityPct: 100, gaOnPremiums: { pct: (t) => (t <= 13 ? 8.5 : t <= 17 ? 9 : 9.5) }, deathMinPct: 100, deathMultipleAP: 7, deathAddsAccruals: true },
    sources: [page("lic-s-nav-jeevan-shree-plan-no.912-1"), BROCHURE + " (age 35, ₹5 lakh, option I)"],
    premiumConfidence: "approximate", sellingChannel: "agent",
  },
  {
    id: "new-bima-jyoti", name: "New Bima Jyoti", planNo: "890", uin: "512N395V01", category: "savings", participating: false,
    tagline: "Guaranteed additions of 6% of premiums every year, pay 5 years less",
    bestFor: "Savers who want a guaranteed lump sum in 15–20 years.",
    highlights: ["Guaranteed additions every year, fully guaranteed maturity", "Pay for 5 years less than the term", "Death cover 125% of sum assured"],
    watchouts: ["Returns fixed at purchase", "Successor to Bima Jyoti (760), launched August 2026"], riders: STD_RIDERS,
    goals: { wealth: 0.75, childEducation: 0.5, childMarriage: 0.55, taxSaving: 0.5 },
    inputKind: "sumAssured", insured: "self", entryAge: [0, 60], maxMaturityAge: 75, minMaturityAge: 18,
    terms: (age) => within(age, 15, 20, 75, 18),
    ppts: (t) => [t - 5],
    minAmount: 1.25e5,
    rate: (q) => jyoti890(q.age, q.term),
    benefits: { maturityPct: 100, gaOnPremiums: { pct: () => 6 }, deathMinPct: 125, deathMultipleAP: 7, deathAddsAccruals: true },
    sources: [page("lic-s-new-bima-jyoti"), BROCHURE + " (₹10 lakh)"],
    premiumConfidence: "brochure", sellingChannel: "agent",
  },

  // ───── Lifelong income ─────
  {
    id: "jeevan-umang", name: "Jeevan Umang", planNo: "745", uin: "512N312V03", category: "lifelong", participating: true,
    tagline: "8% of sum assured every year from the end of paying until 99, lump sum at 100",
    bestFor: "Parents who want a pension-like income for life and a legacy for children.",
    highlights: ["8% of sum assured every year after the paying term, till age 99", "Sum assured plus bonuses at age 100 (or on earlier death)", "Pay for 15, 20, 25 or 30 years"],
    watchouts: [PAR_WATCH, FAB_WATCH, "Long commitment: surrendering early returns much less"], riders: [...STD_RIDERS.slice(0, 3), "Premium Waiver Benefit"],
    goals: { regularIncome: 0.9, retirement: 0.8, legacy: 0.85, wealth: 0.5, taxSaving: 0.5 },
    inputKind: "sumAssured", insured: "self", entryAge: [0, 55], maxMaturityAge: 100,
    terms: (age) => (age <= 55 ? [100 - age] : []),
    ppts: (_t, age) => Object.entries(UMANG_PPT).filter(([n, p]) => age >= p.minEntry && age <= p.maxEntry && age + Number(n) >= 18 && age + Number(n) <= 70).map(([n]) => Number(n)),
    minAmount: 2e5,
    rate: (q) => umang745(q.age, q.ppt) - hsa([[5e5, 2.5], [1e6, 3.5], [2.5e6, 4]])(q.amount),
    benefits: {
      maturityPct: 100,
      srb: (term, ppt, sa) => {
        const row = UMANG_SRB[ppt] ?? UMANG_SRB[20];
        const band = term <= 55 ? 0 : term <= 70 ? 1 : term <= 85 ? 2 : 3;
        const r = row[band] ?? row[1]!;
        return r + (sa >= 5e5 ? 2 : 0);
      },
      fab, income: { startYear: (ppt) => ppt, pct: 8, endYear: (t) => t - 1 },
      deathMinPct: 100, deathMultipleAP: 7, deathAddsAccruals: true,
    },
    sources: [page("lic-sjeevanumang-745%09512n312v03"), BROCHURE, BONUS],
    premiumConfidence: "brochure", sellingChannel: "agent",
  },
  {
    id: "jeevan-utsav", name: "Jeevan Utsav", planNo: "771", uin: "512N363V02", category: "lifelong", participating: false,
    tagline: "Guaranteed 10% of sum assured every year for life",
    bestFor: "Clients who want a fully guaranteed lifelong income after a short paying period.",
    highlights: ["10% of sum assured every year for life, guaranteed", "Guaranteed additions of ₹40 per ₹1000 a year while paying", "Pay for 5 to 16 years"],
    watchouts: ["No maturity value: income for life, then the death benefit", "Minimum sum assured ₹5 lakh", "Income can be deferred at 5.5% (Flexi option)"], riders: STD_RIDERS,
    goals: { regularIncome: 1, retirement: 0.8, legacy: 0.6, wealth: 0.5, taxSaving: 0.4 },
    inputKind: "sumAssured", insured: "self", entryAge: [0, 65], maxMaturityAge: 100,
    terms: (age) => (age <= 65 ? [100 - age] : []),
    ppts: (_t, age) => range(5, 16).filter((n) => age >= (n <= 8 ? 8 : 16 - n) && age <= Math.min(65, 75 - n)),
    minAmount: 5e5,
    rate: (q) => utsav771(q.age, q.ppt),
    benefits: {
      maturityPct: 0, noMaturity: true, ga: (y, _t, ppt) => (y <= ppt ? 40 : 0),
      income: { startYear: (ppt) => Math.max(11, ppt + 3), pct: 10, tillAge: 100 },
      deathMinPct: 100, deathMultipleAP: 7, deathAddsAccruals: true,
    },
    sources: [page("lic-s-jeevan-utsav2"), BROCHURE + " (₹5 lakh)"],
    premiumConfidence: "brochure", sellingChannel: "agent",
  },

  // ───── Money back ─────
  {
    id: "new-money-back-20", name: "New Money Back – 20 Years", planNo: "720", uin: "512N280V03", category: "moneyback", participating: true,
    tagline: "20% back every 5 years, 40% plus bonus at year 20",
    bestFor: "Families who want cash at regular steps (school, college, home) with life cover.",
    highlights: ["20% of sum assured at years 5, 10 and 15", "40% plus bonuses at year 20", "Full cover on death even after money-backs"],
    watchouts: [PAR_WATCH, FAB_WATCH, "Lower total return than an endowment of the same premium"], riders: STD_RIDERS,
    goals: { regularIncome: 0.6, childEducation: 0.6, childMarriage: 0.45, wealth: 0.5, taxSaving: 0.5, protection: 0.3 },
    inputKind: "sumAssured", insured: "self", entryAge: [13, 50], maxMaturityAge: 70,
    terms: (age) => (age + 20 <= 70 ? [20] : []),
    ppts: () => [15],
    minAmount: 2e5,
    rate: (q) => mb720(q.age, q.term) - hsa([[5e5, 3]])(q.amount),
    benefits: {
      survival: () => [5, 10, 15].map((year) => ({ year, pct: 20 })), maturityPct: 40,
      srb: (_t, _p, sa) => (sa >= 5e5 ? 38 : 36), fab, deathMinPct: 125, deathMultipleAP: 7, deathAddsAccruals: true,
    },
    sources: [page("lic-s-new-money-back-plan-20-years"), BROCHURE, BONUS],
    premiumConfidence: "brochure", sellingChannel: "agent",
  },
  {
    id: "new-money-back-25", name: "New Money Back – 25 Years", planNo: "721", uin: "512N278V03", category: "moneyback", participating: true,
    tagline: "15% back every 5 years, 40% plus bonus at year 25",
    bestFor: "Younger families planning for several milestones over 25 years.",
    highlights: ["15% of sum assured at years 5, 10, 15 and 20", "40% plus bonuses at year 25", "Pay for 20 years"],
    watchouts: [PAR_WATCH, FAB_WATCH, "Brochure's sample premium basis is unclear: confirm the premium"], riders: STD_RIDERS,
    goals: { regularIncome: 0.6, childEducation: 0.55, childMarriage: 0.55, wealth: 0.5, taxSaving: 0.5, protection: 0.3 },
    inputKind: "sumAssured", insured: "self", entryAge: [13, 45], maxMaturityAge: 70,
    terms: (age) => (age + 25 <= 70 ? [25] : []),
    ppts: () => [20],
    minAmount: 2e5,
    rate: (q) => mb721(q.age, q.term) - hsa([[5e5, 3]])(q.amount),
    benefits: {
      survival: () => [5, 10, 15, 20].map((year) => ({ year, pct: 15 })), maturityPct: 40,
      srb: (_t, _p, sa) => (sa >= 5e5 ? 43 : 41), fab, deathMinPct: 125, deathMultipleAP: 7, deathAddsAccruals: true,
    },
    sources: [page("lic-s-new-money-back-plan-25-years"), BROCHURE, BONUS],
    premiumConfidence: "approximate", sellingChannel: "agent",
  },
  {
    id: "bima-shree", name: "Bima Shree", planNo: "748", uin: "512N316V03", category: "moneyback", participating: true,
    tagline: "Money back for high net worth clients, from ₹10 lakh",
    bestFor: "High earners who want large guaranteed money-backs and guaranteed additions.",
    highlights: ["Guaranteed additions ₹50–55 per ₹1000 every year while paying", "Two large money-backs near the end of the term", "Loyalty addition on top (not guaranteed)"],
    watchouts: ["Minimum sum assured ₹10 lakh", "Loyalty addition rates are not published, so they are not included here"], riders: [...STD_RIDERS.slice(0, 3), "Premium Waiver Benefit"],
    goals: { wealth: 0.75, regularIncome: 0.6, childEducation: 0.5, childMarriage: 0.5, taxSaving: 0.5 },
    inputKind: "sumAssured", insured: "self", entryAge: [8, 55], maxMaturityAge: 69,
    terms: (age) => Object.entries(SHREE).filter(([t, x]) => age <= x.maxEntry && age + Number(t) <= 69).map(([t]) => Number(t)),
    ppts: (t) => [t - 4],
    minAmount: 1e6,
    rate: (q) => shree748(q.age, q.term) - hsa([[2e6, 0.4], [5e6, 0.7]])(q.amount),
    benefits: {
      survival: (t) => { const x = SHREE[t] ?? SHREE[20]; return [{ year: t - 4, pct: x.sb }, { year: t - 2, pct: x.sb }]; },
      maturityPct: (t) => (SHREE[t] ?? SHREE[20]).mat,
      ga: (y, _t, ppt) => (y <= 5 ? 50 : y <= ppt ? 55 : 0),
      deathMinPct: 125, deathMultipleAP: 7, deathAddsAccruals: true,
    },
    sources: [page("lic-s-bima-shree"), BROCHURE + " (₹10 lakh)"],
    premiumConfidence: "brochure", sellingChannel: "agent",
  },
  {
    id: "bima-platinum", name: "Bima Platinum", planNo: "770", uin: "512N397V01", category: "moneyback", participating: false,
    tagline: "Guaranteed 10% a year after paying, a 70% booster, and the sum assured at the end",
    bestFor: "Clients who want a guaranteed second income for many years plus a lump sum.",
    highlights: ["10% of sum assured every year from the end of the paying term", "One-time booster of 70% five years after paying ends", "Death cover 11 times the annual premium"],
    watchouts: ["Minimum sum assured ₹3 lakh", "Launched September 2026; brochure prints term 30 only, other terms estimated"], riders: STD_RIDERS,
    goals: { regularIncome: 0.9, wealth: 0.6, retirement: 0.6, childEducation: 0.45 },
    inputKind: "sumAssured", insured: "self", entryAge: [0, 55], maxMaturityAge: 75, minMaturityAge: 28,
    terms: (age) => uniqSorted(Object.entries(PLAT_PPT).filter(([, p]) => age >= p.minEntry && age <= p.maxEntry).flatMap(([n]) => within(age, Number(n) + 10, 40, 75, 28))),
    ppts: (t, age) => Object.entries(PLAT_PPT).filter(([n, p]) => Number(n) + 10 <= t && age >= p.minEntry && age <= p.maxEntry).map(([n]) => Number(n)),
    minAmount: 3e5,
    rate: (q) => platinum30(q.age, q.ppt) * (platinumModel(q.term, q.ppt, PLAT_YIELD) / platinumModel(30, q.ppt, PLAT_YIELD)),
    benefits: {
      survival: (t, n) => [...range(n, t - 1).map((year) => ({ year, pct: 10 })), { year: n + 5, pct: 70 }],
      maturityPct: 100, gaOnPremiums: { pct: () => 7, duringPptOnly: true },
      deathMinPct: 100, deathMultipleAP: 11, deathAddsAccruals: true,
    },
    sources: [page("lic-s-bima-platinum2"), BROCHURE + " (₹3 lakh, term 30)"],
    premiumConfidence: "approximate", sellingChannel: "agent",
  },
  {
    id: "bima-lakshmi", name: "Bima Lakshmi", planNo: "881", uin: "512N389V01", category: "moneyback", participating: false,
    tagline: "For women: guaranteed money-backs and guaranteed additions over 25 years",
    bestFor: "Women aged 18–50 who want guaranteed savings with regular payouts.",
    highlights: ["Guaranteed additions of 7% of premiums paid every year", "Choose 50% at end of paying, 7.5% every 2 years, or 15% every 4 years", "Pay for 7 to 15 years"],
    watchouts: ["Only for women", "Brochure prints age 35 only; premiums at other ages are estimated"], riders: STD_RIDERS,
    goals: { wealth: 0.7, regularIncome: 0.65, childEducation: 0.5, childMarriage: 0.45 },
    inputKind: "sumAssured", insured: "self", gender: "female", entryAge: [18, 50], maxMaturityAge: 75,
    terms: (age) => (age + 25 <= 75 ? [25] : []),
    ppts: () => range(7, 15),
    minAmount: 2e5,
    options: [{ id: "A", label: "A: 50% at end of paying term" }, { id: "B", label: "B: 7.5% every 2 years" }, { id: "C", label: "C: 15% every 4 years" }],
    defaultOption: "C",
    rate: (q) => (interp(LAKSHMI[q.option ?? "C"] ?? LAKSHMI.C, q.ppt) / 200) * nonParAge(q.age),
    benefits: {
      survival: (_t, n, _a, opt) =>
        opt === "A" ? [{ year: n, pct: 50 }] : opt === "B" ? range(1, 12).map((k) => ({ year: 2 * k, pct: 7.5 })) : range(1, 6).map((k) => ({ year: 4 * k, pct: 15 })),
      maturityPct: 100, gaOnPremiums: { pct: () => 7 },
      deathMinPct: 100, deathMultipleAP: 10, deathAddsAccruals: true,
    },
    sources: [page("lic-s-bima-lakshmi-881-512n389v01"), BROCHURE + " (female, age 35, ₹2 lakh)"],
    premiumConfidence: "approximate", sellingChannel: "agent",
  },

  // ───── Child ─────
  {
    id: "amritbaal", name: "Amritbaal", planNo: "774", uin: "512N365V02", category: "child", participating: false,
    tagline: "Child plan with guaranteed additions of ₹80 per ₹1000 every year",
    bestFor: "Parents of children up to 13 who want a fully guaranteed education fund at 18–25.",
    highlights: ["Guaranteed additions ₹80 per ₹1000 sum assured every year", "Pay for 5, 6 or 7 years, or once", "Maturity at age 18 to 25, fully guaranteed"],
    watchouts: ["Policy is on the child's life: no cover for the parent", "Add Premium Waiver Benefit so premiums stop if the parent dies", "Brochure prints one age and term; others are estimated"], riders: ["Premium Waiver Benefit"],
    goals: { childEducation: 1, childMarriage: 0.6, wealth: 0.5 },
    inputKind: "sumAssured", insured: "child", entryAge: [0, 13], maxMaturityAge: 25, minMaturityAge: 18,
    terms: (age) => within(age, 5, 25, 25, 18),
    ppts: (t) => (t >= 10 ? [1, 5, 6, 7] : [1]),
    minAmount: 2e5,
    rate: (q) => amritBase(q.term, q.ppt) * (q.ppt === 1 ? AMRIT_CAL_SP : AMRIT_CAL_LTD),
    benefits: { maturityPct: 100, ga: () => 80, deathMinPct: 100, deathMultipleAP: 7, deathMultipleSP: 1.25, deathAddsAccruals: true },
    sources: [page("lic-s-amritbaal-774%09512n365v02"), BROCHURE + " (child 5, term 20, ₹5 lakh)"],
    premiumConfidence: "approximate", sellingChannel: "agent",
  },
  {
    id: "children-money-back", name: "New Children's Money Back", planNo: "732", uin: "512N296V03", category: "child", participating: true,
    tagline: "20% at 18, 20 and 22, and 40% plus bonus at 25",
    bestFor: "Parents who want money at each stage of college and a lump sum at 25.",
    highlights: ["20% of sum assured at ages 18, 20 and 22", "40% plus all bonuses at age 25", "Policy on the child's life from birth to age 12"],
    watchouts: [PAR_WATCH, FAB_WATCH, "Premium is paid until the child is 25", "Add Premium Waiver Benefit for the parent"], riders: ["Premium Waiver Benefit"],
    goals: { childEducation: 0.9, childMarriage: 0.7, wealth: 0.4 },
    inputKind: "sumAssured", insured: "child", entryAge: [0, 12], maxMaturityAge: 25,
    terms: (age) => (age <= 12 ? [25 - age] : []),
    ppts: (t) => [t],
    minAmount: 2e5,
    rate: (q) => childMB732(q.age, q.term) - hsa([[5e5, 2.5], [1e6, 4]])(q.amount),
    benefits: {
      survival: (_t, _n, a) => [18, 20, 22].map((x) => ({ year: x - a, pct: 20 })).filter((s) => s.year >= 1),
      maturityPct: 40, srb: childSrb, fab, deathMinPct: 100, deathMultipleAP: 7, deathAddsAccruals: true,
    },
    sources: [page("lic-s-new-children-s-money-back-plan"), BROCHURE, BONUS],
    premiumConfidence: "brochure", sellingChannel: "agent",
  },
  {
    id: "jeevan-tarun", name: "Jeevan Tarun", planNo: "734", uin: "512N299V03", category: "child", participating: true,
    tagline: "Choose how much comes yearly from 20 to 24 and how much at 25",
    bestFor: "Parents who want a yearly college fund with flexibility, paying until the child is 20.",
    highlights: ["Options: 0%, 5%, 10% or 15% every year from age 20 to 24", "Rest of the sum assured plus bonuses at 25", "Premiums stop when the child turns 20"],
    watchouts: [PAR_WATCH, FAB_WATCH, "Add Premium Waiver Benefit for the parent"], riders: ["Premium Waiver Benefit"],
    goals: { childEducation: 1, childMarriage: 0.7, wealth: 0.4 },
    inputKind: "sumAssured", insured: "child", entryAge: [0, 12], maxMaturityAge: 25,
    terms: (age) => (age <= 12 ? [25 - age] : []),
    ppts: (t) => [t - 5],
    minAmount: 2e5,
    options: [{ id: "1", label: "1: all at 25" }, { id: "2", label: "2: 5% a year at 20–24" }, { id: "3", label: "3: 10% a year at 20–24" }, { id: "4", label: "4: 15% a year at 20–24" }],
    defaultOption: "3",
    rate: (q) => (TARUN[q.option ?? "3"] ?? TARUN["3"])(q.age, q.term) - hsa([[5e5, 2.5], [1e6, 4]])(q.amount),
    benefits: {
      survival: (_t, _n, a, opt) => (TARUN_SB[opt ?? "3"] ? range(20, 24).map((x) => ({ year: x - a, pct: TARUN_SB[opt ?? "3"] })) : []),
      maturityPct: (_t, opt) => TARUN_MAT[opt ?? "3"] ?? 50,
      srb: childSrb, fab, deathMinPct: 125, deathMultipleAP: 7, deathAddsAccruals: true,
    },
    sources: [page("lic-s-jeevan-tarun"), BROCHURE, BONUS],
    premiumConfidence: "brochure", sellingChannel: "agent",
  },

  // ───── Retirement & pension ─────
  {
    id: "jeevan-akshay-vii", name: "Jeevan Akshay-VII", planNo: "857", uin: "512N337V07", category: "pension", participating: false,
    tagline: "Pay once, pension starts immediately for life",
    bestFor: "Retirees turning a lump sum (PF, gratuity, FD) into a guaranteed pension.",
    highlights: ["Pension rate locked for life at purchase", "10 options: life only, with return of price, joint life with spouse", "Pension yearly, half-yearly, quarterly or monthly"],
    watchouts: ["Purchase price is locked in: no surrender for most options", "Monthly pension is slightly less than yearly ÷ 12", "Pension is taxable as income"], riders: [],
    goals: { retirement: 1, regularIncome: 0.9, legacy: 0.3 },
    inputKind: "purchasePrice", insured: "self", entryAge: [30, 85], maxMaturityAge: 100,
    terms: () => [0], ppts: () => [1],
    minAmount: 1e5,
    options: [{ id: "A", label: "A: life only (highest pension)" }, { id: "F", label: "F: life, price returned on death" }, { id: "J", label: "J: joint life with spouse, price returned" }],
    defaultOption: "F",
    rate: () => 0,
    benefits: { maturityPct: 0, annuity: { rate: (age, _d, opt) => (AKSHAY[opt ?? "F"] ?? AKSHAY.F)(age), returnsPrice: (opt) => opt !== "A" }, deathMinPct: 0, deathMultipleAP: 0, deathAddsAccruals: false },
    sources: [page("lic-s-jeevan-akshay-vii-plan-no.-857-uin-512n337v07-"), "Annuity rates: LIC sales brochure (₹10 lakh at age 60)"],
    premiumConfidence: "approximate", sellingChannel: "agent",
  },
  {
    id: "smart-pension", name: "Smart Pension", planNo: "879", uin: "512N386V01", category: "pension", participating: false,
    tagline: "LIC's newest immediate pension, with liquidity options",
    bestFor: "Retirees who want a pension now and the option to withdraw part of the price later.",
    highlights: ["Single or joint life, many return-of-price options", "Partial withdrawal options for emergencies", "Entry from 18 years (NPS exits too)"],
    watchouts: ["Pension is taxable as income", "Rates at ages other than 60 are estimated here"], riders: [],
    goals: { retirement: 1, regularIncome: 0.9, legacy: 0.3 },
    inputKind: "purchasePrice", insured: "self", entryAge: [18, 85], maxMaturityAge: 100,
    terms: () => [0], ppts: () => [1],
    minAmount: 1e5,
    options: [{ id: "A", label: "A: life only (highest pension)" }, { id: "F", label: "F: life, price returned on death" }],
    defaultOption: "F",
    rate: () => 0,
    benefits: { maturityPct: 0, annuity: { rate: (age, _d, opt) => (SMART[opt ?? "F"] ?? SMART.F)(age), returnsPrice: (opt) => opt !== "A" }, deathMinPct: 0, deathMultipleAP: 0, deathAddsAccruals: false },
    sources: [page("lic-s-smart-pension"), "Annuity rates: LIC sales brochure (₹10 lakh at age 60, agent channel)"],
    premiumConfidence: "approximate", sellingChannel: "agent",
  },
  {
    id: "new-jeevan-shanti", name: "New Jeevan Shanti", planNo: "758", uin: "512N338V08", category: "pension", participating: false,
    tagline: "Pay once now, pension starts after 1 to 5 years, price returned on death",
    bestFor: "People 5 years from retirement who want to lock today's pension rate.",
    highlights: ["Deferred pension: higher rate for each year you wait", "Purchase price (plus additions) returned to nominee", "Single or joint life"],
    watchouts: ["Money is locked during deferment", "Rates for other ages and deferments are estimated here"], riders: [],
    goals: { retirement: 1, regularIncome: 0.8, legacy: 0.45 },
    inputKind: "purchasePrice", insured: "self", entryAge: [30, 79], maxMaturityAge: 100,
    terms: (age) => range(1, Math.min(5, 80 - age)), ppts: () => [1],
    minAmount: 1.5e5,
    options: [{ id: "1", label: "Single life" }, { id: "2", label: "Joint life with spouse" }],
    defaultOption: "1",
    rate: () => 0,
    benefits: {
      maturityPct: 0,
      annuity: { rate: (age, d, opt) => (opt === "2" ? 82.8 : 86.1) * 1.075 ** (d - 5) * (1 + 0.004 * (age - 45)), returnsPrice: () => true },
      deathMinPct: 0, deathMultipleAP: 0, deathAddsAccruals: false,
    },
    sources: [page("lic-s-new-jeevan-shanti-plan-no.-758-uin-512n338v08-"), "Annuity rates: LIC sales brochure (₹10 lakh, age 45, 5-year deferment)"],
    premiumConfidence: "approximate", sellingChannel: "agent",
  },
  {
    id: "saral-pension", name: "Saral Pension", planNo: "862", uin: "512N342V05", category: "pension", participating: false,
    tagline: "Standard immediate pension with full return of price",
    bestFor: "Retirees aged 40–80 who want simple terms and the price back for the family.",
    highlights: ["Pension for life, price returned on death", "Joint life option with spouse", "Can surrender on specified critical illness"],
    watchouts: ["Lower pension than life-only options", "Pension is taxable as income"], riders: [],
    goals: { retirement: 0.9, regularIncome: 0.8, legacy: 0.55 },
    inputKind: "purchasePrice", insured: "self", entryAge: [40, 80], maxMaturityAge: 100,
    terms: () => [0], ppts: () => [1],
    minAmount: 2e5,
    options: [{ id: "I", label: "I: single life, price returned" }, { id: "II", label: "II: joint life, price returned" }],
    defaultOption: "I",
    rate: () => 0,
    benefits: { maturityPct: 0, annuity: { rate: (age, _d, opt) => (SARAL_PENSION[opt ?? "I"] ?? SARAL_PENSION.I)(age), returnsPrice: () => true }, deathMinPct: 0, deathMultipleAP: 0, deathAddsAccruals: false },
    sources: [page("lic-s-saral-pension"), "Annuity rates: LIC sales brochure (₹10 lakh at age 60)"],
    premiumConfidence: "approximate", sellingChannel: "agent",
  },
  {
    id: "new-pension-plus", name: "New Pension Plus", planNo: "867", uin: "512L347V01", category: "pension", participating: false,
    tagline: "Market-linked pension savings with guaranteed additions",
    bestFor: "Earners who want to build a retirement fund in equity or debt funds.",
    highlights: ["Choice of 4 pension funds, switch anytime", "Guaranteed additions credited to the fund", "Pay regularly or once"],
    watchouts: ["Market-linked: fund value can fall", "At vesting, up to 60% can be taken as cash; the rest must buy a pension", "5-year lock-in"], riders: [],
    goals: { retirement: 0.9, wealth: 0.5, taxSaving: 0.4 },
    inputKind: "annualPremium", insured: "self", entryAge: [25, 75], maxMaturityAge: 85,
    terms: (age) => within(age, 10, 42, 85, 35),
    ppts: (t) => [1, t],
    minAmount: 30000,
    rate: () => 0,
    benefits: {
      maturityPct: 0, deathMinPct: 0, deathMultipleAP: 0, deathAddsAccruals: false,
      ulip: { netLow: ULIP_LOW, netHigh: ULIP_HIGH, saMultiple: () => 0, additions: (y, ppt) => bandPct(ppt === 1 ? NPP_SP : NPP_REG, y) },
    },
    sources: [page("lic-s-new-pension-plus-867-512l347v01")],
    premiumConfidence: "brochure", sellingChannel: "agent",
  },

  // ───── Market-linked ─────
  {
    id: "index-plus", name: "Index Plus", planNo: "873", uin: "512L354V01", category: "market", participating: false,
    tagline: "Unit-linked plan investing in Nifty-linked equity funds",
    bestFor: "Long-term investors comfortable with equity ups and downs.",
    highlights: ["Index-linked equity funds", "Guaranteed additions up to 30% of one premium", "Cover of 7 or 10 times the annual premium"],
    watchouts: ["Market-linked: no guaranteed maturity value", "5-year lock-in", "Terms of 10–14 years need ₹48,000+ premium"], riders: ["Linked Accidental Death Benefit"],
    goals: { wealth: 1, childEducation: 0.5, retirement: 0.4, taxSaving: 0.5 },
    inputKind: "annualPremium", insured: "self", entryAge: [0, 60], maxMaturityAge: 85, minMaturityAge: 18,
    terms: (age) => within(age, 10, 25, 85, 18),
    ppts: (t) => [t],
    minAmount: 30000,
    rate: () => 0,
    benefits: {
      maturityPct: 0, deathMinPct: 0, deathMultipleAP: 0, deathAddsAccruals: false,
      ulip: {
        netLow: ULIP_LOW, netHigh: ULIP_HIGH, saMultiple: (age) => (age <= 50 ? 10 : 7),
        additions: (y, _ppt, prem) => ({ 6: [3, 5], 10: [6, 10], 15: [12, 20], 20: [15, 25], 25: [18, 30] } as Record<number, [number, number]>)[y]?.[prem >= 48000 ? 1 : 0] ?? 0,
      },
    },
    sources: [page("lic-s-index-plus-873-512l354v01")],
    premiumConfidence: "brochure", sellingChannel: "agent",
  },
  {
    id: "siip", name: "SIIP", planNo: "752", uin: "512L334V02", category: "market", participating: false,
    tagline: "Systematic investment in 4 funds with 10× life cover",
    bestFor: "Investors who want a SIP-like plan with life cover and fund choice.",
    highlights: ["Bond, Secured, Balanced and Growth funds", "Guaranteed additions 5–25% of one premium", "Life cover 10× premium (7× after 54)"],
    watchouts: ["Market-linked: no guaranteed maturity value", "5-year lock-in", "Minimum ₹42,000 a year"], riders: ["Linked Accidental Death Benefit"],
    goals: { wealth: 0.9, childEducation: 0.5, retirement: 0.4, taxSaving: 0.5 },
    inputKind: "annualPremium", insured: "self", entryAge: [0, 65], maxMaturityAge: 85, minMaturityAge: 18,
    terms: (age) => within(age, 10, 25, 85, 18),
    ppts: (t) => [t],
    minAmount: 42000,
    rate: () => 0,
    benefits: {
      maturityPct: 0, deathMinPct: 0, deathMultipleAP: 0, deathAddsAccruals: false,
      ulip: { netLow: ULIP_LOW, netHigh: ULIP_HIGH, saMultiple: (age) => (age <= 54 ? 10 : 7), additions: (y) => ({ 6: 5, 10: 10, 15: 15, 20: 20, 25: 25 } as Record<number, number>)[y] ?? 0 },
    },
    sources: [page("lic-s-siip")],
    premiumConfidence: "brochure", sellingChannel: "agent",
  },
  {
    id: "nivesh-plus", name: "Nivesh Plus", planNo: "749", uin: "512L317V02", category: "market", participating: false,
    tagline: "Invest a lump sum once in market-linked funds",
    bestFor: "Clients with a lump sum who want market growth with some life cover.",
    highlights: ["Single premium from ₹1.25 lakh", "Guaranteed additions 3–7% of the premium", "Four fund choices"],
    watchouts: ["Market-linked: no guaranteed maturity value", "5-year lock-in"], riders: ["Linked Accidental Death Benefit"],
    goals: { wealth: 0.9, childEducation: 0.4 },
    inputKind: "annualPremium", insured: "self", entryAge: [0, 70], maxMaturityAge: 85, minMaturityAge: 18,
    terms: (age) => within(age, 10, 25, 85, 18),
    ppts: () => [1],
    minAmount: 125000,
    rate: () => 0,
    benefits: {
      maturityPct: 0, deathMinPct: 0, deathMultipleAP: 0, deathAddsAccruals: false,
      ulip: { netLow: ULIP_LOW, netHigh: ULIP_HIGH, saMultiple: () => 1.25, additions: (y) => ({ 6: 3, 10: 4, 15: 5, 20: 6, 25: 7 } as Record<number, number>)[y] ?? 0 },
    },
    sources: [page("lic-s-nivesh-plus")],
    premiumConfidence: "brochure", sellingChannel: "agent",
  },

  // ───── Health ─────
  {
    id: "new-cancer-cover", name: "New Cancer Cover", planNo: "908", uin: "512N370V01", category: "health", participating: false,
    tagline: "Lump sum on cancer diagnosis, plus monthly income for 10 years",
    bestFor: "Anyone who wants cancer treatment money separate from mediclaim.",
    highlights: ["25% on early-stage cancer, 100% on major stage", "1% of sum assured every month for 10 years after major diagnosis", "Premiums stop after a claim"],
    watchouts: ["Covers cancer only; no death benefit", "Minimum cover ₹15–35 lakh depending on age"], riders: [],
    goals: { health: 1 },
    inputKind: "sumAssured", insured: "self", entryAge: [18, 65], maxMaturityAge: 75, minMaturityAge: 28,
    terms: (age) => within(age, 10, 15, 75, 28),
    ppts: (t) => [t],
    minAmount: 15e5, maxAmount: 50e5,
    minFor: (age) => (age <= 34 ? 35e5 : age <= 40 ? 30e5 : age <= 50 ? 20e5 : 15e5),
    rate: (q) => (q.gender === "female" ? cancer908F : cancer908M)(q.age, q.term),
    benefits: { maturityPct: 0, healthCover: true, deathMinPct: 0, deathMultipleAP: 0, deathAddsAccruals: false },
    sources: [page("lic-s-new-cancer-cover"), BROCHURE + " (₹50 lakh, level option)"],
    premiumConfidence: "brochure", sellingChannel: "both",
  },
];

export const PLAN_MAP = new Map(PLANS.map((p) => [p.id, p]));
