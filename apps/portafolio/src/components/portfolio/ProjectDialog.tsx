"use client";
import { useEffect, useRef, useState } from "react";
import { projects, type ProjectId } from "./project-data";
import { projectPath, imageSize } from "@/lib/seo";
export default function ProjectDialog(){
 const [selected,setSelected]=useState<ProjectId|null>(null),[image,setImage]=useState<string|null>(null);
 const dialog=useRef<HTMLDialogElement>(null),lightbox=useRef<HTMLDialogElement>(null);
 const trigger=useRef<HTMLElement|null>(null);
 useEffect(()=>{
  function click(event:MouseEvent){
   if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
   const button=event.target instanceof Element?event.target.closest<HTMLElement>("[data-project]"):null;
   const key=button?.dataset.project;
   if(!button||!key||!Object.hasOwn(projects,key)||!dialog.current?.showModal)return;
   event.preventDefault();trigger.current=button;setSelected(key as ProjectId);
  }
  document.addEventListener("click",click);return()=>document.removeEventListener("click",click);
 },[]);
 useEffect(()=>{if(selected&&dialog.current&&!dialog.current.open){dialog.current.showModal();dialog.current.scrollTop=0;}},[selected]);
 useEffect(()=>{if(image&&lightbox.current&&!lightbox.current.open)lightbox.current.showModal();},[image]);
 const p=selected?projects[selected]:null;
 return <>
 <dialog ref={dialog} id="case-dialog" aria-labelledby="dialog-title" onClose={()=>{setSelected(null);setImage(null);trigger.current?.focus()}} onClick={e=>{if(e.target===e.currentTarget)e.currentTarget.close()}}>
   <div className="dialog-head"><small>Estudio de caso</small><button type="button" className="close" aria-label="Cerrar estudio de caso" onClick={()=>dialog.current?.close()}>×</button></div>
   {p&&<div className="dialog-content" id="case-body"><h2 id="dialog-title">{p.title}</h2><p>{p.subtitle}</p><h3>Problema</h3><p>{p.problem}</p><h3>Implementación</h3><ul>{p.work.map(item=><li key={item}>{item}</li>)}</ul><h3>Decisión de arquitectura</h3><p>{p.decision}</p>{p.images.length>0&&<><h3>Capturas</h3><div className="dialog-images">{p.images.map((src,i)=><button key={src} type="button" className="image-trigger" onClick={()=>setImage(src)} aria-label={`Ampliar captura ${i+1} de ${p.title}`}><img src={src} alt={`Captura ${i+1} de ${p.title}`} width={imageSize(src)?.[0]} height={imageSize(src)?.[1]} loading="lazy" decoding="async"/></button>)}</div></>}<div className="dialog-actions"><a className="btn" href={selected?projectPath(selected):"/#proyectos"}>Ver página completa ↗</a><a className="btn primary" href={p.repo} target="_blank" rel="noopener noreferrer">Repositorio ↗</a><a className="btn" href={p.demo} target={p.demo.startsWith("/")?undefined:"_blank"} rel={p.demo.startsWith("/")?undefined:"noopener noreferrer"}>Abrir aplicación ↗</a></div><p className="dialog-note">El acceso a las aplicaciones puede requerir una cuenta y permisos.</p></div>}
 </dialog>
 <dialog ref={lightbox} id="image-dialog" className="lightbox" aria-label="Captura ampliada" onClose={()=>setImage(null)} onClick={e=>{if(e.target===e.currentTarget)e.currentTarget.close()}}>
  <div className="dialog-head"><small>Captura del proyecto</small><button type="button" className="close" aria-label="Cerrar imagen" onClick={()=>lightbox.current?.close()}>×</button></div>
  {image&&<img id="large-image" src={image} alt="Captura ampliada"/>}
 </dialog>
 </>;
}
