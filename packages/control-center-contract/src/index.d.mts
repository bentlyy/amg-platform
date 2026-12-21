export declare const CONTRACT_VERSION: 2;
export declare const MANIFEST_VERSION: 1;

export interface HealthV2 {
  version?: 2;
  contractVersion?: 2;
  product?: string;
  status?: 'ok' | 'up';
  ok?: true;
  generatedAt?: string;
  installationId?: string;
  [key: string]: unknown;
}

export interface MetricV2 {
  key: string;
  value: number | null;
  unit: string;
  period: string;
  label?: string;
  coverage?: 'measured' | 'partial' | 'not_available' | 'not_implemented_safe' | 'not_applicable';
}

export interface OrganizationCountsV2 {
  provisioned?: number | null;
  withData?: number | null;
  active30d?: number | null;
  linked?: number | null;
  unlinked?: number | null;
  applicability?: string;
  note?: string;
  [key: string]: unknown;
}

export interface SummaryV2 {
  version?: 2;
  contractVersion?: 2;
  product: string;
  installationId?: string;
  environment?: 'demo' | 'staging' | 'production' | 'development';
  generatedAt?: string;
  status?: 'ok' | 'up' | 'degraded' | 'down';
  organizations?: OrganizationCountsV2;
  metrics?: MetricV2[];
  capabilities?: string[];
  sections?: string[];
  note?: string;
  [key: string]: unknown;
}

export interface OrganizationV2 {
  localOrgId: string;
  coreOrgId?: string | null;
  status?: string;
  lastBusinessActivityAt?: string | null;
  metrics?: Record<string, number | null>;
  plan?: string | null;
  note?: string;
  [key: string]: unknown;
}

export interface OrganizationsV2 {
  version?: 2;
  contractVersion?: 2;
  product: string;
  generatedAt?: string;
  items: OrganizationV2[];
  total?: number | null;
  limit?: number;
  offset?: number;
  nextCursor?: string | null;
  note?: string;
  [key: string]: unknown;
}

export interface UsagePointV2 { date: string; value: number; unit?: string }

export interface UsageV2 {
  version?: 2;
  contractVersion?: 2;
  product: string;
  generatedAt?: string;
  window?: string;
  from?: string;
  to?: string;
  coverage: string;
  series: UsagePointV2[];
  note?: string;
  [key: string]: unknown;
}

export interface SectionBlockV2 {
  id: string;
  kind: 'kpi' | 'trend' | 'table' | 'distribution' | 'health';
  title?: string;
  metricKey?: string;
  value?: number | null;
  unit?: string;
  period?: string;
  label?: string;
  coverage?: 'measured' | 'partial' | 'not_available' | 'not_implemented_safe' | 'not_applicable';
  series?: UsagePointV2[];
  columns?: Array<{ key: string; label: string; unit?: string }>;
  rows?: Array<Record<string, string | number | boolean | null>>;
  items?: Array<{ label: string; value: number; unit?: string }>;
  status?: 'ok' | 'up' | 'degraded' | 'down' | 'unknown';
  message?: string;
  note?: string;
  [key: string]: unknown;
}

export interface SectionV2 {
  version?: 2;
  contractVersion?: 2;
  product: string;
  installationId?: string;
  environment?: 'demo' | 'staging' | 'production' | 'development';
  generatedAt?: string;
  sectionId: string;
  title: string;
  description?: string;
  coverage: 'measured' | 'partial' | 'not_available' | 'not_implemented_safe' | 'not_applicable';
  blocks: SectionBlockV2[];
  note?: string;
  [key: string]: unknown;
}

export interface RegistryProductV2 {
  productId?: string | null;
  slug: string;
  name: string;
  category: string;
  catalogStatus: string;
  ssoStatus: string;
  contractVersionPreferred: 2;
  capabilities: string[];
  environment?: 'demo' | 'staging' | 'production' | 'development';
  [key: string]: unknown;
}

