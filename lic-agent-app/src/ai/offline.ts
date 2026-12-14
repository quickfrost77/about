// Works with no AI at all: a rule-based notes parser and template wording for advice and messages.

import { parseMoney, short } from "../lib/format";
import type { GoalKey } from "../engine/types";

const CITIES = ["Chennai", "Mumbai", "Delhi", "New Delhi", "Bengaluru", "Bangalore", "Hyderabad", "Kolkata", "Pune", "Ahmedabad", "Coimbatore", "Madurai", "Trichy", "Tiruchirappalli", "Salem", "Jaipur", "Lucknow", "Kochi", "Thiruvananthapuram", "Visakhapatnam", "Vijayawada", "Nagpur", "Indore", "Bhopal", "Surat", "Vadodara", "Patna", "Chandigarh", "Mysuru", "Mysore", "Noida", "Gurugram", "Gurgaon", "Thane", "Nashik", "Kanpur", "Ranchi", "Bhubaneswar", "Guwahati", "Puducherry", "Tirunelveli", "Vellore", "Erode", "Tiruppur", "Thanjavur"];

function moneyNear(t: string, re: RegExp): number | null {
  const m = t.match(re);
  return m ? parseMoney(m[1]) : null;
}

const MONEY = "((?:₹|rs\\.?|inr)?\\s*\\d[\\d,]*(?:\\.\\d+)?\\s*(?:crores?|cr|lakhs?|lacs?|lac|l|k|thousand)?)";

