# AMG Control Center â€” arquitectura, implantaciÃ³n y operaciÃ³n (v5)

> Estado al 2026-12-21: implementado en código local, **sin deploy ni publicación** en `https://admin.amgdeveloper.cl`. SSO, login con retorno y retiro del acceso admin heredado están implementados en código; Cloudflare Access/MFA real sigue pendiente como capa adicional (Fase 5).

## Evolución v2 — Fase 4 completada en código (2026-12-17, sin deploy)

Implementado sin cambios destructivos ni despliegue:
- Contrato compartido `packages/control-center-contract` (`CONTRACT_VERSION=2`, `MANIFEST_VERSION=1`, Zod). Exporta `healthV2Schema`, `summaryV2Schema`, `organizationsV2Schema`, `usageV2Schema`, `sectionV2Schema`, `registryV2Schema`, `integrationManifestSchema`, `validateContract`, `parse*`, `parseSectionV2`, `metricMap`, `metricCatalog` y `capabilitySet`.
- Registro activo versionado en `config/integrations.json` (12 integraciones); plantilla en `config/integrations.example.json`. Producto #13 (`fixture13`) se incorpora solo por configuración; no hay listas hardcodeadas en loader, router ni vista.
- Loader `apps/control-center/src/integrations.mjs`: `CONTROL_CENTER_INTEGRATIONS_FILE`, `AMG_CONTROL_CENTER_PRODUCTS`, `CC_<SLUG>_URL` y `PRODUCT_PROBE_ORIGINS`. `validOrigin` solo acepta HTTPS o HTTP en `localhost`/`127.0.0.1`, sin user/pass, path, query ni hash (anti-SSRF).
- Normalización v2 del collector usa el contrato compartido: `null` = no medido (nunca `0`), conserva `metricCatalog` y aplica fallback v1.
- Core/platform: `packages/platform/src/domain/control-center-registry.ts` (cache por path+mtime), `adminProducts()` dinámico y rutas BFF con `q`/`cursor`/`limit` reales para productos, organizaciones, usuarios, suscripciones y auditoría; `organizationKinds` separa demo/interna/cliente; `/registry` valida con `assertContract<RegistryV2>`.
- UI: `/dashboard?section=...&q=...&cursor=...&limit=...` con buscador paginado, columna "Clasificación" y panel "Cobertura de métricas declaradas" en `/systems/:slug` (inventario del manifiesto, no nombres de tablas).
- Navegación interna: `/dashboard` + `/systems/:slug` + `POST /systems/:slug/refresh` (CSRF). Sin enlaces/formularios a `/auth/admin`, `/super-admin` ni `/saas` de productos.
- Retiro Fase 4: no existen `POST /launch/:slug`, grants one-shot ni admin global por SSO en productos.
- Collector/snapshots local SQLite (node:sqlite): `apps/control-center/src/db/store.mjs` + `collector/*`. Tablas: `integration_state`, `metric_snapshots`, `integration_incidents`, `command_audit`. Collector arranca solo en ejecución directa; tests no lo inician.
- Contrato v2 read-only (preferido) con fallback v1: CC firma HMAC y consume `/api/control-center/v2/summary` antes de v1. Refresh manual por sistema se encola sin bloquear la navegación y audita `collector.refresh` (`requested/ok/error`).
- Secciones v2: `GET /api/control-center/v2/sections/:sectionId` devuelve bloques tipados (`kpi`, `trend`, `table`, `distribution`, `health`), sin HTML/JS. El collector las valida con `parseSectionV2`, las persiste en el runtime y la ficha las muestra con escaped de contenido.

