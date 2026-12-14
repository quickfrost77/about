import type { ClientProfile, PolicyLine } from "./engine/types";
import type { Advice } from "./ai/offline";
import { emptyProfile, SAMPLE_NOTES, mergeExtracted } from "./engine/profile";
import { parseNotesOffline } from "./ai/offline";
import { local } from "./lib/storage";
import { uid } from "./lib/format";

export type View = "quote" | "clients" | "library" | "settings";
export type Step = "client" | "plans" | "packages" | "proposal";

export interface PackageState {
  id: string;
  name: string;
  tagline: string;
  lines: PolicyLine[];
}

export interface Session {
  id: string;
  notes: string;
  profile: ClientProfile;
  intake: { filled: string[]; missing: string[]; source: "ai" | "engine" } | null;
  analysed: boolean;
  packages: PackageState[];
  active: string;
  include: string[];
  advice: Advice | null;
  isSample: boolean;
  step: Step;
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

export function newSession(sample = false): Session {
  const base = emptyProfile();
  const notes = sample ? SAMPLE_NOTES : "";
  const merged = sample ? mergeExtracted(base, parseNotesOffline(SAMPLE_NOTES)) : null;
  return {
    id: uid(),
    notes,
    profile: merged ? merged.profile : base,
    intake: merged ? { filled: merged.filled, missing: merged.missing, source: "engine" } : null,
    analysed: false,
    packages: [],
    active: "",
    include: [],
    advice: null,
    isSample: sample,
    step: "client",
  };
}

const K_SESSION = "planmitra.session.v1";
const K_SETTINGS = "planmitra.settings.v1";

export function loadSession(): Session {
  const s = local.get<Session | null>(K_SESSION, null);
  return s && s.profile ? { ...newSession(), ...s } : newSession(true);
}

export const saveSessionDraft = (s: Session) => local.set(K_SESSION, s);
export const loadSettings = (): AppSettings => {
  const s = local.get<Partial<AppSettings>>(K_SETTINGS, {});
  return { ...DEFAULT_APP_SETTINGS, ...s, agent: { ...DEFAULT_APP_SETTINGS.agent, ...(s.agent ?? {}) } };
};
export const saveSettings = (s: AppSettings) => local.set(K_SETTINGS, s);
