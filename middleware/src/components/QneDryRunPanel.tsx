import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Loader2,
  Play,
  Save,
  Settings2,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type {
  ConnectionStatus,
  DryRunCashSaleDraft,
  DryRunPreviewResponse,
  QneMappingConfig,
  QneMappingsResponse,
} from '../types';

interface QneDryRunPanelProps {
  onStatusChange: (status: ConnectionStatus) => void;
}

const KNOWN_PAYMENT_TYPES = [
  { key: 'cash', label: 'Cash' },
  { key: 'credit_card', label: 'Credit Card' },
  { key: 'debit_card', label: 'Debit Card' },
  { key: 'other_payment', label: 'Other Payment / E-Wallet' },
  { key: 'check', label: 'Check' },
];

function formatMoney(n: number): string {
  return n.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function DraftCard({ draft }: { draft: DryRunCashSaleDraft }) {
  const [expanded, setExpanded] = useState(true);
  const [showJson, setShowJson] = useState(false);
  const [copied, setCopied] = useState(false);

  const badge =
    draft.status === 'ready'
      ? {
          cls: 'border-[var(--ok)]/40 bg-[var(--ok-wash)] text-[var(--ok)]',
          icon: <CheckCircle2 className="h-3.5 w-3.5" />,
          label: 'Ready (Valid)',
        }
      : draft.status === 'duplicate'
        ? {
            cls: 'border-[var(--info)]/40 bg-[var(--info-wash)] text-[var(--info)]',
            icon: <ShieldCheck className="h-3.5 w-3.5" />,
            label: `Already in QNE (${draft.existingQneDocCode})`,
          }
        : {
            cls: 'border-[var(--bad)]/40 bg-[var(--bad-wash)] text-[var(--bad)]',
            icon: <XCircle className="h-3.5 w-3.5" />,
            label: 'Blocked (Needs Mapping)',
          };

  const handleCopyPayload = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(draft.payload, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div
      className="overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface)]"
      style={{ boxShadow: 'var(--shadow-card)' }}
    >
      <div
        onClick={() => setExpanded((p) => !p)}
        className="flex cursor-pointer flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] bg-[var(--sunken)]/70 px-4 py-3 transition hover:bg-[var(--sunken)]"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          {expanded ? (
            <ChevronDown className="h-4 w-4 text-[var(--ink-3)]" />
          ) : (
            <ChevronRight className="h-4 w-4 text-[var(--ink-3)]" />
          )}
          <span className="font-mono text-xs font-semibold text-[var(--brand)]">
            {draft.referenceNo}
          </span>
          <span className="text-sm font-semibold text-[var(--ink)]">{draft.locationName}</span>
          <span className="rounded border border-[var(--line-strong)] bg-[var(--paper)] px-2 py-0.5 font-mono text-[11px] text-[var(--ink-2)]">
            {draft.docDate}
          </span>
          <span className="text-xs text-[var(--ink-3)]">
            {draft.ticketCount} {draft.ticketCount === 1 ? 'ticket' : 'tickets'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${badge.cls}`}>
            {badge.icon}
            {badge.label}
          </span>
          <span className="font-mono text-sm font-semibold text-[var(--ok)]">
            ₱{formatMoney(draft.netTotalAmount)}
          </span>
        </div>
      </div>

      {expanded && (
        <div className="space-y-4 p-4">
          {/* Header Metadata */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-[var(--line)] bg-[var(--paper)] px-3 py-2">
              <div className="text-[11px] text-[var(--ink-3)]">QNE Project</div>
              <div
                className={`mt-0.5 truncate text-xs font-medium ${
                  draft.projectId ? 'text-[var(--ink)]' : 'text-[var(--bad)]'
                }`}
              >
                {draft.projectLabel}
              </div>
            </div>
            <div className="rounded-lg border border-[var(--line)] bg-[var(--paper)] px-3 py-2">
              <div className="text-[11px] text-[var(--ink-3)]">Tickets Included</div>
              <div className="mt-0.5 truncate font-mono text-xs text-[var(--ink-2)]" title={draft.ticketUuids.join(', ')}>
                {draft.ticketUuids.join(', ')}
              </div>
            </div>
            <div className="rounded-lg border border-[var(--line)] bg-[var(--paper)] px-3 py-2">
              <div className="text-[11px] text-[var(--ink-3)]">Discounts</div>
              <div className="mt-0.5 font-mono text-xs text-[var(--warn)]">
                ₱{formatMoney(draft.discountTotal)}
              </div>
            </div>
            <div className="rounded-lg border border-[var(--line)] bg-[var(--paper)] px-3 py-2">
              <div className="text-[11px] text-[var(--ink-3)]">Line Items</div>
              <div className="mt-0.5 font-mono text-xs text-[var(--ink)]">
                {draft.lines.length} rows
              </div>
            </div>
          </div>

          {/* Validation Issues */}
          {draft.issues.length > 0 && (
            <div className="space-y-1.5">
              {draft.issues.map((iss, idx) => (
                <div
                  key={`${iss.code}-${idx}`}
                  className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                    iss.severity === 'error'
                      ? 'border-[var(--bad)]/35 bg-[var(--bad-wash)] text-[var(--bad)]'
                      : 'border-[var(--warn)]/35 bg-[var(--warn-wash)] text-[var(--warn)]'
                  }`}
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    <strong className="font-mono">[{iss.code}]</strong> {iss.message}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Line Items Table */}
          <div className="overflow-x-auto rounded-lg border border-[var(--line)]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--line)] bg-[var(--sunken)] text-[11px] uppercase tracking-wider text-[var(--ink-3)]">
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">Type</th>
                  <th className="px-3 py-2">Stock Code</th>
                  <th className="px-3 py-2">QNE Stock / Description</th>
                  <th className="px-3 py-2 text-right">Qty</th>
                  <th className="px-3 py-2">UOM</th>
                  <th className="px-3 py-2 text-right">Unit Price</th>
                  <th className="px-3 py-2 text-right">Discount</th>
                  <th className="px-3 py-2">Tax</th>
                  <th className="px-3 py-2 text-right">Net Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)] bg-[var(--paper)]">
                {draft.lines.map((line) => (
                  <tr key={line.pos}>
                    <td className="px-3 py-2 font-mono text-[var(--ink-3)]">{line.pos}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                          line.sourceKind === 'product'
                            ? 'bg-[var(--info-wash)] text-[var(--info)]'
                            : line.sourceKind === 'discount'
                              ? 'bg-[var(--warn-wash)] text-[var(--warn)]'
                              : 'bg-[var(--brand-wash)] text-[var(--brand)]'
                        }`}
                      >
                        {line.sourceKind}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono">
                      {line.stockId ? (
                        <span className="text-[var(--brand)]">{line.stockCode}</span>
                      ) : (
                        <span className="text-[var(--bad)]">{line.stockCode || 'UNMAPPED'}</span>
                      )}
                    </td>
                    <td className="max-w-[260px] truncate px-3 py-2 text-[var(--ink)]" title={line.mytimeName}>
                      {line.stockName}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-[var(--ink)]">
                      {line.qty}
                    </td>
                    <td className="px-3 py-2 font-mono text-[var(--ink-2)]">
                      {line.uomCode || <span className="text-[var(--bad)]">—</span>}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-[var(--ink)]">
                      {formatMoney(line.unitPrice)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-[var(--warn)]">
                      {line.discountAmount ? formatMoney(line.discountAmount) : '—'}
                    </td>
                    <td className="px-3 py-2 font-mono text-[var(--ink-2)]">
                      {line.taxCode || '—'}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums font-medium text-[var(--ok)]">
                      {formatMoney(line.netAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Multi-Payments Summary */}
          {draft.payments.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-medium text-[var(--ink-3)]">Payments:</span>
              {draft.payments.map((p, idx) => (
                <span
                  key={`${p.mytimeType}-${idx}`}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 ${
                    p.accountId
                      ? 'border-[var(--line-strong)] bg-[var(--paper)] text-[var(--ink-2)]'
                      : 'border-[var(--warn)]/40 bg-[var(--warn-wash)] text-[var(--warn)]'
                  }`}
                >
                  <span>{p.mytimeLabel}:</span>
                  <span className="font-mono font-semibold text-[var(--ink)]">
                    ₱{formatMoney(p.amount)}
                  </span>
                  <span>→ {p.accountCode ? `${p.accountCode} (${p.accountName})` : 'Unmapped'}</span>
                </span>
              ))}
            </div>
          )}

          {/* Payload Inspector Toggle */}
          <div className="flex items-center justify-between border-t border-[var(--line)] pt-3">
            <button
              type="button"
              onClick={() => setShowJson((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--line-strong)] bg-[var(--paper)] px-2.5 py-1 text-xs text-[var(--ink-2)] hover:text-[var(--ink)]"
            >
              <Code2 className="h-3.5 w-3.5 text-[var(--brand)]" />
              {showJson ? 'Hide CashSaleDto JSON' : 'Inspect CashSaleDto JSON'}
            </button>

            {showJson && (
              <button
                type="button"
                onClick={handleCopyPayload}
                className="inline-flex items-center gap-1 rounded border border-[var(--line-strong)] bg-[var(--paper)] px-2.5 py-1 text-xs text-[var(--ink-2)] hover:text-[var(--ink)]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[var(--ok)]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy JSON'}
              </button>
            )}
          </div>

          {showJson && (
            <pre className="max-h-72 overflow-auto rounded-lg border border-[var(--line)] bg-[var(--paper)] p-3 font-mono text-[11px] text-[var(--ink-2)]">
              {JSON.stringify(draft.payload, null, 2)}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}

export function QneDryRunPanel({ onStatusChange }: QneDryRunPanelProps) {
  const [mappingsData, setMappingsData] = useState<QneMappingsResponse | null>(null);
  const [mappingsOpen, setMappingsOpen] = useState(false);
  const [locationToProject, setLocationToProject] = useState<Record<string, number>>({});
  const [paymentTypeToAccount, setPaymentTypeToAccount] = useState<Record<string, string>>({});
  const [branchSearch, setBranchSearch] = useState('');
  const [onlyUnmappedBranches, setOnlyUnmappedBranches] = useState(false);
  const [savingMappings, setSavingMappings] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  // Dry-run controls
  const [grouping, setGrouping] = useState<'daily-branch' | 'per-ticket'>('daily-branch');
  const [serviceMode, setServiceMode] = useState<'itemized' | 'consolidated'>('itemized');
  const [discountMode, setDiscountMode] = useState<'separate-line' | 'item-discount'>('separate-line');
  const [locationId, setLocationId] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [scanPages, setScanPages] = useState(2);

  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<DryRunPreviewResponse | null>(null);

  const loadMappings = useCallback(async () => {
    try {
      const res = await fetch('/api/qne/dry-run/mappings');
      const data: QneMappingsResponse = await res.json();
      if (data.ok) {
        setMappingsData(data);
        setLocationToProject(data.mappings.locationToProject);
        setPaymentTypeToAccount(data.mappings.paymentTypeToAccount);
        setServiceMode(data.mappings.defaults.serviceMode);
        setDiscountMode(data.mappings.defaults.discountMode);
        onStatusChange('ok');
      }
    } catch {
      onStatusChange('error');
    }
  }, [onStatusChange]);

  useEffect(() => {
    loadMappings();
  }, [loadMappings]);

  const handleSaveMappings = async () => {
    setSavingMappings(true);
    try {
      const payload: Partial<QneMappingConfig> = {
        locationToProject,
        paymentTypeToAccount,
        defaults: {
          ...(mappingsData?.mappings.defaults ?? {
            customerId: 1215114,
            serviceTaxCode: 'SR-SPS',
            productTaxCode: 'SR-SP',
            consolidatedServiceStockCode: 'SERVICE REVENUE',
            discountStockCode: 'SERVICE DISCOUNT',
            isTaxInclusive: true,
          }),
          serviceMode,
          discountMode,
        },
      };
      const res = await fetch('/api/qne/dry-run/mappings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.ok) {
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 1800);
      }
    } finally {
      setSavingMappings(false);
    }
  };

  const handleRunDryRun = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/qne/dry-run/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          grouping,
          serviceMode,
          discountMode,
          locationId: locationId ? Number(locationId) : null,
          dateFilter: dateFilter.trim(),
          scanPages,
          perPage: 20,
        }),
      });
      const data: DryRunPreviewResponse = await res.json();
      setPreview(data);
      onStatusChange(data.ok ? 'ok' : 'error');
    } catch (error) {
      setPreview({
        ok: false,
        dryRun: true,
        wroteToQne: false,
        error: error instanceof Error ? error.message : 'Dry-run preview failed',
      });
      onStatusChange('error');
    } finally {
      setLoading(false);
    }
  };

  const filteredLocations = useMemo(() => {
    const locs = (mappingsData?.mytimeLocations ?? []).filter(
      (l) => l.nickname?.toLowerCase() !== 'template'
    );
    const q = branchSearch.trim().toLowerCase();
    return locs.filter((l) => {
      const isMapped = Boolean(locationToProject[String(l.mytime_id)]);
      if (onlyUnmappedBranches && isMapped) return false;
      if (!q) return true;
      return (
        l.nickname.toLowerCase().includes(q) ||
        String(l.mytime_id).includes(q)
      );
    });
  }, [mappingsData, locationToProject, branchSearch, onlyUnmappedBranches]);

  const mappedBranchCount = useMemo(() => {
    const locs = (mappingsData?.mytimeLocations ?? []).filter(
      (l) => l.nickname?.toLowerCase() !== 'template'
    );
    return locs.filter((l) => Boolean(locationToProject[String(l.mytime_id)])).length;
  }, [mappingsData, locationToProject]);

  const totalBranchCount = useMemo(
    () =>
      (mappingsData?.mytimeLocations ?? []).filter(
        (l) => l.nickname?.toLowerCase() !== 'template'
      ).length,
    [mappingsData]
  );

  return (
    <div className="space-y-4">
      {/* Safety Guarantee Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--ok)]/35 bg-[var(--ok-wash)] px-4 py-3 text-xs text-[var(--ok)]">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>
            <strong>DRY-RUN MODE ONLY:</strong> Generates &amp; validates{' '}
            <code className="font-mono">CashSaleDto</code> payloads using read-only{' '}
            <code className="font-mono">GET</code> lookups. <strong>Zero records are posted to QNE.</strong>
          </span>
        </div>

        <button
          type="button"
          onClick={() => setMappingsOpen((p) => !p)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] hover:border-[var(--brand)]"
        >
          <Settings2 className="h-3.5 w-3.5 text-[var(--brand)]" />
          Branch &amp; Payment Mappings ({mappedBranchCount}/{totalBranchCount})
        </button>
      </div>

      {/* Collapsible Branch & Payment Mapping Configuration */}
      {mappingsOpen && mappingsData && (
        <div
          className="space-y-4 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
            <div>
              <h3 className="text-sm font-semibold text-[var(--ink)]">
                QNE Branch &amp; Payment Account Mappings
              </h3>
              <p className="text-xs text-[var(--ink-3)]">
                Auto-matched {mappedBranchCount} of {totalBranchCount} MyTime locations to QNE Projects.
                Saved locally to <code className="font-mono">data/qne-mappings.json</code>.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSaveMappings}
              disabled={savingMappings}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-3.5 py-2 text-xs font-semibold text-[var(--on-brand)] hover:bg-[var(--brand-hover)] disabled:opacity-50"
            >
              {savingMappings ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : savedNotice ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              {savedNotice ? 'Saved' : 'Save Mappings'}
            </button>
          </div>

          {/* Payment Type Mappings */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-3)]">
              MyTime Payment Types → QNE Bank / Cash Accounts (BAC)
            </h4>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {KNOWN_PAYMENT_TYPES.map((pt) => (
                <div
                  key={pt.key}
                  className="rounded-lg border border-[var(--line)] bg-[var(--paper)] p-2.5"
                >
                  <label className="mb-1 block text-xs font-medium text-[var(--ink-2)]">
                    {pt.label} <span className="font-mono text-[10px] text-[var(--ink-3)]">({pt.key})</span>
                  </label>
                  <select
                    value={paymentTypeToAccount[pt.key] ?? ''}
                    onChange={(e) =>
                      setPaymentTypeToAccount((prev) => ({
                        ...prev,
                        [pt.key]: e.target.value,
                      }))
                    }
                    className="w-full rounded border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                  >
                    <option value="">-- Select QNE Account --</option>
                    {mappingsData.qneBankAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.code} — {acc.name}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          {/* Branch -> Project Mappings */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-3)]">
                MyTime Locations → QNE Projects
              </h4>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs text-[var(--ink-2)]">
                  <input
                    type="checkbox"
                    checked={onlyUnmappedBranches}
                    onChange={(e) => setOnlyUnmappedBranches(e.target.checked)}
                    className="accent-[var(--brand)]"
                  />
                  Unmapped only
                </label>
                <input
                  type="text"
                  value={branchSearch}
                  onChange={(e) => setBranchSearch(e.target.value)}
                  placeholder="Search branch..."
                  className="rounded border border-[var(--line-strong)] bg-[var(--paper)] px-2.5 py-1 text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                />
              </div>
            </div>

            <div className="max-h-64 overflow-y-auto rounded-lg border border-[var(--line)] bg-[var(--paper)] divide-y divide-[var(--line)]">
              {filteredLocations.map((loc) => {
                const selectedProjId = locationToProject[String(loc.mytime_id)] ?? '';
                return (
                  <div
                    key={loc.mytime_id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <div className="min-w-[220px]">
                      <span className="font-medium text-[var(--ink)]">{loc.nickname}</span>
                      <span className="ml-2 font-mono text-[11px] text-[var(--ink-3)]">
                        #{loc.mytime_id}
                      </span>
                    </div>
                    <select
                      value={selectedProjId}
                      onChange={(e) =>
                        setLocationToProject((prev) => ({
                          ...prev,
                          [String(loc.mytime_id)]: Number(e.target.value),
                        }))
                      }
                      className={`w-full max-w-sm rounded border px-2.5 py-1 text-xs focus:border-[var(--brand)] focus:outline-none ${
                        selectedProjId
                          ? 'border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)]'
                          : 'border-[var(--warn)]/50 bg-[var(--warn-wash)] text-[var(--warn)]'
                      }`}
                    >
                      <option value="">-- Unmapped --</option>
                      {mappingsData.qneProjects.map((proj) => (
                        <option key={proj.id} value={proj.id}>
                          {proj.code} — {proj.name}{proj.isActive ? '' : ' (Inactive)'}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Dry-Run Controls */}
      <div
        className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4"
        style={{ boxShadow: 'var(--shadow-card)' }}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--ink-3)]">Grouping</label>
            <select
              value={grouping}
              onChange={(e) => setGrouping(e.target.value as 'daily-branch' | 'per-ticket')}
              className="w-full rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-2.5 py-2 text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            >
              <option value="daily-branch">Consolidated (Branch / Day)</option>
              <option value="per-ticket">Per MyTime Ticket</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--ink-3)]">
              Services Format
            </label>
            <select
              value={serviceMode}
              onChange={(e) => setServiceMode(e.target.value as 'itemized' | 'consolidated')}
              className="w-full rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-2.5 py-2 text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            >
              <option value="itemized">Itemized Service IDs</option>
              <option value="consolidated">Combined SERVICE REVENUE</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--ink-3)]">Discounts</label>
            <select
              value={discountMode}
              onChange={(e) => setDiscountMode(e.target.value as 'separate-line' | 'item-discount')}
              className="w-full rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-2.5 py-2 text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            >
              <option value="separate-line">Separate SERVICE DISCOUNT line</option>
              <option value="item-discount">Line discountAmount</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--ink-3)]">
              Branch Filter
            </label>
            <select
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              className="w-full rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-2.5 py-2 text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            >
              <option value="">All Branches</option>
              {(mappingsData?.mytimeLocations ?? [])
                .filter((l) => l.nickname?.toLowerCase() !== 'template')
                .map((l) => (
                  <option key={l.mytime_id} value={l.mytime_id}>
                    {l.nickname}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--ink-3)]">
              Date (Manila, optional)
            </label>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="w-full rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-2.5 py-2 font-mono text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            />
          </div>

          <div className="flex items-end gap-2">
            <div className="w-24">
              <label className="mb-1 block text-xs font-medium text-[var(--ink-3)]">Scan</label>
              <select
                value={scanPages}
                onChange={(e) => setScanPages(Number(e.target.value))}
                className="w-full rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-2 py-2 text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
              >
                <option value={1}>20</option>
                <option value={2}>40</option>
                <option value={3}>60</option>
                <option value={5}>100</option>
              </select>
            </div>
            <button
              type="button"
              onClick={handleRunDryRun}
              disabled={loading}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--brand)] px-3.5 py-2 text-xs font-semibold text-[var(--on-brand)] transition hover:bg-[var(--brand-hover)] disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              Run Dry-Run
            </button>
          </div>
        </div>
      </div>

      {/* Preview Summary & Draft Cards */}
      {preview && !preview.ok && (
        <div className="rounded-xl border border-[var(--bad)]/35 bg-[var(--bad-wash)] p-4 text-xs text-[var(--bad)]">
          Dry-run preview error: {preview.error}
        </div>
      )}

      {preview?.ok && preview.summary && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5">
              <div className="text-[11px] text-[var(--ink-3)]">Tickets Matched</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-[var(--ink)]">
                {preview.ticketsMatched} / {preview.ticketsScanned}
              </div>
            </div>
            <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5">
              <div className="text-[11px] text-[var(--ink-3)]">Cash Sale Drafts</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-[var(--ink)]">
                {preview.summary.totalDrafts}
              </div>
            </div>
            <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5">
              <div className="text-[11px] text-[var(--ink-3)]">Ready to Post</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-[var(--ok)]">
                {preview.summary.readyCount}
              </div>
            </div>
            <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5">
              <div className="text-[11px] text-[var(--ink-3)]">Blocked</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-[var(--bad)]">
                {preview.summary.blockedCount}
              </div>
            </div>
            <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5">
              <div className="text-[11px] text-[var(--ink-3)]">Already in QNE</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-[var(--info)]">
                {preview.summary.duplicateCount}
              </div>
            </div>
            <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5">
              <div className="text-[11px] text-[var(--ink-3)]">Total Net Amount</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-[var(--ok)]">
                ₱{formatMoney(preview.summary.totalNetAmount)}
              </div>
            </div>
          </div>

          {(preview.drafts ?? []).length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--surface)] p-8 text-center text-xs text-[var(--ink-3)]">
              No closed MyTime tickets matched the selected branch/date filters in the latest{' '}
              {preview.ticketsScanned} tickets.
            </div>
          ) : (
            <div className="space-y-3">
              {(preview.drafts ?? []).map((draft) => (
                <DraftCard key={draft.draftKey} draft={draft} />
              ))}
            </div>
          )}
        </>
      )}

      {!preview && (
        <div className="rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--surface)]/50 p-10 text-center text-xs text-[var(--ink-3)]">
          Click <strong className="text-[var(--brand)]">Run Dry-Run</strong> to fetch the latest
          closed MyTime tickets, match them against live QNE Projects, Stocks, UOMs, and Tax Codes,
          and preview the exact <code className="font-mono">CashSaleDto</code> payloads without writing anything.
        </div>
      )}
    </div>
  );
}