Fase 2 — persistencia y actividad:
- Collector desacoplado de HTTP: `src/collector/runner.mjs` con concurrencia limitada (4 por defecto), backoff exponencial + jitter, lock por instalación en SQLite (`collector_locks`), schedule de reintentos (`collector_schedule`) y journal de corridas/jobs (`collector_runs`, `collector_jobs`). Dedupe de snapshots por ventana corta y lock que impide solapamiento entre app/worker.
- Worker opcional 24/7: `npm run collector -w @amg/control-center` (`src/collector/worker.mjs`) usa el mismo manifest/SQLite sin abrir servidor HTTP; `CONTROL_CENTER_COLLECTOR_MODE=worker` deja al web solo como lector. Con `embedded` (default) el collector sigue dentro del proceso web. CONTROL_CENTER_PRUNE_MS (default 3600000) ejecuta retención local periódica (snapshots/observaciones/rollups/auditoría).
- Series y cobertura por métrica: tabla `metric_observations` guarda valor (o `null`), unidad, periodo, cobertura y ventana; `getMetricCoverage` resume muestras/medidas/min/max/avg por métrica. La ficha muestra "Cobertura observada por métrica (ventana)" además del inventario declarado.
- Brechas y frescura: `collector_gaps` registra el intervalo sin medición al reiniciar; la UI distingue `fresh`/`stale`/`not_measured` y nunca muestra dato viejo como actual ni ausencia como cero.
- Observabilidad: sección "Operación" muestra última corrida, éxitos/fallos/omitidos, duración media, próximo reintento, brechas y estado fresco/obsoleto por integración; `/health` expone un resumen agregado sin nombres ni PII.

Fase 3 — comandos enumerados (sin proxy genérico ni PHI):
- Contrato ampliado con `actionCatalogEntrySchema`, `commandRequestV2Schema`, `commandResultV2Schema` y `actionCatalog()`. El manifiesto declara acciones por integración; `capability actions` exige catálogo no vacío y `actionId` único.
- Catálogo seguro habilitado en `config/integrations.json`: `collector.refresh` (lectura local), `incident.acknowledge` (escritura local del Centro, nunca del producto) y `collector.health.check` (declarado con `handler: product` en los 12 sistemas, firmado con `bodySha256`). No se habilitan SQL arbitrario ni acciones clínicas/destructivas.
- `POST /api/control-center/v2/actions/:actionId`: CSRF ligado a sesión + Origin, `platformAdmin`, rol por acción (`operator`/`admin`/`owner`), capability, confirmación literal para escrituras, `Idempotency-Key` por operador, lock por acción/instalación y auditoría con actor, objetivo, motivo, resultado y correlación; respuesta JSON o redirect para formularios SSR.
- MFA en producción: `CONTROL_CENTER_MFA_MODE=stepup` exige assertion firmada `x-amg-stepup` (HMAC, expiración, usuario/acción/target) antes de escrituras. Es una compuerta para la capa externa; Cloudflare Access/MFA real sigue bloqueado en Fase 5.
- Secreto por instalación: `config/integrations.json` declara `secretRef: env:CC_<SLUG>_METRICS_SECRET`; collector, acciones y verificadores de producto resuelven ese valor y solo usan el secreto compartido como fallback transitorio si no hay ref configurable.
- Acciones firmadas: la firma incluye `bodySha256` canónico y cada producto consume el nonce una sola vez en memoria; el anti-replay coordinado entre réplicas sigue pendiente de Fase 5.
- UI "Administrar" en `/systems/:slug`: tarjetas por acción, motivo operativo sin PHI, confirmación obligatoria cuando aplica, clave de idempotencia por render y banner de resultado. Vitaria queda limitado a administración comercial agregada, sin historia clínica individual.
- Persistencia Fase 3: `command_results`, `command_locks` y columnas de acuse en `integration_incidents`; `pruneOldData` incluye los nuevos registros.

Fase 4 — retiro del acceso admin heredado (autorizado, solo código local):
- Control Center ya no expone `POST /launch/:slug`; la ficha no muestra “Launch legacy”.
- Core elimina `POST /api/control-center/launch/:slug`, `launchAvailable`, `admin_intent`, `platform_admin_launches` y la compuerta de administración global por producto. Los tokens privilegiados quedan reservados al cliente privado `control-center`.
- `auth-client` retira `GET /auth/admin` y el salto automático al panel global; el SSO de productos conserva solo identidad normal del tenant.
- AgroBot, Taller y el runtime compartido de los nueve productos retiran sus rutas `/super-admin`; Vitaria rechaza cuentas `platformAdmin` y ya no resuelve la cuenta global independiente. Las rutas de negocio `/api/saas` no se tocaron.
- Todavía no se ejecuta deploy, backup/restore ni rotación real: Fase 5 sigue pendiente.