export interface RegistryV2 {
  generatedAt?: string;
  products: RegistryProductV2[];
  [key: string]: unknown;
}

export interface MetricCatalogEntry {
  key: string;
  unit: string;
  period: string;
  label?: string;
  coverage?: 'measured' | 'partial' | 'not_available' | 'not_implemented_safe' | 'not_applicable';
}

export interface ActionCatalogEntry {
  id: string;
  capability: 'summary' | 'organizations' | 'usage' | 'sections' | 'actions';
  label: string;
  description?: string;
  risk: 'read' | 'write';
  requiredRole: 'operator' | 'admin' | 'owner';
  confirmation: boolean;
  handler: 'local' | 'product';
  targetScope: 'integration' | 'organization';
}

export interface CommandRequestV2 {
  actionId: string;
  target: string;
  reason?: string;
  confirm?: string;
  idempotencyKey: string;
  requestedAt?: string;
}

export interface CommandResultV2 {
  actionId: string;
  target: string;
  status: 'ok' | 'replayed' | 'error';
  correlationId: string;
  idempotencyKey: string;
  message?: string;
  data?: Record<string, unknown>;
  completedAt: string;
  [key: string]: unknown;
}

export interface IntegrationManifestEntry {
  productId: string;
  slug: string;
  installationId: string;
  environment: 'demo' | 'staging' | 'production' | 'development';
  enabled: boolean;
  adapterKind: string;
  contractVersion: 2;
  capabilities: Array<'summary' | 'organizations' | 'usage' | 'sections' | 'actions'>;
  name?: string;
  category?: string;
  origin?: string;
  originRef?: string | null;
  secretRef?: string | null;
  healthPath?: string;
  metricsPath?: string;
  v2BasePath?: string;
  metrics?: MetricCatalogEntry[];
  actions?: ActionCatalogEntry[];
}

export interface IntegrationManifest {
  version: 1;
  integrations: IntegrationManifestEntry[];
}

export type ContractKind = 'health' | 'summary' | 'organizations' | 'usage' | 'section' | 'registry' | 'integrationManifest' | 'commandRequest' | 'commandResult';

export interface ValidationResult<T> { valid: boolean; errors: string[]; value: T | null }
export interface ZodLikeSchema { safeParse(input: unknown): { success: true; data: any } | { success: false; error: { issues: Array<{ path: Array<string | number>; message: string }> } } }

export declare const schemas: Readonly<Record<ContractKind, ZodLikeSchema>>;

export declare function validateContract(kind: ContractKind, input: unknown): ValidationResult<unknown>;
export declare function parseContract(kind: ContractKind, input: unknown): unknown;
export declare function assertContract<T = unknown>(kind: ContractKind, input: unknown): T;
export declare function parseHealthV2(input: unknown): HealthV2 | null;
export declare function parseSummaryV2(input: unknown): SummaryV2 | null;
export declare function parseOrganizationsV2(input: unknown): OrganizationsV2 | null;
export declare function parseUsageV2(input: unknown): UsageV2 | null;
export declare function parseSectionV2(input: unknown): SectionV2 | null;
export declare function parseRegistryV2(input: unknown): RegistryV2 | null;
export declare function parseIntegrationManifest(input: unknown): IntegrationManifest | null;
export declare function parseCommandRequestV2(input: unknown): CommandRequestV2 | null;
export declare function parseCommandResultV2(input: unknown): CommandResultV2 | null;
export declare function metricMap(summary: SummaryV2 | null | undefined): Record<string, number | null>;
export declare function metricCatalog(integration: IntegrationManifestEntry | null | undefined): MetricCatalogEntry[];
export declare function capabilitySet(record: { capabilities?: string[] } | null | undefined): Set<string>;
export declare function actionCatalog(integration: IntegrationManifestEntry | null | undefined): ActionCatalogEntry[];
