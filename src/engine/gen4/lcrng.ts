/**
 * The Gen 4 32-bit LCRNG: state' = state * mult + inc (mod 2^32).
 * Clean implementation from the published constants and PokeFinder's
 * published test vectors (Test/RNG/lcrng.json, lcrngreverse.json); no
 * PokeFinder code was copied or translated.
 *
 * The vectors exercise three parameter sets, kept here as data:
 * - PokeRNG (mult 0x41C64E6D, inc 0x6073): the Gen 3/4 main LCRNG. This
 *   is the one Gen 4 generation runs on.
 * - XDRNG (mult 0x343FD, inc 0x269EC3): the GameCube-era sibling.
 * - A third set (mult 0x6C078965, inc 1) the vectors pair with the two
 *   above; Gen 4 code does not use it, it is covered because the gate
 *   covers it.
 *
 * Result-order convention (from the vectors): advance / jump / next
 * results come in (forward, backward) pairs per parameter set, and the
 * "seed" a recovery function returns is the state at the first draw:
 * its own top bits carry the first half of the recovered quantity.
 */

export interface LcrngParams {
  mult: number;
  inc: number;
}

export const POKE_RNG: LcrngParams = { mult: 0x41c64e6d, inc: 0x6073 };
export const XD_RNG: LcrngParams = { mult: 0x343fd, inc: 0x269ec3 };

/** Modular inverse of an odd multiplier mod 2^32 (Newton iteration). */
export function lcrngInverseMult(mult: number): number {
  let x = 1;
  for (let i = 0; i < 5; i++) {
    x = Math.imul(x, 2 - Math.imul(mult, x)) >>> 0;
  }
  return x >>> 0;
}

export function lcrngNext(params: LcrngParams, state: number): number {
  return (Math.imul(params.mult, state) + params.inc) >>> 0;
}

export function lcrngPrev(params: LcrngParams, state: number): number {
  const inv = lcrngInverseMult(params.mult);
  return Math.imul((state - params.inc) >>> 0, inv) >>> 0;
}

/**
 * Affine jump: state after `advances` steps (negative counts step
 * backward), via binary composition of the step map. Exact for any
 * safe-integer count; the LCG has full period 2^32 for every parameter
 * set used here, so counts are effectively taken mod 2^32.
 */
export function lcrngJump(params: LcrngParams, state: number, advances: number): number {
  if (!Number.isSafeInteger(advances)) {
    throw new RangeError(`Invalid LCRNG advance count: ${advances}`);
  }
  let { mult, inc } = params;
  let n = advances;
  if (n < 0) {
    // Step with the inverse map instead.
    const inv = lcrngInverseMult(mult);
    inc = Math.imul(-inc >>> 0, inv) >>> 0;
    mult = inv;
    n = -n;
  }
  // res = identity map; base = step map. Compose res = base ∘ res per bit.
  let resMult = 1;
  let resAdd = 0;
  let baseMult = mult;
  let baseAdd = inc;
  let k = n;
  while (k > 0) {
    if (k % 2 === 1) {
      resAdd = (Math.imul(baseMult, resAdd) + baseAdd) >>> 0;
      resMult = Math.imul(baseMult, resMult) >>> 0;
    }
    baseAdd = (Math.imul(baseMult, baseAdd) + baseAdd) >>> 0;
    baseMult = Math.imul(baseMult, baseMult) >>> 0;
    k = Math.floor(k / 2);
  }
  return (Math.imul(resMult, state) + resAdd) >>> 0;
}

/**
 * Distance from `start` to `end`: the unique n in [0, 2^32) with
 * jump(start, n) === end (the LCGs here have full period, so the target
 * is always reachable). Baby-step giant-step: 2^16 baby steps from the
 * start, then giant steps of 2^16 backward from the end.
 */
export function lcrngDistance(params: LcrngParams, start: number, end: number): number {
  const M = 65536;
  const baby = new Map<number, number>();
  let s = start >>> 0;
  for (let j = 0; j < M; j++) {
    if (!baby.has(s)) baby.set(s, j);
    s = lcrngNext(params, s);
  }
  // f^M as an affine map: f^M(x) = aM * x + cM.
  const cM = lcrngJump(params, 0, M);
  const aM = (lcrngJump(params, 1, M) - cM) >>> 0;
  const aMInv = lcrngInverseMult(aM);
  let cur = end >>> 0;
  for (let k = 0; k <= M; k++) {
    const j = baby.get(cur);
    if (j !== undefined) {
      return (k * M + j) % 0x100000000;
    }
    cur = Math.imul((cur - cM) >>> 0, aMInv) >>> 0;
  }
  throw new RangeError('LCRNG distance not found (parameter set is not full-period)');
}