Pendiente para completar spec:
- Ampliar adaptadores v2 (health/installation detail/org detail donde aplique).
- Correr builds/tests de productos TS (taller/vitaria) con deps completas.
- Fase 5: Cloudflare Access/MFA real, deploy, backup/restore probado y rotación de secretos con credenciales del operador.

Validación local de esta entrega (2026-12-21):
- `npm test -w @amg/control-center-contract` -> 7/7 (incluye validación de `sections/:sectionId`).
- `npm test -w @amg/control-center` -> 32/32 (comandos, integración HTTP, runner, secreto por instalación, observabilidad, secciones v2, render seguro y UI React/BFF JSON).
- `npm run typecheck -w @amg/control-center` -> OK; `npm run build -w @amg/control-center` -> OK (`public/ui`).
- `npm run typecheck -w @amg/platform` -> OK.
- `npm test -w @amg/platform` -> 171/174; 3 fallos SEO preexistentes por `apps/landing/public/producto.html` y `apps/landing/public/pagina-seo.html` ausentes.
- `npm test` en `@amg/product-runtime` -> 70/71; fallo preexistente `frontendContract.test.ts` por bundles web no construidos (falta `@vitejs/plugin-react`). Tests dirigidos de admin-overview/secciones/secreto por instalación/bodySha256/replay -> 7/7.


## Objetivo y lÃ­mites

Separar una **operaciÃ³n privada** de la web comercial y la experiencia de demostraciÃ³n. El centro no es otro SaaS vendido a clientes ni un segundo sistema de identidad. Utiliza el Core existente como autoridad y no copia las bases de los productos.

| Componente | Dominio | FunciÃ³n |
|---|---|---|
| Landing | amgdeveloper.cl | Estudio, servicios, ventas. Sin cambios. |
| Portafolio | portafolio.amgdeveloper.cl | CurrÃ­culum, proyectos y demo normal. Se retira la presentaciÃ³n de operador y los enlaces administrativos de v4. |
| Auth / Core | auth.amgdeveloper.cl | Identidad, cuenta personal, organizaciones, suscripciones, cobros y autorizaciÃ³n. Mis aplicaciones vuelve a URLs ordinarias; no lista Control Center. |
| Control Center | admin.amgdeveloper.cl | Operaciones privadas globales; cliente SSO interno registrado en código, pendiente de publicación; no es un producto del catálogo. |
| Productos | dominios actuales | Datos y acciones de negocio. Panel global especializado segÃºn capacidad. |

Se conserva el SSO normal, incluyendo las correcciones del navbar y Vitaria. Se conserva la cuenta operadora v4 si ya se creÃ³, **sin elevar a la demo**; los tokens privilegiados v4 quedan sin privilegio tras la migraciÃ³n. Los nuevos operadores no generan suscripciones ficticias. Las antiguas suscripciones internas de v4 se preservan por seguridad de datos y se etiquetan como internas/excluyen de mÃ©tricas comerciales, no se eliminan silenciosamente.

## DiseÃ±o de la soluciÃ³n

```text
Amg/
  apps/
    landing/               (no modificado)
    portafolio/            (presentaciÃ³n y workspace normal)
    core/                  (Auth y cuenta existente)
    control-center/        (Express + BFF, SSR heredado y UI React/Vite aditiva)
      src/server.mjs       (BFF, sesión privada, control CSRF, rutas JSON)
      src/view.mjs         (SSR heredado y shell de la UI React)
      src/web/             (React 19 + TypeScript: dashboard, fichas, tabs y gráficas accesibles)
      public/styles.css    (estilos SSR heredados)
      public/ui/           (bundle Vite servido por Express)
      tests/
  packages/
    platform/              (Core SQLite, SSO, API privada, migraciÃ³n)
    auth-client/           (cliente comÃºn, retorno Control Center)
  projects/                (Vitaria y 11 proyectos; datos independientes)
  Dockerfile.control-center
  docker-compose.control-center.yml
  ops/                      (scripts de actualizaciÃ³n/backup/arranque)
  docs/AMG-CONTROL-CENTER.md
```

