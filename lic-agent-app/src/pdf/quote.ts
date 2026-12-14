// Builds the client-facing PDF quotation with jsPDF: cover page, needs, packages compared,
// the recommended package in detail with charts, a year-by-year illustration, and notes.

import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import type { Proposal } from "../proposal";
import type { ComboResult, YearRow } from "../engine/types";
import { GOAL_LABEL } from "../engine/needs";
import { CATEGORY_INFO } from "../engine/plan";
import { MODE_INFO } from "../engine/calc";
import { pct, rupees, short } from "../lib/format";

type RGB = [number, number, number];
const C: Record<string, RGB> = {
  ink: [11, 11, 16],
  muted: [90, 98, 112],
  green: [0, 168, 98],
  greenDark: [0, 122, 71],
  greenLight: [160, 224, 196],
  mist: [234, 250, 242],
  line: [228, 231, 235],
  grey: [170, 176, 186],
  white: [255, 255, 255],
  warn: [180, 83, 9],
};
const W = 595.28, H = 841.89, M = 42;
const CW = W - 2 * M;

const FONT_FILES = [
  ["Inter-Regular.ttf", "Inter", "normal"],
  ["Inter-SemiBold.ttf", "Inter", "semibold"],
  ["Inter-Bold.ttf", "Inter", "bold"],
  ["SpaceGrotesk-Bold.ttf", "Grotesk", "bold"],
] as const;

let fontCache: Map<string, string> | null = null;

async function loadFonts(): Promise<Map<string, string> | null> {
  if (fontCache) return fontCache;
  try {
    const out = new Map<string, string>();
    for (const [file] of FONT_FILES) {
      const r = await fetch(new URL(`./fonts/${file}`, document.baseURI).toString());
      if (!r.ok) throw new Error(file);
      const buf = new Uint8Array(await r.arrayBuffer());
      let bin = "";
      for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      out.set(file, btoa(bin));
    }
    fontCache = out;
    return out;
  } catch {
    return null;
  }
}

class Doc {
  d: jsPDF;
  y = M;
  fonts: boolean;
  constructor(fonts: Map<string, string> | null) {
    this.d = new jsPDF({ unit: "pt", format: "a4", compress: true });
    this.fonts = !!fonts;
    if (fonts) {
      for (const [file, fam, style] of FONT_FILES) {
        this.d.addFileToVFS(file, fonts.get(file)!);
        this.d.addFont(file, fam, style);
      }
    }
  }
  /** ₹ needs the embedded font; Helvetica falls back to "Rs." */
  t(s: string): string {
    return this.fonts ? s : s.replace(/₹/g, "Rs. ").replace(/[–—]/g, "-").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[·•]/g, "-").replace(/[^\x20-\x7E\n]/g, "");
  }
  font(kind: "body" | "semi" | "bold" | "head", size: number, color: RGB = C.ink) {
    if (this.fonts) {
      if (kind === "head") this.d.setFont("Grotesk", "bold");
      else this.d.setFont("Inter", kind === "body" ? "normal" : kind === "semi" ? "semibold" : "bold");
    } else this.d.setFont("helvetica", kind === "body" ? "normal" : "bold");
    this.d.setFontSize(size);
    this.d.setTextColor(...color);
  }
  text(s: string, x: number, y: number, opts: { align?: "left" | "right" | "center"; maxWidth?: number } = {}) {
    this.d.text(this.t(s), x, y, { align: opts.align, maxWidth: opts.maxWidth, baseline: "alphabetic" });
  }
  /** Wrapped paragraph at this.y; advances y. */
  para(s: string, x: number, width: number, size: number, lh = 1.4, kind: "body" | "semi" | "bold" | "head" = "body", color: RGB = C.ink): number {
    this.font(kind, size, color);
    const lines = this.d.splitTextToSize(this.t(s), width) as string[];
    const step = size * lh;
    this.ensure(lines.length * step);
    lines.forEach((ln, i) => this.d.text(ln, x, this.y + size + i * step));
    const h = lines.length * step;
    this.y += h;
    return h;
  }
  ensure(h: number) {
    if (this.y + h > H - 64) this.page();
  }
  page() {
    this.d.addPage();
    this.y = M + 6;
  }
  fill(c: RGB) {
    this.d.setFillColor(...c);
  }
  stroke(c: RGB, w = 0.8) {
    this.d.setDrawColor(...c);
    this.d.setLineWidth(w);
  }
  heading(s: string, sub?: string) {
    this.ensure(70);
    this.fill(C.green);
    this.d.rect(M, this.y + 2, 26, 4, "F");
    this.font("head", 22);
    this.text(s, M, this.y + 32);
    this.y += 40;
    if (sub) {
      this.para(sub, M, CW, 10.5, 1.4, "body", C.muted);
      this.y += 4;
    }
    this.y += 8;
  }
  money(n: number) {
    return this.t(rupees(n));
  }
  short(n: number) {
    return this.t(short(n));
  }
}

