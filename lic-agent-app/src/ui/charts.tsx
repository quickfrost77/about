import { useEffect, useRef, useState } from "react";
import type { YearRow } from "../engine/types";
import { short } from "../lib/format";

function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(640);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(280, el.clientWidth)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

/** Shows rows up to the last year with any money movement or cover, capped for readability. */
function trimRows(rows: YearRow[], maxYears = 45): YearRow[] {
  let last = 0;
  rows.forEach((r, i) => { if (r.premium || r.payoutProjected) last = i; });
  const end = Math.min(rows.length, Math.max(last + 2, 10), maxYears);
  return rows.slice(0, end);
}

/** Premiums below the line, payouts above (guaranteed solid, bonus lighter). */
/** ml: whether market-linked plans are in it; their lower bar is the fund at 4% and the upper the extra at 8%. */
export function CashflowChart({ rows, height = 240, ml = "none" }: { rows: YearRow[]; height?: number; ml?: "none" | "all" | "some" }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const data = trimRows(rows);
  const padL = 56, padR = 8, padT = 14, padB = 28;
  const maxUp = niceMax(Math.max(1, ...data.map((r) => r.payoutProjected)));
  const maxDown = niceMax(Math.max(1, ...data.map((r) => r.premium)));
  const plotH = height - padT - padB;
  const upH = (plotH * maxUp) / (maxUp + maxDown);
  const zero = padT + upH;
  const scale = plotH / (maxUp + maxDown);
  const bw = (w - padL - padR) / Math.max(1, data.length);
  const labelEvery = Math.ceil(data.length / Math.max(2, Math.floor((w - padL) / 48)));
  return (
    <div ref={ref}>
      <svg className="chart" width={w} height={height} role="img" aria-label="Premiums paid and money received each year">
        <line x1={padL} x2={w - padR} y1={zero} y2={zero} stroke="var(--muted)" strokeWidth="1" />
        <text x={padL - 6} y={padT + 10} textAnchor="end" fontSize="11" fill="var(--muted)">{short(maxUp)}</text>
        <text x={padL - 6} y={height - padB} textAnchor="end" fontSize="11" fill="var(--muted)">−{short(maxDown)}</text>
        <text x={padL - 6} y={zero + 4} textAnchor="end" fontSize="11" fill="var(--muted)">0</text>
        {data.map((r, i) => {
          const x = padL + i * bw + bw * 0.15;
          const bwi = Math.max(1, bw * 0.7);
          const base = r.payoutLow ?? r.payout;
          const g = base * scale, p = (r.payoutProjected - base) * scale, prem = r.premium * scale;
          return (
            <g key={r.year}>
              {prem > 0 && <rect x={x} y={zero} width={bwi} height={prem} fill="var(--muted)" opacity=".55"><title>{`${r.calendarYear}: you pay ${short(r.premium)}`}</title></rect>}
              {g > 0 && <rect x={x} y={zero - g} width={bwi} height={g} fill="var(--green)"><title>{`${r.calendarYear}: ${ml === "all" ? "at 4%" : ml === "some" ? "guaranteed, or at 4%" : "guaranteed"} ${short(base)}`}</title></rect>}
              {p > 0 && <rect x={x} y={zero - g - p} width={bwi} height={p} fill="var(--green)" opacity=".4"><title>{`${r.calendarYear}: ${ml === "all" ? "at 8%" : ml === "some" ? "with bonus, or at 8%" : "with bonus"} ${short(r.payoutProjected)}`}</title></rect>}
              {i % labelEvery === 0 && <text x={x + bwi / 2} y={height - 8} textAnchor="middle" fontSize="11" fill="var(--muted)">{r.calendarYear}</text>}
            </g>
          );
        })}
      </svg>
      <div className="legend">
        <span><i style={{ background: "var(--muted)", opacity: 0.55 }} />Premium you pay</span>
        <span><i style={{ background: "var(--green)" }} />{ml === "all" ? "If funds earn 4%" : ml === "some" ? "Guaranteed, or market-linked at 4%" : "Guaranteed money back"}</span>
        <span><i style={{ background: "var(--green)", opacity: 0.4 }} />{ml === "all" ? "Extra if funds earn 8%" : ml === "some" ? "Bonus, or market-linked at 8%" : "Expected bonus (not guaranteed)"}</span>
      </div>
    </div>
  );
}

/** Life cover on the client's life, year by year. */
export function CoverChart({ rows, height = 200, ml = "none" }: { rows: YearRow[]; height?: number; ml?: "none" | "all" | "some" }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const data = trimRows(rows.filter((r) => r.age <= 100), 60);
  const padL = 56, padR = 8, padT = 12, padB = 28;
  const max = niceMax(Math.max(1, ...data.map((r) => r.coverProjected)));
  const x = (i: number) => padL + (i * (w - padL - padR)) / Math.max(1, data.length);
  const y = (v: number) => padT + (1 - v / max) * (height - padT - padB);
  const step = (key: "cover" | "coverProjected") =>
    data.map((r, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(r[key])}L${x(i + 1)},${y(r[key])}`).join("") + `L${x(data.length)},${y(0)}L${x(0)},${y(0)}Z`;
  const labelEvery = Math.ceil(data.length / Math.max(2, Math.floor((w - padL) / 56)));
  return (
    <div ref={ref}>
      <svg className="chart" width={w} height={height} role="img" aria-label="Life cover by year">
        {[0.5, 1].map((f) => (
          <g key={f}>
            <line x1={padL} x2={w - padR} y1={y(max * f)} y2={y(max * f)} stroke="var(--line)" />
            <text x={padL - 6} y={y(max * f) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{short(max * f)}</text>
          </g>
        ))}
        <path d={step("coverProjected")} fill="var(--green)" opacity=".25" />
        <path d={step("cover")} fill="var(--green)" opacity=".85" />
        <line x1={padL} x2={w - padR} y1={y(0)} y2={y(0)} stroke="var(--muted)" />
        {data.map((r, i) => (i % labelEvery === 0 ? <text key={r.year} x={x(i) + 2} y={height - 8} fontSize="11" fill="var(--muted)">{`${r.calendarYear} · ${r.age}`}</text> : null))}
      </svg>
      <div className="legend">
        <span><i style={{ background: "var(--green)", opacity: 0.85 }} />{ml === "all" ? "Sum assured" : "Guaranteed life cover"}</span>
        <span><i style={{ background: "var(--green)", opacity: 0.25 }} />{ml === "all" ? "Fund value at 8%, when higher" : ml === "some" ? "With bonus, or fund at 8%" : "With bonus accrued"}</span>
        <span>Axis: year · age</span>
      </div>
    </div>
  );
}

/** Simple horizontal bars: paid vs guaranteed vs expected, one group per package. */
export function MoneyBars({ items }: { items: { label: string; paid: number; guaranteed: number; expected: number }[] }) {
  const max = Math.max(1, ...items.flatMap((i) => [i.paid, i.expected]));
  return (
    <div className="bars">
      {items.map((i) => (
        <div key={i.label} className="grid" style={{ gap: 6 }}>
          <b className="small">{i.label}</b>
          {[
            ["You pay", i.paid, "var(--muted)"],
            ["Guaranteed back", i.guaranteed, "var(--green)"],
            ["Expected back", i.expected, "color-mix(in srgb,var(--green) 45%,transparent)"],
          ].map(([l, v, c]) => (
            <div className="bar" key={l as string}>
              <span className="muted">{l as string}</span>
              <div className="meter"><i style={{ width: `${((v as number) / max) * 100}%`, background: c as string }} /></div>
              <b>{short(v as number)}</b>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
