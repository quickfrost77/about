// A quotation is exactly what the agent asked for: the plans named, on the terms given.
// The app fills only what a premium can't be worked out without (with a visible "assumed"
// tag), and lists the facts it still needs. When the agent names no plan, it offers the plans
// that can be quoted on the details given.

import { PLANS, PLAN_MAP } from "./catalog";
import type { Plan } from "./plan";
import { amountForPremium, combine, DEFAULT_SETTINGS, eligibility, illustrate, isApproxNote, type CalcSettings } from "./calc";
import { findPlan, OLD_NUMBERS } from "./match";
import type { CategoryKey, ChildLife, Client, Gender, Insured, Mode, OptionResult, PolicyLine, QuoteOption } from "./types";
import { roundSA, uid } from "../lib/format";

/** "Not given yet" for term and paying term (0 is a real term: an immediate annuity). */
export const UNSET = -1;

export interface LineRequest {
  /** Plan id, name or number, as the agent said it. */
  plan: string | null;
  sumAssured: number | null;
  /** Premium the client wants to pay, per year. */
  premium: number | null;
  term: number | null;
  ppt: number | null;
  mode: Mode | null;
  option: string | null;
  child: ChildLife | null;
}

export interface SuggestRequest {
  category: CategoryKey | null;
  premium: number | null;
  sumAssured: number | null;
  term: number | null;
  ppt: number | null;
  mode: Mode | null;
  count: number | null;
  child: ChildLife | null;
  /** "return": the agent asked for high returns, so options are sorted by expected return. */
  sort?: "return" | null;
}

export interface QuoteRequest {
  client: { name: string | null; age: number | null; gender: Gender | null; smoker: boolean | null };
  options: { name: string | null; lines: LineRequest[] }[];
  /** Only when the agent asked for plans without naming them. */
  suggest: SuggestRequest | null;
  /** A question the agent asked besides the quotation, word for word. */
  question: string | null;
}

export interface BuiltQuote {
  client: Client;
  options: QuoteOption[];
  notes: string[];
  question: string;
}

export const emptyClient = (): Client => ({ name: "", age: null, gender: null, smoker: null, phone: "" });

const LETTERS = "ABCDEFGHIJ";

const closest = (xs: number[], target: number) => xs.reduce((b, x) => (Math.abs(x - target) < Math.abs(b - target) ? x : b), xs[0]);

/** The life assured of a line, or null while its age is unknown. */
export function lifeOf(plan: Plan, line: Pick<PolicyLine, "child">, client: Client): Insured | null {
  if (plan.insured === "child") {
    const c = line.child;
    if (!c || c.age === null) return null;
    return { name: c.name || "Child", age: c.age, gender: c.gender ?? "male", smoker: false };
  }
  if (client.age === null) return null;
  return {
    name: client.name || "Client",
    age: client.age,
    gender: client.gender ?? plan.gender ?? "male",
    smoker: client.smoker ?? false,
  };
}

/** A usual term when the agent didn't say one: what most agents would quote. */
export function defaultTerm(plan: Plan, age: number, ppt: number = UNSET): number {
  const all = plan.terms(age);
  if (!all.length) return UNSET;
  const fits = ppt === UNSET ? all : all.filter((t) => plan.ppts(t, age).includes(ppt));
  const terms = fits.length ? fits : all;
  switch (plan.category) {
    case "protection":
      return closest(terms, Math.max(10, 60 - age));
    case "child":
      return closest(terms, 18 - age);
    case "pension":
    case "lifelong":
      return terms[0];
    case "market":
      return closest(terms, 15);
    default:
      return closest(terms, 20);
  }
}

/** Regular premium if the plan allows it, else the middle limited-pay option. */
export function defaultPpt(plan: Plan, term: number, age: number): number {
  const ppts = plan.ppts(term, age);
  if (!ppts.length) return UNSET;
  if (ppts.includes(term)) return term;
  const regular = ppts.filter((n) => n > 1);
  const xs = regular.length ? regular : ppts;
  return xs[Math.floor((xs.length - 1) / 2)];
}

