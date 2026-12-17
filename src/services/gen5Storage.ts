import {
  GEN5_CONSOLE_PRESETS,
  normalizeConsole5,
  normalizeLanguage5,
  type Gen5Profile,
} from '../engine/gen5/profile5';

const PROFILES_KEY = 'gen5_rng_profiles_v1';
const SESSION_KEY = 'gen5_rng_session_v1';

export interface TrainerProfile5 extends Gen5Profile {
  id: string;
  name: string;
}

export interface ProfileStore5 {
  generation: 5;
  version: 1;
  activeProfileId: string;
  profiles: TrainerProfile5[];
}

export interface IdSearchSession5 {
  targetTid: string;
  targetSid: string;
  startDate: string;
  endDate: string;
  keypressCounts: number[];
  skipLr: boolean;
  maxAdvances: number;
}

export interface Session5 {
  idSearch: IdSearchSession5;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isIntInRange(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max;
}

function isNullableInt(value: unknown, max: number): value is number | null {
  return value === null || isIntInRange(value, max);
}

function isGen5Profile(value: unknown): value is Gen5Profile {
  if (!isRecord(value)) return false;
  try {
    normalizeLanguage5(String(value.language));
    normalizeConsole5(String(value.console));
  } catch {
    return false;
  }
  return (
    (value.game === 'black' || value.game === 'white') &&
    isIntInRange(value.mac, 0xffffffffffff) &&
    isNullableInt(value.timer0Min, 0xffff) &&
    isNullableInt(value.timer0Max, 0xffff) &&
    isNullableInt(value.vcount, 0xffff) &&
    isNullableInt(value.vframe, 0xffff) &&
    isNullableInt(value.gxstat, 0xffffffff)
  );
}

export function createDefaultProfileStore5(): ProfileStore5 {
  const profile: TrainerProfile5 = {
    id: 'default-black',
    name: 'Pokémon Black',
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
  return { generation: 5, version: 1, activeProfileId: profile.id, profiles: [profile] };
}

export function importProfiles5Json(json: string): ProfileStore5 {
  const data: unknown = JSON.parse(json);
  if (!isRecord(data) || data.generation !== 5) throw new Error('Expected a Gen 5 profile file.');
  if (data.version !== 1) throw new Error('Unsupported Gen 5 profile version.');
  if (!Array.isArray(data.profiles) || data.profiles.length === 0) {
    throw new Error('No Gen 5 profiles found.');
  }

  const ids = new Set<string>();
  const profiles = data.profiles.map((raw: unknown): TrainerProfile5 => {
    if (
      !isRecord(raw) ||
      typeof raw.id !== 'string' ||
      !raw.id.trim() ||
      ids.has(raw.id) ||
      typeof raw.name !== 'string' ||
      !raw.name.trim() ||
      !isGen5Profile(raw)
    ) {
      throw new Error('Invalid Gen 5 trainer profile.');
    }
    ids.add(raw.id);
    return {
      id: raw.id,
      name: raw.name.trim(),
      game: raw.game as Gen5Profile['game'],
      language: normalizeLanguage5(String(raw.language)),
      console: normalizeConsole5(String(raw.console)),
      mac: raw.mac as number,
      timer0Min: raw.timer0Min as number | null,
      timer0Max: raw.timer0Max as number | null,
      vcount: raw.vcount as number | null,
      vframe: raw.vframe as number | null,
      gxstat: raw.gxstat as number | null,
    };
  });
  const activeProfileId =
    typeof data.activeProfileId === 'string' && ids.has(data.activeProfileId)
      ? data.activeProfileId
      : profiles[0]!.id;
  return { generation: 5, version: 1, activeProfileId, profiles };
}

export function exportProfiles5Json(store: ProfileStore5): string {
  return JSON.stringify(store, null, 2);
}

export function loadProfileStore5(): ProfileStore5 {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    if (raw !== null) return importProfiles5Json(raw);
  } catch {
    // An invalid or unavailable store falls back to a fresh profile.
  }
  return createDefaultProfileStore5();
}

export function saveProfileStore5(store: ProfileStore5): void {
  localStorage.setItem(PROFILES_KEY, JSON.stringify(store));
}

function todayIso(): string {
  const now = new Date();
  const pad = (v: number) => String(v).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const defaultSession: Session5 = {
  idSearch: {
    targetTid: '',
    targetSid: '',
    startDate: todayIso(),
    endDate: todayIso(),
    keypressCounts: [0, 1, 2, 3],
    skipLr: false,
    maxAdvances: 0,
  },
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function loadSession5(): Session5 {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    const session: unknown = raw === null ? null : JSON.parse(raw);
    if (isRecord(session) && isRecord(session.idSearch)) {
      const s = session.idSearch;
      const text = (v: unknown) => (typeof v === 'string' ? v : '');
      const date = (v: unknown, fallback: string) =>
        typeof v === 'string' && ISO_DATE.test(v) ? v : fallback;
      const counts = Array.isArray(s.keypressCounts)
        ? [...new Set(s.keypressCounts.filter((c): c is number => isIntInRange(c, 12)))]
        : [];
      return {
        idSearch: {
          targetTid: text(s.targetTid).replace(/[^0-9]/g, '').slice(0, 5),
          targetSid: text(s.targetSid).replace(/[^0-9]/g, '').slice(0, 5),
          startDate: date(s.startDate, defaultSession.idSearch.startDate),
          endDate: date(s.endDate, defaultSession.idSearch.endDate),
          keypressCounts: counts.length > 0 ? counts : [...defaultSession.idSearch.keypressCounts],
          skipLr: typeof s.skipLr === 'boolean' ? s.skipLr : false,
          maxAdvances: isIntInRange(s.maxAdvances, 20) ? s.maxAdvances : 0,
        },
      };
    }
  } catch {
    // An invalid or unavailable session falls back to the initial fields.
  }
  return { idSearch: { ...defaultSession.idSearch } };
}

export function saveSession5(session: Session5): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

/** Format a MAC address as uppercase hyphen-separated hex. */
export function formatMac5(mac: number): string {
  return mac
    .toString(16)
    .toUpperCase()
    .padStart(12, '0')
    .replace(/(.{2})(?=.)/g, '$1-');
}
