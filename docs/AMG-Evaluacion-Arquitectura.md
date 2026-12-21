# AMG · Evaluación de arquitectura y optimización
**Revisión técnica | 16 de diciembre de 2026**  
Base: Amg(2).rar (Workspace v5, Control Center y sondas de productos). Revisión del código y configuración, no de la disponibilidad actual de los servidores. Los resultados históricos en documentación no se consideran pruebas de esta revisión.

## 1. Dictamen

La separación conceptual es correcta: Core administra identidad y suscripciones; Portafolio presenta los productos; cada sistema conserva sus bases; Control Center centraliza la operación. No conviene crear otro sistema de identidad, convertir todo en un monolito de negocio ni replicar datos de productos. En esta escala, BFF Express y SQLite con WAL son razonables. Las mayores oportunidades están en rutas canónicas, latencia del plano de operaciones, observabilidad, seguridad del entorno publicado y disciplina de despliegue.

La actualización adjunta es incremental: no modifica la landing, negocio, volúmenes, usuarios, suscripciones, migraciones ni datos de los doce sistemas. No copia credenciales ni la instalación completa. Las recomendaciones posteriores están separadas del código preparado.

## 2. Arquitectura objetivo

| Superficie | Dominio o red | Responsabilidad |
|---|---|---|
| Sitio comercial | amgdeveloper.cl | Captación, servicios y SEO; independiente. |
| Portafolio / workspace | portafolio.amgdeveloper.cl | Presentación pública y acceso normal. |
| Core / Auth | auth.amgdeveloper.cl | Identidad, organizaciones, catálogo, autorización, suscripciones, auditoría y pagos. |
| Control Center | admin.amgdeveloper.cl | Operación privada global; consulta y apertura autorizada. |
| Vitaria | demo-vitaria.amgdeveloper.cl | Aplicación clínica desplegada en Render, BD demo aislada. |
| TallerPro, AgroBot y nueve Suite | Subdominios actuales | Datos y lógica de negocio autónomos. |
| Comunicación interna | Red Compose / host / HTTPS remoto | API y sondas; sin exponer credenciales al navegador. |

    Usuarios normales                  Operador
           |                              |
    Landing / Portafolio          Control Center (BFF)
           |                              |
        SSO normal a Core <----- SSO administrativo
           |                              |
           +---------- Core --------------+
           |     identidad / autorización / catálogo
           |              |
    acceso a productos    | instantáneas agregadas
           v              v
    Taller · AgroBot · 9 Suite · Vitaria (Render)
           |
    Bases independientes

No crear otro gateway de negocio, base central de registros clínicos, Kafka o Redis para una única instancia. Una caché en proceso basta para este primer paso; Redis solo se evalúa si hay múltiples réplicas o necesidad medida de coordinación/persistencia. Core sigue siendo autoridad de acceso, no un repositorio de datos operativos.

## 3. Hallazgos priorizados

