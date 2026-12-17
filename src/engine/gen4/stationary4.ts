/**
 * Gen 4 stationary generation (Methods 1, J, K) and seed search.
 * Clean implementation from the published mechanics, gated on
 * PokeFinder's published Test/Gen4/static4.json vectors: every
 * published generator state for all three methods reproduces,
 * including the Synchronize and Cute Charm lead entries. No
 * PokeFinder code was copied or translated.
 *
 * Presentation follows PokemonRNG.com (the house ground truth for
 * Gen 4): frames are counted in advances from the seed, Method J is
 * the DPPt stationary method, Method K the HGSS one, and Method 1
 * covers the DP legendaries / roamers / gifts generated without the
 * nature reroll.
 *
 * Draw model (draws are successive nextUShort() values, the top 16
 * bits of successive LCRNG states, from the frame's starting state):
 * - Method 1: PID = d0 | d1<<16, IVs = (d2, d3). A template flagged
 *   always-shiny builds its PID from forced shiny bits instead (15
 *   draws), and a never-shiny template rerolls a shiny PID through
 *   the ARNG step until it is not shiny.
 * - Methods J/K: per frame, an optional Cute Charm flag roll, a
 *   nature roll (Synchronize forces its nature on a successful roll),
 *   then PID pairs rerolled until PID % 25 equals the nature. A set
 *   Cute Charm flag replaces the PID with a small gender-band value
 *   plus the nature. IVs come from the next two draws.
 * - J and K differ only in roll arithmetic: J divides the draw down
 *   (draw / ((0xFFFF / max) + 1)), K takes the draw modulo max. PID
 *   and IV draws are full 16-bit draws in both.
 *
 * IV packing matches the shared layout: word 1 carries HP / Atk /
 * Def in bits 0-4 / 5-9 / 10-14, word 2 carries Spe / SpA / SpD in
 * bits 0-4 / 5-9 / 10-14. IV arrays are in display order
 * [HP, Atk, Def, SpA, SpD, Spe].
 */
import { Lcrng, POKE_RNG, lcrngJump } from './lcrng';
import { hiddenPower3, type Ivs3 } from '../gen3/generate3';
import { NATURES } from '../gen5/bwrng';

export type Gen4Method = 'Method1' | 'MethodJ' | 'MethodK';

/** How a template's PID treats shininess (event-style locks). */
export type Gen4ShinyMode = 'natural' | 'always' | 'never';

/**
 * The lead in front of the party. Synchronize carries the nature it
 * forces (0-24). Cute Charm is split by the lead's own gender because
 * the rewritten PID band depends on it.
 */
export type Gen4Lead =
  | { kind: 'none' }
  | { kind: 'synchronize'; nature: number }
  | { kind: 'cuteCharmF' }
  | { kind: 'cuteCharmM' };

export interface StationaryTemplate4 {
  name: string;
  level: number;
  /**
   * Gender ratio byte from the species' personal data: 0 = always
   * male, 254 = always female, 255 = genderless, anything else is
   * the female threshold for (PID & 0xFF). 0 / 254 / 255 are fixed
   * gender, which disables Cute Charm.
   */
  genderRatio: number;
  shiny: Gen4ShinyMode;
}

/** IVs in display order [HP, Atk, Def, SpA, SpD, Spe]. */
export type Ivs4 = Ivs3;

export interface StationaryState4 {
  advances: number;
  pid: number;
  /** Nature index 0-24 (PID % 25; for J/K the rolled nature). */
  nature: number;
  natureName: (typeof NATURES)[number];
  ivs: Ivs4;
  /** Ability slot bit, PID & 1. */
  abilityBit: number;
  /** 0 = male, 1 = female, 2 = genderless. */
  gender: 0 | 1 | 2;
  /** 0 = not shiny, 1 = star shiny, 2 = square shiny. */
  shiny: 0 | 1 | 2;
  hiddenPowerType: number;
  hiddenPowerPower: number;
  level: number;
}

