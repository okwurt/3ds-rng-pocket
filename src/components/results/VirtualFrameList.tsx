import { EncounterHeading, useResultLayout } from './EncounterRow';
import { useVirtualizer } from '@tanstack/react-virtual';
import { HelpCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FrameRow } from '../../engine/core/types';
import { useApp } from '../../store/AppContext';
import { FrameCard } from './FrameCard';
import { RngLegendModal } from './RngLegendModal';

interface VirtualFrameListProps {
  rows: FrameRow[];
  truncated?: boolean;
  showSpecies?: boolean;
  allowShowStats?: boolean;
  fallbackSpecies?: number;
  fallbackForme?: number;
  onSelectRow: (row: FrameRow) => void;
  checkedIndices?: Set<number>;
  onToggleCheck?: (idx: number) => void;
  activeFiltersCount?: number;
  filtersIgnored?: boolean;
  scrollNonce?: number;
  contextSummary?: string;
}

export function VirtualFrameList({
  rows,
  truncated = false,
  showSpecies = false,
  allowShowStats = false,
  fallbackSpecies = 0,
  fallbackForme = 0,
  onSelectRow,
  checkedIndices,
  onToggleCheck,
  activeFiltersCount = 0,
  filtersIgnored = false,
  scrollNonce = 0,
  contextSummary,
}: VirtualFrameListProps) {
  const { i18n } = useApp();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const parentRef = useRef<HTMLDivElement | null>(null);
  const [showStats, setShowStats] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);

  useEffect(() => {
    if (scrollNonce <= 0) return;
    const raf = requestAnimationFrame(() => {
      if (window.matchMedia('(min-width: 64rem)').matches) {
        parentRef.current?.scrollTo({ top: 0 });
        return;
      }
      const target = containerRef.current?.closest('.workspace-results');
      parentRef.current?.scrollTo({ top: 0 });
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => cancelAnimationFrame(raf);
  }, [scrollNonce]);

  const { headerHeight, viewportClass } = useResultLayout(rows);
  const virtualizer = useVirtualizer({
    scrollMargin: headerHeight,
    scrollPaddingStart: headerHeight,
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => headerHeight ? 44 : 96,
    overscan: 8,
  });

  const kind = rows[0]?.result.kind;
  const layout = kind === 'wild' || kind === 'egg' || kind === 'mainEgg' ? kind : 'timed';

  if (rows.length === 0) {
    return (
      <div ref={containerRef} className="scroll-mt-16">
        <div className="ui-surface rounded-xl p-4 flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
          <span className="lg:hidden">{i18n.t('app.noResults')}</span>
          <span className="hidden lg:block">
            {scrollNonce ? `${contextSummary} · 0 ${i18n.t('app.results')}` : i18n.t('app.startSearch')}
          </span>
          <button
            type="button"
            onClick={() => setLegendOpen(true)}
            aria-label={i18n.t('search.legendTitle')}
            className="ui-btn-secondary h-10 w-10 shrink-0 flex items-center justify-center rounded-lg active:scale-95 transition"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>
        <RngLegendModal open={legendOpen} onClose={() => setLegendOpen(false)} />
      </div>
    );
  }

  return (
    <div ref={containerRef} className="space-y-2 scroll-mt-16">
      <div className="result-toolbar ui-surface rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-1.5 flex-wrap text-xs text-[var(--text-primary)] font-mono font-semibold tabular-nums whitespace-nowrap">
            <span>
              {rows.length.toLocaleString()} {i18n.t('app.results')}
              {truncated ? ' (max)' : ''}
            </span>
            {filtersIgnored ? (
              <span className="px-2 py-0.5 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-control)] text-[var(--text-secondary)] font-sans text-[11px] font-medium">
                {i18n.t('search.ignoreFilters')}
              </span>
            ) : activeFiltersCount > 0 ? (
              <span className="px-2 py-0.5 rounded-md bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-text)] font-sans text-[11px] font-semibold">
                {activeFiltersCount === 1
                  ? i18n.t('search.activeFilterOne')
                  : i18n.t('search.activeFilters').replace('{n}', String(activeFiltersCount))}
              </span>
            ) : null}
          </div>
          {contextSummary && (
            <div className="result-summary text-xs text-[var(--text-secondary)] truncate">
              {contextSummary}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {allowShowStats && (
            <button
              type="button"
              aria-pressed={showStats}
              onClick={() => setShowStats((v) => !v)}
              className={`h-10 px-2.5 rounded-lg font-sans text-xs font-semibold border transition active:scale-95 ${
                showStats
                  ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                  : 'ui-btn-secondary'
              }`}
            >
              {i18n.t('search.showStats')}
            </button>
          )}

          <button
            type="button"
            onClick={() => setLegendOpen(true)}
            aria-label={i18n.t('search.legendTitle')}
            className="ui-btn-secondary h-10 w-10 flex items-center justify-center rounded-lg active:scale-95 transition"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        ref={parentRef}
        data-layout={layout}
        className={`${viewportClass} overflow-y-auto`}
      >
        <EncounterHeading layout={layout} />
        <div
          style={{
            height: `${virtualizer.getTotalSize()}px`,
            width: '100%',
            position: 'relative',
          }}
        >
          {virtualizer.getVirtualItems().map((item) => {
            const row = rows[item.index]!;
            return (
              <div
                key={item.key}
                data-index={item.index}
                ref={virtualizer.measureElement}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  transform: `translateY(${item.start - headerHeight}px)`,
                }}
                className="pb-2"
              >
                <FrameCard
                  row={row}
                  showSpecies={showSpecies}
                  showStats={allowShowStats && showStats}
                  fallbackSpecies={fallbackSpecies}
                  fallbackForme={fallbackForme}
                  checked={checkedIndices?.has(item.index) ?? false}
                  onToggleCheck={
                    onToggleCheck ? () => onToggleCheck(item.index) : undefined
                  }
                  onSelect={() => onSelectRow(row)}
                />
              </div>
            );
          })}
        </div>
      </div>

      <RngLegendModal open={legendOpen} onClose={() => setLegendOpen(false)} />
    </div>
  );
}
