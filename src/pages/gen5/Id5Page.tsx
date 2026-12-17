import { useState } from 'react';
import { SearchWorkspace } from '../../components/layout/SearchWorkspace';
import { SearchActionBar } from '../../components/results/SearchActionBar';
import { initialAdvancesBwId } from '../../engine/gen5/initialAdvances5';
import { isCalibrated5, missingCalibration5 } from '../../engine/gen5/profile5';
import type { Id5Hit, Id5SearchOutput } from '../../engine/gen5/searchId5';
import type { Session5, TrainerProfile5 } from '../../services/gen5Storage';
import { useApp } from '../../store/AppContext';
import { useSearchWorker } from '../../workers/useSearchWorker';
import { buttonClass, cardClass, fieldClass, labelClass, NumberField } from '../gen6/fields';
import { Check6 } from '../gen6/ToolFields6';
import { CopyResultValue, Details6 } from '../gen6/Results6';

const FIELD_LABELS: Record<string, string> = {
  timer0Min: 'Timer0 min',
  timer0Max: 'Timer0 max',
  vcount: 'VCount',
  vframe: 'VFrame',
  gxstat: 'GxStat',
  mac: 'MAC',
};

const KEYPRESS_COUNT_OPTIONS = [0, 1, 2, 3] as const;

function parseTarget(text: string): number | null {
  const cleaned = text.trim();
  if (cleaned === '') return null;
  const value = Number(cleaned);
  return Number.isSafeInteger(value) && value >= 0 && value <= 0xffff ? value : null;
}