export interface StationaryFilter4 {
  ivMin: readonly number[];
  ivMax: readonly number[];
  /** Nature indices to keep; null keeps every nature. */
  natures: ReadonlySet<number> | null;
  shinyOnly: boolean;
  /** Ability slot bit to keep; null keeps both. */
  abilityBit: 0 | 1 | null;
  /** Hidden Power type index to keep; null keeps every type. */
  hiddenPowerType: number | null;
}

export const PASS_ALL_FILTER4: StationaryFilter4 = {
  ivMin: [0, 0, 0, 0, 0, 0],
  ivMax: [31, 31, 31, 31, 31, 31],
  natures: null,
  shinyOnly: false,
  abilityBit: null,
  hiddenPowerType: null,
};

export function isFixedGender4(genderRatio: number): boolean {
  return genderRatio === 0 || genderRatio === 254 || genderRatio === 255;
}

/** Gender for a PID under a species gender ratio byte. */
export function genderOf4(pid: number, genderRatio: number): 0 | 1 | 2 {
  if (genderRatio === 255) return 2;
  if (genderRatio === 254) return 1;
  if (genderRatio === 0) return 0;
  return (pid & 0xff) < genderRatio ? 1 : 0;
}

/** Shiny class vs a TID/SID pair: 0 none, 1 star, 2 square. */
export function shinyOf4(pid: number, tid: number, sid: number): 0 | 1 | 2 {
  const tsv = (tid ^ sid) & 0xffff;
  const psv = ((pid >>> 16) ^ (pid & 0xffff)) & 0xffff;
  if (tsv === psv) return 2;
  return ((tsv ^ psv) >>> 0) < 8 ? 1 : 0;
}

function unpackIvWords4(word1: number, word2: number): Ivs4 {
  return [
    word1 & 31,
    (word1 >> 5) & 31,
    (word1 >> 10) & 31,
    (word2 >> 5) & 31,
    (word2 >> 10) & 31,
    word2 & 31,
  ];
}

function matchesFilter4(state: StationaryState4, filter: StationaryFilter4): boolean {
  for (let i = 0; i < 6; i++) {
    const v = state.ivs[i]!;
    if (v < filter.ivMin[i]! || v > filter.ivMax[i]!) return false;
  }
  if (filter.natures !== null && !filter.natures.has(state.nature)) return false;
  if (filter.shinyOnly && state.shiny === 0) return false;
  if (filter.abilityBit !== null && state.abilityBit !== filter.abilityBit) return false;
  if (filter.hiddenPowerType !== null && state.hiddenPowerType !== filter.hiddenPowerType) {
    return false;
  }
  return true;
}

function buildState4(
  advances: number,
  pid: number,
  ivWord1: number,
  ivWord2: number,
  template: StationaryTemplate4,
  tid: number,
  sid: number,
): StationaryState4 {
  const ivs = unpackIvWords4(ivWord1, ivWord2);
  const hp = hiddenPower3(ivs);
  const nature = (pid >>> 0) % 25;
  return {
    advances,
    pid,
    nature,
    natureName: NATURES[nature]!,
    ivs,
    abilityBit: pid & 1,
    gender: genderOf4(pid, template.genderRatio),
    shiny: shinyOf4(pid, tid, sid),
    hiddenPowerType: hp.type,
    hiddenPowerPower: hp.power,
    level: template.level,
  };
}

/** One full draw: step the stream and take the top 16 bits. */
function draw(rng: Lcrng): number {
  return rng.next() >>> 16;
}

/** J-style roll: divide the draw into `max` bands. */
function rollDiv(rng: Lcrng, max: number): number {
  return Math.floor(draw(rng) / (Math.floor(0xffff / max) + 1));
}

/** K-style roll: the draw modulo `max`. */
function rollMod(rng: Lcrng, max: number): number {
  return draw(rng) % max;
}

const ARNG_MULT = 0x6c078965;

