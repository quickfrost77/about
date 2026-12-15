// Vercel serverless function: the app's AI endpoint when it is deployed on its own.
// The API key stays on the server (ANTHROPIC_API_KEY). Prompts are built here from
// the shared prompt module, so this endpoint only does the three jobs the app needs:
// read a quotation request, answer the agent's question about a quotation, write a message.
//
// Env:
//   ANTHROPIC_API_KEY  required
//   AI_MODEL           optional, default claude-opus-5-5
//   APP_ACCESS_CODE    optional; when set, requests must send header x-access-code

import Anthropic from "@anthropic-ai/sdk";
import type { IncomingMessage, ServerResponse } from "node:http";
import { REQUEST_SCHEMA, answerPrompt, messagePrompt, requestPrompt, type AnswerInput, type CurrentQuote, type MessageInput } from "../src/ai/prompts";

export const config = { maxDuration: 120 };

const MODEL = process.env.AI_MODEL || "claude-opus-5-5";
const MAX_BODY = 200_000;

type Req = IncomingMessage & { body?: unknown };

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json");
  res.setHeader("cache-control", "no-store");
  res.end(JSON.stringify(body));
}

async function readBody(req: Req): Promise<any> {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body);
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > MAX_BODY) throw new Error("too large");
  }
  return raw ? JSON.parse(raw) : {};
}

export default async function handler(req: Req, res: ServerResponse) {
  const enabled = Boolean(process.env.ANTHROPIC_API_KEY);
  const needsCode = Boolean(process.env.APP_ACCESS_CODE);
  if (req.method === "GET") return send(res, 200, { ok: enabled, needsCode });
  if (req.method !== "POST") return send(res, 405, { error: "method" });
  if (!enabled) return send(res, 503, { error: "AI is not configured on this server" });
  if (needsCode && req.headers["x-access-code"] !== process.env.APP_ACCESS_CODE) return send(res, 401, { error: "Wrong access code" });

  let body: any;
  try {
    body = await readBody(req);
  } catch {
    return send(res, 400, { error: "Bad request body" });
  }

  let prompt: string;
  let schema: object | null = null;
  let effort: "low" | "medium" = "medium";
  let maxTokens = 16000;
  switch (body?.task) {
    case "request":
      if (typeof body.text !== "string" || !body.text.trim()) return send(res, 400, { error: "text required" });
      prompt = requestPrompt(body.text, String(body.today || new Date().toDateString()), (body.current as CurrentQuote | null) ?? null);
      schema = REQUEST_SCHEMA;
      effort = "low";
      break;
    case "answer": {
      const input = body.input as AnswerInput;
      if (!input || typeof input.question !== "string" || !Array.isArray(input.facts)) return send(res, 400, { error: "question required" });
      prompt = answerPrompt({ question: input.question, facts: input.facts.map(String).slice(0, 80) });
      effort = "low";
      maxTokens = 4000;
      break;
    }
    case "message":
      prompt = messagePrompt(body.input as MessageInput);
      effort = "low";
      maxTokens = 4000;
      break;
    default:
      return send(res, 400, { error: "unknown task" });
  }

  const client = new Anthropic();
  try {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: maxTokens,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: schema ? { effort, format: { type: "json_schema", schema: schema as Record<string, unknown> } } : { effort },
      messages: [{ role: "user", content: prompt }],
    });
    if (response.stop_reason === "refusal") return send(res, 422, { error: "The AI declined this request" });
    const text = response.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
    if (!text) return send(res, 502, { error: "Empty answer" });
    return send(res, 200, { text, truncated: response.stop_reason === "max_tokens" });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return send(res, 429, { error: "AI is busy, try again in a minute" });
    if (err instanceof Anthropic.AuthenticationError) return send(res, 500, { error: "Server API key is invalid" });
    if (err instanceof Anthropic.APIError) return send(res, 502, { error: `AI error ${err.status ?? ""}`.trim() });
    return send(res, 500, { error: "AI request failed" });
  }
}
