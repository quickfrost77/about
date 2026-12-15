import { useEffect, useMemo, useRef, useState } from "react";
import type { Client, Gender, LineResult, Mode, OptionResult, PolicyLine, QuoteOption } from "../engine/types";
import type { Plan } from "../engine/plan";
import { CATEGORY_INFO } from "../engine/plan";
import { isApproxNote, MODE_INFO } from "../engine/calc";
import { lifeOf, UNSET, type ComputedQuote, type Needed } from "../engine/quote";
import type { Session } from "../state";
import { messageFacts, modeLabel, modePremiums, quoteTitle, type QuoteDoc } from "../quotedoc";
import { Icon, MoneyInput, NumInput } from "./common";
import { CashflowChart, CoverChart } from "./charts";
import { pct, rupees, short } from "../lib/format";
import { LANGUAGES } from "../ai/prompts";
import { offlineMessage } from "../ai/offline";
import { runtime, type Provider } from "../ai/client";

interface Dictation {
  start: () => Promise<void>;
  stop: () => Promise<void>;
  onFinal: (cb: (e: { text: string }) => void) => void;
  onPartial: (cb: (e: { text: string }) => void) => void;
  onState: (cb: (e: { state: string; reason?: string }) => void) => void;
}

/** The viewer's speech as text, where the page is allowed it; null elsewhere. */
function useDictation(onText: (t: string) => void) {
  const [dict, setDict] = useState<Dictation | null>(null);
  const [listening, setListening] = useState(false);
  const [partial, setPartial] = useState("");
  const cb = useRef(onText);
  cb.current = onText;
  useEffect(() => {
    const rt = runtime();
    if (!rt) return;
    let alive = true;
    rt.use("dictation").then((d: Dictation | null) => {
      if (!alive || !d) return;
      d.onFinal(({ text }) => { cb.current(text); setPartial(""); });
      d.onPartial(({ text }) => setPartial(text));
      d.onState(({ state }) => setListening(state === "listening"));
      setDict(d);
    }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const toggle = () => {
    if (!dict) return;
    if (listening) dict.stop().catch(() => {});
    else dict.start().catch(() => setListening(false));
  };
  return { available: !!dict, listening, partial, toggle };
}

const EXAMPLES = [
  "Ramesh 34 male non-smoker: Jeevan Anand 10 lakh 21 years and Yuva Term 1 crore till 60",
  "Compare Jeevan Labh and Jeevan Lakshya, 10 lakh 21/15, age 35",
  "Amritbaal for a 3 year old girl, 40,000 a year, pay 7 years",
  "43 male, one time 5L, returns in 15 years, high return",
];

interface Props {
  s: Session;
  computed: ComputedQuote;
  doc: QuoteDoc | null;
  plans: Plan[];
  planMap: Map<string, Plan>;
  provider: Provider;
  busy: boolean;
  answerBusy: boolean;
  answerError: string;
  pdfBusy: boolean;
  onRequest: (t: string) => void;
  onMake: (append: boolean) => void;
  onStop: () => void;
  onSample: () => void;
  onClear: () => void;
  onClient: (c: Client) => void;
  onLine: (optionId: string, lineId: string, patch: Partial<PolicyLine>) => void;
  onRemoveLine: (optionId: string, lineId: string) => void;
  onAddPlan: (optionId: string | null, planId: string) => void;
  onRenameOption: (id: string, name: string) => void;
  onRemoveOption: (id: string) => void;
  onAsk: () => void;
  onPdf: () => void;
  onSave: () => void;
  onMessage: (language: string, onText: (t: string) => void) => Promise<string>;
  toast: (m: string) => void;
}

export function QuoteView(p: Props) {
  const { s, computed } = p;
  const req = useRef(s.request);
  req.current = s.request;
  const mic = useDictation((t) => p.onRequest((req.current ? req.current.replace(/\s*$/, " ") : "") + t));
  const hasQuote = s.options.length > 0;
  const results = new Map(computed.options.map((o) => [o.id, o]));

  return (
    <>
      <div className="band">
        <div className="wrap grid" style={{ gap: 14 }}>
          <div className="spread">
            <h1>What quotation do you need?</h1>
            <div className="row">
              {hasQuote && <button className="btn small" onClick={p.onClear}><Icon name="plus" />New quotation</button>}
              {!hasQuote && !s.request && <button className="btn small" onClick={p.onSample}>Try a sample</button>}
            </div>
          </div>
          <p style={{ maxWidth: 760, margin: 0 }}>
            {mic.available ? "Say or type" : "Type"} the plans, sum assured or premium, term and the client's age, and you get exactly that quotation. No plan in mind? Give the amount, term and age to see the plans that fit.
          </p>
          <label>
            <span className="visually-hidden">Quotation request</span>
            <textarea
              rows={3}
              value={s.request + (mic.partial ? " " + mic.partial : "")}
              onChange={(e) => p.onRequest(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && s.request.trim()) p.onMake(false); }}
              placeholder="e.g. Ramesh 34 male, Jeevan Anand 10 lakh 21 years and Yuva Term 1 crore till 60, monthly"
            />
          </label>
          <div className="row">
            {mic.available && (
              <button className={"btn mic" + (mic.listening ? " on" : "")} onClick={mic.toggle} aria-pressed={mic.listening} aria-label={mic.listening ? "Stop dictation" : "Dictate the request"} title={mic.listening ? "Stop" : "Speak"}>
                <Icon name={mic.listening ? "stop" : "mic"} />
              </button>
            )}
            {p.busy ? (
              <button className="btn primary" onClick={p.onStop}><span className="spin" /> Reading… Stop</button>
            ) : (
              <>
                <button className="btn primary" onClick={() => p.onMake(false)} disabled={!s.request.trim()}><Icon name="spark" />{hasQuote ? "Make a new quotation" : "Make quotation"}</button>
                {hasQuote && <button className="btn" onClick={() => p.onMake(true)} disabled={!s.request.trim()}><Icon name="plus" />Add to this quotation</button>}
              </>
            )}
            {s.isSample && <span className="sample">Sample request: replace with your own</span>}
          </div>
          {!hasQuote && !s.request && (
            <div className="chips" aria-label="Examples">
              {EXAMPLES.map((x) => <button key={x} className="chip" style={{ background: "rgba(255,255,255,.12)", color: "#fff", borderColor: "rgba(255,255,255,.35)" }} onClick={() => p.onRequest(x)}>{x}</button>)}
            </div>
          )}
          {s.source && (
            <div className="small" style={{ background: "rgba(0,0,0,.14)", borderRadius: 12, padding: "10px 14px" }}>
              <b>{s.source === "ai" ? "Read by Claude" : "Read by the built-in reader"}.</b> Check the details below; change anything that's not what you asked.
              {s.notes.map((n) => <div key={n}>{n}</div>)}
            </div>
          )}
        </div>
      </div>

      <section>
        <div className="wrap grid" style={{ gap: 18 }}>
          {computed.needed.length > 0 && <NeededPanel needed={computed.needed} client={s.client} options={s.options} settled={computed.settled} planMap={p.planMap} onClient={p.onClient} onLine={p.onLine} />}

          {hasQuote && <ClientCard client={s.client} onClient={p.onClient} />}

          {s.options.map((o) => (
            <OptionCard
              key={o.id}
              option={o}
              result={results.get(o.id) ?? null}
              many={s.options.length > 1}
              client={s.client}
              settled={computed.settled}
              plans={p.plans}
              planMap={p.planMap}
              gstRate={p.doc?.gstRate ?? 0}
              onLine={p.onLine}
              onRemoveLine={p.onRemoveLine}
              onAddPlan={p.onAddPlan}
              onRename={p.onRenameOption}
              onRemove={p.onRemoveOption}
            />
          ))}

          {hasQuote && (
            <label className="row small" style={{ gap: 8 }}>
              <span>Compare with another plan</span>
              <PlanSelect plans={p.plans} onPick={(id) => p.onAddPlan(null, id)} label="Add as a new option…" />
            </label>
          )}

          {computed.options.length > 1 && <CompareTable options={computed.options} />}

          {s.question && (
            <div className="card grid" style={{ gap: 8 }}>
              <h3>Your question</h3>
              <p style={{ margin: 0 }}><i>{s.question}</i></p>
              {p.answerBusy ? <p className="muted"><span className="spin" /> Working it out from the quotation…</p>
                : s.answer ? <p style={{ margin: 0 }}>{s.answer}</p>
                : p.provider === "offline" ? <p className="small muted" style={{ margin: 0 }}>Answering questions needs AI. The figures above have the answer.</p>
                : computed.needed.length ? <p className="small muted" style={{ margin: 0 }}>Fill in what's still needed above, then I'll answer from the quotation.</p>
                : <div className="row">{p.answerError && <span className="small muted">{p.answerError}</span>}<button className="btn small" onClick={p.onAsk}><Icon name="spark" />Answer from the quotation</button></div>}
            </div>
          )}

          {p.doc && (computed.needed.length
            ? <div className="card small muted">The PDF and the WhatsApp message are ready once the details above under "To finish the quotation" are filled in.</div>
            : <SharePanel doc={p.doc} provider={p.provider} pdfBusy={p.pdfBusy} onPdf={p.onPdf} onSave={p.onSave} onMessage={p.onMessage} toast={p.toast} />)}
        </div>
      </section>
    </>
  );
}

function PlanSelect({ plans, onPick, label }: { plans: Plan[]; onPick: (id: string) => void; label: string }) {
  return (
    <select style={{ width: 280 }} value="" onChange={(e) => e.target.value && onPick(e.target.value)} aria-label={label}>
      <option value="">{label}</option>
      {Object.entries(CATEGORY_INFO).map(([k, info]) => (
        <optgroup key={k} label={info.label}>
          {plans.filter((pl) => pl.category === k).map((pl) => <option key={pl.id} value={pl.id}>{pl.name} ({pl.planNo})</option>)}
        </optgroup>
      ))}
    </select>
  );
}

function Toggle<T extends string | boolean>({ value, options, onChange, label }: { value: T | null; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="row" role="group" aria-label={label} style={{ gap: 6 }}>
      {options.map(([v, l]) => (
        <button key={String(v)} className={"btn small" + (value === v ? " primary" : "")} aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>
      ))}
    </div>
  );
}

function NeededPanel({ needed, client, options, settled, planMap, onClient, onLine }: {
  needed: Needed[]; client: Client; options: QuoteOption[]; settled: Map<string, PolicyLine>; planMap: Map<string, Plan>;
  onClient: (c: Client) => void; onLine: (o: string, l: string, patch: Partial<PolicyLine>) => void;
}) {
  const lineOf = (n: Needed) => (n.lineId ? settled.get(n.lineId) ?? options.find((o) => o.id === n.optionId)?.lines.find((l) => l.id === n.lineId) : undefined);
  return (
    <div className="card grid" style={{ gap: 12, borderColor: "var(--green)", boxShadow: "inset 0 0 0 1px var(--green)" }}>
      <h3>To finish the quotation</h3>
      <div className="grid g3" style={{ alignItems: "end" }}>
        {needed.map((n) => {
          const key = n.key + (n.lineId ?? "");
          const l = lineOf(n);
          const plan = l ? planMap.get(l.planId) : undefined;
          switch (n.key) {
            case "client.age":
              return <label key={key}><span>{n.label}</span><NumInput value={client.age} min={0} max={99} onChange={(v) => onClient({ ...client, age: v })} /></label>;
            case "client.gender":
              return <div key={key} className="grid" style={{ gap: 6 }}><span className="small">{n.label}</span><Toggle<Gender> label={n.label} value={client.gender} options={[["male", "Male"], ["female", "Female"]]} onChange={(g) => onClient({ ...client, gender: g })} /></div>;
            case "client.smoker":
              return <div key={key} className="grid" style={{ gap: 6 }}><span className="small">{n.label}</span><Toggle<"no" | "yes"> label={n.label} value={client.smoker === null ? null : client.smoker ? "yes" : "no"} options={[["no", "No"], ["yes", "Yes"]]} onChange={(v) => onClient({ ...client, smoker: v === "yes" })} /></div>;
            case "child.age":
              return l ? <label key={key}><span>{n.label}</span><NumInput value={l.child?.age ?? null} min={0} max={25} onChange={(v) => onLine(n.optionId!, l.id, { child: { name: l.child?.name ?? "", gender: l.child?.gender ?? null, age: v } })} /></label> : null;
            case "child.gender":
              return l ? <div key={key} className="grid" style={{ gap: 6 }}><span className="small">{n.label}</span><Toggle<Gender> label={n.label} value={l.child?.gender ?? null} options={[["male", "Boy"], ["female", "Girl"]]} onChange={(g) => onLine(n.optionId!, l.id, { child: { name: l.child?.name ?? "", age: l.child?.age ?? null, gender: g } })} /></div> : null;
            case "amount":
              return l && plan ? <label key={key}><span>{n.label}</span><MoneyInput value={0} onChange={(v) => onLine(n.optionId!, l.id, { amount: v, targetPremium: null })} /></label> : null;
          }
        })}
      </div>
    </div>
  );
}

function ClientCard({ client, onClient }: { client: Client; onClient: (c: Client) => void }) {
  const set = (patch: Partial<Client>) => onClient({ ...client, ...patch });
  return (
    <div className="card grid" style={{ gap: 10 }}>
      <h3>Client</h3>
      <div className="grid g4" style={{ alignItems: "end" }}>
        <label><span>Name</span><input value={client.name} onChange={(e) => set({ name: e.target.value })} placeholder="For the PDF" /></label>
        <label><span>Age</span><NumInput value={client.age} min={0} max={99} onChange={(v) => set({ age: v })} /></label>
        <label><span>Gender</span>
          <select value={client.gender ?? ""} onChange={(e) => set({ gender: (e.target.value || null) as Gender | null })}><option value="">Not given</option><option value="male">Male</option><option value="female">Female</option></select>
        </label>
        <label><span>Tobacco</span>
          <select value={client.smoker === null ? "" : client.smoker ? "y" : "n"} onChange={(e) => set({ smoker: e.target.value === "" ? null : e.target.value === "y" })}><option value="">Not given</option><option value="n">Non-smoker</option><option value="y">Smoker / tobacco user</option></select>
        </label>
        <label><span>Mobile (for WhatsApp)</span><input inputMode="tel" value={client.phone} onChange={(e) => set({ phone: e.target.value })} /></label>
      </div>
    </div>
  );
}

const ASSUMED_LABEL: Record<string, string> = { term: "term", ppt: "paying term", mode: "mode", option: "plan option" };

function amountLabel(p: Plan) {
  return p.inputKind === "sumAssured" ? "Sum assured" : p.inputKind === "annualPremium" ? "Yearly premium" : "Purchase price";
}

function OptionCard({ option, result, many, client, settled, plans, planMap, gstRate, onLine, onRemoveLine, onAddPlan, onRename, onRemove }: {
  option: QuoteOption; result: OptionResult | null; many: boolean; client: Client; settled: Map<string, PolicyLine>; plans: Plan[]; planMap: Map<string, Plan>; gstRate: number;
  onLine: (o: string, l: string, patch: Partial<PolicyLine>) => void; onRemoveLine: (o: string, l: string) => void; onAddPlan: (o: string, planId: string) => void;
  onRename: (id: string, name: string) => void; onRemove: (id: string) => void;
}) {
  const lineResults = new Map((result?.lines ?? []).map((l) => [l.line.id, l]));
  return (
    <div className="card grid" style={{ gap: 14 }}>
      <div className="spread">
        <label style={{ flex: "1 1 260px" }}><span className="visually-hidden">Option name</span>
          <input value={option.name} onChange={(e) => onRename(option.id, e.target.value)} style={{ fontFamily: "var(--head)", fontSize: 22, fontWeight: 700 }} />
        </label>
        <div className="row">
          {result && (
            <span className="small">{result.annualOutgo > 0 ? <><b style={{ fontSize: 18 }}>{rupees(result.annualOutgo)}</b> a year{result.singleOutgo ? ` + ${rupees(result.singleOutgo)} once` : ""}</> : <><b style={{ fontSize: 18 }}>{rupees(result.singleOutgo)}</b> once</>}{result.initialCover ? ` · cover ${short(result.initialCover)}` : ""}</span>
          )}
          {many && <button className="btn small ghost" onClick={() => onRemove(option.id)}><Icon name="trash" />Remove option</button>}
        </div>
      </div>
      <div className="lines">
        {option.lines.map((stored) => {
          const l = settled.get(stored.id) ?? stored;
          const plan = planMap.get(l.planId);
          if (!plan) return null;
          return <LineEditor key={l.id} optionId={option.id} line={l} plan={plan} client={client} result={lineResults.get(l.id) ?? null} gstRate={gstRate} onLine={onLine} onRemove={onRemoveLine} />;
        })}
      </div>
      <label className="row small" style={{ gap: 8 }}><span>Add a plan to {many ? "this option" : "this quotation"}</span><PlanSelect plans={plans} onPick={(id) => onAddPlan(option.id, id)} label="Choose a plan…" /></label>
      {result && <OptionDetails result={result} client={client} />}
    </div>
  );
}

function LineEditor({ optionId, line: l, plan, client, result: r, gstRate, onLine, onRemove }: {
  optionId: string; line: PolicyLine; plan: Plan; client: Client; result: LineResult | null; gstRate: number;
  onLine: (o: string, l: string, patch: Partial<PolicyLine>) => void; onRemove: (o: string, l: string) => void;
}) {
  const who = lifeOf(plan, l, client);
  const terms = who ? plan.terms(who.age) : [];
  const ppts = who && l.term !== UNSET ? plan.ppts(l.term, who.age) : [];
  const set = (patch: Partial<PolicyLine>) => onLine(optionId, l.id, patch);
  const child = l.child ?? { name: "", age: null, gender: null };
  const warnings = r ? r.warnings.filter((w) => !isApproxNote(w)) : [];
  const assumed = (l.assumed ?? []).filter((f) => f !== "mode");
  return (
    <div className="line">
      <div className="title grid" style={{ gap: 4 }}>
        <span className="tiny" style={{ color: CATEGORY_INFO[plan.category].color, fontWeight: 700 }}>{CATEGORY_INFO[plan.category].label}</span>
        <b>{plan.name} <span className="muted tiny">(plan {plan.planNo})</span></b>
        {plan.insured === "child" && (
          <div className="row" style={{ gap: 6 }}>
            <label style={{ flex: "2 1 90px" }}><span className="tiny">Child's name</span><input value={child.name} onChange={(e) => set({ child: { ...child, name: e.target.value } })} /></label>
            <label style={{ flex: "1 1 60px" }}><span className="tiny">Age</span><NumInput value={child.age} min={0} max={25} onChange={(v) => set({ child: { ...child, age: v } })} /></label>
            <label style={{ flex: "1 1 80px" }}><span className="tiny">Gender</span>
              <select value={child.gender ?? ""} onChange={(e) => set({ child: { ...child, gender: (e.target.value || null) as Gender | null } })}><option value="">–</option><option value="male">Boy</option><option value="female">Girl</option></select>
            </label>
          </div>
        )}
        {plan.options && (
          <label><span className="tiny">Plan option</span>
            <select value={l.option ?? plan.defaultOption} onChange={(e) => set({ option: e.target.value, premiumOverride: null })}>
              {plan.options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
          </label>
        )}
      </div>
      <label><span className="tiny">{plan.inputKind === "annualPremium" && l.ppt === 1 ? "Single premium" : amountLabel(plan)}</span><MoneyInput value={l.amount} onChange={(v) => set({ amount: v, targetPremium: null, premiumOverride: null })} /></label>
      <label><span className="tiny">{plan.category === "pension" && plan.inputKind === "purchasePrice" ? "Deferment (yrs)" : "Term (yrs)"}</span>
        <select value={l.term} disabled={!who} onChange={(e) => {
          const term = Number(e.target.value);
          const allowed = who ? plan.ppts(term, who.age) : [];
          set({ term, ppt: allowed.includes(l.ppt) ? l.ppt : UNSET, premiumOverride: null, assumed: (l.assumed ?? []).filter((f) => f !== "term").concat(allowed.includes(l.ppt) ? [] : ["ppt"]) });
        }}>
          {l.term === UNSET && <option value={UNSET}>{who ? "Choose" : "Needs age"}</option>}
          {l.term !== UNSET && !terms.includes(l.term) && <option value={l.term}>{l.term}{who ? " (not allowed)" : ""}</option>}
          {terms.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </label>
      <label><span className="tiny">Pay for (yrs)</span>
        <select value={l.ppt} disabled={!who || l.term === UNSET} onChange={(e) => set({ ppt: Number(e.target.value), premiumOverride: null })}>
          {l.ppt === UNSET && <option value={UNSET}>–</option>}
          {l.ppt !== UNSET && !ppts.includes(l.ppt) && <option value={l.ppt}>{l.ppt === 1 ? "Single" : l.ppt}{who ? " (not allowed)" : ""}</option>}
          {ppts.map((t) => <option key={t} value={t}>{t === 1 ? "Single" : t}</option>)}
        </select>
      </label>
      <label><span className="tiny">Mode</span>
        <select value={l.mode} disabled={l.ppt === 1} onChange={(e) => set({ mode: e.target.value as Mode, premiumOverride: null })}>
          {Object.entries(MODE_INFO).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
      </label>
      <label><span className="tiny">{r && !r.premiumIsEstimate ? "Premium (LIC quote)" : "LIC exact premium"}</span>
        <input inputMode="numeric" placeholder={r ? rupees(r.installment) : "–"} value={l.premiumOverride ?? ""} title="Enter the exact premium per installment from LIC's quote to replace the estimate" onChange={(e) => {
          const v = Number(e.target.value.replace(/[^\d.]/g, ""));
          set({ premiumOverride: v > 0 ? v : null });
        }} />
      </label>
      <button className="btn ghost small" aria-label={`Remove ${plan.name}`} onClick={() => onRemove(optionId, l.id)}><Icon name="trash" /></button>
      {r && (
        <div style={{ gridColumn: "1/-1" }} className="grid" >
          <div className="row small" style={{ gap: 6 }}>
            {modePremiums(r, gstRate).map((m) => (
              <span key={m.mode} className="tag" style={m.mode === l.mode || m.mode === "single" ? { background: "var(--ink)", color: "#fff" } : undefined}>
                {m.label}: {m.amount !== null ? rupees(m.amount) : "–"}
              </span>
            ))}
            {r.premiumIsEstimate && <span className="tag warn" title="Estimated from LIC brochure sample rates. Enter LIC's exact premium to replace it.">estimate</span>}
          </div>
          <div className="row small muted">
            <span>Sum assured {rupees(r.sumAssured)}</span>
            <span>· death benefit {short(r.initialCover)}</span>
            {r.maturityProjected > 0 && <span>· maturity {r.maturityGuaranteed > 0 ? `${short(r.maturityGuaranteed)} guaranteed, ` : ""}{short(r.maturityProjected)} expected in {new Date().getFullYear() + r.maturityYear - 1}</span>}
            {r.totalPayout > r.maturityGuaranteed && <span>· other payouts {short(r.totalPayout - r.maturityGuaranteed)} guaranteed</span>}
            {l.targetPremium ? <span>· sum assured sized for {l.ppt === 1 ? `a single premium of ${rupees(l.targetPremium)}` : `${rupees(l.targetPremium)} a year`}</span> : null}
          </div>
        </div>
      )}
      {assumed.length > 0 && (
        <div style={{ gridColumn: "1/-1" }} className="small muted">Not in your request, so the app chose the {assumed.map((f) => ASSUMED_LABEL[f]).join(" and ")}: change {assumed.length > 1 ? "them" : "it"} above if needed.</div>
      )}
      {warnings.length > 0 && <div style={{ gridColumn: "1/-1" }} className="notice">{warnings.join(" · ")}</div>}
    </div>
  );
}

export function keyYears(rows: { year: number; premium: number; payoutProjected: number }[], maxRows = 40): number[] {
  const years = new Set<number>();
  rows.forEach((r, i) => {
    if (i < 3 || r.payoutProjected > 0 || (i > 0 && rows[i - 1].premium > 0 && r.premium === 0) || (r.year % 5 === 0 && (r.premium > 0 || i < 40))) years.add(r.year);
  });
  return [...years].sort((a, b) => a - b).slice(0, maxRows);
}

function OptionDetails({ result, client }: { result: OptionResult; client: Client }) {
  const years = useMemo(() => keyYears(result.rows), [result.rows]);
  return (
    <details className="card flat">
      <summary>Totals, charts and year-by-year</summary>
      <div className="grid" style={{ gap: 14, marginTop: 10 }}>
        <div className="figs" style={{ color: "var(--ink)" }}>
          <div className="fig"><span>Total premiums</span><b>{short(result.totalPremium)}</b></div>
          <div className="fig"><span>Guaranteed back</span><b>{short(result.totalPayout)}</b></div>
          <div className="fig"><span>Expected back (with bonus)</span><b>{short(result.totalPayoutProjected)}</b>{result.irrProjected !== null && <span>about {pct(result.irrProjected)} a year on savings</span>}</div>
        </div>
        <div className="grid g2">
          <div className="grid"><h3>Money in and out, year by year</h3><CashflowChart rows={result.rows} /></div>
          <div className="grid"><h3>Life cover on {result.coverOnChild ? result.lines[0].insuredName || "the child" : client.name || "the client"}</h3><CoverChart rows={result.rows} /></div>
        </div>
        <div className="scroll">
          <table>
            <thead><tr><th>Year</th><th>Age</th><th>Premium</th><th>Money back (guaranteed)</th><th>Money back (expected)</th><th>Life cover</th></tr></thead>
            <tbody>
              {result.rows.filter((r) => years.includes(r.year)).map((r) => (
                <tr key={r.year}><td>{r.calendarYear} (yr {r.year})</td><td>{r.age}</td><td>{r.premium ? rupees(r.premium) : "–"}</td><td>{r.payout ? rupees(r.payout) : "–"}</td><td>{r.payoutProjected ? rupees(r.payoutProjected) : "–"}</td><td>{rupees(r.coverProjected)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </details>
  );
}

function CompareTable({ options }: { options: OptionResult[] }) {
  const rows: [string, (o: OptionResult) => string][] = [
    ["Plans", (o) => o.lines.map((l) => l.planName).join(" + ")],
    ["Premium", (o) => [o.annualOutgo ? `${rupees(o.annualOutgo)} a year` : "", o.singleOutgo ? `${rupees(o.singleOutgo)} once` : ""].filter(Boolean).join(" + ")],
    ["Total premiums", (o) => rupees(o.totalPremium)],
    ["Life cover, year 1", (o) => rupees(o.initialCover)],
    ["Money back, guaranteed", (o) => rupees(o.totalPayout)],
    ["Money back, expected", (o) => rupees(o.totalPayoutProjected)],
    ["Maturity, expected", (o) => { const m = o.lines.reduce((t, l) => t + l.maturityProjected, 0); return m ? rupees(m) : "–"; }],
  ];
  return (
    <div className="card grid">
      <h3>Side by side</h3>
      <div className="scroll">
        <table>
          <thead><tr><th /> {options.map((o) => <th key={o.id}>{o.name}</th>)}</tr></thead>
          <tbody>{rows.map(([label, f]) => <tr key={label}><td><b>{label}</b></td>{options.map((o) => <td key={o.id}>{f(o)}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

function SharePanel({ doc, provider, pdfBusy, onPdf, onSave, onMessage, toast }: {
  doc: QuoteDoc; provider: Provider; pdfBusy: boolean; onPdf: () => void; onSave: () => void;
  onMessage: (language: string, onText: (t: string) => void) => Promise<string>; toast: (m: string) => void;
}) {
  const facts = useMemo(() => messageFacts(doc), [doc]);
  const title = quoteTitle(doc);
  const base = offlineMessage({ clientName: doc.client.name, agentName: doc.agent.name, agentPhone: doc.agent.phone, title, facts });
  const [lang, setLang] = useState("English");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const text = msg ?? base;
  const phone = doc.client.phone.replace(/\D/g, "").replace(/^0/, "");
  const wa = `https://wa.me/${phone.length === 10 ? "91" + phone : phone}?text=${encodeURIComponent(text)}`;
  const write = async () => {
    setBusy(true);
    try {
      setMsg(await onMessage(lang, (t) => setMsg(t)));
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const estimates = doc.options.some((o) => o.lines.some((l) => l.premiumIsEstimate));
  return (
    <div className="grid g2" style={{ alignItems: "start" }}>
      <div className="card grid">
        <h3>Quotation PDF</h3>
        <p className="small muted" style={{ margin: 0 }}>
          {doc.options.length > 1 ? `${doc.options.length} options side by side, then each option` : "Premium in every mode"} with benefits, charts and a year-by-year illustration.
          {estimates ? " Premiums marked as estimates: enter LIC's exact premium above to print it instead." : ""}
        </p>
        <div className="row">
          <button className="btn primary" onClick={onPdf} disabled={pdfBusy}>{pdfBusy ? <span className="spin" /> : <Icon name="download" />}Download PDF</button>
          <button className="btn" onClick={onSave}><Icon name="save" />Save quotation</button>
        </div>
        {!doc.agent.name && <p className="tiny muted" style={{ margin: 0 }}>Add your name and agency code in Settings to print them on the PDF.</p>}
      </div>
      <div className="card grid">
        <div className="spread"><h3><Icon name="whatsapp" /> WhatsApp message</h3>
          <div className="row">
            <select aria-label="Message language" style={{ width: 140 }} value={lang} onChange={(e) => setLang(e.target.value)}>{LANGUAGES.map((l) => <option key={l}>{l}</option>)}</select>
            {provider !== "offline" && <button className="btn small" onClick={write} disabled={busy}>{busy ? <span className="spin" /> : <Icon name="spark" />}Write</button>}
          </div>
        </div>
        {provider === "offline" && lang !== "English" && <p className="tiny muted" style={{ margin: 0 }}>Other languages need AI. Showing English.</p>}
        <textarea rows={7} value={text} onChange={(e) => setMsg(e.target.value)} aria-label="Message text" />
        <div className="row">
          <button className="btn small" onClick={() => navigator.clipboard?.writeText(text).then(() => toast("Message copied"), () => toast("Select the text and copy it"))}><Icon name="copy" />Copy</button>
          <a className="btn small green" href={wa} target="_blank" rel="noreferrer"><Icon name="whatsapp" />Open WhatsApp</a>
        </div>
        {!phone && <span className="tiny muted">Add the client's mobile above to open their chat directly.</span>}
      </div>
    </div>
  );
}

export { modeLabel };
