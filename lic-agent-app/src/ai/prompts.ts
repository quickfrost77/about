// Prompts and output schemas shared by every AI route: the claude.ai artifact runtime
// and the server function (api/ai.ts). The server builds prompts from data here, so the
// endpoint can't be used as a general-purpose chat proxy.
//
// The AI is a quotation assistant, not an adviser: it reads what the agent asked for,
// and answers a question only when the agent asked one, from the app's own figures.

import { PLANS } from "../engine/catalog";
import type { CategoryKey, Gender, Mode } from "../engine/types";
import type { QuoteRequest } from "../engine/quote";

const CATEGORIES: CategoryKey[] = ["protection", "savings", "child", "moneyback", "lifelong", "pension", "market", "health"];
const MODES: Mode[] = ["yearly", "half-yearly", "quarterly", "monthly"];

const num = { anyOf: [{ type: "number" }, { type: "null" }] };
const str = { anyOf: [{ type: "string" }, { type: "null" }] };
const bool = { anyOf: [{ type: "boolean" }, { type: "null" }] };
const oneOf = (values: string[]) => ({ anyOf: [{ type: "string", enum: values }, { type: "null" }] });
const obj = (properties: Record<string, unknown>) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });
const child = { anyOf: [obj({ name: str, age: num, gender: oneOf(["male", "female"]) }), { type: "null" }] };

export const REQUEST_SCHEMA = obj({
  client: obj({ name: str, age: num, gender: oneOf(["male", "female"]), smoker: bool }),
  options: {
    type: "array",
    items: obj({
      name: str,
      lines: {
        type: "array",
        items: obj({ plan: { type: "string" }, sumAssured: num, premium: num, term: num, ppt: num, mode: oneOf(MODES), option: str, child }),
      },
    }),
  },
  suggest: { anyOf: [obj({ category: oneOf(CATEGORIES), premium: num, sumAssured: num, term: num, ppt: num, mode: oneOf(MODES), count: num, child, sort: oneOf(["return"]) }), { type: "null" }] },
  question: str,
});

const planList = () =>
  PLANS.map((p) => `${p.id} | ${p.name} | plan ${p.planNo} | ${p.category} | ${p.insured === "child" ? "on a child's life" : "on the client's life"} | amount = ${p.inputKind === "sumAssured" ? "sum assured" : p.inputKind === "annualPremium" ? "yearly premium" : "purchase price"}${p.options ? ` | options: ${p.options.map((o) => o.id).join(", ")}` : ""}`).join("\n");

export interface CurrentQuote {
  client: string;
  plans: string[];
}

export function requestPrompt(text: string, today: string, current: CurrentQuote | null): string {
  return `You turn an LIC of India agent's request into a quotation request for a premium calculator. You are a quotation maker, not a financial adviser: capture exactly what the agent asked for and nothing more.

Rules:
- options: the policies to quote. Plans quoted together (with "and", "+", "plus", "along with") go in ONE option. When the agent wants to compare alternatives ("compare", "or", "vs", "which is better"), put each alternative in its own option. Details said once for a comparison ("compare Labh and Lakshya, 10 lakh 21 years") apply to each alternative.
- plan: the id from the plan list below. Old plan numbers: 914→new-endowment, 915→new-jeevan-anand, 917→single-premium-endowment, 920→new-money-back-20, 921→new-money-back-25, 932→children-money-back, 933→jeevan-lakshya, 934→jeevan-tarun, 936→jeevan-labh, 945→jeevan-umang, 948→bima-shree. If the plan isn't in the list, write its name as the agent said it.
- Never add a plan the agent didn't name. When the agent names no plan, they want options: use suggest with the details they gave ("suggest a child plan", "which pension plan for 10 lakh", "43 male, one time 5L, returns in 15 years") and leave options empty. When they name plans, use options and leave suggest null.
- suggest.category: only if the agent named a kind of plan (term plan → protection, child plan → child, pension → pension, money back → moneyback, ULIP/market → market, endowment/guaranteed savings → savings, lifelong income → lifelong, cancer/health → health). "Returns", "investment" or "maturity" alone name no kind: category null, and the app looks across all savings-type plans.
- suggest.sort: "return" when the agent asks for high, maximum or best returns; otherwise null.
- One-time payment: "one time", "lump sum", "single premium", "pay once" mean ppt 1, and the amount said with it is the premium paid once (premium = that amount), not a sum assured.
- Money in rupees as plain numbers: "10 lakh"/"10L" = 1000000, "1 cr" = 10000000, "50k" = 50000.
- sumAssured: the sum assured (or purchase price / premium amount for plans whose amount is not a sum assured, as the list says). premium: what the client wants to pay PER YEAR when they give a premium instead of a sum assured ("5000 a month" = 60000, and mode monthly), or the one-time amount for a single premium. An amount the client will pay or invest ("budget", "invest", "one time 5L") is a premium; an amount of cover is a sum assured.
- term and ppt in years. "21/15" means term 21, premium paying term 15. "Single premium" = ppt 1. "Till age 60" = term 60 minus the life assured's age. "Returns in 15 years" or "maturity after 15 years" = term 15.
- mode only if said. option only if the agent named a plan option (e.g. "option C").
- child: for plans on a child's life, the child's name, age and gender if given.
- client: the person the quotation is for (the proposer / life assured). Only what was said: null for anything not stated. Never guess ages, gender or amounts.
- question: if the agent also asked a question (e.g. "which gives more maturity?"), copy it word for word; otherwise null.
${current ? `\nThe agent is working on a quotation for ${current.client} with ${current.plans.join(", ") || "no plans yet"}. If the new request names no client, leave client fields null: the app keeps the current client.\n` : ""}
Today is ${today}.

Plans (id | name | plan number | category | life assured | amount | options):
${planList()}

Agent's request:
"""
${text.slice(0, 4000)}
"""

Reply with only the JSON object.`;
}

