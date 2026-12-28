import type { TraceEvent } from "@/lib/types";

export type Values = Record<string,unknown>;
export type Recording = {
  stdout:string;
  source?:string;
  steps:[number,TraceEvent["type"],string,number,Values,string[],unknown][];
};
export function unpackTrace(record:Recording) {
  let vars:Values = {}, scope = "";
  return record.steps.map(([line,type,fn,depth,patch,removed,result],step) => {
    const next = depth+"|"+fn;
    vars = next === scope ? {...vars,...patch} : {...patch};
    for (const key of removed) delete vars[key];
    scope = next;
    return { line,type,fn,depth,step,vars,result };
  });
}

export function object(x:unknown):Values {
  return x && typeof x==="object" ? x as Values : {};
}
export function items(x:unknown):unknown[]|undefined {
  const raw=object(x);
  const seq=raw._arr ?? raw._set ?? x;
  return Array.isArray(seq)?seq:undefined;
}
export function display(x:unknown):string {
  if (x===null) return "None";
  if (typeof x==="boolean") return x?"True":"False";
  if (typeof x==="string") return x || '""';
  if (typeof x!=="object") return String(x);
  const values=items(x);
  if(values) return "["+values.map(display).join(", ")+"]";
  const o=object(x);
  return "{"+Object.entries(object(o._map??o._obj??o)).map(([k,v])=>k+": "+display(v)).join(", ")+"}";
}
export function brief(x:unknown,limit=44) {
  const str=display(x);
  return str.length>limit ? str.slice(0,limit-1)+"…" : str;
}
export function parseExample(text:string): Values {
  const vars:Values=Object.create(null);
  // Only split top-level assignments. Commas inside strings and lists are data.
  let quote="", start=0, depth=0, escape=false;
  for(let i=0;i<=text.length;i++){
    const ch=text[i];
    if(escape){escape=false;continue}
    if(quote){
      if(ch==="\\")escape=true;
      if(ch===quote)quote="";
    }else if(ch==='"'||ch==="'")quote=ch;
    else if(ch==="["||ch==="{")depth++;
    else if(ch==="]"||ch==="}")depth--;
    if(i===text.length || (!quote&&!depth&&ch===","&&/^\s*\w+\s*=/.test(text.slice(i+1)))){
      const part=text.slice(start,i).trim();
      const named=part.match(/^(\w+)\s*=\s*([\s\S]*)/);
      const name=named?.[1] || "input", raw=named?.[2]??part;
      try{vars[name]=JSON.parse(raw)}catch{vars[name]=raw}
      start=i+1;
    }
  }
  return vars;
}
export function differs(a:unknown,b:unknown){return JSON.stringify(a)!==JSON.stringify(b)}
const inScope=(a:TraceEvent,b:TraceEvent)=>a.fn===b.fn&&a.depth===b.depth;

export type Frame = {
  event:TraceEvent;
  line:number;
  vars:Values;
  before:Values;
  title:string;
  note:string;
  changes:string[];
};

