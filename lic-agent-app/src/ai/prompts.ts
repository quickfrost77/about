// Prompts and output schemas shared by every AI route: the claude.ai artifact runtime
// and the server proxy (api/ai.ts). The server builds prompts from data here, so the
// endpoint can't be used as a general-purpose chat proxy.

import type { GoalKey } from "../engine/types";

export const GOAL_KEYS: GoalKey[] = ["protection", "childEducation", "childMarriage", "retirement", "wealth", "regularIncome", "taxSaving", "legacy", "health"];

const num = { anyOf: [{ type: "number" }, { type: "null" }] };
const str = { anyOf: [{ type: "string" }, { type: "null" }] };
const bool = { anyOf: [{ type: "boolean" }, { type: "null" }] };
const oneOf = (values: string[]) => ({ anyOf: [{ type: "string", enum: values }, { type: "null" }] });

export const PROFILE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "name", "age", "gender", "smoker", "city", "occupation", "annualIncome", "spouseAge", "spouseWorking", "children",
    "existingCover", "existingPolicies", "loans", "savings", "monthlyExpenses", "goals", "educationCost", "marriageCost",
    "retireAge", "retirementMonthly", "incomeMonthly", "risk", "budgetAnnual", "pptPreference", "notes", "missing",
  ],
  properties: {
    name: str,
    age: num,
    gender: oneOf(["male", "female"]),
    smoker: bool,
    city: str,
    occupation: str,
    annualIncome: num,
    spouseAge: num,
    spouseWorking: bool,
    children: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "age", "gender"],
        properties: { name: str, age: { type: "number" }, gender: oneOf(["male", "female"]) },
      },
    },
    existingCover: num,
    existingPolicies: str,
    loans: num,
    savings: num,
    monthlyExpenses: num,
    goals: { type: "array", items: { type: "string", enum: GOAL_KEYS } },
    educationCost: num,
    marriageCost: num,
    retireAge: num,
    retirementMonthly: num,
    incomeMonthly: num,
    risk: oneOf(["conservative", "moderate", "aggressive"]),
    budgetAnnual: num,
    pptPreference: oneOf(["short", "medium", "long", "any"]),
    notes: str,
    missing: { type: "array", items: { type: "string" } },
  },
} as const;

export function profilePrompt(notes: string, today: string): string {
  return `You help an LIC of India insurance agent fill in a client fact-find. Read the agent's notes and extract the client's details.

Rules:
- Money is in Indian rupees as plain numbers. Convert "12 lakh"/"12L" to 1200000, "1.5 cr" to 15000000, "8k" to 8000.
- annualIncome is yearly: a monthly salary of 1 lakh is 1200000.
- budgetAnnual is the premium the client can pay per year for all new policies: "8000 a month" is 96000.
- existingCover is the total life cover the client already has (term + other policies' sum assured).
- goals: pick only from ${GOAL_KEYS.join(", ")}. Add "protection" when the client has dependents or loans and asks for cover or is the earning member.
- educationCost / marriageCost are today's cost per child if mentioned; retirementMonthly is monthly income wanted in retirement in today's money.
- risk: "conservative" if they want only guaranteed/safe returns, "aggressive" if they want market/equity exposure, else "moderate" if they say so, else null.
- pptPreference: "short" if they want to pay premiums for few years (≤10), "long" if they prefer small premiums for many years.
- Use null for anything not stated or clearly implied. Never guess ages or amounts.
- notes: one or two short sentences with anything relevant that does not fit a field (health conditions, family situation).
- missing: up to 5 short questions the agent should still ask to give good advice (e.g. "Monthly premium budget?").
Today is ${today}.

Agent's notes:
"""
${notes.slice(0, 6000)}
"""

Reply with only the JSON object.`;
}

export interface AdviceInput {
  client: Record<string, unknown>;
  needs: Record<string, unknown>;
  candidates: { planId: string; name: string; category: string; score: number; reasons: string[]; cautions: string[]; config: string }[];
  combos: { comboId: string; name: string; plans: string[]; yearlyOutgo: string; lifeCover: string; totalPaid: string; expectedBack: string; guaranteedBack: string; goals: string[] }[];
}

