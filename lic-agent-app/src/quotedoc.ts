// Everything the quotation screen, the PDF and the messages need, in one object.

import type { Client, LineResult, OptionResult } from "./engine/types";
import type { Plan } from "./engine/plan";
import type { Agent } from "./state";
import { MODE_INFO } from "./engine/calc";
import { pct, rupees, short } from "./lib/format";

export interface QuoteDoc {
  date: string;
  ref: string;
  client: Client;
  agent: Agent;
  options: OptionResult[];
  plans: Map<string, Plan>;
  gstRate: number;
  bonusFactor: number;
}

/** "Jeevan Anand + Yuva Term", or "3 options" when comparing. */
export function quoteTitle(d: QuoteDoc): string {
  if (d.options.length === 1) return d.options[0].lines.map((l) => l.planName).join(" + ");
  return d.options.map((o) => o.name).join(" vs ");
}

export const modeLabel = (l: LineResult) => (l.line.ppt === 1 ? "single premium" : MODE_INFO[l.line.mode].label.toLowerCase().replace("nach", "NACH"));

/** Installment premium in each mode, from the estimate (or the one LIC figure the agent entered). */
export function modePremiums(l: LineResult, gstRate: number): { mode: string; label: string; amount: number | null }[] {
  if (l.line.ppt === 1) return [{ mode: "single", label: "Single premium", amount: l.installment }];
  return (Object.keys(MODE_INFO) as (keyof typeof MODE_INFO)[]).map((m) => {
    const info = MODE_INFO[m];
    const amount = l.premiumIsEstimate ? Math.round(((l.yearlyPremium * info.factor) / info.perYear) * (1 + gstRate)) : m === l.line.mode ? l.installment : null;
    return { mode: m, label: info.label, amount };
  });
}

function lineFacts(l: LineResult): string {
  const parts = [
    `${l.planName}${l.line.child ? ` on ${l.insuredName} (age ${l.insuredAge})` : ""}`,
    `sum assured ${rupees(l.sumAssured)}`,
    `term ${l.line.term} yrs, pay ${l.line.ppt === 1 ? "once" : `${l.line.ppt} yrs`}`,
    `premium ${rupees(l.installment)} ${modeLabel(l)}${l.premiumIsEstimate ? " (estimate)" : ""}`,
  ];
  if (l.marketLinked) parts.push(`market-linked, nothing guaranteed: fund value at maturity ${rupees(l.maturityLow)} if funds earn 4% a year, ${rupees(l.maturityProjected)} if 8% (IRDAI illustration rates, after charges)`);
  else if (l.maturityGuaranteed || l.maturityProjected) parts.push(`maturity ${rupees(l.maturityGuaranteed)} guaranteed, ${rupees(l.maturityProjected)} expected with bonus`);
  if (l.totalPayout > l.maturityGuaranteed) parts.push(`all payouts ${rupees(l.totalPayout)} guaranteed, ${rupees(l.totalPayoutProjected)} expected`);
  parts.push(`death benefit year 1 ${rupees(l.initialCover)}`);
  if (l.warnings.length) parts.push(`notes: ${l.warnings.join("; ")}`);
  return parts.join(" | ");
}

/** The quotation as plain facts, for the AI to answer a question from. */
export function answerFacts(d: QuoteDoc): string[] {
  const c = d.client;
  const out = [`Client: ${c.name || "not named"}, ${c.age ?? "age not given"}${c.gender ? `, ${c.gender}` : ""}${c.smoker !== null ? (c.smoker ? ", tobacco user" : ", non-tobacco") : ""}`];
  for (const o of d.options) {
    out.push(`Option "${o.name}": total ${rupees(o.annualOutgo)} a year${o.singleOutgo ? ` plus ${rupees(o.singleOutgo)} single premium` : ""}, total premiums ${rupees(o.totalPremium)}, life cover year 1 ${rupees(o.initialCover)}, ${o.marketLinked ? `money back ${rupees(o.totalPayoutLow)} at 4% to ${rupees(o.totalPayoutProjected)} at 8% fund growth, none guaranteed${o.irrProjected !== null ? `, return ${pct(o.irrLow ?? 0)} to ${pct(o.irrProjected)} a year` : ""}` : `money back ${rupees(o.totalPayout)} guaranteed / ${rupees(o.totalPayoutProjected)} expected${o.irrProjected !== null ? `, return ${pct(o.irrProjected)} a year with bonus${o.irrGuaranteed !== null ? `, ${pct(o.irrGuaranteed)} guaranteed` : ""}` : ""}`}`);
    for (const l of o.lines) out.push("  - " + lineFacts(l));
  }
  return out;
}

/** A few lines for the WhatsApp message. */
export function messageFacts(d: QuoteDoc): string[] {
  const facts: string[] = [];
  for (const o of d.options) {
    const head = d.options.length > 1 && !(o.lines.length === 1 && o.lines[0].planName === o.name) ? `${o.name}: ` : "";
    for (const l of o.lines) {
      const mat = l.marketLinked
        ? `, maturity ${short(l.maturityLow)} to ${short(l.maturityProjected)} if funds earn 4% to 8% (not guaranteed)`
        : l.maturityProjected > 0 ? `, maturity about ${short(l.maturityProjected)}${l.maturityGuaranteed ? ` (${short(l.maturityGuaranteed)} guaranteed)` : ""}` : "";
      facts.push(`${head}${l.planName}, sum assured ${short(l.sumAssured)}: ${rupees(l.installment)} ${modeLabel(l)}${mat}`);
    }
  }
  return facts.slice(0, 6);
}

export function fileName(d: QuoteDoc): string {
  const n = (d.client.name || "client").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "");
  return `LIC-quotation-${n}-${d.ref}.pdf`;
}
