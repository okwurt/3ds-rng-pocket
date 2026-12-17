import { SlidersHorizontal, Search, Square } from 'lucide-react';
import { useApp } from '../../store/AppContext';

interface SearchActionBarProps {
  activeFilters: number;
  onOpenFilters?: () => void;
  isRunning: boolean;
  progress: number;
  onSearch: () => void;
  onAbort: () => void;
  searchLabel?: string;
}

export function SearchActionBar({
  activeFilters,
  onOpenFilters,
  isRunning,
  progress,
  onSearch,
  onAbort,
  searchLabel,
}: SearchActionBarProps) {
  const { i18n } = useApp();

  return (
    <div className="search-action-bar fixed inset-x-0 z-20 max-w-xl mx-auto px-3 py-2 bg-[var(--bg-base)] border-t border-[var(--border-subtle)] lg:border-t-0">
      <div className="flex items-center gap-2">
        {onOpenFilters && (
          <button
            type="button"
            onClick={onOpenFilters}
            className="ui-btn-secondary h-12 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-2 active:scale-95 transition shrink-0"
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" />
            <span>{i18n.t('search.filters')}</span>
            {activeFilters > 0 && (
              <span className="px-1.5 py-0.5 rounded-md bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-text)] font-mono text-[11px] font-bold">
                {activeFilters}
              </span>
            )}
          </button>
        )}

        {isRunning ? (
          <button
            type="button"
            onClick={onAbort}
            className="flex-1 h-12 rounded-xl bg-rose-500 text-white text-sm font-bold flex items-center justify-center gap-2 active:scale-95 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400"
          >
            <Square className="w-4 h-4 fill-current" aria-hidden="true" />
            <span>
              {i18n.t('app.stop')} ({progress}%)
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onSearch}
            className="ui-btn-primary flex-1 h-12 rounded-xl text-sm font-bold flex items-center justify-center gap-2 active:scale-[0.99] transition"
          >
            <Search className="size-4" aria-hidden="true" />
            <span>{searchLabel ?? i18n.t('app.search')}</span>
          </button>
        )}
      </div>
    </div>
  );
}
