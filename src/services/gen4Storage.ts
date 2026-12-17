import {
  type Gen4Console,
  type Gen4Game,
  type Gen4Profile,
} from '../engine/gen4/profile4';

const PROFILES_KEY = 'gen4_rng_profiles_v1';
const SESSION_KEY = 'gen4_rng_session_v1';

export interface TrainerProfile4 extends Gen4Profile {
  id: string;
  name: string;
}

export interface ProfileStore4 {
  generation: 4;
  version: 1;
  activeProfileId: string;
  profiles: TrainerProfile4[];
}

/**
 * No Gen 4 tool keeps session state yet (the Stationary searcher is a
 * later phase). The record reserves the key and its version so that
 * phase extends it instead of replacing it.
 */
export interface Session4 {
  version: 1;
}

const GAMES: Gen4Game[] = ['diamond', 'pearl', 'platinum', 'heartgold', 'soulsilver'];
const CONSOLES: Gen4Console[] = ['dslite', 'dsi', '3ds'];
const MAX_DELAY = 0x7fffffff;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isIntInRange(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max;
}

function isNullableInt(value: unknown, max: number): value is number | null {
  return value === null || isIntInRange(value, max);
}

function isGen4Profile(value: unknown): value is Gen4Profile {
  if (!isRecord(value)) return false;
  return (
    GAMES.includes(value.game as Gen4Game) &&
    CONSOLES.includes(value.console as Gen4Console) &&
    isNullableInt(value.delayMin, MAX_DELAY) &&
    isNullableInt(value.delayMax, MAX_DELAY) &&
    isNullableInt(value.targetSecond, 59) &&
    typeof value.calibrated === 'boolean'
  );
}

export function createDefaultProfileStore4(): ProfileStore4 {
  const profile: TrainerProfile4 = {
    id: 'default-platinum',
    name: 'Pokémon Platinum',
    game: 'platinum',
    console: 'dslite',
    delayMin: null,
    delayMax: null,
    targetSecond: null,
    calibrated: false,
  };
  return { generation: 4, version: 1, activeProfileId: profile.id, profiles: [profile] };
}

export function importProfiles4Json(json: string): ProfileStore4 {
  const data: unknown = JSON.parse(json);
  if (!isRecord(data) || data.generation !== 4) throw new Error('Expected a Gen 4 profile file.');
  if (data.version !== 1) throw new Error('Unsupported Gen 4 profile version.');
  if (!Array.isArray(data.profiles) || data.profiles.length === 0) {
    throw new Error('No Gen 4 profiles found.');
  }

  const ids = new Set<string>();
  const profiles = data.profiles.map((raw: unknown): TrainerProfile4 => {
    if (
      !isRecord(raw) ||
      typeof raw.id !== 'string' ||
      !raw.id.trim() ||
      ids.has(raw.id) ||
      typeof raw.name !== 'string' ||
      !raw.name.trim() ||
      !isGen4Profile(raw)
    ) {
      throw new Error('Invalid Gen 4 trainer profile.');
    }
    ids.add(raw.id);
    return {
      id: raw.id,
      name: raw.name.trim(),
      game: raw.game as Gen4Game,
      console: raw.console as Gen4Console,
      delayMin: raw.delayMin as number | null,
      delayMax: raw.delayMax as number | null,
      targetSecond: raw.targetSecond as number | null,
      calibrated: raw.calibrated as boolean,
    };
  });
  const activeProfileId =
    typeof data.activeProfileId === 'string' && ids.has(data.activeProfileId)
      ? data.activeProfileId
      : profiles[0]!.id;
  return { generation: 4, version: 1, activeProfileId, profiles };
}

export function exportProfiles4Json(store: ProfileStore4): string {
  return JSON.stringify(store, null, 2);
}

export function loadProfileStore4(): ProfileStore4 {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    if (raw !== null) return importProfiles4Json(raw);
  } catch {
    // An invalid or unavailable store falls back to a fresh profile.
  }
  return createDefaultProfileStore4();
}

export function saveProfileStore4(store: ProfileStore4): void {
  localStorage.setItem(PROFILES_KEY, JSON.stringify(store));
}

export function loadSession4(): Session4 {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    const session: unknown = raw === null ? null : JSON.parse(raw);
    if (isRecord(session) && session.version === 1) return { version: 1 };
  } catch {
    // An invalid or unavailable session falls back to the empty record.
  }
  return { version: 1 };
}

export function saveSession4(session: Session4): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}
