import { useEffect, useRef, useState } from "react";
import type { Child, ClientProfile, GoalKey } from "../engine/types";
import { GOAL_LABEL } from "../engine/needs";
import { Icon, MoneyInput, NumInput } from "./common";
import { runtime, type Provider } from "../ai/client";
import { short } from "../lib/format";

interface Props {
  notes: string;
  profile: ClientProfile;
  intake: { filled: string[]; missing: string[]; source: "ai" | "engine" } | null;
  isSample: boolean;
  provider: Provider;
  busy: boolean;
  onNotes: (t: string) => void;
  onProfile: (p: ClientProfile) => void;
  onFill: () => void;
  onStop: () => void;
  onAnalyse: () => void;
  onSample: () => void;
  onNew: () => void;
}

interface Dictation {
  start: () => Promise<void>;
  stop: () => Promise<void>;
  onFinal: (cb: (e: { text: string }) => void) => void;
  onPartial: (cb: (e: { text: string }) => void) => void;
  onState: (cb: (e: { state: string; reason?: string }) => void) => void;
}

const GOALS: GoalKey[] = ["protection", "childEducation", "childMarriage", "retirement", "wealth", "regularIncome", "taxSaving", "health", "legacy"];

export function Intake(p: Props) {
  const c = p.profile;
  const set = (patch: Partial<ClientProfile>) => p.onProfile({ ...c, ...patch });
  const [dict, setDict] = useState<Dictation | null>(null);
  const [listening, setListening] = useState(false);
  const [partial, setPartial] = useState("");
  const notesRef = useRef(p.notes);
  notesRef.current = p.notes;
  const [budgetMonthly, setBudgetMonthly] = useState(true);

  useEffect(() => {
    const rt = runtime();
    if (!rt) return;
    let alive = true;
    rt.use("dictation").then((d: Dictation | null) => {
      if (!alive || !d) return;
      d.onFinal(({ text }) => {
        const cur = notesRef.current;
        p.onNotes((cur ? cur.replace(/\s*$/, " ") : "") + text);
        setPartial("");
      });
      d.onPartial(({ text }) => setPartial(text));
      d.onState(({ state }) => setListening(state === "listening"));
      setDict(d);
    }).catch(() => {});
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleMic = () => {
    if (!dict) return;
    if (listening) dict.stop().catch(() => {});
    else dict.start().catch(() => setListening(false));
  };

  const setChild = (i: number, patch: Partial<Child>) => set({ children: c.children.map((k, j) => (j === i ? { ...k, ...patch } : k)) });
  const toggleGoal = (g: GoalKey) => set({ goals: c.goals.includes(g) ? c.goals.filter((x) => x !== g) : [...c.goals, g] });
  const filled = new Set(p.intake?.filled ?? []);
  const mark = (k: string) => (filled.has(k) ? " ✓" : "");

  return (
    <>
      <div className="band">
        <div className="wrap grid" style={{ gap: 14 }}>
          <div className="spread">
            <h1>Who are we planning for?</h1>
            <div className="row">
              <button className="btn small" onClick={p.onNew}><Icon name="plus" />New client</button>
              <button className="btn small" onClick={p.onSample}>Load sample</button>
            </div>
          </div>
          <p className="muted" style={{ maxWidth: 720 }}>
            Write or {dict ? "speak" : "paste"} your notes about the client in any order: age, family, income, loans, existing policies, goals and budget.
            {p.provider === "offline" ? " The built-in reader fills the fact-find below." : " Claude fills the fact-find below."}
          </p>
          <label>
            <span className="visually-hidden">Client notes</span>
            <textarea value={p.notes + (partial ? " " + partial : "")} onChange={(e) => p.onNotes(e.target.value)} placeholder="e.g. Suresh, 38, runs a textile shop in Tiruppur, earns 18 lakh, wife 35, son 10, wants child education and pension, can pay 15k a month…" />
          </label>
          <div className="row">
            {dict && (
              <button className={"btn mic" + (listening ? " on" : "")} onClick={toggleMic} aria-pressed={listening} aria-label={listening ? "Stop dictation" : "Dictate notes"} title={listening ? "Stop" : "Speak notes"}>
                <Icon name={listening ? "stop" : "mic"} />
              </button>
            )}
            {p.busy ? (
              <button className="btn primary" onClick={p.onStop}><span className="spin" /> Reading notes… Stop</button>
            ) : (
              <button className="btn primary" onClick={p.onFill} disabled={!p.notes.trim()}><Icon name="spark" />{p.provider === "offline" ? "Fill the form" : "Fill with AI"}</button>
            )}
            <button className="btn" onClick={p.onAnalyse} disabled={c.age <= 0}>Recommend plans<Icon name="arrow" /></button>
            {p.isSample && <span className="sample">Sample client: replace with your own notes</span>}
          </div>
          {p.intake && (
            <div className="small" style={{ background: "rgba(0,0,0,.14)", borderRadius: 12, padding: "10px 14px" }}>
              <b>{p.intake.source === "ai" ? "Filled by Claude" : "Filled by the built-in reader"}:</b> {p.intake.filled.length} fields. Check them below.
              {p.intake.missing.length > 0 && <> Still to ask: {p.intake.missing.join(" · ")}</>}
            </div>
          )}
        </div>
      </div>

      <section>
        <div className="wrap grid g2">
          <div className="card grid">
            <h3>Client</h3>
            <div className="grid g2">
              <label><span>Name{mark("name")}</span><input value={c.name} onChange={(e) => set({ name: e.target.value })} /></label>
              <label><span>Age{mark("age")}</span><NumInput value={c.age} min={0} max={99} onChange={(v) => set({ age: v })} /></label>
              <label><span>Gender{mark("gender")}</span>
                <select value={c.gender} onChange={(e) => set({ gender: e.target.value as ClientProfile["gender"] })}><option value="male">Male</option><option value="female">Female</option></select>
              </label>
              <label><span>Tobacco{mark("smoker")}</span>
                <select value={c.smoker ? "y" : "n"} onChange={(e) => set({ smoker: e.target.value === "y" })}><option value="n">Non-smoker</option><option value="y">Smoker / tobacco user</option></select>
              </label>
              <label><span>City{mark("city")}</span><input value={c.city} onChange={(e) => set({ city: e.target.value })} /></label>
              <label><span>Occupation{mark("occupation")}</span><input value={c.occupation} onChange={(e) => set({ occupation: e.target.value })} /></label>
              <label><span>Phone (for WhatsApp)</span><input inputMode="tel" value={c.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="10-digit mobile" /></label>
            </div>
          </div>

          <div className="card grid">
            <h3>Family</h3>
            <div className="grid g2">
              <label><span>Spouse age{mark("spouseAge")}</span><input inputMode="numeric" value={c.spouseAge ?? ""} placeholder="Leave blank if single" onChange={(e) => set({ spouseAge: e.target.value ? Number(e.target.value) || null : null })} /></label>
              <label><span>Spouse earns?{mark("spouseWorking")}</span>
                <select value={c.spouseWorking ? "y" : "n"} onChange={(e) => set({ spouseWorking: e.target.value === "y" })}><option value="n">No (dependent)</option><option value="y">Yes, earns</option></select>
              </label>
            </div>
            <div className="grid" style={{ gap: 8 }}>
              <span className="small muted"><b>Children{mark("children")}</b></span>
              {c.children.map((k, i) => (
                <div key={i} className="row" style={{ flexWrap: "nowrap" }}>
                  <input aria-label={`Child ${i + 1} name`} value={k.name} placeholder={`Child ${i + 1}`} onChange={(e) => setChild(i, { name: e.target.value })} />
                  <input aria-label={`Child ${i + 1} age`} style={{ maxWidth: 80 }} inputMode="numeric" value={k.age} onChange={(e) => setChild(i, { age: Math.max(0, Math.min(25, Number(e.target.value) || 0)) })} />
                  <select aria-label={`Child ${i + 1} gender`} style={{ maxWidth: 110 }} value={k.gender ?? ""} onChange={(e) => setChild(i, { gender: (e.target.value || undefined) as Child["gender"] })}>
                    <option value="">–</option><option value="male">Boy</option><option value="female">Girl</option>
                  </select>
                  <button className="btn ghost small" aria-label="Remove child" onClick={() => set({ children: c.children.filter((_, j) => j !== i) })}><Icon name="x" /></button>
                </div>
              ))}
              <button className="btn small" style={{ justifySelf: "start" }} onClick={() => set({ children: [...c.children, { name: "", age: 1 }] })}><Icon name="plus" />Add child</button>
            </div>
          </div>

          <div className="card grid">
            <h3>Money</h3>
            <div className="grid g2">
              <label><span>Annual income{mark("annualIncome")}</span><MoneyInput value={c.annualIncome} onChange={(v) => set({ annualIncome: v })} /></label>
              <label><span>Monthly expenses{mark("monthlyExpenses")}</span><MoneyInput value={c.monthlyExpenses} onChange={(v) => set({ monthlyExpenses: v })} placeholder="optional" /></label>
              <label><span>Existing life cover{mark("existingCover")}</span><MoneyInput value={c.existingCover} onChange={(v) => set({ existingCover: v })} placeholder="0" /></label>
              <label><span>Loans outstanding{mark("loans")}</span><MoneyInput value={c.loans} onChange={(v) => set({ loans: v })} placeholder="0" /></label>
              <label><span>Savings & investments{mark("savings")}</span><MoneyInput value={c.savings} onChange={(v) => set({ savings: v })} placeholder="0" /></label>
              <label><span>Existing policies{mark("existingPolicies")}</span><input value={c.existingPolicies} onChange={(e) => set({ existingPolicies: e.target.value })} placeholder="e.g. Jeevan Anand 5L (2015)" /></label>
            </div>
          </div>

          <div className="card grid">
            <h3>Goals{mark("goals")}</h3>
            <div className="chips">
              {GOALS.map((g) => (
                <button key={g} className="chip" aria-pressed={c.goals.includes(g)} onClick={() => toggleGoal(g)}>{GOAL_LABEL[g]}</button>
              ))}
            </div>
            <div className="grid g2">
              {c.children.length > 0 && <label><span>Education cost today (per child)</span><MoneyInput value={c.educationCost} onChange={(v) => set({ educationCost: v })} /></label>}
              {c.children.length > 0 && <label><span>Wedding cost today (per child)</span><MoneyInput value={c.marriageCost} onChange={(v) => set({ marriageCost: v })} /></label>}
              <label><span>Retire at age</span><NumInput value={c.retireAge} min={40} max={80} onChange={(v) => set({ retireAge: v })} /></label>
              <label><span>Pension wanted / month (today's ₹)</span><MoneyInput value={c.retirementMonthly} onChange={(v) => set({ retirementMonthly: v })} placeholder="optional" /></label>
            </div>
          </div>

          <div className="card grid" style={{ gridColumn: "1/-1" }}>
            <h3>Budget and preferences</h3>
            <div className="grid g4">
              <label>
                <span>Premium budget{mark("budgetAnnual")} {c.budgetAnnual > 0 && <em className="tiny">({short(c.budgetAnnual)}/yr)</em>}</span>
                <div className="row" style={{ flexWrap: "nowrap" }}>
                  <MoneyInput value={budgetMonthly ? Math.round(c.budgetAnnual / 12) : c.budgetAnnual} onChange={(v) => set({ budgetAnnual: budgetMonthly ? v * 12 : v })} placeholder="blank = suggest" />
                  <select aria-label="Budget period" style={{ maxWidth: 120 }} value={budgetMonthly ? "m" : "y"} onChange={(e) => setBudgetMonthly(e.target.value === "m")}>
                    <option value="m">/ month</option><option value="y">/ year</option>
                  </select>
                </div>
              </label>
              <label><span>Risk appetite{mark("risk")}</span>
                <select value={c.risk} onChange={(e) => set({ risk: e.target.value as ClientProfile["risk"] })}>
                  <option value="conservative">Safe: guaranteed only</option><option value="moderate">Balanced</option><option value="aggressive">Growth: market-linked OK</option>
                </select>
              </label>
              <label><span>Pay premiums for{mark("pptPreference")}</span>
                <select value={c.pptPreference} onChange={(e) => set({ pptPreference: e.target.value as ClientProfile["pptPreference"] })}>
                  <option value="any">No preference</option><option value="short">Few years (5–10)</option><option value="medium">Medium (12–16)</option><option value="long">Many years (small premium)</option>
                </select>
              </label>
              <label><span>Other notes</span><input value={c.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Health, plans, concerns" /></label>
            </div>
            <div className="row" style={{ justifyContent: "flex-end" }}>
              <button className="btn green" onClick={p.onAnalyse} disabled={c.age <= 0}>Recommend plans<Icon name="arrow" /></button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