| Prioridad | Evidencia en versión adjunta | Decisión |
|---|---|---|
| P0 | RAR contiene .env.hub, .env de proyectos, notas de credenciales y copias de BD/respaldos. | No reenviar. Considerar secretos compartidos potencialmente expuestos, rotar/revocar coordinadamente y revisar accesos. Se agregaron exclusiones privadas a Git/Docker. |
| P0 | Hub publicado se superpone a docker-compose.dev.yml: NODE_ENV=development, DEMO_MODE=true y callbacks localhost. | Separar demo de clientes reales; preparar prod explícito sin cambiar variables a ciegas. |
| P0 | Docs v5 indican Cloudflare Access/MFA pendiente; Core de esta versión no incorpora MFA nativa. | Confirmar estado real, exigir MFA antes de datos reales y proteger también accesos privilegiados de productos/APIs. |
| P1 | ops/nilesoft-amg-items.nss abre localhost:3110 pese al callback y cookie del dominio HTTPS público. | Corregido: acceso directo canónico a /dashboard; loopback para salud. |
| P1 | control-center-routes.ts entrega todas las listas y ejecuta las 12 sondas en cualquier sección. | Corregido: API recibe sección y consulta solo las listas necesarias. Menús de negocio no hacen sondas. |
| P1 | product-runtime.ts esperaba I/O remoto, timeout de 4,5 s y fallback podía agregar otros 4,5 s, superior al timeout BFF de 6,5 s. | Corregido: sondas en segundo plano y caché 30 s por producto con un refresh concurrente. |
| P1 | PRODUCT_PROBE_ORIGINS heredaba Vitaria local:3062 aunque el hub abre Vitaria remoto. | Corregido en overlay hub: sonda al Vitaria publicado. |
| P1 | CORE_INTERNAL_URL se usaba para API del BFF, pero auth-client usaba CORE_URL público en token/introspect. | Corregido optativamente; emisor público y URLs del navegador intactos. |
| P1 | Rechazo administrativo de /api/sso/authorize deriva a Mis aplicaciones; error de callback usa vista genérica no compatible con CSP del centro. | Corregido: recuperación y retorno al centro; opción cambiar cuenta. |
| P1 | Cookies __Host- se borraban sin Secure/SameSite correspondientes. | Corregido en fuente del cliente; validar navegador real. |
| P1 | Health y resumen mezclados; un 200 no validado podía mostrarse online; ausencia de HMAC impedía medir health. | Corregido: health independiente, resumen validado por slug, estado y conteos numéricos; mostrar fecha, latencia y medición pendiente. |
| P2 | 12 consultas individuales de suscripciones por producto. | Corregido: una consulta agrupada con mismas exclusiones demo/internas. |
| P2 | Listados hasta 100, auditoría 50 y filtro local de visibles. | Pendiente: paginación y búsqueda en backend, detalles con permisos. |
| P2 | Slugs/URLs repetidos en Core, Portafolio, BFF, Compose, ops, Nilesoft y Tunnel. Variantes de nombre/versión de cliente empaquetado. | Registro canónico de sistemas y validación de drift. No migrar todo en este parche. |
| P2 | clientLimiter documenta límite por cliente, pero keyGenerator retorna constante sso-backend; hay además un límite global. | Cuotas por endpoint y cliente autenticado, no confiar en client_id arbitrario; medir 401/429, no subir límites sin control. |
| P2 | Build usa npm install y .dockerignore excluye lockfiles. | Diseñar builds reproducibles con npm ci/lockfile acorde a workspaces, imágenes versionadas y CI. |
| P2 | AMG_CONTROL_CENTER_METRICS_SECRET compartido; firma en query string y ventana ±60 s; nonce sin registro de consumo. | Parcial: `secretRef` por instalación, `bodySha256` y nonce de un solo uso en memoria. Queda firma en headers, anti-replay compartido entre réplicas y rotación total en Fase 5. |
| P2 | Scripts/Nilesoft dependen de marcadores en disco. | Mantener política actual; fase posterior: estado real de Docker/Core como autoridad, marcadores como caché. |
| P3 | Core es dependencia central; host Windows y túnel son puntos de fallo. | RPO/RTO, backup y restore comprobados, readiness, supervisión y separación demo/prod. |

## 4. Redirecciones y funcionamiento

### 4.1 Control Center

Antes: Nilesoft inicia la navegación por localhost. El state puede establecerse para ese host, pero Core espera que la callback ocurra en el dominio público, cuya cookie host-only es otra. Aunque el proceso esté sano, puede fallar el retorno SSO.

Después:

1. Abrir https://admin.amgdeveloper.cl/dashboard directamente.
2. Con sesión local vigente, permanecer en dashboard previa comprobación online del Core.
3. Sin sesión: entrar por SSO de Auth. Si hay sesión central vigente, no pedir nuevamente contraseña. Core verifica grant de operador y emite código de un uso para callback exacto.
4. Callback retorna al destino solicitado. Errores privados llevan a recuperación en el centro, en vez de desviar a cuenta comercial.
5. Para otra cuenta: cerrar sesión central y reiniciar el SSO; perfiles/navegación privada separados para mantener simultáneamente demo y operador.

La portada del centro omite su bienvenida si existe cookie local; /dashboard continúa validando online. No se comparte cookie entre dominios ni se añade formulario de contraseña. Para desarrollo verdaderamente local es necesario APP_URL, callback y cookie de desarrollo coherentes; no mezclar localhost con el hub publicado.

### 4.2 Control Center a administración de producto

Conservar el recorrido:

    POST /launch/:slug (CSRF + Origin)
      -> Core verifica audiencia privada y grant
      -> autorización temporal por sesión/producto (120 s, uso único)
      -> 303 al /auth/admin del producto, nueva pestaña
      -> authorize de Core con estado firmado
      -> callback, canje backend
      -> retirado en Fase 4: sin panel global de producto