El centro usa Node 22/Express y SQLite local de snapshots; no tiene ORM ni acceso a bases de producto. Conserva el SSR heredado en `/dashboard` y `/systems/:slug`, y agrega una UI React 19 + Vite 5 + TypeScript en `/ui/dashboard` y `/ui/systems/:slug`, servida por el mismo BFF. La UI React consume endpoints JSON autorizados, mantiene CSP estricta y usa pestañas/navegación por enlaces, tablas accesibles, KPIs y gráficas SVG/progress sin librerías externas. Paleta gris/verde petróleo y estados reales; `null` nunca se convierte en cero.

**LÃ­mite de responsabilidades:** la API central de lectura vive en Core para que el centro no tenga acceso al volumen SQLite ni credenciales de bases de productos. Un BFF (backend para la interfaz) en el centro consulta la API con token de audiencia exclusiva. Los servicios especializados mantienen sus decisiones de acceso. El cliente no conoce claves ni tokens del Core.

### Flujo de autenticación y separación del privilegio

1. En admin.amgdeveloper.cl, "Ingresar como operador" abre el login del Core con presentación de Control Center. La contraseña se envía solo a Auth; el BFF nunca la recibe. Core valida que la cuenta posea un grant de operador dedicado; no basta el rol owner/admin de una organización, ni el flag demo.
2. El SSO registra un token de audiencia control-center, independiente del catálogo. Se verifica cada sesión online, incluyendo la huella de los tokens emitidos y membresía central.
3. El centro solo consulta estado agregado y ejecuta comandos enumerados del propio centro. No emite grants para productos ni abre paneles administrativos de producto.
4. Los intentos de abrir `/auth/admin`, `/saas` o `/super-admin` con una identidad operadora son rechazados por el Core o por el producto. Las cuentas `platformAdmin` no crean sesión global de producto.
5. Cambiar de cuenta, cerrar sesión o revocar el grant invalida el acceso online. No se propagan sesiones de administración al portafolio ni a las barras de herramientas normales. El centro no comparte su cookie entre subdominios.

Para entrar con otro operador usar "Entrar con otra cuenta": cierra la sesiÃ³n central y la local, y reinicia el SSO. No se recomienda un segundo formulario de contraseÃ±a dentro de admin: seguirÃ­a reemplazando la sesiÃ³n del Core y ampliarÃ­a la superficie que maneja credenciales. Si se necesitan dos operadores al mismo tiempo, usar otro perfil o ventana privada del navegador.

Retiro Fase 4: Core elimina `sso_codes.admin_intent` y `platform_admin_launches` en el arranque. Los tokens privilegiados quedan restringidos al cliente `control-center`. Conservar el secret del control center exclusivo, no usar valores de ejemplo.

### Primera versiÃ³n implementada

| MenÃº | Fuente/funciones | LÃ­mites |
|---|---|---|
| Vista general | Cantidades reales Core, sistemas con SSO configurado, Ãºltimas actividades | Configurado no equivale a estar en lÃ­nea. |
| Sistemas | Los 12 productos, registro catÃ¡logo y SSO, suscripciones activas y estado observado | Sin apertura a paneles administrativos de producto. |
| Organizaciones | Nombre, estado, slug, miembros, clasificaciÃ³n demo/interna/cliente | Ãšltimos 100, filtro de los visibles, solo consulta. |
| Usuarios | Nombre, estado, pertenencias, tipo operador/usuario | Ãšltimos 100; sin email, credenciales ni informaciÃ³n clÃ­nica. |
| Suscripciones | OrganizaciÃ³n, producto, estado, fin de perÃ­odo | Ãšltimos 100, incluidas demo/internas identificadas. |
| Pagos | Importe agregado por moneda y estado, nÃºmero de registros | Excluye demo/internas; registros centrales, no ingresos netos ni conciliaciÃ³n. |
| AuditorÃ­a | Ãšltimos 50 eventos Core, actor, organizaciÃ³n, destino | Sin IP, metadatos arbitrarios o secreto; no incluye auditorÃ­as locales. |

No hay valores ficticios, ediciÃ³n de usuarios, eliminaciÃ³n de organizaciones, reinicios remotos, conexiÃ³n directa a bases de negocio, acceso a logs completos ni superadministraciÃ³n CRUD universal.

## Roadmap con criterios de aceptaciÃ³n

