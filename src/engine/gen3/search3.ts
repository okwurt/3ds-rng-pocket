/**
 * Gen 3 state search (the Ten Lines Searcher model): sweep a seed
 * range, generate each seed's Pokémon at advance 0, and keep the
 * states that pass the filters. The state IS the target in this
 * model; resolving it to a hittable 16-bit initial seed and an
 * advance count belongs to the Initial Seed phase, so hits carry no
 * advances.
 *
 * Gated on PokeFinder's published Test/Gen3/static3.json
 * staticsearcher3 counts: the three published searches (all-31 IVs
 * for Ruby Groudon Method 4 and Emerald Totodile Method 1, and
 * 31/0/31/31/31/31 for FireRed Lugia Method 1) are reproduced exactly
 * by recovering the matching states from their IV spreads and
 * verifying each one through this searcher's own bounded sweep.
 *
 * The sweep steps the LCRNG inline (no per-seed allocation) so the
 * default full 2^32 range stays practical in the search worker, with
 * progress reporting and worker-side cancellation. Its draw layout
 * is written independently of generate3's, and the tests cross-check
 * the two over bounded ranges for every method.
 */
import { POKE_RNG } from '../gen4/lcrng';
import {
  generate3,
  hiddenPower3,
  isShiny3,
  type GeneratedMon3,
  type Gen3Method,
  type Ivs3,
} from './generate3';

/** Hidden Power type names in PokeFinder index order (0-15). */
export const HIDDEN_POWER_TYPES3 = [
  'Fighting', 'Flying', 'Poison', 'Ground', 'Rock', 'Bug', 'Ghost', 'Steel',
  'Fire', 'Water', 'Grass', 'Electric', 'Psychic', 'Ice', 'Dragon', 'Dark',
] as const;

export interface SearchRequest3 {
  method: Gen3Method;
  /** Profile TID/SID for the shiny check. */
  tid: number;
  sid: number;
  /** Inclusive seed range; the defaults sweep the full state space. */
  seedMin: number;
  seedMax: number;
  ivMin: readonly number[];
  ivMax: readonly number[];
  /** Nature indices to keep; null keeps every nature. */
  natures: ReadonlySet<number> | null;
  /** Hidden Power type index to keep; null keeps every type. */
  hiddenPowerType: number | null;
  shinyOnly: boolean;
  maxResults?: number;
}

export interface SearchHit3 extends GeneratedMon3 {
  seed: number;
  seedHex: string;
}

export interface SearchOutput3 {
  rows: SearchHit3[];
  truncated: boolean;
  seedsSearched: number;
}

type Progress = (percent: number) => void;

const MULT = POKE_RNG.mult;
const INC = POKE_RNG.inc;

function step(state: number): number {
  return (Math.imul(state, MULT) + INC) >>> 0;
}

/**
 * Sweep `seedMin..seedMax` (inclusive) once, keeping generated states
 * that pass the request's filters. Progress is reported in
 * hundredths of the range.
 */
export function searchSeeds3(req: SearchRequest3, onProgress?: Progress): SearchOutput3 {
  const { seedMin, seedMax } = req;
  if (
    !Number.isSafeInteger(seedMin) || !Number.isSafeInteger(seedMax) ||
    seedMin < 0 || seedMax > 0xffffffff || seedMax < seedMin
  ) {
    throw new RangeError(`Invalid seed range: ${seedMin}-${seedMax}`);
  }
  if (
    req.ivMin.length !== 6 || req.ivMax.length !== 6 ||
    req.ivMin.some((v, i) => !Number.isInteger(v) || v < 0 || v > 31 || v > req.ivMax[i]!)
  ) {
    throw new RangeError('Invalid IV range');
  }
  const maxResults = req.maxResults ?? 5000;
  if (!Number.isSafeInteger(maxResults) || maxResults < 1) {
    throw new RangeError('Invalid result limit');
  }

  const rows: SearchHit3[] = [];
  const total = seedMax - seedMin + 1;
  const chunk = Math.max(1, Math.floor(total / 100));
  let searched = 0;
  let lastPercent = 0;

  for (let seed = seedMin; ; seed++) {
    // Draw the five successive top-16 values for this seed.
    let st = step(seed);
    const d0 = st >>> 16;
    st = step(st);
    const d1 = st >>> 16;
    st = step(st);
    const d2 = st >>> 16;
    st = step(st);
    const d3 = st >>> 16;
    st = step(st);
    const d4 = st >>> 16;

    let pid: number;
    let w1: number;
    let w2: number;
    switch (req.method) {
      case 'Method1':
        pid = (d0 | (d1 << 16)) >>> 0;
        w1 = d2;
        w2 = d3;
        break;
      case 'Method1Reverse':
        pid = ((d0 << 16) | d1) >>> 0;
        w1 = d2;
        w2 = d3;
        break;
      case 'Method2':
        pid = (d0 | (d1 << 16)) >>> 0;
        w1 = d3;
        w2 = d4;
        break;
      case 'Method4':
        pid = (d0 | (d1 << 16)) >>> 0;
        w1 = d2;
        w2 = d4;
        break;
    }

    const ivs: Ivs3 = [
      w1 & 31,
      (w1 >> 5) & 31,
      (w1 >> 10) & 31,
      (w2 >> 5) & 31,
      (w2 >> 10) & 31,
      w2 & 31,
    ];
    let pass = true;
    for (let i = 0; i < 6; i++) {
      const v = ivs[i]!;
      if (v < req.ivMin[i]! || v > req.ivMax[i]!) {
        pass = false;
        break;
      }
    }
    if (pass) {
      const nature = pid % 25;
      if (req.natures !== null && !req.natures.has(nature)) pass = false;
      let hp: { type: number; power: number } | null = null;
      if (pass && req.hiddenPowerType !== null) {
        hp = hiddenPower3(ivs);
        if (hp.type !== req.hiddenPowerType) pass = false;
      }
      if (pass && req.shinyOnly && !isShiny3(pid, req.tid, req.sid)) pass = false;
      if (pass) {
        if (rows.length === maxResults) {
          onProgress?.(100);
          return { rows, truncated: true, seedsSearched: searched + 1 };
        }
        if (hp === null) hp = hiddenPower3(ivs);
        // Full derivation (nature name included) via the gated
        // generator, so a hit can never disagree with generate3.
        const mon = generate3(seed, req.method, 0, req.tid, req.sid);
        rows.push({
          ...mon,
          seed,
          seedHex: seed.toString(16).toUpperCase().padStart(8, '0'),
        });
      }
    }

    searched++;
    if (onProgress && searched % chunk === 0) {
      const percent = Math.floor((100 * searched) / total);
      if (percent > lastPercent) {
        lastPercent = percent;
        onProgress(percent);
      }
    }
    if (seed === seedMax) break;
  }
  onProgress?.(100);
  return { rows, truncated: false, seedsSearched: searched };
}