function shield(doc: Doc, x: number, y: number, s: number, color: RGB, check: RGB | null) {
  const d = doc.d;
  doc.fill(color);
  const pts: [number, number][] = [[0.5, 0], [1, 0.19], [1, 0.47], [0.93, 0.68], [0.78, 0.86], [0.5, 1], [0.22, 0.86], [0.07, 0.68], [0, 0.47], [0, 0.19]];
  const segs = pts.slice(1).map((p, i) => [(p[0] - pts[i][0]) * s, (p[1] - pts[i][1]) * s]);
  d.lines(segs, x + pts[0][0] * s, y + pts[0][1] * s, [1, 1], "F", true);
  if (check) {
    doc.stroke(check, s * 0.09);
    d.setLineCap("round");
    d.setLineJoin("round");
    d.lines([[0.16 * s, 0.15 * s], [0.3 * s, -0.33 * s]], x + 0.28 * s, y + 0.5 * s, [1, 1], "S", false);
  }
}

function figure(doc: Doc, x: number, y: number, w: number, label: string, value: string, note = "", dark = false) {
  doc.font("body", 9, dark ? [220, 245, 233] : C.muted);
  doc.text(label, x, y);
  doc.font("head", 19, dark ? C.white : C.ink);
  doc.text(value, x, y + 22, { maxWidth: w });
  if (note) {
    doc.font("body", 8.5, dark ? [220, 245, 233] : C.muted);
    doc.text(note, x, y + 36, { maxWidth: w });
  }
}

function chip(doc: Doc, x: number, y: number, label: string): number {
  doc.font("semi", 9, C.greenDark);
  const w = doc.d.getTextWidth(doc.t(label)) + 16;
  doc.fill(C.mist);
  doc.d.roundedRect(x, y, w, 18, 9, 9, "F");
  doc.text(label, x + 8, y + 12.5);
  return w;
}

function trimRows(rows: YearRow[], max = 45): YearRow[] {
  let last = 0;
  rows.forEach((r, i) => { if (r.premium || r.payoutProjected) last = i; });
  return rows.slice(0, Math.min(rows.length, Math.max(last + 2, 10), max));
}

function nice(v: number) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

function cashflowChart(doc: Doc, x: number, y: number, w: number, h: number, rows: YearRow[]) {
  const d = doc.d;
  const data = trimRows(rows);
  const padL = 44, padB = 16;
  const up = nice(Math.max(1, ...data.map((r) => r.payoutProjected)));
  const down = nice(Math.max(1, ...data.map((r) => r.premium)));
  const plotH = h - padB - 6;
  const scale = plotH / (up + down);
  const zero = y + 6 + up * scale;
  const bw = (w - padL) / Math.max(1, data.length);
  doc.font("body", 7.5, C.muted);
  doc.text(doc.short(up), x + padL - 4, y + 12, { align: "right" });
  doc.text("-" + doc.short(down), x + padL - 4, y + h - padB, { align: "right" });
  data.forEach((r, i) => {
    const bx = x + padL + i * bw + bw * 0.15, bwi = Math.max(0.8, bw * 0.7);
    if (r.premium) { doc.fill(C.grey); d.rect(bx, zero, bwi, r.premium * scale, "F"); }
    const g = r.payout * scale, pr = (r.payoutProjected - r.payout) * scale;
    if (g > 0) { doc.fill(C.green); d.rect(bx, zero - g, bwi, g, "F"); }
    if (pr > 0) { doc.fill(C.greenLight); d.rect(bx, zero - g - pr, bwi, pr, "F"); }
  });
  doc.stroke(C.muted, 0.6);
  d.line(x + padL, zero, x + w, zero);
  const every = Math.ceil(data.length / 8);
  doc.font("body", 7.5, C.muted);
  data.forEach((r, i) => { if (i % every === 0) doc.text(String(r.calendarYear), x + padL + i * bw + bw / 2, y + h - 2, { align: "center" }); });
  legend(doc, x, y + h + 12, [["Premium you pay", C.grey], ["Guaranteed money back", C.green], ["Expected bonus (not guaranteed)", C.greenLight]]);
}

