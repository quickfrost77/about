// Finds an AI route and calls it:
//  1. inside claude.ai (artifact runtime): the viewer's own Claude via the `sample` capability
//  2. deployed with the server function: POST ./api/ai (key on the server)
//  3. otherwise: offline, the rule engine's own wording.

import { answerPrompt, cleanRequest, messagePrompt, requestPrompt, type AnswerInput, type CurrentQuote, type MessageInput } from "./prompts";
import type { QuoteRequest } from "../engine/quote";

export type Provider = "claude" | "server" | "offline";

type SampleFn = ((input: string, opts?: Record<string, unknown>) => Promise<{ text: string; truncated: boolean }>) & {
  json: <T>(input: string, opts?: Record<string, unknown>) => Promise<T>;
};

interface ClaudeRuntime {
  use: (name: string) => Promise<any>;
}

let provider: Provider = "offline";
let sample: SampleFn | null = null;
let accessCode = "";
let detecting: Promise<Provider> | null = null;

export function runtime(): ClaudeRuntime | null {
  const c = (globalThis as { claude?: ClaudeRuntime }).claude;
  return c && typeof c.use === "function" ? c : null;
}

export function setAccessCode(code: string) {
  accessCode = code;
}

export function currentProvider(): Provider {
  return provider;
}

export function detectAI(): Promise<Provider> {
  if (detecting) return detecting;
  detecting = (async () => {
    const rt = runtime();
    if (rt) {
      try {
        sample = (await rt.use("sample")) as SampleFn | null;
      } catch {
        sample = null;
      }
      if (sample) return (provider = "claude");
    }
    try {
      const r = await fetch("./api/ai", { method: "GET", headers: { accept: "application/json" } });
      if (r.ok && (r.headers.get("content-type") || "").includes("json")) {
        const j = await r.json();
        if (j?.ok) return (provider = "server");
      }
    } catch {
      /* static host: no server */
    }
    return (provider = "offline");
  })();
  return detecting;
}

export class AIError extends Error {
  constructor(message: string, public code: string) {
    super(message);
  }
}

const FRIENDLY: Record<string, string> = {
  not_granted: "Claude was not allowed for this page. Using the built-in engine instead.",
  sampling_disabled: "Claude is not available for this account. Using the built-in engine instead.",
  rate_limited: "Claude is busy or your usage limit was reached. Try again in a little while.",
  refused: "Claude declined this request. Try rephrasing it.",
  invalid_json: "Claude's answer could not be read. Try again.",
  session_expired: "Please sign in to Claude again.",
  cancelled: "Stopped.",
};

function wrap(e: unknown): AIError {
  const code = (e as { code?: string })?.code || "upstream_error";
  if (code === "not_granted" || code === "sampling_disabled" || code === "not_declared" || code === "capability_disabled") provider = "offline";
  return new AIError(FRIENDLY[code] || (e as Error)?.message || "AI request failed", code);
}

/** Tolerant JSON read: whole text, a fenced block, or first { to last }. */
export function parseJSON<T>(text: string): T {
  const tries = [text, text.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1] ?? "", text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)];
  for (const t of tries) {
    try {
      if (t.trim()) return JSON.parse(t) as T;
    } catch {
      /* next */
    }
  }
  throw new AIError("Claude's answer could not be read. Try again.", "invalid_json");
}

async function viaServer(body: Record<string, unknown>, signal?: AbortSignal): Promise<string> {
  const r = await fetch("./api/ai", {
    method: "POST",
    headers: { "content-type": "application/json", ...(accessCode ? { "x-access-code": accessCode } : {}) },
    body: JSON.stringify(body),
    signal,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new AIError(j.error || `AI error ${r.status}`, r.status === 401 ? "access_code" : "upstream_error");
  return String(j.text || "");
}

/** The agent's request as a quotation request. */
export async function aiRequest(text: string, current: CurrentQuote | null, signal?: AbortSignal): Promise<QuoteRequest> {
  const today = new Date().toDateString();
  try {
    if (provider === "claude" && sample) return cleanRequest(await sample.json(requestPrompt(text, today, current), { modelTier: "quick", signal }));
    if (provider === "server") return cleanRequest(parseJSON(await viaServer({ task: "request", text, today, current }, signal)));
  } catch (e) {
    throw e instanceof AIError ? e : wrap(e);
  }
  throw new AIError("No AI available", "offline");
}

/** An answer to the agent's own question, from the quotation's figures only. */
export async function aiAnswer(input: AnswerInput, signal?: AbortSignal): Promise<string> {
  try {
    if (provider === "claude" && sample) return (await sample(answerPrompt(input), { modelTier: "quick", signal })).text.trim();
    if (provider === "server") return (await viaServer({ task: "answer", input }, signal)).trim();
  } catch (e) {
    throw e instanceof AIError ? e : wrap(e);
  }
  throw new AIError("No AI available", "offline");
}

export async function aiMessage(input: MessageInput, onText?: (t: string) => void, signal?: AbortSignal): Promise<string> {
  try {
    if (provider === "claude" && sample) {
      const r = await sample(messagePrompt(input), { modelTier: "quick", cache: false, signal, onText: onText ? ({ text }: { text: string }) => onText(text) : undefined });
      return r.text.trim();
    }
    if (provider === "server") return (await viaServer({ task: "message", input }, signal)).trim();
  } catch (e) {
    throw e instanceof AIError ? e : wrap(e);
  }
  throw new AIError("No AI available", "offline");
}
