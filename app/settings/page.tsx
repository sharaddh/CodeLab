"use client";
import { useState,useEffect } from "react";
import { CodeXml, Cpu } from "lucide-react";
import { useEditorOptions } from "@/lib/hooks/use-editor-options";

const url=process.env.NEXT_PUBLIC_COMPANION_URL||"http://localhost:3001";
export default function SettingsPage(){
  const {options,update}=useEditorOptions();
  const [status,setStatus]=useState<Record<string,boolean>|null>();
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    fetch(url+"/api/system/status",{signal:controller.signal}).then(r=>{
      if(!r.ok)throw Error();
      return r.json();
    }).then(setStatus).catch(()=>{if(!controller.signal.aborted)setStatus(null)});
    return ()=>controller.abort();
  },[retry]);
  return <div className="wrap settings-page">
    <h1 className="text-[30px]">Settings</h1>
    <h2 className="section-title"><span className="row-line"><CodeXml size={20}/>Code editor</span></h2>
    <div className="card">
      <label>Font size <input type="range" min={11} max={24} value={options.fontSize} onChange={e=>update({fontSize:+e.target.value})}/>{options.fontSize}px</label>
      <label>Tab width<select value={options.tabSize} onChange={e=>update({tabSize:+e.target.value})}><option value={2}>2 spaces</option><option value={4}>4 spaces</option></select></label>
      <label>Show minimap on desktop<input type="checkbox" checked={options.minimap} onChange={e=>update({minimap:e.target.checked})}/></label>
      <label>Wrap long lines<input type="checkbox" checked={options.wordWrap} onChange={e=>update({wordWrap:e.target.checked})}/></label>
    </div>
    <p>Changes apply to the editor and are saved in this browser.</p>
    <div className="section-title"><h2 className="row-line"><Cpu size={20}/>Local runner</h2><button className="btn small" onClick={()=>{setStatus(undefined);setRetry(retry+1)}}>Check again</button></div>
    <div className="card">
      {status ? Object.entries({python:"Python",java:"Java runtime",javac:"Java compiler",gpp:"C++ compiler",node:"Node.js"}).map(([key,name])=>
        <div key={key}>{name}<span style={{color:status[key]?"var(--green)":"var(--amber)"}}>{status[key]?"Available":"Missing"}</span></div>)
        :<div>{status===null?"Runner offline":"Checking…"}</div>}
    </div>
    <p>The built-in walkthroughs run in your browser. For Run and Debug, start <code>npm run companion</code> from the project folder. Only execute trusted code. The runner uses your computer at {url}.</p>
  </div>
}
