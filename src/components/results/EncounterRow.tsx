import { type ReactNode, useMemo, useSyncExternalStore } from 'react';
import { convertToTimeStr } from '../../engine/core/pokemonMath';
import type { RngResultBase } from '../../engine/core/types';
import { useApp } from '../../store/AppContext';
import './encounters.css';

function subscribeDesktop(listener: () => void) {
  const query = window.matchMedia('(min-width: 64rem)');
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

function skipSubscription() {
  return () => {};
}

export function useResultLayout(rows?: readonly { frame: number; frame0?: number; shift?: number }[]) {
  const headerHeight = useSyncExternalStore(rows ? subscribeDesktop : skipSubscription,
    () => rows && window.matchMedia('(min-width: 64rem)').matches ? 34 : 0);
  // Size the entire list once so columns stay aligned as virtual rows enter and leave.
  const wide = useMemo(() => rows?.some(row =>
    row.frame >= 100000 || (row.frame0 ?? 0) >= 100000 || Math.abs(row.shift ?? 0) >= 1000000
  ), [rows]);
  return { headerHeight, viewportClass: wide ? 'result-viewport wide-frame' : 'result-viewport' };
}

const labels = {
  it: ['PS', 'Atk', 'Def', 'SpA', 'SpD', 'Vel'],
  en: ['HP', 'Atk', 'Def', 'SpA', 'SpD', 'Spe'],
};

export type EncounterLayout = 'stationary6' | 'wild6' | 'egg6' | 'event6' | 'timed' | 'wild' | 'egg' | 'mainEgg';

export function EncounterHeading({ layout }: { layout: EncounterLayout }) {
  const { i18n, lang } = useApp();
  const it = lang === 'it';
  const egg = layout === 'egg' || layout === 'mainEgg';
  const timed = ['timed', 'stationary6', 'wild', 'mainEgg'].includes(layout);
  const gen6 = layout.endsWith('6');
  return (
    <div className="encounter-heading" aria-hidden="true">
      <span>Frame</span>
      <span>{layout === 'egg' ? 'Egg' : layout === 'egg6' ? 'PSV' : gen6 ? 'Pokémon' : it ? 'Stato' : 'Status'}</span>
      {layout === 'wild' && <span>Pokémon</span>}
      <span>{i18n.t('search.nature')}</span>
      <span>{egg ? 'Ball' : layout === 'egg6' || layout === 'event6' ? '' : 'Sync'}</span><span>Ab.</span><span>Gen.</span>
      <span className="encounter-values">{labels[lang].map(label => <span key={label}>{label}</span>)}</span>
      <span>{i18n.t('filters.hiddenPower')}</span>
      {timed && <><span>{it ? 'Tempo' : 'Time'}</span><span>{it ? 'Scarto' : 'Shift'}</span><span>Delay</span></>}
    </div>
  );
}

interface EncounterRowProps {
  gen6?: boolean;
  result: Pick<RngResultBase, 'ability' | 'nature' | 'gender' | 'shiny' | 'squareShiny' | 'hiddenPower'> & {
    species?: number;
    synchronize?: boolean;
    ivs: readonly number[];
  };
  natureText?: string;
  inherited?: readonly (boolean | null)[];
  encounter?: ReactNode;
  ball?: number;
  statusDetail?: ReactNode;
  frame: number;
  firstFrame?: number;
  status?: ReactNode;
  stats?: readonly number[] | null;
  elapsed?: number;
  shift?: number;
  delay?: number;
  onSelect: () => void;
}

export function EncounterRow({ gen6, result: r, frame, firstFrame, status, stats, elapsed, shift = 0, delay = 0, onSelect,
  natureText, inherited, encounter, ball, statusDetail }: EncounterRowProps) {
  const { i18n, lang } = useApp();
  const shiny = r.squareShiny ? 'square' : r.shiny ? 'star' : undefined;
  const ability = r.ability === 3 ? (gen6 ? 'HA' : 'H') : r.ability || '-';
  return (
    <button className="encounter-row" type="button" onClick={onSelect} data-shiny={shiny}>
      <span className="encounter-identity">
        <strong className="font-mono">#{frame}{shiny && <span className="shiny-mark" role="img" aria-label={r.squareShiny ? 'Square Shiny' : 'Shiny'}> {r.squareShiny ? '◇' : '★'}</span>}
          {firstFrame !== undefined && <small className="block">{encounter ? 'Cast' : 'F1'} #{firstFrame}</small>}
        </strong>
        <span className="encounter-status">{status ?? (r.species ? i18n.getSpeciesName(r.species) : '')}{statusDetail}</span>
        {encounter && <span className="wild-info">{encounter}</span>}
        <b>{natureText ?? i18n.getNatureName(r.nature)}</b>
        <span className="text-emerald-300">{ball !== undefined ? <><span className="lg:sr-only">Ball </span>{ball === 1 ? '♂' : '♀'}</> : r.synchronize && <><span className="lg:sr-only">Sync </span>✓</>}</span>
        <span><span className="lg:sr-only">Ab </span>{ability}</span>
        <span className={r.gender === 1 ? 'text-sky-400' : r.gender === 2 ? 'text-pink-400' : ''}>
          {['-', '♂', '♀'][r.gender] ?? '-'}
        </span>
      </span>
      <span className="encounter-traits">
        <span className="encounter-values font-mono font-semibold" data-stats={stats ? '' : undefined}>
          {(stats ?? r.ivs).map((value, i) => (
            <span key={i} className={stats ? 'text-sky-200' : value === 31 ? 'text-emerald-300' : value === 0 ? 'text-amber-300' : ''}>
              <span className="sr-only">{labels[lang][i]} </span>{String(value).padStart(2, '0')}
              {inherited?.[i] != null && <small className="parent-mark" title={i18n.t(inherited[i] ? 'gen6.maleParent' : 'gen6.femaleParent')}>{inherited[i] ? '♂' : '♀'}</small>}
            </span>
          ))}
        </span>
        <span><span className="lg:sr-only">{i18n.t('search.hpShort')} </span>{i18n.getHpTypeName(r.hiddenPower)}</span>
      </span>
      {elapsed !== undefined && <span className="encounter-timing font-mono">
        <span>{elapsed >= 0 && convertToTimeStr(elapsed / 60)}</span>
        <span className={shift === 0 ? 'text-[var(--accent-text)]' : ''}>
          {elapsed >= 0 && <><span className="lg:hidden">(</span>{shift >= 0 ? '+' : ''}{shift}F<span className="lg:hidden">)</span></>}
        </span>
        <span><span className="lg:sr-only">Delay </span>{delay >= 0 ? '+' : ''}{delay}F</span>
      </span>}
    </button>
  );
}
