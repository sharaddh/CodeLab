"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Presentation, ExternalLink, Star, Play, Pause, Bug, Lightbulb, SkipBack, SkipForward, RotateCcw, Square, Code2, FileText, Terminal, ChevronDown, ChevronUp } from "lucide-react";
import Editor, { loader } from "@monaco-editor/react";
import { useEditorStore } from "@/lib/stores/editor-store";
import { useProblemStore } from "@/lib/stores/problem-store";
import { useDebuggerStore } from "@/lib/stores/debugger-store";
import { useUIStore } from "@/lib/stores/ui-store";
import { cn } from "@/lib/utils";
import { Walkthrough, type View } from "@/components/visualizer/Walkthrough";
import { sampleCall } from "@/components/visualizer/lesson";
import { useEditorOptions } from "@/lib/hooks/use-editor-options";
import { VisualizerPanel } from "@/components/visualizer/VisualizerPanel";
import type { Problem, ProblemDetail, ProblemStatus, TraceEvent } from "@/lib/types";

loader.config({ paths: { vs: "/vendor/monaco/vs" } });

function formatSlimValue(v: unknown): string {
  if (v === null) return "null";
  if (v === undefined) return "undefined";
  if (typeof v === "string") return JSON.stringify(v);
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return `[${v.map(formatSlimValue).join(", ")}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, any>;
    if ("error" in o && typeof o.error === "string" && Object.keys(o).length <= 2) return String(o.error);
    if ("_arr" in o) return `[${(o._arr || []).map(formatSlimValue).join(", ")}]`;
    if ("_set" in o) return `{${(o._set || []).map(formatSlimValue).join(", ")}}`;
    if ("_map" in o) {
      const entries = Object.entries(o._map || {}).map(([k, val]) => `${k}: ${formatSlimValue(val)}`);
      return `{${entries.join(", ")}}`;
    }
    if ("_str" in o) return String(o._str);
    if ("_ref" in o) return `<ref ${o._ref}>`;
    if ("_obj" in o) {
      const inner = Object.entries(o._obj || {}).map(([k, val]) => `${k}: ${formatSlimValue(val)}`).join(", ");
      return `${o._type || "object"}{${inner}}`;
    }
    try { return JSON.stringify(v); } catch { return String(v); }
  }
  return String(v);
}

function slimArrayItems(v: unknown): unknown[] | null {
  if (Array.isArray(v)) return v;
  if (v && typeof v === "object" && "_arr" in (v as any)) return (v as any)._arr || [];
  return null;
}

function TracePlayer({ source }: { source: string }) {
  const { trace, currentStep, isPlaying, speed, setStep, setPlaying, setSpeed, restart, stopDebugging } = useDebuggerStore();
  const event = trace[currentStep];
  const prior = trace[currentStep - 1];
  const last = trace.length - 1;
  const sameFrame = prior && prior.fn === event.fn && prior.depth === event.depth;
  const before = sameFrame ? prior.vars : {};
  const changes = Object.entries(event.vars).filter(([key, value]) =>
    JSON.stringify(before[key]) !== JSON.stringify(value));
  const lines = source.split("\n");
  const compact = (value: unknown) => {
    const label = formatSlimValue(value);
    return label.length > 64 ? label.slice(0, 61) + "…" : label;
  };

  return (
    <section aria-label="Trace playback" className="sticky top-0 z-10 rounded-xl border border-slate-700 bg-[#101621] p-3 text-xs text-slate-200 shadow-lg space-y-2">
      <div className="flex flex-wrap items-center gap-2 [&_button]:p-2 [&_button]:rounded-md [&_button:hover]:brightness-125 [&_button:disabled]:opacity-40">
        <button title="Restart" aria-label="Restart" onClick={restart}><RotateCcw size={15}/></button>
        <button aria-label="Previous step" disabled={!currentStep} onClick={() => setStep(currentStep - 1)}><SkipBack size={15}/></button>
        <button className="flex items-center gap-2 bg-teal-300 text-slate-950 font-bold" disabled={!last}
          onClick={() => {
            if (currentStep === last) restart();
            setPlaying(!isPlaying);
          }}>
          {isPlaying ? <Pause size={14}/> : <Play size={14}/>}
          {isPlaying ? "Pause" : currentStep === last ? "Replay" : "Play"}
        </button>
        <button aria-label="Next step" disabled={currentStep === last} onClick={() => setStep(currentStep + 1)}><SkipForward size={15}/></button>
        <select aria-label="Playback speed" className="bg-slate-800 rounded p-1" value={speed} onChange={e => setSpeed(Number(e.target.value))}>
          {[0.25, 0.5, 1, 1.5, 2, 3].map(x => <option key={x} value={x}>{x}×</option>)}
        </select>
        <button aria-label="Stop debugging" title="Stop debugging" onClick={stopDebugging}><Square size={14}/></button>
        <span className="ml-auto tabular-nums">{currentStep + 1} / {trace.length}</span>
      </div>
      <input aria-label="Execution step" type="range" className="block w-full accent-teal-300 cursor-pointer" min={0} max={last} value={currentStep} onChange={e => setStep(Number(e.target.value))}/>
      <div className="flex flex-wrap gap-2 items-baseline">
        <span className="text-teal-300">{event.fn} · {event.type === "line" ? "Next" : event.type} L{event.line}</span>
        <code className="truncate">{lines[event.line - 1]?.trim()}</code>
      </div>
      <div className="flex items-center gap-2 overflow-x-auto whitespace-nowrap">
        {event.type === "exception" ? <span className="text-rose-300">{String(event.vars.error)}</span> :
          event.type === "return" ? <span className="text-amber-200">{event.fn === "<module>" ? "Program finished" : "Returned " + (event.result === null ? "None" : compact(event.result))}</span> :
          changes.length ? <>
            <span className="text-slate-400">{sameFrame ? "Since L" + prior.line : "In scope"}</span>
            {changes.map(([key, value]) => <code key={key} className="rounded bg-teal-400/10 px-2 py-1 text-teal-200">
              {key} {Object.hasOwn(before, key) ? compact(before[key]) + " → " : "= "}{compact(value)}
            </code>)}
          </> : <span className="text-slate-400">{prior ? "No local values changed" : "Ready to execute"}</span>}
      </div>
    </section>
  );
}

type BottomTab = "tests" | "console" | "debugger" | "visualizer" | "notes" | "attempts";
type MobileView = "problem" | "editor" | "panel";

export default function ProblemWorkspace({ problem, detail }: { problem: Problem; detail: ProblemDetail }) {
  const router = useRouter();
  const slug = problem.slug;

  const { options } = useEditorOptions();
  const { language, code, setLanguage, setCode } = useEditorStore();
  const { getUserState, updateUserState, loadFromStorage } = useProblemStore();
  const { isDebugging, trace, currentStep, isPlaying, speed, setTrace, stopDebugging } = useDebuggerStore();
  const { bottomPanel, setBottomPanel } = useUIStore();

  const [mounted, setMounted] = useState(false);
  const [testInput, setTestInput] = useState("");
  const [consoleOutput, setConsoleOutput] = useState("");
  const [consoleError, setConsoleError] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [isDebugRun, setIsDebugRun] = useState(false);
  const [debugNotice, setDebugNotice] = useState("");
  const [showHINTS, setShowHINTS] = useState<number[]>([]);
  const [notes, setNotes] = useState("");
  const [activeApproach, setActiveApproach] = useState(slug==="two-sum"?1:0);
  const [view,setView]=useState<View|null>(null);
  const [example,setExample]=useState(0);
  const [traceOutput,setTraceOutput]=useState("");
  const hasGuide=detail.approaches.length>0;
  const visualView=hasGuide?"solution":"examples";
  useEffect(()=>{
    if(new URLSearchParams(location.search).get("view")==="visual")setView(visualView);
    localStorage.setItem("lab-recent",slug);
  },[slug,visualView]);
  function openPlayer(next:View){
    useDebuggerStore.getState().setPlaying(false);
    setView(next);
  }
  function closePlayer(){
    setView(null);
    const url=new URL(location.href);
    if(url.searchParams.has("view")){
      url.searchParams.delete("view");
      window.history.replaceState(null,"",url);
    }
  }

  const [mobileView, setMobileView] = useState<MobileView>("problem");
  const [splitPercent, setSplitPercent] = useState(45);
  const [bottomHeight, setBottomHeight] = useState(204);
  const [bottomOpen, setBottomOpen] = useState(true);
  const [dragging, setDragging] = useState<"split" | "bottom" | null>(null);
  const [isCompact, setIsCompact] = useState(false);
  const editorRef = useRef<any>(null);
  const monacoRef = useRef<any>(null);
  const decorationsRef = useRef<any>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadFromStorage();
    setMounted(true);
  }, [loadFromStorage]);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 767px)");
    const sync = () => setIsCompact(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (mobileView !== "editor") return;
    const id = requestAnimationFrame(() => editorRef.current?.layout());
    return () => cancelAnimationFrame(id);
  }, [mobileView]);

  // Load saved code
  useEffect(() => {
    if (!mounted || !slug || !detail) return;
    const state = getUserState(slug);
    for (const lang of ["java", "python", "cpp"] as const) {
      setCode(lang, state.code[lang] || detail.starterCode[lang] || "");
    }
    setLanguage(useProblemStore.getState().userStates[slug]?.language ?? "python");
    setNotes(state.notes || "");
  }, [mounted, slug, detail, getUserState, setCode, setLanguage]);

  const savedLanguage=useRef(language);
  const [expected,setExpected]=useState("");
  const [sample,setSample]=useState<string|null>(null);
  const currentCode = sample ?? code[language];
  function editExample(python:string,output=""){
    setExpected(output);
    closePlayer();
    if(sample===null)savedLanguage.current=language;
    setLanguage("python");
    setSample(python);
    setMobileView("editor");
    setBottomPanel("tests");
    setBottomHeight(190);
  }
  const pendingTrace = useRef<AbortController | null>(null);
  useEffect(() => {
    setDebugNotice("");
    return () => {
      pendingTrace.current?.abort();
      stopDebugging();
    };
  }, [slug, language, currentCode, testInput, stopDebugging]);

  const handleCodeChange = useCallback(
    (value: string | undefined) => {
      if (value === undefined || !slug) return;
      if(sample!==null){setSample(value);return}
      setCode(language, value);
      updateUserState(slug, { language, code: { ...getUserState(slug).code, [language]: value } });
    },
    [sample, slug, language, setCode, updateUserState, getUserState]
  );

  const COMPANION_URL = process.env.NEXT_PUBLIC_COMPANION_URL || "http://localhost:3001";

  const recordAttempt=useCallback((ok:boolean,runtime?:number)=>{
    const state=getUserState(slug);
    const timestamp=Date.now();
    updateUserState(slug,{
      status: state.status==="unseen"?"attempted":state.status,
      attempts:[{language,code:currentCode.slice(0,4000),id:String(timestamp),timestamp,runtime,result:ok?"completed" as const:"runtime_error" as const},...state.attempts].slice(0,20)
    });
  },[currentCode,language,getUserState,updateUserState,slug]);

  const handleRun = useCallback(async () => {
    if (!currentCode || isRunning) return;
    setIsRunning(true);
    setConsoleOutput("");
    setConsoleError("");
    setBottomPanel("console");
    setBottomOpen(true);
    setMobileView("panel");
    try {
      const res = await fetch(`${COMPANION_URL}/api/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language, code: currentCode, input: testInput }),
      });
      const data = await res.json();
      setConsoleOutput(data.stdout || (data.ok ? "Finished without printed output. Call your function and print its return value." : ""));
      setConsoleError(data.stderr || data.error || "");
      recordAttempt(data.ok,data.duration);
    } catch {
      setConsoleError(`[ERR] companion_offline @ ${COMPANION_URL}\n> start: npm run companion (local) or set NEXT_PUBLIC_COMPANION_URL`);
    } finally {
      setIsRunning(false);
    }
  }, [currentCode, language, testInput, isRunning, setBottomPanel, recordAttempt, COMPANION_URL]);

  const handleDebug = useCallback(async () => {
    if (!currentCode || isDebugRun) return;
    setDebugNotice("");
    if (language !== "python") {
      stopDebugging();
      setDebugNotice("Choose Python for step-by-step debugging. Java and C++ support Run.");
      setBottomPanel("debugger");
      setBottomOpen(true);
      setMobileView("panel");
      return;
    }
    stopDebugging();
    const controller = new AbortController();
    pendingTrace.current = controller;
    setIsDebugRun(true);
    const height = workspaceRef.current?.clientHeight;
    if (height && height > 500) {
      setBottomHeight(previous => Math.min(height - 180, Math.max(previous, Math.round(height * 0.58))));
    }
    setBottomPanel("debugger");
    setBottomOpen(true);
    setMobileView("panel");
    try {
      const res = await fetch(`${COMPANION_URL}/api/debug/trace`, {
        signal: controller.signal,
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language, code: currentCode, input: testInput }),
      });
      const data = await res.json();
      if (controller.signal.aborted) return;
      if (data.ok && data.events?.length) {
        setConsoleOutput(data.stdout || "");
        setConsoleError(data.stderr || "");
        setTraceOutput(data.stdout || "");
        setTrace(data.events as TraceEvent[]);
        if(sample!==null)setView("mine");
        recordAttempt(data.events.at(-1)?.type !== "exception");
      } else {
        setDebugNotice(data.stderr || "[ERR] trace_failed. ensure code executes without fatal errors.");
        stopDebugging();
      }
    } catch {
      if (controller.signal.aborted) return;
      setDebugNotice(`[ERR] companion_offline @ ${COMPANION_URL} (set NEXT_PUBLIC_COMPANION_URL or run companion locally)`);
      stopDebugging();
    } finally {
      setIsDebugRun(false);
    }
  }, [currentCode, language, testInput, isDebugRun, sample, setTrace, setBottomPanel, stopDebugging, COMPANION_URL, recordAttempt]);

  useEffect(() => {
    if (!isPlaying || !isDebugging) return;
    const id = setInterval(() => {
      const st = useDebuggerStore.getState();
      if (st.currentStep >= st.trace.length - 1) { st.setPlaying(false); return; }
      st.nextStep();
    }, Math.max(120, 900 / Math.max(speed, 0.25)));
    return () => clearInterval(id);
  }, [isPlaying, isDebugging, speed]);

  useEffect(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;
    if (isDebugging && trace[currentStep] && trace[currentStep].line > 0) {
      const line = trace[currentStep].line;
      decorationsRef.current = editor.deltaDecorations(decorationsRef.current || [], [
        {
          range: new monaco.Range(line, 1, line, 1),
          options: { isWholeLine: true, className: "debug-current-line", glyphMarginClassName: "debug-current-glyph" },
        },
      ]);
      editor.revealLineInCenter(line);
    } else {
      decorationsRef.current = editor.deltaDecorations(decorationsRef.current || [], []);
    }
  }, [isDebugging, trace, currentStep]);

  const handleSaveNotes = useCallback(() => {
    if (slug) updateUserState(slug, { notes });
  }, [slug, notes, updateUserState]);

  const startSplitDrag = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const container = workspaceRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    setDragging("split");
    const onMove = (e: PointerEvent) => {
      const percent = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitPercent(Math.min(72, Math.max(25, percent)));
    };
    const onEnd = () => {
      setDragging(null);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
  }, []);

  const startBottomDrag = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const container = workspaceRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    setDragging("bottom");
    const onMove = (e: PointerEvent) => {
      const height = rect.bottom - e.clientY;
      setBottomHeight(Math.min(rect.height - 180, Math.max(150, height)));
    };
    const onEnd = () => {
      setDragging(null);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
  }, []);

  if (!problem || !detail) {
    return (
      <div className="max-w-[1400px] mx-auto px-6 py-8 font-mono">
        <div className="text-[var(--muted)]">
          [ERR] problem_not_found.
          <button onClick={() => router.push("/problems")} className="text-[var(--text)] underline">
            cd ..
          </button>
        </div>
      </div>
    );
  }

  const visualButton=<button className="btn primary small" onClick={()=>openPlayer(trace.length?"mine":visualView)}>
    <Presentation size={16}/>{trace.length?"Visualize my code":hasGuide?"Watch walkthrough":"Explore examples"}
  </button>;

  return (
    <div
      ref={workspaceRef}
      style={
        {
          "--split": `${splitPercent}%`,
          "--bottom-h": `${bottomHeight}px`,
        } as CSSProperties
      }
      className="workspace flex h-[calc(100dvh-var(--nav-h))] flex-col overflow-hidden"
    >
      {view&&<Walkthrough edit={editExample} problem={problem} detail={detail} initial={view} example={example} approach={activeApproach}
        trace={trace} source={currentCode} stdout={traceOutput} close={closePlayer} startStep={currentStep}/>}
      <header className="flex flex-wrap items-center gap-x-2 gap-y-1.5 border-b border-[var(--border)] bg-[var(--panel)] px-2 py-2 text-[12px] md:h-[54px] md:flex-nowrap md:px-3 md:py-0 flex-shrink-0">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => router.push("/problems")}
            aria-label="Back to problems"
            className="flex-none p-1 text-[var(--muted)] hover:text-white"
          >
            <ArrowLeft size={18} />
          </button>
          <span className="flex-none font-bold text-[13px]">#{problem.id}</span>
          <span className="max-w-[130px] truncate text-[13px] font-semibold text-[var(--text)] sm:max-w-[280px] lg:max-w-none">
            {problem.title}
          </span>
          <span className={"level hidden sm:inline "+problem.difficulty}>{problem.difficulty}</span>
        </div>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2 flex-wrap md:flex-nowrap shrink-0">
          <div className="flex overflow-hidden rounded-lg border border-[var(--border)]">
            {(["java", "python", "cpp"] as const).map((lang) => (
              <button
                key={lang}
                onClick={() => {if(lang!==language)setSample(null);setLanguage(lang); updateUserState(slug,{language:lang})}}
                className={cn(
                  "px-2 py-1.5 text-[12px] font-semibold transition-colors sm:px-3",
                  language === lang
                    ? "bg-[#b8bfff] text-[#050505]"
                    : "bg-[var(--panel)] text-[var(--muted)] hover:text-[#ffffff]"
                )}
              >
                {lang === "cpp" ? "C++" : lang.charAt(0).toUpperCase() + lang.slice(1)}
              </button>
            ))}
          </div>

          <a
            href={`https://leetcode.com/problems/${slug}/`}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden items-center gap-1 px-2.5 py-1.5 text-[12px] text-[var(--muted)] hover:text-[#ffffff] xl:flex"
          >
            <ExternalLink size={13} /> leetcode
          </a>

          <button
            type="button"
            onClick={() =>
              mounted && updateUserState(slug, { favorite: !getUserState(slug).favorite })
            }
            aria-label="Toggle favorite"
            className="flex-none p-1.5"
          >
            <Star
              size={16}
              className={
                mounted && getUserState(slug).favorite
                  ? "text-amber-300 fill-amber-300"
                  : "text-[var(--muted)]"
              }
            />
          </button>

          <button className="btn primary small hidden lg:flex" onClick={()=>openPlayer(trace.length?"mine":visualView)}><Presentation size={16}/>Visualize</button>
          <button
            onClick={handleRun}
            disabled={isRunning||isDebugRun||!currentCode.trim()}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-bold bg-[#b8bfff] text-[#050505] rounded-lg hover:opacity-90 disabled:opacity-50 sm:px-3"
          >
            <Play size={13} />
            <span className="hidden sm:inline">{isRunning ? "EXEC..." : "RUN"}</span>
            <span className="sm:hidden">{isRunning ? "..." : "RUN"}</span>
          </button>

          <button
            onClick={handleDebug}
            disabled={isRunning||isDebugRun||!currentCode.trim()}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-bold bg-[#b8bfff] text-[#050505] rounded-lg hover:opacity-90 disabled:opacity-50 sm:px-3"
          >
            <Bug size={13} />
            <span className="hidden sm:inline">{isDebugRun ? "TRACE..." : "DEBUG"}</span>
            <span className="sm:hidden">{isDebugRun ? "..." : "DEBUG"}</span>
          </button>
        </div>
      </header>

      <div className="flex flex-none items-center gap-1 border-b border-[var(--border)] bg-[#0b0b0e] px-2 py-1.5 md:hidden">
        {([
          { id: "problem", label: "PROBLEM", icon: FileText },
          { id: "editor", label: "CODE", icon: Code2 },
          { id: "panel", label: "OUTPUT", icon: Terminal },
        ] as const).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setMobileView(id)}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 px-2 py-2 text-[11px] font-bold uppercase tracking-widest border",
              mobileView === id
                ? "border-[#e5e5e7] bg-[#b8bfff] text-[#050505]"
                : "border-[var(--border)] bg-[var(--panel)] text-[var(--muted)]"
            )}
          >
            <Icon size={13} />
            {label}
          </button>
        ))}
      </div>

      <div className={cn("min-h-0 flex-1 overflow-hidden", mobileView === "panel" ? "hidden md:flex" : "flex")}>
        {/* Left Panel â€” Problem */}
        <section
          className={cn(
            "workspace-scroll w-full min-w-0 overflow-y-auto border-r border-[var(--border)] bg-[var(--bg)] md:w-[var(--split)]",
            mobileView !== "problem" && "hidden md:block"
          )}
        >
          <div className="p-4 sm:p-5">
            <div className="row-line flex-wrap mb-4 justify-between">
              {visualButton}
              <select className="text-sm px-2 py-2" aria-label="Practice status" value={mounted?getUserState(slug).status:"unseen"}
                onChange={e=>updateUserState(slug,{status:e.target.value as ProblemStatus})}>
                <option value="unseen">Not started</option><option value="attempted">In progress</option>
                <option value="solved">Solved</option><option value="reviewed">Reviewed</option><option value="mastered">Mastered</option>
              </select>
            </div>
            {/* DESCRIPTION */}
            <div className="mb-5">
              <div className="eyebrow mb-3">
                DESCRIPTION
              </div>
              <div className="text-[15px] text-[var(--text)] leading-[1.7] whitespace-pre-wrap">
                {detail.description || <a className="inline-link" target="_blank" rel="noreferrer" href={"https://leetcode.com/problems/"+slug+"/"}>Read the problem on LeetCode ↗</a>}
              </div>
            </div>

            {/* EXAMPLES */}
            {detail.examples && detail.examples.length > 0 && (
              <div className="mb-5">
                <div className="eyebrow mb-3">
                  EXAMPLES
                </div>
                {detail.examples.map((ex, i) => {
                  const call=sample===null && language==="python" ? sampleCall(currentCode,ex.input) : null;
                  return (
                  <div key={i} className="border border-[var(--border)] rounded-lg p-3.5 mb-2.5 bg-[var(--panel)]">
                    <div className="text-[12px] font-bold text-[var(--text)] mb-1.5">Example {i + 1} <button className="inline-link float-right" onClick={()=>{setExample(i);openPlayer("examples")}}>Visualize input</button></div>
                    <div className="text-[12px] font-mono">
                      <div className="text-[var(--text)]">Input: {ex.input}</div>
                      <div className="text-[var(--text)]">Output: {ex.output}</div>
                      {call && <button className="inline-link my-2" title={call} onClick={()=>editExample(currentCode.trimEnd()+"\n\n"+call+"\n",ex.output)}>Try with my code</button>}
                      {ex.explanation && (
                        <div className="text-[var(--muted)] mt-1">Explanation: {ex.explanation}</div>
                      )}
                    </div>
                  </div>
                )})}
              </div>
            )}

            {/* CONSTRAINTS */}
            {detail.constraints && detail.constraints.length > 0 && (
              <div className="mb-5">
                <div className="eyebrow mb-3">
                  CONSTRAINTS
                </div>
                <ul className="list-disc list-inside text-[13px] text-[var(--muted)] space-y-1">
                  {detail.constraints.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* HINTS */}
            {detail.hints && detail.hints.length > 0 && (
              <div className="mb-5">
                <div className="eyebrow mb-3">
                  HINTS
                </div>
                {detail.hints.map((h, i) => (
                  <div key={i} className="mb-2">
                    {showHINTS.includes(i) ? (
                      <div className="text-[13px] text-[var(--text)] p-3 bg-[var(--panel)] border border-[var(--border)] rounded-lg">
                        <Lightbulb size={14} className="text-[var(--amber)] inline mr-1.5" />
                        {h}
                      </div>
                    ) : (
                      <button
                        onClick={() => setShowHINTS([...showHINTS, i])}
                        className="text-[13px] text-[var(--text)] hover:text-[var(--text)] underline decoration-[rgba(255,255,255,0.24)]"
                      >
                        Show hint {i + 1}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* APPROACHES */}
            {detail.approaches && detail.approaches.length > 0 && (
              <div className="mb-5">
                <div className="eyebrow mb-3">
                  APPROACHES
                </div>
                <div className="flex gap-1.5 mb-3 flex-wrap">
                  {detail.approaches.map((a, i) => (
                    <button
                      key={i}
                      onClick={() => setActiveApproach(i)}
                      className={cn(
                        "px-3 py-1.5 text-[12px] font-semibold rounded-lg border transition-colors",
                        activeApproach === i
                          ? "bg-[rgba(255,255,255,0.07)] text-[var(--text)] border-[rgba(255,255,255,0.25)]"
                          : "bg-[var(--panel)] text-[var(--muted)] border-[var(--border)] hover:text-[#ffffff]"
                      )}
                    >
                      {a.name}
                    </button>
                  ))}
                </div>
                {detail.approaches[activeApproach] && (
                  <div className="border border-[var(--border)] rounded-lg p-4 bg-[var(--panel)]">
                    <div className="text-[14px] font-bold text-[var(--text)] mb-2">
                      {detail.approaches[activeApproach].name}
                    </div>
                    <div className="text-[13px] text-[var(--text)] leading-relaxed mb-3">
                      {detail.approaches[activeApproach].intuition}
                    </div>
                    <div className="flex gap-4 text-[12px] font-mono mb-3">
                      <span className="text-[var(--amber)]">
                        Time: {detail.approaches[activeApproach].timeComplexity}
                      </span>
                      <span className="text-[var(--text)]">
                        Space: {detail.approaches[activeApproach].spaceComplexity}
                      </span>
                    </div>
                    <button className="btn small mb-3" onClick={()=>openPlayer("solution")}><Play size={14}/>Step through this approach</button>
                    {detail.approaches[activeApproach].code[language] && (
                      <pre className="text-[12px] font-mono text-[var(--muted)] bg-[var(--bg)] p-3 rounded-lg overflow-x-auto">
                        {detail.approaches[activeApproach].code[language]}
                      </pre>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Solution Markdown */}
            {detail.solutionMarkdown && (
              <div className="mb-5">
                <div className="eyebrow mb-3">
                  Editorial
                </div>
                <div className="text-[13px] text-[var(--muted)] p-3 bg-[var(--panel)] border border-[var(--border)] rounded-lg whitespace-pre-wrap">
                  {detail.solutionMarkdown}
                </div>
              </div>
            )}
          </div>
        </section>

        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize problem panel"
          onPointerDown={startSplitDrag}
          data-active={dragging === "split"}
          className="workspace-drag hidden w-1 flex-none cursor-col-resize bg-[#151519] md:block"
        />

        {/* Right Panel â€” Editor */}
        <section
          className={cn(
            "flex min-w-0 flex-1 flex-col bg-[var(--bg)]",
            mobileView !== "editor" && "hidden md:flex"
          )}
        >
          <div className="row-line justify-between px-4 py-2 text-xs bg-[var(--panel)] border-b border-[var(--border)]">
            <span className="row-line"><Code2 size={15}/>{sample!==null?"Example · temporary copy":"My solution"}</span>
            {sample!==null?<button className="inline-link" onClick={()=>{setSample(null);setLanguage(savedLanguage.current)}}>Back to my solution</button>:
              hasGuide&&<button className="inline-link" onClick={()=>openPlayer("solution")}>Try a solution</button>}
          </div>
          <div className="min-h-0 flex-1">
          <Editor
            key={language+(sample===null?"-draft":"-example")}
            height="100%"
            language={language === "cpp" ? "cpp" : language}
            beforeMount={monaco=>monaco.editor.defineTheme("lab-night",{
              base:"vs-dark",inherit:true,rules:[],
              colors:{"editor.background":"#101623","editor.lineHighlightBackground":"#182138","editorLineNumber.foreground":"#8091b0"}
            })}
            theme="lab-night"
            value={currentCode}
            onChange={handleCodeChange}
            onMount={(editor, monaco) => {
              editorRef.current = editor;
              monacoRef.current = monaco;
            }}
            options={{
              fontSize: options.fontSize,
              minimap: { enabled: !isCompact && options.minimap },
              padding: { top: 12, bottom: 12 },
              scrollBeyondLastLine: false,
              automaticLayout: true,
              tabSize: options.tabSize,
              wordWrap: options.wordWrap?"on":"off",
              glyphMargin: !isCompact,
              smoothScrolling: true,
            }}
          />
          </div>
        </section>
      </div>

      <section
        className={cn(
          "flex flex-shrink-0 flex-col border-t border-[var(--border)] bg-[var(--bg)]",
          mobileView === "panel" ? "min-h-0 flex-1" : "hidden md:flex",
          bottomOpen ? "md:h-[var(--bottom-h)]" : "md:h-[38px]"
        )}
      >
        {bottomOpen && (
          <div
            role="separator"
            aria-orientation="horizontal"
            aria-label="Resize output panel"
            onPointerDown={startBottomDrag}
            data-active={dragging === "bottom"}
            className="workspace-drag hidden h-1 flex-none cursor-row-resize bg-[#151519] md:block"
          />
        )}
        <div className="flex h-[36px] flex-none items-center gap-1 border-b border-[var(--border)] bg-[var(--panel)] px-2">
          <div className="workspace-tabstrip flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
            {(["tests", "console", "debugger", "visualizer", "notes", "attempts"] as BottomTab[]).map(
              (tab) => (
                <button
                  key={tab}
                  onClick={() => { setBottomPanel(tab); setBottomOpen(true); if(tab==="visualizer")openPlayer(trace.length?"mine":visualView); }}
                  aria-pressed={bottomPanel===tab}
                  className={cn(
                    "flex-none rounded-lg px-2.5 py-1 text-[11px] font-semibold uppercase tracking-widest transition-colors",
                    bottomPanel === tab
                      ? "bg-[rgba(255,255,255,0.07)] text-[var(--text)]"
                      : "text-[var(--muted)] hover:text-[#ffffff]"
                  )}
                >
                  {tab}
                </button>
              )
            )}
          </div>
          {isDebugging && (
            <div className="ml-auto hidden flex-none items-center gap-2 text-[11px] text-[var(--muted)] sm:flex">
              <span className="font-mono">Step {currentStep + 1}/{trace.length}</span>
              <button onClick={stopDebugging} className="px-2 py-1 rounded text-[#a1a1aa] hover:bg-red-500/10" title="Stop debug">Stop</button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setBottomOpen((open) => !open)}
            aria-label={bottomOpen ? "Collapse output panel" : "Expand output panel"}
            className="hidden h-[26px] w-[26px] flex-none place-items-center border border-[var(--border)] text-[var(--muted)] hover:text-white md:grid"
          >
            {bottomOpen ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          </button>
        </div>

        {(bottomOpen || mobileView === "panel") && (
          <div key={bottomPanel} className="workspace-scroll min-h-0 flex-1 overflow-auto bg-[var(--bg)] p-2 sm:p-3">
          {bottomPanel === "tests" && (
            <div>
              <div className="flex gap-2 mb-2">
                <textarea rows={2} aria-label="Standard input" placeholder="Standard input, one value per line…"
                  value={testInput}
                  onChange={(e) => setTestInput(e.target.value)}
                  className="flex-1 px-3 py-2 text-[13px] font-mono bg-[var(--panel)] border border-[var(--border)] rounded-lg text-[var(--text)] outline-none focus:border-[var(--border-bright)]"
                />
                <button
                  onClick={handleRun}
                  disabled={isRunning||isDebugRun||!currentCode.trim()}
                  className="px-3 py-2 text-[12px] font-bold bg-[#b8bfff] text-[#050505] rounded-lg disabled:opacity-50"
                >
                  {isRunning ? "EXEC..." : "RUN"}
                </button>
              </div>
              <div className="text-[12px] text-[var(--muted)]">
                Run executes your full program. Include a function call and use print to see its result.
              </div>
            </div>
          )}

          {bottomPanel === "console" && (
            <div className="font-mono text-[12px]">
              {expected && sample!==null && <div className="mb-2 text-teal-300">Expected output · {expected}</div>}
              {consoleOutput && (
                <div className="text-[var(--text)] whitespace-pre-wrap">{consoleOutput}</div>
              )}
              {consoleError && (
                <div className="text-[#a1a1aa] whitespace-pre-wrap mt-1">{consoleError}</div>
              )}
              {!consoleOutput && !consoleError && (
                <div className="text-[var(--muted)]">Run your code to see output here.</div>
              )}
            </div>
          )}

          {bottomPanel === "debugger" && (
            <div className="text-[12px] h-full">
              {!isDebugging && !trace.length ? (
                <div className="space-y-3">
                  <div className="text-[13px] font-semibold text-[var(--text)]">Python debugger</div>
                  <div className="text-[var(--muted)] leading-relaxed">
                    Choose Python, write a function and call it with sample values. Press Debug to record the run.
                  </div>
                  <pre className="overflow-auto rounded-lg border border-slate-700 bg-slate-900 p-3 text-teal-200">{`nums = [4, 3, 2]
for i in range(len(nums)):
    nums[i] *= 2
print(nums)`}</pre>
                  <p>Open Visualizer to follow each write. Use the timeline to revisit any step. Snapshots show up to 20 items per collection and 600 steps.</p>
                  {debugNotice && (
                    <div className="p-3 rounded-lg border border-[var(--border-bright)] bg-[rgba(255,255,255,0.04)] text-[#d4d4d8] whitespace-pre-wrap">{debugNotice}</div>
                  )}
                </div>
              ) : (
                (() => {
                  const ev = trace[currentStep];
                  const codeLines = (currentCode || "").split("\n");
                  const lineNo = ev.line || 0;
                  const start = Math.max(1, lineNo - 2);
                  const end = Math.min(codeLines.length, lineNo + 2);
                  const prevEv = currentStep > 0 ? trace[currentStep - 1] : null;
                  const currVars = ev.vars || {};
                  const prevVars = prevEv?.depth === ev.depth && prevEv.fn === ev.fn ? prevEv.vars : {};
                  const changedKeys = Object.keys(currVars).filter((k) => JSON.stringify(currVars[k]) !== JSON.stringify(prevVars[k]));
                  const isErrorEvent = !!(ev && ((ev as any).error || ev.type === "exception"));
                  return (
                    <div className="space-y-3">
                      {visualButton}
                      <TracePlayer source={currentCode || ""} />
                      {debugNotice && !ev && (
                        <div className="p-3 rounded-lg border border-[var(--border-bright)] bg-[rgba(255,255,255,0.04)] text-[#d4d4d8] whitespace-pre-wrap">{debugNotice}</div>
                      )}

                      {ev && (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                          <div className="space-y-3">
                            <div className="p-3 rounded-lg border border-[var(--border)] bg-[var(--panel)]">
                              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text)] mb-1">Execution</div>
                              <div className="text-[var(--text)] text-[13px] font-semibold">
                                {isErrorEvent ? "[EXCEPTION] trace interrupted" : lineNo > 0 ? `Running line ${lineNo} in ${ev.fn || "<module>"}` : `Step ${currentStep + 1}`}
                              </div>
                              <div className="text-[var(--muted)] mt-1">
                                {isErrorEvent ? "Check the exception and source line, then try again."
                                  : ev.type === "return" ? "The function is returning to its caller."
                                  : ev.type === "call" ? "Entering a function."
                                  : "The highlighted statement runs next. Values reflect the previous statement."}
                              </div>
                              {changedKeys.length > 0 && (
                                <div className="mt-2 text-[11px] text-[var(--text)]">delta: {changedKeys.join(", ")}</div>
                              )}
                            </div>

                            <div className="p-3 rounded-lg border border-[var(--border)] bg-[var(--panel)]">
                              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text)] mb-2">Source</div>
                              {lineNo > 0 ? (
                                <div className="font-mono text-[12px] space-y-0.5">
                                  {Array.from({ length: end - start + 1 }, (_, i) => start + i).map((ln) => (
                                    <div key={ln} className={cn("px-2 py-0.5 rounded flex gap-2", ln === lineNo ? "bg-[rgba(255,255,255,0.11)] text-[var(--text)]" : "text-[var(--muted)]")}>
                                      <span className="w-8 text-right text-[var(--dim)] select-none">{ln}</span>
                                      <span className="whitespace-pre">{codeLines[ln - 1] ?? ""}</span>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <div className="text-[var(--muted)]">[no line metadata]</div>
                              )}
                            </div>
                          </div>

                          <div className="space-y-3">
                            <div className="p-3 rounded-lg border border-[var(--border)] bg-[var(--panel)]">
                              <div className="flex items-center justify-between mb-2">
                                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text)]">Local variables</div>
                                <div className="text-[11px] text-[var(--muted)]">Depth {ev.depth ?? 0}</div>
                              </div>
                              {isErrorEvent && (currVars as any).error ? (
                                <div className="text-[#d4d4d8] whitespace-pre-wrap font-mono">{String((currVars as any).error)}</div>
                              ) : Object.keys(currVars).length ? (
                                <div className="space-y-1.5 max-h-[220px] overflow-auto pr-1">
                                  {Object.entries(currVars).map(([k, v]) => (
                                    <div key={k} className={cn("rounded px-2 py-1.5 border", changedKeys.includes(k) ? "border-[rgba(255,255,255,0.2)] bg-[rgba(255,255,255,0.04)]" : "border-[var(--border)] bg-[var(--bg)]")}>
                                      <div className="flex items-start gap-2">
                                        <span className="text-[var(--text)] font-mono font-semibold">{k}</span>
                                        <span className="text-[#e2e8f0] font-mono break-all">{formatSlimValue(v)}</span>
                                      </div>
                                      {slimArrayItems(v) && (
                                        <div className="mt-1.5 flex flex-wrap gap-1">
                                          {(slimArrayItems(v) || []).slice(0, 24).map((item, i) => (
                                            <span key={i} className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-[var(--border)] bg-[var(--panel)] text-[10px] font-mono">
                                              <span className="text-[var(--dim)]">{i}:</span>
                                              <span className="text-[var(--text)]">{formatSlimValue(item)}</span>
                                            </span>
                                          ))}
                                          {(slimArrayItems(v) || []).length > 24 && <span className="text-[10px] text-[var(--muted)]"></span>}
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <div className="text-[var(--muted)]">No local values yet.</div>
                              )}
                            </div>

                            <div className="p-3 rounded-lg border border-[var(--border)] bg-[var(--panel)]">
                              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text)] mb-1">Reading this trace</div>
                              <div className="text-[var(--muted)] space-y-1">
                                <div>Python pauses before the highlighted statement.</div>
                                <div>Highlighted values changed since the previous step.</div>
                                <div>The numbers under each array show its indices.</div>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()
              )}
            </div>
          )}

          {bottomPanel === "visualizer" && (
            <div className="text-[13px] h-full">
              <div className="mb-2">{visualButton}</div>
              {isDebugging && trace[currentStep] ? (
                <div className="space-y-3">
                  <TracePlayer source={currentCode || ""} />
                  <VisualizerPanel
                    trace={trace}
                    currentStep={currentStep}
                    variables={trace[currentStep].vars || {}}
                  />
                  <div className="p-3 rounded-lg border border-[var(--border)] bg-[var(--panel)]">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text)] mb-2">Local variables</div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {Object.entries(trace[currentStep].vars || {}).map(([k, v]) => (
                        <div key={k} className="rounded border border-[var(--border)] bg-[var(--bg)] p-2">
                          <div className="text-[var(--text)] font-mono text-[12px] font-semibold mb-1">{k}</div>
                          <div className="text-[var(--text)] font-mono text-[12px] break-all">{formatSlimValue(v)}</div>
                        </div>
                      ))}
                      {Object.keys(trace[currentStep].vars || {}).length === 0 && (
                        <div className="text-[var(--muted)]">[empty]</div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2 text-[var(--muted)]">
                  <div className="text-[var(--text)] font-semibold">Algorithm visualizer</div>
                  <div>&gt; run <span className="text-[var(--text)]">DEBUG</span> (python) to stream trace into structure visualizers.</div>
                  {debugNotice && <div className="p-3 rounded-lg border border-[var(--border-bright)] bg-[rgba(255,255,255,0.04)] text-[#d4d4d8] whitespace-pre-wrap">{debugNotice}</div>}
                </div>
              )}
            </div>
          )}

          {bottomPanel === "notes" && (
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={handleSaveNotes}
              placeholder="# notes.md -- scratchpad / approach / pitfalls..."
              className="w-full h-full bg-transparent text-[13px] text-[var(--text)] outline-none resize-none placeholder:text-[var(--dim)]"
            />
          )}

          {bottomPanel === "attempts" && (
            <div className="text-[var(--muted)] text-[13px]">
              {mounted && getUserState(slug).attempts.length === 0 ? (
                <div>Run or debug your code to start a history.</div>
              ) : (
                mounted &&
                getUserState(slug).attempts.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center gap-3 py-1.5 border-b border-[var(--border)]"
                  >
                    <span
                      className={cn(
                        "text-[11px] font-bold",
                        a.result === "passed" ? "text-[var(--text)]" : "text-[#a1a1aa]"
                      )}
                    >
                      {a.result}
                    </span>
                    <span className="text-[11px] text-[var(--muted)]">{a.language}</span>
                    <span className="text-[11px] text-[var(--muted)] font-mono">
                      {new Date(a.timestamp).toLocaleDateString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
          </div>
        )}
      </section>
    </div>
  );
}
