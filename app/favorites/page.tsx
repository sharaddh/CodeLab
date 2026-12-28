"use client";
import Link from "next/link";
import { useEffect } from "react";
import { Star,Play,ArrowRight } from "lucide-react";
import problems from "@/data/problems.json";
import { useProblemStore } from "@/lib/stores/problem-store";
import { isCurated } from "@/lib/hooks/use-problems";
export default function Favorites(){
  const {loadFromStorage,userStates,toggleFavorite}=useProblemStore();
  useEffect(()=>loadFromStorage(),[loadFromStorage]);
  const saved=problems.filter(p=>userStates[p.slug]?.favorite);
  return <div className="wrap">
    <div className="row-line flex-wrap justify-between mb-6">
      <h1 className="text-[30px]">Favorites</h1><Link className="btn" href="/problems">Browse problems <ArrowRight size={16}/></Link>
    </div>
    <section className="card">
      {!saved.length&&<div className="p-10 text-center"><Star size={32} className="text-amber-300 mx-auto mb-3"/><h2 className="text-lg">Save problems for later</h2><p className="text-[var(--muted)] mt-2">Use the star in any problem workspace to add it here.</p></div>}
      {saved.map(p=><div key={p.slug} className="library-item">
        <button className="icon-btn" aria-label={"Remove "+p.title+" from favorites"} onClick={()=>toggleFavorite(p.slug)}><Star size={17} className="text-amber-300 fill-amber-300"/></button>
        <Link className="problem-name" href={"/problems/"+p.slug}><div>{p.id}. {p.title}</div></Link>
        <span className={"level "+p.difficulty}>{p.difficulty}</span>
        {isCurated(p.slug)&&<Link href={"/problems/"+p.slug+"?view=visual"} className="inline-link"><Play size={14}/>Walkthrough</Link>}
      </div>)}
    </section>
  </div>
}
