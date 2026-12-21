export type Lang = "es" | "en"

export type TranslationSet = {
  nav: { home: string; about: string; experience: string; projects: string; tools: string; skills: string; infra: string; contact: string }
  hero: { available: string; downloadCv: string; role: string; focus: string; status: string }
  about: { system: string; title: string; titleAccent: string; education: string; degree: string; location: string; available: string }
  experience: { subtitle: string; title: string; active: string }
  projects: { subtitle: string; title: string; description: string; activeDeployment: string; live: string; site: string; code: string; suiteLabel: string; suiteTitle: string; suiteDescription: string; suiteCta: string; suiteHint: string; suiteExpand: string; suiteCollapse: string }
  skills: { subtitle: string; titleStart: string; titleEnd: string }
  tools: { subtitle: string; titleStart: string; titleEnd: string; description: string; install: string; code: string; package: string; license: string; clients: string; capabilities: string; config: string; features: string; mcpToolsLabel: string; phasesLabel: string; docs: string }
  contact: { subtitle: string; titleStart: string; titleEnd: string; description: string; email: string; location: string; downloadCv: string; cvDesc: string; download: string; portfolio: string; allSystems: string }
  footer: { portfolio: string; allSystems: string; home: string; about: string; projects: string; contact: string }
  infra: { subtitle: string; title: string; description: string; topology: string; providers: string; cloudflare: { name: string; tag: string; desc: string }; host: { name: string; tag: string; desc: string }; render: { name: string; tag: string; desc: string }; legend: { focal: string; edge: string; external: string; store: string; https: string; sso: string; pgsql: string }; toggle: { ecosystem: string; saas: string }; saas: { description: string; topology: string; cloudflare: { name: string; tag: string; desc: string }; host: { name: string; tag: string; desc: string }; sqlite: { name: string; tag: string; desc: string }; legend: { focal: string; edge: string; external: string; store: string; https: string; sso: string; sql: string } } }
  page: { prev: string; next: string; menu: string }
  aboutText: string[]
  experienceData: Array<{ role: string; company: string; period: string; description: string; highlights: string[] }>
  projectDescriptions: string[]
  projectFeatures: string[][]
  skillCategories: Record<string, string>
  skillNames: Record<string, string>
  toolKinds: Record<string, string>
  aiToolSpecs: Record<string, { description: string; features: string[]; tools: Record<string, string>; configs: Array<{ client: string; json: string }> }>
}

