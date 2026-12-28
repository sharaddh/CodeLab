"use client";
import { useState,useEffect } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, ChevronRight, Play, BookOpen, Brackets, Layers, GitBranch, Grid2X2, ChevronsLeftRight, CircleCheck, Star, ListFilter } from "lucide-react";
import problems from "@/data/problems.json";
import { useProblemStore } from "@/lib/stores/problem-store";

const path = [
  ["two-sum","Hash map",Brackets],["valid-parentheses","Stack",Layers],
  ["container-with-most-water","Two pointers",ChevronsLeftRight],
  ["number-of-islands","Grid traversal",Grid2X2],["maximum-depth-of-binary-tree","Recursion",GitBranch]
] as const;
const levels = ["Easy","Medium","Hard"];

function Preview(){
  return <div className="preview" aria-label="At indices zero and one, two plus seven equals nine">
    <svg viewBox="0 0 420 224" role="img" aria-label="Two Sum solution diagram">
      <defs><pattern id="dots" width="17" height="17" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" fill="#94a8ed" fillOpacity=".25" r=".9"/></pattern></defs>
      <rect width="420" height="224" fill="url(#dots)"/>
      <path d="M84 87V62Q84 49 97 49H155Q168 49 168 62V87" fill="none" stroke="#69e8c4" strokeWidth="2" />
      <rect x="77" y="33" width="98" height="32" fill="#15383c" stroke="#34786f" rx="9"/>
      <text x="126" y="54" fontSize="15" fill="#86f4d2">2 + 7 = 9</text>
      {[2,7,11,15].map((n,i)=><g key={n} transform={"translate("+(84+i*84)+" 118)"}>
        <rect x="-34" y="-34" width="68" height="68" rx="12" fill={i<2?"#173939":"#242d49"} stroke={i<2?"#5ed9bb":"#465273"} strokeWidth="1.6"/>
        <text fill={i<2?"#86f4d2":"#c6cdef"} y="9" fontWeight="600" fontSize="25">{n}</text>
        <text fill="#a5b4d3" fontSize="14" y="59">{i}</text>
      </g>)}
      <path d="M84 186v5h84v-5" stroke="#afb8ff" strokeWidth="1.5" fill="none"/>
      <text x="126" y="212" fontSize="13" fill="#bdc4ff">return [0, 1]</text>
    </svg>
  </div>
}
export default function Dashboard() {
  const {userStates,loadFromStorage}=useProblemStore();
  const [recent,setRecent]=useState("");
  useEffect(()=>{loadFromStorage(); setRecent(localStorage.getItem("lab-recent")||"")},[loadFromStorage]);
  const last=problems.find(p=>p.slug===recent);
  const done=(slug:string)=>["reviewed","solved","mastered"].includes(userStates[slug]?.status);
  const count=problems.filter(p=>done(p.slug)).length;
  return <div className="wrap overview">
    <div className="row-line justify-between mb-6 flex-wrap">
      <h1 className="text-[30px]">Practice overview</h1>
      <Link className="btn small" href="/problems"><ListFilter size={16}/>Browse {problems.length.toLocaleString("en-US")} problems</Link>
    </div>
    <section className="card highlight">
      <div>
        <span className="eyebrow row-line text-[#bbbfff]"><BookOpen size={16}/> Featured walkthrough</span>
        <div className="row-line mt-4"><h2>Two Sum</h2><span className="level">Easy</span></div>
        <p>Find two numbers that add up to 9. Watch a hash map remember each value so you can find its partner in one pass.</p>
        <div className="row-line flex-wrap">
          <Link className="btn primary" href="/problems/two-sum?view=visual"><Play size={16} fill="currentColor"/>Watch walkthrough</Link>
          <Link className="btn" href="/problems/two-sum">Solve it <ArrowRight size={16}/></Link>
        </div>
      </div>
      <Preview/>
    </section>
    {last && <Link href={"/problems/"+last.slug} className="recent card row-line"><span>Continue practicing</span><strong>{last.title}</strong><ArrowRight className="ml-auto" size={16}/></Link>}
    <div className="overview-grid">
      <section>
        <div className="section-title"><h2>Learn by pattern</h2><Link className="inline-link" href="/problems?guided=1">All walkthroughs <ArrowRight size={15}/></Link></div>
        <div className="card">
        {path.map(([slug,tag,Icon])=>{
          const p=problems.find(x=>x.slug===slug)!;
          return <Link key={slug} className="pattern" href={"/problems/"+slug+"?view=visual"}>
            <div className="pattern-icon">{done(slug)?<CircleCheck size={20}/>:<Icon size={20}/>}</div>
            <div className="min-w-0"><strong>{p.title}</strong><small>{tag}</small></div>
            <span className={"level ml-auto "+p.difficulty}>{p.difficulty}</span>
            <ChevronRight color="#8a9bb9" size={17}/>
          </Link>
        })}
        </div>
      </section>
      <section>
        <div className="section-title"><h2>Your progress</h2><Link className="inline-link" href="/profile">Details <ArrowUpRight size={15}/></Link></div>
        <div className="card progress-box">
          <div className="row-line gap-5">
            <div className="progress-ring" style={{background:"conic-gradient(var(--green) "+(count/problems.length*360)+"deg, var(--border) 0deg)"}}><CircleCheck size={32}/></div>
            <div><b>{count}</b><span> / {problems.length.toLocaleString("en-US")}</span><p>Problems solved</p></div>
          </div>
          {levels.map(d=>{
            const all=problems.filter(p=>p.difficulty===d);
            const complete=all.filter(p=>done(p.slug)).length;
            return <Link key={d} href={"/problems?difficulty="+d} className={"progress-level "+d}>
              <div className="row-line justify-between"><strong>{d}</strong><span>{complete} / {all.length}</span></div>
              <div><div style={{width:(100*complete/all.length)+"%"}}/></div>
            </Link>
          })}
          <Link className="row-line mt-6 pt-4 border-t border-[var(--border)]" href="/favorites"><Star size={16} color="var(--amber)"/>Favorites <strong className="ml-auto">{Object.values(userStates).filter(s=>s.favorite).length}</strong><ChevronRight size={15}/></Link>
        </div>
      </section>
    </div>
  </div>
}
