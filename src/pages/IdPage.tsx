import { SearchWorkspace } from '../components/layout/SearchWorkspace';
import { useResultLayout } from '../components/results/EncounterRow';
import { Settings2 } from 'lucide-react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useEffect, useRef, useState } from 'react';
import { ClockDialSvg } from '../components/clock/ClockDialSvg';
import { NumberStepper } from '../components/common/NumberStepper';
import { SearchActionBar } from '../components/results/SearchActionBar';
import { getStartingFrame } from '../engine/core/pokemonMath';
import type { IdFilterType, IdResult7 } from '../engine/core/types';
import { toHex64 } from '../engine/math/uint';
import { useApp } from '../store/AppContext';
import { useSearchWorker } from '../workers/useSearchWorker';

export function IdPage() {
  const {
    i18n,
    isUltra,
    initialSeedNum,
    idStartFrame: startFrame,
    setIdStartFrame: setStartFrame,
    idClockCorrection: clockCorrection,
    setIdClockCorrection: setClockCorrection,
  } = useApp();

  const [endFrame, setEndFrame] = useState(50000);

  const [skipFilter, setSkipFilter] = useState(true);
  const [idType, setIdType] = useState<IdFilterType>(3); // G7TID default
  const [regex, setRegex] = useState(false);
  const [idText, setIdText] = useState('');
  const [tsvText, setTsvText] = useState('');
  const [randText, setRandText] = useState('');

  const [rows, setRows] = useState<IdResult7[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [summary, setSummary] = useState('');
  const [searchNonce, setSearchNonce] = useState(0);

  const { isRunning, progress, error, abort, runIdSearch } = useSearchWorker();

  const resultsRef = useRef<HTMLDivElement | null>(null);
  const parentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (searchNonce <= 0) return;
    const raf = requestAnimationFrame(() => {
      if (window.matchMedia('(min-width: 64rem)').matches) {
        parentRef.current?.scrollTo({ top: 0 });
        return;
      }
      parentRef.current?.scrollTo({ top: 0 });
      resultsRef.current?.closest('.workspace-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => cancelAnimationFrame(raf);
  }, [searchNonce]);
  const { headerHeight, viewportClass } = useResultLayout(rows);
  const virtualizer = useVirtualizer({
    scrollMargin: headerHeight,
    scrollPaddingStart: headerHeight,
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => headerHeight ? 46 : 82,
    overscan: 8,
  });

  const executeSearch = async () => {
    try {
      const res = await runIdSearch({
        kind: 'id',
        seed: initialSeedNum,
        isUltra,
        startFrame,
        endFrame,
        clockCorrection,
        filter: {
          skip: skipFilter,
          idType,
          regex,
          idList: idText.split(/\r?\n/),
          tsvList: tsvText.split(/\r?\n/),
          randList: randText.split(/\r?\n/),
        },
      });
      setSummary(`ID RNG · #${startFrame} – #${endFrame} · ${initialSeedNum.toString(16).toUpperCase().padStart(8, '0')}`);
      setRows(res.rows);
      setTruncated(res.truncated);
      setSearchNonce((n) => n + 1);
    } catch {
      // aborted
    }
  };

  return (
    <>
      <SearchWorkspace title="ID RNG" collapsible={rows.length > 0}
        results={
          <>
            {error && (
              <div className="rounded-lg bg-rose-500/15 border border-rose-500/40 p-3 text-xs text-rose-200">
                {error}
              </div>
            )}

            <div ref={resultsRef} className="scroll-mt-16">
            {summary && <p className="result-summary text-xs text-zinc-300">{summary}</p>}
              {rows.length === 0 ? (
              <div className="ui-surface p-4 flex items-center text-xs text-[var(--text-secondary)]">
                <span className="lg:hidden">{i18n.t('app.noResults')}</span><span className="hidden lg:inline">{searchNonce ? `0 ${i18n.t('app.results')}` : i18n.t('app.startSearch')}</span>
              </div>
            ) : (
              <div className="id-results">
                <div className="flex items-center justify-between py-2 px-1 text-xs text-zinc-400 font-mono tabular-nums">
                  <span>
                    {rows.length.toLocaleString()} {i18n.t('app.results')}
                    {truncated ? ' (max)' : ''}
                  </span>
                </div>
                <div ref={parentRef} data-layout="id7" className={`${viewportClass} overflow-y-auto min-h-64`}>
                  <div className="encounter-heading id-grid" aria-hidden="true">
                    {['Frame', 'G7TID', 'TSV', 'TID', 'SID', 'TRV', 'RNG', 'Clock'].map(label => <span key={label}>{label}</span>)}
                  </div>
                  <div
                    style={{
                      height: `${virtualizer.getTotalSize()}px`,
                      width: '100%',
                      position: 'relative',
                    }}
                  >
                    {virtualizer.getVirtualItems().map((item) => {
                      const id = rows[item.index]!;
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
                          className="id-row id-grid"
                        >
                          <b>#{id.frame.toLocaleString()}</b>
                          <span className="text-[var(--accent)]"><span className="lg:sr-only">G7 </span>{String(id.g7tid).padStart(6, '0')}</span>
                          <span className="text-emerald-300"><span className="lg:sr-only">TSV </span>{String(id.tsv).padStart(4, '0')}</span>
                          <span><span className="lg:sr-only">TID </span>{String(id.tid).padStart(5, '0')}</span>
                          <span><span className="lg:sr-only">SID </span>{String(id.sid).padStart(5, '0')}</span>
                          <span><span className="lg:sr-only">TRV </span>{id.trv}</span>
                          <span className="id-rand">{toHex64(id.randLo, id.randHi)}</span>
                          <span className="id-dial"><ClockDialSvg index={id.clock} size={34} />{String(id.clock).padStart(2, '0')}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
            </div>
          </>
        }
        actions={
          <SearchActionBar
            activeFilters={0}
            isRunning={isRunning}
            progress={progress}
            onSearch={() => void executeSearch()}
            onAbort={abort}
          />
        }
      >
      <div className="tool-section space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-zinc-100">ID RNG</h2>
          <button
            type="button"
            onClick={() => {
              setStartFrame(getStartingFrame(isUltra, 4));
              setEndFrame(50000);
              setClockCorrection(0);
            }}
            className="h-8 whitespace-nowrap px-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] font-medium text-amber-300 flex items-center gap-1 active:scale-95 transition"
            title={i18n.t('search.resetRng')}
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>{i18n.t('search.resetRng')}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <NumberStepper controls={false}
            label={i18n.t('search.startFrame')}
            value={startFrame}
            min={0}
            onChange={setStartFrame}
          />
          <NumberStepper controls={false}
            label={i18n.t('search.endFrame')}
            value={endFrame}
            min={startFrame}
            onChange={setEndFrame}
          />
          <div className="col-span-2">
            <NumberStepper
              label={i18n.t('id.clkCorrection')}
              value={clockCorrection}
              min={0}
              max={16}
              onChange={setClockCorrection}
            />
          </div>
        </div>

        <label className="flex items-center justify-between px-3 h-10 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-200">
          <span>{i18n.t('filters.disable')}</span>
          <input
            type="checkbox"
            checked={skipFilter}
            onChange={(e) => setSkipFilter(e.target.checked)}
            className="w-4 h-4 accent-amber-500"
          />
        </label>

        {!skipFilter && (
          <div className="space-y-2 pt-1">
            <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-zinc-950 border border-zinc-800">
              {(
                [
                  { v: 0, l: 'TID' },
                  { v: 1, l: 'SID' },
                  { v: 2, l: 'Full' },
                  { v: 3, l: 'G7TID' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.v}
                  type="button"
                  onClick={() => setIdType(opt.v)}
                  aria-pressed={idType === opt.v}
                  className="choice-button h-8 rounded-lg text-xs font-semibold"
                >
                  {opt.l}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="block text-[11px] text-zinc-400">{i18n.t('id.idList')}</label>
                <textarea
                  rows={2}
                  value={idText}
                  onChange={(e) => setIdText(e.target.value)}
                  placeholder="777777"
                  className="w-full rounded-lg bg-zinc-950 border border-zinc-800 p-2 font-mono text-xs text-zinc-100"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] text-zinc-400">{i18n.t('id.tsvList')}</label>
                <textarea
                  rows={2}
                  value={tsvText}
                  onChange={(e) => setTsvText(e.target.value)}
                  placeholder="1234"
                  className="w-full rounded-lg bg-zinc-950 border border-zinc-800 p-2 font-mono text-xs text-zinc-100"
                />
              </div>
            </div>

            <div className="flex items-start gap-2">
              <textarea
                rows={2}
                value={randText}
                onChange={(e) => setRandText(e.target.value)}
                placeholder={i18n.t('id.randList')}
                aria-label={i18n.t('id.randList')}
                className="flex-1 rounded-lg bg-zinc-950 border border-zinc-800 p-2 font-mono text-xs text-zinc-100"
              />
              <label className="flex items-center gap-1.5 px-3 h-10 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-200 shrink-0">
                <input
                  type="checkbox"
                  checked={regex}
                  onChange={(e) => setRegex(e.target.checked)}
                  className="w-4 h-4 accent-amber-500"
                />
                <span>{i18n.t('id.regex')}</span>
              </label>
            </div>
          </div>
        )}
      </div>
      </SearchWorkspace>
    </>
  );
}
