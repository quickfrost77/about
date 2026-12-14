import { describe, expect, it } from "vitest";
import { PLANS, PLAN_MAP } from "./catalog";
import { DEFAULT_SETTINGS, eligibility, illustrate, yearlyPremiumFor } from "./calc";
import { analyseNeeds } from "./needs";
import { recommend } from "./recommend";
import { buildCombos } from "./combos";
import { emptyProfile } from "./profile";
import type { ClientProfile, PolicyLine } from "./types";

const plan = (id: string) => {
  const p = PLAN_MAP.get(id);
  if (!p) throw new Error(id);
  return p;
};
const prem = (id: string, sa: number, age: number, term: number, ppt: number, gender: "male" | "female" = "male", option?: string) =>
  yearlyPremiumFor(plan(id), sa, age, term, ppt, gender, false, option);

/** Within pct% of the brochure figure. */
const near = (actual: number, expected: number, pct = 1) => expect(Math.abs(actual - expected) / expected).toBeLessThanOrEqual(pct / 100);

describe("premiums match LIC brochure sample tables", () => {
  it("reproduces printed points exactly (traditional plans)", () => {
    near(prem("new-jeevan-anand", 2e5, 30, 25, 25), 9810, 0.1);
    near(prem("new-endowment", 2e5, 40, 35, 35), 6958, 0.1);
    near(prem("jeevan-labh", 2e5, 40, 21, 15), 12054, 0.1);
    near(prem("jeevan-lakshya", 2e5, 50, 15, 12), 18698, 0.1);
    near(prem("new-money-back-20", 2e5, 30, 20, 15), 16082, 0.1);
    near(prem("single-premium-endowment", 1e5, 40, 15, 1), 67335, 0.1);
    near(prem("new-bima-jyoti", 1e6, 30, 18, 13), 93900, 0.1);
    near(prem("bima-shree", 1e6, 30, 20, 16), 71050, 0.1);
    near(prem("jeevan-umang", 2e5, 30, 70, 20), 11407, 0.1);
    near(prem("jeevan-utsav", 5e5, 30, 70, 12), 44275, 0.1);
    near(prem("children-money-back", 2e5, 5, 20, 20), 11682, 0.1);
    near(prem("jeevan-tarun", 2e5, 8, 17, 12, "male", "4"), 16846, 0.1);
    near(prem("new-cancer-cover", 50e5, 35, 10, 10, "female"), 15200, 0.1);
  });

  it("applies high sum assured rebates", () => {
    // ₹10 lakh Jeevan Anand at 30/25 gets ₹4 per ₹1000 off the tabular rate.
    near(prem("new-jeevan-anand", 10e5, 30, 25, 25), 9810 * 5 - 4000, 0.1);
  });

  it("fits the plans priced from a model to the brochure", () => {
    near(prem("nav-jeevan-shree", 5e5, 35, 15, 10), 62825, 0.5);
    near(prem("nav-jeevan-shree", 5e5, 35, 20, 12), 48075, 0.5);
    near(prem("bima-platinum", 3e5, 25, 30, 10), 55275, 0.5);
    near(prem("bima-platinum", 3e5, 35, 30, 15), 32445, 0.5);
    near(prem("bima-lakshmi", 2e5, 35, 25, 10, "female", "B"), 44940, 0.5);
    near(prem("amritbaal", 5e5, 5, 20, 5), 99625, 0.5);
    near(prem("amritbaal", 5e5, 5, 20, 6), 84275, 1.5);
    near(prem("amritbaal", 5e5, 5, 20, 7), 73625, 2);
    near(prem("amritbaal", 5e5, 5, 20, 1), 389225, 0.5);
  });

  it("term plans hit the printed term-20 rates and limited-pay ratios", () => {
    near(prem("yuva-term", 50e5, 30, 20, 20), 5950, 0.5);
    near(prem("yuva-term", 50e5, 40, 20, 20), 11700, 0.5);
    near(prem("yuva-term", 50e5, 30, 20, 10), 8750, 3);
    near(prem("yuva-term", 50e5, 30, 20, 15), 6850, 3);
    near(prem("yuva-term", 50e5, 30, 20, 1), 59550, 3);
    near(prem("jeevan-raksha", 5e5, 20, 20, 20), 2290, 0.5);
    near(prem("bima-kavach", 2e7, 30, 20, 20), 19000, 0.5);
    // Longer terms cost more, older ages cost more, smokers cost more.
    expect(prem("yuva-term", 1e7, 34, 26, 26)).toBeGreaterThan(prem("yuva-term", 1e7, 34, 20, 20));
    expect(prem("yuva-term", 1e7, 44, 20, 20)).toBeGreaterThan(prem("yuva-term", 1e7, 34, 20, 20));
    expect(yearlyPremiumFor(plan("yuva-term"), 1e7, 34, 20, 20, "male", true)).toBeGreaterThan(prem("yuva-term", 1e7, 34, 20, 20));
  });
});

