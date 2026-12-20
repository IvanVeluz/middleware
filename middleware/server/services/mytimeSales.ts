import { requestMyTime } from './mytime.js';
import { matchServiceCatalog } from './serviceCatalog.js';

export interface MyTimeLocation {
  mytime_id: number;
  nickname: string;
  city?: string | null;
  partner_id?: string | null;
}

export interface MyTimeEmployee {
  id: number;
  name: string;
  email?: string | null;
  title?: string | null;
}

export type SalesItemKind = 'all' | 'services' | 'products';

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

interface RawDiscount {
  amount?: number | string | null;
  _destroy?: boolean;
  deleted_at?: string | null;
}

interface RawStaff {
  employee_name?: string | null;
}

export interface RawTicketItem {
  id?: number;
  service_id?: number | null;
  variation_id?: number | null;
  display_name?: string | null;
  name?: string | null;
  sku?: string | null;
  barcode?: string | null;
  type?: string | null;
  // Service & generic fields
  category?: string | null;
  category_name?: string | null;
  brand?: string | null;
  brand_name?: string | null;
  vendor?: string | null;
  vendor_name?: string | null;
  // Retail product (sku_item) fields from MyTime
  inventory_sku_id?: number | null;
  inventory_sku_full_name?: string | null;
  inventory_sku_code?: string | null;
  inventory_upc_code?: string | null;
  inventory_category_name?: string | null;
  inventory_brand_name?: string | null;
  inventory_vendor_name?: string | null;
  commission_employee_id?: number | null;
  // Quantities & financials
  quantity?: number | null;
  canceled?: boolean;
  price?: number | string | null;
  amount?: number | string | null;
  amount_before_discount?: number | string | null;
  pre_tax_amount?: number | string | null;
  prepaid_amount?: number | string | null;
  package_purchase_id?: number | null;
  client_membership_id?: number | null;
  applied_discounts?: RawDiscount[] | null;
  refunded_amount?: number | string | null;
  total_cost?: number | string | null;
  cost?: number | string | null;
  tax_amount?: number | string | null;
  refunded_tax_amount?: number | string | null;
  refunded_tax?: number | string | null;
  client_id?: number | null;
  employee_id?: number | null;
  employee_name?: string | null;
  staff?: RawStaff[] | null;
}

export interface RawTicket {
  id: number;
  uuid?: string | null;
  status?: string | null;
  location_id?: number | null;
  employee_id?: number | null;
  created_at?: string | null;
  closed_at?: string | null;
  my_client_client_id?: number | null;
  my_client_client_name?: string | null;
  items?: RawTicketItem[] | null;
}

let cachedLocations: { fetchedAt: number; list: MyTimeLocation[]; map: Map<number, string> } | null = null;
let cachedEmployees: { fetchedAt: number; list: MyTimeEmployee[]; map: Map<number, string> } | null = null;
const CACHE_TTL_MS = 10 * 60 * 1000;

