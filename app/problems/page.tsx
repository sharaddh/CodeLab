"use client";
import { Suspense, useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useRouter,useSearchParams } from "next/navigation";
import { Search, BookOpen, Check, Circle, Lock, Play, RotateCcw } from "lucide-react";
import { useFilteredProblems, useTopics, useProblems, isCurated } from "@/lib/hooks/use-problems";
import { useProblemStore } from "@/lib/stores/problem-store";

export default function ProblemsPage(){
  return <Suspense fallback={<div className="wrap">Loading problems…</div>}><Library/></Suspense>
}

function Library(){
  const params=useSearchParams();
  const router=useRouter();
  const {problems,companies,solutionSlugs}=useProblems();
  const topics=useTopics();
  const {userStates,loadFromStorage,setStatus}=useProblemStore();
  const priorStatus=useRef(new Map<string,"solved"|"attempted"|"unseen">());
  const [limit,setLimit]=useState(60);
  const read=(name:string,fallback="all")=>params.get(name)||fallback;
  const guided=read("guided")==="1", premium=read("premium")==="1";
  const q=read("q",""), difficulty=read("difficulty"),topic=read("topic"),company=read("company"),status=read("status"),sort=read("sort","id");
  useEffect(()=>loadFromStorage(),[loadFromStorage]);
  useEffect(()=>{
    if(params.get("random")==="1"){
      const candidates=problems.filter(p=>!p.paidOnly);
      router.replace("/problems/"+candidates[Math.floor(Math.random()*candidates.length)].slug);
    }
  },[params,problems,router]);
  const filtered=useFilteredProblems({q:q.trim(),difficulty,topic,company,status,sort,premium,userStates});
  const results=guided?filtered.filter(p=>isCurated(p.slug)):filtered;
  function change(key:string,value:string){
    const next=new URLSearchParams(location.search);
    if(value&&value!=="all")next.set(key,value);else next.delete(key);
    window.history.replaceState(null,"","/problems"+(next.size?"?"+next:""));
    setLimit(60);
  }
  return <div className="wrap library">
    <div className="row-line flex-wrap justify-between mb-5">
      <h1 className="text-[30px]">Problem library</h1>
      <button className="btn" aria-pressed={guided} onClick={()=>change("guided",guided?"":"1")}>
        <BookOpen size={16}/>Walkthroughs · {solutionSlugs.size} {guided&&<Check size={14}/>}
      </button>
    </div>
    <div className="card filters">
      <label className="relative"><Search size={17} className="absolute left-3 top-3 text-[var(--dim)]"/>
        <input aria-label="Search problems" type="text" value={q} onChange={e=>change("q",e.target.value)} placeholder="Search by title, number or topic"/>
      </label>
      <select aria-label="Difficulty" value={difficulty} onChange={e=>change("difficulty",e.target.value)}>
        <option value="all">All difficulties</option>
        {["Easy","Medium","Hard"].map(d=><option key={d}>{d}</option>)}
      </select>
      <select aria-label="Topic" value={topic} onChange={e=>change("topic",e.target.value)}><option value="all">All topics</option>{topics.map(t=><option key={t}>{t}</option>)}</select>
      <select aria-label="Company" value={company} onChange={e=>change("company",e.target.value)}><option value="all">All companies</option>{companies.map(c=><option key={c.name}>{c.name}</option>)}</select>
      <select aria-label="Review status" value={status} onChange={e=>change("status",e.target.value)}><option value="all">All statuses</option><option value="reviewed">Reviewed</option><option value="not">To review</option></select>
      <button className="btn small" aria-pressed={premium} onClick={()=>change("premium",premium?"":"1")}><Lock size={14}/>Premium</button>
    </div>
    <div className="row-line text-sm my-4 flex-wrap text-[var(--muted)]">
      <strong>{results.length.toLocaleString("en-US")} problems</strong>
      {params.size>0&&<button className="inline-link" onClick={()=>window.history.replaceState(null,"","/problems")}><RotateCcw size={13}/>Clear filters</button>}
      <select className="ml-auto px-2 py-1.5" aria-label="Sort" value={sort} onChange={e=>change("sort",e.target.value)}><option value="id">Problem number</option><option value="freq">Most asked</option></select>
    </div>
    <div className="card overflow-hidden">
      {!results.length&&<p className="p-9 text-center">No matches. Try clearing a filter.</p>}
      {results.slice(0,limit).map(p=>{
        const done=["reviewed","mastered"].includes(userStates[p.slug]?.status);
        return <div className="library-item" key={p.slug}>
          <button className="icon-btn" title={done?"Mark for review":"Mark reviewed"} aria-pressed={done} aria-label={"Reviewed "+p.title} onClick={()=>{
              const old=userStates[p.slug]?.status;
              if(!done) priorStatus.current.set(p.slug,old==="solved"||old==="attempted"?old:"unseen");
              setStatus(p.slug,done?(priorStatus.current.get(p.slug)??"solved"):"reviewed");
            }}>
            {done?<Check size={17}/>:<Circle size={16}/>}
          </button>
          <Link prefetch={false} href={"/problems/"+p.slug} className="problem-name">
            <div>{p.paidOnly&&<Lock size={13}/>}<span>{p.id}.</span> {p.title}</div>
            <small>{p.topics?.slice(0,3).map(t=>t.name||String(t)).join(" · ")}{p.askedBy>0&&"  ·  "+p.askedBy+" companies"}</small>
          </Link>
          <span className={"level "+p.difficulty}>{p.difficulty}</span>
          {isCurated(p.slug)&&<Link prefetch={false} href={"/problems/"+p.slug+"?view=visual"} className="inline-link" aria-label={"Watch "+p.title}><Play size={14}/>Walkthrough</Link>}
        </div>
      })}
    </div>
    {results.length>limit&&<button className="btn mx-auto my-5" onClick={()=>setLimit(n=>n+60)}>Show more · {limit} of {results.length}</button>}
  </div>;
}
