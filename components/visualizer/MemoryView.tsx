"use client";
import { LayoutGroup, motion, MotionConfig } from "framer-motion";
import { useId } from "react";
import { ArrowRight } from "lucide-react";
import { items, object, differs, display, brief, type Values } from "./lesson";

function Tree({nodes}:{nodes:unknown[]}) {
  const width=Math.max(280,42*2**Math.floor(Math.log2(nodes.length||1)));
  const pos=(i:number)=>{
    const level=Math.floor(Math.log2(i+1));
    return {x:(i+1-2**level+.5)*width/2**level,y:22+level*55};
  };
  const visible=nodes.slice(0,31);
  return <svg width={width} height={pos(visible.length-1).y+24} className="mx-auto">
    {visible.map((n,i)=>{if(n==null||!i)return null;
      const parent=pos(Math.floor((i-1)/2));
      return <line key={i} x1={parent.x} y1={parent.y} x2={pos(i).x} y2={pos(i).y} stroke="#6e82a5" strokeWidth={2}/>})}
    {visible.map((n,i)=>n==null?null:<g key={i} transform={"translate("+pos(i).x+","+pos(i).y+")"}>
      <circle r="17" fill={i?"#223251":"#22453f"} stroke={i?"#8596f2":"#64deb0"}/>
      <text fill="white" textAnchor="middle" y={5} fontSize="13">{brief(n,4)}</text>
    </g>)}
  </svg>
}
function Network({links,focus}:{links:Values;focus:unknown}) {
  const marker=useId();
  const names=Object.keys(links).slice(0,16);
  const points=names.map((name,i)=>{
    const angle=2*Math.PI*i/names.length-Math.PI/2;
    const radius=names.length===1?0:100;
    return {name,x:135+radius*Math.cos(angle),y:135+radius*Math.sin(angle)};
  });
  return <svg viewBox="0 0 270 270" width="260" className="mx-auto" aria-label="Graph">
    <defs><marker id={marker} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="#8d9ccc"/></marker></defs>
    {points.flatMap(a=>(items(links[a.name])||[]).map((neighbor,i)=>{
      const b=points.find(p=>p.name===String(neighbor));
      if(!b)return null;
      const angle=Math.atan2(b.y-a.y,b.x-a.x);
      const edge={stroke:"#8d9ccc",strokeWidth:1.7,markerEnd:"url(#"+marker+")"};
      if(a===b)return <path key={a.name+i} d={"M"+(a.x-10)+" "+(a.y-14)+"c-25 -27 45 -27 20 0"} fill="none" {...edge}/>;
      return <line key={a.name+"-"+i} x1={a.x} y1={a.y} x2={b.x-19*Math.cos(angle)} y2={b.y-19*Math.sin(angle)} {...edge}/>;
    }))}
    {points.map(p=><g key={p.name}>
      <circle cx={p.x} cy={p.y} r={17} fill={p.name===String(focus)?"#15564a":"#293859"} stroke={p.name===String(focus)?"#57e1b4":"#879bfd"}/>
      <text x={p.x} y={p.y+4} fontSize={12} textAnchor="middle" fill="white">{brief(p.name,4)}</text>
    </g>)}
  </svg>;
}
const pointerName=/^(i|j|k|l|r|p|q|lo|hi|low|high|left|right|mid|start|end|slow|fast|idx|index|pos|top|bottom|front|back)$/i;
function Structure({name,value,old,vars}:{name:string;value:unknown;old:unknown;vars:Values}) {
  const meta=object(value),kind=meta._type;
  const seq=typeof value==="string"?Array.from(value):items(value);
  const prior=typeof old==="string"?Array.from(old):items(old);
  const pointers=Object.entries(vars).filter(([k,v])=>pointerName.test(k)&&Number.isInteger(v));
  if(kind==="graph")return <Network links={object(meta._map)} focus={meta.focus}/>;
  if (!seq){
    const map=object(meta._map??meta._obj??value);
    const previous=object(object(old)._map??object(old)._obj??old);
    return <div className="map-pairs">
      {!Object.keys(map).length&&<span>Empty</span>}
      {Object.entries(map).slice(0,30).map(([k,v])=><div key={k} className={old!==undefined&&differs(previous[k],v)?"written":""}>
        <b>{k}</b><ArrowRight size={15}/><code title={display(v)}>{brief(v,60)}</code>
      </div>)}
    </div>
  }
  if(!seq.length)return <span className="text-[var(--muted)] text-sm">Empty</span>;
  if(kind==="tree")return <Tree nodes={seq}/>;
  if(seq.every(x=>items(x))){
    return <table className="matrix"><tbody>
      <tr><th/>{Array.from({length:Math.min(30,Math.max(...seq.slice(0,30).map(x=>items(x)!.length)))},(_,j)=><th key={j}>{j}</th>)}</tr>
      {seq.slice(0,30).map((row,i)=><tr key={i}><th>{i}</th>{items(row)!.slice(0,30).map((x,j)=>{
        const changed=prior&&differs(items(prior[i])?.[j],x);
        const active=(vars.row??vars.r??vars.i)===i && (vars.col??vars.c??vars.j)===j;
        return <td className={changed?"written":active?"pointed":""} key={j} title={name+"["+i+"]["+j+"] = "+display(x)}>{brief(x,10)}</td>
      })}</tr>)}
    </tbody></table>
  }
  const linked=kind==="chain"||/^(head|listnode)$/i.test(name);
  const stack=/stack/i.test(name),queue=kind==="deque"||/queue/i.test(name);
  const range=[[vars.left,vars.right],[vars.low,vars.high],[vars.lo,vars.hi],[vars.l,vars.r],[vars.start,vars.end]].find(([a,b])=>typeof a==="number"&&typeof b==="number");
  return <div className={"sequence"+(stack?" stack":"")}>
    {seq.slice(0,60).map((x,i)=>{
      const marks=pointers.filter(([,v])=>v===i).map(([k])=>k);
      if(stack&&i===seq.length-1)marks.push("top");
      if(queue&&i===0)marks.push("front");
      if(queue&&i===seq.length-1)marks.push("back");
      const active=!!marks.length;
      const changed=prior&&differs(prior[i],x);
      const inside=range && i>=Number(range[0])&&i<=Number(range[1]);
      return <div className="slot" key={i}>
        {linked&&i>0&&<ArrowRight size={15}/>}
        <div className="cell">
          <div>{marks.map(k=><motion.b key={k} layoutId={name+"-"+k} transition={{duration:.24}}>{k}</motion.b>)}</div>
          <motion.code key={brief(x)} initial={{opacity:0.4}} animate={{opacity:1}} className={changed?"written":active?"pointed":inside?"inside":""} title={name+"["+i+"] = "+display(x)}>{x===" "?"␣":brief(x,10)}</motion.code>
          {kind!=="set" && <small>{i}</small>}
        </div>
      </div>
    })}
    {linked && <span className="self-center text-xs">{meta.cycle!=null?"↩ "+meta.cycle:meta.more?"…":"→ None"}</span>}
    {seq.length>60&&<span>+{seq.length-60} more</span>}
  </div>
}

