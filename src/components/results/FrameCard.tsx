import { EncounterRow } from './EncounterRow';
import { getFormeEntry } from '../../data/personalTable';
import { getStats } from '../../engine/core/pokemonMath';
import type { FrameRow } from '../../engine/core/types';
import { useApp } from '../../store/AppContext';

const ITEM_LABELS = ['50%', '5%', '1%', '—'] as const;

interface FrameCardProps {
  row: FrameRow;
  showSpecies?: boolean;
  showStats?: boolean;
  fallbackSpecies?: number;
  fallbackForme?: number;
  checked?: boolean;
  onToggleCheck?: () => void;
  onSelect: () => void;
}

function blinkLabel(blink: number) {
  return ['Safe', '★ Blink', '? Unsafe', '? ★', '<?>'][blink] ?? String(blink);
}

export function FrameCard({
  row,
  showSpecies = false,
  showStats = false,
  fallbackSpecies = 0,
  fallbackForme = 0,
  checked = false,
  onToggleCheck,
  onSelect,
}: FrameCardProps) {
  const { i18n } = useApp();
  const r = row.result;

  const displayStats = (() => {
    if (!showStats) return null;
    if (r.stats) return r.stats;
    const sp = r.species > 0 ? r.species : fallbackSpecies;
    const fm = r.species > 0 ? r.forme : fallbackForme;
    if (sp <= 0 || r.level <= 0) return null;
    const entry = getFormeEntry(sp, fm);
    return getStats(r.ivs, r.nature, r.level, entry.stats);
  })();

  const natureText =
    r.kind === 'egg' && r.beInheritParents !== null
      ? r.beInheritParents
        ? '♂ Ever'
        : '♀ Ever'
      : i18n.getNatureName(r.nature);

  let encounter;
  if (r.kind === 'wild') {
    const slot = !r.isSpecial ? 'S' + r.slot
      : r.specialVal !== null ? '<' + String(r.specialVal).padStart(2, '0') + '>'
      : r.slot > 7 ? 'W' + (r.slot - 7) : row.specialSlotStr || 'SP';
    encounter = <>
      {showSpecies && i18n.getSpeciesName(r.species)}
      <small>Lv.{r.level} · {slot}{r.item < 3 && ' · ' + ITEM_LABELS[r.item]}</small>
    </>;
  }
  const action = row.acceptReject && i18n.t(row.acceptReject === 'accept' ? 'egg.accept' : 'egg.reject');
  const status = r.kind === 'egg'
    ? <>{row.eggNum !== undefined && 'E' + row.eggNum} {action}<small>+{r.framesUsed}F</small></>
    : blinkLabel(row.blink);
  const entry = (
    <EncounterRow result={r} frame={row.frame} firstFrame={row.frame0} status={status}
      natureText={natureText} stats={displayStats} encounter={encounter}
      ball={'ball' in r ? r.ball : undefined}
      inherited={'inheritMaleIv' in r ? r.inheritMaleIv : undefined}
      elapsed={r.kind === 'egg' ? undefined : row.realtime}
      shift={row.shift} delay={r.kind === 'egg' ? undefined : r.frameDelayUsed} onSelect={onSelect} />
  );

  if (!onToggleCheck) return entry;
  return (
    <div className="egg-step">
      <input type="checkbox" checked={checked} onChange={onToggleCheck}
        aria-label={i18n.lang === 'it' ? 'Segna passaggio completato' : 'Mark step completed'} />
      {entry}
    </div>
  );
}
