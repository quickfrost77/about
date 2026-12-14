import type { ClientProfile, ComboResult, Mode, PolicyLine } from "../engine/types";
import type { Needs } from "../engine/needs";
import type { Plan } from "../engine/plan";
import { CATEGORY_INFO } from "../engine/plan";
import type { PackageState } from "../state";
import type { Advice } from "../ai/offline";
import { isApproxNote, MODE_INFO } from "../engine/calc";
import { Icon, Meter, MoneyInput } from "./common";
import { CashflowChart, CoverChart, MoneyBars } from "./charts";
import { pct, rupees, short } from "../lib/format";

interface Props {
  profile: ClientProfile;
  needs: Needs;
  plans: Plan[];
  planMap: Map<string, Plan>;
  packages: PackageState[];
  combos: ComboResult[];
  active: string;
  include: string[];
  advice: Advice;
  onSelect: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onLine: (pkg: string, line: string, patch: Partial<PolicyLine>) => void;
  onRemoveLine: (pkg: string, line: string) => void;
  onAddPlan: (pkg: string, planId: string) => void;
  onNewPackage: () => void;
  onDeletePackage: (id: string) => void;
  onToggleInclude: (id: string) => void;
  onNext: () => void;
  onBack: () => void;
}

function amountLabel(p: Plan) {
  return p.inputKind === "sumAssured" ? "Sum assured" : p.inputKind === "annualPremium" ? "Annual premium" : "Purchase price";
}

