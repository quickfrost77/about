// Builds the client-facing PDF quotation with jsPDF: a summary page, the options side by side
// when there is more than one, then each option in detail (premium in every mode, what each plan
// pays, charts and a year-by-year table), and notes. It states what was quoted; it gives no advice.

import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import { modeLabel, modePremiums, quoteTitle, type QuoteDoc } from "../quotedoc";
import type { LineResult, OptionResult, YearRow } from "../engine/types";
import { CATEGORY_INFO, type Plan } from "../engine/plan";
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

function cashflowChart(doc: Doc, x: number, y: number, w: number, h: number, rows: YearRow[], ml: "none" | "all" | "some" = "none") {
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
    const base = r.payoutLow ?? r.payout;
    const g = base * scale, pr = (r.payoutProjected - base) * scale;
    if (g > 0) { doc.fill(C.green); d.rect(bx, zero - g, bwi, g, "F"); }
    if (pr > 0) { doc.fill(C.greenLight); d.rect(bx, zero - g - pr, bwi, pr, "F"); }
  });
  doc.stroke(C.muted, 0.6);
  d.line(x + padL, zero, x + w, zero);
  const every = Math.ceil(data.length / 8);
  doc.font("body", 7.5, C.muted);
  data.forEach((r, i) => { if (i % every === 0) doc.text(String(r.calendarYear), x + padL + i * bw + bw / 2, y + h - 2, { align: "center" }); });
  legend(doc, x, y + h + 12,
    ml === "all" ? [["Premium you pay", C.grey], ["Fund value if funds earn 4%", C.green], ["Extra if funds earn 8%", C.greenLight]]
    : ml === "some" ? [["Premium you pay", C.grey], ["Guaranteed, or market-linked at 4%", C.green], ["Bonus, or market-linked at 8%", C.greenLight]]
    : [["Premium you pay", C.grey], ["Guaranteed money back", C.green], ["Expected bonus (not guaranteed)", C.greenLight]]);
}

