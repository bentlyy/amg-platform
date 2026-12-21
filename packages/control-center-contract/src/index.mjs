import { z } from 'zod';

export const CONTRACT_VERSION = 2;
export const MANIFEST_VERSION = 1;

const slug = z.string().regex(/^[a-z0-9][a-z0-9-]{1,60}$/);
const sectionId = z.string().regex(/^[a-z][a-z0-9_-]{1,60}$/);
const metricKey = z.string().regex(/^[a-z][a-z0-9_]*(\.[a-z0-9_-]+)*$/).max(120);
const countOrNull = z.number().int().nonnegative().nullable();
const isoLike = z.string().min(4).max(64);

export const healthV2Schema = z.object({
  version: z.literal(2).optional(),
  contractVersion: z.literal(2).optional(),
  product: slug.optional(),
  status: z.enum(['ok', 'up']).optional(),
  ok: z.literal(true).optional(),
  generatedAt: isoLike.optional(),
  installationId: z.string().min(1).optional(),
}).passthrough().refine(
  (v) => v.status === 'ok' || v.status === 'up' || v.ok === true,
  { message: 'health debe declarar status ok/up u ok=true' },
);

export const metricV2Schema = z.object({
  key: metricKey,
  value: z.number().finite().nullable(),
  unit: z.string().min(1).max(24),
  period: z.string().min(1).max(40),
  label: z.string().max(120).optional(),
  coverage: z.enum(['measured', 'partial', 'not_available', 'not_implemented_safe', 'not_applicable']).optional(),
});

export const organizationCountsV2Schema = z.object({
  provisioned: countOrNull.optional(),
  withData: countOrNull.optional(),
  active30d: countOrNull.optional(),
  linked: countOrNull.optional(),
  unlinked: countOrNull.optional(),
  applicability: z.string().max(60).optional(),
  note: z.string().max(300).optional(),
}).passthrough();

export const summaryV2Schema = z.object({
  version: z.literal(2).optional(),
  contractVersion: z.literal(2).optional(),
  product: slug,
  installationId: z.string().min(1).optional(),
  environment: z.enum(['demo', 'staging', 'production', 'development']).optional(),
  generatedAt: isoLike.optional(),
  status: z.enum(['ok', 'up', 'degraded', 'down']).optional(),
  organizations: organizationCountsV2Schema.optional(),
  metrics: z.array(metricV2Schema).max(200).optional(),
  capabilities: z.array(z.string().min(1)).max(40).optional(),
  sections: z.array(z.string().min(1)).max(40).optional(),
  note: z.string().max(300).optional(),
}).passthrough().refine(
  (v) => v.version === 2 || v.contractVersion === 2,
  { message: 'summary debe declarar version=2 o contractVersion=2' },
);

export const organizationV2Schema = z.object({
  localOrgId: z.string().min(1).max(120),
  coreOrgId: z.string().nullable().optional(),
  status: z.string().min(1).max(40).optional(),
  lastBusinessActivityAt: z.string().nullable().optional(),
  metrics: z.record(z.number().finite().nullable()).optional(),
  plan: z.string().nullable().optional(),
  note: z.string().max(300).optional(),
}).passthrough();

export const organizationsV2Schema = z.object({
  version: z.literal(2).optional(),
  contractVersion: z.literal(2).optional(),
  product: slug,
  generatedAt: isoLike.optional(),
  items: z.array(organizationV2Schema).max(500),
  total: countOrNull.optional(),
  limit: z.number().int().min(1).max(200).optional(),
  offset: z.number().int().nonnegative().optional(),
  nextCursor: z.string().nullable().optional(),
  note: z.string().max(300).optional(),
}).passthrough().refine(
  (v) => v.version === 2 || v.contractVersion === 2,
  { message: 'organizations debe declarar version=2 o contractVersion=2' },
);

export const usagePointV2Schema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  value: z.number().finite().nonnegative(),
  unit: z.string().min(1).max(24).optional(),
});

export const usageV2Schema = z.object({
  version: z.literal(2).optional(),
  contractVersion: z.literal(2).optional(),
  product: slug,
  generatedAt: isoLike.optional(),
  window: z.string().max(60).optional(),
  from: isoLike.optional(),
  to: isoLike.optional(),
  coverage: z.string().min(1).max(80),
  series: z.array(usagePointV2Schema).max(120),
  note: z.string().max(300).optional(),
}).passthrough().refine(
  (v) => v.version === 2 || v.contractVersion === 2,
  { message: 'usage debe declarar version=2 o contractVersion=2' },
);

export const sectionIdSchema = sectionId;

const sectionCellV2Schema = z.union([z.string().max(300), z.number().finite(), z.boolean(), z.null()]);

