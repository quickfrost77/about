// Indian-style money and number formatting (lakh / crore).

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** ₹12,34,567 */
export function rupees(n: number): string {
  if (!Number.isFinite(n)) return "–";
  return (n < 0 ? "−₹" : "₹") + inr.format(Math.round(Math.abs(n)));
}

/** ₹12.3 L, ₹1.25 Cr, ₹45,000 — short form for cards and charts. */
export function short(n: number): string {
  if (!Number.isFinite(n)) return "–";
  const a = Math.abs(n);
  const sign = n < 0 ? "−" : "";
  if (a >= 1e7) return `${sign}₹${trim(a / 1e7, a >= 1e9 ? 0 : 2)} Cr`;
  if (a >= 1e5) return `${sign}₹${trim(a / 1e5, a >= 1e6 ? 1 : 2)} L`;
  return sign + "₹" + inr.format(Math.round(a));
}

function trim(v: number, digits: number): string {
  return v.toFixed(digits).replace(/\.0+$/, "").replace(/(\.\d*?)0+$/, "$1");
}

export function pct(v: number | null, digits = 1): string {
  if (v === null || !Number.isFinite(v)) return "–";
  return (v * 100).toFixed(digits) + "%";
}

export function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/**
 * Parse an Indian money phrase: "12 lakh", "1.5 cr", "12L", "₹45,000", "8k", "1 crore".
 * Returns rupees, or null if nothing numeric is found.
 */
export function parseMoney(text: string): number | null {
  const m = String(text)
    .toLowerCase()
    .replace(/,/g, "")
    .match(/(\d+(?:\.\d+)?)\s*(crores?|cr|lakhs?|lacs?|lac|l|thousand|k)?\b/);
  if (!m) return null;
  const v = parseFloat(m[1]);
  const unit = m[2] || "";
  if (/^c/.test(unit)) return Math.round(v * 1e7);
  if (/^l/.test(unit)) return Math.round(v * 1e5);
  if (unit === "k" || unit === "thousand") return Math.round(v * 1e3);
  return Math.round(v);
}

/** Round to a "nice" sum assured step: 5k under 1L, 25k under 10L, 1L under 1Cr, else 5L. */
export function roundSA(n: number, step?: number): number {
  const s = step ?? (n < 1e5 ? 5000 : n < 1e6 ? 25000 : n < 1e7 ? 100000 : 500000);
  return Math.max(s, Math.round(n / s) * s);
}

export function todayLocal(): string {
  const d = new Date();
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}
