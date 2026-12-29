# Decisión de lanzamiento — 28 de diciembre de 2026

**El acceso global de demostración ya fue retirado.** La organización del usuario demo tiene 13 asignaciones manuales (12 productos, incluido Vitaria, y el hub), sin pagos. La otra organización no tiene productos asignados. La cuenta demo debe conservar sus características y usar las mismas reglas de acceso que cualquier otra cuenta. Vitaria está en el alcance aunque su conectividad sigue pendiente.

## Recuperación comprobada en este host

`powershell -File ops/backup-local-platform.ps1` genera conjuntos nuevos en `%LOCALAPPDATA%\AMG-Private`. Se restauraron Core, Centro y nueve bases SQLite en memoria, comprobando integridad y claves foráneas. Se restauraron además las dos bases PostgreSQL locales y la base MariaDB local en contenedores desechables sin red. Los originales nunca se montan para escritura en los auxiliares. Estas instantáneas son independientes, no una transacción global.

Los ensayos relacionales comprueban carga de esquema y datos, no recuperación de privilegios, roles de login ni servicios. Inventariar y respaldar roles, permisos, configuración, claves, adjuntos, objetos R2 y el PostgreSQL efectivo de Render. Probar un arranque completo desde una copia externa cifrada. Acordar retención y monitorizar espacio (los scripts no eliminan conjuntos viejos). Las copias locales no protegen ante pérdida del host.

Desde la sesión interactiva del operador y con Docker y Python disponibles, registrar `powershell -File ops/register-tasks.ps1` y verificar la primera ejecución real con `Get-ScheduledTaskInfo -TaskName AMG-Core-Backup`. No asumir que una tarea registrada se ha ejecutado.

## Identidad y corte

Antes de recrear Core, proveer `AMG_SESSION_SECRET` y `AMG_SSO_ROOT_SECRET` por el entorno privado. Con `SEED_MODE=demo`, `AMG_SSO_CLIENT_SECRET` corresponde al portafolio y cada producto requiere su `AMG_SSO_<SLUG>_SECRET` igual al secreto configurado en su cliente. El seed valida estas claves antes de empezar. `DEMO_PASSWORD` solo es necesario para crear la cuenta por primera vez. Un contenedor actualmente sano no acredita que estas variables estén listas para un reinicio. Coordinar la rotación con los clientes antes de cambiar valores en uso.

1. Aprobar matriz organización → productos, cuentas operadoras y alcance de Vitaria. Preparar dos organizaciones y cuentas sintéticas en un staging aislado (sin correo real, webhooks, alertas ni túnel de producción).
2. El override candidato es `docker-compose.hub-production.yml`, **último** después de dev y hub. Usa `prod`, que el Dockerfile traduce a `seed-prod`. Este seed actualiza catálogo y clientes: revisar URL, precio, suscripciones y callbacks en la copia. Conservar la cuenta demo y sus asignaciones.
3. Proveer secretos de sesión y raíz SSO mediante un gestor privado. La validación `docker compose --env-file .env.hub -f docker-compose.dev.yml -f docker-compose.hub.yml -f docker-compose.hub-production.yml config --quiet` se ha comprobado: falla sin ambos secretos y acepta valores de ensayo. Coordinar rotación y reprovisión de clientes SSO; no reemplazar claves unilateralmente. No imprimir `config` completo. Antes del corte, incorporar el override en todos los arranques operativos: hoy los scripts normales siguen configurados para demo.
4. Validar acceso concedido y denegado, aislamiento entre organizaciones, rol operador, logout y revocación con cuentas dedicadas. `ops/verify-sso.mjs` usa dominios públicos: no usar como sustituto de un ensayo aislado. Ejecutarlo en el destino aprobado con variables privadas `AMG_TEST_EMAIL` y `AMG_TEST_PASSWORD`, y repetir `--admin` con operador de pruebas.
5. Corregir destino/DNS de Vitaria y verificar instalación y entorno, no apuntar las sondas al demo local para conseguir un resultado verde. Ejecutar `node ops/verify-integrations.mjs --online --env-file .env.hub`. El último resultado fue 11/12. Si se aplaza Vitaria, retirar explícitamente su oferta y acceso del alcance aprobado.

## Seguridad y promoción

- Credenciales trasladadas fuera de OneDrive a `%LOCALAPPDATA%\AMG-Private`. Mover a un gestor de secretos, revisar historial/papelera sincronizados, rotar tokens Cloudflare y R2 en el proveedor y validar la revocación. El traslado no revoca copias antiguas.
- Cambios candidatos de lockfiles: backend AgroBot y Taller quedaron con cero alertas críticas en `npm audit --omit=dev`, con 1 y 12 altas respectivamente. No se reconstruyeron esas imágenes. Resolver altas aplicables en estos y demás proyectos, instalar con el lockfile en staging, probar y auditar las imágenes que se promoverán. No aplicar actualizaciones mayores forzadas a producción.
- Verificar HSTS y política CSP en las respuestas públicas de cada dominio. Probar CSP en modo informe con formularios, navegación, imágenes y autenticación antes de hacerla obligatoria; no habilitar preload de todos los subdominios sin inventario HTTPS.
- Registrar versión de imágenes y configuración anterior, responsable de guardia, ventana y punto de reversión. Ante un fallo, detener el alta de clientes y conservar escrituras; no reabrir acceso global con DEMO_MODE ni restaurar encima de datos posteriores sin conciliación.