export const sectionBlockV2Schema = z.object({
  id: sectionId,
  kind: z.enum(['kpi', 'trend', 'table', 'distribution', 'health']),
  title: z.string().min(1).max(120).optional(),
  metricKey: metricKey.optional(),
  value: z.number().finite().nullable().optional(),
  unit: z.string().min(1).max(24).optional(),
  period: z.string().min(1).max(40).optional(),
  label: z.string().max(120).optional(),
  coverage: z.enum(['measured', 'partial', 'not_available', 'not_implemented_safe', 'not_applicable']).optional(),
  series: z.array(usagePointV2Schema).max(120).optional(),
  columns: z.array(z.object({
    key: z.string().min(1).max(60),
    label: z.string().min(1).max(120),
    unit: z.string().max(24).optional(),
  }).strict()).max(20).optional(),
  rows: z.array(z.record(sectionCellV2Schema)).max(100).optional(),
  items: z.array(z.object({
    label: z.string().min(1).max(120),
    value: z.number().finite().nonnegative(),
    unit: z.string().max(24).optional(),
  }).strict()).max(50).optional(),
  status: z.enum(['ok', 'up', 'degraded', 'down', 'unknown']).optional(),
  message: z.string().max(300).optional(),
  note: z.string().max(300).optional(),
}).passthrough().superRefine((block, ctx) => {
  const required = {
    kpi: ['value', 'unit', 'period'],
    trend: ['series'],
    table: ['columns', 'rows'],
    distribution: ['items'],
    health: ['status'],
  }[block.kind];
  for (const field of required) {
    if (block[field] === undefined) ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: [field],
      message: `bloque ${block.kind} requiere ${field}`,
    });
  }
});

export const sectionV2Schema = z.object({
  version: z.literal(2).optional(),
  contractVersion: z.literal(2).optional(),
  product: slug,
  installationId: z.string().min(1).optional(),
  environment: z.enum(['demo', 'staging', 'production', 'development']).optional(),
  generatedAt: isoLike.optional(),
  sectionId,
  title: z.string().min(1).max(120),
  description: z.string().max(300).optional(),
  coverage: z.enum(['measured', 'partial', 'not_available', 'not_implemented_safe', 'not_applicable']),
  blocks: z.array(sectionBlockV2Schema).max(30),
  note: z.string().max(300).optional(),
}).passthrough().refine(
  (v) => v.version === 2 || v.contractVersion === 2,
  { message: 'section debe declarar version=2 o contractVersion=2' },
);

export const registryProductV2Schema = z.object({
  productId: z.string().nullable().optional(),
  slug,
  name: z.string().min(1),
  category: z.string().min(1),
  catalogStatus: z.string().min(1),
  ssoStatus: z.string().min(1),
  contractVersionPreferred: z.literal(2),
  capabilities: z.array(z.string().min(1)).min(1).max(40),
  environment: z.enum(['demo', 'staging', 'production', 'development']).optional(),
}).passthrough();

export const registryV2Schema = z.object({
  generatedAt: isoLike.optional(),
  products: z.array(registryProductV2Schema).max(500),
}).passthrough();

export const metricCatalogSchema = z.object({
  key: metricKey,
  unit: z.string().min(1).max(24),
  period: z.string().min(1).max(40),
  label: z.string().max(120).optional(),
  coverage: z.enum(['measured', 'partial', 'not_available', 'not_implemented_safe', 'not_applicable']).optional(),
});

export const actionIdSchema = z.string().regex(/^[a-z][a-z0-9._-]{2,63}$/);
export const actionCatalogEntrySchema = z.object({
  id: actionIdSchema,
  capability: z.enum(['summary', 'organizations', 'usage', 'sections', 'actions']),
  label: z.string().min(1).max(120),
  description: z.string().max(300).optional(),
  risk: z.enum(['read', 'write']),
  requiredRole: z.enum(['operator', 'admin', 'owner']).default('operator'),
  confirmation: z.boolean().default(false),
  handler: z.enum(['local', 'product']).default('local'),
  targetScope: z.enum(['integration', 'organization']).default('integration'),
}).strict().refine(
  (v) => !(v.handler === 'product' && v.risk === 'read' && !v.id.startsWith('collector.')),
  { message: 'acciones product de lectura deben usar collector.*' },
);

export const commandRequestV2Schema = z.object({
  actionId: actionIdSchema,
  target: z.string().min(1).max(120),
  reason: z.string().max(300).optional(),
  confirm: z.string().max(200).optional(),
  idempotencyKey: z.string().min(8).max(120).regex(/^[A-Za-z0-9._:-]+$/),
  requestedAt: isoLike.optional(),
}).strict();

export const commandResultV2Schema = z.object({
  actionId: actionIdSchema,
  target: z.string().min(1).max(120),
  status: z.enum(['ok', 'replayed', 'error']),
  correlationId: z.string().min(1),
  idempotencyKey: z.string().min(8).max(120),
  message: z.string().max(300).optional(),
  data: z.record(z.unknown()).optional(),
  completedAt: isoLike,
}).passthrough();

