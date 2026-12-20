export interface UpstreamResponse {
  ok: boolean;
  status: number;
  statusText: string;
  latencyMs?: number;
  url?: string;
  headers?: Record<string, string>;
  data?: unknown;
  error?: string;
}

export interface MyTimeConfig {
  baseUrl: string;
  subdomain: string;
  hasApiKey: boolean;
  maskedApiKey: string;
}

export interface QneConfig {
  baseUrl: string;
  hasApiKey: boolean;
  hasBearerToken: boolean;
  authenticated?: boolean;
  company?: string | null;
  tenantCode?: string | null;
  expiresAt?: number | null;
  error?: string;
}

export interface MyTimeLocation {
  mytime_id: number;
  nickname: string;
  city?: string | null;
  partner_id?: string | null;
}

export type SalesItemKind = 'services' | 'products';

export interface SalesLineRow {
  location: string;
  locationId: number | null;
  date: string;
  ticket: string;
  ticketId: number;
  status: string;
  client: string;
  clientId: number | null;
  staff: string;
  product: string;
  sku: string;
  serviceCatalogName?: string;
  serviceCatalogType?: 'SERVICE' | 'STOCK';
  serviceMatchMethod?: string;
  category: string;
  brand: string;
  vendor: string;
  qtySold: number;
  unitPrice: number;
  revenue: number;
  prepaids: number;
  discounts: number;
  refunds: number;
  netRevenue: number;
  totalCost: number;
  profit: number;
  marginPct: number;
  salesTax: number;
  refundedTax: number;
  itemType: string;
}

export interface SalesTotals {
  qtySold: number;
  avgUnitPrice?: number;
  revenue: number;
  prepaids: number;
  discounts: number;
  refunds: number;
  netRevenue: number;
  totalCost: number;
  profit: number;
  marginPct?: number;
  salesTax: number;
  refundedTax: number;
}

export interface SalesResponse {
  ok: boolean;
  status?: number;
  kind?: SalesItemKind | 'all';
  latencyMs?: number;
  url?: string;
  page?: number;
  perPage?: number;
  scanPages?: number;
  totalTickets?: number;
  ticketsReturned?: number;
  uniqueTickets?: number;
  rowCount?: number;
  totals?: SalesTotals;
  rows?: SalesLineRow[];
  error?: string;
  data?: unknown;
}

export interface QneProject {
  id: number;
  code: string;
  name: string;
  isActive: boolean;
}

export interface QneAccountCode {
  id: string;
  code: string;
  name: string;
  specialCode?: string | null;
}

export interface QneTaxCode {
  id: number;
  code: string;
  rate: number;
  isActive: boolean;
}

export interface QneMappingConfig {
  locationToProject: Record<string, number>;
  paymentTypeToAccount: Record<string, string>;
  defaults: {
    customerId: number;
    serviceMode: 'itemized' | 'consolidated';
    discountMode: 'separate-line' | 'item-discount';
    serviceTaxCode: string;
    productTaxCode: string;
    consolidatedServiceStockCode: string;
    discountStockCode: string;
    isTaxInclusive: boolean;
  };
}

export interface QneMappingsResponse {
  ok: boolean;
  mytimeLocations: MyTimeLocation[];
  qneProjects: QneProject[];
  qneBankAccounts: QneAccountCode[];
  qneTaxCodes: QneTaxCode[];
  customer: { id: number; code: string; name: string };
  mappings: QneMappingConfig;
  error?: string;
}

export interface DryRunIssue {
  severity: 'error' | 'warning';
  code: string;
  message: string;
}

export interface DryRunLinePreview {
  pos: number;
  sourceKind: 'service' | 'product' | 'discount';
  mytimeName: string;
  stockCode: string;
  stockId: number | null;
  stockName: string;
  uomId: number | null;
  uomCode: string | null;
  qty: number;
  unitPrice: number;
  discountAmount: number;
  netAmount: number;
  taxCode: string | null;
  taxCodeId: number | null;
}

export interface DryRunPaymentPreview {
  mytimeType: string;
  mytimeLabel: string;
  accountId: string | null;
  accountCode: string;
  accountName: string;
  amount: number;
}

export interface DryRunCashSaleDraft {
  draftKey: string;
  status: 'ready' | 'blocked' | 'duplicate';
  docDate: string;
  referenceNo: string;
  existingQneDocCode: string | null;
  locationId: number | null;
  locationName: string;
  projectId: number | null;
  projectLabel: string;
  ticketCount: number;
  ticketUuids: string[];
  netTotalAmount: number;
  discountTotal: number;
  lines: DryRunLinePreview[];
  payments: DryRunPaymentPreview[];
  issues: DryRunIssue[];
  payload: Record<string, unknown>;
}

export interface DryRunPreviewResponse {
  ok: boolean;
  dryRun: boolean;
  wroteToQne: boolean;
  latencyMs?: number;
  ticketsScanned?: number;
  ticketsMatched?: number;
  summary?: {
    totalDrafts: number;
    readyCount: number;
    blockedCount: number;
    duplicateCount: number;
    totalNetAmount: number;
  };
  drafts?: DryRunCashSaleDraft[];
  error?: string;
}

export type ConnectionStatus = 'idle' | 'ok' | 'error';
