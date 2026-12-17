import { useRef, useState, type FormEvent } from 'react';
import { Download, Plus, Upload } from 'lucide-react';
import {
  GEN5_CONSOLE_PRESETS,
  missingCalibration5,
  parseMac5,
  withConsole5,
  type Gen5Console,
  type Gen5Game,
  type Gen5Language,
  type Gen5Profile,
} from '../../engine/gen5/profile5';
import {
  exportProfiles5Json,
  formatMac5,
  importProfiles5Json,
  type ProfileStore5,
  type TrainerProfile5,
} from '../../services/gen5Storage';
import { useApp } from '../../store/AppContext';
import { buttonClass, cardClass, fieldClass, labelClass, primaryClass } from '../gen6/fields';
import { gameBadgeClass5 } from './Gen5Shell';

const LANGUAGES: Gen5Language[] = [
  'english', 'japanese', 'german', 'spanish', 'french', 'italian', 'korean',
];
const CONSOLES: Gen5Console[] = ['ds', 'dsi', '3ds'];

const FIELD_LABELS: Record<string, string> = {
  timer0Min: 'Timer0 min',
  timer0Max: 'Timer0 max',
  vcount: 'VCount',
  vframe: 'VFrame',
  gxstat: 'GxStat',
  mac: 'MAC',
};

interface EditModel {
  id: string;
  name: string;
  game: Gen5Game;
  language: Gen5Language;
  console: Gen5Console;
  macText: string;
  timer0MinText: string;
  timer0MaxText: string;
  vcountText: string;
  vframeText: string;
  gxstatText: string;
}

function hexText(value: number | null): string {
  return value === null ? '' : value.toString(16).toUpperCase();
}

function decText(value: number | null): string {
  return value === null ? '' : String(value);
}

function toEditModel(profile: TrainerProfile5): EditModel {
  return {
    id: profile.id,
    name: profile.name,
    game: profile.game,
    language: profile.language,
    console: profile.console,
    macText: formatMac5(profile.mac),
    timer0MinText: hexText(profile.timer0Min),
    timer0MaxText: hexText(profile.timer0Max),
    vcountText: decText(profile.vcount),
    vframeText: decText(profile.vframe),
    gxstatText: decText(profile.gxstat),
  };
}

function blankProfile(): TrainerProfile5 {
  return {
    id: crypto.randomUUID(),
    name: '',
    game: 'black',
    language: 'english',
    console: 'ds',
    mac: 0,
    timer0Min: null,
    timer0Max: null,
    vcount: null,
    vframe: GEN5_CONSOLE_PRESETS.ds.vframe,
    gxstat: null,
  };
}