| Fase | Trabajo | Se considera terminada cuandoâ€¦ |
|---|---|---|
| 1 â€” Fundaciones (incluida) | SeparaciÃ³n del portafolio/Auth, cliente privado, dashboard y aperturas, permisos y audit. | Demo denegada, operador accede a las 12 vistas, manipulaciÃ³n de URL y CSRF denegadas, revocaciÃ³n efectiva, datos reales y sin copia de DB. Validado en local; publicación pendiente de Fase 5. |
| 2 â€” PublicaciÃ³n segura (parcial) | Backup, Docker, DNS/Tunnel, HTTPS, Cloudflare Access con identidad privada y MFA. Revisar que Core demo no se use para clientes reales. | Ingress y HTTPS aplicados; cuenta demo no recibe permisos. Falta Cloudflare Access/MFA y ensayo con datos ficticios en Vitaria para cerrar la fase. |
| 3 â€” Observabilidad | Contrato /health de cada servicio; sondas desde backend con destinos fijos, timeout, latencia, Ãºltimo chequeo, historial y alertas. | Diferencia clara entre no configurado, no medido, caÃ­do, degradado y disponible; sin URL arbitraria/SSRF. |
| 4 â€” GestiÃ³n central | PaginaciÃ³n y filtros backend, detalle de organizaciÃ³n/usuario/producto, bloqueo/reactivaciÃ³n y auditorÃ­a explÃ­cita. | Acciones autorizadas, confirmaciÃ³n de acciones sensibles, CSRF, registro actor/motivo/resultado y pruebas de tenant. |
| 5 â€” OperaciÃ³n comercial | Pagos conciliados, renovaciones, MRR/ARR segÃºn moneda/perÃ­odo, ingresos reales, alertas de vencimientos. | Regla de cÃ¡lculo documentada, excluir demo/interna, contrastar con pasarela y sin doble conteo. |
| 6 â€” Operaciones de producto | Adapters de lectura para mÃ©tricas agregadas por organizaciÃ³n, estados tÃ©cnicos y eventos. Mantener nativas las acciones clÃ­nicas/taller. | Contrato versionado, credencial servicio-a-servicio de mÃ­nimo privilegio, lÃ­mites y errores aislados. |
| 7 â€” Seguridad y continuidad | MFA nativa o polÃ­tica de acceso verificable, roles de operador granulares, auditorÃ­a exportable y backups/restore de incidentes. | Probar revocaciÃ³n, fallos del Core, restauraciÃ³n y accesos con distintos perfiles; revisiÃ³n antes de datos reales. |

RecomendaciÃ³n: completar fase 2 y observabilidad antes de habilitar operaciones de escritura. Evitar acceso a Docker socket desde la interfaz; no convertir el centro en consola de comandos.

## InstalaciÃ³n v5 (sobre AMG raÃ­z existente)

Esta entrega es un **overlay acumulativo** de v2/v3/v4 + v5, no un reemplazo de todo el monorepo. Conserva .env reales, archivos de credenciales, bases, volÃºmenes y proyecto landing. Respaldar Core y bases de cada producto antes de reconstruir.

### 1. Configurar .env.hub

Agregar estas variables (sin sustituir otras; vÃ©ase .env.control-center.example):

```dotenv
AMG_CONTROL_CENTER_URL=https://admin.amgdeveloper.cl
AMG_CONTROL_CENTER_SECRET=<valor aleatorio exclusivo>
AMG_CONTROL_CENTER_NODE_ENV=production
AMG_CONTROL_CENTER_APP_URL=https://admin.amgdeveloper.cl
AMG_CONTROL_CENTER_CORE_URL=https://auth.amgdeveloper.cl
AMG_CONTROL_CENTER_SESSION_COOKIE=__Host-amg_cc
```

Generar localmente, por ejemplo con Node 20:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

No publicar ni copiar a Git el valor. Los scripts toman estas variables desde `.env.hub`. Si ya configuraste Vitaria v3, conservar `AMG_SSO_VITARIA_SECRET` y su correspondencia en Render. **CLI de Core siempre con --env-file .env.hub.**

### 2. PublicaciÃ³n

El centro escucha solo en `127.0.0.1:3110` en el host. No hay nginx en `:80`; por eso el ingress remoto aplicado es:

```text
admin.amgdeveloper.cl -> http://127.0.0.1:3110
catch-all             -> http_status:404
```

