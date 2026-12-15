import type { Client, ChildLife, PolicyLine, QuoteOption } from "./engine/types";
import { emptyClient, nameOptions } from "./engine/quote";
import { PLAN_MAP } from "./engine/catalog";
import { local } from "./lib/storage";
import { uid } from "./lib/format";

export type View = "quote" | "clients" | "library" | "settings";

export interface Session {
  id: string;
  /** What the agent typed or said. */
  request: string;
  client: Client;
  options: QuoteOption[];
  /** Things the reader couldn't use (unknown plan names, old plan numbers). */
  notes: string[];
  /** A question the agent asked besides the quotation, and its answer. */
  question: string;
  answer: string;
  source: "ai" | "engine" | null;
  isSample: boolean;
}

export interface Agent {
  name: string;
  code: string;
  branch: string;
  phone: string;
  email: string;
}

export interface AppSettings {
  agent: Agent;
  gstRate: number;
  bonusFactor: number;
  accessCode: string;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  agent: { name: "", code: "", branch: "", phone: "", email: "" },
  gstRate: 0,
  bonusFactor: 1,
  accessCode: "",
};

export const SAMPLE_REQUEST = "Ramesh Kumar, 34, male, non-smoker. New Jeevan Anand 10 lakh 21 years and Yuva Term 1 crore till 60, yearly.";

export function newSession(): Session {
  return { id: uid(), request: "", client: emptyClient(), options: [], notes: [], question: "", answer: "", source: null, isSample: false };
}

const K_SESSION = "planmitra.quote.v2";
const K_SETTINGS = "planmitra.settings.v1";

/** A saved item from this version, or a proposal saved by the first version (fact-find and packages). */
export function fromSaved(data: unknown): Session {
  const d = (data ?? {}) as Record<string, any>;
  if (d.client && Array.isArray(d.options)) return { ...newSession(), ...(d as Session) };
  const p = (d.profile ?? {}) as Record<string, any>;
  const kids: ChildLife[] = Array.isArray(p.children) ? p.children.map((k: any) => ({ name: k?.name ?? "", age: typeof k?.age === "number" ? k.age : null, gender: k?.gender ?? null })) : [];
  const include: string[] = Array.isArray(d.include) ? d.include : [];
  const packages: any[] = Array.isArray(d.packages) ? d.packages.filter((k: any) => !include.length || include.includes(k.id)) : [];
  const options: QuoteOption[] = packages.map((k) => ({
    id: String(k.id ?? uid()),
    name: String(k.name ?? ""),
    lines: (Array.isArray(k.lines) ? k.lines : [])
      .filter((l: any) => PLAN_MAP.has(l?.planId))
      .map((l: any): PolicyLine => ({
        id: String(l.id ?? uid()),
        planId: l.planId,
        amount: Number(l.amount) || 0,
        term: Number.isFinite(l.term) ? l.term : -1,
        ppt: Number.isFinite(l.ppt) ? l.ppt : -1,
        mode: l.mode ?? "yearly",
        premiumOverride: l.premiumOverride ?? null,
        option: l.option,
        child: typeof l.insured === "number" ? kids[l.insured] ?? { name: "", age: null, gender: null } : null,
        assumed: [],
      })),
  })).filter((o) => o.lines.length);
  nameOptions(options);
  return {
    ...newSession(),
    id: String(d.id ?? uid()),
    request: typeof d.notes === "string" ? d.notes : "",
    client: {
      name: p.name ?? "",
      age: typeof p.age === "number" && p.age > 0 ? p.age : null,
      gender: p.gender === "male" || p.gender === "female" ? p.gender : null,
      smoker: typeof p.smoker === "boolean" ? p.smoker : null,
      phone: p.phone ?? "",
    },
    options,
  };
}

export function loadSession(): Session {
  const s = local.get<Session | null>(K_SESSION, null);
  return s && s.client && Array.isArray(s.options) ? { ...newSession(), ...s } : newSession();
}

export const saveSessionDraft = (s: Session) => local.set(K_SESSION, s);
export const loadSettings = (): AppSettings => {
  const s = local.get<Partial<AppSettings>>(K_SETTINGS, {});
  return { ...DEFAULT_APP_SETTINGS, ...s, agent: { ...DEFAULT_APP_SETTINGS.agent, ...(s.agent ?? {}) } };
};
export const saveSettings = (s: AppSettings) => local.set(K_SETTINGS, s);
