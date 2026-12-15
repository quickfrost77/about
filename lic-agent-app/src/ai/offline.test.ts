import { describe, expect, it } from "vitest";
import { parseRequestOffline } from "./offline";
import { buildQuote, computeQuote } from "../engine/quote";

const lines = (text: string) => parseRequestOffline(text).options.flatMap((o) => o.lines);

describe("built-in request reader", () => {
  it("reads one plan with client, sum assured and term", () => {
    const r = parseRequestOffline("Ramesh Kumar, 34, male. Jeevan Anand 10 lakh 21 years");
    expect(r.client).toEqual({ name: "Ramesh Kumar", age: 34, gender: "male", smoker: null });
    expect(r.options).toHaveLength(1);
    expect(r.options[0].lines[0]).toMatchObject({ plan: "new-jeevan-anand", sumAssured: 10e5, term: 21, ppt: null, mode: null });
    expect(r.suggest).toBeNull();
  });

  it("combines plans named together, with term/paying-term shorthand and one mode for all", () => {
    const r = parseRequestOffline("Priya 31 F non smoker: Jeevan Labh 5L 21/15 and tech term 1 crore till 60, monthly");
    expect(r.client).toMatchObject({ name: "Priya", age: 31, gender: "female", smoker: false });
    expect(r.options).toHaveLength(1);
    const [labh, tech] = r.options[0].lines;
    expect(labh).toMatchObject({ plan: "jeevan-labh", sumAssured: 5e5, term: 21, ppt: 15, mode: "monthly" });
    expect(tech).toMatchObject({ plan: "new-tech-term", sumAssured: 1e7, term: 29, mode: "monthly" });
  });

  it("puts each plan in its own option when asked to compare, sharing details said once", () => {
    const r = parseRequestOffline("Compare Jeevan Labh and Jeevan Lakshya for 35 year old, 10 lakh 21 years");
    expect(r.client.age).toBe(35);
    expect(r.options).toHaveLength(2);
    expect(r.options.map((o) => o.lines[0].plan)).toEqual(["jeevan-labh", "jeevan-lakshya"]);
    for (const o of r.options) expect(o.lines[0]).toMatchObject({ sumAssured: 10e5, term: 21 });
  });

  it("reads a premium instead of a sum assured, and paying term", () => {
    expect(lines("Jeevan Umang premium 50000 per year, pay 15 years, age 30")[0]).toMatchObject({ plan: "jeevan-umang", premium: 50000, sumAssured: null, ppt: 15 });
    expect(lines("Jeevan Labh 5000 per month for 40 year old")[0]).toMatchObject({ premium: 60000, mode: "monthly" });
  });

  it("knows plan numbers, old plan numbers and plan options", () => {
    expect(lines("plan 736, 5 lakh, 16 years, age 30")[0].plan).toBe("jeevan-labh");
    expect(lines("915 for 3 lakh 25 years age 28")[0].plan).toBe("915");
    expect(lines("Bima Lakshmi option A 2 lakh 25 years, Meena 35 female")[0]).toMatchObject({ plan: "bima-lakshmi", option: "A" });
  });

  it("puts the child on a child plan", () => {
    const r = parseRequestOffline("Amritbaal 5 lakh for his daughter aged 4, pay 7 years. Father Suresh 38");
    expect(r.options[0].lines[0]).toMatchObject({ plan: "amritbaal", sumAssured: 5e5, ppt: 7, child: { age: 4, gender: "female" } });
    expect(r.client.age).toBe(38);
  });

  it("names the child and the proposer apart", () => {
    const r = parseRequestOffline("Amritbaal for Diya, 3 year old daughter, 40,000 a year, pay 7 years. Father Suresh 38.");
    expect(r.client).toMatchObject({ name: "Suresh", age: 38, gender: "male" });
    expect(r.options[0].lines[0].child).toMatchObject({ name: "Diya", age: 3, gender: "female" });
    const noParent = parseRequestOffline("Amritbaal for Diya, 3 year old daughter, 40,000 a year");
    expect(noParent.client.name).toBeNull();
    expect(noParent.options[0].lines[0].child?.name).toBe("Diya");
  });

  it("suggests only when asked, in the category asked", () => {
    const r = parseRequestOffline("Suggest a child plan for a 3 year old girl, about 40,000 a year");
    expect(r.options).toEqual([]);
    expect(r.suggest).toMatchObject({ category: "child", premium: 40000, child: { age: 3, gender: "female" } });
    expect(parseRequestOffline("Jeevan Anand 10 lakh 21 years age 30").suggest).toBeNull();
    const mb = parseRequestOffline("Suggest 3 money back plans for a 40 year old, budget 50,000 a year");
    expect(mb.options).toEqual([]);
    expect(mb.suggest).toMatchObject({ category: "moneyback", premium: 50000, count: 3 });
    // Without being asked, "money back" is the plan of that name.
    expect(parseRequestOffline("Money back 5 lakh, age 30").options[0].lines[0].plan).toBe("new-money-back-20");
  });

  it("reads a one-time investment with no plan named as a request for options", () => {
    const r = parseRequestOffline("43 male, one time 5L, returns in 15 years, high return");
    expect(r.options).toEqual([]);
    expect(r.client).toMatchObject({ age: 43, gender: "male" });
    expect(r.suggest).toMatchObject({ category: null, premium: 500000, sumAssured: null, term: 15, ppt: 1, sort: "return" });
    expect(parseRequestOffline("age 30, 1 lakh lump sum, 10 years").suggest).toMatchObject({ premium: 100000, ppt: 1, term: 10 });
  });

  it("keeps the agent's question", () => {
    expect(parseRequestOffline("Labh or Lakshya, 10 lakh 21 years, age 35. Which gives more at maturity?").question).toBe("Which gives more at maturity?");
  });
});