Cloudflared corre como servicio Windows con token remoto. El tÃºnel real se llama `amg-proyectos` y fue descubierto por API: el ID del archivo local `C:\ProgramData\cloudflared\ea876c59-f9b0-4b16-9e47-1225734fe8f8.json` estaba obsoleto y devolvÃ­a `Configuration for tunnel not found`. `ops\publish-control-center.ps1` ya no usa ese ID: lista tÃºneles de la cuenta y selecciona `amg-proyectos` por nombre.

Procedimiento usado, sin guardar secretos en archivos ni Git:

```powershell
$env:CF_API_TOKEN = '<token con permiso Tunnel:Edit>'
powershell -NoProfile -ExecutionPolicy Bypass -File ops\publish-control-center.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File ops\publish-control-center.ps1 -Apply
powershell -File ops\start-control-center.ps1
Restart-Service Cloudflared -Force   # ejecutarlo como administrador; tambiÃ©n sirve el menÃº Nilesoft "Reiniciar tÃºnel (admin)"
```

Tras aplicar el ingress, el connector siguiÃ³ sirviendo la regla vieja `:80` hasta reiniciar Cloudflared. No hace falta reiniciar el PC. `https://admin.amgdeveloper.cl/health` quedÃ³ en `200`.

**Pendiente:** crear polÃ­tica de Cloudflare Access o equivalente para el dominio, permitir exclusivamente la identidad operadora y exigir MFA. Core todavÃ­a no tiene MFA nativa. El SSO impide entrar con cuentas no operadoras, pero Access/MFA no debe considerarse completado. No se imprimieron ni guardaron tokens ni credenciales R2; las credenciales compartidas en el chat deben rotarse.

### 3. Actualizar
En raÃ­z Amg, PowerShell (Docker Desktop iniciado):

```powershell
powershell -File ops/backup-core.ps1
powershell -File ops/update-workspace-sso.ps1
```

El script detecta el centro si las variables nuevas se configuraron con el dominio y secreto de longitud suficiente, integra el nuevo servicio al mismo compose y reconstruye todos los actores locales para usar el cliente 0.1.3. Puede haber interrupciÃ³n; preservar volÃºmenes, no usar `down -v`. Validar `https://auth.amgdeveloper.cl/health` y `http://localhost:3110/health`. El health local del centro solo indica que el proceso responde.

El arranque del centro es independiente: `start-amg.ps1` levanta Core y Portafolio, `start-control-center.ps1` levanta solo el centro cuando AMG estÃ¡ activo y `stop-control-center.ps1` lo detiene sin apagar AMG. Para rebuilds incrementales usar siempre los tres overlays (`docker-compose.dev.yml`, `docker-compose.hub.yml`, `docker-compose.control-center.yml`) con `--env-file .env.hub`; no usar `--remove-orphans`, porque puede apagar el centro.

`ops\amg-lib.ps1` corrige `Get-HttpCode` para que `curl` solo aporte el cÃ³digo y no el body; sin eso, la prueba de Core devolvÃ­a `000` aunque el servicio respondiera. El marker `ops\state\amg.up` debe existir y Core debe responder `200` antes de iniciar el centro. En la entrada de Nilesoft â€œControl Centerâ€ el botÃ³n de arranque queda deshabilitado hasta que se cumple esa condiciÃ³n; â€œDetenerâ€ se habilita solo con `ops\state\control-center.up`.

Si quedÃ³ un marcador o lock viejo: `powershell -File ops\start-control-center.ps1 -Clean`. Para que los cambios de cÃ³digo del centro entren en el contenedor:

```powershell
docker compose -f docker-compose.dev.yml -f docker-compose.hub.yml -f docker-compose.control-center.yml --env-file .env.hub up -d --build --force-recreate core control-center
```

Si un rebuild se corta por red al bajar dependencias de Portafolio, reconstruir solo `core control-center` con las imÃ¡genes ya formadas y `--no-build`. Si se retiran las dos variables, quitar tambiÃ©n el acceso del Tunnel evitando un contenedor huÃ©rfano. La configuraciÃ³n Compose de producciÃ³n recibe las dos variables opcionales de Core, pero el overlay estÃ¡ preparado para el stack dev+hub actual, no una topologÃ­a de producciÃ³n nueva.

