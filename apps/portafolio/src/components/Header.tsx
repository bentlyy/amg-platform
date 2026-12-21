"use client"

import { useEffect, useState } from "react"
import { Menu, X, ArrowUpRight, LayoutGrid } from "lucide-react"
import { useLanguage } from "@/lib/LanguageProvider"

export default function Header({ signedIn }: { signedIn: boolean }) {
  const { lang, setLang, t } = useLanguage()
  const [open, setOpen] = useState(false)
  const [authenticated, setAuthenticated] = useState(signedIn)
  useEffect(() => setAuthenticated(signedIn), [signedIn])
  // La navegación desde el Workspace es una carga completa. Esto cubre además
  // la restauración desde el historial y el cierre de sesión en otra pestaña.
  useEffect(() => {
    let controller: AbortController | undefined
    const sync = async () => {
      if (document.visibilityState === "hidden") return
      controller?.abort()
      controller = new AbortController()
      const signal = controller.signal
      try {
        const response = await fetch("/api/session", { cache: "no-store", signal })
        if (!response.ok) return
        const data = await response.json()
        if (!signal.aborted && typeof data.signedIn === "boolean") setAuthenticated(data.signedIn)
      } catch { /* La próxima navegación vuelve a verificar la sesión. */ }
    }
    window.addEventListener("pageshow", sync)
    window.addEventListener("focus", sync)
    document.addEventListener("visibilitychange", sync)
    return () => {
      controller?.abort()
      window.removeEventListener("pageshow", sync)
      window.removeEventListener("focus", sync)
      document.removeEventListener("visibilitychange", sync)
    }
  }, [])
  const links = [
    { id: "about", label: lang === "es" ? "Perfil" : "Profile" },
    { id: "projects", label: t.nav.projects },
    { id: "technology", label: lang === "es" ? "Tecnología" : "Technology" },
  ]
  return (
    <header className="amg-header">
      <div className="amg-header-inner">
        <a className="amg-brand" href="#hero">AMG<span>.</span><small>PORTFOLIO</small></a>
        <nav className={open ? "amg-nav is-open" : "amg-nav"} aria-label={lang === "es" ? "Navegación principal" : "Main navigation"}>
          {links.map(link => <a key={link.id} href={`#${link.id}`} onClick={() => setOpen(false)}>{link.label}</a>)}
        </nav>
        <div className="amg-actions">
          <button onClick={() => setLang(lang === "es" ? "en" : "es")} aria-label="Switch language">{lang === "es" ? "EN" : "ES"}</button>
          <a className="amg-button amg-access" href="/hub">
            {authenticated ? <><LayoutGrid size={15} aria-hidden="true" />{lang === "es" ? "Mis aplicaciones" : "My apps"}</> : <>{lang === "es" ? "Acceder" : "Access"}<ArrowUpRight size={15} aria-hidden="true" /></>}
          </a>
          <button className="amg-menu" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={t.page.menu}>{open ? <X /> : <Menu />}</button>
        </div>
      </div>
    </header>
  )
}
