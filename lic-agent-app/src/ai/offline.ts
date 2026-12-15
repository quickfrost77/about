// Built-in reader for the agent's request, used when no AI is connected.
// It reads plain agent shorthand ("Ramesh 34 M, Jeevan Anand 10L 21/21 and Tech Term 1 Cr till 60,
// monthly") into the same request the AI produces. It never adds plans the agent didn't name;
// when no plan is named, it asks for options that fit the details given.

import type { CategoryKey, ChildLife, Gender, Mode } from "../engine/types";
import type { LineRequest, QuoteRequest, SuggestRequest } from "../engine/quote";
import { mentions, type Mention } from "../engine/match";
import { PLAN_MAP } from "../engine/catalog";
import { short } from "../lib/format";

const UNIT = "(crores?|cr|lakhs?|lacs?|lac|l|k|thousand)";

function rupees(num: string, unit = ""): number {
  const v = parseFloat(num.replace(/,/g, ""));
  const u = unit.toLowerCase();
  if (/^c/.test(u)) return Math.round(v * 1e7);
  if (/^l/.test(u)) return Math.round(v * 1e5);
  if (u === "k" || u === "thousand") return Math.round(v * 1e3);
  return Math.round(v);
}

interface Fact {
  at: number;
  kind: "sa" | "premium" | "term" | "ppt" | "toAge" | "mode" | "option";
  value: number | string;
  monthly?: boolean;
}

/** Blank out a span so later patterns don't read it again; keeps positions. */
const mask = (t: string, a: number, b: number) => t.slice(0, a) + " ".repeat(Math.max(0, b - a)) + t.slice(b);

const STOP = new Set(
  "quote quotation qtn need make prepare please for client name mr mrs ms miss shri smt dr lic jeevan bima new tech term plan plans policy compare suggest best which what child children son daughter pension money back male female single premium the a an my his her their and with plus or vs sum assured age aged years yrs old monthly yearly quarterly half non smoker tobacco hi hello sir madam option amritbaal siip umang utsav anand labh lakshya tarun akshay shanti saral yuva digi nivesh index platinum shree jyoti cover cancer endowment give get send share show create calculate can what which how pls kindly dear hi hello lakh lakhs crore crores is of who has wants needs"
    .split(" "),
);

function findName(text: string): { name: string | null; gender: Gender | null } {
  const title = "(?:([Mm]r|[Ss]hri|[Ss]ri|[Mm]rs|[Mm]s|[Mm]iss|[Ss]mt|[Kk]umari)\\.?\\s+)";
  const tries = [
    new RegExp(`\\b(?:client(?:'s)?\\s*name|name)\\s*(?:is|:|-)?\\s*${title}?([A-Z][a-zA-Z]+(?:\\s+[A-Z][a-zA-Z]+){0,2})`),
    // On a child plan the proposer (father, mother) is the client: "Father Suresh 38"
    new RegExp(`\\b(?:[Ff]ather|[Mm]other|[Dd]ad|[Mm]om|[Pp]arent|[Pp]roposer|[Gg]uardian)(?:'s)?\\s*(?:name)?\\s*(?:is|:|-)?\\s*${title}?([A-Z][a-zA-Z]+(?:\\s+[A-Z][a-zA-Z]+){0,2})`),
    new RegExp(`\\b(?:for|client)\\s+${title}?([A-Z][a-zA-Z]+(?:\\s+[A-Z][a-zA-Z]+){0,2})`),
    new RegExp(`^\\s*(?:(?:[Qq]uote|[Qq]uotation|[Qq]tn)\\s*(?:for)?\\s*:?\\s*)?${title}?([A-Z][a-zA-Z]+(?:\\s+[A-Z][a-zA-Z]+){0,2})(?=\\s*[,(:-]?\\s*(?:\\d{1,2}\\b|(?:[Mm]ale|[Ff]emale|M|F)\\b|[Aa]ged?\\b))`),
  ];
  for (const re of tries) {
    const m = text.match(re);
    if (!m) continue;
    const words: string[] = [];
    for (const w of m[2].split(/\s+/)) {
      if (STOP.has(w.toLowerCase())) break;
      words.push(w);
    }
    if (!words.length) continue;
    const t = (m[1] || "").toLowerCase();
    const gender: Gender | null = !t ? null : /^(mr|shri|sri)$/.test(t) ? "male" : "female";
    return { name: words.join(" "), gender };
  }
  return { name: null, gender: null };
}

