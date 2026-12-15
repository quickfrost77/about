// Finds LIC plans named in an agent's words: by name, short name or plan number
// (including the numbers plans had before LIC's October 2024 revision).

import { PLANS, PLAN_MAP } from "./catalog";
import type { Plan } from "./plan";

/** Extra names agents use, mapped to catalog ids. Longest match wins. */
const ALIASES: [string, string][] = [
  ["tech term", "new-tech-term"],
  ["techterm", "new-tech-term"],
  ["yuva", "yuva-term"],
  ["digi term", "digi-term"],
  ["saral bima", "saral-jeevan-bima"],
  ["endowment", "new-endowment"],
  ["single premium endowment", "single-premium-endowment"],
  ["spe", "single-premium-endowment"],
  ["anand", "new-jeevan-anand"],
  ["labh", "jeevan-labh"],
  ["lakshya", "jeevan-lakshya"],
  ["nav jeevan", "nav-jeevan-shree"],
  ["bima jyoti", "new-bima-jyoti"],
  ["jyoti", "new-bima-jyoti"],
  ["umang", "jeevan-umang"],
  ["utsav", "jeevan-utsav"],
  ["money back 20", "new-money-back-20"],
  ["money back 25", "new-money-back-25"],
  ["moneyback 20", "new-money-back-20"],
  ["moneyback 25", "new-money-back-25"],
  ["20 year money back", "new-money-back-20"],
  ["25 year money back", "new-money-back-25"],
  ["money back", "new-money-back-20"],
  ["moneyback", "new-money-back-20"],
  ["platinum", "bima-platinum"],
  ["bima lakshmi", "bima-lakshmi"],
  ["lakshmi", "bima-lakshmi"],
  ["amrit baal", "amritbaal"],
  ["amritbal", "amritbaal"],
  ["children money back", "children-money-back"],
  ["childrens money back", "children-money-back"],
  ["child money back", "children-money-back"],
  ["tarun", "jeevan-tarun"],
  ["akshay", "jeevan-akshay-vii"],
  ["jeevan akshay", "jeevan-akshay-vii"],
  ["jeevan shanti", "new-jeevan-shanti"],
  ["shanti", "new-jeevan-shanti"],
  ["pension plus", "new-pension-plus"],
  ["cancer cover", "new-cancer-cover"],
  ["cancer", "new-cancer-cover"],
  ["kavach", "bima-kavach"],
  ["raksha", "jeevan-raksha"],
  ["nivesh", "nivesh-plus"],
];

/** Plan numbers before the October 2024 revision, still used by agents and clients. */
export const OLD_NUMBERS: Record<string, string> = {
  "914": "new-endowment",
  "915": "new-jeevan-anand",
  "917": "single-premium-endowment",
  "920": "new-money-back-20",
  "921": "new-money-back-25",
  "932": "children-money-back",
  "933": "jeevan-lakshya",
  "934": "jeevan-tarun",
  "936": "jeevan-labh",
  "945": "jeevan-umang",
  "948": "bima-shree",
};

const norm = (t: string) =>
  ` ${t.toLowerCase().replace(/[’']/g, "").replace(/[–—-]/g, " ").replace(/[^a-z0-9.]+/g, " ").replace(/\s+/g, " ").trim()} `;

interface Name {
  key: string;
  id: string;
}

const NAMES: Name[] = (() => {
  const out = new Map<string, string>();
  for (const p of PLANS) {
    const n = norm(p.name).trim();
    out.set(n, p.id);
    out.set(n.replace(/^new /, ""), p.id);
    out.set(n.replace(/ plan$/, ""), p.id);
    out.set(n.replace(/^lics? /, ""), p.id);
  }
  for (const [k, id] of ALIASES) if (!out.has(k)) out.set(k, id);
  return [...out.entries()].map(([key, id]) => ({ key, id })).sort((a, b) => b.key.length - a.key.length);
})();

/** One plan for a name, plan number or id, or null. */
export function findPlan(text: string | null | undefined): Plan | null {
  if (!text) return null;
  const t = String(text).trim();
  if (PLAN_MAP.has(t)) return PLAN_MAP.get(t)!;
  const num = t.match(/\b(\d{3})\b/)?.[1];
  if (num) {
    const byNo = PLANS.find((p) => p.planNo === num) ?? (OLD_NUMBERS[num] ? PLAN_MAP.get(OLD_NUMBERS[num]) : undefined);
    if (byNo) return byNo;
  }
  const m = mentions(t);
  return m.length ? PLAN_MAP.get(m[0].id)! : null;
}

export interface Mention {
  id: string;
  start: number;
  end: number;
  /** What the agent wrote, for notes. */
  said: string;
  /** Matched by a pre-2024 plan number. */
  oldNumber?: string;
}

/**
 * Every plan named in a text, in order, without overlaps. Positions index the text as given.
 * Plan numbers count only when written as a plan ("plan 715", "table 936", "T-715") or alone,
 * never when followed by a unit (so "715 years" or "736 lakh" is not a plan).
 */
export function mentions(text: string): Mention[] {
  const lower = text.toLowerCase().replace(/[’']/g, " ").replace(/[–—-]/g, " ");
  const found: Mention[] = [];
  const taken = (a: number, b: number) => found.some((f) => a < f.end && b > f.start);
  for (const { key, id } of NAMES) {
    const re = new RegExp(`(^|[^a-z0-9])(${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "[\\s.]*")})(?![a-z0-9])`, "g");
    for (const m of lower.matchAll(re)) {
      const start = (m.index ?? 0) + m[1].length;
      const end = start + m[2].length;
      if (!taken(start, end)) found.push({ id, start, end, said: text.slice(start, end) });
    }
  }
  const numRe = /(?:\b(?:plan|table|tab|t)\s*(?:no\.?|number)?\s*[:#-]?\s*)?\b(\d{3})\b(?!\s*(?:years?|yrs?|lakhs?|lacs?|l\b|k\b|cr|crores?|thousand|%|\/|,\d|\d))/gi;
  for (const m of text.matchAll(numRe)) {
    const num = m[1];
    const current = PLANS.find((p) => p.planNo === num);
    const old = !current && OLD_NUMBERS[num] ? PLAN_MAP.get(OLD_NUMBERS[num]) : undefined;
    const plan = current ?? old;
    if (!plan) continue;
    const start = m.index ?? 0;
    const end = start + m[0].length;
    if (taken(start, end)) continue;
    found.push({ id: plan.id, start, end, said: m[0].trim(), oldNumber: old ? num : undefined });
  }
  found.sort((a, b) => a.start - b.start);
  // "Jeevan Anand (715)" names one plan once.
  const out: Mention[] = [];
  for (const m of found) {
    const prev = out[out.length - 1];
    if (prev && prev.id === m.id && /^[\s(),.:#-]*(plan|table|no\.?)?[\s(),.:#-]*$/i.test(text.slice(prev.end, m.start))) {
      prev.end = Math.max(prev.end, m.end);
      prev.oldNumber = prev.oldNumber ?? m.oldNumber;
      continue;
    }
    out.push({ ...m });
  }
  return out;
}
