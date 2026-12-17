/**
 * Gen 5 (Black / White) profile: the console + cartridge parameters that
 * feed seed construction. Ported from the house-verified Python reference
 * (gen5-id-search), which was validated against PokeFinder's published
 * test vectors. BW2 is out of scope for this module.
 */

export type Gen5Game = 'black' | 'white';

export type Gen5Language =
  | 'english'
  | 'japanese'
  | 'german'
  | 'spanish'
  | 'french'
  | 'italian'
  | 'korean';

export type Gen5Console = 'ds' | 'dsi' | '3ds';

export interface Gen5Profile {
  game: Gen5Game;
  language: Gen5Language;
  console: Gen5Console;
  /** 48-bit MAC address as a plain number (exact: < 2^48). */
  mac: number;
  /** Calibrated Timer0 window; null until the profile is calibrated. */
  timer0Min: number | null;
  timer0Max: number | null;
  vcount: number | null;
  vframe: number | null;
  gxstat: number | null;
}

export interface Gen5ConsolePreset {
  console: Gen5Console;
  /** Default VFrame for the console family (calibration replaces it). */
  vframe: number;
  /** EonTimer target second used when calibrating on this console. */
  targetSecond: number;
  /** EonTimer starting calibration value for this console family. */
  eonTimerCalibration: number;
}

/**
 * Console-toggle presets: flipping the console swaps the parameter
 * defaults and the calibration starting point, because the same cart
 * calibrates differently on each console family.
 */
export const GEN5_CONSOLE_PRESETS: Record<Gen5Console, Gen5ConsolePreset> = {
  ds: { console: 'ds', vframe: 6, targetSecond: 20, eonTimerCalibration: -95 },
  dsi: { console: 'dsi', vframe: 8, targetSecond: 20, eonTimerCalibration: -95 },
  '3ds': { console: '3ds', vframe: 8, targetSecond: 40, eonTimerCalibration: -424 },
};

/**
 * Switch a profile to another console family. The console-specific
 * calibration (Timer0 window, VCount) does not transfer across consoles,
 * so it is cleared; VFrame falls back to the console preset until the
 * profile is recalibrated.
 */
export function withConsole5(profile: Gen5Profile, console: Gen5Console): Gen5Profile {
  return {
    ...profile,
    console,
    timer0Min: null,
    timer0Max: null,
    vcount: null,
    vframe: GEN5_CONSOLE_PRESETS[console].vframe,
  };
}

/** Parse a MAC address from "E0-E7-51-EC-2F-7B", "E0:E7:...", hex, or a number. */
export function parseMac5(raw: string | number): number {
  if (typeof raw === 'number') {
    if (!Number.isSafeInteger(raw) || raw < 0 || raw > 0xffffffffffff) {
      throw new RangeError(`Invalid MAC address: ${raw}`);
    }
    return raw;
  }
  const cleaned = raw.trim().replace(/^0x/i, '').replace(/[-: ]/g, '');
  if (!/^[0-9a-fA-F]{1,12}$/.test(cleaned)) {
    throw new RangeError(`Invalid MAC address: ${raw}`);
  }
  return Number.parseInt(cleaned, 16);
}

export function normalizeConsole5(raw: string): Gen5Console {
  const s = raw.trim().toLowerCase();
  if (s.includes('3ds')) return '3ds';
  if (s.includes('dsi')) return 'dsi';
  if (s.includes('ds')) return 'ds';
  throw new RangeError(`Unknown Gen 5 console: ${raw} (expected ds / dsi / 3ds)`);
}

const LANGUAGE_ALIASES: Record<string, Gen5Language> = {
  english: 'english', eng: 'english',
  japanese: 'japanese', jpn: 'japanese',
  german: 'german', deu: 'german', ger: 'german',
  spanish: 'spanish', spa: 'spanish', esp: 'spanish',
  french: 'french', fre: 'french', fra: 'french',
  italian: 'italian', ita: 'italian',
  korean: 'korean', kor: 'korean',
};

export function normalizeLanguage5(raw: string): Gen5Language {
  const language = LANGUAGE_ALIASES[raw.trim().toLowerCase()];
  if (!language) throw new RangeError(`Unknown Gen 5 language: ${raw}`);
  return language;
}

export function bswap32(x: number): number {
  const v = x >>> 0;
  return (
    ((v & 0xff) << 24) |
    ((v & 0xff00) << 8) |
    ((v >>> 8) & 0xff00) |
    ((v >>> 24) & 0xff)
  ) >>> 0;
}

/** Nazo block for a base value: [n, n+0xFC, n+0xFC, n+0x148, n+0x148], each byteswapped. */
export function nazoBw(base: number): readonly number[] {
  return [
    bswap32(base),
    bswap32(base + 0xfc),
    bswap32(base + 0xfc),
    bswap32(base + 0x148),
    bswap32(base + 0x148),
  ];
}

/** (language, game) -> (DS base, DSi base). The DSi table also serves 3DS. */
const NAZO_BASE: Record<string, readonly [number, number]> = {
  'english/black': [0x022160b0, 0x02760190],
  'english/white': [0x022160d0, 0x027601b0],
  'japanese/black': [0x02215f10, 0x02761150],
  'japanese/white': [0x02215f30, 0x02761150],
  'german/black': [0x02215ff0, 0x027602f0],
  'german/white': [0x02216010, 0x027602f0],
  'spanish/black': [0x02216070, 0x027601f0],
  'spanish/white': [0x02216070, 0x027601f0],
  'french/black': [0x02216030, 0x02760230],
  'french/white': [0x02216050, 0x02760250],
  'italian/black': [0x02215fb0, 0x027601d0],
  'italian/white': [0x02215fd0, 0x027601d0],
  'korean/black': [0x022167b0, 0x02761150],
  'korean/white': [0x022167b0, 0x02761150],
};

/** The five nazo words for a profile (DS table on DS, DSi table on DSi/3DS). */
export function nazoForProfile5(profile: Gen5Profile): readonly number[] {
  const entry = NAZO_BASE[`${profile.language}/${profile.game}`];
  if (!entry) throw new RangeError(`No nazo table for ${profile.language}/${profile.game}`);
  return nazoBw(profile.console === 'ds' ? entry[0] : entry[1]);
}

const CALIBRATION_FIELDS = ['timer0Min', 'timer0Max', 'vcount', 'vframe', 'gxstat'] as const;

/** Names of the calibration fields still missing from a profile. */
export function missingCalibration5(profile: Gen5Profile): string[] {
  const missing: string[] = CALIBRATION_FIELDS.filter((f) => profile[f] === null);
  if (!Number.isSafeInteger(profile.mac) || profile.mac < 0) missing.push('mac');
  return missing;
}

export function isCalibrated5(profile: Gen5Profile): boolean {
  return missingCalibration5(profile).length === 0;
}
