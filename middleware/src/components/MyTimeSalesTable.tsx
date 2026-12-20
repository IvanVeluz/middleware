import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Loader2,
  RefreshCw,
  Search,
} from 'lucide-react';
import type {
  ConnectionStatus,
  MyTimeLocation,
  SalesItemKind,
  SalesLineRow,
  SalesResponse,
} from '../types';

interface MyTimeSalesTableProps {
  kind: SalesItemKind;
  onStatusChange: (status: ConnectionStatus) => void;
}

const MONEY_KEYS = new Set<keyof SalesLineRow>([
  'unitPrice',
  'revenue',
  'prepaids',
  'discounts',
  'refunds',
  'netRevenue',
  'totalCost',
  'profit',
  'salesTax',
  'refundedTax',
]);

function getColumns(kind: SalesItemKind): { key: keyof SalesLineRow; label: string; align?: 'right' }[] {
  return [
    { key: 'location', label: 'Location' },
    { key: 'date', label: 'Date' },
    { key: 'ticket', label: 'Ticket' },
    { key: 'client', label: 'Client' },
    { key: 'clientId', label: 'Client ID', align: 'right' },
    { key: 'staff', label: 'Staff' },
    { key: 'product', label: kind === 'services' ? 'Service' : 'Product' },
    { key: 'sku', label: kind === 'services' ? 'Service ID' : 'SKU' },
    { key: 'category', label: 'Category' },
    { key: 'brand', label: 'Brand' },
    { key: 'vendor', label: 'Vendor' },
    { key: 'qtySold', label: 'Qty. Sold', align: 'right' },
    { key: 'unitPrice', label: 'Unit Price', align: 'right' },
    { key: 'revenue', label: 'Revenue', align: 'right' },
    { key: 'prepaids', label: 'Prepaids', align: 'right' },
    { key: 'discounts', label: 'Discounts', align: 'right' },
    { key: 'refunds', label: 'Refunds', align: 'right' },
    { key: 'netRevenue', label: 'Net Revenue', align: 'right' },
    { key: 'totalCost', label: 'Total Cost', align: 'right' },
    { key: 'profit', label: 'Profit', align: 'right' },
    { key: 'marginPct', label: '% Margin', align: 'right' },
    { key: 'salesTax', label: 'Sales Tax', align: 'right' },
    { key: 'refundedTax', label: 'Refunded Tax', align: 'right' },
  ];
}

function formatDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-PH', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatMoney(n: number): string {
  return n.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatCellValue(row: SalesLineRow, key: keyof SalesLineRow, forExport = false): string {
  const val = row[key];
  if (val === null || val === undefined || val === '') return forExport ? '' : '—';
  if (key === 'date') return forExport ? String(val) : formatDate(String(val));
  if (key === 'marginPct') return `${Number(val).toFixed(2)}%`;
  if (MONEY_KEYS.has(key)) return forExport ? Number(val).toFixed(2) : formatMoney(Number(val));
  return String(val);
}

