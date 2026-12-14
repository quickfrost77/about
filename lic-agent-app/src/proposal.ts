// Everything the proposal screen and the PDF need, in one object.

import type { ClientProfile, ComboResult } from "./engine/types";
import type { Needs } from "./engine/needs";
import type { Plan } from "./engine/plan";
import type { Advice } from "./ai/offline";
import type { Agent } from "./state";
import { short } from "./lib/format";

export interface Proposal {
  date: string;
  ref: string;
  client: ClientProfile;
  agent: Agent;
  needs: Needs;
  advice: Advice;
  /** Included packages, recommended first. */
  packages: ComboResult[];
  recommendedId: string;
  plans: Map<string, Plan>;
  gstRate: number;
  bonusFactor: number;
}

export function messageFacts(p: Proposal): string[] {
  const best = p.packages.find((k) => k.id === p.recommendedId) ?? p.packages[0];
  if (!best) return [];
  const facts = [
    `Life cover: ${short(best.initialCover)} from day one`,
    `Premium: ${short(best.annualOutgo / 12)} a month (${short(best.annualOutgo)} a year)`,
    `Money back: ${short(best.totalPayout)} guaranteed, about ${short(best.totalPayoutProjected)} expected with bonus`,
  ];
  for (const l of best.lines) {
    if (l.line.insured !== "self" && l.maturityProjected > 0) facts.push(`${l.insuredName}'s fund: about ${short(l.maturityProjected)} in ${new Date().getFullYear() + l.maturityYear - 1}`);
  }
  const income = best.lines.find((l) => p.plans.get(l.planId)?.benefits.income || p.plans.get(l.planId)?.benefits.annuity);
  if (income) {
    const first = income.rows.find((r) => r.payout > 0 && r.year < income.maturityYear + 100);
    if (first) facts.push(`${income.planName}: ${short(first.payout)} a year from ${first.calendarYear}`);
  }
  return facts.slice(0, 5);
}

export function fileName(p: Proposal): string {
  const n = (p.client.name || "client").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "");
  return `Plan-proposal-${n}-${p.ref}.pdf`;
}