describe("every plan works for a representative client", () => {
  it("has internally consistent rules", () => {
    for (const p of PLANS) {
      const ages = p.insured === "child" ? [0, 5, 10] : [p.entryAge[0], 30, 40, p.entryAge[1]].filter((a) => a >= p.entryAge[0] && a <= p.entryAge[1]);
      let anyOk = false;
      for (const age of ages) {
        for (const term of p.terms(age)) {
          for (const ppt of p.ppts(term, age)) {
            expect(ppt, `${p.id} ppt`).toBeGreaterThan(0);
            expect(ppt <= Math.max(term, 1), `${p.id} ppt ≤ term`).toBe(true);
            const amount = p.minFor ? p.minFor(age) : p.minAmount;
            const errs = eligibility(p, age, term, ppt, amount, p.gender ?? "male");
            expect(errs, `${p.id} age ${age} term ${term} ppt ${ppt}`).toEqual([]);
            if (p.inputKind === "sumAssured") {
              const r = p.rate({ age, term, ppt, gender: p.gender ?? "male", smoker: false, amount, option: p.defaultOption });
              expect(Number.isFinite(r) && r > 0, `${p.id} rate ${r} at ${age}/${term}/${ppt}`).toBe(true);
            }
            anyOk = true;
          }
        }
      }
      expect(anyOk, `${p.id} has at least one valid configuration`).toBe(true);
    }
  });
});

const client = (over: Partial<ClientProfile> = {}): ClientProfile => ({
  ...emptyProfile(),
  name: "Test",
  age: 34,
  gender: "male",
  annualIncome: 14e5,
  spouseAge: 31,
  children: [{ name: "Aarav", age: 6 }, { name: "Diya", age: 2 }],
  existingCover: 25e5,
  loans: 35e5,
  savings: 3e5,
  goals: ["protection", "childEducation", "retirement"],
  budgetAnnual: 120000,
  risk: "conservative",
  ...over,
});

const line = (planId: string, amount: number, term: number, ppt: number, extra: Partial<PolicyLine> = {}): PolicyLine => ({
  id: "x", planId, amount, term, ppt, mode: "yearly", premiumOverride: null, insured: "self", ...extra,
});

