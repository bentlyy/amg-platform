"use client";
import { useEffect, useState } from "react";
const links = [{id:"proyectos",label:"Proyectos"},{id:"perfil",label:"Perfil"},{id:"tecnologia",label:"Tecnología"},{id:"open-source",label:"Open Source"},{id:"contacto",label:"Contacto"}];
export default function SiteHeader({ isHome = true }: { isHome?: boolean }) {
  const [open,setOpen]=useState(false);
  const [active,setActive]=useState("");
  const [signedIn,setSignedIn]=useState(false);
  useEffect(()=>{
    let controller:AbortController|undefined;
    const sync=async()=>{
      if(document.visibilityState==="hidden")return;
      controller?.abort(); controller=new AbortController(); const signal=controller.signal;
      try {const r=await fetch("/api/session",{cache:"no-store",signal}); if(r.ok){const data=await r.json(); if(!signal.aborted)setSignedIn(data.signedIn===true);}} catch {}
    };
    void sync();
    window.addEventListener("focus",sync); window.addEventListener("pageshow",sync); document.addEventListener("visibilitychange",sync);
    const observer=new IntersectionObserver(entries=>{ for(const e of entries)if(e.isIntersecting)setActive(e.target.id); },{rootMargin:"-18% 0px -60% 0px"});
    for(const item of links){const el=document.getElementById(item.id);if(el)observer.observe(el);}
    return()=>{controller?.abort();observer.disconnect();window.removeEventListener("focus",sync);window.removeEventListener("pageshow",sync);document.removeEventListener("visibilitychange",sync);};
  },[]);
  return <header className="header"><div className="wrap header-inner">
    <a className="logo" href={isHome?"#inicio":"/#inicio"} aria-label="AMG, inicio">AMG<i>.</i><small>Portfolio</small></a>
    <nav className={open?"nav open":"nav"} id="nav" aria-label="Navegación principal">
      {links.map(link=><a key={link.id} href={(isHome?"#":"/#")+link.id} className={active===link.id?"active":undefined} aria-current={active===link.id?"location":undefined} onClick={()=>{setOpen(false);setActive(link.id);}}>{link.label}</a>)}
    </nav>
    <div className="right-nav"><a className="btn" href="/hub">{signedIn?"Mis aplicaciones":"Workspace"} <span aria-hidden="true">↗</span></a><button className="btn menu" type="button" aria-label={open?"Cerrar menú":"Abrir menú"} aria-controls="nav" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?"×":"☰"}</button></div>
  </div></header>;
}
