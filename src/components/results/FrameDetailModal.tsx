import { useDialogFocus } from '../common/useDialogFocus';
import { Check, Clock, Copy, Crosshair, Play, Target, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getFormeEntry } from '../../data/personalTable';
import { convertToTimeStr, getStats } from '../../engine/core/pokemonMath';
import type { FrameRow } from '../../engine/core/types';
import { formatEggSeedStr, toHex32, toHex64 } from '../../engine/math/uint';
import { useApp } from '../../store/AppContext';

const ABILITY_LABELS = ['-', '1', '2', 'H'] as const;
const GENDER_LABELS = ['-', '♂', '♀'] as const;

interface FrameDetailModalProps {
  row: FrameRow | null;
  onClose: () => void;
  fallbackSpecies?: number;
  fallbackForme?: number;
  aroundTab?: 'stationary' | 'wild' | 'event';
}

export function FrameDetailModal({
  row,
  onClose,
  fallbackSpecies = 0,
  fallbackForme = 0,
  aroundTab,
}: FrameDetailModalProps) {
  const { i18n, lang, setStartFrame, setTargetFrame, triggerAroundTarget, triggerTimelineFrom } = useApp();
  const statLabels = lang === 'it' ? ['PS', 'Atk', 'Def', 'SpA', 'SpD', 'Vel'] : ['HP', 'Atk', 'Def', 'SpA', 'SpD', 'Spe'];
  const [copied, setCopied] = useState(false);

  const dialogRef = useDialogFocus(Boolean(row));
  useEffect(() => {
    setCopied(false);
  }, [row]);

  useEffect(() => {
    if (!row) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [row, onClose]);

  if (!row) return null;

  const r = row.result;
  const sp = r.species > 0 ? r.species : fallbackSpecies;
  const fm = r.species > 0 ? r.forme : fallbackForme;
  const entry = sp > 0 ? getFormeEntry(sp, fm) : null;
  const computedStats =
    r.stats ?? (entry && r.level > 0 ? getStats(r.ivs, r.nature, r.level, entry.stats) : null);

  const isEggLike = r.kind === 'egg' || r.kind === 'mainEgg';
  const hideEggPid = r.kind === 'egg' && r.pid === 0;
  const eggBall = isEggLike && 'ball' in r ? (r.ball === 1 ? '♂' : '♀') : null;
  const wurmpleEvo =
    isEggLike && r.gender !== 0 ? (((r.ec >>> 16) % 10) < 5 ? 'Beautifly' : 'Dustox') : null;
  const pidHex = toHex32(r.pid);
  const ecHex = toHex32(r.ec);
  const randHex =
    r.kind === 'egg' ? toHex32(r.randNum) : toHex64(r.randLo, r.randHi);
  const tinyHex = r.kind === 'egg' ? formatEggSeedStr(r.status) : null;
  const abLabel = ABILITY_LABELS[r.ability] ?? '-';
  const genLabel = GENDER_LABELS[r.gender] ?? '-';
  const natureLabel =
    r.kind === 'egg' && r.beInheritParents !== null
      ? r.beInheritParents
        ? '♂ Ever'
        : '♀ Ever'
      : i18n.getNatureName(r.nature);
  const hpLabel = i18n.getHpTypeName(r.hiddenPower);

  const copySummary = async () => {
    const extraEgg = `${eggBall ? ` | Ball: ${eggBall}` : ''}${wurmpleEvo ? ` | Wurmple: ${wurmpleEvo}` : ''}`;
    const lines = [
      `Frame: ${row.frame}`,
      sp > 0 ? `Pokemon: ${i18n.getSpeciesName(sp)} (Lv.${r.level})` : `Lv.${r.level}`,
      `Nature: ${natureLabel} | Ability: ${abLabel} | Gender: ${r.gender === 1 ? 'M' : r.gender === 2 ? 'F' : '-'}`,
      `IVs: ${r.ivs.join('/')} | HP: ${hpLabel}`,
      hideEggPid
        ? `EC: ${ecHex}${extraEgg}`
        : `PID: ${pidHex} | EC: ${ecHex} | PSV: ${r.psv}${extraEgg}`,
      `Rand: ${randHex}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-end justify-center lg:items-center lg:p-6"
      onClick={onClose}
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`Frame #${row.frame}`}
    >
      <div
        className="w-full max-w-xl bg-[var(--bg-surface)] border-t-2 border-[var(--border-control)] rounded-t p-4 space-y-3 safe-pb max-h-[85dvh] overflow-y-auto overscroll-contain lg:max-h-full lg:max-w-2xl lg:rounded lg:border-2 lg:p-5 lg:shadow-[0_18px_40px_rgba(5,10,16,0.45)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-lg font-bold text-[var(--accent-text)] tabular-nums">
              #{row.frame.toLocaleString()}
            </span>
            {sp > 0 && (
              <span className="text-sm font-semibold text-[var(--text-primary)]">
                {i18n.getSpeciesName(sp)} · Lv.{r.level}
              </span>
            )}
            {r.shiny && (
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold ${
                  r.squareShiny
                    ? 'bg-cyan-400 text-[#090b0e]'
                    : 'bg-amber-400 text-[#090b0e]'
                }`}
              >
                {r.squareShiny ? '◇ Square' : '★ Shiny'}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={i18n.t('app.close')}
            className="ui-btn-secondary h-10 w-10 shrink-0 flex items-center justify-center rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="ui-surface rounded px-3 py-2.5 grid grid-cols-4 gap-2 text-center text-xs">
          <div>
            <span className="block text-[11px] text-[var(--text-secondary)]">{i18n.t('search.nature')}</span>
            <span className="font-semibold text-[var(--text-primary)] inline-flex items-center justify-center gap-1 flex-wrap">
              <span>{natureLabel}</span>
              {r.synchronize && (
                <span className="text-[11px] font-semibold text-emerald-400">· Sync ✓</span>
              )}
            </span>
          </div>
          <div>
            <span className="block text-[11px] text-[var(--text-secondary)]">{i18n.t('filters.ability')}</span>
            <span className="font-mono font-bold text-[var(--text-primary)]">{abLabel}</span>
          </div>
          <div>
            <span className="block text-[11px] text-[var(--text-secondary)]">{i18n.t('filters.gender')}</span>
            <span
              className={`font-bold ${
                r.gender === 1 ? 'text-sky-400' : r.gender === 2 ? 'text-pink-400' : 'text-[var(--text-secondary)]'
              }`}
            >
              {genLabel}
            </span>
          </div>
          <div>
            <span className="block text-[11px] text-[var(--text-secondary)]">{i18n.t('filters.hiddenPower')}</span>
            <span className="font-semibold text-[var(--text-primary)]">{hpLabel}</span>
          </div>
        </div>

        <div className="ui-surface rounded p-3 space-y-2">
          <div className="grid grid-cols-6 gap-1 text-center font-mono text-xs tabular-nums">
            {statLabels.map((s, idx) => (
              <div key={s} className="space-y-0.5">
                <div className="text-[11px] text-[var(--text-secondary)]">{s}</div>
                <div
                  className={`font-bold py-1 rounded border ${
                    r.ivs[idx] === 31
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                      : r.ivs[idx] === 0
                        ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                        : 'bg-[var(--bg-base)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                  }`}
                >
                  {r.ivs[idx]}
                </div>
                {computedStats && (
                  <div className="text-[11px] text-[var(--text-secondary)]">{computedStats[idx]}</div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="ui-surface rounded p-3 grid grid-cols-2 lg:grid-cols-4 gap-y-2 gap-x-3 font-mono text-xs tabular-nums">
          <div>
            <span className="text-[var(--text-secondary)] block text-[11px]">PID</span>
            <span className="text-[var(--text-primary)]">{hideEggPid ? '—' : pidHex}</span>
          </div>
          <div>
            <span className="text-[var(--text-secondary)] block text-[11px]">EC</span>
            <span className="text-[var(--text-primary)]">{ecHex}</span>
          </div>
          <div>
            <span className="text-[var(--text-secondary)] block text-[11px]">PSV / PRV</span>
            <span className="text-[var(--text-primary)]">
              {hideEggPid ? '—' : `${String(r.psv).padStart(4, '0')} / ${r.prv}`}
            </span>
          </div>
          <div>
            <span className="text-[var(--text-secondary)] block text-[11px]">
              {r.kind === 'egg' ? i18n.t('gen6.framesUsed') : i18n.t('search.delayUsed')}
            </span>
            <span className="text-[var(--text-primary)]">
              {r.kind === 'egg' ? `+${r.framesUsed}F` : `${r.frameDelayUsed}F`}
            </span>
          </div>
          {eggBall && (
            <div>
              <span className="text-[var(--text-secondary)] block text-[11px]">{i18n.t('filters.ball')}</span>
              <span className="text-[var(--text-primary)] font-sans font-semibold">{eggBall}</span>
            </div>
          )}
          {wurmpleEvo && (
            <div>
              <span className="text-[var(--text-secondary)] block text-[11px]">Wurmple</span>
              <span className="text-[var(--text-primary)] font-sans font-semibold">{wurmpleEvo}</span>
            </div>
          )}
          <div className="col-span-2">
            <span className="text-[var(--text-secondary)] block text-[11px]">Rand</span>
            <span className="text-amber-200 break-all">{randHex}</span>
          </div>
          {tinyHex && (
            <div className="col-span-2">
              <span className="text-[var(--text-secondary)] block text-[11px]">{i18n.t('gen6.tinyState')}</span>
              <span className="text-emerald-300 break-all">{tinyHex}</span>
            </div>
          )}
          {row.realtime >= 0 && (
            <div className="col-span-2">
              <span className="text-[var(--text-secondary)] block text-[11px]">
                {i18n.t('search.estimatedTime')}
              </span>
              <span className="text-[var(--text-primary)]">
                {convertToTimeStr(row.realtime / 60)} ({row.realtime}F / shift{' '}
                {row.shift >= 0 ? `+${row.shift}` : row.shift}F)
              </span>
            </div>
          )}
        </div>

        <div className="space-y-2 pt-1">
          {aroundTab && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setStartFrame(row.frame);
                    onClose();
                  }}
                  className="h-11 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{i18n.t('search.setAsStart')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTargetFrame(row.frame);
                    onClose();
                  }}
                  className="h-11 rounded-lg bg-sky-500/15 border border-sky-500/40 text-sky-200 text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition"
                >
                  <Target className="w-3.5 h-3.5" />
                  <span>{i18n.t('search.setAsTarget')}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    triggerTimelineFrom(aroundTab, row.frame);
                    onClose();
                  }}
                  className="min-h-11 py-1.5 px-2.5 rounded-lg bg-emerald-500/20 border border-emerald-500/50 text-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5 text-center active:scale-95 transition"
                >
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>{i18n.t('search.timelineFrom').replace('{f}', row.frame.toLocaleString())}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerAroundTarget(aroundTab, row.frame);
                    onClose();
                  }}
                  className="ui-btn-primary min-h-11 py-1.5 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 text-center active:scale-95 transition"
                >
                  <Crosshair className="w-3.5 h-3.5 shrink-0" />
                  <span>{i18n.t('search.aroundAction')}</span>
                </button>
              </div>
            </>
          )}

          <button
            type="button"
            onClick={copySummary}
            className="ui-btn-secondary w-full h-11 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? i18n.t('app.copied') : i18n.t('app.copy')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