export const translations: Record<Lang, TranslationSet> = {
  es: {
    nav: { home: "INICIO", about: "SOBRE MÍ", experience: "EXPERIENCIA", projects: "PROYECTOS", tools: "HERRAMIENTAS", skills: "STACK", infra: "INFRAESTRUCTURA", contact: "CONTACTO" },
    hero: { available: "DISPONIBLE", downloadCv: "DESCARGAR CV", role: "01 / ROL", focus: "02 / ENFOQUE", status: "03 / ESTADO" },
    about: { system: "SISTEMA v2.0", title: "SOBRE", titleAccent: "MÍ", education: "Formación", degree: "Ingeniería Civil en Informática", location: "Ubicación", available: "DISPONIBLE" },
    experience: { subtitle: "EXPERIENCIA v1.0", title: "EXPERIENCIA", active: "EXPERIENCIA ACTIVA" },
    projects: { subtitle: "PROYECTOS v4.0", title: "PROYECTOS", description: "Monitoreo en tiempo real de proyectos activos. Cada entrada representa un entorno desplegado con recursos dedicados.", activeDeployment: "DESPLIEGUE ACTIVO", live: "EN VIVO", site: "SITIO", code: "CÓDIGO", suiteLabel: "PLATAFORMA DE PRODUCTOS", suiteTitle: "Suite AMG", suiteDescription: "Una plataforma operativa desplegada y en línea: la plataforma Suite AMG centraliza el acceso a 9 herramientas ligeras sobre un único stack, cada una con su propia base de datos y su propio SSL. Un solo acceso, un solo despliegue.", suiteCta: "PROBAR LA SUITE", suiteHint: "Monorepo nativo · 1 host tras Cloudflare Tunnel · SSL por subdominio", suiteExpand: "VER SUITE AMG", suiteCollapse: "OCULTAR DETALLE" },
    skills: { subtitle: "RECURSOS DEL SISTEMA", titleStart: "STACK", titleEnd: "TECNOLÓGICO" },
    tools: { subtitle: "INTEGRACIÓN IA v1.0", titleStart: "HERRAMIENTAS", titleEnd: "PARA IA", description: "Servidores MCP, skills y utilidades que le dan capacidades nuevas a los agentes de IA. Cada herramienta se instala con un solo comando y se conecta a cualquier cliente compatible.", install: "INSTALACIÓN", code: "CÓDIGO", package: "PYPI", license: "Licencia", clients: "Clientes compatibles", capabilities: "Capacidades", config: "Configuración", features: "Características", mcpToolsLabel: "HERRAMIENTAS MCP", phasesLabel: "FASES DEL FLUJO", docs: "GUÍA" },
    contact: { subtitle: "CONTACTO", titleStart: "ENVÍA UN", titleEnd: "MENSAJE", description: "Estoy buscando mi primera oportunidad profesional. Si tienes un proyecto, una idea o simplemente quieres conversar, me gustaría escucharte.", email: "Correo", location: "Ubicación", downloadCv: "Descargar CV", cvDesc: "Registro completo con experiencia, proyectos y formación.", download: "Descargar", portfolio: "PORTAFOLIO", allSystems: "TODOS LOS SISTEMAS OPERATIVOS" },
    footer: { portfolio: "PORTAFOLIO", allSystems: "TODOS LOS SISTEMAS OPERATIVOS", home: "INICIO", about: "SOBRE MÍ", projects: "PROYECTOS", contact: "CONTACTO" },
    infra: { subtitle: "ARQUITECTURA v2.0", title: "INFRAESTRUCTURA", description: "Todo el ecosistema corre desde un host local detrás de Cloudflare Tunnel: el edge global termina TLS y enruta cada subdominio al servicio correspondiente, sin exponer puertos.", topology: "TOPOLOGÍA · ECOSISTEMA", providers: "DISTRIBUCIÓN POR PROVEEDOR", cloudflare: { name: "Cloudflare", tag: "EDGE · DNS · WAF", desc: "Punto de entrada global: DNS, WAF y proxy. El Tunnel (cloudflared) conecta el edge con el host local y Pages sirve el portafolio como sitio estático." }, host: { name: "AMG Host", tag: "COMPUTE · WINDOWS", desc: "PC local que corre los servicios nativos (Core, MiniSaaS y ML) y Docker solo donde suma (AgroBot y el frontend de TallerPro). Sin IP pública: todo entra por el túnel." }, render: { name: "Render", tag: "PAAS · VITARIA", desc: "Servicio gestionado para Vitaria: la api valida SSO contra el Core y persiste en el Postgres del host por :5432, el único puerto abierto del firewall." }, legend: { focal: "Focal · host", edge: "Cloud · edge", external: "External · tráfico", store: "Store · datos", https: "HTTPS · 443", sso: "SSO · OAuth2", pgsql: "PGSQL · 5432" }, toggle: { ecosystem: "ECOSISTEMA", saas: "SAAS · MINISAAS" }, saas: { description: "El proyecto SaaS en detalle: un Core con SSO y billing centraliza la identidad, 9 productos ligeros corren nativos en el host bajo su propio subdominio y cada uno persiste en su base SQLite.", topology: "TOPOLOGÍA · MINISAAS", cloudflare: { name: "Cloudflare", tag: "EDGE · SUBDOMINIOS", desc: "Cada producto vive en su subdominio (citas., crm., inventario…); el edge proxea cada uno hacia el host por el túnel y termina TLS." }, host: { name: "AMG Host", tag: "COMPUTE · NATIVO", desc: "Core y los 9 productos corren como procesos Node nativos sobre npm workspaces: arranque en segundos y cero overhead de contenedores para el SaaS." }, sqlite: { name: "SQLite", tag: "DATA · POR PRODUCTO", desc: "core.sqlite para la identidad en el Core y data/<slug>.sqlite por producto, con WAL activo. Cero servicios de base de datos que mantener." }, legend: { focal: "Focal · núcleo", edge: "Cloud · edge", external: "External · pagos", store: "Store · datos", https: "HTTPS · 443", sso: "SSO · OAuth2", sql: "1 DB · por app" } } },
    page: { prev: "Anterior", next: "Siguiente", menu: "Menú" },
    aboutText: [
      "Aprendo mejor cuando enfrento problemas nuevos al desarrollar una idea. Después de titularme, tomé proyectos freelance que me ayudaron a crecer, pero ahora busco un empleo estable donde pueda aplicar lo que sé: desarrollo web, automatización y administración de servidores, tanto locales como en la nube.",
      "Soy Alejandro Muñoz, Ingeniero Civil en Informática de la Universidad Adventista de Chile (2024). Me enfoco en construir sistemas completos, desde el backend hasta el despliegue, priorizando código claro y bien estructurado.",
      "Trabajo con TypeScript, Node.js, React y PostgreSQL. He desarrollado sistemas SaaS multi-tenant, plataformas IoT, APIs containerizadas y herramientas CLI. En todos mis proyectos integro Docker, CI/CD, testing y monitoreo como parte del flujo de trabajo.",
    ],
    experienceData: [
      {
        role: "Desarrollador Full Stack — Proyectos Autónomos",
        company: "Vitaria · AgroBot-Alert · TallerPro · Transporte · TypeForge",
        period: "2024 - Presente",
        description: "Desarrollé sistemas completos para mi portafolio, aplicando buenas prácticas de arquitectura, testing, DevOps y seguridad. El más completo es un sistema de gestión clínica SaaS con 16 módulos, multi-tenancy y más de 1100 tests automatizados.",
        highlights: [
          "Vitaria: sistema SaaS con 16 módulos (agenda, EHR, facturación, laboratorio, analítica), 1122 tests automatizados (89% cobertura), autenticación 2FA y soporte multilenguaje.",
          "AgroBot-Alert: plataforma IoT con monitoreo agrícola en tiempo real, alertas por WhatsApp y Email, y dashboards con mapa Leaflet.",
          "TallerPro: sistema multi-tenant con arquitectura hexagonal, monitoreo con Prometheus y Grafana, CI/CD automatizado en 5 etapas.",
          "Transporte: TMS para flota de carga internacional con tracking GPS en tiempo real, geocercas y facturación.",
          "TypeForge: CLI publicado en npm que genera APIs TypeScript listas para producción en segundos.",
          "Stack principal: TypeScript, Node.js, React, PostgreSQL, Docker, GitHub Actions.",
        ],
      },
      {
        role: "Desarrollador Full-Stack — Plataforma IoT",
        company: "Geotrace (Proyecto INIA)",
        period: "Jun 2024 - Nov 2024",
        description: "Mi trabajo de título. Construí una plataforma IoT con monitoreo en tiempo real para sensores agrícolas, integrando sensores, backend, dashboards y alertas automatizadas.",
        highlights: [
          "Backend en Node.js/TypeScript con MySQL y dashboards en Grafana y Power BI.",
          "Alertas automáticas por WhatsApp y Email que redujeron el tiempo de respuesta en un 20-25%.",
          "Plataforma containerizada con Docker, integrando APIs de Wialon y OpenAI para enriquecer las alertas.",
        ],
      },
      {
        role: "Práctica en Ingeniería de Software — Infraestructura",
        company: "Depto. de Informática, Universidad Adventista de Chile",
        period: "Jul 2020 - Oct 2020",
        description: "Automaticé tareas de infraestructura y operaciones TI en un entorno académico con servidores en producción.",
        highlights: [
          "Automaticé el aprovisionamiento de servidores con Ansible y pipelines CI/CD, acortando los tiempos de despliegue.",
          "Administré servidores Linux aplicando hardening de seguridad, parches y monitoreo constante.",
          "Creé runbooks y documentación operativa para estandarizar la respuesta ante incidentes.",
        ],
      },
    ],
    projectDescriptions: [
      "Sistema SaaS para gestión clínica con 16 módulos: agenda médica, historias clínicas, facturación, laboratorio, analítica y panel de administración. Incluye más de 1100 tests automatizados.",
      "Plataforma IoT para monitoreo agrícola con alertas automáticas, notificaciones por WhatsApp y Email, mapas interactivos y gráficos en tiempo real.",
      "Sistema para talleres mecánicos con arquitectura hexagonal. Gestiona clientes, vehículos, órdenes de reparación, inventario y facturación, con monitoreo integrado.",
      "Transport Management System (TMS) en tiempo real para flota de carga internacional: clientes, conductores, camiones, viajes, geocercas y facturación, con tracking GPS en vivo.",
      "CLI publicado en npm que genera APIs TypeScript listas para usar en segundos. Incluye Express, Prisma, autenticación JWT, Docker y CI/CD listos para usar.",
    ],
    projectFeatures: [
      ["16 módulos con arquitectura modular monolith", "1122 tests, ~89% cobertura (Vitest + Supertest)", "JWT + TOTP 2FA, RBAC granular, auditoría HMAC-SHA256", "Multi-tenencia SaaS, i18n 4 idiomas, notificaciones email/SMS/WhatsApp"],
      ["Dashboard en tiempo real con mapa Leaflet y gráficos Recharts", "Motor de alertas automáticas con prevención de duplicados (15 min)", "Notificaciones multicanal: Email (Nodemailer) + WhatsApp (Twilio)", "Roles admin/usuario, JWT, rate limiting, mock API para desarrollo"],
      ["Arquitectura hexagonal con separación domain/application/infra", "Multi-tenencia con aislamiento por empresa (10 tablas)", "RBAC 3 roles, bloqueo por intentos, JWT + bcrypt", "Stack de monitoreo: Prometheus + Grafana + Pino logging"],
      ["Tracking GPS en tiempo real con mapa Leaflet y alertas por geocercas", "Gestión de flota multi-tenant: clientes, conductores, camiones y viajes", "Motor de simulación de rutas y posiciones GPS (ingnition, combustible, velocidad)", "Facturación, autenticación JWT + refresh y roles RBAC (superadmin/admin/driver)"],
      ["CLI interactivo con Commander + Inquirer", "Templates con Handlebars para personalización", "Genera proyectos con Docker multi-stage + CI/CD", "Autenticación JWT opcional, tests incluidos"],
    ],
    skillCategories: { Lenguajes: "Lenguajes", Backend: "Backend", Frontend: "Frontend", DevOps: "DevOps", "Bases de Datos": "Bases de Datos", Testing: "Testing", Seguridad: "Seguridad" },
    skillNames: {},
    toolKinds: { MCP_SERVER: "Servidor MCP", CLI: "CLI", SKILL: "Skill de agente", LIBRARY: "Biblioteca" },
    aiToolSpecs: {
      "mcp-polygon-renderer": {
        description: "Servidor MCP que le da a los agentes de IA la capacidad de dibujar sobre imágenes. El modelo no puede pintar: razona sobre una grilla etiquetada, define regiones usando celdas (por ejemplo \"B3\", \"C3\") y el servidor las renderiza con OpenCV con precisión de píxel. Instalable con pip y compatible con cualquier cliente MCP.",
        features: [
          "Dos modos de entrada: grilla de referencia (imágenes complejas) o coordenadas directas en píxeles (formas geométricas).",
          "Detección automática de regiones delimitadas por líneas de color, sin intervención del agente.",
          "Diseñado para agentes: sin ventanas emergentes, todo se escribe en disco y la imagen se devuelve en base64.",
          "Eficiente en RAM: reduce la carga automáticamente en imágenes grandes.",
          "Paleta de 40 colores para diferenciar regiones y curvas por densidad de puntos en bordes redondeados.",
        ],
        tools: {
          preparar_imagen: "Superpone una grilla etiquetada (A1, B2...) y devuelve el mapa de celdas en píxeles.",
          renderizar_desde_grid: "Renderiza polígonos a partir de celdas de grilla declaradas por el agente.",
          renderizar_poligonos: "Renderiza polígonos con coordenadas directas en píxeles.",
          detectar_regiones: "Detecta y colorea automáticamente las regiones delimitadas por líneas.",
          ver_imagen: "Devuelve una imagen en base64 para que el agente pueda visualizarla.",
        },
        configs: [
          { client: "Claude Desktop", json: '{\n  "mcpServers": {\n    "polygon-renderer": {\n      "command": "python",\n      "args": ["-m", "mcp_polygon_renderer"]\n    }\n  }\n}' },
          { client: "opencode", json: '{\n  "mcp": {\n    "polygon-renderer": {\n      "command": "python",\n      "args": ["-m", "mcp_polygon_renderer"]\n    }\n  }\n}' },
        ],
      },
      "workbook-builder": {
        description: "Skill para agentes de IA que diseña workbooks didácticos extensos (HTML imprimible a PDF) replicando las estrategias pedagógicas de un documento guía. En vez de generar todo de una vez, trabaja por fases con artefactos de estado y presupuestos numéricos, logrando libros de ~200 páginas con progresión, variedad de ejercicios y solucionario sin repeticiones.",
        features: [
          "Trabajo subdividido obligatorio: prohibido generar el libro en un solo pase; usa audit, blueprint, ledger y progress como memoria externa.",
          "Estrategia híbrida Blueprint + Esqueleto + Ledger por lotes, con presupuesto de caracteres, ítems y % de solucionario.",
          "Portabilidad entre modelos: adapta el tamaño de lote y el rigor según la capacidad del modelo (alta, media o baja).",
          "Anti-repetición: consulta el ledger antes de cada lote y verifica duplicados en el QA final.",
          "Incluye pedagogía, estrategias de escala (E1–E5), plantillas y un ejemplo completo a escala (~200 páginas, 380 ejercicios).",
        ],
        tools: {
          "Fase 0 · Auditoría": "Mide el documento guía y fija meta, idioma, audiencia y presupuesto (caracteres = páginas × caracteres/página).",
          "Fase 1 · Blueprint": "Crea el TOC, el arco de dificultad y los stubs por unidad con el mix obligatorio de tipos de ejercicio.",
          "Fase 2 · Ledger": "Registro vivo de conceptos, escenarios y distractores usados; prohíbe repetir escenarios o enunciados.",
          "Fase 3 · Generación": "Genera por lotes (1 unidad o sub-bloque) respetando stubs, andamiaje, huecos y distractores plausibles.",
          "Fase 4 · QA": "Ensambla el HTML imprimible, verifica conteos vs presupuesto y entrega métricas y desviación respecto a la meta.",
        },
        configs: [
          { client: "opencode", json: "~/.config/opencode/skills/workbook-builder/SKILL.md" },
          { client: "Claude / otros", json: "skills/workbook-builder/SKILL.md" },
        ],
      },
    },
  },

  en: {
    nav: { home: "HOME", about: "ABOUT ME", experience: "EXPERIENCE", projects: "PROJECTS", tools: "AI TOOLS", skills: "STACK", infra: "INFRASTRUCTURE", contact: "CONTACT" },
    hero: { available: "AVAILABLE", downloadCv: "DOWNLOAD CV", role: "01 / ROLE", focus: "02 / FOCUS", status: "03 / STATUS" },
    about: { system: "SYSTEM v2.0", title: "ABOUT", titleAccent: "ME", education: "Education", degree: "Computer Science Engineering", location: "Location", available: "AVAILABLE" },
    experience: { subtitle: "EXPERIENCE v1.0", title: "EXPERIENCE", active: "ACTIVE EXPERIENCE" },
    projects: { subtitle: "PROJECTS v4.0", title: "PROJECTS", description: "Real-time monitoring of active projects. Each entry represents a deployed environment with dedicated resources.", activeDeployment: "ACTIVE DEPLOYMENT", live: "LIVE", site: "SITE", code: "CODE", suiteLabel: "PRODUCT PLATFORM", suiteTitle: "AMG Suite", suiteDescription: "A deployed and live operational platform: the AMG Suite centralizes access to 9 lightweight tools on a single stack, each with its own database and its own SSL. One access point, one deployment.", suiteCta: "TRY THE SUITE", suiteHint: "Native monorepo · One host behind Cloudflare Tunnel · Per-subdomain SSL", suiteExpand: "VIEW AMG SUITE", suiteCollapse: "HIDE DETAIL" },
    skills: { subtitle: "SYSTEM RESOURCES", titleStart: "TECH", titleEnd: "STACK" },
    tools: { subtitle: "AI INTEGRATION v1.0", titleStart: "AI", titleEnd: "TOOLS", description: "MCP servers, skills and utilities that give AI agents new capabilities. Every tool installs with a single command and connects to any compatible client.", install: "INSTALL", code: "CODE", package: "PYPI", license: "License", clients: "Compatible clients", capabilities: "Capabilities", config: "Configuration", features: "Features", mcpToolsLabel: "MCP TOOLS", phasesLabel: "WORKFLOW PHASES", docs: "GUIDE" },
    contact: { subtitle: "CONTACT", titleStart: "SEND A", titleEnd: "MESSAGE", description: "I'm looking for my first professional opportunity. If you have a project, an idea or just want to chat, I'd love to hear from you.", email: "Email", location: "Location", downloadCv: "Download CV", cvDesc: "Complete record with experience, projects and education.", download: "Download", portfolio: "PORTFOLIO", allSystems: "ALL SYSTEMS OPERATIONAL" },
    footer: { portfolio: "PORTFOLIO", allSystems: "ALL SYSTEMS OPERATIONAL", home: "HOME", about: "ABOUT ME", projects: "PROJECTS", contact: "CONTACT" },
    infra: { subtitle: "ARCHITECTURE v2.0", title: "INFRASTRUCTURE", description: "The whole ecosystem runs from a local host behind Cloudflare Tunnel: the global edge terminates TLS and routes each subdomain to its service, with no exposed ports.", topology: "ECOSYSTEM TOPOLOGY", providers: "PROVIDER DISTRIBUTION", cloudflare: { name: "Cloudflare", tag: "EDGE · DNS · WAF", desc: "Global entry point: DNS, WAF and proxy. The Tunnel (cloudflared) bridges the edge to the local host, and Pages serves the portfolio as a static site." }, host: { name: "AMG Host", tag: "COMPUTE · WINDOWS", desc: "Local PC running native services (Core, MiniSaaS and ML) plus Docker only where it helps (AgroBot and TallerPro's frontend). No public IP: everything arrives through the tunnel." }, render: { name: "Render", tag: "PAAS · VITARIA", desc: "Managed service for Vitaria: the API validates SSO against the Core and persists to the host's Postgres over :5432, the only port open on the firewall." }, legend: { focal: "Focal · host", edge: "Cloud · edge", external: "External · traffic", store: "Store · data", https: "HTTPS · 443", sso: "SSO · OAuth2", pgsql: "PGSQL · 5432" }, toggle: { ecosystem: "ECOSYSTEM", saas: "SAAS · MINISAAS" }, saas: { description: "The SaaS project in detail: one Core with SSO and billing centralizes identity, 9 lightweight products run natively on the host under their own subdomain, each persisting to its own SQLite database.", topology: "MINISAAS TOPOLOGY", cloudflare: { name: "Cloudflare", tag: "EDGE · SUBDOMAINS", desc: "Each product lives on its own subdomain (citas., crm., inventario…); the edge proxies every one to the host through the tunnel and terminates TLS." }, host: { name: "AMG Host", tag: "COMPUTE · NATIVE", desc: "Core and the 9 products run as native Node processes on npm workspaces: seconds to boot and zero container overhead for the SaaS." }, sqlite: { name: "SQLite", tag: "DATA · PER PRODUCT", desc: "core.sqlite for identity in the Core plus data/<slug>.sqlite per product, with WAL enabled. Zero database services to maintain." }, legend: { focal: "Focal · core", edge: "Cloud · edge", external: "External · payments", store: "Store · data", https: "HTTPS · 443", sso: "SSO · OAuth2", sql: "1 DB · per app" } } },
    page: { prev: "Previous", next: "Next", menu: "Menu" },
    aboutText: [
      "I learn best when I run into new problems while developing an idea. After graduating, freelance projects helped me grow, but now I'm looking for a stable role where I can put my skills to use: web development, automation, and server administration — both on-premises and in the cloud.",
      "I'm Alejandro Muñoz, a Computer Science Engineer from Universidad Adventista de Chile (2024). I focus on building complete systems, from backend to deployment, prioritizing clear and well-structured code.",
      "I work with TypeScript, Node.js, React and PostgreSQL. I've built multi-tenant SaaS systems, IoT platforms, containerized APIs and CLI tools. Every project includes Docker, CI/CD, testing and monitoring as part of the workflow.",
    ],
    experienceData: [
      {
        role: "Full Stack Developer — Independent Projects",
        company: "Vitaria · AgroBot-Alert · TallerPro · Transporte · TypeForge",
        period: "2024 - Present",
        description: "I built complete systems for my portfolio, applying solid practices in architecture, testing, DevOps and security. The most comprehensive one is a SaaS clinical management system with 16 modules, multi-tenancy and over 1100 automated tests.",
        highlights: [
          "Vitaria: SaaS system with 16 modules (scheduling, EHR, billing, laboratory, analytics), 1122 automated tests (89% coverage), 2FA authentication and multi-language support.",
          "AgroBot-Alert: IoT platform with real-time agricultural monitoring, WhatsApp and Email alerts, and Leaflet map dashboards.",
          "TallerPro: multi-tenant system with hexagonal architecture, Prometheus and Grafana monitoring, automated CI/CD with 5 stages.",
          "Transporte: TMS for international freight fleets with real-time GPS tracking, geofences and invoicing.",
          "TypeForge: npm CLI that generates production-ready TypeScript APIs in seconds.",
          "Main stack: TypeScript, Node.js, React, PostgreSQL, Docker, GitHub Actions.",
        ],
      },
      {
        role: "Full-Stack Developer — IoT Platform",
        company: "Geotrace (INIA Project)",
        period: "Jun 2024 - Nov 2024",
        description: "My undergraduate thesis. I built an IoT platform with real-time monitoring for agricultural sensors, integrating sensors, backend, dashboards and automated alerts.",
        highlights: [
          "Backend in Node.js/TypeScript with MySQL and dashboards in Grafana and Power BI.",
          "Automated alerts via WhatsApp and Email that reduced response time by 20-25%.",
          "Containerized platform with Docker, integrating Wialon and OpenAI APIs to enrich alerts.",
        ],
      },
      {
        role: "Software Engineering Intern — Infrastructure",
        company: "IT Dept., Universidad Adventista de Chile",
        period: "Jul 2020 - Oct 2020",
        description: "I automated infrastructure and IT operations in an academic environment with production servers.",
        highlights: [
          "Automated server provisioning with Ansible and CI/CD pipelines, shortening deployment times.",
          "Managed Linux servers with security hardening, patching and constant monitoring.",
          "Created runbooks and operational documentation to standardize incident response.",
        ],
      },
    ],
    projectDescriptions: [
      "SaaS clinical management system with 16 modules: scheduling, EHR, billing, laboratory, analytics and admin panel. Includes over 1100 automated tests.",
      "IoT platform for agricultural monitoring with automated alerts, WhatsApp and Email notifications, interactive maps and real-time charts.",
      "System for mechanic workshops with hexagonal architecture. Manages clients, vehicles, repair orders, inventory and invoicing, with integrated monitoring.",
      "Real-time Transport Management System (TMS) for international freight fleets: clients, drivers, trucks, trips, geofences and invoicing, with live GPS tracking.",
      "npm CLI that generates production-ready TypeScript APIs in seconds. Includes Express, Prisma, JWT authentication, Docker and CI/CD ready to use.",
    ],
    projectFeatures: [
      ["16 modules with modular monolith architecture", "1122 tests, ~89% coverage (Vitest + Supertest)", "JWT + TOTP 2FA, granular RBAC, HMAC-SHA256 audit", "Multi-tenant SaaS, i18n 4 languages, email/SMS/WhatsApp notifications"],
      ["Real-time dashboard with Leaflet map and Recharts charts", "Automatic alert engine with duplicate prevention (15 min)", "Multi-channel notifications: Email (Nodemailer) + WhatsApp (Twilio)", "Admin/user roles, JWT, rate limiting, mock API for development"],
      ["Hexagonal architecture with domain/application/infra separation", "Multi-tenancy with per-company isolation (10 tables)", "RBAC 3 roles, lockout on failed attempts, JWT + bcrypt", "Monitoring stack: Prometheus + Grafana + Pino logging"],
      ["Real-time GPS tracking with Leaflet map and geofence alerts", "Multi-tenant fleet management: clients, drivers, trucks and trips", "Route and GPS position simulation engine (ignition, fuel, speed)", "Invoicing, JWT + refresh authentication and RBAC roles (superadmin/admin/driver)"],
      ["Interactive CLI with Commander + Inquirer", "Handlebars templates for customization", "Generates projects with multi-stage Docker + CI/CD", "Optional JWT authentication, tests included"],
    ],
    skillCategories: { Lenguajes: "Languages", Backend: "Backend", Frontend: "Frontend", DevOps: "DevOps", "Bases de Datos": "Databases", Testing: "Testing", Seguridad: "Security" },
    skillNames: {},
    toolKinds: { MCP_SERVER: "MCP Server", CLI: "CLI", SKILL: "Agent Skill", LIBRARY: "Library" },
    aiToolSpecs: {
      "mcp-polygon-renderer": {
        description: "MCP server that gives AI agents the ability to draw on images. The model can't paint: it reasons over a labeled grid, defines regions using cells (e.g. \"B3\", \"C3\") and the server renders them with OpenCV at pixel precision. Installable with pip and compatible with any MCP client.",
        features: [
          "Two input modes: reference grid (complex images) or direct pixel coordinates (geometric shapes).",
          "Automatic detection of regions delimited by colored lines, with no agent intervention.",
          "Agent-first by design: no popups, everything is written to disk and the image is returned as base64.",
          "Memory efficient: automatically downsizes large images on load.",
          "40-color palette to differentiate regions, plus curve smoothing by point density on rounded edges.",
        ],
        tools: {
          preparar_imagen: "Overlays a labeled grid (A1, B2...) and returns the cell-to-pixel map.",
          renderizar_desde_grid: "Renders polygons from the grid cells declared by the agent.",
          renderizar_poligonos: "Renders polygons using direct pixel coordinates.",
          detectar_regiones: "Automatically detects and colors regions delimited by lines.",
          ver_imagen: "Returns an image as base64 so the agent can look at it.",
        },
        configs: [
          { client: "Claude Desktop", json: '{\n  "mcpServers": {\n    "polygon-renderer": {\n      "command": "python",\n      "args": ["-m", "mcp_polygon_renderer"]\n    }\n  }\n}' },
          { client: "opencode", json: '{\n  "mcp": {\n    "polygon-renderer": {\n      "command": "python",\n      "args": ["-m", "mcp_polygon_renderer"]\n    }\n  }\n}' },
        ],
      },
      "workbook-builder": {
        description: "AI agent skill that designs long-form teaching workbooks (HTML printable to PDF) mirroring the pedagogical strategies of a reference document. Instead of generating everything at once, it works in phases with state artifacts and numeric budgets, producing ~200-page books with progression, exercise variety and answer keys free of repetition.",
        features: [
          "Mandatory subdivided work: never generate the book in a single pass; use audit, blueprint, ledger and progress as external memory.",
          "Hybrid Blueprint + Skeleton + Ledger strategy per batch, with a budget of characters, items and answer-key percentage.",
          "Cross-model portability: adapts batch size and rigor to the model's capability (high, medium or low).",
          "Anti-repetition: consults the ledger before every batch and checks for duplicates in the final QA.",
          "Ships with pedagogy, scaling strategies (E1–E5), templates and a full-scale example (~200 pages, 380 exercises).",
        ],
        tools: {
          "Phase 0 · Audit": "Measures the reference document and fixes goal, language, audience and budget (characters = pages × chars/page).",
          "Phase 1 · Blueprint": "Builds the TOC, difficulty arc and per-unit stubs with the mandatory mix of exercise types.",
          "Phase 2 · Ledger": "Living record of concepts, scenarios and distractors used; forbids repeating scenarios or prompts.",
          "Phase 3 · Generation": "Generates in batches (one unit or sub-block) honoring stubs, scaffolding, gaps and plausible distractors.",
          "Phase 4 · QA": "Assembles the printable HTML, checks counts against budget and reports metrics and deviation from the goal.",
        },
        configs: [
          { client: "opencode", json: "~/.config/opencode/skills/workbook-builder/SKILL.md" },
          { client: "Claude / others", json: "skills/workbook-builder/SKILL.md" },
        ],
      },
    },
  },
}