export function MemoryView({vars,before={}}:{vars:Values;before?:Values}){
  const id=useId();
  const entries=Object.entries(vars);
  const complex=entries.filter(([,v])=>v!==null&&typeof v==="object" || typeof v==="string"&&v.length>1&&v.length<=60);
  const scalars=entries.filter(e=>!complex.includes(e));
  return <MotionConfig reducedMotion="user"><LayoutGroup id={id}>
    <div className="memory">
      {!entries.length&&<p className="text-sm text-[var(--muted)]">Step forward to see the first values.</p>}
      {complex.map(([name,value])=>{
        const meta=object(value),arr=items(value);
        const kind=meta._type==="chain"?"linked list":meta._type==="tree"?"tree":arr?.length&&arr.every(items)?"rows":typeof value==="string"?"string":arr?String(meta._type||"array"):String(meta._type||"map");
        return <section key={name}>
          <div className="memory-heading"><strong>{name}</strong><span>{kind}{arr?" · "+arr.length:""}{meta.more?" · partial view":""}</span></div>
          <div className="memory-scroll"><Structure name={name} value={value} vars={vars} old={before[name]}/></div>
        </section>
      })}
      {scalars.length>0&&<div className="readouts">{scalars.map(([k,v])=>{
        const changed=Object.hasOwn(before,k)&&differs(v,before[k]);
        return <div key={k} className={changed?"written":""}><span>{k}</span>
          {changed&&<><del>{brief(before[k],15)}</del><ArrowRight size={12}/></>}
          <code title={display(v)}>{brief(v)}</code></div>
      })}</div>}
    </div>
  </LayoutGroup></MotionConfig>
}
