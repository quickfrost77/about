import { useEffect, useMemo, useState } from "react";
import type { Plan } from "../engine/plan";
import { CATEGORY_INFO } from "../engine/plan";
import type { CategoryKey } from "../engine/types";
import type { AppSettings } from "../state";
import type { SavedClient } from "../lib/storage";
import { deleteClient, listClients, storageKind } from "../lib/storage";
import { Icon } from "./common";
import { short } from "../lib/format";
import type { Provider } from "../ai/client";

export function Clients({ onOpen, toast }: { onOpen: (c: SavedClient) => void; toast: (m: string) => void }) {
  const [items, setItems] = useState<SavedClient[] | null>(null);
  const [kind, setKind] = useState<"cloud" | "browser">("browser");
  const [q, setQ] = useState("");
  const [confirm, setConfirm] = useState<SavedClient | null>(null);
  useEffect(() => {
    listClients().then(setItems).catch(() => setItems([]));
    storageKind().then(setKind);
  }, []);
  const shown = (items ?? []).filter((c) => (c.name + " " + c.summary).toLowerCase().includes(q.toLowerCase()));
  return (
    <section>
      <div className="wrap grid">
        <div className="spread"><h1>Saved quotations</h1><input style={{ maxWidth: 320 }} placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search saved quotations" /></div>
        <p className="small muted">{kind === "cloud" ? "Saved privately to your Claude account: only you can see them." : "Saved in this browser only."}</p>
        {items === null && <p className="muted"><span className="spin" /> Loading…</p>}
        {items && !items.length && <p className="muted">Nothing saved yet. Make a quotation and press “Save quotation”.</p>}
        <div className="grid g3">
          {shown.map((c) => (
            <div key={c.id} className="card grid" style={{ gap: 8 }}>
              <b style={{ fontFamily: "var(--head)", fontSize: 19 }}>{c.name || "Client not named"}</b>
              <span className="small muted">{c.summary}</span>
              <span className="tiny muted">Saved {new Date(c.savedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</span>
              <div className="row"><button className="btn small primary" onClick={() => onOpen(c)}>Open</button><button className="btn small ghost" onClick={() => setConfirm(c)}><Icon name="trash" />Delete</button></div>
            </div>
          ))}
        </div>
      </div>
      {confirm && (
        <div className="dialog" role="dialog" aria-modal="true" aria-label="Delete quotation">
          <div>
            <h3>Delete {confirm.name ? `${confirm.name}'s quotation` : "this quotation"}?</h3>
            <p className="small muted">The saved quotation will be removed.</p>
            <div className="row" style={{ justifyContent: "flex-end" }}>
              <button className="btn" onClick={() => setConfirm(null)}>Cancel</button>
              <button className="btn primary" onClick={async () => { await deleteClient(confirm.id); setItems((xs) => (xs ?? []).filter((x) => x.id !== confirm.id)); setConfirm(null); toast("Deleted"); }}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export function Library({ plans }: { plans: Plan[] }) {
  const [cat, setCat] = useState<CategoryKey | "all">("all");
  const [q, setQ] = useState("");
  const shown = useMemo(() => plans.filter((p) => (cat === "all" || p.category === cat) && (p.name + p.planNo + p.tagline).toLowerCase().includes(q.toLowerCase())), [plans, cat, q]);
  const range = (p: Plan) => {
    const ts = [...new Set([p.entryAge[0], 30, p.entryAge[1]].flatMap((a) => p.terms(Math.max(p.entryAge[0], Math.min(p.entryAge[1], a)))))].sort((a, b) => a - b);
    return ts.length ? (ts[0] === ts[ts.length - 1] ? `${ts[0]}` : `${ts[0]}–${ts[ts.length - 1]}`) : "–";
  };
  return (
    <section>
      <div className="wrap grid">
        <div className="spread"><h1>Plan library</h1><input style={{ maxWidth: 320 }} placeholder="Search plans" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search plans" /></div>
        <div className="chips">
          <button className="chip" aria-pressed={cat === "all"} onClick={() => setCat("all")}>All ({plans.length})</button>
          {(Object.keys(CATEGORY_INFO) as CategoryKey[]).map((k) => (
            <button key={k} className="chip" aria-pressed={cat === k} onClick={() => setCat(k)}>{CATEGORY_INFO[k].label}</button>
          ))}
        </div>
        <div className="grid g3">
          {shown.map((p) => (
            <article key={p.id} className="card plan">
              <span className="tiny" style={{ color: CATEGORY_INFO[p.category].color, fontWeight: 700 }}>{CATEGORY_INFO[p.category].label}</span>
              <h3>{p.name}</h3>
              <span className="tiny muted">Plan {p.planNo}{p.uin ? ` · UIN ${p.uin}` : ""} · {p.participating ? "participating" : "non-participating"}{p.sellingChannel === "online" ? " · online only" : ""}</span>
              <p className="small">{p.tagline}</p>
              <dl className="kv">
                <dt>Entry age</dt><dd>{p.entryAge[0] === 0 ? "from birth" : p.entryAge[0]}–{p.entryAge[1]}</dd>
                <dt>Term</dt><dd>{range(p)} yrs</dd>
                <dt>Minimum {p.inputKind === "sumAssured" ? "sum assured" : p.inputKind === "annualPremium" ? "premium" : "price"}</dt><dd>{short(p.minAmount)}</dd>
                {p.maxAmount ? <><dt>Maximum</dt><dd>{short(p.maxAmount)}</dd></> : null}
              </dl>
              <details className="small"><summary>Benefits and notes</summary>
                <p className="muted" style={{ margin: "6px 0" }}>{p.bestFor}</p>
                <ul>{p.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
                {p.watchouts.length > 0 && <><b>Keep in mind</b><ul>{p.watchouts.map((h) => <li key={h}>{h}</li>)}</ul></>}
                {p.riders.length > 0 && <p className="muted">Riders: {p.riders.join(", ")}</p>}
                <p className="tiny muted">Premiums: {p.premiumConfidence === "brochure" ? "calibrated to LIC brochure sample premiums" : "approximate"}.{p.sources[0] ? <> Source: <a href={p.sources[0]} target="_blank" rel="noreferrer">brochure</a></> : null}</p>
              </details>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Settings({ settings, onChange, provider }: { settings: AppSettings; onChange: (s: AppSettings) => void; provider: Provider }) {
  const a = settings.agent;
  const setAgent = (patch: Partial<AppSettings["agent"]>) => onChange({ ...settings, agent: { ...a, ...patch } });
  return (
    <section>
      <div className="wrap grid" style={{ maxWidth: 900 }}>
        <h1>Settings</h1>
        <div className="card grid">
          <h3>Your details (printed on every quotation)</h3>
          <div className="grid g2">
            <label><span>Your name</span><input value={a.name} onChange={(e) => setAgent({ name: e.target.value })} /></label>
            <label><span>Agency code</span><input value={a.code} onChange={(e) => setAgent({ code: e.target.value })} /></label>
            <label><span>Branch / office</span><input value={a.branch} onChange={(e) => setAgent({ branch: e.target.value })} /></label>
            <label><span>Mobile</span><input inputMode="tel" value={a.phone} onChange={(e) => setAgent({ phone: e.target.value })} /></label>
            <label><span>Email</span><input type="email" value={a.email} onChange={(e) => setAgent({ email: e.target.value })} /></label>
          </div>
        </div>
        <div className="card grid">
          <h3>Calculation</h3>
          <div className="grid g2">
            <label><span>GST on premiums</span>
              <select value={settings.gstRate} onChange={(e) => onChange({ ...settings, gstRate: Number(e.target.value) })}>
                <option value={0}>Nil: individual life policies are exempt since 22 Sep 2025</option>
                <option value={0.045}>4.5% (pre-exemption first-year rate)</option>
                <option value={0.18}>18% (group / other)</option>
              </select>
            </label>
            <label><span>Bonus assumption for “expected” amounts</span>
              <select value={settings.bonusFactor} onChange={(e) => onChange({ ...settings, bonusFactor: Number(e.target.value) })}>
                <option value={1}>Latest declared bonus rates continue</option>
                <option value={0.8}>Cautious: 80% of latest rates</option>
                <option value={0.6}>Very cautious: 60% of latest rates</option>
              </select>
            </label>
          </div>
        </div>
        <div className="card grid">
          <h3>AI</h3>
          <p className="small">{provider === "claude" ? "Using your Claude account inside claude.ai. The first time, claude.ai asks you to allow it." : provider === "server" ? "Using the AI server this app is deployed with." : "No AI connected: the built-in reader reads your requests. Open the app inside claude.ai, or deploy it with an Anthropic API key (see README), to use Claude."}</p>
          {provider === "server" && <label><span>Team access code (if your administrator set one)</span><input value={settings.accessCode} onChange={(e) => onChange({ ...settings, accessCode: e.target.value })} /></label>}
          <p className="tiny muted">AI only reads your request, answers a question when you ask one, and writes the WhatsApp message. Premiums and benefits always come from the app's own calculator, never from AI.</p>
        </div>
      </div>
    </section>
  );
}
