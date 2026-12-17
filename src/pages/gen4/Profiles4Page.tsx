import { useRef, useState, type FormEvent } from 'react';
import { Download, Plus, Upload } from 'lucide-react';
import {
  isCalibrated4,
  missingCalibration4,
  withConsole4,
  type Gen4Console,
  type Gen4Game,
  type Gen4Profile,
} from '../../engine/gen4/profile4';
import {
  exportProfiles4Json,
  importProfiles4Json,
  type ProfileStore4,
  type TrainerProfile4,
} from '../../services/gen4Storage';
import { useApp } from '../../store/AppContext';
import { buttonClass, cardClass, fieldClass, labelClass, primaryClass } from '../gen6/fields';

const GAMES: Gen4Game[] = ['diamond', 'pearl', 'platinum', 'heartgold', 'soulsilver'];
const CONSOLES: Gen4Console[] = ['dslite', 'dsi', '3ds'];

const GAME_BADGES: Record<Gen4Game, string> = {
  diamond: 'bg-cyan-950 text-cyan-200 ring-1 ring-cyan-800',
  pearl: 'bg-rose-950 text-rose-200 ring-1 ring-rose-800',
  platinum: 'bg-zinc-700 text-zinc-100 ring-1 ring-zinc-500',
  heartgold: 'bg-amber-950 text-amber-200 ring-1 ring-amber-800',
  soulsilver: 'bg-slate-600 text-slate-100 ring-1 ring-slate-400',
};

export function gameBadgeClass4(game: Gen4Game): string {
  return GAME_BADGES[game];
}

export function gameShort4(game: Gen4Game): string {
  return game === 'diamond' ? 'D' : game === 'pearl' ? 'P' : game === 'platinum' ? 'Pt'
    : game === 'heartgold' ? 'HG' : 'SS';
}

const FIELD_LABELS: Record<string, string> = {
  delayMin: 'Delay min',
  delayMax: 'Delay max',
  targetSecond: 'Target second',
  delayRange: 'Delay range',
};

interface EditModel {
  id: string;
  name: string;
  game: Gen4Game;
  console: Gen4Console;
  delayMinText: string;
  delayMaxText: string;
  targetSecondText: string;
  calibrated: boolean;
  isNew: boolean;
}

function decText(value: number | null): string {
  return value === null ? '' : String(value);
}

function toEditModel(profile: TrainerProfile4, isNew = false): EditModel {
  return {
    id: profile.id,
    name: profile.name,
    game: profile.game,
    console: profile.console,
    delayMinText: decText(profile.delayMin),
    delayMaxText: decText(profile.delayMax),
    targetSecondText: decText(profile.targetSecond),
    calibrated: profile.calibrated,
    isNew,
  };
}

function blankProfile(): TrainerProfile4 {
  return {
    id: crypto.randomUUID(),
    name: '',
    game: 'platinum',
    console: 'dslite',
    delayMin: null,
    delayMax: null,
    targetSecond: null,
    calibrated: false,
  };
}

/** Parse a decimal field; '' -> null. Throws RangeError on bad input. */
function parseDecField(text: string, max: number): number | null {
  const cleaned = text.trim();
  if (cleaned === '') return null;
  if (!/^[0-9]+$/.test(cleaned)) throw new RangeError('dec');
  const value = Number(cleaned);
  if (value > max) throw new RangeError('dec');
  return value;
}