/** Parse a hex field; '' -> null. Throws RangeError on bad input. */
function parseHexField(text: string, max: number): number | null {
  const cleaned = text.trim().replace(/^0x/i, '');
  if (cleaned === '') return null;
  if (!/^[0-9a-fA-F]+$/.test(cleaned)) throw new RangeError('hex');
  const value = Number.parseInt(cleaned, 16);
  if (value > max) throw new RangeError('hex');
  return value;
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

export function Profiles5Page({ store, updateStore }: {
  store: ProfileStore5;
  updateStore: (store: ProfileStore5) => void;
}) {
  const { i18n } = useApp();
  const { t } = i18n;
  const [editing, setEditing] = useState<EditModel | null>(null);
  const [error, setError] = useState<'' | 'gen5.invalidMac' | 'gen5.invalidHex'>('');
  const [notice, setNotice] = useState<'' | 'gen5.profileSaved' | 'gen5.profileImported'>('');
  const [importError, setImportError] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  function exportFile() {
    const url = URL.createObjectURL(new Blob([exportProfiles5Json(store)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'gen5_rng_profiles.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  async function importFile(file: File) {
    setNotice('');
    setImportError(false);
    try {
      updateStore(importProfiles5Json(await file.text()));
      setEditing(null);
      setNotice('gen5.profileImported');
    } catch {
      setImportError(true);
    }
  }

  function changeConsole(console: Gen5Console) {
    if (!editing) return;
    const base: Gen5Profile = {
      game: editing.game,
      language: editing.language,
      console: editing.console,
      mac: 0,
      timer0Min: null,
      timer0Max: null,
      vcount: null,
      vframe: null,
      gxstat: null,
    };
    const switched = withConsole5(base, console);
    setEditing({
      ...editing,
      console,
      timer0MinText: '',
      timer0MaxText: '',
      vcountText: '',
      vframeText: decText(switched.vframe),
    });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    const name = editing.name.trim();
    if (!name) return;
    setError('');
    let mac: number;
    try {
      mac = parseMac5(editing.macText);
    } catch {
      setError('gen5.invalidMac');
      return;
    }
    let profile: TrainerProfile5;
    try {
      const timer0Min = parseHexField(editing.timer0MinText, 0xffff);
      const timer0Max = parseHexField(editing.timer0MaxText, 0xffff);
      if (timer0Min !== null && timer0Max !== null && timer0Min > timer0Max) {
        throw new RangeError('hex');
      }
      profile = {
        id: editing.id,
        name,
        game: editing.game,
        language: editing.language,
        console: editing.console,
        mac,
        timer0Min,
        timer0Max,
        vcount: parseDecField(editing.vcountText, 0xffff),
        vframe: parseDecField(editing.vframeText, 0xffff),
        gxstat: parseDecField(editing.gxstatText, 0xffffffff),
      };
    } catch {
      setError('gen5.invalidHex');
      return;
    }
    const profiles = [...store.profiles];
    const index = profiles.findIndex(entry => entry.id === profile.id);
    if (index === -1) profiles.push(profile);
    else profiles[index] = profile;
    updateStore({ ...store, profiles, activeProfileId: profile.id });
    setEditing(null);
    setNotice('gen5.profileSaved');
  }

  const preset = editing ? GEN5_CONSOLE_PRESETS[editing.console] : null;

  return <div className="tool-workspace profiles-workspace">
    <div className="profile-header flex flex-wrap items-center justify-between gap-2">
      <h1 className="text-base font-bold">{t('ds.profiles')}</h1>
      <button type="button" className={primaryClass} onClick={() => { setError(''); setEditing(toEditModel(blankProfile())); }}>
        <Plus size={16} aria-hidden="true" />{t('profiles.newProfile')}
      </button>
    </div>
    {editing && <form className={`profile-editor ${cardClass}`} onSubmit={submit}>
      <label className={labelClass}><span>{t('profiles.name')}</span>
        <input className={fieldClass} maxLength={64} required value={editing.name}
          onChange={event => setEditing({ ...editing, name: event.target.value })} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className={labelClass}><span>{t('gen5.game')}</span>
          <select aria-label={t('gen5.game')} className={fieldClass} value={editing.game}
            onChange={event => setEditing({ ...editing, game: event.target.value as Gen5Game })}>
            <option value="black">{t('gen5.black')}</option>
            <option value="white">{t('gen5.white')}</option>
          </select>
        </label>
        <label className={labelClass}><span>{t('gen5.language')}</span>
          <select aria-label={t('gen5.language')} className={fieldClass} value={editing.language}
            onChange={event => setEditing({ ...editing, language: event.target.value as Gen5Language })}>
            {LANGUAGES.map(language => (
              <option key={language} value={language}>{language[0]!.toUpperCase() + language.slice(1)}</option>
            ))}
          </select>
        </label>
      </div>
      <fieldset className="space-y-1">
        <legend className="text-xs font-medium text-[var(--text-secondary)]">{t('gen5.console')}</legend>
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-zinc-800 bg-zinc-950 p-1" role="group" aria-label={t('gen5.console')}>
          {CONSOLES.map(console => (
            <button key={console} type="button" aria-pressed={editing.console === console}
              onClick={() => changeConsole(console)}
              className={`min-h-10 rounded-lg px-2 py-1.5 text-xs font-bold transition ${editing.console === console
                ? 'border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'text-zinc-400 hover:text-zinc-200'}`}>
              {t(`gen5.console${console === 'ds' ? 'Ds' : console === 'dsi' ? 'Dsi' : '3ds'}`)}
            </button>
          ))}
        </div>
        {preset && <p className="text-xs text-zinc-400">
          {t('gen5.presetNote', { second: preset.targetSecond, cal: preset.eonTimerCalibration })}
        </p>}
      </fieldset>
      <label className={labelClass}><span>{t('gen5.mac')}</span>
        <input className={`${fieldClass} font-mono`} value={editing.macText} maxLength={17}
          autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="00-00-00-00-00-00"
          onChange={event => setEditing({ ...editing, macText: event.target.value })} />
        <span className="text-[11px] text-zinc-500">{t('gen5.macHint')}</span>
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className={labelClass}><span>{t('gen5.timer0Min')}</span>
          <input className={`${fieldClass} font-mono`} value={editing.timer0MinText} maxLength={6}
            autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder={t('gen5.optional')}
            onChange={event => setEditing({ ...editing, timer0MinText: event.target.value })} />
        </label>
        <label className={labelClass}><span>{t('gen5.timer0Max')}</span>
          <input className={`${fieldClass} font-mono`} value={editing.timer0MaxText} maxLength={6}
            autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder={t('gen5.optional')}
            onChange={event => setEditing({ ...editing, timer0MaxText: event.target.value })} />
        </label>
        <label className={labelClass}><span>{t('gen5.vcount')}</span>
          <input className={fieldClass} inputMode="numeric" value={editing.vcountText}
            autoComplete="off" spellCheck={false} placeholder={t('gen5.optional')}
            onChange={event => setEditing({ ...editing, vcountText: event.target.value })} />
        </label>
        <label className={labelClass}><span>{t('gen5.vframe')}</span>
          <input className={fieldClass} inputMode="numeric" value={editing.vframeText}
            autoComplete="off" spellCheck={false} placeholder={t('gen5.optional')}
            onChange={event => setEditing({ ...editing, vframeText: event.target.value })} />
        </label>
        <label className={labelClass}><span>{t('gen5.gxstat')}</span>
          <input className={fieldClass} inputMode="numeric" value={editing.gxstatText}
            autoComplete="off" spellCheck={false} placeholder={t('gen5.optional')}
            onChange={event => setEditing({ ...editing, gxstatText: event.target.value })} />
        </label>
      </div>
      {error && <p role="alert" className="text-sm text-rose-300">{t(error)}</p>}
      <div className="flex gap-2">
        <button type="submit" className={primaryClass} disabled={!editing.name.trim()}>{t('app.save')}</button>
        <button type="button" className={buttonClass} onClick={() => setEditing(null)}>{t('app.cancel')}</button>
      </div>
    </form>}
    <div className="profile-list space-y-3"><ul className="space-y-2">
      {store.profiles.map(profile => {
        const missing = missingCalibration5(profile);
        return <li key={profile.id} className="profile-row">
          <button type="button" aria-pressed={profile.id === store.activeProfileId}
            onClick={() => updateStore({ ...store, activeProfileId: profile.id })}
            className="min-w-0 flex-1 rounded-xl px-2 py-1 text-left hover:bg-zinc-800">
            <span className="flex items-center gap-1.5 text-sm font-semibold">
              <span className={`shrink-0 rounded px-1 py-0.5 text-[10px] ${gameBadgeClass5(profile.game)}`}>{profile.game === 'black' ? 'B' : 'W'}</span>
              <span className="truncate">{profile.name}</span>
              {profile.id === store.activeProfileId && <span className="shrink-0 text-[11px] text-[var(--accent)]">{t('gen5.currentProfile')}</span>}
            </span>
            <span className="block truncate text-xs text-zinc-400">
              {t(`gen5.${profile.game}`)} · {t(`gen5.console${profile.console === 'ds' ? 'Ds' : profile.console === 'dsi' ? 'Dsi' : '3ds'}`)} · {formatMac5(profile.mac)}
            </span>
            <span className={`block truncate text-xs ${missing.length === 0 ? 'text-emerald-300' : 'text-amber-300'}`}>
              {missing.length === 0
                ? `${t('gen5.calibrated')} · Timer0 ${hexText(profile.timer0Min)}-${hexText(profile.timer0Max)}`
                : `${t('gen5.notCalibrated')} · ${t('gen5.missing', { fields: missing.map(f => FIELD_LABELS[f] ?? f).join(', ') })}`}
            </span>
          </button>
          <button type="button" className={buttonClass} aria-label={`${t('app.edit')} ${profile.name}`}
            onClick={() => { setError(''); setEditing(toEditModel(profile)); }}>{t('app.edit')}</button>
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
      {importError && <p role="alert" className="text-sm text-rose-300">{t('gen5.profileImportError')}</p>}
    </div>
    </div>
  </div>;
}