/** Fill what the request left open, once the life assured's age is known. Pure and idempotent. */
export function settle(plan: Plan, line: PolicyLine, client: Client): PolicyLine {
  const who = lifeOf(plan, line, client);
  const assumed = new Set(line.assumed ?? []);
  let { term, ppt, amount, option } = line;
  if (plan.options && !option) {
    option = plan.defaultOption;
    assumed.add("option");
  }
  if (!who) return { ...line, option, assumed: [...assumed] };
  const age = who.age;
  const terms = plan.terms(age);
  if (term === UNSET || (assumed.has("term") && !terms.includes(term))) {
    const t = defaultTerm(plan, age, assumed.has("ppt") ? UNSET : ppt);
    if (t !== UNSET) {
      term = t;
      assumed.add("term");
    }
  }
  if (term !== UNSET) {
    const ppts = plan.ppts(term, age);
    if (ppt === UNSET || (assumed.has("ppt") && !ppts.includes(ppt))) {
      const p = defaultPpt(plan, term, age);
      if (p !== UNSET) {
        ppt = p;
        assumed.add("ppt");
      }
    }
  }
  if (line.targetPremium && line.targetPremium > 0 && term !== UNSET && ppt !== UNSET) {
    amount =
      plan.inputKind === "sumAssured"
        ? roundSA(amountForPremium(plan, line.targetPremium, age, term, ppt, who.gender, who.smoker, option))
        : line.targetPremium;
  }
  return { ...line, term, ppt, amount, option, mode: ppt === 1 ? "yearly" : line.mode, assumed: [...assumed] };
}

/** Ready to price: life assured's age known, a term and paying term, and an amount. */
export function ready(plan: Plan, line: PolicyLine, client: Client): boolean {
  return !!lifeOf(plan, line, client) && line.term !== UNSET && line.ppt !== UNSET && line.amount > 0;
}

function rateDiffers(plan: Plan, line: PolicyLine, client: Client, vary: "gender" | "smoker"): boolean {
  if (plan.inputKind !== "sumAssured") return false;
  if (vary === "gender" && plan.gender) return false;
  const age = lifeOf(plan, line, client)?.age ?? Math.min(Math.max(35, plan.entryAge[0]), plan.entryAge[1]);
  const term = line.term !== UNSET && plan.terms(age).includes(line.term) ? line.term : defaultTerm(plan, age);
  if (term === UNSET) return false;
  const ppt = line.ppt !== UNSET && plan.ppts(term, age).includes(line.ppt) ? line.ppt : defaultPpt(plan, term, age);
  if (ppt === UNSET) return false;
  const q = { age, term, ppt, amount: Math.max(line.amount, plan.minAmount, 1e5), option: line.option ?? plan.defaultOption };
  const a = plan.rate({ ...q, gender: "male", smoker: false });
  const b = vary === "gender" ? plan.rate({ ...q, gender: "female", smoker: false }) : plan.rate({ ...q, gender: "male", smoker: true });
  return Math.abs(a - b) > 1e-9;
}

export interface Needed {
  key: "client.age" | "client.gender" | "client.smoker" | "child.age" | "child.gender" | "amount";
  label: string;
  optionId?: string;
  lineId?: string;
}

/** Only the facts a premium in this quotation can't be worked out without. */
export function needed(client: Client, options: QuoteOption[]): Needed[] {
  const out: Needed[] = [];
  const has = (k: Needed["key"]) => out.some((n) => n.key === k);
  for (const o of options) {
    for (const l of o.lines) {
      const plan = PLAN_MAP.get(l.planId);
      if (!plan) continue;
      if (plan.insured === "child") {
        if (!l.child || l.child.age === null) out.push({ key: "child.age", label: `Child's age for ${plan.name}`, optionId: o.id, lineId: l.id });
        else if (!l.child.gender && rateDiffers(plan, l, client, "gender")) out.push({ key: "child.gender", label: `Child's gender for ${plan.name} (changes the premium)`, optionId: o.id, lineId: l.id });
      } else {
        if (client.age === null && !has("client.age")) out.push({ key: "client.age", label: "Client's age" });
        if (client.gender === null && !has("client.gender") && rateDiffers(plan, l, client, "gender")) out.push({ key: "client.gender", label: `Client's gender (changes the ${plan.name} premium)` });
        if (client.smoker === null && !has("client.smoker") && rateDiffers(plan, l, client, "smoker")) out.push({ key: "client.smoker", label: `Tobacco user? (changes the ${plan.name} premium)` });
      }
      if (!(l.amount > 0) && !(l.targetPremium && l.targetPremium > 0)) {
        const what = plan.inputKind === "sumAssured" ? "Sum assured" : plan.inputKind === "annualPremium" ? "Yearly premium" : "Purchase price";
        out.push({ key: "amount", label: `${what} for ${plan.name}`, optionId: o.id, lineId: l.id });
      }
    }
  }
  return out;
}

export interface ComputedQuote {
  /** Lines with defaults filled, by line id. */
  settled: Map<string, PolicyLine>;
  options: OptionResult[];
  needed: Needed[];
}

