import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PLANS, PLAN_MAP } from "./engine/catalog";
import { analyseNeeds } from "./engine/needs";
import { recommend, suggestLine, type Suggestion } from "./engine/recommend";
import { buildCombos, recompute } from "./engine/combos";
import { engineAdvice, adviceInput, pickRecommended } from "./engine/advice";
import type { CalcSettings } from "./engine/calc";
import type { ComboResult, PolicyLine } from "./engine/types";
import { mergeExtracted } from "./engine/profile";
import { aiAdvice, aiMessage, aiProfile, AIError, currentProvider, detectAI, setAccessCode, type Provider } from "./ai/client";
import { cleanAdvice, offlineMessage, parseNotesOffline } from "./ai/offline";
import { loadSession, loadSettings, newSession, saveSessionDraft, saveSettings, type AppSettings, type Session, type Step, type View } from "./state";
import { saveClient, type SavedClient } from "./lib/storage";
import { saveFile } from "./lib/download";
import { short, todayLocal, uid } from "./lib/format";
import { fileName, messageFacts, type Proposal } from "./proposal";
import { Intake } from "./ui/Intake";
import { Advisor } from "./ui/Advisor";
import { Packages } from "./ui/Packages";
import { ProposalView } from "./ui/Proposal";
import { Clients, Library, Settings } from "./ui/Other";
import { Icon, useToast } from "./ui/common";

const STEPS: { id: Step; label: string }[] = [
  { id: "client", label: "Client" },
  { id: "plans", label: "Plans" },
  { id: "packages", label: "Packages" },
  { id: "proposal", label: "Proposal" },
];

