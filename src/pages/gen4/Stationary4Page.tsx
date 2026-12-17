import { useState } from 'react';
import { SearchWorkspace } from '../../components/layout/SearchWorkspace';
import { SearchActionBar } from '../../components/results/SearchActionBar';
import { NATURES } from '../../engine/gen5/bwrng';
import {
  appointmentsForSeed4,
  STATIONARY_TEMPLATES4,
  type Gen4Lead,
  type StationaryHit4,
  type StationarySearchOutput4,
} from '../../engine/gen4/stationary4';
import type { Session4, StationarySession4, TrainerProfile4 } from '../../services/gen4Storage';
import { useApp } from '../../store/AppContext';
import { useSearchWorker } from '../../workers/useSearchWorker';
import { buttonClass, cardClass, fieldClass, labelClass, NumberField } from '../gen6/fields';
import { Check6 } from '../gen6/ToolFields6';
import { CopyResultValue, Details6 } from '../gen6/Results6';

const STAT_LABELS = ['HP', 'Atk', 'Def', 'SpA', 'SpD', 'Spe'] as const;
const METHODS = ['Method1', 'MethodJ', 'MethodK'] as const;
const LEAD_KINDS = ['none', 'synchronize', 'cuteCharmF', 'cuteCharmM'] as const;

function parseId(text: string): number | null {
  const cleaned = text.trim();
  if (cleaned === '') return null;
  const value = Number(cleaned);
  return Number.isSafeInteger(value) && value >= 0 && value <= 0xffff ? value : null;
}

function pad2(v: number): string {
  return String(v).padStart(2, '0');
}

