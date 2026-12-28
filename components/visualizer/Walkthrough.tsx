"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Braces, Check, ChevronLeft, ChevronRight, CodeXml, Copy, Pause, Play, RotateCcw, StepForward } from "lucide-react";
import type { Problem, ProblemDetail, TraceEvent } from "@/lib/types";
import { MemoryView } from "./MemoryView";
import { framesFor,parseExample,unpackTrace,type Recording } from "./lesson";
import "./walkthrough.css";

export type View = "examples"|"solution"|"mine";
type Props={
  problem:Problem; detail:ProblemDetail; trace:TraceEvent[]; source:string; stdout:string;
  edit:(source:string)=>void; initial:View; approach:number; example:number; close:()=>void; startStep:number;
};

function ExampleViewer({detail,initial}:{detail:ProblemDetail;initial:number}){
  const [selected,setSelected]=useState(initial);
  const ex=detail.examples[selected];
  const [show,setShow]=useState(false);
  return <div className="example-view">
    <div className="card">
      <h2>What are we looking for?</h2>
      <p>{detail.description||"The statement is unavailable locally. Open the original problem for the full instructions."}</p>
      {!detail.description&&<a className="inline-link" href={"https://leetcode.com/problems/"+detail.slug+"/"} target="_blank" rel="noreferrer">Open on LeetCode ↗</a>}
      {detail.hints.map((h,i)=><details key={i}><summary>Hint {i+1}</summary>{h}</details>)}
    </div>
    <div className="card">
      {ex?<><div className="row-line flex-wrap mb-4">
        {detail.examples.map((_,i)=><button className="btn small" aria-pressed={i===selected} onClick={()=>{setSelected(i);setShow(false)}} key={i}>Example {i+1}</button>)}
      </div>
      <div className="eyebrow mb-3">Input</div>
      <MemoryView vars={parseExample(ex.input)}/>
      <code className="raw-value">{ex.input}</code>
      {ex.output && <button className="btn small" onClick={()=>setShow(!show)}>{show?"Hide":"Reveal"} expected output</button>}
      {show&&<><code className="raw-value result">{ex.output}</code><p>{ex.explanation}</p></>}
      </>:<p>No example is bundled with this problem. Run a Python program with Debug to explore its values here.</p>}
    </div>
  </div>;
}