### 4. Operador
Si creaste el operador de la v4, **reutilÃ­zalo**. Si no lo creaste:

```powershell
powershell -File ops/create-platform-admin.ps1
```

El correo debe ser nuevo, privado y distinto de la demo; contraseÃ±a aleatoria exclusiva. El CLI devuelve el ID estable para Vitaria. No se incluyen credenciales por defecto. El grant no se asigna desde pÃ¡ginas pÃºblicas. Para revocar usar powershell -File ops/revoke-platform-admin.ps1.

### 4.1. Login, retornos y cambio de cuenta

El flujo definitivo usa Core como Ãºnica autoridad; no se aÃ±adiÃ³ un segundo formulario de contraseÃ±a en admin. El cliente envÃ­a `return_to` relativo y `return_url` absoluto del mismo origen en `packages/auth-client/src/login.ts:32`, porque `authorizeSchema` del Core consume `return_url`. /login del Core respeta ese valor absoluto aunque ya exista sesiÃ³n central (`apps/core/public/assets/amg.js:441`), evitando caer en `/`.

Cuando el destino es Control Center, Core muestra â€œAccede al Control Centerâ€ e â€œIngresa con tu cuenta operadora de AMG para continuarâ€ y oculta el enlace de registro (`apps/core/public/assets/amg.js:613`, `:640`). El destino externo sigue rechazado por `internalDestination`; `return_url` nunca se usa para redirect abierto.

La entrada privada dice â€œIngresar como operadorâ€ y ofrece â€œEntrar con otra cuentaâ€ (`apps/control-center/src/view.mjs:10`). Esa acciÃ³n llama a `/auth/logout`, cierra la sesiÃ³n central y la cookie `__Host-amg_cc`, y reinicia el SSO. Solo una cuenta con grant de operador llega al dashboard; para dos operadores simultÃ¡neos usar otro perfil o ventana privada del navegador.

### 5. Vitaria Render
Actualizar los archivos de projects/clinica-salud-vital incluidos, incluyendo el paquete vendor/amg-auth-client-0.1.3.tgz y su package-lock.json. Mantener el callback /api/auth/callback y el secreto v3 compartido correspondiente. Fase 4 retiró el panel global: no configurar `VITARIA_PLATFORM_ADMIN_ENABLED`, `VITARIA_PLATFORM_ADMIN_SUB` ni `AMG_SSO_INTROSPECT` para abrir un panel administrativo; las cuentas `platformAdmin` son rechazadas por Vitaria y las rutas AMG `/auth/admin`, `/launch/:slug`, `/saas` y `/super-admin` no sirven como entrada global.

Conservar `DATABASE_URL_SUPERADMIN` solo para las operaciones nativas de negocio/RBAC que aún existan y las migraciones 032/037; no habilitar acceso global con datos reales de salud en una instancia demo. Revisar la rotaciÃ³n de todas las credenciales anteriormente expuestas con procedimiento de migraciÃ³n; no cambiar claves de cifrado de datos sin plan.

### 6. VerificaciÃ³n funcional tras desplegar

Resultados comprobados el 2026-12-16:

- `https://admin.amgdeveloper.cl/health` -> `200`; `https://auth.amgdeveloper.cl/health` -> `200`; `https://portafolio.amgdeveloper.cl/` -> `200`; `http://localhost:3110/health` -> `200`.
- Ingress remoto del tÃºnel: `16` reglas, `admin.amgdeveloper.cl -> http://127.0.0.1:3110` y catch-all `404`; el resto de rutas quedÃ³ igual. La regla antigua `:80` dio `502` hasta reiniciar Cloudflared.
- Cadena desde `/dashboard`: `admin -> /api/sso/authorize -> /login -> /auth/callback -> /dashboard`, con `dashboard_status=200`. Sin sesiÃ³n local pero con sesiÃ³n central: `admin -> authorize -> callback -> dashboard`, tambiÃ©n `200`.
- Query del authorize verificado: `client_id,redirect_uri,response_type,return_to,return_url,state`; `return_url_present=true` en `/login`.
- Dashboard con operador autorizado: `operador_autorizado=true`. Cuenta demo y owner normal siguen denegados. `/auth/logout` termina en `https://admin.amgdeveloper.cl/` y permite reiniciar con otra cuenta.
- ReconstrucciÃ³n incremental: imÃ¡genes `amg-core` y `amg-control-center` recreadas con `--no-build` tras un corte de red al construir Portafolio; `docker ps` mostrÃ³ ambos contenedores activos y el center `healthy`.
- Pruebas: `npm test -w @bentlyy/auth-client` -> 44/44; `node --test apps/control-center/tests/view.test.mjs` -> 2/2; `node --check apps/core/public/assets/amg.js` OK; `npm run typecheck` de auth-client y platform OK.
- El helper temporal `C:\Users\garay\AppData\Local\Temp\opencode\amg-verify-public-admin.mjs` realiza la verificaciÃ³n pÃºblica sin imprimir contraseÃ±a ni `state`; no es parte del repo.