function toNum(value: unknown, fallback = 0): number {
  if (value === null || value === undefined || value === '') return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function isProductItem(item: RawTicketItem): boolean {
  return item.type === 'sku_item' || item.inventory_sku_id != null;
}

export async function getMyTimeLocations(forceRefresh = false): Promise<{
  list: MyTimeLocation[];
  map: Map<number, string>;
}> {
  if (
    !forceRefresh &&
    cachedLocations &&
    Date.now() - cachedLocations.fetchedAt < CACHE_TTL_MS
  ) {
    return { list: cachedLocations.list, map: cachedLocations.map };
  }

  const res = await requestMyTime({ path: '/locations' });
  const rawList =
    res.ok && res.data && typeof res.data === 'object' && 'locations' in res.data
      ? ((res.data as { locations?: MyTimeLocation[] }).locations ?? [])
      : [];

  const map = new Map<number, string>();
  for (const loc of rawList) {
    if (typeof loc.mytime_id === 'number') {
      map.set(loc.mytime_id, loc.nickname || `Location #${loc.mytime_id}`);
    }
  }

  cachedLocations = {
    fetchedAt: Date.now(),
    list: rawList,
    map,
  };

  return { list: rawList, map };
}

export async function getMyTimeEmployees(forceRefresh = false): Promise<{
  list: MyTimeEmployee[];
  map: Map<number, string>;
}> {
  if (
    !forceRefresh &&
    cachedEmployees &&
    Date.now() - cachedEmployees.fetchedAt < CACHE_TTL_MS
  ) {
    return { list: cachedEmployees.list, map: cachedEmployees.map };
  }

  const res = await requestMyTime({ path: '/employees' });
  const rawList =
    res.ok && res.data && typeof res.data === 'object' && 'employees' in res.data
      ? ((res.data as { employees?: MyTimeEmployee[] }).employees ?? [])
      : [];

  const map = new Map<number, string>();
  for (const emp of rawList) {
    if (typeof emp.id === 'number' && emp.name) {
      map.set(emp.id, emp.name.trim());
    }
  }

  cachedEmployees = {
    fetchedAt: Date.now(),
    list: rawList,
    map,
  };

  return { list: rawList, map };
}

export function flattenTicketsToSalesRows(
  tickets: RawTicket[],
  locationMap: Map<number, string>,
  employeeMap: Map<number, string>,
  kind: SalesItemKind = 'all'
): SalesLineRow[] {
  const rows: SalesLineRow[] = [];

  for (const ticket of tickets) {
    const locationId = ticket.location_id ?? null;
    const location =
      locationId !== null
        ? locationMap.get(locationId) ?? `Location #${locationId}`
        : '';
    const date = ticket.closed_at || ticket.created_at || '';
    const ticketCode = ticket.uuid || String(ticket.id);
    const client = ticket.my_client_client_name || '';

    const items = Array.isArray(ticket.items) ? ticket.items : [];
    for (const item of items) {
      const productItem = isProductItem(item);
      if (kind === 'products' && !productItem) continue;
      if (kind === 'services' && productItem) continue;

      const qtySold = item.quantity != null ? toNum(item.quantity, 1) : item.canceled ? 0 : 1;
      const revenue = toNum(
        item.amount_before_discount,
        item.price != null ? toNum(item.price, 0) * qtySold : toNum(item.amount, 0)
      );
      const unitPrice =
        item.price != null
          ? toNum(item.price, 0)
          : qtySold > 0
            ? revenue / qtySold
            : revenue;

      const appliedDiscounts = Array.isArray(item.applied_discounts)
        ? item.applied_discounts
            .filter((d) => !d._destroy && !d.deleted_at)
            .reduce((sum, d) => sum + toNum(d.amount, 0), 0)
        : 0;

      const isPrepaidRedemption = Boolean(
        item.package_purchase_id || item.client_membership_id
      );
      const prepaids =
        item.prepaid_amount != null
          ? toNum(item.prepaid_amount, 0)
          : isPrepaidRedemption
            ? Math.max(0, revenue - toNum(item.amount, 0) - appliedDiscounts)
            : 0;

      const discounts = round2(appliedDiscounts);
      const refunds = round2(toNum(item.refunded_amount, 0));
      const baseNet = toNum(item.pre_tax_amount, toNum(item.amount, revenue - discounts - prepaids));
      const netRevenue = round2(baseNet - refunds);

      const totalCost = round2(
        item.total_cost != null
          ? toNum(item.total_cost, 0)
          : item.cost != null
            ? toNum(item.cost, 0) * qtySold
            : 0
      );
      const profit = round2(netRevenue - totalCost);
      const marginPct = netRevenue > 0 ? round2((profit / netRevenue) * 100) : 0;
      const salesTax = round2(toNum(item.tax_amount, 0));
      const refundedTax = round2(
        toNum(item.refunded_tax_amount, toNum(item.refunded_tax, 0))
      );

      const staffNames = Array.isArray(item.staff)
        ? item.staff
            .map((s) => s.employee_name)
            .filter((n): n is string => Boolean(n && n.trim()))
        : [];
      const fallbackEmpId =
        item.commission_employee_id ?? item.employee_id ?? ticket.employee_id ?? null;
      const staff =
        item.employee_name?.trim() ||
        Array.from(new Set(staffNames)).join(', ') ||
        (fallbackEmpId != null ? employeeMap.get(fallbackEmpId) ?? `#${fallbackEmpId}` : '');

      const displayName =
        item.inventory_sku_full_name ||
        item.display_name ||
        item.name ||
        '';

      const serviceMatch = !productItem
        ? matchServiceCatalog(displayName, round2(unitPrice), item.service_id ?? null)
        : null;

      const sku = productItem
        ? item.inventory_sku_code ||
          item.sku ||
          item.inventory_upc_code ||
          item.barcode ||
          ''
        : serviceMatch?.code ||
          item.sku ||
          item.barcode ||
          '';

      rows.push({
        location,
        locationId,
        date,
        ticket: ticketCode,
        ticketId: ticket.id,
        status: ticket.status || '',
        client,
        clientId: item.client_id ?? ticket.my_client_client_id ?? null,
        staff,
        product: displayName,
        sku,
        serviceCatalogName: serviceMatch?.name,
        serviceCatalogType: serviceMatch?.type,
        serviceMatchMethod: serviceMatch?.matchMethod,
        category:
          item.inventory_category_name ||
          item.category_name ||
          item.category ||
          '',
        brand:
          item.inventory_brand_name ||
          item.brand_name ||
          item.brand ||
          '',
        vendor:
          item.inventory_vendor_name ||
          item.vendor_name ||
          item.vendor ||
          '',
        qtySold,
        unitPrice: round2(unitPrice),
        revenue: round2(revenue),
        prepaids: round2(prepaids),
        discounts,
        refunds,
        netRevenue,
        totalCost,
        profit,
        marginPct,
        salesTax,
        refundedTax,
        itemType: item.type || '',
      });
    }
  }

  return rows;
}