function coverChart(doc: Doc, x: number, y: number, w: number, h: number, rows: YearRow[], ml: "none" | "all" | "some" = "none") {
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
  legend(doc, x, y + h + 12, [[ml === "all" ? "Sum assured" : "Guaranteed life cover", C.green], [ml === "all" ? "Fund value at 8%, when higher" : ml === "some" ? "With bonus, or fund at 8%" : "With bonus accrued", C.greenLight]]);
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

const LIGHT: RGB = [220, 245, 233];

function amountLabel(plan: Plan | undefined): string {
  return plan?.inputKind === "annualPremium" ? "Annual premium" : plan?.inputKind === "purchasePrice" ? "Purchase price" : "Sum assured";
}

function premiumText(doc: Doc, l: LineResult): string {
  return doc.t(`${rupees(l.installment)} ${l.line.ppt === 1 ? "once" : modeLabel(l)}${l.premiumIsEstimate ? " *" : ""}`);
}

function termText(l: LineResult): string {
  return `${l.line.term} / ${l.line.ppt === 1 ? "single" : l.line.ppt} yrs`;
}

function planLabel(q: QuoteDoc, l: LineResult): string {
  const no = q.plans.get(l.planId)?.planNo;
  return `${l.planName}${no ? ` (${no})` : ""}`;
}

function anyEstimate(q: QuoteDoc): boolean {
  return q.options.some((o) => o.lines.some((l) => l.premiumIsEstimate));
}

function coverPage(doc: Doc, q: QuoteDoc) {
  const d = doc.d;
  const c = q.client;
  const bandH = 236;
  doc.fill(C.green);
  d.rect(0, 0, W, bandH, "F");
  shield(doc, M, 38, 26, C.white, C.green);
  doc.font("head", 13, C.white);
  doc.text("LIC policy quotation", M + 36, 56);
  doc.font("body", 9.5, LIGHT);
  doc.text(`Ref ${q.ref}  ·  ${q.date}`, W - M, 56, { align: "right" });
  doc.font("body", 12, LIGHT);
  doc.text("Prepared for", M, 108);
  doc.font("head", 36, C.white);
  doc.text(c.name || "Our valued client", M, 144, { maxWidth: CW });
  const facts = [
    c.age !== null ? `Age ${c.age}` : "",
    c.gender ? (c.gender === "male" ? "Male" : "Female") : "",
    c.smoker === null ? "" : c.smoker ? "Tobacco user" : "Non-tobacco",
  ].filter(Boolean).join("  ·  ");
  doc.font("body", 11, LIGHT);
  if (facts) doc.text(facts, M, 168);
  doc.y = 184;
  doc.para(quoteTitle(q), M, CW, 15, 1.3, "head", C.white);

  doc.y = bandH + 26;
  doc.font("semi", 11, C.ink);
  doc.text(q.options.length > 1 ? `Your quotation: ${q.options.length} options` : "Your quotation", M, doc.y);
  doc.y += 8;

  const many = q.options.length > 1;
  const body: unknown[][] = [];
  for (const o of q.options) {
    if (many) body.push([{ content: doc.t(o.name), colSpan: 5, styles: { fontStyle: "bold", fillColor: C.mist, textColor: C.greenDark } }]);
    for (const l of o.lines) {
      body.push([doc.t(planLabel(q, l)), doc.t(`${l.insuredName}, ${l.insuredAge}`), doc.money(l.sumAssured), termText(l), premiumText(doc, l)]);
    }
    if (o.lines.length > 1) {
      const tot = [o.annualOutgo ? `${rupees(o.annualOutgo)} a year` : "", o.singleOutgo ? `${rupees(o.singleOutgo)} once` : ""].filter(Boolean).join(" + ");
      body.push([{ content: "Total", styles: { fontStyle: "bold" } }, "", doc.t(`${short(o.initialCover)} cover`), "", { content: doc.t(tot), styles: { fontStyle: "bold" } }]);
    }
  }
  autoTable(doc.d, {
    ...tableTheme(doc),
    startY: doc.y,
    head: [["Plan", "Life assured", "Sum assured", "Term / pay", "Premium"]],
    body: body as never,
    columnStyles: { 0: { cellWidth: 150 }, 2: { halign: "right" }, 4: { halign: "right" } },
    didParseCell: (h) => {
      if (h.section === "head" && (h.column.index === 2 || h.column.index === 4)) h.cell.styles.halign = "right";
    },
  });
  doc.y = lastY(doc) + 8;
  if (anyEstimate(q)) doc.para("* Indicative premium, estimated from LIC brochure sample rates. LIC's official quotation is final.", M, CW, 8, 1.4, "body", C.muted);
  doc.y += 14;

  if (!many) {
    const o = q.options[0];
    doc.ensure(96);
    const boxW = (CW - 30) / 4;
    const figs: [string, string, string][] = [
      o.annualOutgo ? ["Premium a year", doc.money(o.annualOutgo), o.singleOutgo ? doc.t(`plus ${short(o.singleOutgo)} once`) : "in the modes quoted"] : ["Single premium", doc.money(o.singleOutgo), "paid once"],
      [o.coverOnChild ? "Life cover on the child" : "Life cover from day one", doc.short(o.initialCover), ""],
      ["Total premiums", doc.short(o.totalPremium), "over the paying terms"],
      o.marketLinked
        ? ["Fund value at 4% to 8%", doc.t(`${short(o.totalPayoutLow)} – ${short(o.totalPayoutProjected)}`), "not guaranteed"]
        : ["Money back, expected", doc.short(o.totalPayoutProjected), o.totalPayout ? doc.t(`${short(o.totalPayout)} guaranteed`) : ""],
    ];
    figs.forEach(([l, v, n], i) => {
      const bx = M + i * (boxW + 10);
      doc.fill(i === 0 ? C.ink : C.mist);
      d.roundedRect(bx, doc.y, boxW, 70, 10, 10, "F");
      figure(doc, bx + 12, doc.y + 20, boxW - 24, l, v, n, i === 0);
    });
    doc.y += 92;
  }

  const inside = [
    "Premium for each plan in every payment mode",
    ...(many ? ["The options side by side"] : []),
    "What each plan pays, and when",
    "Charts and a year-by-year table of premiums, payouts and life cover",
    "Important information",
  ];
  doc.ensure(30 + inside.length * 15 + 110);
  doc.font("semi", 10, C.ink);
  doc.text("Inside this quotation", M, doc.y);
  doc.y += 6;
  inside.forEach((t, i) => {
    doc.font("semi", 9, C.green);
    doc.text(String(i + 1).padStart(2, "0"), M, doc.y + 14 + i * 15);
    doc.font("body", 9.5, C.ink);
    doc.text(t, M + 20, doc.y + 14 + i * 15);
  });
  doc.y += 14 + inside.length * 15 + 16;

  const a = q.agent;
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

function comparePage(doc: Doc, q: QuoteDoc) {
  doc.page();
  const os = q.options;
  const anyMl = os.some((o) => o.marketLinked);
  doc.heading("The options side by side", `Each column is one option as quoted. Expected amounts include bonus at LIC's current rates and are not guaranteed.${anyMl ? " Market-linked plans show the fund value if funds earn 4% or 8% a year, the two rates IRDAI allows." : ""}`);
  const hasSingle = os.some((o) => o.singleOutgo > 0);
  const row = (label: string, f: (o: OptionResult) => string) => [label, ...os.map((o) => doc.t(f(o)))];
  const body = [
    row("Plans", (o) => o.lines.map((l) => `${l.planName}, ${short(l.sumAssured)}`).join("\n")),
    row("Premium a year", (o) => (o.annualOutgo ? rupees(o.annualOutgo) : "–")),
    ...(hasSingle ? [row("Single premium", (o) => (o.singleOutgo ? rupees(o.singleOutgo) : "–"))] : []),
    row("Total premiums", (o) => rupees(o.totalPremium)),
    row("Life cover from day one", (o) => rupees(o.initialCover)),
    row("Money back, guaranteed", (o) => (o.totalPayout ? rupees(o.totalPayout) : "–")),
    row("Money back, expected", (o) => (!o.totalPayoutProjected ? "–" : o.marketLinked ? `${rupees(o.totalPayoutLow)} at 4%\n${rupees(o.totalPayoutProjected)} at 8%` : rupees(o.totalPayoutProjected))),
    row("Yearly return on savings", (o) => (o.irrProjected === null ? "–" : o.marketLinked ? `${pct(o.irrLow ?? 0)} at 4%\n${pct(o.irrProjected)} at 8%` : o.irrGuaranteed !== null && Math.abs(o.irrGuaranteed - o.irrProjected) > 0.0005 ? `${pct(o.irrProjected)} with bonus\n${o.irrGuaranteed < 0 ? "guaranteed alone: less than premiums" : `${pct(o.irrGuaranteed)} guaranteed`}` : pct(o.irrProjected))),
  ];
  const colW = (CW - 130) / os.length;
  autoTable(doc.d, {
    ...tableTheme(doc),
    startY: doc.y,
    head: [["", ...os.map((o) => doc.t(o.name))]],
    body,
    styles: { ...tableTheme(doc).styles, fontSize: 9, cellPadding: 6, valign: "top" },
    columnStyles: Object.fromEntries([[0, { cellWidth: 130, textColor: C.muted }], ...os.map((_, i) => [i + 1, { cellWidth: colW, halign: "right" as const }])]),
    didParseCell: (h) => {
      if (h.section === "head" && h.column.index > 0) h.cell.styles.halign = "right";
      if (h.section === "body" && h.row.index === 0 && h.column.index > 0) { h.cell.styles.halign = "left"; h.cell.styles.fontSize = 8.5; }
    },
  });
  doc.y = lastY(doc) + 26;
  doc.ensure(40 + os.length * 76);
  doc.font("semi", 11, C.ink);
  doc.text("Money in and money back", M, doc.y);
  doc.y += 12;
  for (const o of os) {
    doc.font("semi", 9, C.ink);
    doc.text(o.name, M, doc.y + 8);
    doc.y += 14;
    doc.y += hbars(doc, M, doc.y, CW, o.marketLinked ? [
      { label: "Total premiums", value: o.totalPremium, color: C.grey },
      { label: "If funds earn 4%", value: o.totalPayoutLow, color: C.green },
      { label: "If funds earn 8%", value: o.totalPayoutProjected, color: C.greenLight },
    ] : [
      { label: "Total premiums", value: o.totalPremium, color: C.grey },
      { label: "Money back, guaranteed", value: o.totalPayout, color: C.green },
      { label: "Money back, expected", value: o.totalPayoutProjected, color: C.greenLight },
    ]) + 6;
  }
}

function modeTable(doc: Doc, q: QuoteDoc, o: OptionResult) {
  const keys = ["yearly", "half-yearly", "quarterly", "monthly"] as const;
  const head = ["Plan", "Sum assured", "Yearly", "Half-yearly", "Quarterly", "Monthly"];
  const regular = o.lines.filter((l) => l.line.ppt !== 1);
  const chosen: [number, number][] = [];
  const body: unknown[][] = o.lines.map((l, r) => {
    const mp = modePremiums(l, q.gstRate);
    if (l.line.ppt === 1) {
      chosen.push([r, 2]);
      return [doc.t(planLabel(q, l)), doc.money(l.sumAssured), { content: doc.t(`${rupees(l.installment)} single premium, paid once${l.premiumIsEstimate ? " *" : ""}`), colSpan: 4, styles: { halign: "left" } }];
    }
    const cells = keys.map((k, i) => {
      const m = mp.find((x) => x.mode === k);
      if (k === l.line.mode) chosen.push([r, i + 2]);
      return m && m.amount !== null ? doc.t(`${rupees(m.amount)}${l.premiumIsEstimate ? " *" : ""}`) : "–";
    });
    return [doc.t(planLabel(q, l)), doc.money(l.sumAssured), ...cells];
  });
  const totals = regular.length > 1 ? keys.map((k) => {
    const amounts = regular.map((l) => modePremiums(l, q.gstRate).find((x) => x.mode === k)?.amount ?? null);
    return amounts.every((a) => a !== null) ? doc.money((amounts as number[]).reduce((t, a) => t + a, 0)) : "–";
  }) : null;
  if (totals) body.push([{ content: "Total per installment", styles: { fontStyle: "bold" } }, "", ...totals.map((t) => ({ content: t, styles: { fontStyle: "bold" } }))]);
  autoTable(doc.d, {
    ...tableTheme(doc),
    startY: doc.y,
    head: [head],
    body: body as never,
    columnStyles: { 0: { cellWidth: 140 }, 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" }, 5: { halign: "right" } },
    didParseCell: (h) => {
      if (h.section === "head" && h.column.index > 0) h.cell.styles.halign = "right";
      if (h.section === "body" && chosen.some(([r, c]) => r === h.row.index && c === h.column.index)) {
        h.cell.styles.fillColor = C.mist;
        h.cell.styles.fontStyle = "bold";
        h.cell.styles.textColor = C.greenDark;
      }
    },
  });
  doc.y = lastY(doc) + 8;
  const exact = o.lines.some((l) => !l.premiumIsEstimate);
  const notes = [
    "Premium per installment. The mode quoted is highlighted.",
    "Mode rebates applied: yearly 2%, half-yearly 1%.",
    `GST: ${q.gstRate ? pct(q.gstRate, 2) : "nil on individual life insurance from 22 September 2025"}.`,
    ...(exact ? ["Where the exact premium from LIC's quotation was entered, only that mode is shown."] : []),
    ...(o.lines.some((l) => l.premiumIsEstimate) ? ["* Indicative, from LIC brochure sample rates; LIC's official quotation is final."] : []),
  ];
  doc.para(notes.join(" "), M, CW, 8, 1.4, "body", C.muted);
  doc.y += 16;
}

function planCard(doc: Doc, q: QuoteDoc, l: LineResult) {
  const plan = q.plans.get(l.planId);
  if (!plan) return;
  const optLabel = plan.options?.find((x) => x.id === l.line.option)?.label;
  const b = plan.benefits;
  const payouts: [string, string][] =
    plan.category === "protection" ? [["On survival to the end", "Nothing: pure life cover"]]
    : b.healthCover ? [["On diagnosis of a covered illness", "Lump sum and income, per the plan"]]
    : l.marketLinked ? [
        ["Guaranteed on maturity", "Nothing: market-linked"],
        ["Fund value if funds earn 4%", doc.money(l.maturityLow)],
        ["Fund value if funds earn 8%", doc.money(l.maturityProjected)],
      ]
    : [
        ...(l.maturityGuaranteed ? [["Maturity, guaranteed", doc.money(l.maturityGuaranteed)]] as [string, string][] : []),
        ...(l.maturityProjected ? [["Maturity, expected", doc.money(l.maturityProjected)]] as [string, string][] : []),
        ...(l.totalPayout > l.maturityGuaranteed ? [["All payouts, guaranteed", doc.money(l.totalPayout)], ["All payouts, expected", doc.money(l.totalPayoutProjected)]] as [string, string][] : []),
      ];
  const kv: [string, string][] = [
    ["Life assured", doc.t(`${l.insuredName}, age ${l.insuredAge}`)],
    ...(optLabel ? [["Plan option", doc.t(optLabel)]] as [string, string][] : []),
    [plan.inputKind === "annualPremium" && l.line.ppt === 1 ? "Single premium" : amountLabel(plan), doc.money(l.line.amount || l.sumAssured)],
    ...(plan.inputKind !== "sumAssured" && l.sumAssured ? [["Sum assured", doc.money(l.sumAssured)]] as [string, string][] : []),
    ["Policy term", `${l.line.term} years`],
    ["Premium paying term", l.line.ppt === 1 ? "Single premium" : `${l.line.ppt} years`],
    ["Premium", premiumText(doc, l)],
    ["Death benefit in year 1", doc.money(l.initialCover)],
    ...payouts,
    ["Last premium", l.line.ppt === 1 ? "At start" : String(l.rows[Math.min(l.line.ppt, l.rows.length) - 1]?.calendarYear ?? "")],
    ...(plan.category !== "pension" && l.rows[l.line.term - 1] ? [["Policy term ends", String(l.rows[l.line.term - 1].calendarYear)]] as [string, string][] : []),
    ...(b.coverAfterMaturity ? [["Free cover after maturity", doc.t(`${short((b.coverAfterMaturity.pct / 100) * l.sumAssured)} to age ${b.coverAfterMaturity.tillAge}`)]] as [string, string][] : []),
  ];
  const leftW = CW * 0.54;
  doc.ensure(Math.max(130, kv.length * 14 + 20));
  const top = doc.y;
  doc.font("body", 8.5, C.muted);
  doc.text(`${CATEGORY_INFO[plan.category].label} · Plan ${plan.planNo}${plan.uin ? ` · UIN ${plan.uin}` : ""}`, M + 14, top + 10);
  doc.font("head", 15, C.ink);
  doc.text(plan.name, M + 14, top + 28, { maxWidth: leftW });
  doc.y = top + 34;
  doc.para(plan.tagline, M + 14, leftW, 9.5, 1.4, "body", C.ink);
  for (const h of plan.highlights.slice(0, 4)) doc.para("•  " + h, M + 14, leftW, 8.5, 1.4, "body", C.muted);
  const kvX = M + CW * 0.58, kvW = CW * 0.42;
  let ky = top + 6;
  for (const [a, v] of kv) {
    doc.font("body", 8.5, C.muted);
    doc.text(a, kvX, ky + 9);
    doc.font("semi", 8.5, C.ink);
    doc.text(v, kvX + kvW, ky + 9, { align: "right" });
    ky += 14;
  }
  const bottom = Math.max(doc.y, ky);
  doc.fill(CATEGORY_INFO[plan.category].color.match(/\w\w/g)!.map((h) => parseInt(h, 16)) as RGB);
  doc.d.rect(M, top, 4, bottom - top, "F");
  doc.y = bottom + 20;
}

function yearTable(doc: Doc, o: OptionResult) {
  const mlAll = o.marketLinked, mlSome = !mlAll && o.lines.some((l) => l.marketLinked);
  doc.ensure(120);
  doc.font("semi", 11, C.ink);
  doc.text("Year by year", M, doc.y + 4);
  doc.y += 12;
  // Every year while premiums are paid or payouts change, then every 5th year.
  const all = trimRows(o.rows, 100);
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
    head: [mlAll
      ? ["Year", "Age", "Premium", "Paid so far", "Money back if funds earn 4%", "Money back if funds earn 8%", "Received so far (at 8%)", "Life cover (at 8%)"]
      : ["Year", "Age", "Premium", "Paid so far", mlSome ? "Money back (guaranteed, or at 4%)" : "Money back (guaranteed)", mlSome ? "Money back (expected, or at 8%)" : "Money back (expected)", "Received so far (expected)", "Life cover"]],
    body: shown.map(({ r, paid, got }) => {
      const low = mlAll || mlSome ? r.payoutLow ?? r.payout : r.payout;
      return [
        `${r.calendarYear} (yr ${r.year})`, String(r.age), r.premium ? doc.money(r.premium) : "–", doc.money(paid),
        low ? doc.money(low) : "–", r.payoutProjected ? doc.money(r.payoutProjected) : "–", doc.money(got), doc.money(r.coverProjected),
      ];
    }),
    styles: { ...tableTheme(doc).styles, fontSize: 7.5, cellPadding: 3.2, halign: "right" },
    columnStyles: { 0: { halign: "left", cellWidth: 66 }, 1: { cellWidth: 28 } },
    didParseCell: (h) => {
      if (h.section === "head") h.cell.styles.halign = h.column.index === 0 ? "left" : "right";
      const x = shown[h.row.index];
      if (h.section === "body" && x && (x.r.payout > 0 || (mlAll || mlSome) && x.r.payoutProjected > 0)) h.cell.styles.fillColor = C.mist;
    },
  });
  doc.y = lastY(doc) + 8;
  const skipped = shown.length < all.length;
  doc.para(
    `${skipped ? "Every year is shown while premiums are paid or payouts change; after that, every fifth year. " : ""}Age is the age of ${o.coverOnChild ? "the child" : o.lines.some((l) => l.line.child) ? "the proposer" : "the life assured"}. ${mlAll ? "Market-linked: nothing is guaranteed; the fund value depends on how the funds perform and is shown if funds earn 4% or 8% a year, after charges." : `Expected amounts use LIC's latest declared bonus rates and are not guaranteed.${mlSome ? " Market-linked plans are shown at 4% and 8% a year fund growth, after charges, and are not guaranteed." : ""}`} Highlighted rows are years with money paid out. ${mlAll ? "Life cover is the higher of the sum assured and the fund value at 8%." : "Life cover includes bonus accrued so far."}`,
    M, CW, 8, 1.4, "body", C.muted,
  );
}

function optionPages(doc: Doc, q: QuoteDoc, o: OptionResult) {
  doc.page();
  const many = q.options.length > 1;
  const plans = o.lines.map((l) => l.planName).join(" + ");
  doc.heading(many ? o.name : "Quotation details", many && plans !== o.name ? plans : undefined);
  doc.y += 10;
  doc.font("semi", 11, C.ink);
  doc.text("Premium in every payment mode", M, doc.y);
  doc.y += 8;
  modeTable(doc, q, o);
  doc.ensure(40);
  doc.font("semi", 11, C.ink);
  doc.text(o.lines.length > 1 ? "What each plan pays" : "What the plan pays", M, doc.y);
  doc.y += 14;
  for (const l of o.lines) planCard(doc, q, l);
  doc.ensure(190);
  doc.font("semi", 11, C.ink);
  doc.text("Money in and out, year by year", M, doc.y);
  cashflowChart(doc, M, doc.y + 10, CW, 140, o.rows, o.marketLinked ? "all" : o.lines.some((l) => l.marketLinked) ? "some" : "none");
  doc.y += 180;
  if (o.initialCover > 0) {
    doc.ensure(160);
    doc.font("semi", 11, C.ink);
    doc.text(`Life cover on ${o.coverOnChild ? o.lines[0].insuredName || "the child" : q.client.name || "the life assured"}`, M, doc.y);
    coverChart(doc, M, doc.y + 10, CW, 110, o.rows, o.marketLinked ? "all" : o.lines.some((l) => l.marketLinked) ? "some" : "none");
    doc.y += 150;
  }
  yearTable(doc, o);
}

function notesPage(doc: Doc, q: QuoteDoc) {
  doc.ensure(300);
  if (doc.y > M + 40) doc.y += 20;
  doc.heading("Important information");
  const notes = [
    "This quotation is an illustration prepared by your LIC agent. It is not an LIC document or a contract. The policy document and LIC's sales brochure for each plan are final.",
    "Premiums marked * are estimates calibrated to sample premiums in LIC's sales brochures. The exact premium depends on date of birth, underwriting and rebates, and is confirmed on LIC's official quotation.",
    `Expected (non-guaranteed) amounts assume LIC's latest declared bonus rates continue${q.bonusFactor !== 1 ? ` at ${Math.round(q.bonusFactor * 100)}% of current rates` : ""}. Future bonuses depend on LIC's experience and may be higher or lower.`,
    ...(q.options.some((o) => o.lines.some((l) => l.marketLinked)) ? ["Market-linked (unit-linked) plans guarantee no maturity amount. As IRDAI requires, their fund value is illustrated at 4% and 8% a year gross fund growth, after the plan's charges. These are not the upper or lower limits of what the client might get back; the actual value depends on how the chosen funds perform, and the investment risk is borne by the policyholder."] : []),
    `GST on individual life insurance premiums: ${q.gstRate ? pct(q.gstRate, 2) : "nil (exempted from 22 September 2025)"}.`,
    "Tax benefits, if any, depend on the tax regime chosen and prevailing tax laws.",
    "Riders, medical requirements and acceptance are subject to LIC's underwriting.",
    "Surrendering a policy in the early years can return less than the premiums paid.",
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
  doc.text(`Agent${q.agent.name ? ": " + q.agent.name : ""}`, M, doc.y + 14);
  doc.text(`Client${q.client.name ? ": " + q.client.name : ""}`, W - M - 200, doc.y + 14);
  doc.y += 30;
}

function footers(doc: Doc, q: QuoteDoc) {
  const n = doc.d.getNumberOfPages();
  for (let i = 2; i <= n; i++) {
    doc.d.setPage(i);
    doc.stroke(C.line, 0.5);
    doc.d.line(M, H - 40, W - M, H - 40);
    doc.font("body", 7.5, C.muted);
    doc.text(`${q.client.name || "Client"} · Quotation ${q.ref} · ${q.date}${q.agent.name ? ` · ${q.agent.name}` : ""}`, M, H - 26);
    doc.text(`Illustration only, not an LIC document · Page ${i} of ${n}`, W - M, H - 26, { align: "right" });
  }
  doc.d.setPage(1);
  doc.font("body", 7.5, C.muted);
  doc.text("Illustration only, not an LIC document. Expected amounts include non-guaranteed bonus. See Important information.", W / 2, H - 22, { align: "center" });
}

export async function buildPdf(q: QuoteDoc): Promise<Blob> {
  const fonts = await loadFonts();
  const doc = new Doc(fonts);
  doc.d.setProperties({ title: `LIC quotation for ${q.client.name || "client"}`, subject: "LIC policy quotation", author: q.agent.name || "LIC agent", creator: "PlanMitra" });
  coverPage(doc, q);
  if (q.options.length > 1) comparePage(doc, q);
  for (const o of q.options) optionPages(doc, q, o);
  notesPage(doc, q);
  footers(doc, q);
  return doc.d.output("blob");
}
