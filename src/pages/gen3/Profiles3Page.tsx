import { useRef, useState, type FormEvent } from 'react';
import { Download, Plus, Upload } from 'lucide-react';
import {
  isCalibrated3,
  isFrlg3,
  missingCalibration3,
  type Gen3ButtonMode,
  type Gen3Game,
  type Gen3Sound,
} from '../../engine/gen3/profile3';
import {
  exportProfiles3Json,
  importProfiles3Json,
  type ProfileStore3,
  type TrainerProfile3,
} from '../../services/gen3Storage';
import { useApp } from '../../store/AppContext';
import { buttonClass, cardClass, fieldClass, labelClass, primaryClass } from '../gen6/fields';
import { gameBadgeClass3 } from './Gen3Shell';

const GAMES: Gen3Game[] = ['ruby', 'sapphire', 'emerald', 'firered', 'leafgreen'];

const FIELD_LABELS: Record<string, string> = {
  tid: 'TID',
  sid: 'SID',
  sound: 'Sound',
  buttonMode: 'Button mode',
};

interface EditModel {
  id: string;
  name: string;
  game: Gen3Game;
  tidText: string;
  sidText: string;
  sound: Gen3Sound | '';
  buttonMode: Gen3ButtonMode | '';
  calibrated: boolean;
  isNew: boolean;
}

function decText(value: number | null): string {
  return value === null ? '' : String(value);
}

function toEditModel(profile: TrainerProfile3, isNew = false): EditModel {
  return {
    id: profile.id,
    name: profile.name,
    game: profile.game,
    tidText: decText(profile.tid),
    sidText: decText(profile.sid),
    sound: profile.sound ?? '',
    buttonMode: profile.buttonMode ?? '',
    calibrated: profile.calibrated,
    isNew,
  };
}

