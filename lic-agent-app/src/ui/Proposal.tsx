import { useMemo, useState } from "react";
import type { Proposal } from "../proposal";
import { messageFacts } from "../proposal";
import { GOAL_LABEL } from "../engine/needs";
import { MODE_INFO } from "../engine/calc";
import { Icon } from "./common";
import { CashflowChart, CoverChart } from "./charts";
import { pct, rupees, short } from "../lib/format";
import { LANGUAGES } from "../ai/prompts";
import { offlineMessage } from "../ai/offline";
import type { Provider } from "../ai/client";

interface Props {
  proposal: Proposal;
  provider: Provider;
  pdfBusy: boolean;
  onPdf: () => void;
  onSave: () => void;
  onMessage: (language: string, onText: (t: string) => void) => Promise<string>;
  onBack: () => void;
  toast: (m: string) => void;
}

export function keyYears(rows: { year: number; premium: number; payoutProjected: number }[], maxRows = 40): number[] {
  const years = new Set<number>();
  rows.forEach((r, i) => {
    if (i < 3 || r.payoutProjected > 0 || (i > 0 && rows[i - 1].premium > 0 && r.premium === 0) || (r.year % 5 === 0 && (r.premium > 0 || i < 40))) years.add(r.year);
  });
  return [...years].sort((a, b) => a - b).slice(0, maxRows);
}