export function MyTimeSalesTable({ kind, onStatusChange }: MyTimeSalesTableProps) {
  const isProducts = kind === 'products';
  const columns = useMemo(() => getColumns(kind), [kind]);
  const [locations, setLocations] = useState<MyTimeLocation[]>([]);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [scanPages, setScanPages] = useState(isProducts ? 3 : 1);
  const [locationId, setLocationId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SalesResponse | null>(null);
  const [copied, setCopied] = useState(false);

  // Reset pagination & scan depth when switching between Services and Product pages
  useEffect(() => {
    setPage(1);
    setScanPages(kind === 'products' ? 3 : 1);
    setSearch('');
  }, [kind]);

  const fetchSales = useCallback(
    async (targetPage = page) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          kind,
          page: String(targetPage),
          per_page: String(perPage),
          scan_pages: String(scanPages),
        });
        if (locationId) params.set('location_id', locationId);
        if (statusFilter) params.set('status', statusFilter);

        const res = await fetch(`/api/mytime/tickets/sales?${params.toString()}`);
        const data: SalesResponse = await res.json();
        setResult(data);
        onStatusChange(data.ok ? 'ok' : 'error');
      } catch (error) {
        setResult({
          ok: false,
          error: error instanceof Error ? error.message : 'Failed to fetch tickets',
        });
        onStatusChange('error');
      } finally {
        setLoading(false);
      }
    },
    [kind, page, perPage, scanPages, locationId, statusFilter, onStatusChange]
  );

  useEffect(() => {
    fetch('/api/mytime/locations')
      .then((res) => res.json())
      .then((data) => {
        if (data.ok && Array.isArray(data.locations)) {
          setLocations(data.locations);
        }
      })
      .catch(() => {
        // Ignore location prefetch errors
      });
  }, []);

  useEffect(() => {
    fetchSales(page);
  }, [fetchSales, page]);

  const rows = useMemo(() => result?.rows ?? [], [result]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [
        r.location,
        r.ticket,
        r.client,
        String(r.clientId ?? ''),
        r.staff,
        r.product,
        r.sku,
        r.serviceCatalogName ?? '',
        r.category,
        r.brand,
        r.vendor,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [rows, search]);

  const filteredTotals = useMemo(() => {
    const t = filteredRows.reduce(
      (acc, r) => ({
        qtySold: acc.qtySold + r.qtySold,
        revenue: acc.revenue + r.revenue,
        prepaids: acc.prepaids + r.prepaids,
        discounts: acc.discounts + r.discounts,
        refunds: acc.refunds + r.refunds,
        netRevenue: acc.netRevenue + r.netRevenue,
        totalCost: acc.totalCost + r.totalCost,
        profit: acc.profit + r.profit,
        salesTax: acc.salesTax + r.salesTax,
        refundedTax: acc.refundedTax + r.refundedTax,
      }),
      {
        qtySold: 0,
        revenue: 0,
        prepaids: 0,
        discounts: 0,
        refunds: 0,
        netRevenue: 0,
        totalCost: 0,
        profit: 0,
        salesTax: 0,
        refundedTax: 0,
      }
    );
    const uniqueTickets = new Set(filteredRows.map((r) => r.ticketId)).size;
    const avgUnitPrice = t.qtySold > 0 ? t.revenue / t.qtySold : 0;
    const marginPct = t.netRevenue > 0 ? (t.profit / t.netRevenue) * 100 : 0;
    const mappedCount = filteredRows.filter((r) => Boolean(r.sku)).length;
    return { ...t, uniqueTickets, avgUnitPrice, marginPct, mappedCount };
  }, [filteredRows]);

  const totalPages = result?.totalTickets
    ? Math.max(1, Math.ceil(result.totalTickets / (perPage * scanPages)))
    : 1;

  const buildDelimited = (delimiter: ',' | '\t') => {
    const escape = (v: string) => {
      if (delimiter === '\t') return v.replace(/[\t\r\n]/g, ' ');
      return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
    };
    const header = columns.map((c) => escape(c.label)).join(delimiter);
    const lines = filteredRows.map((row) =>
      columns.map((c) => escape(formatCellValue(row, c.key, true))).join(delimiter)
    );
    return [header, ...lines].join('\n');
  };

  const handleExportCsv = () => {
    const csv = buildDelimited(',');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mytime-${kind}-page-${page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyTsv = async () => {
    try {
      await navigator.clipboard.writeText(buildDelimited('\t'));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-[var(--ink)]">
            {isProducts ? 'Product Sales' : 'Service Sales'}
          </h2>
          <p className="text-xs text-[var(--ink-3)]">
            {isProducts
              ? 'Retail product line items (sku_item) from MyTime /api/tickets with resolved Location, Staff, SKU, Category, Brand, and Vendor.'
              : 'Service line items (slot_variation) from MyTime /api/tickets with assigned Service ID codes, resolved Location, and Staff.'}
          </p>
        </div>
        {result?.ok && (
          <div className="flex flex-wrap items-center gap-2">
            {!isProducts && filteredRows.length > 0 && (
              <span
                className={`rounded-full border px-3 py-1 text-xs font-medium ${
                  filteredTotals.mappedCount === filteredRows.length
                    ? 'border-[var(--ok)]/40 bg-[var(--ok-wash)] text-[var(--ok)]'
                    : 'border-[var(--warn)]/40 bg-[var(--warn-wash)] text-[var(--warn)]'
                }`}
              >
                IDs Mapped:{' '}
                <span className="font-mono">
                  {filteredTotals.mappedCount}/{filteredRows.length}
                </span>
              </span>
            )}
            <span className="rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1 text-xs text-[var(--ink-3)]">
              Scanned{' '}
              <span className="font-mono text-[var(--ink)]">{result.ticketsReturned ?? 0}</span>{' '}
              tickets →{' '}
              <span className="font-mono text-[var(--ink)]">{filteredRows.length}</span>{' '}
              {isProducts ? 'product' : 'service'} rows
            </span>
          </div>
        )}
      </div>

      {/* Filter & Action Toolbar */}
      <div
        className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4"
        style={{ boxShadow: 'var(--shadow-card)' }}
      >
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[200px] flex-1">
            <label className="mb-1 block text-xs font-medium text-[var(--ink-3)]">
              Filter loaded rows
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-3)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  isProducts
                    ? 'Product, SKU, category, brand, client, ticket...'
                    : 'Service, Service ID, staff, client, ticket, location...'
                }
                className="w-full rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] py-2 pl-8 pr-3 text-xs text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:border-[var(--brand)] focus:outline-none"
              />
            </div>
          </div>

          <div className="w-56">
            <label className="mb-1 block text-xs font-medium text-[var(--ink-3)]">Location</label>
            <select
              value={locationId}
              onChange={(e) => {
                setLocationId(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-3 py-2 text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            >
              <option value="">All locations ({locations.length})</option>
              {locations.map((loc) => (
                <option key={loc.mytime_id} value={loc.mytime_id}>
                  {loc.nickname} (#{loc.mytime_id})
                </option>
              ))}
            </select>
          </div>

          <div className="w-28">
            <label className="mb-1 block text-xs font-medium text-[var(--ink-3)]">Status</label>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-3 py-2 text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            >
              <option value="">All</option>
              <option value="closed">Closed</option>
              <option value="open">Open</option>
            </select>
          </div>

          <div className="w-32">
            <label className="mb-1 block text-xs font-medium text-[var(--ink-3)]">
              Tickets Scanned
            </label>
            <select
              value={scanPages * perPage}
              onChange={(e) => {
                const total = Number(e.target.value);
                if (total <= 20) {
                  setPerPage(total);
                  setScanPages(1);
                } else {
                  setPerPage(20);
                  setScanPages(Math.round(total / 20));
                }
                setPage(1);
              }}
              className="w-full rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-3 py-2 text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            >
              <option value={10}>10 tickets</option>
              <option value={20}>20 tickets</option>
              <option value={40}>40 tickets</option>
              <option value={60}>60 tickets</option>
              <option value={100}>100 tickets</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fetchSales(page)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-3.5 py-2 text-xs font-semibold text-[var(--on-brand)] transition hover:bg-[var(--brand-hover)] disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Refresh
            </button>

            <button
              type="button"
              onClick={handleCopyTsv}
              disabled={filteredRows.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line-strong)] bg-[var(--sunken)] px-3 py-2 text-xs font-medium text-[var(--ink-2)] transition hover:text-[var(--ink)] disabled:opacity-40"
              title="Copy tab-separated rows for Excel / Google Sheets"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-[var(--ok)]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? 'Copied' : 'Copy TSV'}
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredRows.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line-strong)] bg-[var(--sunken)] px-3 py-2 text-xs font-medium text-[var(--ink-2)] transition hover:text-[var(--ink)] disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
          </div>
        </div>
      </div>

      {/* Summary KPI Strip */}
      {result?.ok && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5">
            <div className="text-[11px] text-[var(--ink-3)]">Tickets Matched</div>
            <div className="mt-0.5 font-mono text-sm font-semibold text-[var(--ink)]">
              {filteredTotals.uniqueTickets}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5">
            <div className="text-[11px] text-[var(--ink-3)]">Qty. Sold</div>
            <div className="mt-0.5 font-mono text-sm font-semibold text-[var(--ink)]">
              {filteredTotals.qtySold}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5">
            <div className="text-[11px] text-[var(--ink-3)]">Revenue</div>
            <div className="mt-0.5 font-mono text-sm font-semibold text-[var(--ink)]">
              {formatMoney(filteredTotals.revenue)}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5">
            <div className="text-[11px] text-[var(--ink-3)]">Discounts</div>
            <div className="mt-0.5 font-mono text-sm font-semibold text-[var(--warn)]">
              {formatMoney(filteredTotals.discounts)}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5">
            <div className="text-[11px] text-[var(--ink-3)]">Refunds</div>
            <div className="mt-0.5 font-mono text-sm font-semibold text-[var(--bad)]">
              {formatMoney(filteredTotals.refunds)}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5">
            <div className="text-[11px] text-[var(--ink-3)]">Net Revenue</div>
            <div className="mt-0.5 font-mono text-sm font-semibold text-[var(--ok)]">
              {formatMoney(filteredTotals.netRevenue)}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5">
            <div className="text-[11px] text-[var(--ink-3)]">Sales Tax</div>
            <div className="mt-0.5 font-mono text-sm font-semibold text-[var(--ink)]">
              {formatMoney(filteredTotals.salesTax)}
            </div>
          </div>
        </div>
      )}

      {/* Error State */}
      {result && !result.ok && (
        <div className="rounded-xl border border-[var(--bad)]/35 bg-[var(--bad-wash)] p-4 text-xs text-[var(--bad)]">
          <div className="font-semibold">
            Failed to load MyTime {kind} ({result.status || 'Error'})
          </div>
          <pre className="mt-2 overflow-auto font-mono text-[11px] text-[var(--ink)]">
            {result.error || JSON.stringify(result.data, null, 2)}
          </pre>
        </div>
      )}

      {/* 23-Column Data Table */}
      <div
        className="overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface)]"
        style={{ boxShadow: 'var(--shadow-card)' }}
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--line)] bg-[var(--sunken)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-3)]">
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className={`whitespace-nowrap px-3 py-2.5 ${
                      col.align === 'right' ? 'text-right' : 'text-left'
                    }`}
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {loading && filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="px-4 py-12 text-center text-[var(--ink-3)]">
                    <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-[var(--brand)]" />
                    Fetching {isProducts ? 'product' : 'service'} sales from MyTime...
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="px-4 py-12 text-center text-[var(--ink-3)]">
                    No {isProducts ? 'product' : 'service'} line items found in this batch. Try
                    increasing &ldquo;Tickets Scanned&rdquo; or moving to the next batch.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, idx) => (
                  <tr
                    key={`${row.ticketId}-${row.sku || row.product}-${idx}`}
                    className="transition hover:bg-[var(--sunken)]/70"
                  >
                    {columns.map((col) => {
                      if (col.key === 'sku' && !isProducts) {
                        return (
                          <td key={col.key} className="whitespace-nowrap px-3 py-2">
                            {row.sku ? (
                              <span
                                title={
                                  row.serviceCatalogName
                                    ? `${row.serviceCatalogType || 'SERVICE'}: ${row.serviceCatalogName} (${row.serviceMatchMethod})`
                                    : undefined
                                }
                                className="inline-flex items-center gap-1 rounded border border-[var(--brand)]/35 bg-[var(--brand-wash)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--brand)]"
                              >
                                {row.sku}
                              </span>
                            ) : (
                              <span className="inline-flex items-center rounded border border-[var(--warn)]/30 bg-[var(--warn-wash)] px-2 py-0.5 text-[11px] text-[var(--warn)]">
                                Unmapped
                              </span>
                            )}
                          </td>
                        );
                      }

                      const text = formatCellValue(row, col.key);
                      const isNumeric =
                        col.align === 'right' ||
                        MONEY_KEYS.has(col.key) ||
                        col.key === 'marginPct';
                      return (
                        <td
                          key={col.key}
                          className={`whitespace-nowrap px-3 py-2 ${
                            isNumeric ? 'text-right font-mono tabular-nums' : ''
                          } ${
                            col.key === 'ticket'
                              ? 'font-mono text-[var(--info)]'
                              : col.key === 'sku' && text !== '—'
                                ? 'font-mono text-[var(--brand)]'
                                : col.key === 'netRevenue'
                                  ? 'font-medium text-[var(--ok)]'
                                  : col.key === 'discounts' && row.discounts > 0
                                    ? 'text-[var(--warn)]'
                                    : col.key === 'refunds' && row.refunds > 0
                                      ? 'text-[var(--bad)]'
                                      : text === '—'
                                        ? 'text-[var(--line-strong)]'
                                        : 'text-[var(--ink)]'
                          }`}
                        >
                          {text}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>

            {/* Total Summary Footer Row */}
            {filteredRows.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-[var(--line-strong)] bg-[var(--sunken)] font-semibold text-[var(--ink)]">
                  <td className="whitespace-nowrap px-3 py-2.5">Total</td>
                  <td className="px-3 py-2.5" />
                  <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[var(--info)]">
                    {filteredTotals.uniqueTickets}
                  </td>
                  <td className="px-3 py-2.5" colSpan={8} />
                  <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums">
                    {filteredTotals.qtySold}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-[var(--ink-2)]">
                    {formatMoney(filteredTotals.avgUnitPrice)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatMoney(filteredTotals.revenue)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatMoney(filteredTotals.prepaids)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-[var(--warn)]">
                    {formatMoney(filteredTotals.discounts)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-[var(--bad)]">
                    {formatMoney(filteredTotals.refunds)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-[var(--ok)]">
                    {formatMoney(filteredTotals.netRevenue)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatMoney(filteredTotals.totalCost)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatMoney(filteredTotals.profit)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums">
                    {filteredTotals.marginPct.toFixed(2)}%
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatMoney(filteredTotals.salesTax)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatMoney(filteredTotals.refundedTax)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] bg-[var(--sunken)]/70 px-4 py-2.5 text-xs text-[var(--ink-3)]">
          <div>
            Batch <span className="font-mono text-[var(--ink)]">{page}</span> of{' '}
            <span className="font-mono text-[var(--ink)]">{totalPages.toLocaleString()}</span>
            {result?.latencyMs !== undefined && (
              <span className="ml-3 text-[var(--ink-3)]">({result.latencyMs} ms)</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1 || loading}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--line-strong)] bg-[var(--paper)] px-2.5 py-1 text-[var(--ink-2)] hover:text-[var(--ink)] disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages || loading}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--line-strong)] bg-[var(--paper)] px-2.5 py-1 text-[var(--ink-2)] hover:text-[var(--ink)] disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
