/**
 * Gen 3 calculator tools: PID -> IVs, IVs -> PID, and the origin-seed
 * walk. Clean implementations from the published mechanics in the
 * house Gen 3 reference (~/memory/gen3-rng-methods.md); the PID -> IVs
 * calculator and the origin-seed walk are gated on PokeFinder's
 * published Test/Gen3/pidtoivcalculator.json and seedtotime3.json
 * vectors. No PokeFinder code was copied or translated.
 *
 * PID -> IVs seed conventions (all reverse-engineered from, and
 * reproduced exactly by, the published vectors):
 * - Methods 1/2/4: recover the PokeRNG state whose top half is the
 *   PID's low half and whose successor's top half is the high half;
 *   the reported seed is one step before that state (the generation
 *   seed), and each candidate yields all three method layouts.
 * - XDColo: recover the XDRNG state carrying the PID high half first;
 *   the reported seed is four steps before it, so the seed's own
 *   stream reads IV word 1, IV word 2, one draw, then the PID halves.
 * - Channel: recover the XDRNG state carrying (PID high ^ 0x8000)
 *   first; the reported seed is two steps before it. Channel IVs are
 *   not packed words: six separate draws (offsets 6-11 from the seed),
 *   each IV is the draw's top 5 bits, drawn in the order HP, Atk,
 *   Def, Spe, SpA, SpD.
 *
 * Seed-to-time: seedtotime3.json has two halves. calculateOriginSeed
 * (walk the LCRNG backward to a 0000XXXX state) is implemented below
 * and gated. calculateTimes (seed -> calendar times for the RTC
 * games) is deliberately NOT implemented: its behavior is not cleanly
 * inferable from the vectors. The games' own RTC formula (minute
 * count XOR fold, pokeruby SeedRngWithRtc) provably does not
 * reproduce the fixture (0/31 and 2/31 matches under the two calendar
 * conventions, and the fold's preimage arithmetic rules it out for
 * any day count), and linear/modular fits over minute counts fail
 * outright. Rather than guess a formula, the function is left out;
 * see the Phase 1 stop report.
 */
import {
  Lcrng,
  POKE_RNG,
  XD_RNG,
  lcrngJump,
  lcrngNext,
  lcrngPrev,
  recoverIvSeeds,
  recoverPidSeeds,
  recoverXdPidSeeds,
} from '../gen4/lcrng';
import { generate3, unpackIvWords3, type Ivs3 } from './generate3';

export type PidToIvMethod3 = 'Method1' | 'Method2' | 'Method4' | 'XDColo' | 'Channel';

export interface PidToIvResult3 {
  /** The generation seed for the method (see header conventions). */
  seed: number;
  method: PidToIvMethod3;
  ivs: Ivs3;
}

function xdDraws(state: number, count: number): number[] {
  const rng = new Lcrng(XD_RNG, state);
  return Array.from({ length: count }, () => rng.next() >>> 16);
}

/**
 * XDRNG states whose top half is (PID high ^ 0x8000) and whose
 * successor's top half is the PID's low half: the Channel recovery.
 * Mirrors the recoverPid enumeration pattern with the flipped half.
 */
function recoverChannelPidSeeds(pid: number): number[] {
  const first = ((pid >>> 16) & 0xffff) ^ 0x8000;
  const second = pid & 0xffff;
  const base = first << 16;
  const out: number[] = [];
  for (let x = 0; x < 65536; x++) {
    const s = (base | x) >>> 0;
    if ((lcrngNext(XD_RNG, s) >>> 16) === second) out.push(s);
  }
  return out;
}

/**
 * Every (seed, method, IVs) that produces the given PID, in
 * PokeFinder's calculator order: PokeRNG candidates in recovery
 * order (Method 1, 2, 4 per candidate), then XDColo, then Channel.
 */
export function calculateIvs3(pid: number): PidToIvResult3[] {
  const target = pid >>> 0;
  const out: PidToIvResult3[] = [];
  for (const candidate of recoverPidSeeds(POKE_RNG, target)) {
    const seed = lcrngPrev(POKE_RNG, candidate);
    for (const method of ['Method1', 'Method2', 'Method4'] as const) {
      out.push({ seed, method, ivs: generate3(seed, method).ivs });
    }
  }
  for (const candidate of recoverXdPidSeeds(target)) {
    const seed = lcrngJump(XD_RNG, candidate, -4);
    const d = xdDraws(seed, 2);
    out.push({ seed, method: 'XDColo', ivs: unpackIvWords3(d[0]!, d[1]!) });
  }
  for (const candidate of recoverChannelPidSeeds(target)) {
    const seed = lcrngJump(XD_RNG, candidate, -2);
    const d = xdDraws(seed, 12);
    out.push({
      seed,
      method: 'Channel',
      ivs: [
        d[6]! >> 11,
        d[7]! >> 11,
        d[8]! >> 11,
        d[10]! >> 11,
        d[11]! >> 11,
        d[9]! >> 11,
      ],
    });
  }
  return out;
}

export type IvToPidMethod3 = 'Method1' | 'Method1Reverse' | 'Method2' | 'Method4';

export interface IvToPidResult3 {
  /** The generation seed (state before the PID draws). */
  seed: number;
  pid: number;
  method: IvToPidMethod3;
}

function pidDrawsFromSeed(seed: number): [number, number] {
  const rng = new Lcrng(POKE_RNG, seed);
  return [rng.next() >>> 16, rng.next() >>> 16];
}

/**
 * IVs -> PID candidates: recover the LCRNG states the IV words pin
 * down (per method layout), walk back to the PID draws, and keep the
 * PIDs whose nature matches the target. This is the reverse search
 * the house reference describes (RNG Reporter's "Find Seed by IVs");
 * PokeFinder publishes no Gen 3 fixture for this direction, so it is
 * covered by round-trip tests against generate3 instead of a vector
 * gate.
 */
export function calculatePidsFromIvs3(ivs: Ivs3, nature: number): IvToPidResult3[] {
  if (!Number.isInteger(nature) || nature < 0 || nature > 24) {
    throw new RangeError(`Invalid nature index: ${nature}`);
  }
  const out: IvToPidResult3[] = [];
  const layouts: { recovery: 'Method1' | 'Method2' | 'Method4'; back: number; methods: IvToPidMethod3[] }[] = [
    { recovery: 'Method1', back: 3, methods: ['Method1', 'Method1Reverse'] },
    { recovery: 'Method2', back: 4, methods: ['Method2'] },
    { recovery: 'Method4', back: 3, methods: ['Method4'] },
  ];
  for (const { recovery, back, methods } of layouts) {
    for (const ivState of recoverIvSeeds(POKE_RNG, recovery, ivs)) {
      const seed = lcrngJump(POKE_RNG, ivState, -back);
      const [d0, d1] = pidDrawsFromSeed(seed);
      for (const method of methods) {
        const pid = (method === 'Method1Reverse' ? (d0 << 16) | d1 : d0 | (d1 << 16)) >>> 0;
        if (pid % 25 === nature) out.push({ seed, pid, method });
      }
    }
  }
  return out;
}

/**
 * The origin seed of a 32-bit state: walk the PokeRNG backward until
 * the state is a 16-bit initial seed (0000XXXX), counting advances.
 * Gated on seedtotime3.json's calculateOriginSeed cases.
 */
export function calculateOriginSeed3(seed: number): { origin: number; advances: number } {
  let state = seed >>> 0;
  let advances = 0;
  while ((state >>> 16) !== 0) {
    state = lcrngPrev(POKE_RNG, state);
    advances++;
  }
  return { origin: state, advances };
}
