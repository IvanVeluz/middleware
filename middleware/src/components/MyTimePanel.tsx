import { useEffect, useState } from 'react';
import { Eye, EyeOff, Loader2, Play, Sparkles } from 'lucide-react';
import type { ConnectionStatus, MyTimeConfig, UpstreamResponse } from '../types';
import { ResponseViewer } from './ResponseViewer';

interface MyTimePanelProps {
  onStatusChange: (status: ConnectionStatus) => void;
}

const PRESET_PATHS = ['/tickets', '/appointments', '/clients', '/locations'];

export function MyTimePanel({ onStatusChange }: MyTimePanelProps) {
  const [config, setConfig] = useState<MyTimeConfig | null>(null);
  const [baseUrl, setBaseUrl] = useState('https://partners-api.mytime.com/api');
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [subdomain, setSubdomain] = useState('laybare');
  const [path, setPath] = useState('/tickets');
  const [queryText, setQueryText] = useState('');
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<UpstreamResponse | null>(null);

  useEffect(() => {
    fetch('/api/mytime/config')
      .then((res) => res.json())
      .then((data: MyTimeConfig) => {
        setConfig(data);
        if (data.baseUrl) setBaseUrl(data.baseUrl);
        if (data.subdomain) setSubdomain(data.subdomain);
      })
      .catch(() => {
        // Server may still be starting
      });
  }, []);

  const parseQueryString = (raw: string): Record<string, string> => {
    const params: Record<string, string> = {};
    const trimmed = raw.trim().replace(/^\?/, '');
    if (!trimmed) return params;
    for (const [k, v] of new URLSearchParams(trimmed).entries()) {
      params[k] = v;
    }
    return params;
  };

  const handleTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/mytime/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          baseUrl,
          apiKey: apiKey.trim() || undefined,
          subdomain: subdomain.trim(),
          method: 'GET',
          path: path.trim() || '/tickets',
          query: parseQueryString(queryText),
        }),
      });
      const data: UpstreamResponse = await res.json();
      setResponse(data);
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
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--brand-wash)] text-[var(--brand)]">
              <Sparkles className="h-4 w-4" />
            </span>
            <h2 className="text-base font-semibold text-[var(--ink)]">MyTime Partners API</h2>
          </div>
          <p className="mt-1 text-xs text-[var(--ink-3)]">
            Authenticates via <code className="text-[var(--ink-2)]">x-api-key</code> and{' '}
            <code className="text-[var(--ink-2)]">X-Subdomain</code> headers.
          </p>
        </div>
        {config?.hasApiKey && (
          <span className="rounded-full border border-[var(--brand)]/35 bg-[var(--brand-wash)] px-2.5 py-0.5 text-xs text-[var(--brand)]">
            .env key loaded ({config.maskedApiKey})
          </span>
        )}
      </div>

      <form onSubmit={handleTest} className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--ink-3)]">Base URL</label>
            <input
              type="url"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              className="w-full rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-3 py-2 font-mono text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--ink-3)]">X-Subdomain</label>
            <input
              type="text"
              value={subdomain}
              onChange={(e) => setSubdomain(e.target.value)}
              placeholder="laybare"
              className="w-full rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-3 py-2 font-mono text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--ink-3)]">
            x-api-key{' '}
            <span className="font-normal opacity-75">
              (leave blank to use .env value)
            </span>
          </label>
          <div className="relative">
            <input
              type={showKey ? 'text' : 'password'}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={config?.hasApiKey ? `Using .env (${config.maskedApiKey})` : 'Enter MyTime API key'}
              className="w-full rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] py-2 pl-3 pr-10 font-mono text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-3)] hover:text-[var(--ink)]"
              aria-label={showKey ? 'Hide API key' : 'Show API key'}
            >
              {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--ink-3)]">Endpoint Path</label>
            <input
              type="text"
              value={path}
              onChange={(e) => setPath(e.target.value)}
              placeholder="/tickets"
              className="w-full rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-3 py-2 font-mono text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--ink-3)]">
              Query Params <span className="font-normal opacity-75">(optional)</span>
            </label>
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="page=1&limit=10"
              className="w-full rounded-lg border border-[var(--line-strong)] bg-[var(--paper)] px-3 py-2 font-mono text-xs text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESET_PATHS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setPath(preset)}
                className={`rounded-md border px-2 py-1 font-mono text-xs transition ${
                  path === preset
                    ? 'border-[var(--brand)]/50 bg-[var(--brand-wash)] text-[var(--brand)]'
                    : 'border-[var(--line)] bg-[var(--paper)] text-[var(--ink-3)] hover:border-[var(--line-strong)] hover:text-[var(--ink)]'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-[var(--on-brand)] transition hover:bg-[var(--brand-hover)] disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            Test MyTime
          </button>
        </div>
      </form>

      <ResponseViewer response={response} title="MyTime Response" />
    </section>
  );
}