export function parseNotesOffline(notes: string): Record<string, unknown> {
  const t = " " + notes.replace(/\s+/g, " ") + " ";
  const lo = t.toLowerCase();
  const out: Record<string, unknown> = {};

  const name = t.match(/(?:name\s*[:\-]\s*|^\s*)(?:mr\.?|mrs\.?|ms\.?|shri|smt\.?)?\s*([A-Z][a-z]+(?:\s[A-Z][a-z]+){0,2})\s*,/);
  if (name) out.name = name[1];
  const age = lo.match(/(?:age[d]?\s*(?:is\s*)?|,\s*)(\d{2})\s*(?:years?|yrs?|y\/o|yo)?\b(?!\s*(?:lakh|l\b|k\b|cr))/);
  if (age) out.age = Number(age[1]);
  if (/\b(she|her|mrs|ms|smt|female|woman|lady)\b/.test(lo) && !/\b(he|his|mr|male|man)\b/.test(lo.replace(/\bwife\b.*?(\.|$)/, ""))) out.gender = "female";
  else if (/\b(he|his|mr|male|man|husband of)\b|\bwife\b/.test(lo)) out.gender = "male";
  if (/non[\s-]?smoker|does ?n[o']t smoke|no smoking/.test(lo)) out.smoker = false;
  else if (/\bsmok(er|es|ing)\b/.test(lo)) out.smoker = true;
  const city = CITIES.find((c) => lo.includes(" " + c.toLowerCase()));
  if (city) out.city = city;
  // Occupation: ignore sentences about the spouse, children or parents.
  const aboutClient = t.split(/[.;\n]/).filter((s) => !/\b(wife|husband|spouse|son|daughter|kids?|children|mother|father)\b/i.test(s)).join(". ") + ".";
  const occ = aboutClient.toLowerCase().match(/\b(?:works? as an?|is an?|occupation\s*[:\-])\s*([a-z ]{3,30}?)(?:\s+(?:in|at|with|and|earn)|[,.])/);
  if (occ) out.occupation = occ[1].trim().replace(/^\w/, (c) => c.toUpperCase());
  else {
    const o2 = aboutClient.match(/\b(software engineer|engineer|doctor|teacher|business(?:man|woman)?|government employee|farmer|shop owner|accountant|nurse|lawyer|manager|driver|self[- ]employed)\b/i);
    if (o2) out.occupation = o2[1].replace(/^\w/, (c) => c.toUpperCase());
  }

  // Income: yearly, or monthly ×12
  const incY = moneyNear(lo, new RegExp(`(?:earns?|income|salary|ctc|package)[^.\\d₹]{0,20}${MONEY}\\s*(?:a|per|\\/|p\\.?)?\\s*(?:year|annum|yr|pa)\\b`));
  const incM = moneyNear(lo, new RegExp(`(?:earns?|income|salary)[^.\\d₹]{0,20}${MONEY}\\s*(?:a|per|\\/|p\\.?)\\s*(?:month|mon|pm)\\b`));
  const incAny = moneyNear(lo, new RegExp(`(?:earns?|income|salary|ctc)[^.\\d₹]{0,20}${MONEY}`));
  if (incY) out.annualIncome = incY;
  else if (incM) out.annualIncome = incM * 12;
  else if (incAny) out.annualIncome = incAny >= 200000 ? incAny : incAny * 12;

  const bM = moneyNear(lo, new RegExp(`(?:pay|budget|invest|afford|spend|premium)[^.\\d₹]{0,25}${MONEY}\\s*(?:a|per|\\/|every|p\\.?)?\\s*(?:month|mon|pm)\\b`));
  const bY = moneyNear(lo, new RegExp(`(?:pay|budget|invest|afford|spend|premium)[^.\\d₹]{0,25}${MONEY}\\s*(?:a|per|\\/|every|p\\.?)?\\s*(?:year|annum|yr|pa)\\b`));
  if (bM) out.budgetAnnual = bM * 12;
  else if (bY) out.budgetAnnual = bY;

  const loan = moneyNear(lo, new RegExp(`(?:loans?|emi outstanding|mortgage)[^.\\d₹]{0,25}${MONEY}`)) ?? moneyNear(lo, new RegExp(`${MONEY}\\s*(?:home |car |personal |education )?loan`));
  if (loan) out.loans = loan;
  const cover = moneyNear(lo, new RegExp(`${MONEY}\\s*(?:term|life|existing)\\s*(?:plan|cover|policy|insurance)`)) ?? moneyNear(lo, new RegExp(`(?:term plan|term cover|life cover|existing cover|insured for)[^.\\d₹]{0,20}${MONEY}`));
  if (cover) out.existingCover = cover;
  const sav = moneyNear(lo, new RegExp(`${MONEY}\\s*(?:in\\s*)?(?:fds?|fixed deposits?|savings|mutual funds?|investments?|bank)`)) ?? moneyNear(lo, new RegExp(`(?:savings|fds?|invested)[^.\\d₹]{0,20}${MONEY}`));
  if (sav) out.savings = sav;

  const wife = lo.match(/\b(?:wife|spouse|husband)\b[^.]{0,25}?\b(\d{2})\b/);
  if (wife) out.spouseAge = Number(wife[1]);
  if (/\b(wife|spouse|husband)\b/.test(lo)) out.spouseWorking = /\b(wife|spouse|husband)\b[^.]{0,60}\b(works|working|job|employed|teacher|engineer|doctor|nurse|earns)\b/.test(lo) && !/homemaker|housewife|home maker/.test(lo);
  if (/homemaker|housewife|home maker/.test(lo)) out.spouseWorking = false;

  // Children: "Aarav 6 and Diya 2", "son 7", "two kids aged 5 and 2"
  const kids: { name: string | null; age: number; gender: string | null }[] = [];
  const named = [...t.matchAll(/\b([A-Z][a-z]{2,})\s*(?:\(|,)?\s*(?:age\s*)?(\d{1,2})\b(?!\s*(?:lakh|l\b|k\b|years? old wife))/g)];
  const kidZone = lo.search(/\b(kids?|children|son|daughter|child)\b/);
  if (kidZone >= 0) {
    for (const m of named) {
      const idx = m.index ?? 0;
      const ageN = Number(m[2]);
      if (idx >= kidZone - 5 && ageN < 25 && m[1] !== (out.name as string)?.split(" ")[0]) kids.push({ name: m[1], age: ageN, gender: null });
    }
    if (!kids.length) {
      for (const m of lo.matchAll(/\b(son|daughter)\b[^.\d]{0,10}(\d{1,2})/g)) kids.push({ name: null, age: Number(m[2]), gender: m[1] === "son" ? "male" : "female" });
    }
    if (!kids.length) {
      const aged = lo.match(/(?:kids?|children)[^.]{0,20}?aged?\s*([\d ,and&]+)/);
      if (aged) for (const a of aged[1].match(/\d{1,2}/g) ?? []) kids.push({ name: null, age: Number(a), gender: null });
    }
  }
  if (kids.length) out.children = kids.slice(0, 6);

  const goals = new Set<GoalKey>();
  if (/college|education|study|studies|school|higher studies/.test(lo)) goals.add("childEducation");
  if (/marriage|wedding/.test(lo)) goals.add("childMarriage");
  if (/retire|pension|old age/.test(lo)) goals.add("retirement");
  if (/tax|80c/.test(lo)) goals.add("taxSaving");
  if (/regular income|monthly income|yearly income|income for life/.test(lo)) goals.add("regularIncome");
  if (/wealth|grow (?:my|his|her) money|corpus|savings plan|save money/.test(lo)) goals.add("wealth");
  if (/cancer|critical illness|health|hospital/.test(lo)) goals.add("health");
  if (/legacy|heirs|leave (?:money|something)/.test(lo)) goals.add("legacy");
  if (/cover|protect|term plan|insurance for family|life insurance/.test(lo) || out.loans || kids.length) goals.add("protection");
  if (goals.size) out.goals = [...goals];

  if (/guaranteed|safe|no risk|fixed return|no market/.test(lo)) out.risk = "conservative";
  else if (/equity|stock|market[- ]linked|ulip|mutual fund|high return/.test(lo)) out.risk = "aggressive";
  const retire = lo.match(/(?:retire|pension)[^.\d]{0,20}(?:at|after|from)\s*(\d{2})/);
  if (retire) out.retireAge = Number(retire[1]);
  if (/short term|few years|pay for (?:5|6|7|8|10) years|limited pay/.test(lo)) out.pptPreference = "short";

  const missing: string[] = [];
  if (!out.age) missing.push("Client's age?");
  if (!out.annualIncome) missing.push("Annual income?");
  if (!out.budgetAnnual) missing.push("How much premium can they pay a month?");
  if (out.existingCover === undefined) missing.push("Existing life cover?");
  out.missing = missing;
  return out;
}

export interface Advice {
  headline: string;
  summary: string;
  recommendedComboId: string;
  comboPitches: { comboId: string; pitch: string; bestFor: string }[];
  ranking: string[];
  planNotes: { planId: string; why: string }[];
  talkingPoints: string[];
  objections: { question: string; answer: string }[];
  missingInfo: string[];
  source: "ai" | "engine";
}

export function cleanAdvice(raw: Record<string, unknown>, comboIds: string[], planIds: string[], fallback: Advice): Advice {
  const s = (v: unknown, max = 400) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const arr = (v: unknown) => (Array.isArray(v) ? v : []);
  const rec = s(raw.recommendedComboId, 40);
  const ranking = arr(raw.ranking).map((x) => s(x, 60)).filter((x) => planIds.includes(x)).slice(0, 5);
  const out: Advice = {
    headline: s(raw.headline, 120) || fallback.headline,
    summary: s(raw.summary, 700) || fallback.summary,
    recommendedComboId: comboIds.includes(rec) ? rec : fallback.recommendedComboId,
    comboPitches: arr(raw.comboPitches)
      .map((c) => ({ comboId: s((c as Record<string, unknown>).comboId, 40), pitch: s((c as Record<string, unknown>).pitch), bestFor: s((c as Record<string, unknown>).bestFor, 80) }))
      .filter((c) => comboIds.includes(c.comboId) && c.pitch),
    ranking: ranking.length ? ranking : fallback.ranking,
    planNotes: arr(raw.planNotes)
      .map((c) => ({ planId: s((c as Record<string, unknown>).planId, 60), why: s((c as Record<string, unknown>).why, 300) }))
      .filter((c) => planIds.includes(c.planId) && c.why),
    talkingPoints: arr(raw.talkingPoints).map((x) => s(x, 300)).filter(Boolean).slice(0, 6),
    objections: arr(raw.objections)
      .map((c) => ({ question: s((c as Record<string, unknown>).question, 200), answer: s((c as Record<string, unknown>).answer, 500) }))
      .filter((c) => c.question && c.answer)
      .slice(0, 4),
    missingInfo: arr(raw.missingInfo).map((x) => s(x, 200)).filter(Boolean).slice(0, 5),
    source: "ai",
  };
  if (!out.comboPitches.length) out.comboPitches = fallback.comboPitches;
  if (!out.talkingPoints.length) out.talkingPoints = fallback.talkingPoints;
  if (!out.objections.length) out.objections = fallback.objections;
  return out;
}

export function offlineMessage(opts: { clientName: string; agentName: string; agentPhone: string; packageName: string; facts: string[] }): string {
  const first = opts.clientName.split(" ")[0] || "there";
  return [
    `Namaste ${first} 🙏`,
    `I have prepared a plan proposal for your family: "${opts.packageName}".`,
    ...opts.facts.map((f) => `• ${f}`),
    `Projected bonus amounts are not guaranteed. The detailed PDF is attached.`,
    `Can we have a short call this week to go through it?`,
    `— ${opts.agentName || "Your LIC agent"}${opts.agentPhone ? `, ${opts.agentPhone}` : ""}`,
  ].join("\n");
}

export { short };
