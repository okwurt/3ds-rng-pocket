/**
 * Gen 3 (Ruby / Sapphire / Emerald / FireRed / LeafGreen) Pokémon
 * generation from an arbitrary 32-bit seed, for the static methods
 * 1, 2, 4 and 1 Reverse. Clean implementation from the published
 * mechanics in the house Gen 3 reference (~/memory/gen3-rng-methods.md,
 * verified against the pokeemerald decomp), gated on PokeFinder's
 * published Test/Gen3/static3.json and id3.json vectors. No PokeFinder
 * code was copied or translated.
 *
 * Gen 3 runs on the same 32-bit LCRNG as Gen 4 (0x41C64E6D / 0x6073),
 * so the stream itself is the shared Gen 4 module; this file only adds
 * the Gen 3 draw layouts on top of it.
 *
 * Draw layout (draws are successive nextUShort() values, the top 16
 * bits of successive LCRNG states, starting at the frame's seed):
 *   Method 1:        PID = d0 | d1<<16,  IVs = (d2, d3)
 *   Method 2:        PID = d0 | d1<<16,  IVs = (d3, d4)  (dummy at d2)
 *   Method 4:        PID = d0 | d1<<16,  IVs = (d2, d4)  (dummy at d3)
 *   Method 1 Reverse: PID = d0<<16 | d1, IVs = (d2, d3)  (PID halves
 *                    swapped; the GameCube draw order, per the house
 *                    reference — the only reverse method that exists)
 *
 * IV packing (decomp-verified in CreateBoxMon): the first IV word
 * carries HP (bits 0-4), Atk (bits 5-9), Def (bits 10-14); the second
 * carries Spe (bits 0-4), SpA (bits 5-9), SpD (bits 10-14). IV arrays
 * here are in display order [HP, Atk, Def, SpA, SpD, Spe].
 */
import {
  Lcrng,
  POKE_RNG,
  XD_RNG,
  lcrngJump,
  type LcrngParams,
} from '../gen4/lcrng';
import { NATURES } from '../gen5/bwrng';

export type Gen3Method = 'Method1' | 'Method2' | 'Method4' | 'Method1Reverse';

/** IVs in display order [HP, Atk, Def, SpA, SpD, Spe]. */
export type Ivs3 = readonly [number, number, number, number, number, number];

export interface GeneratedMon3 {
  pid: number;
  /** Nature index, PID % 25 (index into the shared NATURES table). */
  nature: number;
  natureName: (typeof NATURES)[number];
  /** Ability slot bit, PID & 1 (the fixture-verified generator output). */
  abilityBit: number;
  /** Raw gender value, PID & 0xFF; resolving it needs the species ratio. */
  genderValue: number;
  ivs: Ivs3;
  /** Hidden Power type index (PokeFinder order: 0 Fighting .. 15 Dark). */
  hiddenPowerType: number;
  /** Hidden Power power, 30-70. */
  hiddenPowerPower: number;
  /** Shiny vs the TID/SID pair passed to generate3. */
  shiny: boolean;
}

/** Successive nextUShort() draws (top 16 bits of successive states). */
function ushortDraws(params: LcrngParams, state: number, count: number): number[] {
  const rng = new Lcrng(params, state);
  return Array.from({ length: count }, () => rng.next() >>> 16);
}

/** Unpack two 16-bit IV words into display order [HP, Atk, Def, SpA, SpD, Spe]. */
export function unpackIvWords3(word1: number, word2: number): Ivs3 {
  return [
    word1 & 31,
    (word1 >> 5) & 31,
    (word1 >> 10) & 31,
    (word2 >> 5) & 31,
    (word2 >> 10) & 31,
    word2 & 31,
  ];
}

/** Hidden Power type index and power for a spread (Gen 3 formula). */
export function hiddenPower3(ivs: Ivs3): { type: number; power: number } {
  const [hp, atk, def, spa, spd, spe] = ivs;
  const typeBits =
    (hp & 1) | ((atk & 1) << 1) | ((def & 1) << 2) | ((spe & 1) << 3) | ((spa & 1) << 4) | ((spd & 1) << 5);
  const powerBits =
    ((hp >> 1) & 1) |
    (((atk >> 1) & 1) << 1) |
    (((def >> 1) & 1) << 2) |
    (((spe >> 1) & 1) << 3) |
    (((spa >> 1) & 1) << 4) |
    (((spd >> 1) & 1) << 5);
  return {
    type: Math.floor((typeBits * 15) / 63),
    power: Math.floor((powerBits * 40) / 63) + 30,
  };
}