function coverChart(doc: Doc, x: number, y: number, w: number, h: number, rows: YearRow[]) {
  const d = doc.d;
  const data = trimRows(rows.filter((r) => r.age <= 100), 60);
  const padL = 44, padB = 16;
  const max = nice(Math.max(1, ...data.map((r) => r.coverProjected)));
  const plotH = h - padB - 6;
  const base = y + 6 + plotH;
  const bw = (w - padL) / Math.max(1, data.length);
  doc.stroke(C.line, 0.5);
  [0.5, 1].forEach((f) => {
    const yy = base - plotH * f;
    d.line(x + padL, yy, x + w, yy);
    doc.font("body", 7.5, C.muted);
    doc.text(doc.short(max * f), x + padL - 4, yy + 3, { align: "right" });
  });
  data.forEach((r, i) => {
    const bx = x + padL + i * bw;
    const pg = (r.cover / max) * plotH, pp = ((r.coverProjected - r.cover) / max) * plotH;
    if (pg > 0) { doc.fill(C.green); d.rect(bx, base - pg, bw + 0.3, pg, "F"); }
    if (pp > 0) { doc.fill(C.greenLight); d.rect(bx, base - pg - pp, bw + 0.3, pp, "F"); }
  });
  doc.stroke(C.muted, 0.6);
  d.line(x + padL, base, x + w, base);
  const every = Math.ceil(data.length / 6);
  doc.font("body", 7.5, C.muted);
  data.forEach((r, i) => { if (i % every === 0) doc.text(`${r.calendarYear} (age ${r.age})`, x + padL + i * bw + 1, y + h - 2); });
  legend(doc, x, y + h + 12, [["Guaranteed life cover", C.green], ["With bonus accrued", C.greenLight]]);
}

function legend(doc: Doc, x: number, y: number, items: [string, RGB][]) {
  let cx = x;
  doc.font("body", 8, C.muted);
  for (const [label, color] of items) {
    doc.fill(color);
    doc.d.rect(cx, y - 7, 8, 8, "F");
    doc.text(label, cx + 12, y);
    cx += doc.d.getTextWidth(doc.t(label)) + 26;
  }
}

function hbars(doc: Doc, x: number, y: number, w: number, items: { label: string; value: number; color: RGB }[]): number {
  const max = Math.max(1, ...items.map((i) => i.value));
  const labelW = 120, valW = 70, barW = w - labelW - valW - 10;
  items.forEach((it, i) => {
    const yy = y + i * 20;
    doc.font("body", 9, C.ink);
    doc.text(it.label, x, yy + 9, { maxWidth: labelW - 6 });
    doc.fill(C.line);
    doc.d.roundedRect(x + labelW, yy + 1, barW, 10, 5, 5, "F");
    doc.fill(it.color);
    if (it.value > 0) doc.d.roundedRect(x + labelW, yy + 1, Math.max(10, (it.value / max) * barW), 10, 5, 5, "F");
    doc.font("semi", 9, C.ink);
    doc.text(doc.short(it.value), x + w, yy + 9, { align: "right" });
  });
  return items.length * 20;
}