export default function App() {
  const [view, setView] = useState<View>("quote");
  const [s, setS] = useState<Session>(loadSession);
  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [provider, setProvider] = useState<Provider>("offline");
  const [busy, setBusy] = useState(false);
  const [adviceBusy, setAdviceBusy] = useState(false);
  const [adviceError, setAdviceError] = useState("");
  const [pdfBusy, setPdfBusy] = useState(false);
  const [toastMsg, toast] = useToast();
  const ctl = useRef<AbortController | null>(null);

  useEffect(() => {
    detectAI().then(setProvider);
  }, []);
  useEffect(() => saveSessionDraft(s), [s]);
  useEffect(() => {
    saveSettings(settings);
    setAccessCode(settings.accessCode);
  }, [settings]);

  const calc: CalcSettings = useMemo(() => ({ gstRate: settings.gstRate, bonusFactor: settings.bonusFactor, startYear: new Date().getFullYear() }), [settings.gstRate, settings.bonusFactor]);
  const needs = useMemo(() => analyseNeeds(s.profile), [s.profile]);
  const rec = useMemo(() => recommend(PLANS, s.profile, needs, calc), [s.profile, needs, calc]);
  const combos: ComboResult[] = useMemo(() => s.packages.map((p) => recompute(p, p.lines, PLAN_MAP, s.profile, calc)), [s.packages, s.profile, calc]);
  const fallbackAdvice = useMemo(() => engineAdvice(s.profile, needs, rec, combos), [s.profile, needs, rec, combos]);
  const advice = s.advice ? cleanAdvice(s.advice as unknown as Record<string, unknown>, combos.map((c) => c.id), rec.all.map((x) => x.plan.id), fallbackAdvice) : fallbackAdvice;
  const update = (patch: Partial<Session>) => setS((cur) => ({ ...cur, ...patch }));
  const go = (step: Step) => { update({ step }); window.scrollTo({ top: 0 }); };

  // ---- Step 1: notes → profile
  const fill = async () => {
    const notes = s.notes.trim();
    if (!notes) return;
    if (currentProvider() === "offline") {
      const m = mergeExtracted(s.profile, parseNotesOffline(notes));
      update({ profile: m.profile, intake: { filled: m.filled, missing: m.missing, source: "engine" }, isSample: false });
      return;
    }
    ctl.current = new AbortController();
    setBusy(true);
    try {
      const x = await aiProfile(notes, ctl.current.signal);
      const m = mergeExtracted(s.profile, x);
      update({ profile: m.profile, intake: { filled: m.filled, missing: m.missing, source: "ai" }, isSample: false });
    } catch (e) {
      const err = e as AIError;
      if (err.code !== "cancelled") {
        const m = mergeExtracted(s.profile, parseNotesOffline(notes));
        update({ profile: m.profile, intake: { filled: m.filled, missing: m.missing, source: "engine" } });
        toast(`${err.message} Used the built-in reader.`);
      }
      setProvider(currentProvider());
    } finally {
      setBusy(false);
    }
  };

  // ---- Step 2: analyse, build packages, ask AI for advice
  const askAdvice = useCallback(async (packages: Session["packages"]) => {
    if (currentProvider() === "offline") return;
    const n = analyseNeeds(s.profile);
    const r = recommend(PLANS, s.profile, n, calc);
    const cs = packages.map((p) => recompute(p, p.lines, PLAN_MAP, s.profile, calc));
    setAdviceBusy(true);
    setAdviceError("");
    try {
      const raw = await aiAdvice(adviceInput(s.profile, n, r, cs));
      const cleaned = cleanAdvice(raw, cs.map((c) => c.id), r.all.map((x) => x.plan.id), engineAdvice(s.profile, n, r, cs));
      update({ advice: cleaned });
      const recId = cleaned.recommendedComboId;
      if (recId) setS((cur) => ({ ...cur, active: recId }));
    } catch (e) {
      setAdviceError(`${(e as Error).message} Showing the built-in engine's advice.`);
      setProvider(currentProvider());
    } finally {
      setAdviceBusy(false);
    }
  }, [s.profile, calc]);

  const analyse = () => {
    const n = analyseNeeds(s.profile);
    const r = recommend(PLANS, s.profile, n, calc);
    const built = buildCombos(r, PLAN_MAP, s.profile, n, calc);
    const packages = built.map((c) => ({ id: c.id, name: c.name, tagline: c.tagline, lines: c.lines.map((l) => l.line) }));
    const best = pickRecommended(built, n);
    update({ analysed: true, packages, active: best?.id ?? packages[0]?.id ?? "", include: packages.map((p) => p.id), advice: null, step: "plans" });
    window.scrollTo({ top: 0 });
    askAdvice(packages);
  };

  // ---- Package editing
  const setPackages = (fn: (ps: Session["packages"]) => Session["packages"]) => setS((cur) => ({ ...cur, packages: fn(cur.packages) }));
  const addSuggestion = (sg: Suggestion) => {
    if (!sg.line) return;
    setS((cur) => {
      let packages = cur.packages;
      let active = cur.active;
      if (!packages.length || !packages.some((p) => p.id === active)) {
        active = "custom-" + uid();
        packages = [...packages, { id: active, name: "Custom package", tagline: "Built by the agent", lines: [] }];
      }
      return {
        ...cur,
        active,
        include: cur.include.includes(active) ? cur.include : [...cur.include, active],
        packages: packages.map((p) => (p.id === active ? { ...p, lines: [...p.lines, { ...sg.line!, id: uid() }] } : p)),
      };
    });
    toast(`${sg.plan.name} added to the package`);
  };
  const onLine = (pkg: string, line: string, patch: Partial<PolicyLine>) =>
    setPackages((ps) => ps.map((p) => (p.id === pkg ? { ...p, lines: p.lines.map((l) => (l.id === line ? { ...l, ...patch } : l)) } : p)));
  const onAddPlan = (pkg: string, planId: string) => {
    const plan = PLAN_MAP.get(planId);
    if (!plan) return;
    const line = suggestLine(plan, s.profile, needs, needs.budget * 0.3);
    if (!line) {
      toast(plan.insured === "child" ? "No child in this plan's entry age. Add a child on the Client step." : `${plan.name} isn't available at age ${s.profile.age}.`);
      return;
    }
    setPackages((ps) => ps.map((p) => (p.id === pkg ? { ...p, lines: [...p.lines, line] } : p)));
  };
  const newPackage = () => {
    const id = "custom-" + uid();
    setS((cur) => ({ ...cur, packages: [...cur.packages, { id, name: `Custom package ${cur.packages.filter((p) => p.id.startsWith("custom")).length + 1}`, tagline: "Built by the agent", lines: [] }], active: id, include: [...cur.include, id] }));
  };

  // ---- Proposal
  const included = combos.filter((c) => s.include.includes(c.id) && c.lines.length);
  const recommendedId = included.some((c) => c.id === advice.recommendedComboId) ? advice.recommendedComboId : included.some((c) => c.id === s.active) ? s.active : included[0]?.id ?? "";
  const proposal: Proposal | null = included.length
    ? {
        date: todayLocal(),
        ref: s.id.slice(0, 6).toUpperCase(),
        client: s.profile,
        agent: settings.agent,
        needs,
        advice,
        packages: [...included].sort((a, b) => Number(b.id === recommendedId) - Number(a.id === recommendedId)),
        recommendedId,
        plans: PLAN_MAP,
        gstRate: settings.gstRate,
        bonusFactor: settings.bonusFactor,
      }
    : null;

  const downloadPdf = async () => {
    if (!proposal) return;
    setPdfBusy(true);
    try {
      const { buildPdf } = await import("./pdf/quote");
      const blob = await buildPdf(proposal);
      const r = await saveFile(fileName(proposal), blob);
      toast(r === "saved" ? "PDF ready" : r === "declined" ? "Download cancelled" : "This view can't save files. Open the app in a browser to download.");
    } catch (e) {
      console.error(e);
      toast("Could not make the PDF: " + (e as Error).message);
    } finally {
      setPdfBusy(false);
    }
  };

  const save = async () => {
    const best = combos.find((c) => c.id === recommendedId);
    const item: SavedClient = {
      id: s.id,
      savedAt: Date.now(),
      name: s.profile.name,
      summary: `${s.profile.age} yrs${s.profile.city ? ", " + s.profile.city : ""}${best ? ` · ${best.name}, ${short(best.annualOutgo)}/yr` : ""}`,
      data: s,
    };
    const where = await saveClient(item);
    toast(where === "cloud" ? "Saved to your Claude account" : "Saved in this browser");
  };

  const writeMessage = async (language: string, onText: (t: string) => void) => {
    if (!proposal) return "";
    const facts = messageFacts(proposal);
    const best = proposal.packages[0];
    const input = { language, clientName: s.profile.name, agentName: settings.agent.name, agentPhone: settings.agent.phone, packageName: best?.name ?? "", facts };
    if (currentProvider() === "offline") return offlineMessage(input);
    return aiMessage(input, onText);
  };

  const stepIndex = STEPS.findIndex((x) => x.id === s.step);
  const canGo = (step: Step) => step === "client" || (s.analysed && (step !== "proposal" || !!proposal));

  return (
    <>
      <header className="top">
        <div className="wrap">
          <a className="brand" href="#" onClick={(e) => { e.preventDefault(); setView("quote"); }}>
            <svg width="30" height="30" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="16" fill="#00a862" /><path d="M32 12l16 6v12c0 11-7 19-16 22-9-3-16-11-16-22V18z" fill="#fff" /><path d="M25 32l5 5 10-11" stroke="#00a862" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <span>PlanMitra <small>for LIC agents</small></span>
          </a>
          <nav className="nav" aria-label="Main">
            {([["quote", "New quote"], ["clients", "Clients"], ["library", "Plans"], ["settings", "Settings"]] as [View, string][]).map(([v, l]) => (
              <button key={v} aria-current={view === v ? "page" : undefined} onClick={() => setView(v)}>{l}</button>
            ))}
          </nav>
          <span className={"pill" + (provider === "offline" ? " off" : "")} title={provider === "offline" ? "AI not connected: built-in engine" : "AI connected"}>
            <span className="dot" />{provider === "claude" ? "Claude" : provider === "server" ? "AI on" : "Offline engine"}
          </span>
        </div>
      </header>

      {view === "quote" && (
        <>
          <div className="wrap">
            <nav className="steps" aria-label="Steps">
              {STEPS.map((st, i) => (
                <button key={st.id} aria-current={s.step === st.id ? "step" : undefined} className={i < stepIndex ? "done" : ""} disabled={!canGo(st.id)} onClick={() => go(st.id)}>
                  <b>{i < stepIndex ? "✓" : i + 1}</b>{st.label}
                </button>
              ))}
            </nav>
          </div>
          {s.step === "client" && (
            <Intake
              notes={s.notes}
              profile={s.profile}
              intake={s.intake}
              isSample={s.isSample}
              provider={provider}
              busy={busy}
              onNotes={(notes) => update({ notes })}
              onProfile={(profile) => update({ profile })}
              onFill={fill}
              onStop={() => ctl.current?.abort()}
              onAnalyse={analyse}
              onSample={() => setS(newSession(true))}
              onNew={() => setS(newSession(false))}
            />
          )}
          {s.step === "plans" && (
            <Advisor
              profile={s.profile}
              needs={needs}
              rec={rec}
              advice={advice}
              adviceBusy={adviceBusy}
              adviceError={adviceError}
              aiAvailable={provider !== "offline"}
              inPackage={new Set((s.packages.find((p) => p.id === s.active)?.lines ?? []).map((l) => l.planId))}
              onAdd={addSuggestion}
              onRefresh={() => askAdvice(s.packages)}
              onNext={() => go("packages")}
            />
          )}
          {s.step === "packages" && (
            <Packages
              profile={s.profile}
              needs={needs}
              plans={PLANS}
              planMap={PLAN_MAP}
              packages={s.packages}
              combos={combos}
              active={s.active}
              include={s.include}
              advice={advice}
              onSelect={(active) => update({ active })}
              onRename={(id, name) => setPackages((ps) => ps.map((p) => (p.id === id ? { ...p, name } : p)))}
              onLine={onLine}
              onRemoveLine={(pkg, line) => setPackages((ps) => ps.map((p) => (p.id === pkg ? { ...p, lines: p.lines.filter((l) => l.id !== line) } : p)))}
              onAddPlan={onAddPlan}
              onNewPackage={newPackage}
              onDeletePackage={(id) => setS((cur) => {
                const packages = cur.packages.filter((p) => p.id !== id);
                return { ...cur, packages, include: cur.include.filter((x) => x !== id), active: packages[0]?.id ?? "" };
              })}
              onToggleInclude={(id) => update({ include: s.include.includes(id) ? s.include.filter((x) => x !== id) : [...s.include, id] })}
              onNext={() => go("proposal")}
              onBack={() => go("plans")}
            />
          )}
          {s.step === "proposal" && proposal && (
            <ProposalView proposal={proposal} provider={provider} pdfBusy={pdfBusy} onPdf={downloadPdf} onSave={save} onMessage={writeMessage} onBack={() => go("packages")} toast={toast} />
          )}
          {s.step === "proposal" && !proposal && (
            <section><div className="wrap"><p>No package is marked for the proposal. <button className="btn small" onClick={() => go("packages")}>Choose packages</button></p></div></section>
          )}
        </>
      )}
      {view === "clients" && <Clients toast={toast} onOpen={(c) => { setS({ ...newSession(), ...(c.data as Session) }); setView("quote"); }} />}
      {view === "library" && <Library plans={PLANS} />}
      {view === "settings" && <Settings settings={settings} onChange={setSettings} provider={provider} />}

      <footer className="foot">
        <div className="wrap grid" style={{ gap: 6 }}>
          <span>PlanMitra is an independent tool for LIC agents. It is not made by or affiliated with Life Insurance Corporation of India.</span>
          <span>Premiums are estimates calibrated to LIC brochure sample premiums; confirm exact premiums on LIC's official quote before the client signs. Bonuses are not guaranteed.</span>
          <span className="row"><Icon name="shield" size={14} /> Client details stay in your browser{provider === "claude" ? " and your Claude account" : ""}.</span>
        </div>
      </footer>
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
    </>
  );
}
