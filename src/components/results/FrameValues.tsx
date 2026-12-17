import type { ReactNode } from 'react';
import { useApp } from '../../store/AppContext';

export function FrameShinyBadge({ square = false }: { square?: boolean }) {
  const { i18n } = useApp();
  return <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-extrabold leading-none text-[#090b0e] ${square ? 'bg-cyan-400' : 'bg-amber-400'}`}>
    <span aria-hidden="true">{square ? '◇' : '★'}</span>
    <span className="sr-only">{i18n.t(square ? 'filters.shinySquare' : 'gen6.shiny')}</span>
  </span>;
}

export function FrameSyncBadge({ synced }: { synced: boolean }) {
  const { i18n } = useApp();
  return <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${synced
    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300' : 'border-[var(--border-control)] text-[var(--text-secondary)]'}`}>
    <span aria-hidden="true">Sync {synced ? '✓' : '×'}</span>
    <span className="sr-only">{i18n.t(synced ? 'gen6.syncYes' : 'gen6.syncNo')}</span>
  </span>;
}

export function FrameField({ label, className = '', children }: { label: string; className?: string; children: ReactNode }) {
  return <div className={`min-w-0 rounded-lg bg-[var(--bg-base)] border border-[var(--border-subtle)] px-2 py-1.5 ${className}`.trim()}>
    <dt className="text-xs text-[var(--text-secondary)]">{label}</dt>
    <dd className="break-words font-mono text-sm text-[var(--text-primary)]">{children}</dd>
  </div>;
}
