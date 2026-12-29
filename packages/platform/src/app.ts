import express, { type Express } from 'express';
import path from 'node:path';
import { existsSync, readdirSync } from 'node:fs';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { errorHandler, notFound, AppError } from './shared/http.js';
import { logger } from './shared/logger.js';
import { assetVersion, htmlPages, assetHeaders, ASSET_MAX_AGE_MS, HTML_CACHE_CONTROL } from './shared/assets.js';
import { platformConfig } from './config.js';
import { authRequired, clearSessionCookie, cookieParser, sessionFromRequest } from './http/middleware.js';
import { authRouter } from './http/auth-routes.js';
import { logout } from './auth/service.js';
import { resolveLogoutRedirect } from './sso/service.js';
import { accountRouter } from './http/account-routes.js';
import { controlCenterRouter } from './http/control-center-routes.js';
import { configureControlCenter } from './domain/control-center.js';
import { productsRouter } from './http/products-routes.js';
import { findProductBySlug } from './domain/products.js';
import { FICHAS_PRODUCTO } from './seo/fichas-producto.js';
import { renderFichaProducto } from './seo/render.js';
import { PAGINAS_SEO } from './seo/paginas.js';
import { renderIndiceBlog, renderPaginaSeo } from './seo/render-pagina.js';
import { ssoRouter } from './http/sso-routes.js';
import { createPrototypesRouter } from './http/prototypes-routes.js';
import { getCoreDb } from './db/init.js';
import { countOrganizations } from './domain/organizations.js';
import { countUsers } from './domain/users.js';
import { ensurePlatformSeed } from './seed.js';
import { expireDueSubscriptions } from './domain/subscriptions.js';
import { pruneExpiredSessions } from './domain/sessions.js';
import { confirmCheckout } from './billing/checkout.js';
import { obtenerProveedor } from './billing/index.js';
import { MercadoPagoProvider } from './billing/mercadopago.js';

/** Request con el cuerpo crudo que deja `express.json({ verify })`. */
type RequestWithRawBody = express.Request & { rawBody?: string };

export interface PlatformAppOptions {
  /** Carpeta con la UI (landing, login, mi cuenta). Opcional: solo API. */
  staticDir?: string;
  /** Rutas de página que exigen sesión del Core. */
  protectedPages?: string[];
  /** Carpeta privada con los HTML de prototipos. Nunca se sirve como estático. */
  prototypeDir?: string;
}