function generateMethod1Frame(
  start: number,
  advances: number,
  template: StationaryTemplate4,
  tid: number,
  sid: number,
): StationaryState4 {
  const rng = new Lcrng(POKE_RNG, start);
  let pid: number;
  if (template.shiny === 'always') {
    let low = rollMod(rng, 8);
    let high = rollMod(rng, 8);
    for (let i = 3; i < 16; i++) {
      low |= rollMod(rng, 2) << i;
    }
    const tsv = (tid ^ sid) & 0xffff;
    high |= (low ^ tsv) & 0xfff8;
    pid = ((high << 16) | low) >>> 0;
  } else {
    pid = (draw(rng) | (draw(rng) << 16)) >>> 0;
    if (template.shiny === 'never') {
      while (shinyOf4(pid, tid, sid) !== 0) {
        pid = (Math.imul(pid, ARNG_MULT) + 1) >>> 0;
      }
    }
  }
  return buildState4(advances, pid, draw(rng), draw(rng), template, tid, sid);
}

function generateJKFrame(
  start: number,
  advances: number,
  method: 'MethodJ' | 'MethodK',
  lead: Gen4Lead,
  template: StationaryTemplate4,
  tid: number,
  sid: number,
): StationaryState4 {
  const roll = method === 'MethodJ' ? rollDiv : rollMod;
  const rng = new Lcrng(POKE_RNG, start);
  const cuteCharmApplies =
    (lead.kind === 'cuteCharmF' || lead.kind === 'cuteCharmM') &&
    !isFixedGender4(template.genderRatio);

  let cuteCharmFlag = false;
  if (cuteCharmApplies) {
    cuteCharmFlag = roll(rng, 3) !== 0;
  }

  let nature: number;
  if (lead.kind === 'synchronize') {
    nature = roll(rng, 2) === 0 ? lead.nature : roll(rng, 25);
  } else {
    nature = roll(rng, 25);
  }

  let pid: number;
  if (cuteCharmFlag) {
    const buffer =
      lead.kind === 'cuteCharmF' ? 25 * (Math.floor(template.genderRatio / 25) + 1) : 0;
    pid = (buffer + nature) >>> 0;
  } else {
    do {
      const low = draw(rng);
      const high = draw(rng);
      pid = ((high << 16) | low) >>> 0;
    } while (pid % 25 !== nature);
  }
  return buildState4(advances, pid, draw(rng), draw(rng), template, tid, sid);
}

/**
 * Generate the stationary states for frames
 * `initialAdvances .. initialAdvances + maxAdvances` (inclusive) from
 * `seed`, shifted by `offset` extra advances before each frame's
 * draws, keeping the states that pass `filter`. Frame numbering and
 * draw order reproduce the published generator vectors exactly.
 */
export function generateStationary4(
  seed: number,
  method: Gen4Method,
  lead: Gen4Lead,
  template: StationaryTemplate4,
  tid: number,
  sid: number,
  initialAdvances = 0,
  maxAdvances = 0,
  offset = 0,
  filter: StationaryFilter4 = PASS_ALL_FILTER4,
): StationaryState4[] {
  if (lead.kind === 'synchronize' && (lead.nature < 0 || lead.nature > 24)) {
    throw new RangeError(`Invalid Synchronize nature: ${lead.nature}`);
  }
  const states: StationaryState4[] = [];
  const base = new Lcrng(POKE_RNG, lcrngJump(POKE_RNG, seed >>> 0, initialAdvances));
  for (let cnt = 0; cnt <= maxAdvances; cnt++) {
    const frameStart = lcrngJump(POKE_RNG, base.getState(), offset);
    const advances = initialAdvances + cnt;
    const state =
      method === 'Method1'
        ? generateMethod1Frame(frameStart, advances, template, tid, sid)
        : generateJKFrame(frameStart, advances, method, lead, template, tid, sid);
    if (matchesFilter4(state, filter)) {
      states.push(state);
    }
    base.next();
  }
  return states;
}

/**
 * Stationary templates with published species data: the species the
 * Gen 4 vectors exercise, plus Jacob's named Platinum / Pearl
 * backlog. Levels and gender ratios are the species' published
 * encounter data for those fights.
 */