const clampNum = (v: unknown, lo: number, hi: number): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(/[^\d.]/g, "")) : NaN;
  return Number.isFinite(n) && n >= lo && n <= hi ? n : null;
};
const asGender = (v: unknown): Gender | null => (v === "male" || v === "female" ? v : null);
const asMode = (v: unknown): Mode | null => (MODES.includes(v as Mode) ? (v as Mode) : null);
const asStr = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, 80) : null);
const asChild = (v: unknown) => {
  if (!v || typeof v !== "object") return null;
  const c = v as Record<string, unknown>;
  return { name: asStr(c.name) ?? "", age: clampNum(c.age, 0, 25), gender: asGender(c.gender) };
};

/** Check the AI's answer field by field: anything malformed becomes "not given". */
export function cleanRequest(raw: unknown): QuoteRequest {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, any>;
  const c = (r.client ?? {}) as Record<string, unknown>;
  const line = (l: Record<string, unknown>) => ({
    plan: asStr(l.plan),
    sumAssured: clampNum(l.sumAssured, 1, 1e10),
    premium: clampNum(l.premium, 1, 1e9),
    term: clampNum(l.term, 0, 100),
    ppt: clampNum(l.ppt, 1, 100),
    mode: asMode(l.mode),
    option: asStr(l.option),
    child: asChild(l.child),
  });
  const options = Array.isArray(r.options)
    ? r.options.slice(0, 8).map((o: Record<string, unknown>) => ({
        name: asStr(o?.name),
        lines: Array.isArray(o?.lines) ? (o.lines as Record<string, unknown>[]).slice(0, 10).map(line).filter((l) => l.plan) : [],
      })).filter((o: { lines: unknown[] }) => o.lines.length)
    : [];
  const s = r.suggest && typeof r.suggest === "object" ? (r.suggest as Record<string, unknown>) : null;
  return {
    client: { name: asStr(c.name), age: clampNum(c.age, 0, 100), gender: asGender(c.gender), smoker: typeof c.smoker === "boolean" ? c.smoker : null },
    options,
    suggest: s
      ? {
          category: CATEGORIES.includes(s.category as CategoryKey) ? (s.category as CategoryKey) : null,
          premium: clampNum(s.premium, 1, 1e9),
          sumAssured: clampNum(s.sumAssured, 1, 1e10),
          term: clampNum(s.term, 0, 100),
          ppt: clampNum(s.ppt, 1, 100),
          mode: asMode(s.mode),
          count: clampNum(s.count, 1, 5),
          child: asChild(s.child),
          sort: s.sort === "return" ? "return" : null,
        }
      : null,
    question: asStr(r.question) ? String(r.question).trim().slice(0, 300) : null,
  };
}

export interface AnswerInput {
  question: string;
  /** The quotation's own figures, one line per fact. */
  facts: string[];
}

export function answerPrompt(a: AnswerInput): string {
  return `An LIC agent made a quotation with a premium calculator and asked a question about it. Answer exactly that question for the agent.

Rules:
- Use ONLY the figures below. Never invent premiums, bonus rates, returns or plan features.
- Answer only what was asked, in at most 3 short sentences. No sales advice, no recommendations beyond the question, no disclaimers unless the answer depends on non-guaranteed bonus (then say "expected").
- If the figures can't answer it, say what is missing in one sentence.
- Plain Indian English; ₹12.5 L and ₹1.2 Cr short forms are fine. No markdown.

Quotation:
${a.facts.join("\n")}

Agent's question: ${a.question.slice(0, 300)}`;
}

export const LANGUAGES = ["English", "Hindi", "Tamil", "Telugu", "Kannada", "Malayalam", "Marathi", "Gujarati", "Bengali"] as const;

export interface MessageInput {
  language: string;
  clientName: string;
  agentName: string;
  agentPhone: string;
  title: string;
  facts: string[];
}

export function messagePrompt(m: MessageInput): string {
  return `Write a short WhatsApp message from an LIC agent to their client, in ${m.language}${m.language === "English" ? "" : " (use the native script; keep plan names, ₹ amounts and numbers as given)"}, sending the quotation they asked for.

- Greet ${m.clientName || "the client"} by name, warm and respectful.
- Say this is the quotation for: ${m.title}.
- Give these figures exactly as given, as short lines with a simple bullet (•):
${m.facts.map((f) => "  " + f).join("\n")}
- Say bonus amounts are projections, not guaranteed, and the PDF is attached.
- No sales pitch, no advice. Sign off as ${m.agentName || "your LIC agent"}${m.agentPhone ? `, ${m.agentPhone}` : ""}.
- At most 90 words. Plain text, no markdown, at most one emoji.

Reply with only the message text.`;
}