export function createPlatformApp(options: PlatformAppOptions = {}): Express {
  const app = express();
  getCoreDb();
  ensurePlatformSeed();
  configureControlCenter();

  /**
   * VENCIMIENTO AL ARRANQUE. `expireDueSubscriptions` marca `expired` las
   * suscripciones cuyo periodo ya pasó (el acceso igual se corta por fecha, pero
   * la fila queda mintiendo como `active`). Es idempotente, así que correrla en
   * cada arranque es seguro y evita tener que agendar un cron para lo mínimo.
   */
  try {
    const vencidas = expireDueSubscriptions();
    if (vencidas > 0) logger.info(`Suscripciones vencidas marcadas al arranque: ${vencidas}`);
  } catch (e) {
    logger.error('No se pudieron marcar las suscripciones vencidas', (e as Error).message);
  }

  /**
   * LIMPIEZA DE SESIONES AL ARRANQUE. Marca las vencidas y borra las que ya
   * estaban muertas hace mas de la retencion. Es idempotente y barata; el
   * intervalo periodico lo agenda el proceso que sirve la web (landing).
   */
  try {
    const { expired, deleted } = pruneExpiredSessions();
    if (expired > 0 || deleted > 0) {
      logger.info(`Sesiones limpiadas al arranque: ${expired} vencidas, ${deleted} eliminadas`);
    }
  } catch (e) {
    logger.error('No se pudieron limpiar las sesiones vencidas', (e as Error).message);
  }

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    helmet({
      // Fase de observación: se publica en modo reporte para medir violaciones
      // reales antes de bloquear recursos del login y del SSO.
      contentSecurityPolicy: {
        reportOnly: true,
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: ["'none'"],
          objectSrc: ["'none'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          manifestSrc: ["'self'"],
        },
      },
      crossOriginEmbedderPolicy: false,
      // El SSO redirige entre el Core y los subdominios: sin esto el navegador
      // bloquea la respuesta por CORS en el canje del código.
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  // `verify` deja el cuerpo crudo para el webhook de MercadoPago: la firma se
  // calcula sobre los bytes exactos que llegaron, no sobre una re-serialización.
  app.use(express.json({
    limit: '1mb',
    verify: (req, _res, buf) => { if (buf.length > 0) (req as RequestWithRawBody).rawBody = buf.toString('utf8'); },
  }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.use(cookieParser);
  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 1000,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
    }),
  );

  /**
   * /health responde por internet, así que NO incluye el detalle de los fallos:
   * con eso, un atacante sabría si el problema es el archivo de clientes o la
   * base. Solo dice "anda" o "no anda".
   */
  const health = (_req: express.Request, res: express.Response) => {
    try {
      getCoreDb();
      res.json({ ok: true, service: 'amg-platform', core: platformConfig.coreUrl });
    } catch {
      res.status(503).json({ ok: false, service: 'amg-platform' });
    }
  };
  app.get('/health', health);
  app.post('/health', health);

  app.get('/api/meta', (_req, res) =>
    res.json({
      name: platformConfig.appName,
      core: platformConfig.coreUrl,
      session_days: platformConfig.sessionDays,
      sso_code_ttl: platformConfig.ssoCodeTtlSeconds,
      demo_mode: platformConfig.demoMode,
    }),
  );

  // Solo diagnóstico para ops, en local o por header. Jamás en producción.
  app.get('/api/_diagnostico', (req, res) => {
    if ((platformConfig.isProd || platformConfig.coreUrl.startsWith('https://')) && (!process.env.CORE_DIAGNOSTICO_KEY || req.get('x-amg-diagnostico') !== process.env.CORE_DIAGNOSTICO_KEY)) {
      return res.status(404).json({ error: 'No existe' });
    }
    return res.json({
      db: platformConfig.dbPath,
      users: countUsers(),
      organizations: countOrganizations(),
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/account', accountRouter);
  app.use('/api/control-center', controlCenterRouter);
  app.use('/api/products', productsRouter);
  app.use('/api/sso', ssoRouter);
  app.use('/api/prototypes', createPrototypesRouter(path.resolve(options.prototypeDir ?? path.join(process.cwd(), 'prototipos'))));

  /**
   * WEBHOOK DE MERCADO PAGO
   *
   * La notificación solo dice "hubo un pago". La URL pública es un bocinazo:
   * cualquiera puede llamarla. Por eso este handler, antes de tocar base de
   * datos, (1) si hay `MERCADOPAGO_WEBHOOK_SECRET` verifica la firma HMAC y
   * (2) SIEMPRE re-consulta el pago a MP con nuestro token y comprueba que
   * `external_reference` sea la nuestra. Sin secreto no se confía en el cuerpo
   * del webhook: la garantía es la respuesta autenticada de MP.
   *
   * Respuestas: 2xx para MP = "procesado, no vuelvas a insistir". Un 5xx hace
   * que MP reintente (útil si la API de MP falló de forma transitoria); un 4xx
   * (firma inválida, pago no aprobado) también para el reenvío, porque repetir
   * no va a arreglar nada.
   */
  app.post('/api/billing/webhook/mercadopago', (req, res, next) => {
    (async () => {
      const provider = obtenerProveedor('mercadopago');
      if (!(provider instanceof MercadoPagoProvider)) {
        throw new AppError(503, 'La pasarela MercadoPago no está registrada');
      }
      const rawBody = (req as RequestWithRawBody).rawBody ?? '';
      const signature = req.get('x-signature') ?? undefined;
      const requestId = req.get('x-request-id') ?? undefined;

      try {
        const reference = await provider.referenceFromNotification(rawBody, signature, requestId);
        await confirmCheckout({ provider: 'mercadopago', providerReference: reference, rawBody, signature });
      } catch (error) {
        const status = error instanceof AppError ? error.status : 500;
        if (status >= 500) {
          // Error de infraestructura: MP reintentará en unos minutos.
          throw error;
        }
        logger.warn(`Webhook MP descartado: ${error instanceof Error ? error.message : 'desconocido'}`);
      }

      return res.json({ ok: true });
    })().catch(next);
  });

  /**
   * Alias `/api/logout` (y `/api/sso/logout`): los productos (auth-client)
   * redirigen aca desde su `auth/logout` para cerrar la sesion CENTRAL. Sin esta
   * ruta el "Salir" aterrizaba en `404 No existe GET /api/logout` y la sesion
   * seguia viva.
   *
   * GET y POST: el navegador puede llegar por link o por formulario. No exige
   * sesion: cerrar una sesion que ya no existe debe responder igual de bien.
   *
   * RP-initiated logout: con `client_id` + `post_logout_redirect_uri` el destino
   * se valida SOLO contra los `logout_redirect_uris` de ese cliente; si no esta
   * registrado se vuelve a su destino por defecto. Sin `client_id` se mantiene
   * compatibilidad con `?redirect=`, filtrado por los hosts de la plataforma.
   * Un destino arbitrario jamas se obedece (open-redirect).
   */
  const centralLogout = (req: express.Request, res: express.Response) => {
    const session = sessionFromRequest(req);
    if (session) logout(session.sessionId);
    clearSessionCookie(res);
    const clientId = typeof req.query.client_id === 'string' ? req.query.client_id : undefined;
    const candidate =
      (typeof req.query.post_logout_redirect_uri === 'string' ? req.query.post_logout_redirect_uri : undefined) ??
      (typeof req.query.redirect === 'string' ? req.query.redirect : undefined);
    return res.redirect(302, resolveLogoutRedirect(clientId, candidate));
  };
  app.use('/api/logout', centralLogout);
  app.use('/api/sso/logout', centralLogout);

  if (options.staticDir) {
    const dir = path.resolve(options.staticDir);
    // Con la huella en la URL, `immutable` es seguro: si el archivo cambia, la URL
    // cambia con el. Sin ella, un despliegue no llegaba al navegador hasta que
    // expiraba el TTL de Cloudflare, y peor: mezclaba un JS viejo con uno nuevo.
    const version = assetVersion(dir);

    const leer = htmlPages(dir, version);
    const page = (name: string) => (_req: express.Request, res: express.Response, next: express.NextFunction) => {
      if (!existsSync(path.join(dir, name))) return next();
      res.setHeader('Cache-Control', HTML_CACHE_CONTROL);
      res.type('html').send(leer(name));
    };

    const escaparHtml = (valor: string) =>
      valor.replace(/[&<>"']/g, (caracter) => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[caracter] ?? caracter
      ));

    const paginaProducto = (req: express.Request, res: express.Response, next: express.NextFunction) => {
      const producto = findProductBySlug(req.params.slug);
      if (!producto || producto.status !== 'active') return next();

      const canonica = `${platformConfig.coreUrl}/productos/${encodeURIComponent(producto.slug)}`;
      const ficha = FICHAS_PRODUCTO[producto.slug] ?? {
        titulo: `${producto.name} · AMG`,
        descripcion: producto.description.slice(0, 160),
        resumen: producto.description,
        publico: producto.tagline ?? producto.name,
        problemas: [],
        funcionamiento: [],
        caso: '',
        faq: [],
        relacionados: [],
      };
      const titulo = ficha.titulo;
      const descripcion = ficha.descripcion;
      const contenido = renderFichaProducto(producto, ficha, canonica, platformConfig.coreUrl);

      const html = leer('producto.html')
        .split('__SEO_TITLE__').join(escaparHtml(titulo))
        .split('__SEO_DESCRIPTION__').join(escaparHtml(descripcion))
        .split('__SEO_CANONICAL__').join(escaparHtml(canonica))
        .split('__SEO_CONTENT__').join(contenido);

      res.setHeader('Cache-Control', HTML_CACHE_CONTROL);
      return res.type('html').send(html);
    };

    const enviarPaginaSeo = (
      res: express.Response,
      ruta: string,
      titulo: string,
      descripcion: string,
      contenido: string,
    ) => {
      const canonica = `${platformConfig.coreUrl}${ruta}`;
      const html = leer('pagina-seo.html')
        .split('__SEO_TITLE__').join(escaparHtml(titulo))
        .split('__SEO_DESCRIPTION__').join(escaparHtml(descripcion))
        .split('__SEO_CANONICAL__').join(escaparHtml(canonica))
        .split('__SEO_CONTENT__').join(contenido);
      res.setHeader('Cache-Control', HTML_CACHE_CONTROL);
      return res.type('html').send(html);
    };

    // Las URLs con `.html` redirigen a su version limpia para que Google no
    // indexe dos veces la misma pagina y los enlaces internos viejos sigan vivos.
    const publicRedirects: Record<string, string> = {
      '/index.html': '/',
      '/producto.html': '/productos',
      '/pagina-seo.html': '/',
      '/productos.html': '/productos',
      '/sistemas.html': '/sistemas',
      '/soluciones.html': '/soluciones',
      '/nosotros.html': '/nosotros',
      '/contacto.html': '/contacto',
      '/privacy.html': '/privacy',
    };
    for (const [desde, hacia] of Object.entries(publicRedirects)) {
      app.get(desde, (_req, res) => res.redirect(301, hacia));
    }
    app.get('/prototipos.html', (_req, res) => res.redirect(301, '/prototipos'));
    app.get('/prototipos-publicos.html', (_req, res) => res.redirect(301, '/prototipos-publicos'));

    // TODO el HTML se sirve con la huella en los assets, no solo el hub. Si un
    // `.html` lo entregara `express.static`, iria sin `?v=` y el navegador (o
    // Cloudflare) seguiria sirviendo un `landing.js` viejo —immutable, un ano—
    // mezclado con el HTML nuevo: el navbar de ayer con la pagina de hoy. Se
    // registran antes del static para ganarle el orden de rutas.
    for (const archivo of readdirSync(dir)) {
      if (archivo === 'prototipos.html' || archivo === 'pagina-seo.html') continue;
      if (archivo.endsWith('.html')) app.get(`/${archivo}`, page(archivo));
    }

    app.use(
      express.static(dir, {
        index: false,
        // `maxAge` son MILISEGUNDOS, no un `Cache-Control` completo: pasarle el
        // header entero devuelve `undefined` y no escribe nada. El `immutable` va
        // en `setHeaders` abajo. Ver `assetHeaders`.
        maxAge: platformConfig.isProd ? ASSET_MAX_AGE_MS : 0,
        setHeaders(res, filePath) {
          // El HTML se pide siempre: es el que trae el `?v=` de esta entrega.
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', HTML_CACHE_CONTROL);
            return;
          }
          if (platformConfig.isProd) assetHeaders(res);
        },
      }),
    );

    // Público
    app.get('/', page('index.html'));
    app.get('/productos', page('productos.html'));
    app.get('/precios', page('productos.html'));
    app.get('/prototipos-publicos', page('prototipos-publicos.html'));
    app.get('/contacto', page('contacto.html'));
    app.get('/privacy', page('privacy.html'));
    app.get('/privacidad', page('privacy.html'));
    app.get('/sistemas', page('sistemas.html'));
    app.get('/soluciones', page('soluciones.html'));
    app.get('/nosotros', page('nosotros.html'));
    app.get('/productos/:slug', paginaProducto);
    app.get('/blog', (_req, res) => enviarPaginaSeo(
      res,
      '/blog',
      'Blog de AMG: guías prácticas para negocios en Chile',
      'Guías cortas sobre talleres, clínicas, reservas y gestión de negocios en Chile, con demos interactivas de los sistemas AMG.',
      renderIndiceBlog(PAGINAS_SEO, platformConfig.coreUrl),
    ));
    for (const pagina of PAGINAS_SEO) {
      app.get(pagina.ruta, (_req, res) => enviarPaginaSeo(
        res,
        pagina.ruta,
        pagina.titulo,
        pagina.descripcion,
        renderPaginaSeo(pagina, `${platformConfig.coreUrl}${pagina.ruta}`, platformConfig.coreUrl),
      ));
    }

    // Autenticación
    app.get('/login', page('auth.html'));
    app.get('/registro', page('auth.html'));
    app.get('/recuperar', page('auth.html'));
    app.get('/reset', page('auth.html'));
    app.get('/verificar-email', page('auth.html'));
    app.get('/invitacion', page('auth.html'));

    // Cuenta (el JS de la página valida la sesión y redirige al login)
    app.get('/mi-cuenta', page('cuenta.html'));
    app.get('/mis-aplicaciones', page('aplicaciones.html'));
    app.get('/contratar', page('contratar.html'));
    app.get('/prototipos', authRequired, page('prototipos.html'));

    for (const protectedPage of options.protectedPages ?? []) {
      app.get(protectedPage, page('aplicaciones.html'));
    }
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

export function startPlatform(options: PlatformAppOptions = {}): void {
  const app = createPlatformApp(options);
  app.listen(platformConfig.port, () => {
    logger.info(`AMG central en ${platformConfig.coreUrl} (puerto ${platformConfig.port})`);
  });
}