export function Id5Page({ profile, session, updateSession, onOpenProfiles }: {
  profile: TrainerProfile5;
  session: Session5;
  updateSession: (next: Partial<Session5>) => void;
  onOpenProfiles: () => void;
}) {
  const { i18n: { t } } = useApp();
  const form = session.idSearch;
  const setForm = (next: Partial<Session5['idSearch']>) =>
    updateSession({ idSearch: { ...form, ...next } });
  const [result, setResult] = useState<Id5SearchOutput | null>(null);
  const [selected, setSelected] = useState<Id5Hit | null>(null);
  const [validationError, setValidationError] = useState('');
  const worker = useSearchWorker(JSON.stringify(profile));
  const calibrated = isCalibrated5(profile);
  const missing = missingCalibration5(profile);

  const targetTid = parseTarget(form.targetTid);
  const targetSid = parseTarget(form.targetSid);
  const targetInvalid =
    (form.targetTid.trim() !== '' && targetTid === null) ||
    (form.targetSid.trim() !== '' && targetSid === null);

  async function search() {
    setValidationError('');
    if (!calibrated) {
      setValidationError(t('gen5.needCalibration'));
      return;
    }
    if (targetTid === null && targetSid === null) {
      setValidationError(t('gen5.needTarget'));
      return;
    }
    if (form.startDate > form.endDate) {
      setValidationError(t('gen6.invalidRange'));
      return;
    }
    try {
      const output = await worker.runId5Search({
        profile,
        startDate: form.startDate,
        endDate: form.endDate,
        targetTid,
        targetSid,
        keypressCounts: form.keypressCounts,
        skipLr: form.skipLr,
        maxAdvances: form.maxAdvances,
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
        <b>{result.rows.length}</b> {t('app.results')} · {t('gen5.seedsSearched', { count: result.seedsSearched.toLocaleString() })}
        {result.truncated && <> · {t('gen5.truncated')}</>}
      </p>
      <div className="id5-table">
        <div className="id5-head" aria-hidden="true">
          <span>{t('gen5.date')}</span>
          <span>{t('gen5.time')}</span>
          <span>{t('gen5.seed')}</span>
          <span>{t('gen5.timer0')}</span>
          <span>{t('gen5.keypresses')}</span>
          <span>{t('gen5.advances')}</span>
          <span>TID / SID</span>
          <span>{t('gen5.tsvModern')}</span>
        </div>
        {result.rows.map((row, index) => (
          <button key={`${row.seedHex}-${row.advances}-${index}`} type="button" className="id5-row"
            onClick={() => setSelected(row)}>
            <span className="c-date">{row.date}</span>
            <span className="c-time">{row.time}</span>
            <span className="c-seed">{row.seedHex}</span>
            <span className="c-timer0">{row.timer0} ({row.timer0.toString(16).toUpperCase()})</span>
            <span className="c-keys">{row.keypresses.length > 0 ? row.keypresses.join(' + ') : t('gen5.none')}</span>
            <span className="c-adv">{row.advances}</span>
            <span className="c-ids">{String(row.tid).padStart(5, '0')} / {String(row.sid).padStart(5, '0')}</span>
            <span className="c-tsv">{row.tsvModern}</span>
          </button>
        ))}
      </div>
    </div>
  );

  return <>
    <SearchWorkspace title={t('gen5.idTitle')} collapsible={!!result}
      actions={<SearchActionBar activeFilters={0} isRunning={worker.isRunning} progress={worker.progress}
        onSearch={() => void search()} onAbort={worker.abort} />}
      results={resultsNode}>
      <section className={cardClass}>
        <h1 className="text-base font-bold">{t('gen5.idTitle')}</h1>
        <p className="text-xs text-zinc-400">{t('gen5.idHelp')}</p>
        {!calibrated && (
          <div className="bench-warn">
            <p className="text-xs">
              {t('gen5.needCalibration')}{' '}
              {t('gen5.missing', { fields: missing.map(f => FIELD_LABELS[f] ?? f).join(', ') })}
            </p>
            <button type="button" className={`${buttonClass} mt-2`} onClick={onOpenProfiles}>
              {t('gen5.editProfile')}
            </button>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          <label className={labelClass}><span>{t('gen5.targetTid')}</span>
            <input className={`${fieldClass} font-mono`} inputMode="numeric" maxLength={5}
              autoComplete="off" spellCheck={false} placeholder="04518" value={form.targetTid}
              onChange={event => setForm({ targetTid: event.target.value.replace(/[^0-9]/g, '') })} />
          </label>
          <label className={labelClass}><span>{t('gen5.targetSid')}</span>
            <input className={`${fieldClass} font-mono`} inputMode="numeric" maxLength={5}
              autoComplete="off" spellCheck={false} placeholder="00010" value={form.targetSid}
              onChange={event => setForm({ targetSid: event.target.value.replace(/[^0-9]/g, '') })} />
          </label>
          <label className={labelClass}><span>{t('gen5.startDate')}</span>
            <input className={fieldClass} type="date" value={form.startDate}
              onChange={event => setForm({ startDate: event.target.value })} />
          </label>
          <label className={labelClass}><span>{t('gen5.endDate')}</span>
            <input className={fieldClass} type="date" value={form.endDate}
              onChange={event => setForm({ endDate: event.target.value })} />
          </label>
        </div>
        <fieldset className="space-y-2">
          <legend className="text-xs font-medium text-[var(--text-secondary)]">{t('gen5.keypressCounts')}</legend>
          <div className="flex flex-wrap gap-2">
            {KEYPRESS_COUNT_OPTIONS.map(count => (
              <Check6 key={count} label={String(count)} value={form.keypressCounts.includes(count)}
                change={checked => setForm({
                  keypressCounts: checked
                    ? [...form.keypressCounts, count].sort()
                    : form.keypressCounts.filter(c => c !== count),
                })} />
            ))}
            <Check6 label={t('gen5.skipLr')} value={form.skipLr} change={skipLr => setForm({ skipLr })} />
          </div>
        </fieldset>
        <NumberField controls={false} label={t('gen5.maxAdvances')} value={form.maxAdvances} min={0} max={20}
          onChange={maxAdvances => setForm({ maxAdvances })} />
        {targetInvalid && <p role="alert" className="text-sm text-rose-300">{t('gen5.needTarget')}</p>}
      </section>
    </SearchWorkspace>
    <Details6 open={selected !== null} title={`${t('gen5.idTitle')} · ${selected?.date ?? ''} ${selected?.time ?? ''}`}
      onClose={() => setSelected(null)}>
      {selected && <>
        <dl className="grid grid-cols-2 gap-2 font-mono text-sm">
          <dt>{t('gen5.date')} / {t('gen5.time')}</dt><dd>{selected.date} {selected.time}</dd>
          <dt>TID / SID</dt>
          <dd>{String(selected.tid).padStart(5, '0')} / {String(selected.sid).padStart(5, '0')}</dd>
          <dt>{t('gen5.tsvModern')} / {t('gen5.tsvGen5')}</dt>
          <dd>{selected.tsvModern} / {selected.tsvGen5}</dd>
          <dt>{t('gen5.timer0')}</dt>
          <dd>{selected.timer0} ({selected.timer0.toString(16).toUpperCase()})</dd>
          <dt>{t('gen5.keypresses')}</dt>
          <dd>{selected.keypresses.length > 0 ? selected.keypresses.join(' + ') : t('gen5.none')}</dd>
          <dt>{t('gen5.advances')}</dt><dd>{selected.advances}</dd>
          <dt>{t('gen5.idInitialAdvances')}</dt>
          <dd>{initialAdvancesBwId(BigInt(`0x${selected.seedHex}`))}</dd>
        </dl>
        <p className="text-xs text-zinc-400">{t('gen5.seed')}</p>
        <p className="break-words font-mono text-sm text-[var(--accent-text)]">{selected.seedHex}</p>
        <CopyResultValue value={selected.seedHex} label={t('gen5.seed')} />
      </>}
    </Details6>
  </>;
}
