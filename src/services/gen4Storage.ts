import {
  type Gen4Console,
  type Gen4Game,
  type Gen4Profile,
} from '../engine/gen4/profile4';
import { STATIONARY_TEMPLATES4, type Gen4Method } from '../engine/gen4/stationary4';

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

/** The Stationary page's form state (Phase 2). */
export interface StationarySession4 {
  /** TID/SID text as typed; the Gen 4 profile carries no ID pair, so
   * the search's shiny checks key off these. */
  tid: string;
  sid: string;
  method: Gen4Method;
  leadKind: 'none' | 'synchronize' | 'cuteCharmF' | 'cuteCharmM';
  /** Nature index the Synchronize lead forces (0-24). */
  syncNature: number;
  /** Index into STATIONARY_TEMPLATES4. */
  templateIndex: number;
  ivMin: number[];
  ivMax: number[];
  /** Nature filter: -1 = any nature, else a nature index 0-24. */
  natureFilter: number;
  shinyOnly: boolean;
  /** Ability filter: -1 = either slot, else the PID & 1 bit. */
  abilityBit: number;
  yearMin: number;
  yearMax: number;
  minAdvances: number;
  maxAdvances: number;
  /** Restrict hits to the profile's target second. */
  useTargetSecond: boolean;
}

export interface Session4 {
  version: 1;
  stationary: StationarySession4;
}

export function defaultStationarySession4(): StationarySession4 {
  const year = new Date().getFullYear();
  return {
    tid: '',
    sid: '',
    method: 'MethodJ',
    leadKind: 'none',
    syncNature: 0,
    templateIndex: 0,
    ivMin: [0, 0, 0, 0, 0, 0],
    ivMax: [31, 31, 31, 31, 31, 31],
    natureFilter: -1,
    shinyOnly: false,
    abilityBit: -1,
    yearMin: year,
    yearMax: year,
    minAdvances: 0,
    maxAdvances: 100,
    useTargetSecond: true,
  };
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

const METHODS4: Gen4Method[] = ['Method1', 'MethodJ', 'MethodK'];
const LEAD_KINDS4 = ['none', 'synchronize', 'cuteCharmF', 'cuteCharmM'] as const;

function sanitizeStationarySession4(raw: unknown): StationarySession4 {
  const d = defaultStationarySession4();
  if (!isRecord(raw)) return d;
  const text = (v: unknown) =>
    typeof v === 'string' ? v.replace(/[^0-9]/g, '').slice(0, 5) : '';
  const intIn = (v: unknown, min: number, max: number, fallback: number) =>
    typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : fallback;
  const ivRow = (v: unknown, fallback: number[]) =>
    Array.isArray(v) && v.length === 6
      ? v.map((entry, i) => intIn(entry, 0, 31, fallback[i]!))
      : [...fallback];
  return {
    tid: text(raw.tid),
    sid: text(raw.sid),
    method: METHODS4.includes(raw.method as Gen4Method) ? (raw.method as Gen4Method) : d.method,
    leadKind: LEAD_KINDS4.includes(raw.leadKind as (typeof LEAD_KINDS4)[number])
      ? (raw.leadKind as StationarySession4['leadKind'])
      : d.leadKind,
    syncNature: intIn(raw.syncNature, 0, 24, d.syncNature),
    templateIndex: intIn(raw.templateIndex, 0, STATIONARY_TEMPLATES4.length - 1, d.templateIndex),
    ivMin: ivRow(raw.ivMin, d.ivMin),
    ivMax: ivRow(raw.ivMax, d.ivMax),
    natureFilter: intIn(raw.natureFilter, -1, 24, d.natureFilter),
    shinyOnly: typeof raw.shinyOnly === 'boolean' ? raw.shinyOnly : d.shinyOnly,
    abilityBit: intIn(raw.abilityBit, -1, 1, d.abilityBit),
    yearMin: intIn(raw.yearMin, 2000, 2099, d.yearMin),
    yearMax: intIn(raw.yearMax, 2000, 2099, d.yearMax),
    minAdvances: intIn(raw.minAdvances, 0, 100000, d.minAdvances),
    maxAdvances: intIn(raw.maxAdvances, 0, 100000, d.maxAdvances),
    useTargetSecond:
      typeof raw.useTargetSecond === 'boolean' ? raw.useTargetSecond : d.useTargetSecond,
  };
}

export function loadSession4(): Session4 {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    const session: unknown = raw === null ? null : JSON.parse(raw);
    if (isRecord(session) && session.version === 1) {
      return { version: 1, stationary: sanitizeStationarySession4(session.stationary) };
    }
  } catch {
    // An invalid or unavailable session falls back to the default record.
  }
  return { version: 1, stationary: defaultStationarySession4() };
}

export function saveSession4(session: Session4): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}
