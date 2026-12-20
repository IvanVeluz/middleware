import { useState } from 'react';
import { Check, Copy, Clock, Globe, LayoutGrid } from 'lucide-react';
import type { UpstreamResponse } from '../types';
import { ResponseVisualizer } from './ResponseVisualizer';

interface ResponseViewerProps {
  response: UpstreamResponse | null;
  title?: string;
}

export function ResponseViewer({ response, title = 'Response' }: ResponseViewerProps) {
  const [tab, setTab] = useState<'visual' | 'body' | 'headers'>('visual');
  const [copied, setCopied] = useState(false);

  if (!response) {
    return (
      <div className="rounded-lg border border-dashed border-[var(--line-strong)] bg-[var(--paper)]/60 p-6 text-center text-sm text-[var(--ink-3)]">
        Run a test request to inspect the live response here.
      </div>
    );
  }

  const statusColor = response.ok
    ? 'bg-[var(--ok-wash)] text-[var(--ok)] border-[var(--ok)]/35'
    : response.status >= 400 && response.status < 500
      ? 'bg-[var(--warn-wash)] text-[var(--warn)] border-[var(--warn)]/35'
      : 'bg-[var(--bad-wash)] text-[var(--bad)] border-[var(--bad)]/35';

  const bodyText =
    response.error && response.data === undefined
      ? JSON.stringify({ error: response.error }, null, 2)
      : typeof response.data === 'string'
        ? response.data
        : JSON.stringify(response.data ?? null, null, 2);

  const headersText = JSON.stringify(response.headers ?? {}, null, 2);
  const activeText = tab === 'headers' ? headersText : bodyText;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard may be unavailable in insecure contexts
    }
  };

  return (
    <div className="overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--paper)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--sunken)] px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium uppercase tracking-wider text-[var(--ink-3)]">
            {title}
          </span>
          <span className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-semibold ${statusColor}`}>
            {response.status} {response.statusText}
          </span>
          {response.latencyMs !== undefined && (
            <span className="inline-flex items-center gap-1 text-xs text-[var(--ink-3)]">
              <Clock className="h-3.5 w-3.5" />
              {response.latencyMs} ms
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab('visual')}
            className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium transition ${
              tab === 'visual'
                ? 'bg-[var(--brand)] text-[var(--on-brand)] font-semibold'
                : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
            }`}
          >
            <LayoutGrid className="h-3 w-3" />
            Visual
          </button>
          <button
            type="button"
            onClick={() => setTab('body')}
            className={`rounded px-2 py-1 text-xs font-medium transition ${
              tab === 'body'
                ? 'bg-[var(--surface)] text-[var(--ink)]'
                : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
            }`}
          >
            Body
          </button>
          <button
            type="button"
            onClick={() => setTab('headers')}
            className={`rounded px-2 py-1 text-xs font-medium transition ${
              tab === 'headers'
                ? 'bg-[var(--surface)] text-[var(--ink)]'
                : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
            }`}
          >
            Headers
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded border border-[var(--line-strong)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--ink-2)] hover:text-[var(--ink)]"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[var(--ok)]" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>

      {response.url && (
        <div className="flex items-center gap-1.5 border-b border-[var(--line)] bg-[var(--surface)]/60 px-3 py-1.5 text-xs text-[var(--ink-3)]">
          <Globe className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate font-mono">{response.url}</span>
        </div>
      )}

      {tab === 'visual' ? (
        <ResponseVisualizer
          data={
            response.error && response.data === undefined
              ? { error: response.error }
              : response.data
          }
        />
      ) : (
        <pre className="max-h-80 overflow-auto p-3 font-mono text-xs leading-relaxed text-[var(--ink-2)]">
          {activeText}
        </pre>
      )}
    </div>
  );
}
