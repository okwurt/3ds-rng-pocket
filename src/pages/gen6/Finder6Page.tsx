import { useState } from 'react';
import { HexSeedInput } from '../../components/common/HexSeedInput';
import { IvCalculator } from '../../components/filters/IvCalculator';
import { SearchWorkspace } from '../../components/layout/SearchWorkspace';
import { SearchActionBar } from '../../components/results/SearchActionBar';
import { getPersonalEntry6 } from '../../data/personalTable6';
import { validFinder6, type Capture6, type FinderRow6 } from '../../engine/gen6/finder6';
import { parseHex32, toHex32 } from '../../engine/math/uint';
import { useApp } from '../../store/AppContext';
import { useSearchWorker } from '../../workers/useSearchWorker';
import { buttonClass, cardClass, NumberField } from './fields';
import { Results6, type Results6Data } from './Results6';
import { Pair6, Select6 } from './ToolFields6';

const statsEn = ['HP', 'Atk', 'Def', 'SpA', 'SpD', 'Spe'];
const statsIt = ['PS', 'Atk', 'Def', 'SpA', 'SpD', 'Vel'];
const capture = (min: number, max: number): Capture6 => ({
  min,
  max,
  low: Array(6).fill(0),
  high: Array(6).fill(0),
});

function CaptureFields({
  value,
  change,
  exact,
  nature,
  error,
}: {
  value: Capture6;
  change: (c: Capture6) => void;
  exact: boolean;
  nature: (n: number) => void;
  error: (s: string) => void;
}) {
  const { i18n, lang } = useApp();
  const statLabels = lang === 'it' ? statsIt : statsEn;

  return (
    <>
      <Pair6>
        <NumberField
          label={i18n.t('search.startFrame')}
          value={value.min}
          onChange={(min) => change({ ...value, min })}
        />
        <NumberField
          label={i18n.t('search.endFrame')}
          value={value.max}
          onChange={(max) => change({ ...value, max })}
        />
      </Pair6>
      <div className="grid grid-cols-2 gap-2">
        {statLabels.map((s, i) => (
          <div key={s}>
            <NumberField
              label={s + (exact ? '' : ' min')}
              value={value.low[i]!}
              max={31}
              onChange={(n) => {
                const low = value.low.map((v, j) => (i === j ? n : v));
                change({ ...value, low, high: exact ? [...low] : value.high });
              }}
            />
            {!exact && (
              <NumberField
                label={`${s} max`}
                value={value.high[i]!}
                max={31}
                onChange={(n) =>
                  change({ ...value, high: value.high.map((v, j) => (i === j ? n : v)) })
                }
              />
            )}
          </div>
        ))}
      </div>
      <IvCalculator
        statNames={statLabels}
        maxIvSpread={exact ? 0 : 2}
        personalData={{ speciesCount: 721, getEntry: getPersonalEntry6 }}
        onApply={(ranges, n) => {
          if (ranges.ivUp.some((v, i) => v - ranges.ivLow[i]! > (exact ? 0 : 2))) {
            error(
              lang === 'it'
                ? 'Raffina gli IV della cattura prima del trasferimento.'
                : 'Narrow the IV ranges before applying them.',
            );
            return;
          }
          error('');
          change({ ...value, low: [...ranges.ivLow], high: [...ranges.ivUp] });
          nature(n);
        }}
      />
    </>
  );
}

