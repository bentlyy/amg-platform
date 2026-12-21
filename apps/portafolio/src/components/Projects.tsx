"use client"

import { useState } from "react"
import { Github, ExternalLink } from "lucide-react"
import { useLanguage } from "@/lib/LanguageProvider"
import { projects } from "@/lib/data"
import Suite from "@/components/Suite"

export default function Projects() {
  const { t } = useLanguage()
  const [imgIndex, setImgIndex] = useState<Record<number, number>>({})

  const handleGlow = (e: React.MouseEvent<HTMLDivElement>, element: HTMLDivElement) => {
    const rect = element.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    element.style.setProperty("--x", `${x}px`)
    element.style.setProperty("--y", `${y}px`)
  }

  return (
    <section
      id="projects"
      className="relative w-full h-full flex items-start justify-center overflow-y-auto pt-[61px] md:pt-[69px]"
    >
      <div className="max-w-7xl mx-auto px-8 md:px-0 py-4 md:py-8 w-full">
        <div className="max-w-5xl mx-auto px-8 md:px-0">
          <div className="flex items-center gap-3 mb-4">
            <span className="w-12 h-[1px] bg-primary" />
            <p className="font-mono text-xs text-primary tracking-widest uppercase font-bold">
              {t.projects.subtitle}
            </p>
          </div>
          <h2 className="font-sans text-[32px] md:text-[48px] font-semibold text-on-surface leading-tight">
            {t.projects.title}
          </h2>
          <p className="font-body text-[15px] md:text-base text-on-surface-variant max-w-2xl mb-8 leading-relaxed">
            {t.projects.description}
          </p>
        </div>

        <div className="max-w-6xl mx-auto">
        <Suite />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {projects.map((project, idx) => (
            <div
              key={idx}
              className="glass-card p-8 rounded-2xl flex flex-col relative group"
              onMouseMove={(e) => handleGlow(e, e.currentTarget)}
            >
              <div
                className="absolute inset-0 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-300 rounded-2xl"
                style={{
                  background:
                    "radial-gradient(circle at var(--x, 50%) var(--y, 50%), rgba(88, 28, 255, 0.12), transparent 50%)",
                }}
              />
              <div className="relative w-full aspect-video rounded-lg overflow-hidden mb-5 bg-surface-container-highest">
                <button
                  onClick={() =>
                    setImgIndex((prev) => ({
                      ...prev,
                      [idx]: ((prev[idx] ?? 0) + 1) % project.images.length,
                    }))
                  }
                  className="w-full h-full cursor-pointer text-left"
                >
                  <img
                    src={project.images[imgIndex[idx] ?? 0]}
                    alt={project.title}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110 pointer-events-none"
                  />
                </button>
                <div className="absolute inset-x-0 bottom-2 flex items-center justify-center gap-2 z-10">
                  {project.images.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setImgIndex((prev) => ({ ...prev, [idx]: i }))}
                      className={`w-1.5 h-1.5 rounded-full transition-all duration-300 ${
                        (imgIndex[idx] ?? 0) === i
                          ? "bg-primary w-3"
                          : "bg-white/40 hover:bg-white/70"
                      }`}
                    />
                  ))}
                </div>
                <div className="absolute top-3 right-3 px-3 py-1 bg-surface-container-lowest/80 backdrop-blur-md rounded-full border border-primary/20">
                  <p className="font-mono text-[10px] text-primary tracking-wider uppercase font-bold">
                    {t.projects.activeDeployment}
                  </p>
                </div>
              </div>

              <div className="flex-grow relative z-10">
                <p className="font-mono text-[10px] text-outline mb-2 tracking-wider uppercase">
                  OP_ID: {project.title.toUpperCase().replace(/\s+/g, "_").slice(0, 10)}...
                </p>
                <div className="flex items-center gap-2 mb-3">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
                  </span>
                  <p className="font-mono text-[10px] text-primary tracking-widest uppercase font-bold">
                    {t.projects.live}
                  </p>
                </div>

                <h3 className="font-sans text-xl font-semibold text-on-surface mb-3">
                  {project.title}
                </h3>
                <p className="font-body text-sm text-on-surface-variant mb-4 line-clamp-2">
                  {t.projectDescriptions[idx]}
                </p>

                <div className="flex flex-wrap gap-1.5 mb-5">
                  {project.tech.map((tch) => (
                    <span
                      key={tch}
                      className="font-mono text-[10px] text-primary bg-primary-container/60 px-2 py-1 rounded-full tracking-wider font-medium"
                    >
                      {tch}
                    </span>
                  ))}
                </div>
              </div>

              <div className="relative z-10 flex gap-2">
                <a
                  href={project.demo}
                  target={project.demo.startsWith("/") ? undefined : "_blank"}
                  rel={project.demo.startsWith("/") ? undefined : "noopener noreferrer"}
                  className="pill-gradient flex-1 py-3.5 rounded-full flex items-center justify-center gap-2 font-mono text-xs text-on-primary uppercase tracking-widest"
                >
                  <ExternalLink size={16} />
                  {t.projects.site}
                </a>
                <a
                  href={project.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="glass-panel flex-1 py-3.5 rounded-full flex items-center justify-center gap-2 font-mono text-xs text-on-surface-variant hover:text-primary hover:border-primary/40 uppercase tracking-widest transition-all duration-300"
                >
                  <Github size={16} />
                  {t.projects.code}
                </a>
              </div>
            </div>
          ))}
          </div>
        </div>
      </div>
    </section>
  )
}
