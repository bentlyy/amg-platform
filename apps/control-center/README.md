# AMG Control Center

Cliente SSO interno de AMG Core. Aplicación Express con SSR heredado, UI React/Vite aditiva y SQLite local para snapshots/auditoría operativa.

- Host: `admin.amgdeveloper.cl` (loopback local en despliegue).
- Identificador SSO: `control-center`.
- Rutas UI: `/` (entrada), `/dashboard?section=...`, `/systems/:slug` (SSR); `/ui/dashboard?section=...`, `/ui/systems/:slug` (React), `POST /systems/:slug/refresh` (CSRF).
- Rutas JSON de la UI: `GET /api/control-center/ui/dashboard` y `GET /api/control-center/ui/systems/:slug`; reutilizan el BFF y requieren sesión operadora.
- Comandos v2: `POST /api/control-center/v2/actions/:actionId` (CSRF/Origin, catálogo por integración, RBAC, confirmación, idempotencia, lock y auditoría). La ficha de sistema expone el panel "Administrar".
- Sin acceso admin heredado: no hay rutas `/launch/:slug`, `/auth/admin` ni paneles globales de producto.
- Collector: embebido por defecto en el proceso web o 24/7 con `npm run collector -w @amg/control-center`; ambos comparten SQLite/manifest y usan lock para no solaparse.
- Auth: `/auth/callback`, `/auth/logout`.
- Datos centrales (usuarios/orgs/suscripciones/pagos/auditoría Core) provienen de Core por BFF; métricas de producto se recolectan por adapters/read-model (`v2` preferido, fallback `v1`) y se guardan como snapshots en SQLite local.
- Contrato compartido y versionado: `packages/control-center-contract` (Zod); normalize v2 conserva `null` como "no medido", expone el catálogo declarado y valida el catálogo de acciones/comandos.


## Configuración

Variables principales (normalmente en `.env.hub`):
- `CORE_URL` / `CORE_INTERNAL_URL` / `APP_URL` / `AMG_SSO_CLIENT_SECRET`
- `CONTROL_CENTER_DB_PATH` (default `./data/control-center.sqlite`)
- `CONTROL_CENTER_POLL_MS` (default `60000`), `CONTROL_CENTER_CONCURRENCY` (default `4`), `CONTROL_CENTER_STALE_MS` (default `180000`), `CONTROL_CENTER_COVERAGE_WINDOW_MS` (default `86400000`), `CONTROL_CENTER_PRUNE_MS` (default `3600000`).
- `CONTROL_CENTER_COLLECTOR_MODE=embedded|worker|off` (default `embedded`; `worker` deja el HTTP solo como lector).
- `CC_<SLUG>_METRICS_SECRET` por instalación (declarado como `secretRef`); `AMG_CONTROL_CENTER_METRICS_SECRET` queda solo como fallback transitorio.
- `CONTROL_CENTER_MFA_MODE=stepup` y `CONTROL_CENTER_MFA_SECRET` (paso externo para escrituras en producción; MFA real sigue en Fase 5).
- `CC_<SLUG>_URL` por integración (ej. `CC_VITARIA_URL=https://...`) o `PRODUCT_PROBE_ORIGINS` (JSON por slug) para habilitar sonda/adapter.
- `CONTROL_CENTER_INTEGRATIONS_FILE` (default repo `config/integrations.json`) y `AMG_CONTROL_CENTER_PRODUCTS` (CSV de slugs para filtrar el catálogo).
- El registro activo de 12 integraciones vive en `config/integrations.json`; no hay listas hardcodeadas en loader/router/vista.


## Pruebas

```powershell
npm test -w @amg/control-center
npm run typecheck -w @amg/control-center
npm run build -w @amg/control-center
```
