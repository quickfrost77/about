import { useEffect, useState } from "react";
import { parseMoney, rupees } from "../lib/format";

const PATHS: Record<string, string> = {
  shield: "M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5z",
  mic: "M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0M12 17v4m-4 0h8",
  spark: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z",
  download: "M12 3v12m0 0l-5-5m5 5l5-5M4 21h16",
  copy: "M8 8h11v13H8zM5 16H4V3h11v1",
  plus: "M12 5v14M5 12h14",
  x: "M6 6l12 12M18 6L6 18",
  save: "M5 3h11l3 3v15H5zM8 3v6h8V3M8 21v-7h8v7",
  arrow: "M5 12h14m-6-6l6 6-6 6",
  back: "M19 12H5m6-6l-6 6 6 6",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 9a8 8 0 0 1 16 0",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14",
  whatsapp: "M4 20l1.3-4A8 8 0 1 1 8 18.7zM9 9c0 3 3 6 6 6l1.5-1.5-2-1-1 1c-1-.5-2-1.5-2.5-2.5l1-1-1-2z",
  check: "M5 12l5 5L20 7",
  stop: "M7 7h10v10H7z",
};

export function Icon({ name, size = 20 }: { name: keyof typeof PATHS | string; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name] ?? ""} />
    </svg>
  );
}

/** Rupee input that understands "12 lakh", "1.5 cr", "8k". */
export function MoneyInput({ value, onChange, id, placeholder }: { value: number; onChange: (v: number) => void; id?: string; placeholder?: string }) {
  const [text, setText] = useState(value ? rupees(value).replace("₹", "") : "");
  const [focus, setFocus] = useState(false);
  useEffect(() => {
    if (!focus) setText(value ? rupees(value).replace("₹", "") : "");
  }, [value, focus]);
  return (
    <input
      id={id}
      inputMode="decimal"
      placeholder={placeholder ?? "e.g. 12 lakh"}
      value={text}
      onFocus={() => setFocus(true)}
      onChange={(e) => {
        setText(e.target.value);
        const v = parseMoney(e.target.value);
        onChange(v ?? 0);
      }}
      onBlur={() => setFocus(false)}
    />
  );
}

export function NumInput({ value, onChange, min, max, id }: { value: number | null; onChange: (v: number) => void; min?: number; max?: number; id?: string }) {
  return (
    <input
      id={id}
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      value={value ?? ""}
      onChange={(e) => {
        const v = e.target.value === "" ? NaN : Number(e.target.value);
        if (!Number.isNaN(v)) onChange(v);
      }}
    />
  );
}

export function useToast(): [string, (msg: string) => void] {
  const [msg, setMsg] = useState("");
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(""), 3500);
    return () => clearTimeout(t);
  }, [msg]);
  return [msg, setMsg];
}

export function Meter({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className={"meter" + (value > max * 1.02 ? " over" : "")} role="meter" aria-valuenow={Math.round(value)} aria-valuemax={Math.round(max)}>
      <i style={{ width: pct + "%" }} />
    </div>
  );
}
