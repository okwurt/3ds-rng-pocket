import {
  isFrlg3,
  type Gen3ButtonMode,
  type Gen3Game,
  type Gen3Profile,
  type Gen3Sound,
} from '../engine/gen3/profile3';
import type { Gen3Method } from '../engine/gen3/generate3';

const PROFILES_KEY = 'gen3_rng_profiles_v1';
const SESSION_KEY = 'gen3_rng_session_v1';

export interface TrainerProfile3 extends Gen3Profile {
  id: string;
  name: string;
}

export interface ProfileStore3 {
  generation: 3;
  version: 1;
  activeProfileId: string;
  profiles: TrainerProfile3[];
}

/** The Searcher page's form state (Phase 2). */
export interface SearcherSession3 {
  method: Gen3Method;
  ivMin: number[];
  ivMax: number[];
  /** Nature filter: -1 = any nature, else a nature index 0-24. */
  natureFilter: number;
  /** Hidden Power type filter: -1 = any type, else an index 0-15. */
  hiddenPowerType: number;
  shinyOnly: boolean;
  /** Inclusive seed range as hex text; defaults sweep all 2^32 states. */
  seedMin: string;
  seedMax: string;
}

export interface Session3 {
  version: 1;
  searcher: SearcherSession3;
}

export function defaultSearcherSession3(): SearcherSession3 {
  return {
    method: 'Method1',
    ivMin: [0, 0, 0, 0, 0, 0],
    ivMax: [31, 31, 31, 31, 31, 31],
    natureFilter: -1,
    hiddenPowerType: -1,
    shinyOnly: false,
    seedMin: '0',
    seedMax: 'FFFFFFFF',
  };
}

const GAMES: Gen3Game[] = ['ruby', 'sapphire', 'emerald', 'firered', 'leafgreen'];
const SOUNDS: Gen3Sound[] = ['mono', 'stereo'];
const BUTTON_MODES: Gen3ButtonMode[] = ['normal', 'help', 'lr'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isIntInRange(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max;
}

function isNullableInt(value: unknown, max: number): value is number | null {
  return value === null || isIntInRange(value, max);
}

function isGen3Profile(value: unknown): value is Gen3Profile {
  if (!isRecord(value)) return false;
  return (
    GAMES.includes(value.game as Gen3Game) &&
    isNullableInt(value.tid, 0xffff) &&
    isNullableInt(value.sid, 0xffff) &&
    (value.sound === null || SOUNDS.includes(value.sound as Gen3Sound)) &&
    (value.buttonMode === null || BUTTON_MODES.includes(value.buttonMode as Gen3ButtonMode)) &&
    typeof value.calibrated === 'boolean'
  );
}

export function createDefaultProfileStore3(): ProfileStore3 {
  const profile: TrainerProfile3 = {
    id: 'default-emerald',
    name: 'Pokémon Emerald',
    game: 'emerald',
    tid: null,
    sid: null,
    sound: null,
    buttonMode: null,
    calibrated: false,
  };
  return { generation: 3, version: 1, activeProfileId: profile.id, profiles: [profile] };
}

export function importProfiles3Json(json: string): ProfileStore3 {
  const data: unknown = JSON.parse(json);
  if (!isRecord(data) || data.generation !== 3) throw new Error('Expected a Gen 3 profile file.');
  if (data.version !== 1) throw new Error('Unsupported Gen 3 profile version.');
  if (!Array.isArray(data.profiles) || data.profiles.length === 0) {
    throw new Error('No Gen 3 profiles found.');
  }

  const ids = new Set<string>();
  const profiles = data.profiles.map((raw: unknown): TrainerProfile3 => {
    if (
      !isRecord(raw) ||
      typeof raw.id !== 'string' ||
      !raw.id.trim() ||
      ids.has(raw.id) ||
      typeof raw.name !== 'string' ||
      !raw.name.trim() ||
      !isGen3Profile(raw)
    ) {
      throw new Error('Invalid Gen 3 trainer profile.');
    }
    ids.add(raw.id);
    const game = raw.game as Gen3Game;
    return {
      id: raw.id,
      name: raw.name.trim(),
      game,
      tid: raw.tid as number | null,
      sid: raw.sid as number | null,
      // The FRLG settings are meaningless on RSE cartridges; keep them
      // null there so a hand-edited file cannot smuggle them in.
      sound: isFrlg3(game) ? (raw.sound as Gen3Sound | null) : null,
      buttonMode: isFrlg3(game) ? (raw.buttonMode as Gen3ButtonMode | null) : null,
      calibrated: raw.calibrated as boolean,
    };
  });
  const activeProfileId =
    typeof data.activeProfileId === 'string' && ids.has(data.activeProfileId)
      ? data.activeProfileId
      : profiles[0]!.id;
  return { generation: 3, version: 1, activeProfileId, profiles };
}

export function exportProfiles3Json(store: ProfileStore3): string {
  return JSON.stringify(store, null, 2);
}

export function loadProfileStore3(): ProfileStore3 {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    if (raw !== null) return importProfiles3Json(raw);
  } catch {
    // An invalid or unavailable store falls back to a fresh profile.
  }
  return createDefaultProfileStore3();
}

export function saveProfileStore3(store: ProfileStore3): void {
  localStorage.setItem(PROFILES_KEY, JSON.stringify(store));
}

const METHODS3: Gen3Method[] = ['Method1', 'Method2', 'Method4', 'Method1Reverse'];

function sanitizeSearcherSession3(raw: unknown): SearcherSession3 {
  const d = defaultSearcherSession3();
  if (!isRecord(raw)) return d;
  const intIn = (v: unknown, min: number, max: number, fallback: number) =>
    typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : fallback;
  const ivRow = (v: unknown, fallback: number[]) =>
    Array.isArray(v) && v.length === 6
      ? v.map((entry, i) => intIn(entry, 0, 31, fallback[i]!))
      : [...fallback];
  const hexText = (v: unknown, fallback: string) =>
    typeof v === 'string' && /^[0-9a-fA-F]{1,8}$/.test(v.trim()) ? v.trim().toUpperCase() : fallback;
  return {
    method: METHODS3.includes(raw.method as Gen3Method) ? (raw.method as Gen3Method) : d.method,
    ivMin: ivRow(raw.ivMin, d.ivMin),
    ivMax: ivRow(raw.ivMax, d.ivMax),
    natureFilter: intIn(raw.natureFilter, -1, 24, d.natureFilter),
    hiddenPowerType: intIn(raw.hiddenPowerType, -1, 15, d.hiddenPowerType),
    shinyOnly: typeof raw.shinyOnly === 'boolean' ? raw.shinyOnly : d.shinyOnly,
    seedMin: hexText(raw.seedMin, d.seedMin),
    seedMax: hexText(raw.seedMax, d.seedMax),
  };
}

export function loadSession3(): Session3 {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    const session: unknown = raw === null ? null : JSON.parse(raw);
    if (isRecord(session) && session.version === 1) {
      return { version: 1, searcher: sanitizeSearcherSession3(session.searcher) };
    }
  } catch {
    // An invalid or unavailable session falls back to the default record.
  }
  return { version: 1, searcher: defaultSearcherSession3() };
}

export function saveSession3(session: Session3): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}