export function Packages(p: Props) {
  const pkg = p.packages.find((x) => x.id === p.active) ?? p.packages[0];
  const combo = p.combos.find((x) => x.id === pkg?.id);
  const pitch = new Map(p.advice.comboPitches.map((c) => [c.comboId, c]));
  const c = p.profile;

  if (!pkg || !combo) {
    return (
      <section><div className="wrap grid">
        <h2>No package yet</h2>
        <p className="muted">Go back to the recommendations and add plans, or start an empty package.</p>
        <div className="row"><button className="btn" onClick={p.onBack}><Icon name="back" />Recommendations</button><button className="btn primary" onClick={p.onNewPackage}><Icon name="plus" />New package</button></div>
      </div></section>
    );
  }

  const insuredOptions = [{ v: "self", l: c.name || "Client" }, ...c.children.map((k, i) => ({ v: String(i), l: k.name || `Child ${i + 1}` }))];
  const ageOf = (l: PolicyLine) => (l.insured === "self" ? c.age : c.children[l.insured]?.age ?? 0);

  return (
    <>
      <div className="band">
        <div className="wrap grid" style={{ gap: 14 }}>
          <div className="tabs" role="tablist" aria-label="Packages">
            {p.combos.map((k) => (
              <button key={k.id} role="tab" aria-selected={k.id === pkg.id} className="tab" style={{ background: k.id === pkg.id ? "#fff" : "rgba(255,255,255,.12)", color: k.id === pkg.id ? "#0b0b10" : "#fff", borderColor: "transparent" }} onClick={() => p.onSelect(k.id)}>
                <span className="tiny" style={{ opacity: 0.8 }}>{k.id === p.advice.recommendedComboId ? "★ Recommended" : `${k.lines.length} polic${k.lines.length === 1 ? "y" : "ies"}`}</span>
                <b>{k.name}</b>
                <span className="small">{short(k.annualOutgo)}/yr · cover {short(k.initialCover)}</span>
              </button>
            ))}
            <button className="tab" style={{ background: "transparent", color: "#fff", borderColor: "rgba(255,255,255,.5)", minWidth: 160 }} onClick={p.onNewPackage}><b>+ New package</b><span className="small">Build your own</span></button>
          </div>
          <div className="spread">
            <label style={{ color: "#fff", flex: "1 1 260px" }}><span className="visually-hidden">Package name</span>
              <input value={pkg.name} onChange={(e) => p.onRename(pkg.id, e.target.value)} style={{ fontFamily: "var(--head)", fontSize: 26, fontWeight: 700, background: "transparent", color: "#fff", border: "1px solid rgba(255,255,255,.35)" }} />
            </label>
            <div className="row">
              <label className="row" style={{ color: "#fff", fontSize: 15 }}><input type="checkbox" style={{ width: 22, minHeight: 22 }} checked={p.include.includes(pkg.id)} onChange={() => p.onToggleInclude(pkg.id)} />Include in proposal</label>
              <button className="btn small" onClick={() => p.onDeletePackage(pkg.id)}><Icon name="trash" />Delete</button>
            </div>
          </div>
          {pitch.get(pkg.id) && <p style={{ maxWidth: 760 }}>{pitch.get(pkg.id)!.pitch}</p>}
          <div className="figs">
            <div className="fig"><span>Client pays</span><b>{short(combo.annualOutgo)}/yr</b><span>{short(combo.annualOutgo / 12)} a month</span></div>
            <div className="fig"><span>Life cover from day one</span><b>{short(combo.initialCover)}</b></div>
            <div className="fig"><span>Total premiums</span><b>{short(combo.totalPremium)}</b></div>
            <div className="fig"><span>Guaranteed back</span><b>{short(combo.totalPayout)}</b></div>
            <div className="fig"><span>Expected back (with bonus)</span><b>{short(combo.totalPayoutProjected)}</b><span>{combo.irrProjected !== null ? `savings ≈ ${pct(combo.irrProjected)} a year` : ""}</span></div>
          </div>
          <div className="grid" style={{ gap: 6, maxWidth: 520 }}>
            <span className="small">Budget used: {short(combo.annualOutgo)} of {short(p.needs.budget)} a year</span>
            <Meter value={combo.annualOutgo} max={p.needs.budget} />
          </div>
        </div>
      </div>

      <section>
        <div className="wrap grid" style={{ gap: 18 }}>
          <div className="spread"><h2>Policies in this package</h2>
            <label className="row small" style={{ gap: 8 }}><span>Add a plan</span>
              <select style={{ width: 280 }} value="" onChange={(e) => e.target.value && p.onAddPlan(pkg.id, e.target.value)}>
                <option value="">Choose a plan…</option>
                {Object.entries(CATEGORY_INFO).map(([k, info]) => (
                  <optgroup key={k} label={info.label}>
                    {p.plans.filter((pl) => pl.category === k).map((pl) => <option key={pl.id} value={pl.id}>{pl.name} ({pl.planNo})</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
          </div>
          <div className="lines">
            {pkg.lines.length === 0 && <p className="muted">Empty package. Add plans above or from the recommendations.</p>}
            {pkg.lines.map((l) => {
              const plan = p.planMap.get(l.planId);
              const r = combo.lines.find((x) => x.line.id === l.id);
              if (!plan || !r) return null;
              const age = ageOf(l);
              const terms = plan.terms(age);
              const ppts = plan.ppts(l.term, age);
              return (
                <div key={l.id} className="line">
                  <div className="title grid" style={{ gap: 4 }}>
                    <span className="tiny" style={{ color: CATEGORY_INFO[plan.category].color, fontWeight: 700 }}>{CATEGORY_INFO[plan.category].label}</span>
                    <b>{plan.name} <span className="muted tiny">({plan.planNo})</span></b>
                    <label><span className="tiny">Life assured</span>
                      <select value={String(l.insured)} onChange={(e) => p.onLine(pkg.id, l.id, { insured: e.target.value === "self" ? "self" : Number(e.target.value) })}>
                        {insuredOptions.map((o) => <option key={o.v} value={o.v} disabled={plan.insured === "child" ? o.v === "self" : false}>{o.l}</option>)}
                      </select>
                    </label>
                    {plan.options && (
                      <label><span className="tiny">Plan option</span>
                        <select value={l.option ?? plan.defaultOption} onChange={(e) => p.onLine(pkg.id, l.id, { option: e.target.value, premiumOverride: null })}>
                          {plan.options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                        </select>
                      </label>
                    )}
                  </div>
                  <label><span className="tiny">{amountLabel(plan)}</span><MoneyInput value={l.amount} onChange={(v) => p.onLine(pkg.id, l.id, { amount: v })} /></label>
                  <label><span className="tiny">{plan.category === "pension" && plan.inputKind === "purchasePrice" ? "Deferment (yrs)" : "Term (yrs)"}</span>
                    <select value={l.term} onChange={(e) => {
                      const term = Number(e.target.value);
                      const allowed = plan.ppts(term, age);
                      p.onLine(pkg.id, l.id, { term, ppt: allowed.includes(l.ppt) ? l.ppt : allowed[allowed.length - 1] ?? term });
                    }}>
                      {!terms.includes(l.term) && <option value={l.term}>{l.term} (not allowed)</option>}
                      {terms.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </label>
                  <label><span className="tiny">Pay for (yrs)</span>
                    <select value={l.ppt} onChange={(e) => p.onLine(pkg.id, l.id, { ppt: Number(e.target.value) })}>
                      {!ppts.includes(l.ppt) && <option value={l.ppt}>{l.ppt} (not allowed)</option>}
                      {ppts.map((t) => <option key={t} value={t}>{t === 1 ? "Single" : t}</option>)}
                    </select>
                  </label>
                  <label><span className="tiny">Mode</span>
                    <select value={l.mode} disabled={l.ppt === 1} onChange={(e) => p.onLine(pkg.id, l.id, { mode: e.target.value as Mode, premiumOverride: null })}>
                      {Object.entries(MODE_INFO).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                    </select>
                  </label>
                  <label><span className="tiny">{r.premiumIsEstimate ? "Premium (estimate)" : "Premium (LIC quote)"}</span>
                    <input inputMode="numeric" placeholder={rupees(r.installment)} value={l.premiumOverride ?? ""} title="Enter the exact premium per installment from LIC's quote to replace the estimate" onChange={(e) => {
                      const v = Number(e.target.value.replace(/[^\d.]/g, ""));
                      p.onLine(pkg.id, l.id, { premiumOverride: v > 0 ? v : null });
                    }} />
                  </label>
                  <button className="btn ghost small" aria-label={`Remove ${plan.name}`} onClick={() => p.onRemoveLine(pkg.id, l.id)}><Icon name="trash" /></button>
                  <div style={{ gridColumn: "1/-1" }} className="row small muted">
                    <span><b style={{ color: "var(--ink)" }}>{rupees(r.installment)}</b> {l.ppt === 1 ? "once" : MODE_INFO[l.mode].label.toLowerCase()}</span>
                    <span>· cover {short(r.initialCover)}</span>
                    {r.maturityProjected > 0 && <span>· maturity {short(r.maturityProjected)} in {new Date().getFullYear() + r.maturityYear - 1}{r.maturityGuaranteed ? ` (${short(r.maturityGuaranteed)} guaranteed)` : ""}</span>}
                    {r.totalPayout > r.maturityGuaranteed && <span>· other payouts {short(r.totalPayout - r.maturityGuaranteed)}</span>}
                    {r.premiumIsEstimate && <span className="tag warn" title="Estimated from LIC brochure sample rates. Enter the exact LIC premium to replace it.">estimate</span>}
                  </div>
                  {r.warnings.filter((w) => !isApproxNote(w)).length > 0 && (
                    <div style={{ gridColumn: "1/-1" }} className="notice">{r.warnings.filter((w) => !isApproxNote(w)).join(" · ")}</div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="grid g2">
            <div className="card grid"><h3>Money in and out, year by year</h3><CashflowChart rows={combo.rows} /></div>
            <div className="card grid"><h3>Life cover on {c.name || "the client"}</h3><CoverChart rows={combo.rows} /></div>
          </div>

          {p.combos.length > 1 && (
            <div className="card grid">
              <h3>Compare packages</h3>
              <MoneyBars items={p.combos.map((k) => ({ label: `${k.name} · ${short(k.annualOutgo)}/yr · cover ${short(k.initialCover)}`, paid: k.totalPremium, guaranteed: k.totalPayout, expected: k.totalPayoutProjected }))} />
            </div>
          )}
          <div className="row" style={{ justifyContent: "space-between" }}>
            <button className="btn" onClick={p.onBack}><Icon name="back" />Recommendations</button>
            <button className="btn green" onClick={p.onNext} disabled={!p.include.length}>Make the proposal<Icon name="arrow" /></button>
          </div>
        </div>
      </section>
    </>
  );
}
