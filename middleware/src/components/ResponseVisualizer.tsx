import { Fragment, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Layers, Search, Table2 } from 'lucide-react';

interface ResponseVisualizerProps {
  data: unknown;
}

type PlainRecord = Record<string, unknown>;

function isPlainRecord(val: unknown): val is PlainRecord {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function formatScalar(val: unknown): string {
  if (val === null || val === undefined) return '—';
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  if (typeof val === 'number') {
    return Number.isInteger(val)
      ? val.toLocaleString('en-US')
      : val.toLocaleString('en-US', { maximumFractionDigits: 4 });
  }
  if (typeof val === 'string') return val === '' ? '—' : val;
  if (Array.isArray(val)) return `[${val.length} items]`;
  if (isPlainRecord(val)) {
    const label =
      val.name ?? val.code ?? val.docCode ?? val.nickname ?? val.fullName ?? val.id;
    if (label !== undefined && label !== null && typeof label !== 'object') {
      return String(label);
    }
    return `{${Object.keys(val).length} fields}`;
  }
  return String(val);
}

function pickTableColumns(rows: PlainRecord[]): string[] {
  const priority = [
    'pos',
    'id',
    'mytime_id',
    'docCode',
    'uuid',
    'code',
    'docDate',
    'closed_at',
    'created_at',
    'name',
    'nickname',
    'customerName',
    'my_client_client_name',
    'projectCode',
    'description',
    'status',
    'netTotalAmount',
    'totalAmount',
    'listPrice',
    'rate',
    'baseUOM',
    'isActive',
  ];

  const keySet = new Set<string>();
  for (const row of rows.slice(0, 25)) {
    for (const k of Object.keys(row)) {
      keySet.add(k);
    }
  }

  const allKeys = Array.from(keySet);
  const prioritized = priority.filter((k) => keySet.has(k));
  const rest = allKeys.filter((k) => {
    if (prioritized.includes(k)) return false;
    // Push bulky nested arrays/objects to the back
    const sample = rows.find((r) => r[k] !== null && r[k] !== undefined)?.[k];
    return typeof sample !== 'object';
  });
  const nested = allKeys.filter(
    (k) => !prioritized.includes(k) && !rest.includes(k)
  );

  return [...prioritized, ...rest, ...nested].slice(0, 14);
}

function unwrapPayload(raw: unknown): {
  kind: 'cashsale' | 'array' | 'object' | 'primitive';
  title?: string;
  totalCount?: number;
  record?: PlainRecord;
  rows?: PlainRecord[];
} {
  if (!isPlainRecord(raw)) {
    if (Array.isArray(raw)) {
      const objRows = raw.filter(isPlainRecord);
      if (objRows.length > 0) {
        return { kind: 'array', rows: objRows, totalCount: raw.length };
      }
    }
    return { kind: 'primitive' };
  }

  // Unwrap QNE envelope: { code, message, data: ... }
  let inner: unknown = raw;
  let totalCount: number | undefined;
  let envelopeTitle: string | undefined;

  if ('data' in raw && raw.data !== undefined && raw.data !== null && ('success' in raw || 'code' in raw)) {
    inner = raw.data;
    if (typeof raw.message === 'string' && raw.message) {
      envelopeTitle = raw.message;
    }
  }

  // OData / QNE PageQueryResult: { count, value: [...] }
  if (isPlainRecord(inner) && Array.isArray(inner.value)) {
    const objRows = inner.value.filter(isPlainRecord);
    return {
      kind: 'array',
      title: envelopeTitle,
      totalCount: typeof inner.count === 'number' ? inner.count : objRows.length,
      rows: objRows,
    };
  }

  // Direct array inside envelope (e.g. /api/Projects/All)
  if (Array.isArray(inner)) {
    const objRows = inner.filter(isPlainRecord);
    if (objRows.length > 0) {
      return {
        kind: 'array',
        title: envelopeTitle,
        totalCount: objRows.length,
        rows: objRows,
      };
    }
  }

  // MyTime / generic named collection wrapper: { tickets: [...], count } or { locations: [...] }
  if (isPlainRecord(inner)) {
    const listKeys = ['tickets', 'locations', 'employees', 'appointments', 'clients', 'items', 'rows', 'results'];
    for (const lk of listKeys) {
      if (Array.isArray(inner[lk])) {
        const objRows = (inner[lk] as unknown[]).filter(isPlainRecord);
        return {
          kind: 'array',
          title: lk,
          totalCount: typeof inner.count === 'number' ? inner.count : objRows.length,
          rows: objRows,
        };
      }
    }

    // QNE Document detail (e.g. Cash Sale with itemDetails / multiPayments)
    if (Array.isArray(inner.itemDetails) || Array.isArray(inner.multiPayments)) {
      return {
        kind: 'cashsale',
        title: typeof inner.docCode === 'string' ? inner.docCode : envelopeTitle,
        record: inner,
      };
    }

    return {
      kind: 'object',
      title: envelopeTitle,
      totalCount,
      record: inner,
    };
  }

  return { kind: 'primitive' };
}

function KeyValueGrid({ record, query }: { record: PlainRecord; query: string }) {
  const entries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.entries(record).filter(([k, v]) => {
      if (!q) return true;
      return k.toLowerCase().includes(q) || formatScalar(v).toLowerCase().includes(q);
    });
  }, [record, query]);

  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {entries.map(([key, val]) => {
        const isComplex = isPlainRecord(val) || (Array.isArray(val) && val.length > 0);
        return (
          <div
            key={key}
            className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2"
          >
            <div className="text-[11px] font-medium text-[var(--ink-3)]">{key}</div>
            {isComplex ? (
              <pre className="mt-1 max-h-28 overflow-auto font-mono text-[11px] text-[var(--ink-2)]">
                {JSON.stringify(val, null, 2)}
              </pre>
            ) : (
              <div
                className={`mt-0.5 break-all font-mono text-xs ${
                  val === null || val === undefined || val === ''
                    ? 'text-[var(--line-strong)]'
                    : typeof val === 'boolean'
                      ? val
                        ? 'text-[var(--ok)]'
                        : 'text-[var(--warn)]'
                      : 'text-[var(--ink)]'
                }`}
              >
                {formatScalar(val)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function DataTable({
  rows,
  query,
}: {
  rows: PlainRecord[];
  query: string;
}) {
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);
  const columns = useMemo(() => pickTableColumns(rows), [rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) =>
      Object.values(row).some((v) => formatScalar(v).toLowerCase().includes(q))
    );
  }, [rows, query]);

  if (filtered.length === 0) {
    return (
      <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-6 text-center text-xs text-[var(--ink-3)]">
        No matching rows in this response.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--surface)]">
      <div className="max-h-96 overflow-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 z-10 bg-[var(--sunken)]">
            <tr className="border-b border-[var(--line)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-3)]">
              <th className="w-8 px-2 py-2" />
              {columns.map((col) => (
                <th key={col} className="whitespace-nowrap px-3 py-2">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--line)]">
            {filtered.map((row, idx) => {
              const isExpanded = expandedIdx === idx;
              return (
                <Fragment key={`row-${idx}`}>
                  <tr
                    onClick={() => setExpandedIdx(isExpanded ? null : idx)}
                    className="cursor-pointer transition hover:bg-[var(--sunken)]/70"
                  >
                    <td className="px-2 py-2 text-[var(--ink-3)]">
                      {isExpanded ? (
                        <ChevronDown className="h-3.5 w-3.5 text-[var(--brand)]" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                    </td>
                    {columns.map((col) => {
                      const val = row[col];
                      const text = formatScalar(val);
                      const isNum = typeof val === 'number';
                      return (
                        <td
                          key={col}
                          className={`max-w-[220px] truncate whitespace-nowrap px-3 py-2 ${
                            isNum ? 'font-mono tabular-nums text-[var(--ok)]' : ''
                          } ${
                            col === 'docCode' || col === 'code' || col === 'uuid'
                              ? 'font-mono text-[var(--brand)]'
                              : text === '—'
                                ? 'text-[var(--line-strong)]'
                                : 'text-[var(--ink)]'
                          }`}
                          title={text}
                        >
                          {text}
                        </td>
                      );
                    })}
                  </tr>
                  {isExpanded && (
                    <tr className="bg-[var(--paper)]/90">
                      <td colSpan={columns.length + 1} className="p-3">
                        <KeyValueGrid record={row} query="" />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CashSaleVisual({ record, query }: { record: PlainRecord; query: string }) {
  const itemDetails = Array.isArray(record.itemDetails)
    ? record.itemDetails.filter(isPlainRecord)
    : [];
  const multiPayments = Array.isArray(record.multiPayments)
    ? record.multiPayments.filter(isPlainRecord)
    : [];

  const summaryFields: Array<[string, unknown]> = [
    ['Doc Code', record.docCode],
    ['Date', record.docDate],
    ['Status', record.status ?? (record.isCancelled ? 'Cancelled' : 'Posted')],
    ['Customer', record.customerName ?? record.customerCode],
    ['Project', isPlainRecord(record.project) ? `${record.project.code} — ${record.project.name}` : record.projectCode],
    ['Term', record.termCode],
    ['Description', record.description],
    ['Ref No.', record.referenceNo],
    ['Tax Inclusive', record.isTaxInclusive],
    ['Subtotal', record.subtotalAmount],
    ['Tax Total', record.taxTotalAmount],
    ['Net Total', record.netTotalAmount],
  ];

  const mappedItems = itemDetails.map((it) => ({
    pos: it.pos,
    stockCode: isPlainRecord(it.stock) ? it.stock.code : it.stockId,
    description: it.description,
    qty: it.qty,
    uom: isPlainRecord(it.uom) ? it.uom.code : it.uomId,
    unitPrice: it.unitPrice,
    discountAmount: it.discountAmount,
    netAmount: it.netAmount,
    taxCode: isPlainRecord(it.taxCode) ? it.taxCode.code : it.taxCodeId,
    taxAmount: it.taxAmount,
    account: it.accountName,
    project: isPlainRecord(it.project) ? it.project.name : it.projectId,
  }));

  const mappedPayments = multiPayments.map((mp) => ({
    id: mp.id,
    accountCode: isPlainRecord(mp.account) ? mp.account.code : '',
    accountName: isPlainRecord(mp.account) ? mp.account.name : mp.accountId,
    amount: mp.amount,
    bankChargesAmount: mp.bankChargesAmount,
    description: mp.description,
    referenceNo: mp.referenceNo,
  }));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {summaryFields.map(([label, val]) => (
          <div
            key={label}
            className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2"
          >
            <div className="text-[11px] text-[var(--ink-3)]">{label}</div>
            <div
              className={`mt-0.5 truncate font-mono text-xs font-semibold ${
                label === 'Net Total'
                  ? 'text-[var(--ok)]'
                  : label === 'Doc Code'
                    ? 'text-[var(--brand)]'
                    : 'text-[var(--ink)]'
              }`}
              title={formatScalar(val)}
            >
              {formatScalar(val)}
            </div>
          </div>
        ))}
      </div>

      {mappedItems.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-2)]">
            <Table2 className="h-3.5 w-3.5 text-[var(--brand)]" />
            Line Items ({mappedItems.length})
          </div>
          <DataTable rows={mappedItems} query={query} />
        </div>
      )}

      {mappedPayments.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-2)]">
            <Layers className="h-3.5 w-3.5 text-[var(--info)]" />
            Multi-Payments ({mappedPayments.length})
          </div>
          <DataTable rows={mappedPayments} query={query} />
        </div>
      )}
    </div>
  );
}

export function ResponseVisualizer({ data }: ResponseVisualizerProps) {
  const [query, setQuery] = useState('');
  const parsed = useMemo(() => unwrapPayload(data), [data]);

  if (parsed.kind === 'primitive') {
    return (
      <div className="p-4 font-mono text-xs text-[var(--ink-2)]">
        {typeof data === 'string' ? data : JSON.stringify(data, null, 2)}
      </div>
    );
  }

  return (
    <div className="space-y-3 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {parsed.title && (
            <span className="rounded border border-[var(--brand)]/35 bg-[var(--brand-wash)] px-2 py-0.5 font-medium text-[var(--brand)]">
              {parsed.title}
            </span>
          )}
          {parsed.totalCount !== undefined && (
            <span className="text-[var(--ink-3)]">
              Total records:{' '}
              <span className="font-mono font-semibold text-[var(--ink)]">
                {parsed.totalCount.toLocaleString()}
              </span>
              {parsed.rows && parsed.rows.length !== parsed.totalCount
                ? ` (showing ${parsed.rows.length})`
                : ''}
            </span>
          )}
          {parsed.kind === 'array' && (
            <span className="text-[11px] text-[var(--ink-3)]">
              Click any row to inspect all fields
            </span>
          )}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-3)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter visualized data..."
            className="w-full rounded-md border border-[var(--line-strong)] bg-[var(--surface)] py-1.5 pl-8 pr-2.5 text-xs text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:border-[var(--brand)] focus:outline-none"
          />
        </div>
      </div>

      {parsed.kind === 'cashsale' && parsed.record && (
        <CashSaleVisual record={parsed.record} query={query} />
      )}

      {parsed.kind === 'array' && parsed.rows && (
        <DataTable rows={parsed.rows} query={query} />
      )}

      {parsed.kind === 'object' && parsed.record && (
        <KeyValueGrid record={parsed.record} query={query} />
      )}
    </div>
  );
}
