"use client";
import { useEffect, useState } from "react";

const defaults = {fontSize:14,tabSize:4,minimap:false,wordWrap:true};
const key = "lab-editor-options";
export function useEditorOptions(){
  const [options,set]=useState(defaults);
  useEffect(()=>{
    try {set({...defaults,...JSON.parse(localStorage.getItem(key)||"{}")})} catch {set(defaults)}
  },[]);
  function update(change:Partial<typeof defaults>){
    const next={...options,...change};
    set(next);
    localStorage.setItem(key,JSON.stringify(next));
  }
  return {options,update};
}
