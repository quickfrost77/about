import { Fragment, useState } from "react";
import type { ClientProfile } from "../engine/types";
import type { Needs } from "../engine/needs";
import { GOAL_LABEL } from "../engine/needs";
import type { Recommendation, Suggestion } from "../engine/recommend";
import { CATEGORY_INFO } from "../engine/plan";
import type { Advice } from "../ai/offline";
import { Icon } from "./common";
import { short } from "../lib/format";
import { MODE_INFO } from "../engine/calc";

interface Props {
  profile: ClientProfile;
  needs: Needs;
  rec: Recommendation;
  advice: Advice;
  adviceBusy: boolean;
  adviceError: string;
  aiAvailable: boolean;
  inPackage: Set<string>;
  onAdd: (s: Suggestion) => void;
  onRefresh: () => void;
  onNext: () => void;
}

export function configLine(s: Suggestion): string {
  if (!s.line || !s.result) return "";
  const l = s.line, r = s.result, p = s.plan;
  const amt = p.inputKind === "sumAssured" ? `Sum assured ${short(l.amount)}` : p.inputKind === "annualPremium" ? `Premium ${short(l.amount)}/yr` : `Purchase price ${short(l.amount)}`;
  const term = p.category === "pension" && p.inputKind === "purchasePrice" ? (l.term ? `deferred ${l.term} yrs` : "starts now") : `${l.term} yrs`;
  const pay = l.ppt === 1 ? "single premium" : `pay ${l.ppt} yrs`;
  return `${amt} · ${term} · ${pay} · ${short(r.annualOutgo)}${l.ppt === 1 ? "" : `/yr ${MODE_INFO[l.mode].label.toLowerCase()}`}`;
}