export const STATIONARY_TEMPLATES4: readonly StationaryTemplate4[] = [
  { name: 'Regigigas (Platinum, Snowpoint Temple)', level: 1, genderRatio: 255, shiny: 'natural' },
  { name: 'Heatran (Platinum, Stark Mountain)', level: 50, genderRatio: 127, shiny: 'natural' },
  { name: 'Cresselia (Pearl, Fullmoon Island)', level: 50, genderRatio: 254, shiny: 'natural' },
  { name: 'Giratina (Platinum, Distortion World)', level: 47, genderRatio: 255, shiny: 'natural' },
  { name: 'Registeel', level: 30, genderRatio: 255, shiny: 'natural' },
  { name: 'Manaphy (egg hatch)', level: 1, genderRatio: 255, shiny: 'natural' },
  { name: 'Articuno (DPPt)', level: 60, genderRatio: 255, shiny: 'natural' },
  { name: 'Articuno (HGSS)', level: 50, genderRatio: 255, shiny: 'natural' },
  { name: 'Ho-Oh (HGSS)', level: 45, genderRatio: 255, shiny: 'natural' },
  { name: 'Lapras (HGSS, Union Cave)', level: 20, genderRatio: 127, shiny: 'natural' },
  { name: 'Lake of Rage Gyarados', level: 30, genderRatio: 127, shiny: 'always' },
  { name: 'Generic stationary (genderless)', level: 50, genderRatio: 255, shiny: 'natural' },
  { name: 'Generic stationary (50/50 gender)', level: 50, genderRatio: 127, shiny: 'natural' },
];

/** One boot date/time at which a seed can be hit, with its delay. */
export interface Appointment4 {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  /** Delay as an unsigned 32-bit value, matching seedTime4's report. */
  delay: number;
}

const DAYS_IN_MONTH4 = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

function daysInMonth4(year: number, month: number): number {
  if (month === 2) {
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    return leap ? 29 : 28;
  }
  return DAYS_IN_MONTH4[month - 1]!;
}

/**
 * Every boot date/time in `year` that produces `seed`, generalized
 * from calculateTimes4 to any second: when `targetSecond` is set,
 * only appointments at that second are returned (the profile's
 * EonTimer target); otherwise every second is enumerated. Order is
 * month, day, minute, second ascending, so at second 0 the list
 * matches calculateTimes4 exactly.
 */
export function appointmentsForSeed4(
  seed: number,
  year: number,
  targetSecond: number | null,
): Appointment4[] {
  const s = seed >>> 0;
  const top = (s >>> 24) & 0xff;
  const hour = (s >>> 16) & 0xff;
  const delay = ((s & 0xffff) - (year - 2000)) >>> 0;
  const seconds = targetSecond === null ? Array.from({ length: 60 }, (_, i) => i) : [targetSecond];
  const out: Appointment4[] = [];
  for (let month = 1; month <= 12; month++) {
    const dim = daysInMonth4(year, month);
    for (let day = 1; day <= dim; day++) {
      for (let minute = 0; minute < 60; minute++) {
        for (const second of seconds) {
          if (((month * day + minute + second) & 0xff) === top) {
            out.push({ year, month, day, hour, minute, second, delay });
          }
        }
      }
    }
  }
  return out;
}

export interface StationarySearchRequest4 {
  tid: number;
  sid: number;
  method: Gen4Method;
  lead: Gen4Lead;
  template: StationaryTemplate4;
  filter: StationaryFilter4;
  /** Inclusive calibrated delay window to search. */
  delayMin: number;
  delayMax: number;
  /** Inclusive year range; each year maps the delay window to seeds. */
  yearMin: number;
  yearMax: number;
  /** Profile target second; null searches every second. */
  targetSecond: number | null;
  /** Inclusive frame window, in advances from the seed. */
  minAdvances: number;
  maxAdvances: number;
  offset?: number;
  maxResults?: number;
}