/** The Gen 3 shiny test: (TID ^ SID ^ pidLow ^ pidHigh) < 8. */
export function isShiny3(pid: number, tid: number, sid: number): boolean {
  return ((tid ^ sid ^ (pid & 0xffff) ^ ((pid >>> 16) & 0xffff)) >>> 0) < 8;
}

/**
 * Generate the Pokémon at `advances` draws into the stream from
 * `seed` under the given method. Shiny is judged against the given
 * TID/SID pair (defaults 0/0).
 */
export function generate3(
  seed: number,
  method: Gen3Method,
  advances = 0,
  tid = 0,
  sid = 0,
): GeneratedMon3 {
  const start = lcrngJump(POKE_RNG, seed >>> 0, advances);
  const d = ushortDraws(POKE_RNG, start, 5);
  let pid: number;
  let ivs: Ivs3;
  switch (method) {
    case 'Method1':
      pid = (d[0]! | (d[1]! << 16)) >>> 0;
      ivs = unpackIvWords3(d[2]!, d[3]!);
      break;
    case 'Method1Reverse':
      pid = ((d[0]! << 16) | d[1]!) >>> 0;
      ivs = unpackIvWords3(d[2]!, d[3]!);
      break;
    case 'Method2':
      pid = (d[0]! | (d[1]! << 16)) >>> 0;
      ivs = unpackIvWords3(d[3]!, d[4]!);
      break;
    case 'Method4':
      pid = (d[0]! | (d[1]! << 16)) >>> 0;
      ivs = unpackIvWords3(d[2]!, d[4]!);
      break;
  }
  const hp = hiddenPower3(ivs);
  const nature = (pid >>> 0) % 25;
  return {
    pid,
    nature,
    natureName: NATURES[nature]!,
    abilityBit: pid & 1,
    genderValue: pid & 0xff,
    ivs,
    hiddenPowerType: hp.type,
    hiddenPowerPower: hp.power,
    shiny: isShiny3(pid, tid, sid),
  };
}

/**
 * Gen 3 trainer-ID generation states (gated on Test/Gen3/id3.json).
 * TSV uses the Gen 3 scale, (TID ^ SID) >> 3.
 */
export interface IdState3 {
  advances: number;
  tid: number;
  sid: number;
  tsv: number;
}

export function tsv3(tid: number, sid: number): number {
  return ((tid ^ sid) >> 3) & 0x1fff;
}

function idStates(
  params: LcrngParams,
  state: number,
  minAdvances: number,
  maxAdvances: number,
  pair: (draws: number[], advances: number) => { tid: number; sid: number },
): IdState3[] {
  const draws = ushortDraws(params, lcrngJump(params, state, minAdvances), maxAdvances - minAdvances + 2);
  const out: IdState3[] = [];
  for (let a = minAdvances; a <= maxAdvances; a++) {
    const { tid, sid } = pair(draws, a - minAdvances);
    out.push({ advances: a, tid, sid, tsv: tsv3(tid, sid) });
  }
  return out;
}

/**
 * Colosseum/XD new-game IDs: the XDRNG stream from the 32-bit seed;
 * at each advance the TID is the current draw and the SID the next.
 * (Generator entry point implied by id3.json's xdcolo section; the
 * GameCube generation phases proper are later scope.)
 */
export function generateIdsXdColo3(seed: number, minAdvances = 0, maxAdvances = 9): IdState3[] {
  return idStates(XD_RNG, seed >>> 0, minAdvances, maxAdvances, (d, i) => ({
    tid: d[i]!,
    sid: d[i + 1]!,
  }));
}

/**
 * Ruby/Sapphire new-game IDs: the PokeRNG stream from the 16-bit
 * initial seed; at each advance the SID is the current draw and the
 * TID the next (RS draws the SID first).
 */
export function generateIdsRs3(seed: number, minAdvances = 0, maxAdvances = 9): IdState3[] {
  return idStates(POKE_RNG, seed & 0xffff, minAdvances, maxAdvances, (d, i) => ({
    tid: d[i + 1]!,
    sid: d[i]!,
  }));
}

/**
 * FireRed/LeafGreen/Emerald new-game IDs for a known TID: the PokeRNG
 * stream runs from the TID itself as its state, the TID stays fixed,
 * and each advance's draw is the SID that pairs with it.
 */
export function generateIdsFrlge3(tid: number, minAdvances = 0, maxAdvances = 9): IdState3[] {
  const fixed = tid & 0xffff;
  return idStates(POKE_RNG, fixed, minAdvances, maxAdvances, (d, i) => ({
    tid: fixed,
    sid: d[i]!,
  }));
}
