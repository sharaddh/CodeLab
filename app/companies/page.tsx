"use client";
import Link from "next/link";
import { useState } from "react";
import { Search,ArrowUpRight } from "lucide-react";
import problems from "@/data/problems.json";
import companies from "@/data/companies.json";
const counts=new Map<string,number>();
for(const problem of problems) {
  const names=new Set<string>(problem.companies.map((c:{name:string})=>c.name.toLowerCase()));
  for(const name of names)counts.set(name,(counts.get(name)??0)+1);
}
export default function Companies(){
  const [q,setQ]=useState("");
  const matches=companies.filter(c=>c.name.toLowerCase().includes(q.trim().toLowerCase()));
  return <div className="wrap">
    <div className="row-line flex-wrap justify-between mb-6">
      <h1 className="text-[30px]">Companies</h1>
      <label className="relative"><Search size={16} className="absolute top-3 left-3 text-[var(--dim)]"/>
        <input type="text" value={q} onChange={e=>setQ(e.target.value)} aria-label="Company name" placeholder="Find a company" className="pl-9 py-2 pr-3 text-sm h-10"/>
      </label>
    </div>
    {!matches.length&&<p>No companies found.</p>}
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">{matches.map(c=>
      <Link prefetch={false} key={c.name} className="card p-4 hover:border-[var(--accent)]" href={"/problems?company="+encodeURIComponent(c.name)}>
        <ArrowUpRight size={17} className="float-right text-[var(--dim)]"/><strong className="capitalize break-words">{c.name}</strong>
        <div className="mt-2 text-sm text-[var(--muted)]">{counts.get(c.name.toLowerCase())||0} problems</div>
      </Link>)}
    </div>
  </div>
}