export function computeQuote(client: Client, options: QuoteOption[], s: CalcSettings = DEFAULT_SETTINGS): ComputedQuote {
  const settled = new Map<string, PolicyLine>();
  const settledOptions = options.map((o) => ({
    ...o,
    lines: o.lines.map((l) => {
      const plan = PLAN_MAP.get(l.planId);
      const x = plan ? settle(plan, l, client) : l;
      settled.set(l.id, x);
      return x;
    }),
  }));
  const results: OptionResult[] = [];
  for (const o of settledOptions) {
    const lines = o.lines.flatMap((l) => {
      const plan = PLAN_MAP.get(l.planId);
      if (!plan || !ready(plan, l, client)) return [];
      return [illustrate(plan, l, lifeOf(plan, l, client)!, s)];
    });
    if (!lines.length) continue;
    const age = client.age ?? lines[0].insuredAge;
    results.push(combine(o.id, o.name, lines, PLAN_MAP, age, s));
  }
  return { settled, options: results, needed: needed(client, settledOptions) };
}

function matchOption(plan: Plan, said: string | null): { option?: string; note?: string } {
  if (!said || !plan.options) return {};
  const key = said.replace(/^option\s*/i, "").trim().toLowerCase();
  const hit = plan.options.find((o) => o.id.toLowerCase() === key);
  return hit ? { option: hit.id } : { note: `${plan.name} has no option "${said}": options are ${plan.options.map((o) => o.id).join(", ")}` };
}

/** One policy line exactly as asked; nothing filled in yet except the mode. */
export function lineFrom(plan: Plan, r: LineRequest): { line: PolicyLine; notes: string[] } {
  const notes: string[] = [];
  const { option, note } = matchOption(plan, r.option);
  if (note) notes.push(note);
  let amount = 0;
  let targetPremium: number | null = null;
  if (plan.inputKind === "sumAssured") {
    amount = r.sumAssured ?? 0;
    if (!amount && r.premium) targetPremium = r.premium;
  } else if (plan.inputKind === "annualPremium") {
    amount = r.premium ?? r.sumAssured ?? 0;
  } else {
    amount = r.sumAssured ?? r.premium ?? 0;
  }
  const child = plan.insured === "child" ? { name: r.child?.name ?? "", age: r.child?.age ?? null, gender: r.child?.gender ?? null } : null;
  return {
    line: {
      id: uid(),
      planId: plan.id,
      amount: Math.max(0, Math.round(amount)),
      targetPremium,
      term: r.term ?? UNSET,
      ppt: r.ppt ?? UNSET,
      mode: r.mode ?? "yearly",
      premiumOverride: null,
      option,
      child,
      assumed: [],
    },
    notes,
  };
}

const CHANNEL_RANK = { agent: 0, both: 1, online: 2 } as const;

/** Where to look when the agent asks for options without naming a category: plans that give money back. */
const INVESTMENT: CategoryKey[] = ["savings", "market", "moneyback", "lifelong"];

/** Furthest a suggested plan's term may be from the term asked for. */
const TERM_SLACK = 3;

/**
 * Plans that can be quoted exactly as asked, when the agent asks for options instead of naming plans.
 * Every option returned can be priced as it stands: the paying term asked for (e.g. single premium)
 * is on offer, the term is the one asked for or the nearest within a few years, and the plan's limits
 * are met. Sorted by expected return when the agent asked for high returns.
 */