export function ProposalView({ proposal: p, provider, pdfBusy, onPdf, onSave, onMessage, onBack, toast }: Props) {
  const best = p.packages.find((k) => k.id === p.recommendedId) ?? p.packages[0];
  const facts = useMemo(() => messageFacts(p), [p]);
  const agentName = p.agent.name;
  const [lang, setLang] = useState("English");
  const [msg, setMsg] = useState(() => offlineMessage({ clientName: p.client.name, agentName, agentPhone: p.agent.phone, packageName: best?.name ?? "", facts }));
  const [msgBusy, setMsgBusy] = useState(false);
  const pitch = new Map(p.advice.comboPitches.map((c) => [c.comboId, c]));
  const phone = p.client.phone.replace(/\D/g, "").replace(/^0/, "");
  const wa = `https://wa.me/${phone.length === 10 ? "91" + phone : phone}?text=${encodeURIComponent(msg)}`;

  if (!best) return null;
  const years = keyYears(best.rows);

  const writeMessage = async () => {
    setMsgBusy(true);
    try {
      setMsg(await onMessage(lang, (t) => setMsg(t)));
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setMsgBusy(false);
    }
  };

  return (
    <>
      <div className="band">
        <div className="wrap grid" style={{ gap: 14 }}>
          <span className="tiny muted">Proposal {p.ref} · {p.date}{agentName ? ` · prepared by ${agentName}` : ""}</span>
          <h1>{p.client.name ? `${p.client.name}'s plan proposal` : "Plan proposal"}</h1>
          <p style={{ maxWidth: 760, fontSize: 17 }}>{p.advice.summary}</p>
          <div className="row">
            <button className="btn primary" onClick={onPdf} disabled={pdfBusy}>{pdfBusy ? <span className="spin" /> : <Icon name="download" />}Download PDF</button>
            <button className="btn" onClick={onSave}><Icon name="save" />Save client</button>
            <button className="btn" onClick={onBack}><Icon name="back" />Edit packages</button>
          </div>
          <div className="figs">
            <div className="fig"><span>Recommended</span><b style={{ fontSize: 22 }}>{best.name}</b></div>
            <div className="fig"><span>Pays</span><b>{short(best.annualOutgo / 12)}/mo</b></div>
            <div className="fig"><span>Life cover</span><b>{short(best.initialCover)}</b></div>
            <div className="fig"><span>Expected back</span><b>{short(best.totalPayoutProjected)}</b><span>{short(best.totalPayout)} guaranteed</span></div>
          </div>
        </div>
      </div>

      <section>
        <div className="wrap proposal">
          <h2>Packages side by side</h2>
          <div className="compare">
            {p.packages.map((k) => (
              <div key={k.id} className={"card grid" + (k.id === best.id ? " best" : "")} style={{ gap: 10 }}>
                <div className="spread"><h3 style={{ fontSize: 20, fontWeight: 700 }}>{k.name}</h3>{k.id === best.id && <span className="tag">Recommended</span>}</div>
                <p className="small muted">{pitch.get(k.id)?.pitch ?? k.tagline}</p>
                <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
                  {k.lines.map((l) => <li key={l.line.id}>{l.planName}: {short(l.sumAssured)}{l.line.insured !== "self" ? ` on ${l.insuredName}` : ""}</li>)}
                </ul>
                <dl className="kv">
                  <dt>Premium</dt><dd>{short(k.annualOutgo)}/yr</dd>
                  <dt>Life cover</dt><dd>{short(k.initialCover)}</dd>
                  <dt>Total you pay</dt><dd>{short(k.totalPremium)}</dd>
                  <dt>Guaranteed back</dt><dd>{short(k.totalPayout)}</dd>
                  <dt>Expected back</dt><dd>{short(k.totalPayoutProjected)}</dd>
                  <dt>Return on savings</dt><dd>{k.irrProjected !== null ? pct(k.irrProjected) + " a year" : "–"}</dd>
                </dl>
                <div className="chips">{k.goalsCovered.map((g) => <span key={g} className="tag">{GOAL_LABEL[g]}</span>)}</div>
              </div>
            ))}
          </div>

          <h2>{best.name}: policy by policy</h2>
          <div className="card scroll" style={{ padding: 0 }}>
            <table>
              <thead><tr><th>Plan</th><th>Life assured</th><th>Sum assured</th><th>Term / pay</th><th>Premium</th><th>Maturity (guaranteed)</th><th>Maturity (expected)</th></tr></thead>
              <tbody>
                {best.lines.map((l) => (
                  <tr key={l.line.id}>
                    <td><b>{l.planName}</b> <span className="muted tiny">({p.plans.get(l.planId)?.planNo})</span></td>
                    <td>{l.insuredName}, {l.insuredAge}</td>
                    <td>{rupees(l.sumAssured)}</td>
                    <td>{l.line.term} / {l.line.ppt === 1 ? "single" : l.line.ppt} yrs</td>
                    <td>{rupees(l.installment)} {l.line.ppt === 1 ? "once" : MODE_INFO[l.line.mode].label.toLowerCase()}{l.premiumIsEstimate ? "*" : ""}</td>
                    <td>{l.maturityGuaranteed ? rupees(l.maturityGuaranteed) : "–"}</td>
                    <td>{l.maturityProjected ? rupees(l.maturityProjected) : "–"}</td>
                  </tr>
                ))}
                <tr className="hl"><td>Total</td><td /><td>{rupees(best.initialCover)} cover</td><td /><td>{rupees(best.annualOutgo)}/yr</td><td>{rupees(best.totalPayout)}</td><td>{rupees(best.totalPayoutProjected)}</td></tr>
              </tbody>
            </table>
          </div>
          {best.lines.some((l) => l.premiumIsEstimate) && <p className="tiny muted">* Indicative premium estimated from LIC brochure sample rates. Enter the exact premium from LIC's quote on the Packages step before sharing.</p>}

          <div className="grid g2">
            <div className="card grid"><h3>Money in and out</h3><CashflowChart rows={best.rows} /></div>
            <div className="card grid"><h3>Life cover over time</h3><CoverChart rows={best.rows} /></div>
          </div>

          <details className="card flat" open>
            <summary>Year-by-year illustration (key years)</summary>
            <div className="scroll" style={{ marginTop: 10 }}>
              <table>
                <thead><tr><th>Year</th><th>Age</th><th>Premium</th><th>Money back (guaranteed)</th><th>Money back (expected)</th><th>Life cover</th></tr></thead>
                <tbody>
                  {best.rows.filter((r) => years.includes(r.year)).map((r) => (
                    <tr key={r.year}><td>{r.calendarYear} (yr {r.year})</td><td>{r.age}</td><td>{r.premium ? rupees(r.premium) : "–"}</td><td>{r.payout ? rupees(r.payout) : "–"}</td><td>{r.payoutProjected ? rupees(r.payoutProjected) : "–"}</td><td>{rupees(r.coverProjected)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>

          <div className="card grid">
            <div className="spread"><h3><Icon name="whatsapp" /> WhatsApp message</h3>
              <div className="row">
                <select aria-label="Message language" style={{ width: 150 }} value={lang} onChange={(e) => setLang(e.target.value)}>{LANGUAGES.map((l) => <option key={l}>{l}</option>)}</select>
                {provider !== "offline" && <button className="btn small" onClick={writeMessage} disabled={msgBusy}>{msgBusy ? <span className="spin" /> : <Icon name="spark" />}Write with AI</button>}
              </div>
            </div>
            {provider === "offline" && lang !== "English" && <p className="tiny muted">Other languages need AI. Showing English.</p>}
            <textarea rows={8} value={msg} onChange={(e) => setMsg(e.target.value)} aria-label="Message text" />
            <div className="row">
              <button className="btn small" onClick={() => navigator.clipboard?.writeText(msg).then(() => toast("Message copied"), () => toast("Select the text and copy it"))}><Icon name="copy" />Copy</button>
              <a className="btn small green" href={wa} target="_blank" rel="noreferrer"><Icon name="whatsapp" />Open WhatsApp</a>
              {!phone && <span className="tiny muted">Add the client's phone on the first step to open their chat directly.</span>}
            </div>
          </div>

          <details className="card flat">
            <summary>Assumptions and notes</summary>
            <ul className="small">
              {p.needs.assumptions.map((a) => <li key={a}>{a}</li>)}
              <li>Expected amounts assume LIC's latest declared bonus rates continue{p.bonusFactor !== 1 ? ` at ${Math.round(p.bonusFactor * 100)}%` : ""}; bonuses are not guaranteed.</li>
              <li>GST on individual life insurance premiums: {p.gstRate ? pct(p.gstRate, 2) : "nil (exempt since 22 Sep 2025)"}.</li>
              <li>This is an illustration to help compare options, not an LIC document. Policy terms in LIC's sales brochure and policy document apply.</li>
            </ul>
          </details>
        </div>
      </section>
    </>
  );
}