function PythonLine({text}:{text:string}){
  return <>{text.split(/(#.*$|"[^"]*"|'[^']*'|\b(?:if|elif|else|in|for|while|return|break|continue|from|import|def|class|not|and|or|is|None|True|False|range|len|print|enumerate|\d+)\b)/g).map((part,i)=>i%2===0?part:<span key={i} className={part.startsWith("#")?"comment":/^['"0-9]/.test(part)?"literal":"keyword"}>{part}</span>)}</>
}
function Player({events,source,stdout,guided,startStep}:{events:TraceEvent[];source:string;stdout:string;guided:boolean;startStep:number}){
  const frames=useMemo(()=>framesFor(events,source,guided),[events,source,guided]);
  const lines=useMemo(()=>source.split("\n"),[source]);
  const last=frames.length-1;
  const [index,setIndex]=useState(()=>guided?0:Math.max(0,frames.findIndex(f=>f.event.step>=startStep)));
  const [playing,setPlaying]=useState(false);
  const [speed,setSpeed]=useState(1);
  const [copy,setCopy]=useState("");
  const code=useRef<HTMLDivElement>(null);

  const atEnd=index===last;
  const frame=frames[index];
  const nextChange=frames.findIndex((f,i)=>i>index && (f.changes.length||f.event.type!=="line"||f.event.depth!==frame.event.depth));
  function go(step:number){
    setPlaying(false);
    setIndex(Math.min(last,Math.max(0,step)));
  }
  function toggle(){
    if(atEnd)setIndex(0);
    setPlaying(!playing);
  }
  useEffect(()=>{
    if(!playing)return;
    if(index>=last){setPlaying(false);return}
    const timer=setTimeout(()=>setIndex(index+1),1500/speed);
    return ()=>clearTimeout(timer);
  },[index,playing,last,speed]);
  useEffect(()=>{
    const panel=code.current;
    const row=panel?.children[frame.line-1] as HTMLElement|undefined;
    if(panel&&row)panel.scrollTop=row.offsetTop-panel.clientHeight*.38;
  },[frame.line]);
  useEffect(()=>{
    const handler=(event:KeyboardEvent)=>{
      if(event.altKey||event.ctrlKey||event.metaKey||(event.target as Element)?.matches("select,input,textarea"))return;
      if(event.key==="ArrowRight")go(index+1);
      else if(event.key==="ArrowLeft")go(index-1);
      else if(event.key===" " && !(event.target as Element)?.closest("button"))toggle();
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown",handler);
    return ()=>window.removeEventListener("keydown",handler);
  });
  const jump=(line:number)=>{
    const found=frames.findIndex((f,i)=>f.line===line&&i>index);
    go(found<0?frames.findIndex(f=>f.line===line):found);
  };
  const visited=useMemo(()=>new Set(frames.map(f=>f.line)),[frames]);
  const active=lines[frame.line-1]?.trim();
  const error=frame.event.type==="exception";
  return <>
    <div className="lesson-body">
      <div className="scene">
        <article className={"caption"+(error?" error":"")}>
          <div className="row-line"><b>Line {frame.line}</b><code>{active}</code></div>
          <h2>{frame.title}</h2>
          <p>{frame.note}</p>
        </article>
        {atEnd && stdout && <div className="answer"><Check size={18}/><strong>Output</strong><pre>{stdout}</pre></div>}
        <div className="canvas">
          <div className="canvas-head"><span className="eyebrow">Variables</span>
            <span><i/>Index</span><span><i/>Changed</span>
          </div>
          <MemoryView vars={frame.vars} before={frame.before}/>
        </div>
        {frame.event.depth>1&&<div className="scope"><Braces size={15}/> {frame.event.fn} · Call depth {frame.event.depth-1}</div>}
      </div>
      <aside className="program">
        <div className="row-line"><CodeXml size={17}/>Python <span className="ml-auto"/>
          <button className="row-line" onClick={async()=>{
            try{await navigator.clipboard.writeText(source);setCopy("Copied")}catch{setCopy("Select code to copy")}
            setTimeout(()=>setCopy(""),2000);
          }}><Copy size={14}/>{copy||"Copy"}</button>
        </div>
        <div ref={code} className="listing">
          {lines.map((text,i)=><div key={i} className={frame.line===i+1?"active-line":""}>
            <button disabled={!visited.has(i+1)} aria-label={"Jump to line "+(i+1)} title="Jump to the next visit" onClick={()=>jump(i+1)}>{i+1}</button>
            <code><PythonLine text={text}/></code>
          </div>)}
        </div>
        <small>Click a line number to jump to its next visit.</small>
      </aside>
    </div>
    <footer className="transport">
      <div className="track">
        <span>Step <b>{index+1}</b> / {frames.length}</span>
        <input type="range" min={1} max={frames.length} value={index+1} aria-label="Walkthrough step" onChange={e=>go(Number(e.target.value)-1)}/>
      </div>
      <div className="controls">
        <button className="icon-btn" aria-label="Restart walkthrough" title="Restart" onClick={()=>go(0)}><RotateCcw size={17}/></button>
        <button className="btn" aria-label="Previous step" onClick={()=>go(index-1)} disabled={!index}><ChevronLeft size={17}/><span>Back</span></button>
        <button className="btn primary" disabled={!last} onClick={toggle}>{playing?<Pause size={16}/>:<Play size={16} fill="currentColor"/>}{playing?"Pause":atEnd?"Replay":"Play"}</button>
        <button className="btn" aria-label="Next step" onClick={()=>go(index+1)} disabled={atEnd}><span>Next</span><ChevronRight size={17}/></button>
        <button className="btn" title="Skip to the next variable change or function boundary" aria-label="Next change" onClick={()=>go(nextChange===-1?last:nextChange)} disabled={atEnd}><StepForward size={16}/><span>Next change</span></button>
        <select aria-label="Animation speed" value={speed} onChange={e=>setSpeed(+e.target.value)}>
          {[.5,1,1.5,2,4,8].map(n=><option key={n} value={n}>{n}×</option>)}
        </select>
        <small>← → to step</small>
      </div>
    </footer>
  </>;
}

export function Walkthrough({edit,problem,detail,trace,source,stdout,initial,close,approach,example,startStep}:Props){
  const [mode,setMode]=useState(initial);
  const [choice,setChoice]=useState(approach);
  const [recordings,setRecordings]=useState<Recording[]>();
  const [failed,setFailed]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  const solution=detail.approaches[choice];
  const recording=recordings?.[choice];
  const mine=mode==="mine";
  const events=useMemo(()=>mine?trace:recording?unpackTrace(recording):[],[mine,trace,recording]);
  useEffect(()=>{
    const node=dialog.current!;
    node.showModal();
    return ()=>node.close();
  },[]);
  useEffect(()=>{
    if(!solution || recordings || mode!=="solution")return;
    const controller=new AbortController();
    fetch("/lessons/"+problem.slug+".json",{signal:controller.signal})
      .then(r=>{if(!r.ok)throw Error();return r.json()})
      .then(data=>{if(!data[choice]?.steps?.length)throw Error();setRecordings(data)})
      .catch(()=>{if(!controller.signal.aborted)setFailed(true)});
    return ()=>controller.abort();
  },[problem.slug,solution,recordings,mode,choice]);
  return <dialog ref={dialog} className="lesson" aria-label="Problem visualizer" onCancel={close}>
    <header>
      <button className="icon-btn" aria-label="Back to workspace" onClick={close}><ArrowLeft size={20}/></button>
      <h1>{problem.title}</h1>
      <span className={"level "+problem.difficulty}>{problem.difficulty}</span>
      <div className="modes">
        <button aria-pressed={mode==="examples"} onClick={()=>setMode("examples")}>Problem & examples</button>
        {solution&&<button aria-pressed={mode==="solution"} onClick={()=>setMode("solution")}>Walkthrough</button>}
        {!!trace.length&&<button aria-pressed={mine} onClick={()=>setMode("mine")}>My trace</button>}
      </div>
    </header>
    {mode==="examples"?<ExampleViewer detail={detail} initial={example}/>:<>
      {!mine && solution && <section className="approach">
        <div className="row-line flex-wrap">
          <BookOpen size={18}/>
          <select aria-label="Solution approach" value={choice} onChange={e=>setChoice(+e.target.value)}>
            {detail.approaches.map((a,i)=><option value={i} key={i}>{a.name}</option>)}
          </select>
          <span>Time <b>{solution.timeComplexity}</b></span><span>Space <b>{solution.spaceComplexity}</b></span>
          <button className="btn small ml-auto" disabled={!recording} onClick={()=>edit(recording?.source||solution.code.python||"")}>Try this code <ArrowRight size={15}/></button>
        </div>
        <p>{solution.intuition} {recording?.source&&"This demo uses a smaller example."}</p>
      </section>}
      {events.length>0?<Player key={mode+choice} guided={!mine} startStep={startStep} events={events}
        source={mine?source:recording?.source||solution.code.python||""}
        stdout={mine?stdout:recording?.stdout||""}/>:<p className="p-8">{failed?"This recording couldn’t load. Return to the workspace and try again.":"Loading the walkthrough…"}</p>}
    </>}
  </dialog>
}