export function suggestOptions(sg: SuggestRequest, client: Client, s: CalcSettings = DEFAULT_SETTINGS): { options: QuoteOption[]; notes: string[] } {
  const cats: CategoryKey[] = sg.category ? [sg.category] : sg.child ? ["child"] : INVESTMENT;
  const count = Math.min(Math.max(sg.count ?? 3, 1), 5);
  const pool = PLANS.filter((p) => cats.includes(p.category)).sort(
    (a, b) =>
      cats.indexOf(a.category) - cats.indexOf(b.category) ||
      CHANNEL_RANK[a.sellingChannel] - CHANNEL_RANK[b.sellingChannel] ||
      Number(a.premiumConfidence !== "brochure") - Number(b.premiumConfidence !== "brochure"),
  );
  const fits: { option: QuoteOption; irr: number | null; ml: boolean; note?: string }[] = [];
  for (const plan of pool) {
    const gender = plan.insured === "child" ? sg.child?.gender ?? null : client.gender;
    // Plans for one gender only are suggested only when the client is known to be that gender.
    if (plan.gender && plan.gender !== gender) continue;
    const { line } = lineFrom(plan, {
      plan: plan.id, sumAssured: sg.sumAssured, premium: sg.premium, term: sg.term, ppt: sg.ppt, mode: sg.mode, option: null, child: sg.child,
    });
    const who = lifeOf(plan, line, client);
    let note: string | undefined;
    let irr: number | null = null;
    if (who) {
      if (who.age < plan.entryAge[0] || who.age > plan.entryAge[1]) continue;
      // Terms on which the paying term asked for is offered.
      const terms = plan.terms(who.age).filter((t) => sg.ppt === null || plan.ppts(t, who.age).includes(sg.ppt));
      if (!terms.length) continue;
      if (line.term !== UNSET && !terms.includes(line.term)) {
        const t = closest(terms, line.term);
        if (Math.abs(t - line.term) > TERM_SLACK) continue;
        note = `${plan.name} has no ${line.term}-year term: quoted for ${t} years.`;
        line.term = t;
      }
      const x = settle(plan, line, client);
      if (!ready(plan, x, client)) continue;
      if (eligibility(plan, who.age, x.term, x.ppt, x.amount, who.gender).some((w) => !isApproxNote(w))) continue;
      irr = illustrate(plan, x, who, s).irrProjected;
    }
    fits.push({ option: { id: uid(), name: plan.name, lines: [line] }, irr, ml: !!plan.benefits.ulip, note });
  }
  if (sg.sort === "return") fits.sort((a, b) => (b.irr ?? -1) - (a.irr ?? -1));
  const picked = fits.slice(0, count);
  const notes: string[] = [];
  if (!picked.length) notes.push("No plan fits these details. Try another term, amount or category.");
  else if (picked.length < count) notes.push(`Only ${picked.length} plan${picked.length > 1 ? "s" : ""} fit${picked.length > 1 ? "" : "s"} these details.`);
  if (sg.sort === "return" && picked.length > 1)
    notes.push(
      picked.some((p) => p.ml)
        ? "Sorted by expected return, highest first: with bonus for traditional plans, at 8% fund growth for market-linked ones. Market-linked plans guarantee nothing; at 4% fund growth they return less."
        : "Sorted by expected return, highest first. Expected returns include non-guaranteed bonus.",
    );
  for (const f of picked) if (f.note) notes.push(f.note);
  return { options: picked.map((f) => f.option), notes };
}

/** Turn a parsed request into a quotation. Keeps the current client when the request names no one. */
export function buildQuote(req: QuoteRequest, current: Client | null = null): BuiltQuote {
  const notes: string[] = [];
  const named = req.client.name || req.client.age !== null;
  const base = named || !current ? emptyClient() : current;
  const client: Client = {
    name: req.client.name ?? base.name,
    age: req.client.age ?? base.age,
    gender: req.client.gender ?? base.gender,
    smoker: req.client.smoker ?? base.smoker,
    phone: base.phone,
  };
  const options: QuoteOption[] = [];
  for (const o of req.options) {
    const lines: PolicyLine[] = [];
    for (const r of o.lines) {
      const plan = findPlan(r.plan);
      if (!plan) {
        if (r.plan) notes.push(`Couldn't find an LIC plan called "${r.plan}".`);
        continue;
      }
      const num = String(r.plan ?? "").match(/^\D*(\d{3})\D*$/)?.[1];
      if (num && OLD_NUMBERS[num] === plan.id) notes.push(`Plan ${num} is now ${plan.name} (${plan.planNo}).`);
      const x = lineFrom(plan, r);
      notes.push(...x.notes);
      lines.push(x.line);
    }
    if (lines.length) options.push({ id: uid(), name: o.name?.trim() || "", lines });
  }
  if (req.suggest) {
    const s = suggestOptions(req.suggest, client);
    options.push(...s.options);
    notes.push(...s.notes);
  }
  nameOptions(options);
  return { client, options, notes, question: req.question?.trim() ?? "" };
}

/** Name options that have none: the plan's name for one-plan options, else "Option A", "Option B". */
export function nameOptions(options: QuoteOption[]): void {
  let letter = 0;
  for (const o of options) {
    if (o.name) continue;
    if (options.length === 1) o.name = o.lines.map((l) => PLAN_MAP.get(l.planId)?.name ?? "").join(" + ");
    else if (o.lines.length === 1) o.name = PLAN_MAP.get(o.lines[0].planId)?.name ?? `Option ${LETTERS[letter++]}`;
    else o.name = `Option ${LETTERS[letter++]}`;
  }
}

/** A new line for a plan the agent picked by hand. */
export function newLine(plan: Plan): PolicyLine {
  return lineFrom(plan, { plan: plan.id, sumAssured: null, premium: null, term: null, ppt: null, mode: null, option: null, child: null }).line;
}
