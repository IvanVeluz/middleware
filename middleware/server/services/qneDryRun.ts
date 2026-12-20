import { requestMyTime } from './mytime.js';
import {
  getMyTimeLocations,
  isProductItem,
  type RawTicket,
} from './mytimeSales.js';
import {
  findExistingCashSaleRefs,
  getQneBaseLookups,
  resolveQneStockByCode,
  type QneStockDetail,
} from './qneLookups.js';
import {
  autoMatchLocationProjects,
  loadQneMappingConfig,
  type DiscountMode,
  type GroupingMode,
  type ServiceLineMode,
} from './qneMappingStore.js';
import { matchServiceCatalog } from './serviceCatalog.js';

export interface DryRunOptions {
  grouping: GroupingMode;
  serviceMode: ServiceLineMode;
  discountMode: DiscountMode;
  locationId?: number | null;
  dateFilter?: string;
  scanPages: number;
  perPage: number;
}

export interface DryRunIssue {
  severity: 'error' | 'warning';
  code:
    | 'MISSING_PROJECT'
    | 'UNMAPPED_SERVICE'
    | 'STOCK_NOT_FOUND'
    | 'MISSING_UOM'
    | 'MISSING_PAYMENT_ACCOUNT'
    | 'DUPLICATE_REF';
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

function toNum(v: unknown, fallback = 0): number {
  if (v === null || v === undefined || v === '') return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function toManilaDateStr(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
}

interface RawPaymentItem {
  type?: string | null;
  display_name?: string | null;
  amount?: number | string | null;
  amount_collected?: number | string | null;
}

type FullRawTicket = RawTicket & {
  payment_items?: RawPaymentItem[] | null;
};

/**
 * Builds and validates QNE CashSaleDto payloads from live MyTime tickets
 * using strictly read-only GET requests. Never writes to QNE.
 */
export async function buildCashSaleDryRun(
  options: DryRunOptions
): Promise<{
  ok: true;
  dryRun: true;
  wroteToQne: false;
  latencyMs: number;
  ticketsScanned: number;
  ticketsMatched: number;
  summary: {
    totalDrafts: number;
    readyCount: number;
    blockedCount: number;
    duplicateCount: number;
    totalNetAmount: number;
  };
  drafts: DryRunCashSaleDraft[];
}> {
  const start = performance.now();
  const scanPages = Math.min(5, Math.max(1, options.scanPages || 2));
  const perPage = Math.min(20, Math.max(1, options.perPage || 20));
  const pageNums = Array.from({ length: scanPages }, (_, i) => i + 1);

  const [{ list: locations, map: locationMap }, lookups, savedConfig, ...ticketPages] =
    await Promise.all([
      getMyTimeLocations(),
      getQneBaseLookups(),
      loadQneMappingConfig(),
      ...pageNums.map((p) =>
        requestMyTime({
          path: '/tickets',
          query: {
            page: String(p),
            per_page: String(perPage),
            status: 'closed',
            sort: 'closed_at',
            direction: 'desc',
          },
        })
      ),
    ]);

  const locationToProject = autoMatchLocationProjects(
    locations,
    lookups.projects,
    savedConfig.locationToProject
  );
  const projectMap = new Map(lookups.projects.map((p) => [p.id, p]));
  const taxMap = new Map(lookups.taxCodes.map((t) => [t.code, t]));
  const accountMap = new Map(lookups.bankAccounts.map((a) => [a.id, a]));

  const serviceTax = taxMap.get(savedConfig.defaults.serviceTaxCode) ?? null;
  const productTax = taxMap.get(savedConfig.defaults.productTaxCode) ?? null;

  const allTickets: FullRawTicket[] = [];
  for (const res of ticketPages) {
    if (!res.ok || !res.data || typeof res.data !== 'object') continue;
    const list = (res.data as { tickets?: FullRawTicket[] }).tickets ?? [];
    allTickets.push(...list);
  }

  // Filter closed tickets matching optional branch & Manila date
  const matchedTickets = allTickets.filter((t) => {
    if (t.status && t.status !== 'closed') return false;
    if (options.locationId && t.location_id !== options.locationId) return false;
    const manilaDate = toManilaDateStr(t.closed_at || t.created_at);
    if (options.dateFilter && manilaDate !== options.dateFilter) return false;
    return Array.isArray(t.items) && t.items.length > 0;
  });

  // Group tickets by daily-branch or per-ticket
  const groups = new Map<string, FullRawTicket[]>();
  for (const ticket of matchedTickets) {
    const docDate = toManilaDateStr(ticket.closed_at || ticket.created_at) || 'unknown';
    const locId = ticket.location_id ?? 0;
    const key =
      options.grouping === 'daily-branch'
        ? `${docDate}__${locId}`
        : `ticket__${ticket.id}`;
    const bucket = groups.get(key) ?? [];
    bucket.push(ticket);
    groups.set(key, bucket);
  }

  // Collect all stock codes needed so we can resolve them in parallel
  const neededStockCodes = new Set<string>();
  if (options.serviceMode === 'consolidated') {
    neededStockCodes.add(savedConfig.defaults.consolidatedServiceStockCode);
  }
  if (options.discountMode === 'separate-line') {
    neededStockCodes.add(savedConfig.defaults.discountStockCode);
  }

  for (const ticket of matchedTickets) {
    for (const item of ticket.items ?? []) {
      if (isProductItem(item)) {
        const sku =
          item.inventory_sku_code || item.sku || item.inventory_upc_code || '';
        if (sku) neededStockCodes.add(sku);
      } else if (options.serviceMode === 'itemized') {
        const name = item.display_name || item.name || '';
        const qty = item.quantity != null ? toNum(item.quantity, 1) : 1;
        const rev = toNum(item.amount_before_discount, toNum(item.price, 0) * qty);
        const unitPrice = item.price != null ? toNum(item.price, 0) : qty > 0 ? rev / qty : rev;
        const matched = matchServiceCatalog(name, round2(unitPrice), item.service_id ?? null);
        if (matched?.code) neededStockCodes.add(matched.code);
      }
    }
  }

  const stockEntries = await Promise.all(
    Array.from(neededStockCodes).map(async (code) => [code, await resolveQneStockByCode(code)] as const)
  );
  const stockByCode = new Map<string, QneStockDetail | null>(stockEntries);

  // Build reference numbers and check for duplicates in QNE
  const groupList = Array.from(groups.entries());
  const draftRefs = groupList.map(([, tickets]) => {
    const first = tickets[0];
    const docDate = toManilaDateStr(first.closed_at || first.created_at);
    const locId = first.location_id ?? 0;
    return options.grouping === 'daily-branch'
      ? `MT-${docDate.replace(/-/g, '')}-${locId}`
      : `MT-${first.uuid || first.id}`;
  });

  const existingRefs = await findExistingCashSaleRefs(draftRefs);

  const drafts: DryRunCashSaleDraft[] = [];

  for (let i = 0; i < groupList.length; i++) {
    const [draftKey, tickets] = groupList[i];
    const referenceNo = draftRefs[i];
    const first = tickets[0];
    const docDate = toManilaDateStr(first.closed_at || first.created_at);
    const locationId = first.location_id ?? null;
    const locationName =
      locationId !== null ? locationMap.get(locationId) ?? `Location #${locationId}` : 'Unknown';
    const projectId =
      locationId !== null ? locationToProject[String(locationId)] ?? null : null;
    const project = projectId ? projectMap.get(projectId) : undefined;
    const projectLabel = project ? `${project.code} — ${project.name}` : 'Unmapped Branch';

    const issues: DryRunIssue[] = [];
    if (!projectId) {
      issues.push({
        severity: 'error',
        code: 'MISSING_PROJECT',
        message: `MyTime location "${locationName}" (#${locationId}) is not mapped to a QNE Project.`,
      });
    }

    const existingQneDocCode = existingRefs.get(referenceNo) ?? null;
    if (existingQneDocCode) {
      issues.push({
        severity: 'warning',
        code: 'DUPLICATE_REF',
        message: `Reference "${referenceNo}" already exists in QNE as ${existingQneDocCode}.`,
      });
    }

    const lines: DryRunLinePreview[] = [];
    let consolidatedServiceGross = 0;
    let totalSeparateDiscount = 0;
    const unmappedServices = new Set<string>();
    const missingStocks = new Set<string>();
    const missingUoms = new Set<string>();

    // Consolidate identical SKUs/service codes within the same draft
    const lineBuckets = new Map<
      string,
      {
        sourceKind: 'service' | 'product';
        mytimeName: string;
        stockCode: string;
        qty: number;
        grossAmount: number;
        discountAmount: number;
      }
    >();

    for (const ticket of tickets) {
      for (const item of ticket.items ?? []) {
        if (item.canceled) continue;
        const productItem = isProductItem(item);
        const qty = item.quantity != null ? toNum(item.quantity, 1) : 1;
        if (qty <= 0) continue;

        const gross = toNum(
          item.amount_before_discount,
          item.price != null ? toNum(item.price, 0) * qty : toNum(item.amount, 0)
        );
        const itemDiscount = Array.isArray(item.applied_discounts)
          ? item.applied_discounts
              .filter((d) => !d._destroy && !d.deleted_at)
              .reduce((s, d) => s + toNum(d.amount, 0), 0)
          : 0;

        totalSeparateDiscount += itemDiscount;

        if (!productItem && options.serviceMode === 'consolidated') {
          consolidatedServiceGross += gross;
          continue;
        }

        const displayName =
          item.inventory_sku_full_name || item.display_name || item.name || '';
        const unitPrice = item.price != null ? toNum(item.price, 0) : gross / qty;

        let stockCode = '';
        if (productItem) {
          stockCode = item.inventory_sku_code || item.sku || item.inventory_upc_code || '';
        } else {
          const matched = matchServiceCatalog(
            displayName,
            round2(unitPrice),
            item.service_id ?? null
          );
          if (matched?.code) {
            stockCode = matched.code;
          } else {
            unmappedServices.add(displayName || '(unnamed service)');
          }
        }

        const bucketKey = `${productItem ? 'P' : 'S'}::${stockCode || displayName}::${round2(unitPrice)}`;
        const existingBucket = lineBuckets.get(bucketKey);
        if (existingBucket) {
          existingBucket.qty += qty;
          existingBucket.grossAmount += gross;
          existingBucket.discountAmount += itemDiscount;
        } else {
          lineBuckets.set(bucketKey, {
            sourceKind: productItem ? 'product' : 'service',
            mytimeName: displayName,
            stockCode,
            qty,
            grossAmount: gross,
            discountAmount: itemDiscount,
          });
        }
      }
    }

    let pos = 1;

    if (options.serviceMode === 'consolidated' && consolidatedServiceGross > 0) {
      const code = savedConfig.defaults.consolidatedServiceStockCode;
      const stock = stockByCode.get(code) ?? null;
      if (!stock) missingStocks.add(code);
      else if (!stock.uomId) missingUoms.add(code);

      const disc =
        options.discountMode === 'item-discount' ? 0 : 0;
      const net = round2(consolidatedServiceGross - disc);
      lines.push({
        pos: pos++,
        sourceKind: 'service',
        mytimeName: 'Consolidated Service Revenue',
        stockCode: code,
        stockId: stock?.id ?? null,
        stockName: stock?.name ?? code,
        uomId: stock?.uomId ?? null,
        uomCode: stock?.uomCode ?? 'UNIT(S)',
        qty: 1,
        unitPrice: round2(consolidatedServiceGross),
        discountAmount: 0,
        netAmount: net,
        taxCode: serviceTax?.code ?? null,
        taxCodeId: serviceTax?.id ?? null,
      });
    }

    for (const bucket of lineBuckets.values()) {
      const stock = bucket.stockCode ? stockByCode.get(bucket.stockCode) ?? null : null;
      if (bucket.stockCode && !stock) missingStocks.add(bucket.stockCode);
      else if (stock && !stock.uomId) missingUoms.add(bucket.stockCode);

      const unitPrice = round2(bucket.grossAmount / bucket.qty);
      const lineDisc =
        options.discountMode === 'item-discount' ? round2(bucket.discountAmount) : 0;
      const netAmount = round2(bucket.grossAmount - lineDisc);
      const tax = bucket.sourceKind === 'product' ? productTax : serviceTax;

      lines.push({
        pos: pos++,
        sourceKind: bucket.sourceKind,
        mytimeName: bucket.mytimeName,
        stockCode: bucket.stockCode,
        stockId: stock?.id ?? null,
        stockName: stock?.name ?? bucket.mytimeName,
        uomId: stock?.uomId ?? null,
        uomCode: stock?.uomCode ?? null,
        qty: round2(bucket.qty),
        unitPrice,
        discountAmount: lineDisc,
        netAmount,
        taxCode: tax?.code ?? null,
        taxCodeId: tax?.id ?? null,
      });
    }

    if (options.discountMode === 'separate-line' && totalSeparateDiscount > 0) {
      const discCode = savedConfig.defaults.discountStockCode;
      const stock = stockByCode.get(discCode) ?? null;
      if (!stock) missingStocks.add(discCode);
      else if (!stock.uomId) missingUoms.add(discCode);

      const neg = round2(-totalSeparateDiscount);
      lines.push({
        pos: pos++,
        sourceKind: 'discount',
        mytimeName: 'Total Discounts',
        stockCode: discCode,
        stockId: stock?.id ?? null,
        stockName: stock?.name ?? discCode,
        uomId: stock?.uomId ?? null,
        uomCode: stock?.uomCode ?? 'UNIT(S)',
        qty: 1,
        unitPrice: neg,
        discountAmount: 0,
        netAmount: neg,
        taxCode: serviceTax?.code ?? null,
        taxCodeId: serviceTax?.id ?? null,
      });
    }

    // Aggregate payment items from tickets
    const paymentBuckets = new Map<string, { label: string; amount: number }>();
    for (const ticket of tickets) {
      for (const pi of ticket.payment_items ?? []) {
        const typeKey = (pi.type || 'cash').trim();
        const amt = toNum(pi.amount_collected ?? pi.amount, 0);
        if (amt <= 0) continue;
        // Skip non-cash discount tender entries when discounts are already deducted
        if (typeKey === 'other_discount' && options.discountMode === 'separate-line') {
          continue;
        }
        const cur = paymentBuckets.get(typeKey);
        if (cur) {
          cur.amount += amt;
        } else {
          paymentBuckets.set(typeKey, {
            label: pi.display_name || typeKey,
            amount: amt,
          });
        }
      }
    }

    const payments: DryRunPaymentPreview[] = [];
    for (const [typeKey, pInfo] of paymentBuckets.entries()) {
      const accountId = savedConfig.paymentTypeToAccount[typeKey] ?? null;
      const account = accountId ? accountMap.get(accountId) : undefined;
      if (!accountId || !account) {
        issues.push({
          severity: 'warning',
          code: 'MISSING_PAYMENT_ACCOUNT',
          message: `Payment type "${pInfo.label}" (${typeKey}) is not mapped to a QNE Bank/Cash Account.`,
        });
      }
      payments.push({
        mytimeType: typeKey,
        mytimeLabel: pInfo.label,
        accountId: account?.id ?? null,
        accountCode: account?.code ?? '',
        accountName: account?.name ?? 'Unmapped Account',
        amount: round2(pInfo.amount),
      });
    }

    for (const name of unmappedServices) {
      issues.push({
        severity: 'error',
        code: 'UNMAPPED_SERVICE',
        message: `MyTime service "${name}" has no assigned Service ID code in catalog.`,
      });
    }
    for (const code of missingStocks) {
      issues.push({
        severity: 'error',
        code: 'STOCK_NOT_FOUND',
        message: `Stock code "${code}" was not found in QNE Stocks.`,
      });
    }
    for (const code of missingUoms) {
      issues.push({
        severity: 'error',
        code: 'MISSING_UOM',
        message: `Stock code "${code}" has no active base UOM in QNE.`,
      });
    }

    const netTotalAmount = round2(lines.reduce((s, l) => s + l.netAmount, 0));
    const hasErrors = issues.some((iss) => iss.severity === 'error');
    const status: DryRunCashSaleDraft['status'] = existingQneDocCode
      ? 'duplicate'
      : hasErrors
        ? 'blocked'
        : 'ready';

    const payload: Record<string, unknown> = {
      docDate,
      postDate: docDate,
      taxDate: docDate,
      customerId: savedConfig.defaults.customerId || lookups.customerId,
      currencyId: lookups.currencyId,
      currencyRate: 1,
      termId: lookups.termId,
      projectId,
      description: 'SALES',
      referenceNo,
      isTaxInclusive: savedConfig.defaults.isTaxInclusive,
      isPostToAR: false,
      isMultiPayment: payments.length > 0,
      itemDetails: lines.map((l) => ({
        pos: l.pos,
        projectId,
        stockId: l.stockId,
        uomId: l.uomId,
        qty: l.qty,
        unitPrice: l.unitPrice,
        discountAmount: l.discountAmount,
        taxCodeId: l.taxCodeId,
        isTaxInclusive: savedConfig.defaults.isTaxInclusive,
        description: l.stockName,
      })),
      multiPayments: payments.map((p) => ({
        accountId: p.accountId,
        amount: p.amount,
        description: lookups.customerName,
        referenceNo,
      })),
    };

    drafts.push({
      draftKey,
      status,
      docDate,
      referenceNo,
      existingQneDocCode,
      locationId,
      locationName,
      projectId,
      projectLabel,
      ticketCount: tickets.length,
      ticketUuids: tickets.map((t) => t.uuid || String(t.id)),
      netTotalAmount,
      discountTotal: round2(totalSeparateDiscount),
      lines,
      payments,
      issues,
      payload,
    });
  }

  const summary = {
    totalDrafts: drafts.length,
    readyCount: drafts.filter((d) => d.status === 'ready').length,
    blockedCount: drafts.filter((d) => d.status === 'blocked').length,
    duplicateCount: drafts.filter((d) => d.status === 'duplicate').length,
    totalNetAmount: round2(drafts.reduce((s, d) => s + d.netTotalAmount, 0)),
  };

  return {
    ok: true,
    dryRun: true,
    wroteToQne: false,
    latencyMs: Math.round(performance.now() - start),
    ticketsScanned: allTickets.length,
    ticketsMatched: matchedTickets.length,
    summary,
    drafts,
  };
}