export function Stationary4Page({ profile, session, updateSession, onOpenProfiles }: {
  profile: TrainerProfile4;
  session: Session4;
  updateSession: (next: Partial<Session4>) => void;
  onOpenProfiles: () => void;
}) {
  const { i18n: { t } } = useApp();
  const form = session.stationary;
  const setForm = (next: Partial<StationarySession4>) =>
    updateSession({ stationary: { ...form, ...next } });
  const [result, setResult] = useState<StationarySearchOutput4 | null>(null);
  const [selected, setSelected] = useState<StationaryHit4 | null>(null);
  const [usedSecond, setUsedSecond] = useState<number | null>(null);
  const [validationError, setValidationError] = useState('');
  const worker = useSearchWorker(JSON.stringify(profile));

  const hasDelayWindow = profile.delayMin !== null && profile.delayMax !== null;
  const tid = parseId(form.tid);
  const sid = parseId(form.sid);
  const targetSecond =
    form.useTargetSecond && profile.targetSecond !== null ? profile.targetSecond : null;

  async function search() {
    setValidationError('');
    if (!hasDelayWindow) {
      setValidationError(t('gen4.needCalibration'));
      return;
    }
    if (tid === null || sid === null) {
      setValidationError(t('gen4.needIds'));
      return;
    }
    if (form.yearMin > form.yearMax || form.minAdvances > form.maxAdvances) {
      setValidationError(t('gen6.invalidRange'));
      return;
    }
    const lead: Gen4Lead =
      form.leadKind === 'synchronize'
        ? { kind: 'synchronize', nature: form.syncNature }
        : form.leadKind === 'none'
          ? { kind: 'none' }
          : { kind: form.leadKind };
    try {
      const output = await worker.runStationary4Search({
        tid,
        sid,
        method: form.method,
        lead,
        template: STATIONARY_TEMPLATES4[form.templateIndex]!,
        filter: {
          ivMin: form.ivMin,
          ivMax: form.ivMax,
          natures: form.natureFilter >= 0 ? new Set([form.natureFilter]) : null,
          shinyOnly: form.shinyOnly,
          abilityBit: form.abilityBit >= 0 ? (form.abilityBit as 0 | 1) : null,
          hiddenPowerType: null,
        },
        delayMin: profile.delayMin!,
        delayMax: profile.delayMax!,
        yearMin: form.yearMin,
        yearMax: form.yearMax,
        targetSecond,
        minAdvances: form.minAdvances,
        maxAdvances: form.maxAdvances,
      });
      setResult(output);
      setUsedSecond(targetSecond);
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
        <b>{result.rows.length}</b> {t('app.results')} · {t('gen4.seedsSearched', { count: result.seedsSearched.toLocaleString() })}
        {result.truncated && <> · {t('gen4.truncated')}</>}
      </p>
      <div className="stat4-table">
        <div className="stat4-head" aria-hidden="true">
          <span>{t('gen4.seed')}</span>
          <span>{t('gen4.advances')}</span>
          <span>{t('gen4.pid')}</span>
          <span>{t('gen4.nature')}</span>
          <span>{t('gen4.ivs')}</span>
          <span>{t('gen4.ability')}</span>
          <span>{t('gen4.shiny')}</span>
        </div>
        {result.rows.map((row, index) => (
          <button key={`${row.seedHex}-${row.advances}-${index}`} type="button" className="stat4-row"
            onClick={() => setSelected(row)}>
            <span className="c-seed">{row.seedHex}</span>
            <span className="c-adv">{row.advances}</span>
            <span className="c-pid">{row.pid.toString(16).toUpperCase().padStart(8, '0')}</span>
            <span className="c-nature">{row.natureName}</span>
            <span className="c-ivs">{row.ivs.join('/')}</span>
            <span className="c-ability">{row.abilityBit}</span>
            <span className="c-shiny">
              {row.shiny === 2 ? t('gen4.shinySquare') : row.shiny === 1 ? t('gen4.shinyStar') : ''}
            </span>
          </button>
        ))}
      </div>
    </div>
  );

  const appointments = selected ? appointmentsForSeed4(selected.seed, selected.year, usedSecond) : [];

  return <>
    <SearchWorkspace title={t('gen4.stationaryTitle')} collapsible={!!result}
      actions={<SearchActionBar activeFilters={0} isRunning={worker.isRunning} progress={worker.progress}
        onSearch={() => void search()} onAbort={worker.abort} />}
      results={resultsNode}>
      <section className={cardClass}>
        <h1 className="text-base font-bold">{t('gen4.stationaryTitle')}</h1>
        <p className="text-xs text-zinc-400">{t('gen4.stationaryHelp')}</p>
        {!hasDelayWindow && (
          <div className="bench-warn">
            <p className="text-xs">{t('gen4.needCalibration')}</p>
            <button type="button" className={`${buttonClass} mt-2`} onClick={onOpenProfiles}>
              {t('gen4.editProfile')}
            </button>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          <label className={labelClass}><span>{t('gen4.tid')}</span>
            <input className={`${fieldClass} font-mono`} inputMode="numeric" maxLength={5}
              autoComplete="off" spellCheck={false} placeholder="12345" value={form.tid}
              onChange={event => setForm({ tid: event.target.value.replace(/[^0-9]/g, '') })} />
          </label>
          <label className={labelClass}><span>{t('gen4.sid')}</span>
            <input className={`${fieldClass} font-mono`} inputMode="numeric" maxLength={5}
              autoComplete="off" spellCheck={false} placeholder="54321" value={form.sid}
              onChange={event => setForm({ sid: event.target.value.replace(/[^0-9]/g, '') })} />
          </label>
          <label className={labelClass}><span>{t('gen4.method')}</span>
            <select className={fieldClass} value={form.method}
              onChange={event => setForm({ method: event.target.value as StationarySession4['method'] })}>
              {METHODS.map(m => (
                <option key={m} value={m}>{t(`gen4.${m === 'Method1' ? 'method1' : m === 'MethodJ' ? 'methodJ' : 'methodK'}`)}</option>
              ))}
            </select>
          </label>
          <label className={labelClass}><span>{t('gen4.template')}</span>
            <select className={fieldClass} value={form.templateIndex}
              onChange={event => setForm({ templateIndex: Number(event.target.value) })}>
              {STATIONARY_TEMPLATES4.map((template, i) => (
                <option key={template.name} value={i}>{template.name}</option>
              ))}
            </select>
          </label>
          <label className={labelClass}><span>{t('gen4.lead')}</span>
            <select className={fieldClass} value={form.leadKind}
              onChange={event => setForm({ leadKind: event.target.value as StationarySession4['leadKind'] })}>
              {LEAD_KINDS.map(kind => (
                <option key={kind} value={kind}>
                  {t(kind === 'none' ? 'gen4.leadNone' : kind === 'synchronize' ? 'gen4.leadSynchronize' : kind === 'cuteCharmF' ? 'gen4.leadCuteCharmF' : 'gen4.leadCuteCharmM')}
                </option>
              ))}
            </select>
          </label>
          {form.leadKind === 'synchronize' ? (
            <label className={labelClass}><span>{t('gen4.syncNature')}</span>
              <select className={fieldClass} value={form.syncNature}
                onChange={event => setForm({ syncNature: Number(event.target.value) })}>
                {NATURES.map((name, i) => (
                  <option key={name} value={i}>{name}</option>
                ))}
              </select>
            </label>
          ) : <span />}
          <label className={labelClass}><span>{t('gen4.nature')}</span>
            <select className={fieldClass} value={form.natureFilter}
              onChange={event => setForm({ natureFilter: Number(event.target.value) })}>
              <option value={-1}>{t('gen4.any')}</option>
              {NATURES.map((name, i) => (
                <option key={name} value={i}>{name}</option>
              ))}
            </select>
          </label>
          <label className={labelClass}><span>{t('gen4.ability')}</span>
            <select className={fieldClass} value={form.abilityBit}
              onChange={event => setForm({ abilityBit: Number(event.target.value) })}>
              <option value={-1}>{t('gen4.any')}</option>
              <option value={0}>0</option>
              <option value={1}>1</option>
            </select>
          </label>
        </div>
        {(['ivMin', 'ivMax'] as const).map(rowKey => (
          <fieldset key={rowKey} className="space-y-1">
            <legend className="text-xs font-medium text-[var(--text-secondary)]">
              {t(rowKey === 'ivMin' ? 'gen4.ivMin' : 'gen4.ivMax')}
            </legend>
            <div className="grid grid-cols-6 gap-1.5">
              {STAT_LABELS.map((stat, i) => (
                <label key={stat} className={labelClass}><span>{stat}</span>
                  <input className={`${fieldClass} font-mono`} type="number" min={0} max={31}
                    value={form[rowKey][i]}
                    onChange={event => {
                      const next = [...form[rowKey]];
                      next[i] = Math.max(0, Math.min(31, Number(event.target.value) || 0));
                      setForm({ [rowKey]: next } as Partial<StationarySession4>);
                    }} />
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <div className="flex flex-wrap gap-2">
          <Check6 label={t('gen4.shinyOnly')} value={form.shinyOnly}
            change={shinyOnly => setForm({ shinyOnly })} />
          {profile.targetSecond !== null ? (
            <Check6 label={t('gen4.useTargetSecond', { second: profile.targetSecond })}
              value={form.useTargetSecond}
              change={useTargetSecond => setForm({ useTargetSecond })} />
          ) : (
            <p className="text-xs text-zinc-400">{t('gen4.noTargetSecond')}</p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <NumberField controls={false} label={t('gen4.yearMin')} value={form.yearMin} min={2000} max={2099}
            onChange={yearMin => setForm({ yearMin })} />
          <NumberField controls={false} label={t('gen4.yearMax')} value={form.yearMax} min={2000} max={2099}
            onChange={yearMax => setForm({ yearMax })} />
          <NumberField controls={false} label={t('gen4.minAdvances')} value={form.minAdvances} min={0} max={100000}
            onChange={minAdvances => setForm({ minAdvances })} />
          <NumberField controls={false} label={t('gen4.maxAdvances')} value={form.maxAdvances} min={0} max={100000}
            onChange={maxAdvances => setForm({ maxAdvances })} />
        </div>
      </section>
    </SearchWorkspace>
    <Details6 open={selected !== null}
      title={`${t('gen4.stationaryTitle')} · ${selected?.seedHex ?? ''}`}
      onClose={() => setSelected(null)}>
      {selected && <>
        <dl className="grid grid-cols-2 gap-2 font-mono text-sm">
          <dt>{t('gen4.seed')}</dt><dd>{selected.seedHex}</dd>
          <dt>{t('gen4.advances')}</dt><dd>{selected.advances}</dd>
          <dt>{t('gen4.pid')}</dt>
          <dd>{selected.pid.toString(16).toUpperCase().padStart(8, '0')}</dd>
          <dt>{t('gen4.nature')}</dt><dd>{selected.natureName}</dd>
          <dt>{t('gen4.ivs')}</dt><dd>{selected.ivs.join(' / ')}</dd>
          <dt>{t('gen4.delay')}</dt><dd>{selected.delay}</dd>
        </dl>
        <CopyResultValue value={selected.seedHex} label={t('gen4.seed')} />
        <h3 className="text-sm font-bold">{t('gen4.appointments')}</h3>
        <p className="text-xs text-zinc-400">
          {t('gen4.appointmentsHelp', { year: selected.year, delay: selected.delay })}
        </p>
        <div className="max-h-64 overflow-y-auto">
          <table className="w-full font-mono text-xs">
            <thead>
              <tr className="text-left text-zinc-400">
                <th className="py-1 pr-2">{t('gen4.date')}</th>
                <th className="py-1">{t('gen4.time')}</th>
              </tr>
            </thead>
            <tbody>
              {appointments.slice(0, 200).map((appt, i) => (
                <tr key={i} className="border-t border-[var(--border-subtle)]">
                  <td className="py-1 pr-2">
                    {appt.year}-{pad2(appt.month)}-{pad2(appt.day)}
                  </td>
                  <td className="py-1">{pad2(appt.hour)}:{pad2(appt.minute)}:{pad2(appt.second)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>}
    </Details6>
  </>;
}