Pendiente de verificaciÃ³n en navegador real o con Access configurado:

- Pasar MFA de Cloudflare Access, iniciar sesión con operador y revisar las siete secciones. No aparece Control Center como producto del catálogo.
- Entrar directamente a `/auth/admin`, `/saas` o `/super-admin` -> sin panel administrativo; el puente `POST /launch/:slug` del centro responde `404`.
- Cambiar entre demo y operador en ventanas separadas; revocar el operador solo en un fixture, no en producciÃ³n.
- Comprobar el estado real de cada producto: con los productos detenidos el dashboard mostrÃ³ `estados_en_linea=0` y `estados_sin_configurar=0`, consistente con ese estado. Con los servicios arriba se validÃ³ previamente `12/12 En lÃ­nea`. La etiqueta â€œconfiguradoâ€ no equivale a disponible.

## ValidaciÃ³n del cÃ³digo de esta entrega

- CompilaciÃ³n de `core`, `portafolio` y `control-center` en Docker: las imÃ¡genes de Core y Control Center se construyeron y recrearon correctamente; la de Portafolio se interrumpiÃ³ por `EIDLETIMEOUT` de npm al resolver `swc`, sin afectar al centro.
- Pruebas dirigidas: auth-client 44/44, vista del Control Center 2/2, `node --check` de `amg.js`, typechecks de auth-client y platform. Los tests de Platform conservan 3 fallos SEO preexistentes, fuera del alcance del centro.
- Prueba HTTP aislada con Core + Control Center + Next reales y 12 servidores fixture del middleware SSO: demo denegada en centro y con permisos normales en los 12, apertura privada explÃ­cita, estado OAuth, CSRF, cambio de cuenta y logout. Los fixtures validan protocolo y rutas, no conectan las BD/mÃ³dulos reales de negocio.
- ValidaciÃ³n pÃºblica posterior al despliegue: cadena SSO completa, `dashboard 200`, operador autorizado, logout y health verificados. No se comprobÃ³ la experiencia visual final en navegador real ni la capa de Cloudflare Access/MFA, aÃºn pendiente.
- La v4 ya probÃ³ la compilaciÃ³n de los nueve sistemas; la v5 mantiene sus consultas de negocio, actualiza el cliente vendorizado y la navegaciÃ³n administrativa. No se modificÃ³ `apps/landing` ni se usÃ³ ingress de nginx.
- El portafolio mantiene dos advertencias Next existentes de fuentes e imÃ¡genes. El lint independiente de Next config usa require preexistente (build correcto). No afecta a la separaciÃ³n.

## Estado operativo y precauciones finales

- No usar `down -v`, no borrar volÃºmenes, no reconstruir Core sin `--env-file .env.hub` y no tocar secretos ni bases sin backup.
- Este workspace no es repositorio Git; no se hizo commit ni push.
- La instalaciÃ³n raÃ­z es `C:\Users\garay\OneDrive\Escritorio\Amg`; la referencia v5 sigue en `C:\Users\garay\OneDrive\Escritorio\AMG-Completo-Control-Center\Amg` y el backup previo en `C:\Users\garay\OneDrive\Escritorio\Amg\backups\pre-v5-20261216`.
- Los tokens de Cloudflare y credenciales R2 compartidos durante la sesiÃ³n deben rotarse; no se guardaron en este documento ni en scripts. No imprimir contraseÃ±as ni tokens en consolas compartidas.