function describe(line:string,nextLine:string,vars:Values,changes:string[],before:Values) {
  const text=line.trim();
  const assignment=changes.map(k=>k+" = "+brief(vars[k],28)).join(", ");
  if(/^if complement in seen:/.test(text) && vars.seen && typeof vars.target==="number" && typeof vars.value==="number"){
    const found=object(object(vars.seen)._map)[String(vars.complement)];
    return found===undefined ? ["Look for "+vars.complement, "It hasn’t appeared yet. Save the current value so a later number can pair with it."]
      : ["Found the missing partner",vars.complement+" is at index "+found+". Together, "+vars.complement+" + "+vars.value+" = "+vars.target+"."];
  }
  if(text==="complement = target - value" && typeof vars.value==="number" && typeof vars.target==="number")return ["Find the missing value",vars.target+" − "+vars.value+" = "+vars.complement+". Check whether an earlier number fills the gap."];
  if(text==="seen[value] = i"&&typeof vars.value==="number")return ["Remember "+vars.value,"Store index "+vars.i+" under the key "+vars.value+". The next lookup can reuse this position."];
  if(text==="seen = {}")return ["Create a lookup table","Start with an empty dictionary. Each key will store the index where its value appeared."];
  if(text==="for i, value in enumerate(nums):" && typeof vars.target==="number" && changes.includes("i")){
    return ["Read "+vars.value+" at index "+vars.i,"Look for a number that adds to "+vars.value+" to reach "+vars.target+"."];
  }
  if(/^for /.test(text)){
    return nextLine.trim() && nextLine.search(/\S/)<=line.search(/\S/) ?
      ["Finish the loop","The iterator is exhausted. Continue with the statement after the loop."] :
      ["Take the next item",assignment || "Continue the loop with the next item in the sequence."];
  }
  if(/^(if|elif|while) .*:$/.test(text)){
    const condition=text.replace(/^\w+ /,"").slice(0,-1);
    const entered=nextLine.search(/\S/)>line.search(/\S/);
    return [entered?"Condition met":"Condition not met", condition+(entered?" is true. Enter the indented block.":" is false. Skip this block.")];
  }
  const method=text.match(/^([\w.]+)\.(append|push|add|pop|popleft|remove|insert|discard|sort|reverse)\(/);
  if(method) return [method[2]+" on "+method[1],assignment || text];
  if(changes.length===1){
    const k=changes[0], old=items(before[k]), now=items(vars[k]);
    if(old && now){
      const writes=now.flatMap((x,i)=>differs(old[i],x)?[k+"["+i+"] = "+brief(x,22)]:[]);
      if(writes.length) return ["Update "+k,writes.slice(0,3).join(" · ")];
    }
    if(Object.hasOwn(before,k)) return ["Update "+k,brief(before[k])+" → "+brief(vars[k])];
    return ["Set "+k,assignment];
  }
  if(changes.length) return ["Update the variables",assignment];
  if(text.startsWith("def "))return ["Define a function","Python saves the function body to run when called."];
  if(text.startsWith("print("))return ["Write the output",text];
  return ["Execute the statement",text];
}

// Python emits a line event BEFORE execution. Pair adjacent events only in the
// same scope so the highlighted statement corresponds to the displayed effect.
export function framesFor(events:TraceEvent[],source:string,guided:boolean) {
  const lines=source.split("\n");
  const frames:Frame[]=[];
  // Omit setup helpers from the teaching view. Live traces retain all user frames.
  const setup=/^(?:__init__|build_sample|build_graph|graph_to_bfs|list_repr|build_list|build_tree|to_python_list|to_list|list_to_array|<.*>)$/;
  const useful=(e:TraceEvent)=>e.depth>1&&!setup.test(e.fn)&&!/^[A-Z]/.test(e.fn);
  if(guided && events.some(useful)){
    events=events.filter(useful);
  }
  events=events.filter(e=>!(e.type==="exception"&&["GeneratorExit","StopIteration"].includes(String(e.vars.type))));
  for(let i=0;i<events.length;i++){
    const event=events[i],prev=events[i-1];

    const vars=event.vars;
    const same=prev && inScope(prev,event) && prev.type==="line";
    const before=same?prev.vars:{};
    const changes=same?Object.keys(vars).filter(k=>differs(vars[k],before[k])):[];
    let line=event.line,title:string,note:string;
    if(event.type==="exception"){
      title="Python raised an exception"; note=String(vars.error);
    } else if(event.type==="return"){
      if(event.fn==="<module>" && prev?.type==="return" && frames.length)continue;
      title=event.fn==="<module>"?"Program finished":"Return "+brief(event.result,50);
      note=event.fn==="<module>"?"The program reached its last statement.":event.fn+" hands this result back to the caller.";
    } else if(same){
      line=prev.line;
      [title,note]=describe(lines[line-1]||"",lines[event.line-1]||"",vars,changes,before);
    } else {
      title=prev?.type==="return"?"Resume "+event.fn:event.fn==="<module>"?"Start the program":"Enter "+event.fn;
      note=prev?.type==="return"?prev.fn+" returned "+brief(prev.result)+".":Object.keys(vars).length?"These are the values available as this function starts.":"The highlighted statement runs next.";
    }

    frames.push({event,line,title,note,vars,before,changes});
  }
  return frames;
}

// Build a call only for simple, named inputs matching a Solution method.
// Example text is parsed as data. Never paste raw expressions from the statement.
export function sampleCall(source:string,input:string){
  if(!/^class Solution(?:\(object\))?:/m.test(source))return;
  const signature=source.match(/^ +def (\w+)\(self,\s*([^)]*)\)/m);
  if(!signature || /Node|Tree|Iterator|NestedInteger/.test(signature[2]))return;
  const params=signature[2].split(/,\s*(?=\w+\s*:)/).map(part=>part.split(":")[0].trim());
  const vars=parseExample(input);
  if(params.length!==Object.keys(vars).length || !params.every(k=>Object.hasOwn(vars,k)))return;
  function literal(value:unknown):string{
    if(value===null)return "None";
    if(Array.isArray(value))return "["+value.map(literal).join(", ")+"]";
    if(typeof value==="boolean")return value?"True":"False";
    if(typeof value==="number" && (!Number.isFinite(value)||Math.abs(value)>Number.MAX_SAFE_INTEGER))throw Error();
    if(typeof value==="object")throw Error();
    return JSON.stringify(value);
  }
  try{
    return "print(Solution()."+signature[1]+"("+params.map(k=>literal(vars[k])).join(", ")+"))";
  }catch{return;}
}
