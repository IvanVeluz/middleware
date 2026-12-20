import { useEffect, useState } from 'react';
import { Database, Loader2, Play, ShieldCheck } from 'lucide-react';
import type { ConnectionStatus, QneConfig, UpstreamResponse } from '../types';
import { ResponseViewer } from './ResponseViewer';

interface QnePanelProps {
  onStatusChange: (status: ConnectionStatus) => void;
}

const QNE_PRESETS = [
  { label: 'Company Profile', path: '/api/CompanyProfile' },
  { label: 'Cash Sales (top 5)', path: '/api/CashSales/List?$top=5' },
  { label: 'Stocks (top 5)', path: '/api/Stocks/List?$top=5' },
  { label: 'Projects', path: '/api/Projects/All' },
  { label: 'Tax Codes', path: '/api/TaxCodes/OutputTax/Query' },
];

export function QnePanel({ onStatusChange }: QnePanelProps) {
  const [session, setSession] = useState<QneConfig | null>(null);
  const [endpointPath, setEndpointPath] = useState('/api/CompanyProfile');
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<(UpstreamResponse & { session?: QneConfig }) | null>(null);
  const [responseTitle, setResponseTitle] = useState('QNE Response');

  useEffect(() => {
    fetch('/api/qne/config')
      .then((res) => res.json())
      .then((data: QneConfig) => {
        setSession(data);
        if (data.authenticated) {
          onStatusChange('ok');
        } else if (data.error) {
          onStatusChange('error');
        }
      })
      .catch(() => {
        // Server may still be starting
      });
  }, [onStatusChange]);

  const handleTestEndpoint = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const cleaned = endpointPath.trim() || '/api/CompanyProfile';
    setResponseTitle(`QNE GET ${cleaned}`);

    try {
      const [rawPath, rawQuery] = cleaned.split('?');
      const query: Record<string, string> = {};
      if (rawQuery) {
        for (const [k, v] of new URLSearchParams(rawQuery).entries()) {
          query[k] = v;
        }
      }

      const res = await fetch('/api/qne/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: rawPath.trim() || '/api/CompanyProfile',
          query,
        }),
      });
      const data: UpstreamResponse & { session?: QneConfig } = await res.json();
      setResponse(data);
      if (data.session) setSession(data.session);
      onStatusChange(data.ok ? 'ok' : 'error');
    } catch (error) {
      setResponse({
        ok: false,
        status: 0,
        statusText: 'Network Error',
        error: error instanceof Error ? error.message : 'Request failed',
      });
      onStatusChange('error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      className="flex flex-col gap-4 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5"
      style={{ boxShadow: 'var(--shadow-card)' }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--info-wash)] text-[var(--info)]">
              <Database className="h-4 w-4" />
            </span>
            <h2 className="text-base font-semibold text-[var(--ink)]">QNE Cloud OpenAPI</h2>
          </div>
          <p className="mt-1 text-xs text-[var(--ink-3)]">
            Backend automatically exchanges your API key for a Bearer JWT and executes read-only{' '}
            <code className="text-[var(--ink-2)]">GET</code> requests.
          </p>
        </div>

        {session?.authenticated ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ok)]/35 bg-[var(--ok-wash)] px-2.5 py-1 text-xs font-medium text-[var(--ok)]">
            <ShieldCheck className="h-3.5 w-3.5" />
            {session.company || 'Auto-authenticated'}
            {session.tenantCode ? ` (${session.tenantCode})` : ''}
          </span>
        ) : session?.error ? (
          <span className="rounded-full border border-[var(--bad)]/35 bg-[var(--bad-wash)] px-2.5 py-1 text-xs text-[var(--bad)]">
            {session.error}
          </span>
        ) : null}
      </div>

      <form onSubmit={handleTestEndpoint} className="space-y-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--ink-3)]">
            API Endpoint
          </label>
          <input
            type="text"
            value={endpointPath}
            onChange={(e) => setEndpointPath(e.target.value)}
            placeholder="/api/CompanyProfile"
            className="w-full rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-3 py-2 font-mono text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {QNE_PRESETS.map((preset) => (
              <button
                key={preset.path}
                type="button"
                onClick={() => setEndpointPath(preset.path)}
                className={`rounded-md border px-2 py-1 text-xs transition ${
                  endpointPath === preset.path
                    ? 'border-[var(--info)]/50 bg-[var(--info-wash)] text-[var(--info)]'
                    : 'border-[var(--line)] bg-[var(--paper)] text-[var(--ink-3)] hover:border-[var(--line-strong)] hover:text-[var(--ink)]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-[var(--on-brand)] transition hover:bg-[var(--brand-hover)] disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            Test QNE
          </button>
        </div>
      </form>

      <ResponseViewer response={response} title={responseTitle} />
    </section>
  );
}