export function Finder6Page({ seed, apply }: { seed: string; apply: (seed: string) => void }) {
  const { i18n, lang } = useApp();
  const it = lang === 'it';

  const [lo, setLo] = useState(seed);
  const [hi, setHi] = useState(seed);
  const [two, setTwo] = useState(false);
  const [nature, setNature] = useState(0);
  const [first, setFirst] = useState(() => capture(1, 100));
  const [second, setSecond] = useState(() => capture(101, 200));
  const [threads, setThreads] = useState(1);
  const [error, setError] = useState('');
  const [result, setResult] = useState<Results6Data<FinderRow6> | null>(null);
  const [active, setActive] = useState(0);

  const w1 = useSearchWorker();
  const w2 = useSearchWorker();
  const w3 = useSearchWorker();
  const w4 = useSearchWorker();
  const workers = [w1, w2, w3, w4];
  const busy = workers.some((w) => w.isRunning);

  async function search() {
    const min = parseHex32(lo);
    const max = parseHex32(hi);
    const query = {
      seedMin: min ?? -1,
      seedMax: max ?? -1,
      first,
      second: two ? second : null,
      nature,
    };
    if (!validFinder6(query)) {
      setError(
        it
          ? 'Controlla i seed, le finestre e gli intervalli IV.'
          : 'Check seeds, frame windows and IV ranges.',
      );
      return;
    }

    const size = query.seedMax - query.seedMin + 1;
    const count = Math.min(threads, size);
    setError('');
    setActive(count);
    try {
      const outputs = await Promise.all(
        workers.slice(0, count).map((w, i) =>
          w.searchFinder6({
            ...query,
            seedMin: query.seedMin + Math.floor((size * i) / count),
            seedMax: query.seedMin + Math.floor((size * (i + 1)) / count) - 1,
          }),
        ),
      );
      const rows = outputs.flatMap((out) => out.rows);
      setResult({
        rows: rows.slice(0, 5000),
        truncated: rows.length > 5000 || outputs.some((o) => o.truncated),
        summary: `${toHex32(query.seedMin)}–${toHex32(query.seedMax)} · ${size} seed · ${count} worker`,
      });
    } catch (e) {
      if (e instanceof Error && e.message !== 'ABORTED') {
        workers.forEach((w) => w.abort());
        setError(e.message);
      }
    }
  }

  const totalProgress = active
    ? Math.floor(
        workers.slice(0, active).reduce((sum, w) => sum + w.progress, 0) / active,
      )
    : 0;

  return (
    <SearchWorkspace title="MT Seed Finder"
      collapsible={!!result}
      actions={
        <SearchActionBar
          activeFilters={0}
          isRunning={busy}
          progress={totalProgress}
          onAbort={() => workers.forEach((w) => w.abort())}
          onSearch={() => void search()}
        />
      }
      results={
        <Results6
          simple
          result={result}
          error={error}
          renderRow={(r) => (
            <div className="tool-result space-y-2">
              <strong className="font-mono">{toHex32(r.seed)}</strong>
              <dl className="grid grid-cols-2 gap-x-2 text-sm">
                <dt>{i18n.t('gen6.captureOne')}</dt>
                <dd>
                  #{r.frame} · {i18n.getNatureName(r.nature)}
                </dd>
                {r.frame2 !== null && (
                  <>
                    <dt>{i18n.t('gen6.captureTwo')}</dt>
                    <dd>
                      #{r.frame2} · {i18n.getNatureName(r.nature2!)}
                    </dd>
                  </>
                )}
                {r.genderRoll !== null && (
                  <>
                    <dt>{i18n.t('gen6.genderRoll')}</dt>
                    <dd>{r.genderRoll}</dd>
                  </>
                )}
              </dl>
              <button className={buttonClass} onClick={() => apply(toHex32(r.seed))}>
                {it ? 'Applica seed' : 'Apply seed'}
              </button>
            </div>
          )}
        />
      }
    >
      <section className={cardClass}>
        <h1>MT Seed Finder</h1>
        <Pair6>
          <HexSeedInput label="Seed min (hex)" value={lo} onDraftChange={setLo} clipboard={false} />
          <HexSeedInput label="Seed max (hex)" value={hi} onDraftChange={setHi} clipboard={false} />
        </Pair6>
        <Select6
          label={it ? 'Catture' : 'Captures'}
          value={two ? 2 : 1}
          options={[[1, '1'], [2, '2']]}
          change={(v) => {
            setTwo(v === '2');
            if (v === '2') setFirst({ ...first, high: [...first.low] });
          }}
        />
        <Select6
          label="Worker"
          value={threads}
          options={[[1, '1'], [2, '2'], [4, '4']]}
          change={(v) => setThreads(+v)}
        />
        {!two && (
          <Select6
            label={i18n.t('search.nature')}
            value={nature}
            options={Array.from({ length: 25 }, (_, i) => [i, i18n.getNatureName(i)])}
            change={(v) => setNature(+v)}
          />
        )}
      </section>
      <fieldset className={cardClass}>
        <legend>{it ? 'Cattura 1' : 'Capture 1'}</legend>
        <CaptureFields value={first} change={setFirst} exact={two} nature={setNature} error={setError} />
      </fieldset>
      {two && (
        <fieldset className={cardClass}>
          <legend>{it ? 'Cattura 2' : 'Capture 2'}</legend>
          <CaptureFields value={second} change={setSecond} exact nature={() => {}} error={setError} />
        </fieldset>
      )}
    </SearchWorkspace>
  );
}
