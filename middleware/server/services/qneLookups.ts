import { requestQne } from './qne.js';

export interface QneProject {
  id: number;
  code: string;
  name: string;
  isActive: boolean;
}

export interface QneTaxCode {
  id: number;
  code: string;
  rate: number;
  isActive: boolean;
}

export interface QneAccountCode {
  id: string;
  code: string;
  name: string;
  specialCode?: string | null;
}

export interface QneStockDetail {
  id: number;
  code: string;
  name: string;
  isActive: boolean;
  uomId: number | null;
  uomCode: string | null;
  outputTaxCode: string | null;
}

export interface QneBaseLookups {
  projects: QneProject[];
  taxCodes: QneTaxCode[];
  bankAccounts: QneAccountCode[];
  currencyId: number;
  termId: number;
  customerId: number;
  customerCode: string;
  customerName: string;
}

const LOOKUP_TTL_MS = 10 * 60 * 1000;
let cachedBaseLookups: { fetchedAt: number; data: QneBaseLookups } | null = null;
const stockCache = new Map<string, { fetchedAt: number; data: QneStockDetail | null }>();

export async function getQneBaseLookups(forceRefresh = false): Promise<QneBaseLookups> {
  if (
    !forceRefresh &&
    cachedBaseLookups &&
    Date.now() - cachedBaseLookups.fetchedAt < LOOKUP_TTL_MS
  ) {
    return cachedBaseLookups.data;
  }

  const [projRes, taxRes, accRes, newCsRes, custRes] = await Promise.all([
    requestQne({ method: 'GET', path: '/api/Projects/All' }),
    requestQne({ method: 'GET', path: '/api/TaxCodes/OutputTax/Query' }),
    requestQne({
      method: 'GET',
      path: '/api/AccountCodes/Leaf/Query',
      query: { $filter: "specialCode eq 'BAC' and isActive eq true" },
    }),
    requestQne({ method: 'GET', path: '/api/CashSales/New' }),
    requestQne({
      method: 'GET',
      path: '/api/Customers/List',
      query: { $filter: "code eq 'CUST-001'" },
    }),
  ]);

  const unwrapData = <T>(res: { ok: boolean; data: unknown }): T | null => {
    if (!res.ok || !res.data || typeof res.data !== 'object') return null;
    const envelope = res.data as { data?: T };
    return (envelope.data ?? null) as T | null;
  };

  const rawProjects = unwrapData<QneProject[]>(projRes) ?? [];
  const projects = rawProjects
    .filter((p) => p && typeof p.id === 'number')
    .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

  const taxPage = unwrapData<{ value?: QneTaxCode[] }>(taxRes);
  const taxCodes = (taxPage?.value ?? []).filter((t) => t && t.isActive);

  const accPage = unwrapData<{ value?: QneAccountCode[] }>(accRes);
  const bankAccounts = (accPage?.value ?? []).sort((a, b) =>
    (a.name || '').localeCompare(b.name || '')
  );

  const newCs = unwrapData<{ currencyId?: number; termId?: number }>(newCsRes);
  const custPage = unwrapData<{ value?: Array<{ id: number; code: string; name: string }> }>(
    custRes
  );
  const defaultCust = custPage?.value?.[0];

  const data: QneBaseLookups = {
    projects,
    taxCodes,
    bankAccounts,
    currencyId: newCs?.currencyId ?? 77287,
    termId: newCs?.termId ?? 138713,
    customerId: defaultCust?.id ?? 1215114,
    customerCode: defaultCust?.code ?? 'CUST-001',
    customerName: defaultCust?.name ?? 'VARIOUS CUSTOMERS',
  };

  cachedBaseLookups = { fetchedAt: Date.now(), data };
  return data;
}

export async function resolveQneStockByCode(
  stockCode: string
): Promise<QneStockDetail | null> {
  const code = stockCode.trim();
  if (!code) return null;

  const cached = stockCache.get(code);
  if (cached && Date.now() - cached.fetchedAt < LOOKUP_TTL_MS) {
    return cached.data;
  }

  const escaped = code.replace(/'/g, "''");
  const listRes = await requestQne({
    method: 'GET',
    path: '/api/Stocks/List',
    query: { $filter: `code eq '${escaped}'`, $top: '5' },
  });

  if (!listRes.ok || !listRes.data || typeof listRes.data !== 'object') {
    return null;
  }

  const listVal = (
    listRes.data as {
      data?: {
        value?: Array<{
          id: number;
          code: string;
          name: string;
          isActive: boolean;
          outputTaxCode?: string | null;
        }>;
      };
    }
  ).data?.value;

  const match =
    listVal?.find((s) => s.code === code && s.isActive) ??
    listVal?.find((s) => s.code === code) ??
    listVal?.[0];

  if (!match) {
    stockCache.set(code, { fetchedAt: Date.now(), data: null });
    return null;
  }

  // Fetch individual stock to resolve base uomId
  const detailRes = await requestQne({
    method: 'GET',
    path: `/api/Stocks/${match.id}`,
  });

  let uomId: number | null = null;
  let uomCode: string | null = null;
  if (detailRes.ok && detailRes.data && typeof detailRes.data === 'object') {
    const stockData = (
      detailRes.data as {
        data?: {
          baseUomId?: number | null;
          uoms?: Array<{ id: number; code: string; isBase: boolean; isActive: boolean }>;
        };
      }
    ).data;
    const baseUom =
      stockData?.uoms?.find((u) => u.isBase && u.isActive) ??
      stockData?.uoms?.find((u) => u.isBase) ??
      stockData?.uoms?.[0];
    uomId = baseUom?.id ?? stockData?.baseUomId ?? null;
    uomCode = baseUom?.code ?? null;
  }

  const resolved: QneStockDetail = {
    id: match.id,
    code: match.code,
    name: match.name,
    isActive: match.isActive,
    uomId,
    uomCode,
    outputTaxCode: match.outputTaxCode ?? null,
  };

  stockCache.set(code, { fetchedAt: Date.now(), data: resolved });
  return resolved;
}

export async function findExistingCashSaleRefs(
  referenceNos: string[]
): Promise<Map<string, string>> {
  const existing = new Map<string, string>();
  const uniqueRefs = Array.from(new Set(referenceNos.filter(Boolean)));
  if (uniqueRefs.length === 0) return existing;

  // Query in chunks of 10 using OData 'or' filter
  for (let i = 0; i < uniqueRefs.length; i += 10) {
    const chunk = uniqueRefs.slice(i, i + 10);
    const filter = chunk
      .map((r) => `referenceNo eq '${r.replace(/'/g, "''")}'`)
      .join(' or ');

    const res = await requestQne({
      method: 'GET',
      path: '/api/CashSales/List',
      query: { $filter: filter, $top: '50' },
    });

    if (res.ok && res.data && typeof res.data === 'object') {
      const rows =
        (
          res.data as {
            data?: { value?: Array<{ docCode?: string; referenceNo?: string | null; isCancelled?: boolean }> };
          }
        ).data?.value ?? [];
      for (const row of rows) {
        if (row.referenceNo && !row.isCancelled && row.docCode) {
          existing.set(row.referenceNo, row.docCode);
        }
      }
    }
  }

  return existing;
}