No reemplazar POST por un enlace directo a /super-admin, compartir JWT en URL ni convertir centro en proxy general. El número de redirecciones SSO no es el problema en sí; velocidad se gana evitando viajes públicos entre servidores y usando sesión central vigente.

Siguiente refinamiento (no incluido): unificar botones Volver a Sistemas (destino fijo /dashboard?section=products) en todos los productos, incluido Vitaria; distinguir Volver de Cerrar sesión global. Para reaperturas, evaluar grants vinculados a un intento concreto (tabla actual permite uno por sesión+slug) y concurrencia de pestañas. Probar antes del despliegue. Los callbacks expirados deben repetir apertura autorizada, no reciclar códigos.

### 4.3 Portafolio a producto normal

/hub/open/[id] revalida identidad, permisos y configuración y luego dirige al producto. Taller y AgroBot tienen /api/auth/login; Vitaria y Suite protegen la entrada nativa. Es correcto no usar la misma ruta para todos. Con registro central confiable, los enlaces permitidos podrían apuntar directamente a la URL canónica si el Workspace ya validó acceso al renderizar y cada producto SIEMPRE vuelve a autorizar en servidor. Conservar /hub/open por compatibilidad y recuperación. No cambiar los 12 flujos de una vez.

## 5. Rendimiento

| Operación | Antes (código) | Después (código) |
|---|---|---|
| Usuarios, pagos, suscripciones, auditoría, organizaciones | 12 consultas de runtime + todas las listas | 0 sondas; lista correspondiente y métricas SQL centrales |
| General / Sistemas, caché vacía | Espera al conjunto remoto, timeout/fallback | Devuelve estado sin medición; health y resumen se inician en segundo plano |
| General / Sistemas, instantánea vigente 30 s | Repite 12 consultas remotas | 0 sondas adicionales |
| Solicitudes simultáneas cuando expira | Cada solicitud vuelve a sondear | Un refresh en curso por producto |
| Suscripciones producto | 12 consultas | Una consulta agrupada |
| Estado | Resumen y health confundidos | Configurado, sin medir, online, degradado, caído y métricas no disponibles diferenciados |

No se ha medido mejora en ms en los servidores reales. Se elimina estructuralmente la espera de red de productos al generar la página, no toda latencia: el BFF aún verifica sesión y consulta Core. La primera carga puede mostrar Pendiente de medición; actualizar tras completar sondas, con timeout de fetch de 4 s por petición. Caché vive en Core, se pierde al reiniciar, se renueva bajo demanda, no es monitoreo 24/7. Se indica fecha de última medición y renovación. Health interno no prueba disponibilidad del DNS/túnel; agregar sonda edge separada. No cachear permisos ni usuarios.

**Objetivos propuestos, no medición real**: p95 menú central <500 ms en LAN sana; p95 overview <700 ms con sondas en curso; 0 solicitudes remotas al abrir Usuarios/Pagos; 0 elevaciones demo. Medir antes/después en mismo equipo junto a SQL, errores 401/403/429/503. Ajustar TTL según carga.

## 6. Roadmap

| Etapa | Entregable | Aceptación |
|---|---|---|
| A. Seguridad urgente | Rotación coordinada, copias seguras, MFA/Access, separar demo/prod | Sin secretos en paquetes/repos; cuentas normales denegadas; demo ficticia; no revocar un operador real durante ensayo |
| B. Optimización incremental adjunta | URL canónica, API sección, caché, transporte interno/público, errores | Tests, build Core/CC y E2E; un sistema caído no congela panel |
| C. Registro canónico | Manifiesto versionado: slug, categoría, dominio, callback, login, adminPath, probe per entorno, puertos, capacidades | Validador de 12 entradas compara/genera Compose, seed, catálogo, Workspace y rutas; sin URLs de usuario |
| D. Observabilidad | Readiness, salud pública, historial chico con retención, alertas y jobs separados | Diagnóstico distingue proceso, DB, túnel, Auth y resumen; monitoreo aun sin dashboard abierto |
| E. Gestión central | Paginación, filtros, detalle, acciones acotadas, auditoría actor/motivo/resultado | Aislamiento de organizaciones; ninguna PHI en Core; acciones confirmadas y auditadas |
| F. Estabilidad comercial | Webhook verificado, conciliación, renovaciones, mensualidad por moneda/plan y estados | Pagos de prueba sandbox; excluir demo e internos |
| G. Despliegue y continuidad | Compose prod separado, CI, locks, migraciones probadas, backups/restore | Rebuild solo afectado; rollback de imagen sin borrar bases |