export function Advisor(p: Props) {
  const [showAll, setShowAll] = useState(false);
  const { needs, rec, advice } = p;
  const notes = new Map(advice.planNotes.map((n) => [n.planId, n.why]));
  const rank = new Map(advice.ranking.map((id, i) => [id, i]));
  const order = (xs: Suggestion[]) => [...xs].sort((a, b) => (rank.get(a.plan.id) ?? 99) - (rank.get(b.plan.id) ?? 99) || b.score - a.score);
  const unsuitable = rec.all.filter((s) => !s.eligible);

  return (
    <>
      <div className="band">
        <div className="wrap grid" style={{ gap: 12 }}>
          <span className="tiny muted">{p.adviceBusy ? <><span className="spin" /> Claude is reviewing the plans…</> : advice.source === "ai" ? "Advice written by Claude from the engine's numbers" : "Advice from the built-in engine"}</span>
          <h1 style={{ maxWidth: 900 }}>{advice.headline}</h1>
          <p style={{ maxWidth: 760, fontSize: 17 }}>{advice.summary}</p>
          {p.adviceError && <p className="small" style={{ background: "rgba(0,0,0,.18)", padding: "6px 10px", borderRadius: 8 }}>{p.adviceError}</p>}
          <div className="figs">
            <div className="fig"><span>Life cover needed</span><b>{short(needs.protectionNeed)}</b></div>
            <div className="fig"><span>Cover gap</span><b>{short(needs.protectionGap)}</b></div>
            <div className="fig"><span>Premium budget</span><b>{short(needs.budget)}/yr</b></div>
            <div className="fig"><span>Life stage</span><b style={{ fontSize: 22 }}>{needs.lifeStage}</b></div>
          </div>
          <div className="row">
            <button className="btn primary" onClick={p.onNext}>Build packages<Icon name="arrow" /></button>
            {p.aiAvailable && !p.adviceBusy && <button className="btn" onClick={p.onRefresh}><Icon name="spark" />{advice.source === "ai" ? "Ask Claude again" : "Ask Claude"}</button>}
          </div>
        </div>
      </div>

      <section>
        <div className="wrap grid" style={{ gridTemplateColumns: "minmax(0,1fr)", gap: 20 }}>
          <div className="grid g3">
            <div className="card mist grid" style={{ gap: 8 }}>
              <h3>Priorities</h3>
              {needs.priorities.slice(0, 5).map((pr) => (
                <div key={pr.goal} className="bar">
                  <span>{GOAL_LABEL[pr.goal]}</span>
                  <div className="meter"><i style={{ width: pr.weight * 100 + "%" }} /></div>
                  <span className="tiny muted">{pr.reason}</span>
                </div>
              ))}
            </div>
            <div className="card grid" style={{ gap: 8 }}>
              <h3>Goals in money</h3>
              <dl className="kv">
                <dt>Life cover need</dt><dd>{short(needs.protectionNeed)}</dd>
                <dt>Already covered</dt><dd>{short(p.profile.existingCover)}</dd>
                {needs.childGoals.map((g) => (
                  <Fragment key={g.index}><dt>{g.name}'s education ({new Date().getFullYear() + g.yearsToEducation})</dt><dd>{short(g.educationFuture)}</dd></Fragment>
                ))}
                {needs.retirement && <><dt>Pension at {p.profile.retireAge}</dt><dd>{short(needs.retirement.monthlyAtRetirement)}/mo</dd><dt>Corpus for it</dt><dd>{short(needs.retirement.corpus)}</dd></>}
              </dl>
            </div>
            <div className="card grid" style={{ gap: 8 }}>
              <h3>For you, the agent</h3>
              <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6 }} className="small">
                {advice.talkingPoints.map((t) => <li key={t}>{t}</li>)}
              </ul>
              {advice.missingInfo.length > 0 && <div className="notice">Ask the client: {advice.missingInfo.join(" · ")}</div>}
            </div>
          </div>

          {rec.byCategory.map((g) => {
            const info = CATEGORY_INFO[g.category];
            const items = order(g.items).slice(0, showAll ? 8 : 3);
            return (
              <div key={g.category}>
                <div className="catHead"><i style={{ background: info.color }} /><h2 style={{ fontSize: 24 }}>{info.label}</h2><span className="muted small">{info.blurb}</span></div>
                <div className="grid g3">
                  {items.map((s) => (
                    <article key={s.plan.id} className="card plan">
                      <div className="spread" style={{ alignItems: "flex-start" }}>
                        <div>
                          <h3>{s.plan.name}</h3>
                          <span className="tiny muted">Plan {s.plan.planNo} · {s.plan.benefits.ulip ? "market-linked" : s.plan.category === "protection" ? "pure cover" : s.plan.category === "health" ? "fixed benefit" : s.plan.participating ? "with bonus" : "guaranteed"}{rank.has(s.plan.id) ? ` · #${(rank.get(s.plan.id) ?? 0) + 1} pick` : ""}</span>
                        </div>
                        <div style={{ textAlign: "right" }}><span className="score">{s.score}</span><div className="tiny muted">fit</div></div>
                      </div>
                      <div className="meter"><i style={{ width: s.score + "%", background: info.color }} /></div>
                      {notes.get(s.plan.id) && <p className="small"><b>Why: </b>{notes.get(s.plan.id)}</p>}
                      <ul>{s.reasons.filter((r) => r !== notes.get(s.plan.id)).slice(0, 3).map((r) => <li key={r}>{r}</li>)}</ul>
                      <p className="tiny muted">{configLine(s)}</p>
                      {s.cautions.length > 0 && <div className="chips">{s.cautions.slice(0, 2).map((c) => <span key={c} className="tag warn">{c}</span>)}</div>}
                      <details className="small"><summary>Plan details</summary>
                        <p className="muted" style={{ margin: "6px 0" }}>{s.plan.bestFor}</p>
                        <ul>{s.plan.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
                        {s.plan.watchouts.length > 0 && <><b>Keep in mind</b><ul>{s.plan.watchouts.map((h) => <li key={h}>{h}</li>)}</ul></>}
                      </details>
                      <button className="btn small" onClick={() => p.onAdd(s)} disabled={p.inPackage.has(s.plan.id)}>
                        <Icon name={p.inPackage.has(s.plan.id) ? "check" : "plus"} />{p.inPackage.has(s.plan.id) ? "In the package" : "Add to package"}
                      </button>
                    </article>
                  ))}
                </div>
              </div>
            );
          })}
          <div className="row">
            <button className="btn" onClick={() => setShowAll(!showAll)}>{showAll ? "Show top 3 per category" : "Show more plans per category"}</button>
          </div>
          {unsuitable.length > 0 && (
            <details className="card flat">
              <summary>{unsuitable.length} plans don't fit this client</summary>
              <table className="stack small" style={{ marginTop: 10 }}>
                <thead><tr><th>Plan</th><th style={{ textAlign: "left" }}>Why not</th></tr></thead>
                <tbody>{unsuitable.map((s) => <tr key={s.plan.id}><td>{s.plan.name} ({s.plan.planNo})</td><td style={{ textAlign: "left", whiteSpace: "normal" }}>{s.cautions[0] ?? "Not eligible"}</td></tr>)}</tbody>
              </table>
            </details>
          )}
          <div className="card grid">
            <h3>Likely questions from the client</h3>
            <div className="grid g3">
              {advice.objections.map((o) => <div key={o.question}><b className="small">{o.question}</b><p className="small muted">{o.answer}</p></div>)}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