export const ADVICE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["headline", "summary", "recommendedComboId", "comboPitches", "ranking", "planNotes", "talkingPoints", "objections", "missingInfo"],
  properties: {
    headline: { type: "string" },
    summary: { type: "string" },
    recommendedComboId: { type: "string" },
    comboPitches: {
      type: "array",
      items: { type: "object", additionalProperties: false, required: ["comboId", "pitch", "bestFor"], properties: { comboId: { type: "string" }, pitch: { type: "string" }, bestFor: { type: "string" } } },
    },
    ranking: { type: "array", items: { type: "string" } },
    planNotes: {
      type: "array",
      items: { type: "object", additionalProperties: false, required: ["planId", "why"], properties: { planId: { type: "string" }, why: { type: "string" } } },
    },
    talkingPoints: { type: "array", items: { type: "string" } },
    objections: {
      type: "array",
      items: { type: "object", additionalProperties: false, required: ["question", "answer"], properties: { question: { type: "string" }, answer: { type: "string" } } },
    },
    missingInfo: { type: "array", items: { type: "string" } },
  },
} as const;

export function advicePrompt(input: AdviceInput): string {
  return `You are a senior LIC of India financial advisor coaching an agent. A plan engine has already analysed the client, scored LIC plans and built packages (combinations of policies) with premiums and benefit projections. Your job: pick the best package, explain the choice, and prepare the agent for the conversation.

Hard rules:
- Use ONLY the plans, packages and numbers given below. Never invent plans, premiums, bonus rates or returns. Quote figures exactly as given.
- recommendedComboId must be one of: ${input.combos.map((c) => c.comboId).join(", ") || "(none)"}.
- ranking: up to 5 planIds from the candidates, best first. planNotes: one per ranked plan, one sentence on why it fits THIS client (age, family, goal, budget).
- Bonus-based and projected amounts are not guaranteed: say "expected" for them, "guaranteed" only for guaranteed amounts.
- headline: one line, at most 90 characters, client-facing. summary: 2-3 plain sentences to the client about their situation and the recommended package.
- comboPitches: one per package, 1-2 client-facing sentences each, plus bestFor (a few words).
- talkingPoints: 3-5 short points for the agent (not the client). objections: 2-3 likely client objections with honest answers.
- missingInfo: questions the agent should still ask, if any.
- Plain Indian English. Short forms like ₹12.5 L and ₹1.2 Cr are fine. No markdown.

Client:
${JSON.stringify(input.client)}

Needs analysis:
${JSON.stringify(input.needs)}

Candidate plans (engine score 0-100):
${input.candidates.map((c) => `- ${c.planId} | ${c.name} | ${c.category} | score ${c.score} | ${c.config} | why: ${c.reasons.join("; ")}${c.cautions.length ? ` | cautions: ${c.cautions.join("; ")}` : ""}`).join("\n")}

Packages:
${input.combos.map((c) => `- ${c.comboId} "${c.name}": ${c.plans.join(" + ")} | pays ${c.yearlyOutgo}/yr | life cover ${c.lifeCover} | total paid ${c.totalPaid} | guaranteed back ${c.guaranteedBack} | expected back ${c.expectedBack} | goals: ${c.goals.join(", ")}`).join("\n")}

Reply with only the JSON object.`;
}

export const LANGUAGES = ["English", "Hindi", "Tamil", "Telugu", "Kannada", "Malayalam", "Marathi", "Gujarati", "Bengali"] as const;

export interface MessageInput {
  language: string;
  clientName: string;
  agentName: string;
  agentPhone: string;
  packageName: string;
  facts: string[];
}

export function messagePrompt(m: MessageInput): string {
  return `Write a short WhatsApp message from an LIC agent to their client, in ${m.language}${m.language === "English" ? "" : " (use the native script; keep plan names, ₹ amounts and numbers as given)"}.

- Greet ${m.clientName || "the client"} by name, warm and respectful, no pressure.
- Say you have prepared a plan proposal: "${m.packageName}".
- Mention these facts, exactly as given, as 3-5 short lines with a simple bullet (•):
${m.facts.map((f) => "  " + f).join("\n")}
- Say projected amounts are not guaranteed, and the detailed PDF is attached.
- Invite them to a short call to discuss. Sign off as ${m.agentName || "your LIC agent"}${m.agentPhone ? `, ${m.agentPhone}` : ""}.
- At most 110 words. Plain text, no markdown, at most two emoji.

Reply with only the message text.`;
}
