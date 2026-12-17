import { useState } from 'react';
import { SearchWorkspace } from '../../components/layout/SearchWorkspace';
import { SearchActionBar } from '../../components/results/SearchActionBar';
import { NATURES } from '../../engine/gen5/bwrng';
import type { Gen3Method } from '../../engine/gen3/generate3';
import {
  HIDDEN_POWER_TYPES3,
  type SearchHit3,
  type SearchOutput3,
} from '../../engine/gen3/search3';
import type { SearcherSession3, Session3, TrainerProfile3 } from '../../services/gen3Storage';
import { useApp } from '../../store/AppContext';
import { useSearchWorker } from '../../workers/useSearchWorker';
import { buttonClass, cardClass, fieldClass, labelClass } from '../gen6/fields';
import { Check6 } from '../gen6/ToolFields6';
import { CopyResultValue, Details6 } from '../gen6/Results6';

const STAT_LABELS = ['HP', 'Atk', 'Def', 'SpA', 'SpD', 'Spe'] as const;
const METHODS: { id: Gen3Method; labelKey: string }[] = [
  { id: 'Method1', labelKey: 'gen3.method1' },
  { id: 'Method2', labelKey: 'gen3.method2' },
  { id: 'Method4', labelKey: 'gen3.method4' },
  { id: 'Method1Reverse', labelKey: 'gen3.method1Reverse' },
];

function parseSeedHex(text: string): number | null {
  const cleaned = text.trim();
  if (!/^[0-9a-fA-F]{1,8}$/.test(cleaned)) return null;
  return parseInt(cleaned, 16);
}

