export type SectionBlock = {
  id?: string;
  kind: 'kpi' | 'trend' | 'table' | 'distribution' | 'health' | string;
  title?: string;
  label?: string;
  metricKey?: string;
  value?: number | string | null;
  unit?: string;
  period?: string;
  coverage?: string;
  description?: string;
  note?: string;
  series?: Array<{ date?: string; value?: number | null; unit?: string }>;
  columns?: Array<{ key: string; label?: string }>;
  rows?: Array<Record<string, unknown>>;
  items?: Array<{ label?: string; value?: number | null; unit?: string }>;
  status?: string;
  message?: string;
};

export type ContractSection = {
  sectionId: string;
  title?: string;
  description?: string;
  note?: string;
  coverage?: string;
  blocks?: SectionBlock[];
};

export type Runtime = {
  state?: string;
  summaryError?: string | null;
  checkedAt?: string;
  dataCheckedAt?: string;
  organizationPage?: {total?: number | null; shown?: number; coverage?: string; nextCursor?: string | null};
  version?: number;
  freshness?: string;
  latencyMs?: number;
  summary?: Record<string, unknown>;
  sections?: ContractSection[];
  v2?: { sections?: ContractSection[]; metricCatalog?: Array<Record<string, unknown>>; usage?: UsageSeries };
  usage?: UsageSeries;
  organizations?: Array<Record<string, unknown>>;
};

export type UsageSeries = {
  coverage?: string;
  window?: string;
  generatedAt?: string;
  note?: string;
  series?: Array<{ date?: string; value?: number | null; unit?: string }>;
};

export type Product = {
  slug: string;
  name?: string;
  category?: string;
  catalogStatus?: string;
  ssoStatus?: string;
  activeSubscriptions?: number | null;
  capabilities?: string[];
  runtime?: Runtime;
  integration?: { installationId?: string; environment?: string; origin?: string; metrics?: Array<Record<string, unknown>>; actions?: Action[] };
};

export type Action = {
  id: string;
  label?: string;
  description?: string;
  capability?: string;
  risk?: 'read' | 'write' | string;
  requiredRole?: string;
  confirmation?: boolean;
};

export type UiMeta = {
  csrf: string;
  coreUrl: string;
  page?: string;
  section?: string;
  slug?: string;
  q?: string;
  cursor?: string;
  limit?: string;
  coreDown?: boolean;
};

export type DashboardData = {
  generatedAt?: string;
  operator?: string;
  mode?: string;
  metrics?: Record<string, unknown>;
  products?: Product[];
  organizations?: Array<Record<string, unknown>>;
  users?: Array<Record<string, unknown>>;
  subscriptions?: Array<Record<string, unknown>>;
  payments?: Array<Record<string, unknown>>;
  audit?: Array<Record<string, unknown>>;
  linkage?: { linked?: number; unlinked?: number; unique?: number; source?: string };
  organizationKinds?: Array<{ kind?: string; total?: number }>;
  pagination?: Record<string, { offset?: number; total?: number; nextCursor?: string | number | null }>;
  integrations?: Array<Record<string, unknown>>;
  collector?: { dbPath?: string; pollMs?: number; stats?: Record<string, unknown>; runs?: Array<Record<string, unknown>>; gaps?: unknown[] };
  incidents?: Array<Record<string, unknown>>;
  commandAudit?: Array<Record<string, unknown>>;
  ui: UiMeta;
};

export type SystemData = {
  product: Product;
  states?: Array<Record<string, unknown>>;
  series?: Array<Record<string, unknown>>;
  rollups?: Array<Record<string, unknown>>;
  coverage?: Array<Record<string, unknown>>;
  linkage?: { linked?: number; unlinked?: number; unique?: number; source?: string };
  actions?: Action[];
  actionState?: { action?: string; status?: string; message?: string };
  idempotencyKey?: string;
  operator?: string;
  generatedAt?: string;
  mode?: string;
  ui: UiMeta;
};