interface ChildHit {
  child: ChildLife;
  at: number;
}

function findChildren(text: string): { children: ChildHit[]; text: string } {
  const kids: ChildHit[] = [];
  const kidWord = "(daughter|son|child|kid|baby|girl|boy|grandson|granddaughter|newborn|infant)";
  const genderOf = (w: string): Gender | null => (/daughter|girl/.test(w) ? "female" : /son|boy/.test(w) ? "male" : null);
  // "Diya, 3 year old daughter"
  const named = new RegExp(`\\b([A-Za-z]+)\\s*,?\\s*(?:an?\\s+)?(\\d{1,2})\\s*(?:-\\s*)?(?:years?|yrs?|y)\\s*(?:-\\s*)?(?:old\\s+)?${kidWord}\\b`, "gi");
  for (const m of text.matchAll(named)) {
    if (!/^[A-Z]/.test(m[1]) || STOP.has(m[1].toLowerCase()) || mentions(m[1]).length) continue;
    const at = m.index ?? 0;
    kids.push({ child: { name: m[1], age: Number(m[2]), gender: genderOf(m[3].toLowerCase()) }, at });
    text = mask(text, at, at + m[0].length);
  }
  // "a 4 year old daughter", "5 yr girl"
  const before = new RegExp(`\\b(\\d{1,2})\\s*(?:-\\s*)?(?:years?|yrs?|y)\\s*(?:-\\s*)?(?:old\\s+)?${kidWord}\\b`, "gi");
  for (const m of text.matchAll(before)) {
    const at = m.index ?? 0;
    kids.push({ child: { name: "", age: Number(m[1]), gender: genderOf(m[2].toLowerCase()) }, at });
    text = mask(text, at, at + m[0].length);
  }
  // "daughter Diya aged 4", "son, 6 years", "child (3)"
  const after = new RegExp(`\\b${kidWord}\\b(?:\\s*(?:named|name)?\\s*([A-Z][a-z]+))?`, "gi");
  for (const m of text.matchAll(after)) {
    const at = m.index ?? 0;
    const word = m[1].toLowerCase();
    const rest = text.slice(at + m[0].length, at + m[0].length + 28);
    const stop = rest.search(/[.;\n]/);
    const window = stop >= 0 ? rest.slice(0, stop) : rest;
    const a = window.match(/^(?:[\s,:-]*(?:is|of)?\s*)(?:aged?\s*|age\s*(?:is|:|-)?\s*)?(\d{1,2})\s*(?:years?|yrs?|y\b|months?)?\s*(?:old)?|^\s*\(\s*(\d{1,2})\s*\)/i);
    const isMonths = !!a && /months?/i.test(a[0]);
    const age = word === "newborn" || word === "infant" ? 0 : a ? (isMonths ? 0 : Number(a[1] ?? a[2])) : null;
    const name = m[2] && /^[A-Z]/.test(m[2]) && !STOP.has(m[2].toLowerCase()) ? m[2] : "";
    if (age === null && !name && kids.some((k) => Math.abs(k.at - at) < 40)) continue;
    kids.push({ child: { name, age, gender: genderOf(word) }, at });
    text = mask(text, at, at + m[0].length + (a ? (a.index ?? 0) + a[0].length : 0));
  }
  kids.sort((x, y) => x.at - y.at);
  return { children: kids, text };
}

