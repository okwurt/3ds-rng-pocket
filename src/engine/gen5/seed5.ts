/**
 * Gen 5 seed construction: profile + Timer0 + keypress combo + date/time
 * -> 64-bit seed, via the SHA-1 message layout the games hash at boot.
 * Ported from the house-verified Python reference; validated against
 * PokeFinder's published sha1.json vectors (BW1 entries).
 */
import { lcgNext } from './bwrng';
import { bswap32, nazoForProfile5, type Gen5Profile } from './profile5';
import { sha1DigestWords } from './sha1';

/** Button bit order: R, L, X, Y, A, B, Select, Start, Right, Left, Up, Down. */
export const BUTTON_NAMES = [
  'R', 'L', 'X', 'Y', 'A', 'B', 'Select', 'Start',
  'Right', 'Left', 'Up', 'Down',
] as const;

const BUTTON_VALUES = [
  0x10000, 0x20000, 0x40000, 0x80000,
  0x1000000, 0x2000000, 0x4000000, 0x8000000,
  0x10000000, 0x20000000, 0x40000000, 0x80000000,
] as const;

export const KEYPRESS_BASE = 0xff2f0000;

const BUTTON_BIT: Record<string, number> = Object.fromEntries(
  BUTTON_NAMES.map((name, i) => [name, i]),
);

/** Encoded keypress word for a held-button bitmask. */
export function keypressValue(bits: number): number {
  let value = KEYPRESS_BASE;
  for (let i = 0; i < 12; i++) {
    if ((bits >>> i) & 1) value -= BUTTON_VALUES[i]!;
  }
  return value >>> 0;
}

export function keypressNames(bits: number): string[] {
  return BUTTON_NAMES.filter((_, i) => ((bits >>> i) & 1) === 1);
}

function keypressValid(bits: number, skipLr: boolean): boolean {
  if (skipLr && (bits & 0b11) !== 0) return false; // L or R held
  const held = (name: string) => ((bits >>> BUTTON_BIT[name]!) & 1) === 1;
  if (held('Up') && held('Down')) return false;
  if (held('Left') && held('Right')) return false;
  if (held('L') && held('R') && held('Select') && held('Start')) return false;
  return true;
}

export interface KeypressCombo {
  bits: number;
  value: number;
}

/**
 * All keypress combos whose held-button count is in `counts`, in
 * ascending-bitmask order (the order PokeFinder enumerates them).
 */
export function getKeypresses(
  counts: Iterable<number>,
  skipLr = false,
): KeypressCombo[] {
  const wanted = new Set(counts);
  const combos: KeypressCombo[] = [];
  for (let bits = 0; bits < 0x1000; bits++) {
    let count = 0;
    for (let i = 0; i < 12; i++) count += (bits >>> i) & 1;
    if (wanted.has(count) && keypressValid(bits, skipLr)) {
      combos.push({ bits, value: keypressValue(bits) });
    }
  }
  return combos;
}

function bcd(v: number): number {
  return ((Math.floor(v / 10) << 4) + (v % 10)) >>> 0;
}

/** Days from the civil date (Howard Hinnant's algorithm); 1970-01-01 = 0. */
export function daysFromCivil(year: number, month: number, day: number): number {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const mp = (month + 9) % 12;
  const doy = Math.floor((153 * mp + 2) / 5) + day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

/** Inverse of daysFromCivil (Howard Hinnant's algorithm). */
export function civilFromDays(z: number): { year: number; month: number; day: number } {
  const zz = z + 719468;
  const era = Math.floor(zz / 146097);
  const doe = zz - era * 146097;
  const yoe = Math.floor(
    (doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365,
  );
  const y = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp + (mp < 10 ? 3 : -9);
  return { year: month <= 2 ? y + 1 : y, month, day };
}

/** Date word: BCD packing with weekday (Sunday = 0) in the low byte. */
export function dateValue(year: number, month: number, day: number): number {
  const weekday = (((daysFromCivil(year, month, day) + 4) % 7) + 7) % 7;
  return (
    (bcd(year % 100) << 24) | (bcd(month) << 16) | (bcd(day) << 8) | weekday
  ) >>> 0;
}

/** Time word: BCD packing; PM sets bit 0x40000000 except on 3DS. */
export function timeValue(
  hour: number,
  minute: number,
  second: number,
  is3ds: boolean,
): number {
  let value = (bcd(hour) << 24) | (bcd(minute) << 16) | (bcd(second) << 8);
  if (hour >= 12) {
    value |= 0x40000000;
    if (is3ds) value ^= 0x40000000;
  }
  return value >>> 0;
}

export interface Gen5DateTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

/**
 * The 16 message words. Only the first 13 are hashed; words 13-15 are
 * the SHA-1 padding the layout embeds (0x80000000, 0, bit length 0x1A0).
 */
export function buildMessageWords(
  profile: Gen5Profile,
  timer0: number,
  buttonValue: number,
  when: Gen5DateTime,
): number[] {
  if (profile.vcount === null || profile.vframe === null || profile.gxstat === null) {
    throw new RangeError('Gen 5 profile is not calibrated (vcount / vframe / gxstat missing)');
  }
  const words = new Array<number>(16).fill(0);
  const nazo = nazoForProfile5(profile);
  for (let i = 0; i < 5; i++) words[i] = nazo[i]!;
  words[5] = bswap32(((profile.vcount << 16) | timer0) >>> 0);
  words[6] = profile.mac % 0x10000;
  words[7] = (
    (Math.floor(profile.mac / 0x10000) ^ (profile.vframe << 24) ^ profile.gxstat) >>>
    0
  );
  words[8] = dateValue(when.year, when.month, when.day);
  words[9] = timeValue(when.hour, when.minute, when.second, profile.console === '3ds');
  words[10] = 0;
  words[11] = 0;
  words[12] = buttonValue >>> 0;
  words[13] = 0x80000000;
  words[14] = 0;
  words[15] = 0x1a0;
  return words;
}

/** Assemble the initial seed from the 16 message words. */
export function seedFromWords(words: readonly number[]): bigint {
  const message = new Uint8Array(52);
  const view = new DataView(message.buffer);
  for (let i = 0; i < 13; i++) view.setUint32(i * 4, words[i]! >>> 0);
  const h = sha1DigestWords(message);
  const assembled = (BigInt(bswap32(h[1]!)) << 32n) | BigInt(bswap32(h[0]!));
  return lcgNext(assembled);
}

/** Full seed construction for one boot configuration. */
export function computeSeed(
  profile: Gen5Profile,
  timer0: number,
  buttonValue: number,
  when: Gen5DateTime,
): bigint {
  return seedFromWords(buildMessageWords(profile, timer0, buttonValue, when));
}