export interface StationaryHit4 extends StationaryState4 {
  seed: number;
  seedHex: string;
  /** The year whose delay mapping produced this seed. */
  year: number;
  /** The enumerated delay (before the year offset in the seed). */
  delay: number;
}

export interface StationarySearchOutput4 {
  rows: StationaryHit4[];
  truncated: boolean;
  seedsSearched: number;
}

type Progress = (percent: number) => void;

/**
 * Seed search over the Gen 4 seed space: seeds are enumerated by
 * their byte structure (top byte x hour x the delay window mapped
 * through each year), generated over the advance window, and kept
 * when a state passes the filter. When a target second is set, a
 * seed only counts if it has at least one boot appointment at that
 * second in its year. Runs in the search worker; progress is
 * reported per delay row.
 */
export function searchStationary4(
  req: StationarySearchRequest4,
  onProgress?: Progress,
): StationarySearchOutput4 {
  const { delayMin, delayMax, yearMin, yearMax } = req;
  if (
    !Number.isSafeInteger(delayMin) || !Number.isSafeInteger(delayMax) ||
    delayMin < 0 || delayMax < delayMin || delayMax > 0x7fffffff
  ) {
    throw new RangeError(`Invalid delay window: ${delayMin}-${delayMax}`);
  }
  if (
    !Number.isSafeInteger(yearMin) || !Number.isSafeInteger(yearMax) ||
    yearMin < 2000 || yearMax < yearMin || yearMax > 2099
  ) {
    throw new RangeError(`Invalid year range: ${yearMin}-${yearMax}`);
  }
  if (
    !Number.isSafeInteger(req.minAdvances) || !Number.isSafeInteger(req.maxAdvances) ||
    req.minAdvances < 0 || req.maxAdvances < req.minAdvances || req.maxAdvances > 100000
  ) {
    throw new RangeError(`Invalid advance window: ${req.minAdvances}-${req.maxAdvances}`);
  }
  if (
    req.targetSecond !== null &&
    (!Number.isSafeInteger(req.targetSecond) || req.targetSecond < 0 || req.targetSecond > 59)
  ) {
    throw new RangeError(`Invalid target second: ${req.targetSecond}`);
  }
  const maxResults = req.maxResults ?? 5000;
  if (!Number.isSafeInteger(maxResults) || maxResults < 1) {
    throw new RangeError('Invalid result limit');
  }

  const rows: StationaryHit4[] = [];
  let seedsSearched = 0;
  const totalRows = (yearMax - yearMin + 1) * (delayMax - delayMin + 1);
  let rowsDone = 0;
  let lastPercent = 0;

  for (let year = yearMin; year <= yearMax; year++) {
    for (let delay = delayMin; delay <= delayMax; delay++) {
      const low = (delay + (year - 2000)) & 0xffff;
      for (let top = 0; top < 256; top++) {
        for (let hour = 0; hour < 24; hour++) {
          const seed = ((top << 24) | (hour << 16) | low) >>> 0;
          seedsSearched++;
          const states = generateStationary4(
            seed, req.method, req.lead, req.template, req.tid, req.sid,
            req.minAdvances, req.maxAdvances - req.minAdvances, req.offset ?? 0, req.filter,
          );
          if (states.length === 0) continue;
          if (
            req.targetSecond !== null &&
            appointmentsForSeed4(seed, year, req.targetSecond).length === 0
          ) {
            continue;
          }
          for (const state of states) {
            if (rows.length === maxResults) {
              onProgress?.(100);
              return { rows, truncated: true, seedsSearched };
            }
            rows.push({
              ...state,
              seed,
              seedHex: seed.toString(16).toUpperCase().padStart(8, '0'),
              year,
              delay,
            });
          }
        }
      }
      rowsDone++;
      if (onProgress) {
        const percent = Math.floor((100 * rowsDone) / totalRows);
        if (percent > lastPercent) {
          lastPercent = percent;
          onProgress(percent);
        }
      }
    }
  }
  onProgress?.(100);
  return { rows, truncated: false, seedsSearched };
}