export function Searcher3Page({ profile, session, updateSession, onOpenProfiles }: {
  profile: TrainerProfile3;
  session: Session3;
  updateSession: (next: Partial<Session3>) => void;
  onOpenProfiles: () => void;
}) {
  const { i18n: { t } } = useApp();
  const form = session.searcher;
  const setForm = (next: Partial<SearcherSession3>) =>
    updateSession({ searcher: { ...form, ...next } });
  const [result, setResult] = useState<SearchOutput3 | null>(null);
  const [selected, setSelected] = useState<SearchHit3 | null>(null);
  const [validationError, setValidationError] = useState('');
  const worker = useSearchWorker(JSON.stringify([profile.tid, profile.sid]));

  const hasIds = profile.tid !== null && profile.sid !== null;
  const seedMin = parseSeedHex(form.seedMin);
  const seedMax = parseSeedHex(form.seedMax);

  async function search() {
    setValidationError('');
    if (!hasIds) {
      setValidationError(t('gen3.needIds'));
      return;
    }
    if (seedMin === null || seedMax === null || seedMin > seedMax) {
      setValidationError(t('gen3.invalidSeedRange'));
      return;
    }
    try {
      const output = await worker.runSearch3({
        method: form.method,
        tid: profile.tid!,
        sid: profile.sid!,
        seedMin,
        seedMax,
        ivMin: form.ivMin,
        ivMax: form.ivMax,
        natures: form.natureFilter >= 0 ? new Set([form.natureFilter]) : null,
        hiddenPowerType: form.hiddenPowerType >= 0 ? form.hiddenPowerType : null,
        shinyOnly: form.shinyOnly,
      });
      setResult(output);
    } catch {
      // The worker exposes non-cancellation errors.
    }
  }

  const resultsNode = validationError ? (
    <p role="alert" className="px-1 py-3 text-sm text-rose-300">{validationError}</p>
  ) : worker.error ? (
    <p role="alert" className="px-1 py-3 text-sm text-rose-300">{t('misc.searchError')}</p>
  ) : result === null ? (
    <p className="px-1 py-3 text-sm text-zinc-400">{t('app.startSearch')}</p>
  ) : result.rows.length === 0 ? (
    <p className="px-1 py-3 text-sm text-zinc-400">{t('app.noResults')}</p>
  ) : (
    <div className="py-2">
      <p className="id5-summary">
        <b>{result.rows.length}</b> {t('app.results')} · {t('gen3.seedsSearched', { count: result.seedsSearched.toLocaleString() })}
        {result.truncated && <> · {t('gen3.truncated')}</>}
      </p>
      <div className="stat3-table">
        <div className="stat3-head" aria-hidden="true">
          <span>{t('gen3.seed')}</span>
          <span>{t('gen3.pid')}</span>
          <span>{t('gen3.nature')}</span>
          <span>{t('gen3.ivs')}</span>
          <span>{t('gen3.hiddenPower')}</span>
          <span>{t('gen3.ability')}</span>
          <span>{t('gen3.shiny')}</span>
        </div>
        {result.rows.map((row, index) => (
          <button key={`${row.seedHex}-${index}`} type="button" className="stat3-row"
            onClick={() => setSelected(row)}>
            <span className="c-seed">{row.seedHex}</span>
            <span className="c-pid">{row.pid.toString(16).toUpperCase().padStart(8, '0')}</span>
            <span className="c-nature">{row.natureName}</span>
            <span className="c-ivs">{row.ivs.join('/')}</span>
            <span className="c-hp">
              {HIDDEN_POWER_TYPES3[row.hiddenPowerType]} {row.hiddenPowerPower}
            </span>
            <span className="c-ability">{row.abilityBit}</span>
            <span className="c-shiny">{row.shiny ? t('gen3.shiny') : ''}</span>
          </button>
        ))}
      </div>
    </div>
  );

  return <>
    <SearchWorkspace title={t('gen3.searcherTitle')} collapsible={!!result}
      actions={<SearchActionBar activeFilters={0} isRunning={worker.isRunning} progress={worker.progress}
        onSearch={() => void search()} onAbort={worker.abort} />}
      results={resultsNode}>
      <section className={cardClass}>
        <h1 className="text-base font-bold">{t('gen3.searcherTitle')}</h1>
        <p className="text-xs text-zinc-400">{t('gen3.searcherHelp')}</p>
        {!hasIds && (
          <div className="bench-warn">
            <p className="text-xs">{t('gen3.needIds')}</p>
            <button type="button" className={`${buttonClass} mt-2`} onClick={onOpenProfiles}>
              {t('gen3.editProfile')}
            </button>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          <label className={labelClass}><span>{t('gen3.method')}</span>
            <select className={fieldClass} value={form.method}
              onChange={event => setForm({ method: event.target.value as Gen3Method })}>
              {METHODS.map(m => (
                <option key={m.id} value={m.id}>{t(m.labelKey)}</option>
              ))}
            </select>
          </label>
          <label className={labelClass}><span>{t('gen3.nature')}</span>
            <select className={fieldClass} value={form.natureFilter}
              onChange={event => setForm({ natureFilter: Number(event.target.value) })}>
              <option value={-1}>{t('gen3.any')}</option>
              {NATURES.map((name, i) => (
                <option key={name} value={i}>{name}</option>
              ))}
            </select>
          </label>
          <label className={labelClass}><span>{t('gen3.hiddenPower')}</span>
            <select className={fieldClass} value={form.hiddenPowerType}
              onChange={event => setForm({ hiddenPowerType: Number(event.target.value) })}>
              <option value={-1}>{t('gen3.any')}</option>
              {HIDDEN_POWER_TYPES3.map((name, i) => (
                <option key={name} value={i}>{name}</option>
              ))}
            </select>
          </label>
          <label className={labelClass}><span>{t('gen3.seedFrom')}</span>
            <input className={`${fieldClass} font-mono`} maxLength={8} autoComplete="off" spellCheck={false}
              value={form.seedMin}
              onChange={event => setForm({ seedMin: event.target.value.replace(/[^0-9a-fA-F]/g, '') })} />
          </label>
          <label className={labelClass}><span>{t('gen3.seedTo')}</span>
            <input className={`${fieldClass} font-mono`} maxLength={8} autoComplete="off" spellCheck={false}
              value={form.seedMax}
              onChange={event => setForm({ seedMax: event.target.value.replace(/[^0-9a-fA-F]/g, '') })} />
          </label>
        </div>
        {(['ivMin', 'ivMax'] as const).map(rowKey => (
          <fieldset key={rowKey} className="space-y-1">
            <legend className="text-xs font-medium text-[var(--text-secondary)]">
              {t(rowKey === 'ivMin' ? 'gen3.ivMin' : 'gen3.ivMax')}
            </legend>
            <div className="grid grid-cols-6 gap-1.5">
              {STAT_LABELS.map((stat, i) => (
                <label key={stat} className={labelClass}><span>{stat}</span>
                  <input className={`${fieldClass} font-mono`} type="number" min={0} max={31}
                    value={form[rowKey][i]}
                    onChange={event => {
                      const next = [...form[rowKey]];
                      next[i] = Math.max(0, Math.min(31, Number(event.target.value) || 0));
                      setForm({ [rowKey]: next } as Partial<SearcherSession3>);
                    }} />
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <div className="flex flex-wrap gap-2">
          <Check6 label={t('gen3.shinyOnly')} value={form.shinyOnly}
            change={shinyOnly => setForm({ shinyOnly })} />
        </div>
      </section>
    </SearchWorkspace>
    <Details6 open={selected !== null}
      title={`${t('gen3.searcherTitle')} · ${selected?.seedHex ?? ''}`}
      onClose={() => setSelected(null)}>
      {selected && <>
        <dl className="grid grid-cols-2 gap-2 font-mono text-sm">
          <dt>{t('gen3.seed')}</dt><dd>{selected.seedHex}</dd>
          <dt>{t('gen3.pid')}</dt>
          <dd>{selected.pid.toString(16).toUpperCase().padStart(8, '0')}</dd>
          <dt>{t('gen3.nature')}</dt><dd>{selected.natureName}</dd>
          <dt>{t('gen3.ivs')}</dt><dd>{selected.ivs.join(' / ')}</dd>
          <dt>{t('gen3.hiddenPower')}</dt>
          <dd>{HIDDEN_POWER_TYPES3[selected.hiddenPowerType]} {selected.hiddenPowerPower}</dd>
          <dt>{t('gen3.ability')}</dt><dd>{selected.abilityBit}</dd>
        </dl>
        <CopyResultValue value={selected.seedHex} label={t('gen3.seed')} />
        <p className="text-xs text-zinc-400">{t('gen3.hitNote')}</p>
      </>}
    </Details6>
  </>;
}
