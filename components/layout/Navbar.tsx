"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { CodeXml, Menu, X, Settings, Shuffle, Layers3, Star, Building2, ChartNoAxesColumn, House } from "lucide-react";

const pages = [
  { path: "/", label: "Overview", Icon: House },
  { path: "/problems", label: "Problems", Icon: Layers3 },
  { path: "/companies", label: "Companies", Icon: Building2 },
  { path: "/favorites", label: "Favorites", Icon: Star },
  { path: "/profile", label: "Progress", Icon: ChartNoAxesColumn },
];

export function Navbar() {
  const path = usePathname();
  const [open,setOpen] = useState(false);
  useEffect(()=>setOpen(false),[path]);
  return <nav className="lab-nav" aria-label="Main">
    <div className="nav-inner">
      <Link href="/" className="brand"><span><CodeXml size={22}/></span>Revision Lab</Link>
      <div className={"nav-links"+(open?" open":"")}>
        {pages.map(({path:href,label,Icon})=><Link key={href} href={href} onClick={()=>setOpen(false)}
          aria-current={path === href || path.startsWith(href+"/") ? "page" : undefined}><Icon size={16}/>{label}</Link>)}
      </div>
      <Link className="random-link" href="/problems?random=1" aria-label="Random problem"><Shuffle size={16}/><span>Random</span></Link>
      <Link href="/settings" className="icon-btn" aria-label="Settings"><Settings size={18}/></Link>
      <button className="menu-toggle icon-btn" aria-expanded={open} aria-label="Navigation menu" onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button>
    </div>
  </nav>
}