function findClient(text: string): { age: number | null; gender: Gender | null; smoker: boolean | null; text: string } {
  let age: number | null = null;
  let gender: Gender | null = null;
  const take = (re: RegExp, g?: (m: RegExpMatchArray) => Gender | null, group = 1) => {
    if (age !== null) return;
    const m = text.match(re);
    if (!m) return;
    age = Number(m[group]);
    if (g) gender = gender ?? g(m);
    const at = m.index ?? 0;
    text = mask(text, at, at + m[0].length);
  };
  const sex = (w: string): Gender => (/^(f|female|woman|lady|girl)$/i.test(w) ? "female" : "male");
  take(/\b(\d{1,2})\s*(m|f|male|female|man|woman|lady|gents)\b/i, (m) => sex(m[2]));
  take(/\b(father|mother|dad|mom|parent|proposer|husband|wife)\s*(?:is\s+|name\s+)?(?:[A-Z][a-z]+\s*)?[,(]?\s*(?:aged?\s*)?(\d{2})\b(?!\s*(?:lakhs?|lacs?|l\b|k\b|cr|crores?|thousand|%))/i, (m) => (/father|dad|husband/i.test(m[1]) ? "male" : /mother|mom|wife/i.test(m[1]) ? "female" : null), 2);
  take(/\b(?:age|aged)\s*(?:is|:|-|of)?\s*(\d{1,2})\b(?:\s*(?:years?|yrs?))?(?:\s*old)?/i);
  take(/\b(\d{1,2})\s*(?:-\s*)?(?:years?|yrs?|y)\s*(?:-\s*)?(?:old|of age)\b/i);
  take(/\b(\d{1,2})\s*(?:y\/o|yo)\b/i);
  // "Ramesh, 34, ..." / "Ramesh 34 ..." / "Ramesh (34)" at the start
  take(/^\s*(?:(?:[Qq]uote|[Qq]uotation|[Qq]tn)\s*(?:for)?\s*:?\s*)?(?:(?:[Mm]r|[Ss]hri|[Ss]ri|[Mm]rs|[Mm]s|[Mm]iss|[Ss]mt)\.?\s+)?[A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){0,2}\s*[,(]?\s*(\d{1,2})\b(?!\s*(?:years?|yrs?|lakhs?|lacs?|l\b|k\b|cr|crores?|thousand|\/|%))/);
  if (age !== null && (age < 0 || age > 99)) age = null;
  if (!gender) {
    if (/\b(male|man|gents|gentleman|husband|father)\b/i.test(text)) gender = "male";
    else if (/\b(female|woman|lady|housewife|homemaker|wife|mother)\b/i.test(text)) gender = "female";
  }
  let smoker: boolean | null = null;
  if (/\b(non[\s-]?smoker|non[\s-]?smoking|no\s+(?:smoking|tobacco)|doesn'?t\s+smoke|does\s+not\s+smoke|non[\s-]?tobacco|tobacco[\s-]?free)\b/i.test(text)) smoker = false;
  else if (/\b(smoker|smokes|smoking|tobacco\s+user|uses\s+tobacco|chews\s+tobacco)\b/i.test(text)) smoker = true;
  return { age, gender, smoker, text };
}

export function findFacts(text: string): Fact[] {
  const facts: Fact[] = [];
  let t = text;
  const add = (re: RegExp, fn: (m: RegExpMatchArray) => Fact | Fact[] | null) => {
    for (const m of t.matchAll(re)) {
      const f = fn(m);
      if (!f) continue;
      facts.push(...(Array.isArray(f) ? f : [f]));
      const at = m.index ?? 0;
      t = mask(t, at, at + m[0].length);
    }
  };
  // paying term first, so "pay 10 years" isn't read as the policy term
  // "single premium", "one time 5L", "lump sum 5 lakh", "pay once"
  add(/\b(?:single\s+(?:premium|pay(?:ment)?|investment)|one[\s-]?time(?:\s+(?:premium|payment|investment|pay))?|onetime|(?<=\d[^\d]{0,14})lump[\s-]?sum|lump[\s-]?sum(?=[^\d]{0,14}\d)|pay(?:ing)?\s+once|paid\s+once|ek\s+baar)\b/gi, (m) => ({ at: m.index ?? 0, kind: "ppt", value: 1 }));
  add(/\b(?:ppt|premium\s+paying\s+term|premium\s+paying|paying\s+term|pay(?:ing)?\s+(?:premiums?\s+)?(?:for|only)?|limited\s+(?:pay|premium)\s*(?:of|for)?)\s*(?:of|for|is|:|-|=)?\s*(\d{1,2})\b\s*(?:years?|yrs?)?/gi, (m) => ({ at: m.index ?? 0, kind: "ppt", value: Number(m[1]) }));
  add(/\b(\d{1,2})\b\s*(?:years?|yrs?)?\s*(?:pay|ppt|premium\s+paying)\b/gi, (m) => ({ at: m.index ?? 0, kind: "ppt", value: Number(m[1]) }));
  // "21/15": term / paying term
  add(/\b(\d{1,2})\s*\/\s*(\d{1,2})\b(?!\s*\/)/g, (m) => {
    const a = Number(m[1]), b = Number(m[2]);
    if (b > a || a < 5) return null;
    return [{ at: m.index ?? 0, kind: "term", value: a }, { at: m.index ?? 0, kind: "ppt", value: b }];
  });
  add(/\b(?:till|until|upto|up\s+to|to)\s+(?:the\s+)?(age\s*(?:of\s*)?)?(\d{2})\b(?!\s*(?:lakhs?|lacs?|l\b|k\b|cr|crores?|thousand|%))(?:\s*(?:years?|yrs?))?(?:\s*(?:of\s+)?age)?/gi, (m) => {
    const n = Number(m[2]);
    if (!m[1] && !/age/i.test(m[0]) && n < 40) return null;
    return { at: m.index ?? 0, kind: "toAge", value: n };
  });
  add(/\b(?:term|tenure|policy\s+term|duration)\s*(?:of|is|:|-|=)?\s*(\d{1,2})\b\s*(?:years?|yrs?)?/gi, (m) => ({ at: m.index ?? 0, kind: "term", value: Number(m[1]) }));
  // money: before the bare "N years", so "10 lakh" isn't misread
  const money = new RegExp(`(?:₹|rs\\.?|inr)?\\s*\\b(\\d[\\d,]*(?:\\.\\d+)?)\\s*${UNIT}?\\b`, "gi");
  for (const m of t.matchAll(money)) {
    const at = (m.index ?? 0) + m[0].search(/\S/);
    const hasRupee = /₹|rs|inr/i.test(m[0].slice(0, 4));
    const value = rupees(m[1], m[2]);
    const endAt = (m.index ?? 0) + m[0].length;
    const after = text.slice(endAt, endAt + 24);
    if (!m[2] && !hasRupee && value < 1000) continue; // a bare small number is an age or a term
    if (/^\s*(?:years?|yrs?)\b/i.test(after)) continue;
    // Context from the text as written: "one time 5L" is masked in t once read as single premium.
    const before = text.slice(Math.max(0, at - 28), at);
    const perMonth = /^\s*(?:rs\.?|rupees)?\s*(?:(?:per|a|an|every|each|\/)\s*(?:month|mon|mo|m)\b|p\.?\s*m\.?(?![a-z])|monthly\b)/i.test(after);
    const perYear = /^\s*(?:rs\.?|rupees)?\s*(?:(?:per|a|an|every|each|\/)\s*(?:year|yr|annum|y)\b|p\.?\s*a\.?(?![a-z])|annually\b|yearly\b)/i.test(after);
    const premiumBefore = /\b(?:premium|prem|budget|pay(?:ing)?|invest(?:ing|ment)?|spend|afford|installment|instalment|deposit|one[\s-]?time|onetime|lump[\s-]?sum|single)\b[^\d]{0,14}$/i.test(before);
    const premiumAfter = /^\s*(?:one[\s-]?time|onetime|lump[\s-]?sum|single\s+(?:premium|pay)|once|invest)/i.test(after);
    const saBefore = /\b(?:sum\s+assured|sa|cover(?:age)?|risk|basic)\b[^\d]{0,10}$/i.test(before);
    const perYearSaid = perYear && /^\s*(?:rs\.?|rupees)?\s*(?:per|a|an|every|each|\/|p\.?\s*a)/i.test(after);
    const isPremium = !saBefore && (premiumBefore || premiumAfter || (perMonth && value <= 5e5) || perYearSaid || (perYear && value <= 2e5));
    if (isPremium) facts.push({ at, kind: "premium", value: perMonth ? value * 12 : value, monthly: perMonth });
    else facts.push({ at, kind: "sa", value });
    t = mask(t, m.index ?? 0, (m.index ?? 0) + m[0].length);
  }
  add(/\b(?:for\s+)?(\d{1,2})\s*(?:years?|yrs?)\b(?!\s*(?:old|of\s+age))/gi, (m) => ({ at: m.index ?? 0, kind: "term", value: Number(m[1]) }));
  add(/\b(monthly|month\s+mode|nach|ecs|quarterly|qly|qtly|half[\s-]?yearly|hly|semi[\s-]?annual(?:ly)?|yearly|annual(?:ly)?|yly)\b/gi, (m) => {
    const w = m[1].toLowerCase();
    const mode: Mode = /month|nach|ecs/.test(w) ? "monthly" : /quart|qly|qtly/.test(w) ? "quarterly" : /half|hly|semi/.test(w) ? "half-yearly" : "yearly";
    return { at: m.index ?? 0, kind: "mode", value: mode };
  });
  add(/\boption\s*[:-]?\s*([ivx]{1,3}|[a-z]|\d{1,2})\b/gi, (m) => ({ at: m.index ?? 0, kind: "option", value: m[1].toUpperCase() }));
  return facts.sort((a, b) => a.at - b.at);
}

const CATEGORY_WORDS: [CategoryKey, RegExp][] = [
  ["health", /\b(cancer|critical\s+illness|health)\b/i],
  ["pension", /\b(pension|retire(?:ment)?|annuity)\b/i],
  ["child", /\b(child(?:ren)?|kids?|son|daughter|baby|girl|boy|education|marriage)\b/i],
  ["moneyback", /\b(money\s*back|survival\s+benefit)\b/i],
  ["lifelong", /\b(life\s*long|whole\s+life|income\s+for\s+life|regular\s+income|lifetime\s+income)\b/i],
  ["market", /\b(ulip|market|equity|shares?|stocks?|mutual\s+fund|sip)\b/i],
  ["protection", /\b(term\s+(?:plan|insurance|cover|policy|assurance)|pure\s+(?:risk|protection|cover|term)|life\s+cover|protection)\b/i],
  ["savings", /\b(savings?|endowment|guaranteed)\b/i],
];

/** Words for "money back with growth" that name no one category: options come from every savings-type category. */
const INVEST_WORDS = /\b(returns?|invest(?:ment|ing)?|maturity|grow(?:th)?|wealth|tax\s+sav(?:ing|er)s?|fd|fixed\s+deposit)\b/i;
const HIGH_RETURN = /\b(?:high(?:er|est)?|max(?:imum)?|best|good|better|more|maximum)\s+(?:returns?|growth|maturity|interest)\b|\breturns?\s+(?:should\s+be\s+)?(?:high|max(?:imum)?|best)\b/i;

/** Plan aliases that are also category words. */
const GENERIC = new Set(["money back", "moneyback", "endowment"]);
const ASK_WORDS = /\b(suggest|recommend|best|which|good|options|(?:\d|two|three|four|five)\s+(?:[a-z-]+\s+){0,3}plans)\b/i;
const SUGGEST_WORDS = /\b(suggest|recommend|best|which\s+(?:plan|policy|one)|what\s+(?:plan|policy|plans)|options?\s+for|plans?\s+for|good\s+plan|show\s+(?:me\s+)?(?:plans|options))\b/i;
const COMPARE_WORDS = /\b(compare|comparison|vs\.?|versus|or|which\s+(?:one|is|plan)|better|difference|alternatives?)\b/i;

/** The agent's request as a structured quotation request. */
export function parseRequestOffline(input: string): QuoteRequest {
  const text = input.replace(/\s+/g, " ").trim();
  const kids = findChildren(text);
  // A child's name is not the client's: read the name again without the children in it.
  const childNames = new Set(kids.children.map((k) => k.child.name.toLowerCase()).filter(Boolean));
  let found = findName(text);
  if (found.name && childNames.has(found.name.split(" ")[0].toLowerCase())) found = findName(kids.text);
  const { name, gender: titleGender } = found;
  const client = findClient(kids.text);
  let ms: Mention[] = mentions(client.text);
  // "Suggest 3 money back plans": a category word, not the plan of that name.
  if (ms.length && ASK_WORDS.test(text) && ms.every((m) => GENERIC.has(m.said.toLowerCase().replace(/[^a-z]+/g, " ").trim()))) ms = [];
  let rest = client.text;
  for (const m of ms) rest = mask(rest, m.start, m.end);
  const facts = findFacts(rest);
  const sentenceBreak = (a: number, b: number) => /[.;\n?!]/.test(rest.slice(Math.min(a, b), Math.max(a, b)));

  const question = text.split(/(?<=[?.!])\s+/).filter((s) => s.includes("?")).join(" ") || null;
  const clientAge = client.age;

  const lines: (LineRequest & { _monthly?: boolean })[] = ms.map(() => ({ plan: null, sumAssured: null, premium: null, term: null, ppt: null, mode: null, option: null, child: null }));
  const leftovers: Fact[] = [];
  const toAge: (number | null)[] = ms.map(() => null);
  for (const f of facts) {
    let i = -1;
    for (let k = ms.length - 1; k >= 0; k--) if (ms[k].start <= f.at) { i = k; break; }
    if (i === -1 && ms.length && !sentenceBreak(f.at, ms[0].start)) i = 0;
    if (i === -1) { leftovers.push(f); continue; }
    const l = lines[i];
    if (f.kind === "sa" && l.sumAssured === null) l.sumAssured = f.value as number;
    else if (f.kind === "premium" && l.premium === null) { l.premium = f.value as number; if (f.monthly) l._monthly = true; }
    else if (f.kind === "term" && l.term === null) l.term = f.value as number;
    else if (f.kind === "ppt" && l.ppt === null) l.ppt = f.value as number;
    else if (f.kind === "toAge" && toAge[i] === null) toAge[i] = f.value as number;
    else if (f.kind === "mode" && l.mode === null) l.mode = f.value as Mode;
    else if (f.kind === "option" && l.option === null) l.option = String(f.value);
  }
  ms.forEach((m, i) => {
    const l = lines[i];
    l.plan = m.oldNumber ?? m.id;
    if (l._monthly && !l.mode) l.mode = "monthly";
    delete l._monthly;
  });

  // One mode said once applies to every plan ("…, all monthly").
  const modes = facts.filter((f) => f.kind === "mode");
  if (modes.length === 1) for (const l of lines) l.mode = l.mode ?? (modes[0].value as Mode);

  const comparing = ms.length > 1 && COMPARE_WORDS.test(text);
  if (comparing) {
    // "compare Labh and Lakshya, 10 lakh 21 years": details said once apply to each plan.
    for (const key of ["sumAssured", "premium", "term", "ppt"] as const) {
      const said = lines.find((l) => l[key] !== null)?.[key] ?? null;
      if (said !== null) for (const l of lines) if (l[key] === null && !(key === "sumAssured" && l.premium !== null) && !(key === "premium" && l.sumAssured !== null)) l[key] = said;
    }
    toAge.forEach((v, i) => { if (v === null) toAge[i] = toAge.find((x) => x !== null) ?? null; });
  }

  // Child plans insure the child named in the request.
  let kidIndex = 0;
  ms.forEach((m, i) => {
    if (PLAN_MAP.get(m.id)?.insured !== "child") return;
    const near = kids.children.length ? kids.children.reduce((b, k) => (Math.abs(k.at - m.start) < Math.abs(b.at - m.start) ? k : b)) : null;
    lines[i].child = near?.child ?? kids.children[kidIndex++]?.child ?? null;
  });

  // "till 60": term from the life assured's age.
  ms.forEach((_m, i) => {
    const target = toAge[i];
    if (target === null || lines[i].term !== null) return;
    const age = lines[i].child?.age ?? clientAge;
    if (age !== null && target > age) lines[i].term = target - age;
  });

  let suggest: SuggestRequest | null = null;
  // No plan named: the agent wants options for what they described.
  if (!ms.length && (SUGGEST_WORDS.test(text) || CATEGORY_WORDS.some(([, re]) => re.test(text)) || INVEST_WORDS.test(text) || kids.children.length || leftovers.length)) {
    const cat = CATEGORY_WORDS.find(([, re]) => re.test(text))?.[0] ?? (kids.children.length ? "child" : null);
    const get = (k: Fact["kind"]) => leftovers.find((f) => f.kind === k)?.value ?? null;
    const countWord = text.match(/\b(?:top\s+)?(\d|two|three|four|five)\s+(?:[a-z-]+\s+){0,3}(?:plans|options|policies)\b/i)?.[1]?.toLowerCase();
    const count = countWord ? ({ two: 2, three: 3, four: 4, five: 5 } as Record<string, number>)[countWord] ?? Number(countWord) : null;
    const monthly = leftovers.find((f) => f.kind === "premium")?.monthly;
    const target = get("toAge") as number | null;
    const child = cat === "child" ? kids.children[0]?.child ?? null : null;
    const age = child ? child.age : clientAge;
    suggest = {
      category: cat,
      premium: get("premium") as number | null,
      sumAssured: get("sa") as number | null,
      term: (get("term") as number | null) ?? (target !== null && age !== null && target > age ? target - age : null),
      ppt: get("ppt") as number | null,
      mode: (get("mode") as Mode | null) ?? (monthly ? "monthly" : null),
      count,
      child,
      sort: HIGH_RETURN.test(text) ? "return" : null,
    };
  }

  return {
    client: { name, age: clientAge, gender: client.gender ?? titleGender, smoker: client.smoker },
    options: ms.length ? (comparing ? lines.map((l) => ({ name: null, lines: [l] })) : [{ name: null, lines }]) : [],
    suggest,
    question,
  };
}

/** A short WhatsApp note for the quotation, in English. */
export function offlineMessage(opts: { clientName: string; agentName: string; agentPhone: string; title: string; facts: string[] }): string {
  const first = opts.clientName.split(" ")[0] || "";
  return [
    `Namaste${first ? " " + first : ""} 🙏`,
    `Here is the quotation for ${opts.title}:`,
    ...opts.facts.map((f) => `• ${f}`),
    `Bonus amounts are projections, not guaranteed. The detailed PDF is attached.`,
    `— ${opts.agentName || "Your LIC agent"}${opts.agentPhone ? `, ${opts.agentPhone}` : ""}`,
  ].join("\n");
}

export { short };