No haría todavía: una sola base de todos los proyectos; Kubernetes, Redis/Kafka o SPA pesada para el panel; acceso Docker socket/ejecución remota desde Control Center; CRUD de datos clínicos desde el centro; cambiar issuer/audiencias/TTL/cookies para recortar pasos SSO. Mantener lectura global y aperturas seguras.

## 7. Alcance de código

ZIP con archivos modificados/nuevos bajo Amg/, manifiesto SHA-256 base/destino y guía para IA local. Mantiene el contrato de overview sin parámetro; BFF nuevo pide sección. El cambio del cliente SSO compartido es de fuente raíz, no tarballs 0.1.3 ni lockfiles de productos. Core y Control Center requieren reconstrucción; los productos vendorizados no requieren reconstruirse para este parche de BFF; una versión compartida nueva se planifica después. Portafolio tenía transporte interno, revisar su build si se reconstruye. El menú Nilesoft debe fusionarse en la configuración instalada efectiva. No ejecutar cambios en túnel o Render automáticamente.

## 8. Validación

Realizado:
- 12 pruebas Node aisladas: 7 health/resumen/caché con fetch simulado, 2 config pública/interna, 3 vistas (incluye filtro y estado pendiente).
- Sintaxis TS/JS y YAML de tres Compose; 12 destinos de sondas en hub.
- Pruebas Vitest nuevas de selección de sección, acceso y transporte interno incluidas pero no ejecutadas.
- Sin credenciales reales, ni peticiones a productos desplegados, ni cambios en el equipo.

Pendiente:
- npm ci en ensayo con lockfile compatible. Caché offline carece de dependencias y Docker no está disponible aquí. No se afirma typecheck, build o SSO E2E en esta revisión.
- Desde Amg con Node 22.18+:

    node --test packages/platform/tests/node/runtime-probe.test.mjs packages/auth-client/tests/node/config.test.mjs apps/control-center/tests/view.test.mjs
    npm test -w @amg/platform
    npm test -w @bentlyy/auth-client
    npm run typecheck -w @amg/platform
    npm run typecheck -w @bentlyy/auth-client

- Navegador real: Nilesoft, operador, demo/usuario normal denegados, retorno a sección, expiración state, logout Secure, cambio de cuenta, /auth/admin sin grant (403), reuso de grant (403); abrir 12 productos (Vitaria solo BD demo).
- Detener producto no crítico de ensayo: Usuarios/Pagos responden; actualizar Sistemas y ver caído; health 200 con secreto de resumen ausente muestra métricas sin configurar. Confirmar Vitaria consulta Render desde Core.
- Medir tiempos/red, tasas y estados antes/después. Confirmar demo/flujo normal sin cambios y validar Access sin romper sondas backend.

## 9. Integración

1. Tratar ZIP como referencia, comparar hashes/diff con checkout vigente; no sobreescribir cambios posteriores.
2. Respaldar Core y productos; probar en entorno aislado. No down -v.
3. Conservar variables reales. Para probar stack actual, usar siempre tres Compose y .env.hub.
4. Reconstrucción selectiva cuando haya autorización y pruebas:

    docker compose -f docker-compose.dev.yml -f docker-compose.hub.yml -f docker-compose.control-center.yml --env-file .env.hub build core control-center
    docker compose -f docker-compose.dev.yml -f docker-compose.hub.yml -f docker-compose.control-center.yml --env-file .env.hub up -d --no-deps core control-center

   Reiniciar Core afecta temporalmente al SSO: confirmar healthy antes de validar centro. No usar --remove-orphans. Mantener imágenes previas para rollback.
5. Integrar enlace Nilesoft en configuración efectiva; localhost:3110 es comprobación técnica.
6. Ejecutar pruebas y monitorizar; solo entonces extender actualización cliente a productos.

**Conclusión:** consolidar plano de control, centralizar catálogo como fuente de navegación y desacoplar panel de consultas remotas. Seguridad y estabilidad del ambiente publicado antes de añadir funcionalidades.