describe("quotation from a request", () => {
  it("asks only what the premium needs", () => {
    const q = buildQuote(parseRequestOffline("Jeevan Anand 10 lakh 21 years"));
    const c = computeQuote(q.client, q.options);
    // Jeevan Anand's premium doesn't depend on gender or tobacco: only the age is missing.
    expect(c.needed.map((n) => n.key)).toEqual(["client.age"]);
    expect(c.options).toEqual([]);
  });

  it("asks tobacco and gender for a term plan", () => {
    const q = buildQuote(parseRequestOffline("Tech term 1 crore 30 years, age 30"));
    expect(computeQuote(q.client, q.options).needed.map((n) => n.key).sort()).toEqual(["client.gender", "client.smoker"]);
  });

  it("prices exactly what was asked and marks what it chose", () => {
    const q = buildQuote(parseRequestOffline("Ramesh 34 male, Jeevan Anand 10 lakh 21 years"));
    const c = computeQuote(q.client, q.options);
    expect(c.needed).toEqual([]);
    const l = c.options[0].lines[0];
    expect(l.sumAssured).toBe(10e5);
    expect(l.line.term).toBe(21);
    expect(l.line.ppt).toBe(21);
    expect(l.line.assumed).toEqual(["ppt"]);
    expect(l.installment).toBeGreaterThan(40000);
  });

  it("sizes the sum assured to a premium the agent gave", () => {
    const q = buildQuote(parseRequestOffline("Jeevan Labh premium 60000 per year 21 years pay 15, age 35"));
    const c = computeQuote(q.client, q.options);
    const l = c.options[0].lines[0];
    expect(Math.abs(l.annualOutgo - 60000) / 60000).toBeLessThan(0.05);
  });

  it("picks a term that fits the paying term asked", () => {
    const q = buildQuote(parseRequestOffline("Jeevan Labh 5 lakh pay 10 years, age 30"));
    const l = computeQuote(q.client, q.options).options[0].lines[0];
    expect(l.line.ppt).toBe(10);
    expect(l.line.term).toBe(16);
  });

  it("notes old plan numbers", () => {
    const q = buildQuote(parseRequestOffline("915 for 3 lakh 25 years age 28"));
    expect(q.notes.join(" ")).toMatch(/915 is now New Jeevan Anand \(715\)/);
  });

  it("suggests eligible plans of the asked category as separate options", () => {
    const q = buildQuote(parseRequestOffline("Suggest a child plan for a 3 year old girl, about 40,000 a year"));
    expect(q.options.length).toBeGreaterThanOrEqual(2);
    const c = computeQuote(q.client, q.options);
    for (const o of c.options) {
      expect(o.lines[0].line.child?.age).toBe(3);
      expect(Math.abs(o.annualOutgo - 40000) / 40000).toBeLessThan(0.1);
    }
  });

  it("keeps the client for a follow-up that names no one", () => {
    const first = buildQuote(parseRequestOffline("Ramesh 34 male, Jeevan Anand 10 lakh 21 years"));
    const next = buildQuote(parseRequestOffline("add Jeevan Labh 5 lakh 16 years"), first.client);
    expect(next.client).toMatchObject({ name: "Ramesh", age: 34, gender: "male" });
  });
  it("shows quotable options, sorted by return when asked, for a one-time investment", () => {
    const q = buildQuote(parseRequestOffline("43 male, one time 5L, returns in 15 years, high return"));
    const c = computeQuote(q.client, q.options);
    expect(c.needed).toEqual([]);
    expect(c.options.length).toBe(q.options.length);
    expect(c.options.length).toBeGreaterThanOrEqual(2);
    for (const o of c.options) {
      const l = o.lines[0];
      expect(l.line.ppt).toBe(1);
      expect(l.line.term).toBe(15);
      expect(Math.abs(o.singleOutgo - 500000) / 500000).toBeLessThan(0.05);
    }
    const irrs = c.options.map((o) => o.irrProjected ?? -1);
    expect([...irrs].sort((a, b) => b - a)).toEqual(irrs);
  });

  it("shows market-linked plans at 4% and 8% with nothing guaranteed, and traditional ones with their guarantee", () => {
    const q = buildQuote(parseRequestOffline("43 male, one time 5L, returns in 15 years, high return"));
    const c = computeQuote(q.client, q.options);
    const ml = c.options.find((o) => o.marketLinked);
    const trad = c.options.find((o) => !o.marketLinked && o.totalPayout > 0);
    expect(ml).toBeDefined();
    expect(trad).toBeDefined();
    // Market-linked: no guarantee, a lower and a higher scenario.
    expect(ml!.totalPayout).toBe(0);
    expect(ml!.totalPayoutLow).toBeGreaterThan(0);
    expect(ml!.totalPayoutLow).toBeLessThan(ml!.totalPayoutProjected);
    expect(ml!.irrLow!).toBeLessThan(ml!.irrProjected!);
    expect(ml!.lines[0].maturityLow).toBeLessThan(ml!.lines[0].maturityProjected);
    // Traditional: the guaranteed return sits under the return with bonus.
    expect(trad!.irrGuaranteed!).toBeLessThanOrEqual(trad!.irrProjected!);
    expect(trad!.totalPayoutLow).toBe(trad!.totalPayout);
    expect(q.notes.join(" ")).toMatch(/8% fund growth/);
  });

  it("never offers an option that can't be priced as it stands", () => {
    for (const text of ["40 year old, 5 lakh, 15 years", "35 female, 50000 a year for 20 years, good returns", "Suggest 3 money back plans for a 40 year old, budget 50,000 a year"]) {
      const q = buildQuote(parseRequestOffline(text));
      const c = computeQuote(q.client, q.options);
      expect(q.options.length).toBeGreaterThan(0);
      expect(c.options.length).toBe(q.options.length);
      expect(c.needed).toEqual([]);
    }
  });
});