function blankProfile(): TrainerProfile3 {
  return {
    id: crypto.randomUUID(),
    name: '',
    game: 'emerald',
    tid: null,
    sid: null,
    sound: null,
    buttonMode: null,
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

export function Profiles3Page({ store, updateStore }: {
  store: ProfileStore3;
  updateStore: (store: ProfileStore3) => void;
}) {
  const { i18n } = useApp();
  const { t } = i18n;
  const [editing, setEditing] = useState<EditModel | null>(null);
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState<'' | 'gen3.profileSaved' | 'gen3.profileImported'>('');
  const [importError, setImportError] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  function exportFile() {
    const url = URL.createObjectURL(new Blob([exportProfiles3Json(store)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'gen3_rng_profiles.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  async function importFile(file: File) {
    setNotice('');
    setImportError(false);
    try {
      updateStore(importProfiles3Json(await file.text()));
      setEditing(null);
      setNotice('gen3.profileImported');
    } catch {
      setImportError(true);
    }
  }

  function changeGame(game: Gen3Game) {
    if (!editing) return;
    // The FRLG settings only exist on FireRed/LeafGreen; leaving FRLG
    // drops them, and the confirmation never survives a game switch.
    setEditing({
      ...editing,
      game,
      sound: isFrlg3(game) ? editing.sound : '',
      buttonMode: isFrlg3(game) ? editing.buttonMode : '',
      calibrated: false,
    });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    const name = editing.name.trim();
    if (!name) return;
    setError(false);
    let profile: TrainerProfile3;
    try {
      profile = {
        id: editing.id,
        name,
        game: editing.game,
        tid: parseDecField(editing.tidText, 0xffff),
        sid: parseDecField(editing.sidText, 0xffff),
        sound: isFrlg3(editing.game) && editing.sound !== '' ? editing.sound : null,
        buttonMode: isFrlg3(editing.game) && editing.buttonMode !== '' ? editing.buttonMode : null,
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
    setNotice('gen3.profileSaved');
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

  const frlg = editing ? isFrlg3(editing.game) : false;

  return <div className="tool-workspace profiles-workspace">
    <div className="profile-header flex flex-wrap items-center justify-between gap-2">
      <h1 className="text-base font-bold">{t('gen3.profiles')}</h1>
      <button type="button" className={primaryClass} onClick={() => { setError(false); setEditing(toEditModel(blankProfile(), true)); }}>
        <Plus size={16} aria-hidden="true" />{t('profiles.newProfile')}
      </button>
    </div>
    {editing && <form className={`profile-editor ${cardClass}`} onSubmit={submit}>
      <label className={labelClass}><span>{t('profiles.name')}</span>
        <input className={fieldClass} maxLength={64} required value={editing.name}
          onChange={event => setEditing({ ...editing, name: event.target.value })} />
      </label>
      <label className={labelClass}><span>{t('gen3.game')}</span>
        <select aria-label={t('gen3.game')} className={fieldClass} value={editing.game}
          onChange={event => changeGame(event.target.value as Gen3Game)}>
          {GAMES.map(game => (
            <option key={game} value={game}>{t(`gen3.${game}`)}</option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className={labelClass}><span>{t('gen3.tid')}</span>
          <input className={fieldClass} inputMode="numeric" value={editing.tidText}
            autoComplete="off" spellCheck={false} placeholder={t('gen3.optional')}
            onChange={event => setEditing({ ...editing, tidText: event.target.value })} />
        </label>
        <label className={labelClass}><span>{t('gen3.sid')}</span>
          <input className={fieldClass} inputMode="numeric" value={editing.sidText}
            autoComplete="off" spellCheck={false} placeholder={t('gen3.optional')}
            onChange={event => setEditing({ ...editing, sidText: event.target.value })} />
        </label>
      </div>
      {frlg && <div className="grid grid-cols-2 gap-2">
        <label className={labelClass}><span>{t('gen3.sound')}</span>
          <select aria-label={t('gen3.sound')} className={fieldClass} value={editing.sound}
            onChange={event => setEditing({ ...editing, sound: event.target.value as Gen3Sound | '' })}>
            <option value="">{t('gen3.optional')}</option>
            <option value="mono">{t('gen3.soundMono')}</option>
            <option value="stereo">{t('gen3.soundStereo')}</option>
          </select>
        </label>
        <label className={labelClass}><span>{t('gen3.buttonMode')}</span>
          <select aria-label={t('gen3.buttonMode')} className={fieldClass} value={editing.buttonMode}
            onChange={event => setEditing({ ...editing, buttonMode: event.target.value as Gen3ButtonMode | '' })}>
            <option value="">{t('gen3.optional')}</option>
            <option value="normal">{t('gen3.buttonNormal')}</option>
            <option value="help">{t('gen3.buttonHelp')}</option>
            <option value="lr">{t('gen3.buttonLr')}</option>
          </select>
        </label>
      </div>}
      <label className="flex min-h-11 items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
        <input type="checkbox" className="size-4" checked={editing.calibrated}
          onChange={event => setEditing({ ...editing, calibrated: event.target.checked })} />
        <span>{t('gen3.confirmed')}</span>
      </label>
      {error && <p role="alert" className="text-sm text-rose-300">{t('gen3.invalidId')}</p>}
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
        const missing = missingCalibration3(profile);
        const calibrated = isCalibrated3(profile);
        return <li key={profile.id} className="profile-row">
          <button type="button" aria-pressed={profile.id === store.activeProfileId}
            onClick={() => updateStore({ ...store, activeProfileId: profile.id })}
            className="min-w-0 flex-1 rounded px-2 py-1 text-left hover:bg-[var(--bg-elevated)]">
            <span className="flex items-center gap-1.5 text-sm font-semibold">
              <span className={`shrink-0 rounded px-1 py-0.5 text-[10px] ${gameBadgeClass3(profile.game)}`}>
                {profile.game === 'ruby' ? 'R' : profile.game === 'sapphire' ? 'S' : profile.game === 'emerald' ? 'E' : profile.game === 'firered' ? 'FR' : 'LG'}
              </span>
              <span className="truncate">{profile.name}</span>
              {profile.id === store.activeProfileId && <span className="shrink-0 text-[11px] text-[var(--accent)]">{t('gen3.currentProfile')}</span>}
            </span>
            <span className="block truncate text-xs text-zinc-400">
              {t(`gen3.${profile.game}`)}
              {profile.tid !== null && ` · TID ${profile.tid}`}
              {profile.sid !== null && ` · SID ${profile.sid}`}
            </span>
            <span className={`block truncate text-xs ${calibrated ? 'text-emerald-300' : 'text-amber-300'}`}>
              {calibrated
                ? t('gen3.calibrated')
                : missing.length > 0
                  ? `${t('gen3.notCalibrated')} · ${t('gen3.missing', { fields: missing.map(f => FIELD_LABELS[f] ?? f).join(', ') })}`
                  : `${t('gen3.notCalibrated')} · ${t('gen3.unconfirmed')}`}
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
      {importError && <p role="alert" className="text-sm text-rose-300">{t('gen3.profileImportError')}</p>}
    </div>
    </div>
  </div>;
}
