import { useEffect, useMemo, useRef, useState } from "react";
import { PLANS, PLAN_MAP } from "./engine/catalog";
import type { CalcSettings } from "./engine/calc";
import type { Client, PolicyLine } from "./engine/types";
import { buildQuote, computeQuote, nameOptions, newLine, type QuoteRequest } from "./engine/quote";
import { aiAnswer, aiMessage, aiRequest, AIError, currentProvider, detectAI, setAccessCode, type Provider } from "./ai/client";
import { offlineMessage, parseRequestOffline } from "./ai/offline";
import { fromSaved, loadSession, loadSettings, newSession, SAMPLE_REQUEST, saveSessionDraft, saveSettings, type AppSettings, type Session, type View } from "./state";
import { saveClient, type SavedClient } from "./lib/storage";
import { saveFile } from "./lib/download";
import { short, todayLocal, uid } from "./lib/format";
import { answerFacts, fileName, messageFacts, quoteTitle, type QuoteDoc } from "./quotedoc";
import { QuoteView } from "./ui/Quote";
import { Clients, Library, Settings } from "./ui/Other";
import { Icon, useToast } from "./ui/common";

export default function App() {
  const [view, setView] = useState<View>("quote");
  const [s, setS] = useState<Session>(loadSession);
  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [provider, setProvider] = useState<Provider>("offline");
  const [busy, setBusy] = useState(false);
  const [answerBusy, setAnswerBusy] = useState(false);
  const [answerError, setAnswerError] = useState("");
  const [pdfBusy, setPdfBusy] = useState(false);
  const [toastMsg, toast] = useToast();
  const ctl = useRef<AbortController | null>(null);
  const asked = useRef("");

  useEffect(() => {
    detectAI().then(setProvider);
  }, []);
  useEffect(() => saveSessionDraft(s), [s]);
  useEffect(() => {
    saveSettings(settings);
    setAccessCode(settings.accessCode);
  }, [settings]);

  const calc: CalcSettings = useMemo(() => ({ gstRate: settings.gstRate, bonusFactor: settings.bonusFactor, startYear: new Date().getFullYear() }), [settings.gstRate, settings.bonusFactor]);
  const computed = useMemo(() => computeQuote(s.client, s.options, calc), [s.client, s.options, calc]);
  const update = (patch: Partial<Session>) => setS((cur) => ({ ...cur, ...patch }));

  const doc: QuoteDoc | null = computed.options.length
    ? { date: todayLocal(), ref: s.id.slice(0, 6).toUpperCase(), client: s.client, agent: settings.agent, options: computed.options, plans: PLAN_MAP, gstRate: settings.gstRate, bonusFactor: settings.bonusFactor }
    : null;

  // ---- Request → quotation
  const make = async (append: boolean) => {
    const text = s.request.trim();
    if (!text) return;
    let req: QuoteRequest;
    let source: Session["source"] = "engine";
    const notes: string[] = [];
    if (currentProvider() === "offline") {
      req = parseRequestOffline(text);
    } else {
      ctl.current = new AbortController();
      setBusy(true);
      try {
        const current = s.options.length ? { client: [s.client.name, s.client.age !== null ? `age ${s.client.age}` : ""].filter(Boolean).join(", ") || "the current client", plans: s.options.flatMap((o) => o.lines.map((l) => PLAN_MAP.get(l.planId)?.name ?? "")) } : null;
        req = await aiRequest(text, append ? current : null, ctl.current.signal);
        source = "ai";
      } catch (e) {
        const err = e as AIError;
        setProvider(currentProvider());
        if (err.code === "cancelled") return;
        req = parseRequestOffline(text);
        notes.push(`${err.message} Used the built-in reader.`);
      } finally {
        setBusy(false);
      }
    }
    let built = buildQuote(req, append ? s.client : null);
    if (!built.options.length && source === "ai") {
      // The AI found nothing to quote: the built-in reader may still read the request.
      const fallback = parseRequestOffline(text);
      const again = buildQuote(fallback, append ? s.client : null);
      if (again.options.length) { req = fallback; built = again; source = "engine"; }
    }
    if (!built.options.length) notes.push("Nothing to quote yet. Name a plan (e.g. Jeevan Anand 10 lakh 21 years), or give the age, amount and term to see the plans that fit.");
    setS((cur) => {
      let options = built.options;
      if (append) {
        if (cur.options.length === 1 && built.options.length === 1 && !req.suggest) {
          const merged = { ...cur.options[0], lines: [...cur.options[0].lines, ...built.options[0].lines], name: "" };
          options = [merged];
        } else options = [...cur.options, ...built.options];
        nameOptions(options);
      }
      return {
        ...cur,
        id: append ? cur.id : uid(),
        client: built.client,
        options,
        notes: [...built.notes, ...notes],
        question: built.question,
        answer: "",
        source,
        isSample: append ? cur.isSample : false,
      };
    });
    asked.current = "";
    setAnswerError("");
    window.scrollTo({ top: 0 });
  };

  // ---- The agent's own question, answered from the quotation once it can be priced
  const answer = async () => {
    if (!doc || !s.question) return;
    asked.current = s.question + s.id;
    setAnswerBusy(true);
    setAnswerError("");
    try {
      const text = await aiAnswer({ question: s.question, facts: answerFacts(doc) });
      update({ answer: text });
    } catch (e) {
      setAnswerError((e as Error).message);
      setProvider(currentProvider());
    } finally {
      setAnswerBusy(false);
    }
  };
  useEffect(() => {
    if (s.question && !s.answer && provider !== "offline" && doc && !computed.needed.length && !answerBusy && asked.current !== s.question + s.id) answer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.question, s.answer, provider, !!doc, computed.needed.length]);

  // ---- Editing
  const setOptions = (fn: (o: Session["options"]) => Session["options"]) => setS((cur) => ({ ...cur, options: fn(cur.options), answer: "" }));
  const onLine = (optionId: string, lineId: string, patch: Partial<PolicyLine>) => {
    const base = computed.settled.get(lineId);
    setOptions((os) => os.map((o) => (o.id !== optionId ? o : {
      ...o,
      lines: o.lines.map((l) => {
        if (l.id !== lineId) return l;
        const from = base ?? l;
        const assumed = patch.assumed ?? (from.assumed ?? []).filter((f) => !(f in patch));
        return { ...from, ...patch, assumed };
      }),
    })));
  };
  const onAddPlan = (optionId: string | null, planId: string) => {
    const plan = PLAN_MAP.get(planId);
    if (!plan) return;
    const line = newLine(plan);
    setOptions((os) => {
      const next = optionId ? os.map((o) => (o.id === optionId ? { ...o, lines: [...o.lines, line] } : o)) : [...os, { id: uid(), name: "", lines: [line] }];
      nameOptions(next);
      return next;
    });
  };
  const onRemoveLine = (optionId: string, lineId: string) =>
    setOptions((os) => os.map((o) => (o.id === optionId ? { ...o, lines: o.lines.filter((l) => l.id !== lineId) } : o)).filter((o) => o.lines.length));
  const onClient = (client: Client) => setS((cur) => ({ ...cur, client, answer: "" }));

  // ---- Output
  const downloadPdf = async () => {
    if (!doc) return;
    setPdfBusy(true);
    try {
      const { buildPdf } = await import("./pdf/quote");
      const blob = await buildPdf(doc);
      const r = await saveFile(fileName(doc), blob);
      toast(r === "saved" ? "PDF ready" : r === "declined" ? "Download cancelled" : "This view can't save files. Open the app in a browser to download.");
    } catch (e) {
      console.error(e);
      toast("Could not make the PDF: " + (e as Error).message);
    } finally {
      setPdfBusy(false);
    }
  };

  const save = async () => {
    const total = computed.options[0];
    const item: SavedClient = {
      id: s.id,
      savedAt: Date.now(),
      name: s.client.name,
      summary: [s.client.age !== null ? `${s.client.age} yrs` : "", doc ? quoteTitle(doc) : "", total ? `${short(total.annualOutgo)}/yr` : ""].filter(Boolean).join(" · "),
      data: s,
    };
    const where = await saveClient(item);
    toast(where === "cloud" ? "Saved to your Claude account" : "Saved in this browser");
  };

  const writeMessage = async (language: string, onText: (t: string) => void) => {
    if (!doc) return "";
    const input = { language, clientName: s.client.name, agentName: settings.agent.name, agentPhone: settings.agent.phone, title: quoteTitle(doc), facts: messageFacts(doc) };
    if (currentProvider() === "offline") return offlineMessage(input);
    return aiMessage(input, onText);
  };

  return (
    <>
      <header className="top">
        <div className="wrap">
          <a className="brand" href="#" onClick={(e) => { e.preventDefault(); setView("quote"); }}>
            <svg width="30" height="30" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="16" fill="#00a862" /><path d="M32 12l16 6v12c0 11-7 19-16 22-9-3-16-11-16-22V18z" fill="#fff" /><path d="M25 32l5 5 10-11" stroke="#00a862" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <span>PlanMitra <small>quotations for LIC agents</small></span>
          </a>
          <nav className="nav" aria-label="Main">
            {([["quote", "Quotation"], ["clients", "Saved"], ["library", "Plans"], ["settings", "Settings"]] as [View, string][]).map(([v, l]) => (
              <button key={v} aria-current={view === v ? "page" : undefined} onClick={() => setView(v)}>{l}</button>
            ))}
          </nav>
          <span className={"pill" + (provider === "offline" ? " off" : "")} title={provider === "offline" ? "AI not connected: built-in reader" : "AI connected"}>
            <span className="dot" />{provider === "claude" ? "Claude" : provider === "server" ? "AI on" : "Built-in reader"}
          </span>
        </div>
      </header>

      {view === "quote" && (
        <QuoteView
          s={s}
          computed={computed}
          doc={doc}
          plans={PLANS}
          planMap={PLAN_MAP}
          provider={provider}
          busy={busy}
          answerBusy={answerBusy}
          answerError={answerError}
          pdfBusy={pdfBusy}
          onRequest={(request) => update({ request, isSample: false })}
          onMake={make}
          onStop={() => ctl.current?.abort()}
          onSample={() => setS({ ...newSession(), request: SAMPLE_REQUEST, isSample: true })}
          onClear={() => setS(newSession())}
          onClient={onClient}
          onLine={onLine}
          onRemoveLine={onRemoveLine}
          onAddPlan={onAddPlan}
          onRenameOption={(id, name) => setS((cur) => ({ ...cur, options: cur.options.map((o) => (o.id === id ? { ...o, name } : o)) }))}
          onRemoveOption={(id) => setOptions((os) => os.filter((o) => o.id !== id))}
          onAsk={answer}
          onPdf={downloadPdf}
          onSave={save}
          onMessage={writeMessage}
          toast={toast}
        />
      )}
      {view === "clients" && <Clients toast={toast} onOpen={(c) => { setS(fromSaved(c.data)); setView("quote"); }} />}
      {view === "library" && <Library plans={PLANS} />}
      {view === "settings" && <Settings settings={settings} onChange={setSettings} provider={provider} />}

      <footer className="foot">
        <div className="wrap grid" style={{ gap: 6 }}>
          <span>PlanMitra is an independent tool for LIC agents. It is not made by or affiliated with Life Insurance Corporation of India.</span>
          <span>Premiums are estimates calibrated to LIC brochure sample premiums; confirm exact premiums on LIC's official quote before the client signs. Bonuses are not guaranteed.</span>
          <span className="row"><Icon name="shield" size={14} /> Quotations stay in your browser{provider === "claude" ? " and your Claude account" : ""}.</span>
        </div>
      </footer>
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
    </>
  );
}
