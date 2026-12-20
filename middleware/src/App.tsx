import { useEffect, useState } from 'react';
import { ArrowLeftRight, FileCheck2, Package, Scissors, Server, Terminal } from 'lucide-react';
import { MyTimePanel } from './components/MyTimePanel';
import { MyTimeSalesTable } from './components/MyTimeSalesTable';
import { QneDryRunPanel } from './components/QneDryRunPanel';
import { QnePanel } from './components/QnePanel';
import type { ConnectionStatus } from './types';

function StatusBadge({ label, status }: { label: string; status: ConnectionStatus }) {
  const styles: Record<ConnectionStatus, string> = {
    idle: 'border-[var(--line)] bg-[var(--sunken)] text-[var(--ink-3)]',
    ok: 'border-[var(--ok)]/40 bg-[var(--ok-wash)] text-[var(--ok)]',
    error: 'border-[var(--bad)]/40 bg-[var(--bad-wash)] text-[var(--bad)]',
  };
  const dot: Record<ConnectionStatus, string> = {
    idle: 'bg-[var(--ink-3)]',
    ok: 'bg-[var(--ok)]',
    error: 'bg-[var(--bad)]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${styles[status]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot[status]}`} />
      {label}
    </span>
  );
}

type ActivePage = 'services' | 'products' | 'dry-run' | 'tester';

export function App() {
  const [activePage, setActivePage] = useState<ActivePage>('services');
  const [serverStatus, setServerStatus] = useState<ConnectionStatus>('idle');
  const [mytimeStatus, setMytimeStatus] = useState<ConnectionStatus>('idle');
  const [qneStatus, setQneStatus] = useState<ConnectionStatus>('idle');

  useEffect(() => {
    fetch('/api/health')
      .then((res) => (res.ok ? setServerStatus('ok') : setServerStatus('error')))
      .catch(() => setServerStatus('error'));
  }, []);

  return (
    <div className="min-h-screen text-[var(--ink)]">
      <header className="border-b border-[var(--line)] bg-[var(--surface)]/85 backdrop-blur">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--brand)] text-[var(--on-brand)] shadow-sm">
              <ArrowLeftRight className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-[var(--ink)]">
                MyTime ↔ QNE Middleware
              </h1>
              <p className="text-xs text-[var(--ink-3)]">
                MyTime services &amp; product sales extraction workbench
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <nav className="flex rounded-lg border border-[var(--line)] bg-[var(--paper)] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setActivePage('services')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition ${
                  activePage === 'services'
                    ? 'bg-[var(--brand)] text-[var(--on-brand)] font-semibold'
                    : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
                }`}
              >
                <Scissors className="h-3.5 w-3.5" />
                Services
              </button>
              <button
                type="button"
                onClick={() => setActivePage('products')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition ${
                  activePage === 'products'
                    ? 'bg-[var(--brand)] text-[var(--on-brand)] font-semibold'
                    : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
                }`}
              >
                <Package className="h-3.5 w-3.5" />
                Product
              </button>
              <button
                type="button"
                onClick={() => setActivePage('dry-run')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition ${
                  activePage === 'dry-run'
                    ? 'bg-[var(--brand)] text-[var(--on-brand)] font-semibold'
                    : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
                }`}
              >
                <FileCheck2 className="h-3.5 w-3.5" />
                Dry-Run QNE
              </button>
              <button
                type="button"
                onClick={() => setActivePage('tester')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition ${
                  activePage === 'tester'
                    ? 'bg-[var(--sunken)] text-[var(--ink)] border border-[var(--line-strong)]'
                    : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
                }`}
              >
                <Terminal className="h-3.5 w-3.5" />
                API Tester
              </button>
            </nav>

            <div className="flex items-center gap-1.5">
              <StatusBadge label="Middleware" status={serverStatus} />
              <StatusBadge label="MyTime" status={mytimeStatus} />
              <StatusBadge label="QNE" status={qneStatus} />
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] px-4 py-5 sm:px-6">
        {serverStatus === 'error' && (
          <div className="mb-4 flex items-center gap-2.5 rounded-lg border border-[var(--bad)]/35 bg-[var(--bad-wash)] px-4 py-3 text-xs text-[var(--bad)]">
            <Server className="h-4 w-4 shrink-0" />
            <span>
              Middleware backend is not reachable at <code className="font-mono">/api/health</code>.
              Start both servers with <code className="font-mono">npm run dev</code>.
            </span>
          </div>
        )}

        {activePage === 'services' && (
          <MyTimeSalesTable kind="services" onStatusChange={setMytimeStatus} />
        )}

        {activePage === 'products' && (
          <MyTimeSalesTable kind="products" onStatusChange={setMytimeStatus} />
        )}

        {activePage === 'dry-run' && (
          <QneDryRunPanel onStatusChange={setQneStatus} />
        )}

        {activePage === 'tester' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <MyTimePanel onStatusChange={setMytimeStatus} />
            <QnePanel onStatusChange={setQneStatus} />
          </div>
        )}
      </main>
    </div>
  );
}