function lastY(doc: Doc): number {
  return (doc.d as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
}

function tableTheme(doc: Doc) {
  const font = doc.fonts ? "Inter" : "helvetica";
  return {
    styles: { font, fontSize: 8.5, cellPadding: 5, textColor: C.ink, lineColor: C.line, lineWidth: 0.5 },
    headStyles: { fillColor: C.ink, textColor: C.white, fontStyle: (doc.fonts ? "semibold" : "bold") as "bold", fontSize: 8.5 },
    alternateRowStyles: { fillColor: [248, 250, 249] as RGB },
    margin: { left: M, right: M, top: M + 6, bottom: 64 },
  };
}

function coverPage(doc: Doc, p: Proposal, best: ComboResult) {
  const d = doc.d;
  const bandH = 318;
  doc.fill(C.green);
  d.rect(0, 0, W, bandH, "F");
  shield(doc, M, 38, 26, C.white, C.green);
  doc.font("head", 13, C.white);
  doc.text("Insurance plan proposal", M + 36, 56);
  doc.font("body", 9.5, [220, 245, 233]);
  doc.text(`Ref ${p.ref}  ·  ${p.date}`, W - M, 56, { align: "right" });
  doc.font("body", 12, [220, 245, 233]);
  doc.text("Prepared for", M, 112);
  doc.font("head", 40, C.white);
  const name = p.client.name || "Our valued client";
  doc.text(name, M, 152, { maxWidth: CW });
  const facts = [p.client.age ? `${p.client.age} years` : "", p.client.occupation, p.client.city].filter(Boolean).join("  ·  ");
  doc.font("body", 11, [220, 245, 233]);
  doc.text(facts, M, 174);
  doc.y = 196;
  doc.para(p.advice.headline, M, CW, 17, 1.3, "head", C.white);
  doc.y = bandH + 26;
  doc.para(p.advice.summary, M, CW, 11.5, 1.5, "body", C.ink);
  doc.y += 18;

  doc.font("semi", 10, C.greenDark);
  doc.text(`Recommended: ${best.name}`, M, doc.y);
  doc.y += 14;
  const boxW = (CW - 30) / 4;
  const figs: [string, string, string][] = [
    ["You pay each month", doc.money(Math.round(best.annualOutgo / 12)), doc.short(best.annualOutgo) + " a year"],
    ["Life cover from day one", doc.short(best.initialCover), ""],
    ["Guaranteed money back", doc.short(best.totalPayout), "over the policy terms"],
    ["Expected with bonus", doc.short(best.totalPayoutProjected), best.irrProjected !== null ? `savings grow about ${pct(best.irrProjected)} a year` : ""],
  ];
  figs.forEach(([l, v, n], i) => {
    const bx = M + i * (boxW + 10);
    doc.fill(i === 0 ? C.ink : C.mist);
    d.roundedRect(bx, doc.y, boxW, 70, 10, 10, "F");
    figure(doc, bx + 12, doc.y + 20, boxW - 24, l, v, n, i === 0);
  });
  doc.y += 92;

  doc.font("semi", 10, C.ink);
  doc.text("This package takes care of", M, doc.y);
  doc.y += 10;
  let cx = M;
  for (const g of best.goalsCovered) {
    const label = GOAL_LABEL[g];
    doc.font("semi", 9, C.greenDark);
    const w = doc.d.getTextWidth(doc.t(label)) + 16;
    if (cx + w > W - M) { cx = M; doc.y += 24; }
    cx += chip(doc, cx, doc.y, label) + 8;
  }
  doc.y += 44;

  // What's inside
  doc.font("semi", 10, C.ink);
  doc.text("Inside this proposal", M, doc.y);
  doc.y += 6;
  const inside = [
    "Your family's needs and goals, in rupees",
    p.packages.length > 1 ? `${p.packages.length} packages of LIC plans compared side by side` : "Your package of LIC plans",
    "The recommended package plan by plan, with charts",
    "Year-by-year illustration of premiums, payouts and life cover",
    "Important information and assumptions",
  ];
  inside.forEach((t, i) => {
    doc.font("semi", 9, C.green);
    doc.text(String(i + 1).padStart(2, "0"), M, doc.y + 14 + i * 15);
    doc.font("body", 9.5, C.ink);
    doc.text(t, M + 20, doc.y + 14 + i * 15);
  });
  doc.y += 14 + inside.length * 15 + 16;

  // Agent card
  const a = p.agent;
  const cardY = Math.max(doc.y, H - 210);
  doc.fill(C.mist);
  d.roundedRect(M, cardY, CW, 92, 12, 12, "F");
  doc.font("body", 9, C.muted);
  doc.text("Your LIC agent", M + 16, cardY + 22);
  doc.font("head", 18, C.ink);
  if (a.name) doc.text(a.name, M + 16, cardY + 44);
  else { doc.stroke(C.grey, 0.6); d.line(M + 16, cardY + 46, M + 240, cardY + 46); }
  doc.font("body", 9.5, C.ink);
  const line1 = [a.code ? `Agency code ${a.code}` : "", a.branch].filter(Boolean).join("  ·  ");
  const line2 = [a.phone, a.email].filter(Boolean).join("  ·  ") || (a.name ? "" : "Phone:");
  doc.text(line1, M + 16, cardY + 62);
  doc.text(line2, M + 16, cardY + 76);
  shield(doc, W - M - 50, cardY + 22, 34, C.green, C.white);
}

function needsPage(doc: Doc, p: Proposal) {
  doc.page();
  const c = p.client, n = p.needs;
  doc.heading("Your family and your goals", "We start from what your family would need, then fit plans to it. Figures below are estimates from what you told us.");
  const colW = (CW - 24) / 2;
  const startY = doc.y;
  const rows: [string, string][] = [
    ["Age", `${c.age}${c.smoker ? " (tobacco user)" : ""}`],
    ["Occupation", c.occupation || "–"],
    ["Annual income", c.annualIncome ? doc.money(c.annualIncome) : "–"],
    ["Spouse", c.spouseAge !== null ? `${c.spouseAge} years, ${c.spouseWorking ? "earning" : "dependent"}` : "–"],
    ["Children", c.children.length ? c.children.map((k) => `${k.name || "Child"} (${k.age})`).join(", ") : "–"],
    ["Existing life cover", doc.money(c.existingCover)],
    ["Loans outstanding", doc.money(c.loans)],
    ["Premium budget", `${doc.money(n.budget)} a year${n.budgetSuggested ? " (suggested)" : ""}`],
  ];
  doc.font("semi", 11, C.ink);
  doc.text("About you", M, doc.y + 4);
  let yy = doc.y + 22;
  for (const [k, v] of rows) {
    doc.font("body", 9.5, C.muted);
    doc.text(k, M, yy);
    doc.font("semi", 9.5, C.ink);
    const lines = doc.d.splitTextToSize(doc.t(v), colW - 110) as string[];
    lines.forEach((ln, i) => doc.d.text(ln, M + colW, yy + i * 12, { align: "right" }));
    yy += 12 * lines.length + 7;
    doc.stroke(C.line, 0.5);
    doc.d.line(M, yy - 9, M + colW, yy - 9);
  }
  const rx = M + colW + 24;
  doc.font("semi", 11, C.ink);
  doc.text("What your family would need", rx, startY + 4);
  let ry = startY + 18;
  ry += hbars(doc, rx, ry, colW, [
    { label: "Life cover needed", value: n.protectionNeed, color: C.ink },
    { label: "Cover you have", value: c.existingCover, color: C.grey },
    { label: "Gap to close", value: n.protectionGap, color: C.green },
  ]);
  if (n.childGoals.length || n.retirement) {
    ry += 10;
    ry += hbars(doc, rx, ry, colW, [
      ...n.childGoals.map((g) => ({ label: `${g.name}'s education (${new Date().getFullYear() + g.yearsToEducation})`, value: g.educationFuture, color: [194, 65, 12] as RGB })),
      ...(n.retirement ? [{ label: `Retirement corpus (age ${c.retireAge})`, value: n.retirement.corpus, color: [180, 83, 9] as RGB }] : []),
    ]);
  }
  doc.y = Math.max(yy, ry) + 18;

  doc.font("semi", 11, C.ink);
  doc.text("Your priorities", M, doc.y);
  doc.y += 8;
  autoTable(doc.d, {
    ...tableTheme(doc),
    startY: doc.y,
    head: [["Goal", "Why it matters for you"]],
    body: n.priorities.slice(0, 6).map((pr) => [doc.t(GOAL_LABEL[pr.goal]), doc.t(pr.reason)]),
    columnStyles: { 0: { cellWidth: 150, fontStyle: "bold" } },
  });
  doc.y = lastY(doc) + 18;
  doc.font("semi", 10, C.ink);
  doc.text("How we worked it out", M, doc.y);
  doc.y += 4;
  for (const a of n.assumptions) doc.para("•  " + a, M, CW, 9, 1.45, "body", C.muted);
}

function comparePage(doc: Doc, p: Proposal) {
  doc.page();
  doc.heading("Your options side by side", "Each package combines LIC policies to cover your goals within your budget. The recommended one is marked.");
  const pk = p.packages.slice(0, 3);
  const gap = 12;
  const colW = (CW - gap * (pk.length - 1)) / pk.length;
  const pitch = new Map(p.advice.comboPitches.map((c) => [c.comboId, c.pitch]));
  const top = doc.y;
  let maxH = 0;
  pk.forEach((k, i) => {
    const x = M + i * (colW + gap);
    const best = k.id === p.recommendedId;
    let y = top;
    doc.fill(best ? C.green : C.ink);
    doc.d.roundedRect(x, y, colW, 48, 10, 10, "F");
    doc.d.rect(x, y + 30, colW, 18, "F");
    doc.font("body", 8.5, best ? [220, 245, 233] : [200, 205, 212]);
    doc.text(best ? "RECOMMENDED" : "OPTION", x + 12, y + 17);
    doc.font("head", 13, C.white);
    doc.text(k.name, x + 12, y + 36, { maxWidth: colW - 24 });
    y += 60;
    doc.font("body", 8.5, C.muted);
    const pl = doc.d.splitTextToSize(doc.t(pitch.get(k.id) ?? k.tagline), colW - 12) as string[];
    pl.slice(0, 6).forEach((ln, j) => doc.d.text(ln, x + 6, y + j * 11));
    y += Math.min(6, pl.length) * 11 + 8;
    doc.font("semi", 9, C.ink);
    for (const l of k.lines) {
      const s = doc.d.splitTextToSize(doc.t(`• ${l.planName} ${short(l.sumAssured)}${l.line.insured !== "self" ? ` (${l.insuredName})` : ""}`), colW - 12) as string[];
      s.forEach((ln) => { doc.d.text(ln, x + 6, y); y += 11; });
    }
    y += 6;
    const metrics: [string, string][] = [
      ["Premium", doc.short(k.annualOutgo) + "/yr"],
      ["Life cover", doc.short(k.initialCover)],
      ["Total you pay", doc.short(k.totalPremium)],
      ["Guaranteed back", doc.short(k.totalPayout)],
      ["Expected back", doc.short(k.totalPayoutProjected)],
      ["Return on savings", k.irrProjected !== null ? pct(k.irrProjected) + " a year" : "–"],
    ];
    for (const [l, v] of metrics) {
      doc.stroke(C.line, 0.5);
      doc.d.line(x + 6, y - 2, x + colW - 6, y - 2);
      doc.font("body", 9, C.muted);
      doc.text(l, x + 6, y + 10);
      doc.font("semi", 9.5, C.ink);
      doc.text(v, x + colW - 6, y + 10, { align: "right" });
      y += 18;
    }
    y += 6;
    doc.font("body", 8, C.greenDark);
    const goals = doc.d.splitTextToSize(doc.t(k.goalsCovered.map((g) => GOAL_LABEL[g]).join(" · ")), colW - 12) as string[];
    goals.forEach((ln) => { doc.d.text(ln, x + 6, y); y += 10; });
    if (best) { doc.stroke(C.green, 1.4); doc.d.roundedRect(x, top, colW, y - top + 8, 10, 10, "S"); }
    maxH = Math.max(maxH, y - top + 8);
  });
  doc.y = top + maxH + 26;
  doc.ensure(60 + pk.length * 70);
  doc.font("semi", 11, C.ink);
  doc.text("Money in and money back", M, doc.y);
  doc.y += 12;
  for (const k of pk) {
    doc.font("semi", 9, C.ink);
    doc.text(k.name, M, doc.y + 8);
    doc.y += 14;
    doc.y += hbars(doc, M, doc.y, CW, [
      { label: "You pay", value: k.totalPremium, color: C.grey },
      { label: "Guaranteed back", value: k.totalPayout, color: C.green },
      { label: "Expected back", value: k.totalPayoutProjected, color: C.greenLight },
    ]) + 6;
  }
}

function detailPages(doc: Doc, p: Proposal, k: ComboResult, recommended: boolean) {
  doc.page();
  const pitch = p.advice.comboPitches.find((c) => c.comboId === k.id)?.pitch ?? k.tagline;
  doc.heading(recommended ? `Recommended: ${k.name}` : `Option: ${k.name}`, pitch);
  autoTable(doc.d, {
    ...tableTheme(doc),
    startY: doc.y,
    head: [["Plan", "Life assured", "Sum assured", "Term / pay", "Premium", "Maturity guaranteed", "Maturity expected"]],
    body: [
      ...k.lines.map((l) => [
        doc.t(`${l.planName} (${p.plans.get(l.planId)?.planNo ?? ""})`),
        doc.t(`${l.insuredName}, ${l.insuredAge}`),
        doc.money(l.sumAssured),
        `${l.line.term} / ${l.line.ppt === 1 ? "single" : l.line.ppt} yrs`,
        doc.t(`${rupees(l.installment)} ${l.line.ppt === 1 ? "once" : MODE_INFO[l.line.mode].label.toLowerCase()}${l.premiumIsEstimate ? " *" : ""}`),
        l.maturityGuaranteed ? doc.money(l.maturityGuaranteed) : "–",
        l.maturityProjected ? doc.money(l.maturityProjected) : "–",
      ]),
      [{ content: "Total", styles: { fontStyle: "bold" } }, "", doc.t(`${short(k.initialCover)} cover`), "", doc.t(`${rupees(k.annualOutgo)}/yr`), doc.money(k.totalPayout), doc.money(k.totalPayoutProjected)],
    ],
    columnStyles: { 0: { cellWidth: 120 }, 2: { halign: "right" }, 4: { halign: "right" }, 5: { halign: "right" }, 6: { halign: "right" } },
  });
  doc.y = lastY(doc) + 8;
  if (k.lines.some((l) => l.premiumIsEstimate)) doc.para("* Indicative premium, estimated from LIC brochure sample rates. The exact premium is confirmed on LIC's official quotation.", M, CW, 8, 1.4, "body", C.muted);
  doc.y += 14;
  doc.ensure(190);
  doc.font("semi", 11, C.ink);
  doc.text("Money in and out, year by year", M, doc.y);
  cashflowChart(doc, M, doc.y + 10, CW, 140, k.rows);
  doc.y += 180;
  doc.ensure(160);
  doc.font("semi", 11, C.ink);
  doc.text(`Life cover on ${p.client.name || "your life"}`, M, doc.y);
  coverChart(doc, M, doc.y + 10, CW, 110, k.rows);
  doc.y += 150;

  if (recommended) {
    for (const l of k.lines) {
      const plan = p.plans.get(l.planId);
      if (!plan) continue;
      doc.ensure(130);
      const top = doc.y;
      doc.fill(CATEGORY_INFO[plan.category].color.match(/\w\w/g)!.map((h) => parseInt(h, 16)) as RGB);
      doc.d.rect(M, top, 4, 100, "F");
      doc.font("body", 8.5, C.muted);
      doc.text(`${CATEGORY_INFO[plan.category].label} · Plan ${plan.planNo}${plan.uin ? ` · UIN ${plan.uin}` : ""}`, M + 14, top + 10);
      doc.font("head", 15, C.ink);
      doc.text(plan.name, M + 14, top + 28);
      doc.y = top + 34;
      doc.para(plan.tagline, M + 14, CW * 0.55, 9.5, 1.4, "body", C.ink);
      for (const h of plan.highlights.slice(0, 3)) doc.para("•  " + h, M + 14, CW * 0.55, 8.5, 1.4, "body", C.muted);
      const kvX = M + CW * 0.58, kvW = CW * 0.42;
      const payouts: [string, string][] =
        plan.category === "protection" ? [["On survival", "Nothing: pure cover"]]
        : plan.benefits.healthCover ? [["On diagnosis", "Lump sum, then monthly income"]]
        : [["Total payouts, guaranteed", doc.money(l.totalPayout)], ["Total payouts, expected", doc.money(l.totalPayoutProjected)]];
      const kv: [string, string][] = [
        ["Life assured", `${l.insuredName}, age ${l.insuredAge}`],
        [plan.inputKind === "sumAssured" ? "Sum assured" : plan.inputKind === "annualPremium" ? "Annual premium" : "Purchase price", doc.money(l.line.amount)],
        ["Policy term", `${l.line.term} years`],
        ["Premium paying term", l.line.ppt === 1 ? "Single premium" : `${l.line.ppt} years`],
        ["Premium", doc.t(`${rupees(l.installment)} ${l.line.ppt === 1 ? "once" : MODE_INFO[l.line.mode].label.toLowerCase()}`)],
        ["Death benefit (year 1)", doc.money(l.initialCover)],
        ...payouts,
      ];
      let ky = top + 6;
      for (const [a, b] of kv) {
        doc.font("body", 8.5, C.muted);
        doc.text(a, kvX, ky + 9);
        doc.font("semi", 8.5, C.ink);
        doc.text(b, kvX + kvW, ky + 9, { align: "right" });
        ky += 14;
      }
      doc.y = Math.max(doc.y, ky) + 18;
    }
  }

  if (!recommended) return;
  doc.ensure(120);
  doc.font("semi", 11, C.ink);
  doc.text(`Year-by-year illustration: ${k.name}`, M, doc.y + 4);
  doc.y += 12;
  // Every year while premiums are paid or payouts change, then every 5th year.
  const all = trimRows(k.rows, 100);
  let cumP = 0, cumE = 0;
  const shown: { r: YearRow; paid: number; got: number }[] = [];
  all.forEach((r, i) => {
    cumP += r.premium; cumE += r.payoutProjected;
    const prev = all[i - 1];
    const keep = r.premium > 0 || !prev || prev.payoutProjected !== r.payoutProjected || r.year % 5 === 0 || i === all.length - 1;
    if (keep) shown.push({ r, paid: cumP, got: cumE });
  });
  autoTable(doc.d, {
    ...tableTheme(doc),
    startY: doc.y,
    head: [["Year", "Age", "Premium", "Paid so far", "Money back (guaranteed)", "Money back (expected)", "Received so far (expected)", "Life cover"]],
    body: shown.map(({ r, paid, got }) => [
      `${r.calendarYear} (yr ${r.year})`, String(r.age), r.premium ? doc.money(r.premium) : "–", doc.money(paid),
      r.payout ? doc.money(r.payout) : "–", r.payoutProjected ? doc.money(r.payoutProjected) : "–", doc.money(got), doc.money(r.coverProjected),
    ]),
    styles: { ...tableTheme(doc).styles, fontSize: 7.5, cellPadding: 3.2, halign: "right" },
    columnStyles: { 0: { halign: "left", cellWidth: 66 }, 1: { cellWidth: 28 } },
    didParseCell: (h) => {
      if (h.section === "head") h.cell.styles.halign = h.column.index === 0 ? "left" : "right";
      const x = shown[h.row.index];
      if (h.section === "body" && x && x.r.payout > 0) h.cell.styles.fillColor = C.mist;
    },
  });
  doc.y = lastY(doc) + 8;
  const skipped = shown.length < all.length;
  doc.para(
    `${skipped ? "Every year is shown while premiums are paid or payouts change; after that, every fifth year. " : ""}Expected amounts use LIC's latest declared bonus rates and are not guaranteed. Highlighted rows are years with money paid to you. Life cover includes bonus accrued so far.`,
    M, CW, 8, 1.4, "body", C.muted,
  );
}

function notesPage(doc: Doc, p: Proposal) {
  doc.ensure(300);
  if (doc.y > M + 40) doc.y += 20;
  doc.heading("Important information");
  const notes = [
    "This proposal is an illustration prepared by your LIC agent to compare options. It is not an LIC document or a contract. The policy document and LIC's sales brochure for each plan are final.",
    "Premiums marked * are estimates calibrated to sample premiums in LIC's sales brochures. The exact premium depends on date of birth, underwriting and rebates, and is confirmed on LIC's official quotation.",
    `Expected (non-guaranteed) amounts assume LIC's latest declared bonus rates continue${p.bonusFactor !== 1 ? ` at ${Math.round(p.bonusFactor * 100)}% of current rates` : ""}. Future bonuses depend on LIC's experience and may be higher or lower.`,
    `GST on individual life insurance premiums: ${p.gstRate ? pct(p.gstRate, 2) : "nil (exempted from 22 September 2025)"}.`,
    "Tax benefits, if any, depend on the tax regime you choose and prevailing tax laws. Please consult your tax advisor.",
    "Riders, medical requirements and acceptance terms are subject to LIC's underwriting.",
    "Plan for the long term: surrendering a policy early can return less than the premiums paid.",
  ];
  for (const n of notes) {
    doc.para("•  " + n, M, CW, 9, 1.5, "body", C.ink);
    doc.y += 3;
  }
  doc.y += 40;
  doc.ensure(70);
  doc.stroke(C.ink, 0.6);
  doc.d.line(M, doc.y, M + 200, doc.y);
  doc.d.line(W - M - 200, doc.y, W - M, doc.y);
  doc.font("body", 9, C.muted);
  doc.text(`Agent${p.agent.name ? ": " + p.agent.name : ""}`, M, doc.y + 14);
  doc.text(`Client${p.client.name ? ": " + p.client.name : ""}`, W - M - 200, doc.y + 14);
  doc.y += 30;
}

function footers(doc: Doc, p: Proposal) {
  const n = doc.d.getNumberOfPages();
  for (let i = 2; i <= n; i++) {
    doc.d.setPage(i);
    doc.stroke(C.line, 0.5);
    doc.d.line(M, H - 40, W - M, H - 40);
    doc.font("body", 7.5, C.muted);
    doc.text(`${p.client.name || "Client"} · Proposal ${p.ref} · ${p.date}${p.agent.name ? ` · ${p.agent.name}` : ""}`, M, H - 26);
    doc.text(`Illustration only, not an LIC document · Page ${i} of ${n}`, W - M, H - 26, { align: "right" });
  }
  doc.d.setPage(1);
  doc.font("body", 7.5, C.muted);
  doc.text("Illustration only, not an LIC document. Expected amounts include non-guaranteed bonus. See Important information.", W / 2, H - 22, { align: "center" });
}

export async function buildPdf(p: Proposal): Promise<Blob> {
  const fonts = await loadFonts();
  const doc = new Doc(fonts);
  const best = p.packages.find((k) => k.id === p.recommendedId) ?? p.packages[0];
  doc.d.setProperties({ title: `Plan proposal for ${p.client.name || "client"}`, subject: "Insurance plan proposal", author: p.agent.name || "LIC agent", creator: "PlanMitra" });
  coverPage(doc, p, best);
  needsPage(doc, p);
  if (p.packages.length > 1) comparePage(doc, p);
  detailPages(doc, p, best, true);
  for (const k of p.packages.filter((x) => x.id !== best.id)) detailPages(doc, p, k, false);
  notesPage(doc, p);
  footers(doc, p);
  return doc.d.output("blob");
}