export const integrationManifestEntrySchema = z.object({
  productId: z.string().min(1),
  slug,
  installationId: z.string().min(1),
  environment: z.enum(['demo', 'staging', 'production', 'development']),
  enabled: z.boolean(),
  adapterKind: z.string().min(1).max(40),
  contractVersion: z.literal(2),
  capabilities: z.array(z.enum(['summary', 'organizations', 'usage', 'sections', 'actions'])).min(1).max(10),
  name: z.string().min(1).max(120).optional(),
  category: z.string().min(1).max(80).optional(),
  origin: z.string().min(1).optional(),
  originRef: z.string().min(1).nullable().optional(),
  secretRef: z.string().min(1).max(120).nullable().optional(),
  healthPath: z.string().startsWith('/').max(160).optional(),
  metricsPath: z.string().startsWith('/').max(160).optional(),
  v2BasePath: z.string().startsWith('/').max(160).optional(),
  metrics: z.array(metricCatalogSchema).max(200).optional(),
  actions: z.array(actionCatalogEntrySchema).max(30).optional(),
}).strict().refine(
  (v) => Boolean(v.origin || v.originRef),
  { message: 'toda integracion debe declarar origin u originRef' },
).refine(
  (v) => !v.capabilities.includes('actions') || (Array.isArray(v.actions) && v.actions.length > 0),
  { message: 'capability actions requiere catalogo actions no vacio' },
).refine(
  (v) => new Set((v.actions ?? []).map((a) => a.id)).size === (v.actions ?? []).length,
  { message: 'los actionId deben ser unicos por integracion' },
);

export const integrationManifestSchema = z.object({
  version: z.literal(MANIFEST_VERSION),
  integrations: z.array(integrationManifestEntrySchema).min(1).max(500),
}).strict().refine(
  (v) => new Set(v.integrations.map((i) => `${i.slug}::${i.installationId}`)).size === v.integrations.length,
  { message: 'slug + installationId deben ser unicos' },
);

export const schemas = Object.freeze({
  health: healthV2Schema,
  summary: summaryV2Schema,
  organizations: organizationsV2Schema,
  usage: usageV2Schema,
  section: sectionV2Schema,
  registry: registryV2Schema,
  integrationManifest: integrationManifestSchema,
  commandRequest: commandRequestV2Schema,
  commandResult: commandResultV2Schema,
});

const parsers = {
  health: healthV2Schema,
  summary: summaryV2Schema,
  organizations: organizationsV2Schema,
  usage: usageV2Schema,
  section: sectionV2Schema,
  registry: registryV2Schema,
  integrationManifest: integrationManifestSchema,
  commandRequest: commandRequestV2Schema,
  commandResult: commandResultV2Schema,
};

function issues(errors) {
  return errors.map((issue) => `${issue.path.join('.') || '<root>'}: ${issue.message}`);
}

export function validateContract(kind, input) {
  const schema = parsers[kind];
  if (!schema) return { valid: false, errors: [`kind desconocido: ${String(kind)}`], value: null };
  const parsed = schema.safeParse(input);
  return parsed.success
    ? { valid: true, errors: [], value: parsed.data }
    : { valid: false, errors: issues(parsed.error.issues), value: null };
}

export function parseContract(kind, input) {
  return validateContract(kind, input).value;
}

export function assertContract(kind, input) {
  const result = validateContract(kind, input);
  if (!result.valid) throw new Error(`Contrato ${String(kind)} invalido: ${result.errors.join('; ')}`);
  return result.value;
}

export const parseHealthV2 = (input) => parseContract('health', input);
export const parseSummaryV2 = (input) => parseContract('summary', input);
export const parseOrganizationsV2 = (input) => parseContract('organizations', input);
export const parseUsageV2 = (input) => parseContract('usage', input);
export const parseSectionV2 = (input) => parseContract('section', input);
export const parseRegistryV2 = (input) => parseContract('registry', input);
export const parseIntegrationManifest = (input) => parseContract('integrationManifest', input);
export const parseCommandRequestV2 = (input) => parseContract('commandRequest', input);
export const parseCommandResultV2 = (input) => parseContract('commandResult', input);

/** Mapa plano de metricas. null se conserva: no se inventa un cero para lo no medido. */
export function metricMap(summary) {
  const out = {};
  if (!summary || typeof summary !== 'object' || !Array.isArray(summary.metrics)) return out;
  for (const metric of summary.metrics) {
    if (metric && typeof metric.key === 'string') out[metric.key] = metric.value ?? null;
  }
  return out;
}

export function metricCatalog(integration) {
  return Array.isArray(integration?.metrics) ? integration.metrics : [];
}

export function capabilitySet(record) {
  return new Set(Array.isArray(record?.capabilities) ? record.capabilities : []);
}

export function actionCatalog(integration) {
  return Array.isArray(integration?.actions) ? integration.actions : [];
}
