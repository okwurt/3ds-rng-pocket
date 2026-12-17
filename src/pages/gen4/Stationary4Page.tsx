import { useApp } from '../../store/AppContext';
import { cardClass } from '../gen6/fields';

/** Honest placeholder for the Gen 4 Stationary phase (Methods 1 / J / K). */
export function Stationary4Page() {
  const { i18n } = useApp();
  const { t } = i18n;
  return <div className={cardClass}>
    <div className="flex flex-wrap items-center gap-2">
      <h1 className="text-base font-bold">{t('gen4.stationaryTitle')}</h1>
      <span className="rounded border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wide text-[var(--accent)] uppercase">
        {t('gen4.stationaryPhase')}
      </span>
    </div>
    <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{t('gen4.stationaryBody')}</p>
  </div>;
}