/** A steppable LCRNG stream, in the same shape as the Gen 5 BwRng. */
export class Lcrng {
  private state: number;

  constructor(
    private readonly params: LcrngParams,
    seed: number,
  ) {
    this.state = seed >>> 0;
  }

  getState(): number {
    return this.state;
  }

  /** Step forward once; returns the new state. */
  next(): number {
    this.state = lcrngNext(this.params, this.state);
    return this.state;
  }

  /** Step backward once; returns the new state. */
  prev(): number {
    this.state = lcrngPrev(this.params, this.state);
    return this.state;
  }

  /** Jump by a signed advance count. */
  jump(advances: number): void {
    this.state = lcrngJump(this.params, this.state, advances);
  }

  clone(): Lcrng {
    return new Lcrng(this.params, this.state);
  }
}

/**
 * Recover candidate states for a PID. The two recoveries in the
 * vectors use opposite half conventions, matching how the games build
 * PIDs: the PokeRNG recovery's candidate state carries the PID's low
 * half in its own top 16 bits and the high half in the next state's;
 * the XDRNG recovery's candidate carries the high half first.
 * Enumerates the free low 16 bits of the candidate state.
 */
function recoverPid(params: LcrngParams, pid: number, highFirst: boolean): number[] {
  const low = pid & 0xffff;
  const high = (pid >>> 16) & 0xffff;
  const first = highFirst ? high : low;
  const second = highFirst ? low : high;
  const base = first << 16;
  const out: number[] = [];
  for (let x = 0; x < 65536; x++) {
    const s = (base | x) >>> 0;
    if ((lcrngNext(params, s) >>> 16) === second) out.push(s);
  }
  return out;
}

/** PokeFinder's recoverPokeRNGPID vectors (first draw = PID low half). */
export function recoverPidSeeds(params: LcrngParams, pid: number): number[] {
  return recoverPid(params, pid, false);
}

/** PokeFinder's recoverXDRNGPID vectors (first draw = PID high half). */
export function recoverXdPidSeeds(pid: number): number[] {
  return recoverPid(XD_RNG, pid, true);
}

export type IvRecoveryMethod = 'Method1' | 'Method2' | 'Method4';

/**
 * Recover candidate states for a Method 1/2 or Method 4 IV spread
 * (PokeFinder's recoverPokeRNGIV / recoverXDRNGIV vectors). The IV
 * fields sit in the candidate state s and a later state r (next(s) for
 * Method 1/2, next(next(s)) for Method 4), packed as:
 *   ivs[0] = (s >> 16) & 31, ivs[1] = (s >> 21) & 31, ivs[2] = (s >> 26) & 31
 *   ivs[3] = (r >> 21) & 31, ivs[4] = (r >> 26) & 31, ivs[5] = (r >> 16) & 31
 * (field order verified against both the recovery vectors and
 * PokeFinder's static4 generator output). The free bits of s are its
 * low 16 bits and bit 31; results come out in the vectors' order:
 * ascending low bits, bit 31 clear before set.
 *
 * The ivs array order is PokeFinder's order in these vectors; the
 * stat naming of individual slots is a Phase 2 generator question and
 * is deliberately not asserted here.
 */
export function recoverIvSeeds(
  params: LcrngParams,
  method: IvRecoveryMethod,
  ivs: readonly number[],
): number[] {
  if (ivs.length !== 6 || ivs.some((v) => !Number.isInteger(v) || v < 0 || v > 31)) {
    throw new RangeError(`Invalid IV spread: ${ivs}`);
  }
  const packed =
    ((ivs[0]! << 16) | (ivs[1]! << 21) | (ivs[2]! << 26)) >>> 0;
  const skips = method === 'Method4' ? 2 : 1;
  const out: number[] = [];
  for (let low = 0; low < 65536; low++) {
    for (const bit31 of [0, 1] as const) {
      const s = (packed | low | (bit31 << 31)) >>> 0;
      const r = lcrngJump(params, s, skips);
      if (
        ((r >>> 21) & 31) === ivs[3] &&
        ((r >>> 26) & 31) === ivs[4] &&
        ((r >>> 16) & 31) === ivs[5]
      ) {
        out.push(s);
      }
    }
  }
  return out;
}
