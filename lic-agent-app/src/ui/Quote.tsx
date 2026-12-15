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
  const many = s.options.length > 1;
  const ready = !!p.doc && computed.needed.length === 0 && computed.options.length > 0;

  return (
    <>
      <div className={"band" + (hasQuote ? " compact" : "")}>
        <div className="wrap grid" style={{ gap: hasQuote ? 10 : 14 }}>
          <div className="spread">
            {hasQuote ? <h2 style={{ fontSize: 22 }}>Quotation request</h2> : <h1>What quotation do you need?</h1>}
            <div className="row">
              {hasQuote && <button className="btn small" onClick={p.onClear}><Icon name="plus" />New quotation</button>}
              {!hasQuote && !s.request && <button className="btn small" onClick={p.onSample}>Try a sample</button>}
            </div>
          </div>
          {!hasQuote && (
            <p style={{ maxWidth: 760, margin: 0 }}>
              {mic.available ? "Say or type" : "Type"} the plans, sum assured or premium, term and the client's age, and you get exactly that quotation. No plan in mind? Give the amount, term and age to see the plans that fit.
            </p>
          )}
          <label>
            <span className="visually-hidden">Quotation request</span>
            <textarea
              rows={hasQuote ? 2 : 3}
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
          {s.source && s.notes.length > 0 && (
            <div className="small" style={{ background: "rgba(0,0,0,.14)", borderRadius: 12, padding: "8px 14px" }}>
              {s.notes.map((n) => <div key={n}>{n}</div>)}
            </div>
          )}
        </div>
      </div>

      <section>
        <div className="wrap grid" style={{ gap: 18 }}>
          {computed.needed.length > 0 && <NeededPanel needed={computed.needed} client={s.client} options={s.options} settled={computed.settled} planMap={p.planMap} onClient={p.onClient} onLine={p.onLine} />}

          {hasQuote && <ClientStrip client={s.client} source={s.source} onClient={p.onClient} />}

          {hasQuote && (
            <div className="results">
              {s.options.map((o) => (
                <ResultCard
                  key={o.id}
                  option={o}
                  result={results.get(o.id) ?? null}
                  many={many}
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
            </div>
          )}

          {hasQuote && (
            <label className="row small" style={{ gap: 8 }}>
              <span>Compare with another plan</span>
              <PlanSelect plans={p.plans} onPick={(id) => p.onAddPlan(null, id)} label="Add as a new option…" />
            </label>
          )}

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

          {hasQuote && (ready
            ? <ShareBar doc={p.doc!} provider={p.provider} pdfBusy={p.pdfBusy} onPdf={p.onPdf} onSave={p.onSave} onMessage={p.onMessage} toast={p.toast} />
            : computed.needed.length > 0 && <div className="card small muted">The PDF and the WhatsApp message are ready once the details under "To finish the quotation" are filled in.</div>)}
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

function ClientStrip({ client, source, onClient }: { client: Client; source: Session["source"]; onClient: (c: Client) => void }) {
  const set = (patch: Partial<Client>) => onClient({ ...client, ...patch });
  return (
    <div className="card flat strip" aria-label="Client">
      <label className="name"><span>Client</span><input value={client.name} onChange={(e) => set({ name: e.target.value })} placeholder="Name, for the PDF" /></label>
      <label className="short"><span>Age</span><NumInput value={client.age} min={0} max={99} onChange={(v) => set({ age: v })} /></label>
      <label><span>Gender</span>
        <select value={client.gender ?? ""} onChange={(e) => set({ gender: (e.target.value || null) as Gender | null })}><option value="">Not given</option><option value="male">Male</option><option value="female">Female</option></select>
      </label>
      <label><span>Tobacco</span>
        <select value={client.smoker === null ? "" : client.smoker ? "y" : "n"} onChange={(e) => set({ smoker: e.target.value === "" ? null : e.target.value === "y" })}><option value="">Not given</option><option value="n">No</option><option value="y">Yes</option></select>
      </label>
      <label><span>Mobile</span><input inputMode="tel" value={client.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="For WhatsApp" /></label>
      {source && <span className="tiny muted" style={{ flexBasis: "100%" }}>{source === "ai" ? "Read by Claude" : "Read by the built-in reader"}: check these details, and change anything that isn't what you asked.</span>}
    </div>
  );
}

const ASSUMED_LABEL: Record<string, string> = { term: "term", ppt: "paying term", mode: "mode", option: "plan option" };

function amountLabel(p: Plan) {
  return p.inputKind === "sumAssured" ? "Sum assured" : p.inputKind === "annualPremium" ? "Yearly premium" : "Purchase price";
}

const yearsOf = (rows: { calendarYear: number; payoutProjected: number }[]) => {
  const paid = rows.filter((r) => r.payoutProjected > 0);
  if (!paid.length) return "";
  const a = paid[0].calendarYear, b = paid[paid.length - 1].calendarYear;
  return a === b ? `in ${a}` : `${a} to ${b}`;
};

function returnNote(r: OptionResult, planMap: Map<string, Plan>) {
  const g = r.irrGuaranteed, p = r.irrProjected ?? 0;
  const mixed = r.lines.some((l) => planMap.get(l.planId)?.category === "protection") ? "on the savings plan, " : "";
  if (g === null || Math.abs(g - p) <= 0.0005) return `${mixed}guaranteed`;
  return g < 0
    ? `${mixed}with bonus · the guaranteed amount alone is less than the premiums`
    : `${mixed}with bonus · ${pct(g)} guaranteed`;
}

const payText = (l: LineResult) =>
  l.line.ppt === 1 ? `${rupees(l.installment)} once` : `${rupees(l.installment)} ${modeLabel(l)}, for ${l.line.ppt} years`;

/** One option as plain figures: what the client pays, gets back, the cover and the return. */
function ResultCard({ option, result, many, client, settled, plans, planMap, gstRate, onLine, onRemoveLine, onAddPlan, onRename, onRemove }: {
  option: QuoteOption; result: OptionResult | null; many: boolean; client: Client; settled: Map<string, PolicyLine>; plans: Plan[]; planMap: Map<string, Plan>; gstRate: number;
  onLine: (o: string, l: string, patch: Partial<PolicyLine>) => void; onRemoveLine: (o: string, l: string) => void; onAddPlan: (o: string, planId: string) => void;
  onRename: (id: string, name: string) => void; onRemove: (id: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [details, setDetails] = useState(false);
  const lineResults = new Map((result?.lines ?? []).map((l) => [l.line.id, l]));
  const open = editing || !result;
  const lineList = option.lines.map((stored) => settled.get(stored.id) ?? stored);
  const cats = [...new Set(lineList.map((l) => planMap.get(l.planId)?.category).filter(Boolean))] as Plan["category"][];
  const pureCover = !!result && result.totalPayoutProjected === 0;
  const annuity = !!result && result.lines.every((l) => planMap.get(l.planId)?.benefits.annuity);
  const firstPension = annuity ? result!.rows.find((r) => r.payout > 0) : undefined;
  const estimate = !!result && result.lines.some((l) => l.premiumIsEstimate);
  const assumed = lineList.flatMap((l) => (l.assumed ?? []).filter((f) => f !== "mode").map((f) => ASSUMED_LABEL[f]));
  const warnings = (result?.lines ?? []).flatMap((l) => l.warnings.filter((w) => !isApproxNote(w)));
  const single = result && result.lines.length === 1 ? result.lines[0] : null;

  return (
    <article className={"card result" + (open || details ? " wide" : "")}>
      <header>
        <div className="grid" style={{ gap: 4 }}>
          <span className="tiny" style={{ fontWeight: 700, color: cats.length === 1 ? CATEGORY_INFO[cats[0]].color : "var(--muted)" }}>
            {cats.map((c) => CATEGORY_INFO[c].label).join(" + ")}
            {single ? ` · plan ${planMap.get(single.planId)?.planNo}` : ""}
          </span>
          <h3>{option.name}</h3>
          <div className="row" style={{ gap: 6 }}>
            {result?.marketLinked && <span className="tag warn">Market-linked: nothing guaranteed</span>}
            {result && !result.marketLinked && result.totalPayout > 0 && <span className="tag">Guaranteed {result.totalPayoutProjected > result.totalPayout ? "+ bonus" : ""}</span>}
            {pureCover && <span className="tag">Pure life cover</span>}
            {estimate && <span className="tag warn" title="Estimated from LIC brochure sample rates. Enter LIC's exact premium under Change details to replace it.">Premium is an estimate</span>}
          </div>
        </div>
        {many && <button className="btn small ghost" onClick={() => onRemove(option.id)} aria-label={`Remove ${option.name}`}><Icon name="trash" /></button>}
      </header>

      {result ? (
        <dl className="facts">
          <div>
            <dt>Client pays</dt>
            <dd>{result.annualOutgo > 0 ? <>{rupees(result.annualOutgo)} <small>a year</small></> : <>{rupees(result.singleOutgo)} <small>once</small></>}</dd>
            <span className="sub">
              {single ? (single.line.ppt === 1 ? "single premium" : `${single.line.mode !== "yearly" ? `${modeLabel(single)} ${rupees(single.installment)} · ` : ""}for ${single.line.ppt} years · ${short(result.totalPremium)} in all`)
                : result.lines.map((l) => `${l.planName}: ${payText(l)}`).join(" · ")}
              {result.annualOutgo > 0 && result.singleOutgo > 0 ? ` · plus ${rupees(result.singleOutgo)} once` : ""}
            </span>
          </div>
          <div>
            <dt>{annuity ? "Pension" : "Gets back"}</dt>
            {annuity && firstPension ? (
              <><dd>{rupees(firstPension.payout)} <small>a year</small></dd><span className="sub">from {firstPension.calendarYear}, for life</span></>
            ) : pureCover ? (
              <><dd>Nothing</dd><span className="sub">on survival: pure life cover</span></>
            ) : result.marketLinked ? (
              <><dd>{short(result.totalPayoutLow)} – {short(result.totalPayoutProjected)}</dd><span className="sub">if funds earn 4% to 8% a year, {yearsOf(result.rows)}. Not guaranteed.</span></>
            ) : result.totalPayoutProjected > result.totalPayout ? (
              <><dd>{short(result.totalPayoutProjected)}</dd><span className="sub">{short(result.totalPayout)} guaranteed, the rest is bonus at current rates · {yearsOf(result.rows)}</span></>
            ) : (
              <><dd>{short(result.totalPayout)}</dd><span className="sub">guaranteed · {yearsOf(result.rows)}</span></>
            )}
          </div>
          <div>
            <dt>Life cover</dt>
            <dd>{result.initialCover ? short(result.initialCover) : "–"}</dd>
            <span className="sub">{result.coverOnChild ? `on ${result.lines[0].insuredName || "the child"}` : "from day one"}</span>
          </div>
          <div>
            <dt>Return a year</dt>
            {result.irrProjected === null ? (
              <><dd>–</dd><span className="sub">{pureCover ? "pure cover: no return" : "not worked out"}</span></>
            ) : result.marketLinked ? (
              <><dd>{pct(result.irrLow ?? 0)} – {pct(result.irrProjected)}</dd><span className="sub">at 4% to 8% fund growth, after charges</span></>
            ) : (
              <><dd>{pct(result.irrProjected)}</dd><span className="sub">{returnNote(result, planMap)}</span></>
            )}
          </div>
        </dl>
      ) : (
        <p className="small muted">Fill in the details below to see the figures.</p>
      )}

      {single && single.line.ppt !== 1 && (
        <p className="tiny muted">
          {modePremiums(single, gstRate).filter((m) => m.amount !== null).map((m) => `${m.label} ${rupees(m.amount!)}`).join(" · ")}
        </p>
      )}
      {result?.marketLinked && (
        <p className="tiny muted">4% and 8% a year are the two rates IRDAI allows for illustrating market-linked plans. Figures are after the plan's charges; actual value depends on fund performance and can be lower or higher.</p>
      )}
      {assumed.length > 0 && !open && <p className="tiny muted">Not in your request, so the app chose the {[...new Set(assumed)].join(" and ")}. Change it under Change details.</p>}
      {warnings.length > 0 && <div className="notice">{warnings.join(" · ")}</div>}

      <div className="row" style={{ gap: 8 }}>
        {result && <button className="btn small" aria-expanded={editing} onClick={() => setEditing(!editing)}>{editing ? "Done" : "Change details"}</button>}
        {result && <button className="btn small ghost" aria-expanded={details} onClick={() => setDetails(!details)}>{details ? "Hide year by year" : "Charts and year by year"}</button>}
      </div>

      {open && (
        <div className="grid" style={{ gap: 12 }}>
          {many && (
            <label style={{ maxWidth: 360 }}><span className="tiny">Option name</span>
              <input value={option.name} onChange={(e) => onRename(option.id, e.target.value)} />
            </label>
          )}
          <div className="lines">
            {lineList.map((l) => {
              const plan = planMap.get(l.planId);
              if (!plan) return null;
              return <LineEditor key={l.id} optionId={option.id} line={l} plan={plan} client={client} result={lineResults.get(l.id) ?? null} gstRate={gstRate} onLine={onLine} onRemove={onRemoveLine} />;
            })}
          </div>
          <label className="row small" style={{ gap: 8 }}><span>Add a plan to {many ? "this option" : "this quotation"}</span><PlanSelect plans={plans} onPick={(id) => onAddPlan(option.id, id)} label="Choose a plan…" /></label>
        </div>
      )}
      {details && result && <OptionDetails result={result} client={client} />}
    </article>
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
  const ml = result.marketLinked ? "all" : result.lines.some((l) => l.marketLinked) ? "some" : "none";
  const lowHead = ml === "all" ? "Money back if funds earn 4%" : ml === "some" ? "Money back (guaranteed, or at 4%)" : "Money back (guaranteed)";
  const highHead = ml === "all" ? "Money back if funds earn 8%" : ml === "some" ? "Money back (expected, or at 8%)" : "Money back (expected)";
  return (
    <div className="card flat" style={{ marginTop: 2 }}>
      <div className="grid" style={{ gap: 14 }}>
        <div className="figs" style={{ color: "var(--ink)", borderTop: 0, paddingTop: 0, marginTop: 0 }}>
          <div className="fig"><span>Total premiums</span><b>{short(result.totalPremium)}</b></div>
          {ml === "all" ? (
            <>
              <div className="fig"><span>Back if funds earn 4%</span><b>{short(result.totalPayoutLow)}</b>{result.irrLow !== null && <span>about {pct(result.irrLow)} a year</span>}</div>
              <div className="fig"><span>Back if funds earn 8%</span><b>{short(result.totalPayoutProjected)}</b>{result.irrProjected !== null && <span>about {pct(result.irrProjected)} a year</span>}</div>
            </>
          ) : (
            <>
              <div className="fig"><span>Guaranteed back</span><b>{short(result.totalPayout)}</b></div>
              <div className="fig"><span>Expected back {ml === "some" ? "(bonus, market-linked at 8%)" : "(with bonus)"}</span><b>{short(result.totalPayoutProjected)}</b>{result.irrProjected !== null && <span>about {pct(result.irrProjected)} a year on savings</span>}</div>
            </>
          )}
        </div>
        <div className="grid g2">
          <div className="grid"><h3>Money in and out, year by year</h3><CashflowChart rows={result.rows} ml={ml} /></div>
          <div className="grid"><h3>Life cover on {result.coverOnChild ? result.lines[0].insuredName || "the child" : client.name || "the client"}</h3><CoverChart rows={result.rows} ml={ml} /></div>
        </div>
        <div className="scroll">
          <table>
            <thead><tr><th>Year</th><th>Age</th><th>Premium</th><th>{lowHead}</th><th>{highHead}</th><th>{ml === "none" ? "Life cover" : "Life cover (at 8%)"}</th></tr></thead>
            <tbody>
              {result.rows.filter((r) => years.includes(r.year)).map((r) => (
                <tr key={r.year}><td>{r.calendarYear} (yr {r.year})</td><td>{r.age}</td><td>{r.premium ? rupees(r.premium) : "–"}</td><td>{(ml === "none" ? r.payout : r.payoutLow ?? r.payout) ? rupees(ml === "none" ? r.payout : r.payoutLow ?? r.payout) : "–"}</td><td>{r.payoutProjected ? rupees(r.payoutProjected) : "–"}</td><td>{rupees(r.coverProjected)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function ShareBar({ doc, provider, pdfBusy, onPdf, onSave, onMessage, toast }: {
  doc: QuoteDoc; provider: Provider; pdfBusy: boolean; onPdf: () => void; onSave: () => void;
  onMessage: (language: string, onText: (t: string) => void) => Promise<string>; toast: (m: string) => void;
}) {
  const facts = useMemo(() => messageFacts(doc), [doc]);
  const title = quoteTitle(doc);
  const base = offlineMessage({ clientName: doc.client.name, agentName: doc.agent.name, agentPhone: doc.agent.phone, title, facts });
  const [lang, setLang] = useState("English");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showMsg, setShowMsg] = useState(false);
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
  return (
    <div className="card grid share" style={{ gap: 12 }}>
      <div className="spread">
        <div className="grid" style={{ gap: 2 }}>
          <h3>Send the quotation</h3>
          <span className="tiny muted">
            The PDF has {doc.options.length > 1 ? "the options side by side, then each one" : "the premium in every mode"} with benefits, charts and a year-by-year table.
            {doc.agent.name ? "" : " Add your name and agency code in Settings to print them on it."}
          </span>
        </div>
        <div className="row">
          <button className="btn primary" onClick={onPdf} disabled={pdfBusy}>{pdfBusy ? <span className="spin" /> : <Icon name="download" />}Download PDF</button>
          <button className="btn green" aria-expanded={showMsg} onClick={() => setShowMsg(!showMsg)}><Icon name="whatsapp" />WhatsApp</button>
          <button className="btn" onClick={onSave}><Icon name="save" />Save</button>
        </div>
      </div>
      {showMsg && (
        <div className="grid" style={{ gap: 10 }}>
          <div className="row">
            <select aria-label="Message language" style={{ width: 150 }} value={lang} onChange={(e) => setLang(e.target.value)}>{LANGUAGES.map((l) => <option key={l}>{l}</option>)}</select>
            {provider !== "offline" && <button className="btn small" onClick={write} disabled={busy}>{busy ? <span className="spin" /> : <Icon name="spark" />}Write in {lang}</button>}
            {provider === "offline" && lang !== "English" && <span className="tiny muted">Other languages need AI. Showing English.</span>}
          </div>
          <textarea rows={7} value={text} onChange={(e) => setMsg(e.target.value)} aria-label="Message text" />
          <div className="row">
            <button className="btn small" onClick={() => navigator.clipboard?.writeText(text).then(() => toast("Message copied"), () => toast("Select the text and copy it"))}><Icon name="copy" />Copy</button>
            <a className="btn small green" href={wa} target="_blank" rel="noreferrer"><Icon name="whatsapp" />Open WhatsApp</a>
            {!phone && <span className="tiny muted">Add the client's mobile above to open their chat directly.</span>}
          </div>
        </div>
      )}
    </div>
  );
}

export { modeLabel };