describe("benefit illustrations", () => {
  it("New Jeevan Anand: maturity = SA + bonus, cover continues after maturity", () => {
    const c = client({ age: 30 });
    const r = illustrate(plan("new-jeevan-anand"), line("new-jeevan-anand", 10e5, 25, 25), c, DEFAULT_SETTINGS);
    expect(r.maturityGuaranteed).toBe(10e5);
    // SRB ₹48/1000 × 25 years on ₹10 lakh = ₹12 lakh, plus assumed FAB.
    expect(r.maturityProjected).toBeGreaterThan(10e5 + 12e5);
    expect(r.rows[25].cover).toBe(10e5); // year 26: free whole-life cover
    expect(r.initialCover).toBe(12.5e5);
  });

  it("Nav Jeevan Shree: guaranteed additions on premiums give a fully guaranteed maturity", () => {
    const c = client({ age: 35 });
    const r = illustrate(plan("nav-jeevan-shree"), line("nav-jeevan-shree", 5e5, 10, 6), c, DEFAULT_SETTINGS);
    // 6 × ₹1,01,350 premium; GA 8.5% of premiums paid each year for 10 years.
    near(r.maturityGuaranteed, 5e5 + 0.085 * 101350 * (21 + 4 * 6), 1);
    expect(r.maturityProjected).toBe(r.maturityGuaranteed);
    expect(r.irrGuaranteed).toBeGreaterThan(0.04);
    expect(r.irrGuaranteed).toBeLessThan(0.07);
  });

  it("Jeevan Utsav: 10% a year for life, no maturity", () => {
    const c = client({ age: 30 });
    const r = illustrate(plan("jeevan-utsav"), line("jeevan-utsav", 5e5, 70, 8), c, DEFAULT_SETTINGS);
    expect(r.rows[9].payout).toBe(0);
    expect(r.rows[10].payout).toBe(50000);
    expect(r.rows[69].payout).toBe(50000);
    expect(r.maturityGuaranteed).toBe(0);
  });

  it("Jeevan Akshay: pension from year one and price returned on death (option F)", () => {
    const c = client({ age: 60 });
    const r = illustrate(plan("jeevan-akshay-vii"), line("jeevan-akshay-vii", 10e5, 0, 1, { option: "F" }), c, DEFAULT_SETTINGS);
    expect(r.rows[0].payout).toBe(64000);
    expect(r.rows[0].cover).toBe(10e5);
    expect(r.totalPremium).toBe(10e5);
  });

  it("ULIP: no guaranteed maturity, fund grows in the expected case", () => {
    const c = client({ age: 30 });
    const r = illustrate(plan("siip"), line("siip", 60000, 15, 15), c, DEFAULT_SETTINGS);
    expect(r.maturityGuaranteed).toBe(0);
    expect(r.maturityProjected).toBeGreaterThan(9e5);
    expect(r.initialCover).toBe(6e5);
  });

  it("modes: monthly costs more per year than yearly", () => {
    const c = client({ age: 30 });
    const y = illustrate(plan("new-endowment"), line("new-endowment", 5e5, 20, 20), c, DEFAULT_SETTINGS);
    const m = illustrate(plan("new-endowment"), line("new-endowment", 5e5, 20, 20, { mode: "monthly" }), c, DEFAULT_SETTINGS);
    expect(m.annualOutgo).toBeGreaterThan(y.annualOutgo);
    expect(m.installmentsPerYear).toBe(12);
  });

  it("Bima Lakshmi is for women only", () => {
    expect(eligibility(plan("bima-lakshmi"), 35, 25, 10, 2e5, "male")).toContain("Only for women");
    expect(eligibility(plan("bima-lakshmi"), 35, 25, 10, 2e5, "female")).toEqual([]);
  });
});

describe("recommendations and packages for the sample family", () => {
  const c = client();
  const needs = analyseNeeds(c);
  const rec = recommend(PLANS, c, needs, DEFAULT_SETTINGS);
  const combos = buildCombos(rec, PLAN_MAP, c, needs, DEFAULT_SETTINGS);

  it("sees a large protection gap", () => {
    expect(needs.protectionGap).toBeGreaterThan(1e7);
  });

  it("ranks an agent-sold term plan and a child plan near the top", () => {
    const top = rec.top.map((s) => s.plan.id);
    expect(top.some((id) => PLAN_MAP.get(id)!.category === "protection")).toBe(true);
    const firstTerm = rec.all.find((s) => s.eligible && s.plan.category === "protection")!;
    expect(firstTerm.plan.sellingChannel).not.toBe("online");
    expect(rec.byCategory.some((g) => g.category === "child")).toBe(true);
  });

  it("does not push an immediate pension on a 34-year-old", () => {
    const akshay = rec.all.find((s) => s.plan.id === "jeevan-akshay-vii")!;
    expect(rec.top.map((s) => s.plan.id)).not.toContain("jeevan-akshay-vii");
    expect(akshay.cautions.join(" ")).toMatch(/close to retirement/);
  });

  it("builds distinct packages with valid lines, close to the budget", () => {
    expect(combos.length).toBeGreaterThanOrEqual(2);
    const ids = new Set(combos.map((k) => k.lines.map((l) => l.planId).sort().join("+")));
    expect(ids.size).toBe(combos.length);
    for (const k of combos) {
      expect(k.lines.length).toBeGreaterThan(0);
      for (const l of k.lines) expect(l.warnings.filter((w) => !/approximation/.test(w))).toEqual([]);
      expect(k.annualOutgo).toBeLessThanOrEqual(needs.budget * 1.15);
      expect(k.initialCover).toBeGreaterThan(0);
    }
  });
});