export function Profiles4Page({ store, updateStore }: {
  store: ProfileStore4;
  updateStore: (store: ProfileStore4) => void;
}) {
  const { i18n } = useApp();
  const { t } = i18n;
  const [editing, setEditing] = useState<EditModel | null>(null);
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState<'' | 'gen4.profileSaved' | 'gen4.profileImported'>('');
  const [importError, setImportError] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  function exportFile() {
    const url = URL.createObjectURL(new Blob([exportProfiles4Json(store)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'gen4_rng_profiles.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  async function importFile(file: File) {
    setNotice('');
    setImportError(false);
    try {
      updateStore(importProfiles4Json(await file.text()));
      setEditing(null);
      setNotice('gen4.profileImported');
    } catch {
      setImportError(true);
    }
  }

  function changeConsole(console: Gen4Console) {
    if (!editing) return;
    // withConsole4 clears the delay window, target second and the
    // calibrated flag: calibration never transfers across consoles.
    const base: Gen4Profile = {
      game: editing.game,
      console: editing.console,
      delayMin: null,
      delayMax: null,
      targetSecond: null,
      calibrated: editing.calibrated,
    };
    const switched = withConsole4(base, console);
    setEditing({
      ...editing,
      console,
      delayMinText: decText(switched.delayMin),
      delayMaxText: decText(switched.delayMax),
      targetSecondText: decText(switched.targetSecond),
      calibrated: switched.calibrated,
    });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    const name = editing.name.trim();
    if (!name) return;
    setError(false);
    let profile: TrainerProfile4;
    try {
      const delayMin = parseDecField(editing.delayMinText, 0x7fffffff);
      const delayMax = parseDecField(editing.delayMaxText, 0x7fffffff);
      if (delayMin !== null && delayMax !== null && delayMin > delayMax) {
        throw new RangeError('dec');
      }
      profile = {
        id: editing.id,
        name,
        game: editing.game,
        console: editing.console,
        delayMin,
        delayMax,
        targetSecond: parseDecField(editing.targetSecondText, 59),
        calibrated: editing.calibrated,
      };
    } catch {
      setError(true);
      return;
    }
    const profiles = [...store.profiles];
    const index = profiles.findIndex(entry => entry.id === profile.id);
    if (index === -1) profiles.push(profile);
    else profiles[index] = profile;
    updateStore({ ...store, profiles, activeProfileId: profile.id });
    setEditing(null);
    setNotice('gen4.profileSaved');
  }

  function deleteEditing() {
    if (!editing || editing.isNew) return;
    const profiles = store.profiles.filter(entry => entry.id !== editing.id);
    if (profiles.length === 0) return;
    updateStore({
      ...store,
      profiles,
      activeProfileId: store.activeProfileId === editing.id ? profiles[0]!.id : store.activeProfileId,
    });
    setEditing(null);
  }

  return <div className="tool-workspace profiles-workspace">
    <div className="profile-header flex flex-wrap items-center justify-between gap-2">
      <h1 className="text-base font-bold">{t('ds.profiles')}</h1>
      <button type="button" className={primaryClass} onClick={() => { setError(false); setEditing(toEditModel(blankProfile(), true)); }}>
        <Plus size={16} aria-hidden="true" />{t('profiles.newProfile')}
      </button>
    </div>
    {editing && <form className={`profile-editor ${cardClass}`} onSubmit={submit}>
      <label className={labelClass}><span>{t('profiles.name')}</span>
        <input className={fieldClass} maxLength={64} required value={editing.name}
          onChange={event => setEditing({ ...editing, name: event.target.value })} />
      </label>
      <label className={labelClass}><span>{t('gen4.game')}</span>
        <select aria-label={t('gen4.game')} className={fieldClass} value={editing.game}
          onChange={event => setEditing({ ...editing, game: event.target.value as Gen4Game })}>
          {GAMES.map(game => (
            <option key={game} value={game}>{t(`gen4.${game}`)}</option>
          ))}
        </select>
      </label>
      <fieldset className="space-y-1">
        <legend className="text-xs font-medium text-[var(--text-secondary)]">{t('gen4.console')}</legend>
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-zinc-800 bg-zinc-950 p-1" role="group" aria-label={t('gen4.console')}>
          {CONSOLES.map(console => (
            <button key={console} type="button" aria-pressed={editing.console === console}
              onClick={() => changeConsole(console)}
              className={`min-h-10 rounded-lg px-2 py-1.5 text-xs font-bold transition ${editing.console === console
                ? 'border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'text-zinc-400 hover:text-zinc-200'}`}>
              {t(`gen4.console${console === 'dslite' ? 'Dslite' : console === 'dsi' ? 'Dsi' : '3ds'}`)}
            </button>
          ))}
        </div>
        <p className="text-xs text-zinc-400">{t('gen4.consoleNote')}</p>
      </fieldset>
      <div className="grid grid-cols-2 gap-2">
        <label className={labelClass}><span>{t('gen4.delayMin')}</span>
          <input className={fieldClass} inputMode="numeric" value={editing.delayMinText}
            autoComplete="off" spellCheck={false} placeholder={t('gen4.optional')}
            onChange={event => setEditing({ ...editing, delayMinText: event.target.value })} />
        </label>
        <label className={labelClass}><span>{t('gen4.delayMax')}</span>
          <input className={fieldClass} inputMode="numeric" value={editing.delayMaxText}
            autoComplete="off" spellCheck={false} placeholder={t('gen4.optional')}
            onChange={event => setEditing({ ...editing, delayMaxText: event.target.value })} />
        </label>
        <label className={labelClass}><span>{t('gen4.targetSecond')}</span>
          <input className={fieldClass} inputMode="numeric" value={editing.targetSecondText}
            autoComplete="off" spellCheck={false} placeholder={t('gen4.optional')}
            onChange={event => setEditing({ ...editing, targetSecondText: event.target.value })} />
        </label>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
        <input type="checkbox" className="size-4" checked={editing.calibrated}
          onChange={event => setEditing({ ...editing, calibrated: event.target.checked })} />
        <span>{t('gen4.confirmed')}</span>
      </label>
      {error && <p role="alert" className="text-sm text-rose-300">{t('gen4.invalidNumber')}</p>}
      <div className="flex gap-2">
        <button type="submit" className={primaryClass} disabled={!editing.name.trim()}>{t('app.save')}</button>
        <button type="button" className={buttonClass} onClick={() => setEditing(null)}>{t('app.cancel')}</button>
        {!editing.isNew && store.profiles.length > 1 && (
          <button type="button" className={`${buttonClass} ml-auto text-rose-300`} onClick={deleteEditing}>
            {t('app.delete')}
          </button>
        )}
      </div>
    </form>}
    <div className="profile-list space-y-3"><ul className="space-y-2">
      {store.profiles.map(profile => {
        const missing = missingCalibration4(profile);
        const calibrated = isCalibrated4(profile);
        return <li key={profile.id} className="profile-row">
          <button type="button" aria-pressed={profile.id === store.activeProfileId}
            onClick={() => updateStore({ ...store, activeProfileId: profile.id })}
            className="min-w-0 flex-1 rounded-xl px-2 py-1 text-left hover:bg-zinc-800">
            <span className="flex items-center gap-1.5 text-sm font-semibold">
              <span className={`shrink-0 rounded px-1 py-0.5 text-[10px] ${gameBadgeClass4(profile.game)}`}>
                {gameShort4(profile.game)}
              </span>
              <span className="truncate">{profile.name}</span>
              {profile.id === store.activeProfileId && <span className="shrink-0 text-[11px] text-[var(--accent)]">{t('gen4.currentProfile')}</span>}
            </span>
            <span className="block truncate text-xs text-zinc-400">
              {t(`gen4.${profile.game}`)} · {t(`gen4.console${profile.console === 'dslite' ? 'Dslite' : profile.console === 'dsi' ? 'Dsi' : '3ds'}`)}
              {profile.delayMin !== null && profile.delayMax !== null && ` · Delay ${profile.delayMin}-${profile.delayMax}`}
            </span>
            <span className={`block truncate text-xs ${calibrated ? 'text-emerald-300' : 'text-amber-300'}`}>
              {calibrated
                ? t('gen4.calibrated')
                : missing.length > 0
                  ? `${t('gen4.notCalibrated')} · ${t('gen4.missing', { fields: missing.map(f => FIELD_LABELS[f] ?? f).join(', ') })}`
                  : `${t('gen4.notCalibrated')} · ${t('gen4.unconfirmed')}`}
            </span>
          </button>
          <button type="button" className={buttonClass} aria-label={`${t('app.edit')} ${profile.name}`}
            onClick={() => { setError(false); setEditing(toEditModel(profile)); }}>{t('app.edit')}</button>
        </li>;
      })}
    </ul>
    <div className={cardClass}>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={buttonClass} onClick={exportFile}><Download size={15} aria-hidden="true" />{t('profiles.exportJson')}</button>
        <button type="button" className={buttonClass} onClick={() => fileInput.current?.click()}><Upload size={15} aria-hidden="true" />{t('profiles.importJson')}</button>
        <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) void importFile(file);
        }} />
      </div>
      {notice && <p role="status" className="text-sm text-emerald-300">{t(notice)}</p>}
      {importError && <p role="alert" className="text-sm text-rose-300">{t('gen4.profileImportError')}</p>}
    </div>
    </div>
  </div>;
}
