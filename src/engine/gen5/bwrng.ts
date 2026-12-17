/**
 * The Gen 5 64-bit LCG (BWRNG): state' = state * 0x5D588B656C078965 +
 * 0x269EC3 (mod 2^64). Seeds are bigint throughout this module so the
 * arithmetic is exact. Ported from the house-verified Python reference.
 */

export const LCG_MULT = 0x5d588b656c078965n;
export const LCG_ADD = 0x269ec3n;
export const MASK64 = (1n << 64n) - 1n;

export function lcgNext(state: bigint): bigint {
  return (state * LCG_MULT + LCG_ADD) & MASK64;
}

/** Advance the LCG by `advances` steps via affine composition (binary method). */
export function lcgJump(state: bigint, advances: number): bigint {
  if (!Number.isSafeInteger(advances) || advances < 0) {
    throw new RangeError(`Invalid LCG advance count: ${advances}`);
  }
  let resMult = 1n;
  let resAdd = 0n;
  let baseMult = LCG_MULT;
  let baseAdd = LCG_ADD;
  let n = BigInt(advances);
  while (n > 0n) {
    if (n & 1n) {
      // res = base ∘ res
      resAdd = (baseMult * resAdd + baseAdd) & MASK64;
      resMult = (baseMult * resMult) & MASK64;
    }
    // base = base ∘ base
    baseAdd = (baseMult * baseAdd + baseAdd) & MASK64;
    baseMult = (baseMult * baseMult) & MASK64;
    n >>= 1n;
  }
  return (resMult * state + resAdd) & MASK64;
}

/** Step once and return ((top32 * max) >> 32, newState). */
export function lcgBounded(state: bigint, max: number): readonly [number, bigint] {
  const next = lcgNext(state);
  const value = Number(((next >> 32n) * BigInt(max)) >> 32n);
  return [value, next];
}

/** A steppable BWRNG stream. */
export class BwRng {
  private state: bigint;

  constructor(seed: bigint) {
    this.state = seed & MASK64;
  }

  getState(): bigint {
    return this.state;
  }

  /** Step once; returns the new state. */
  next(): bigint {
    this.state = lcgNext(this.state);
    return this.state;
  }

  /** Step once; returns the top 32 bits of the new state. */
  nextU32(): number {
    return Number(this.next() >> 32n);
  }

  /** Step once; returns ((top32 * max) >> 32). */
  nextUInt(max: number): number {
    const [value, next] = lcgBounded(this.state, max);
    this.state = next;
    return value;
  }

  jump(advances: number): void {
    this.state = lcgJump(this.state, advances);
  }

  clone(): BwRng {
    return new BwRng(this.state);
  }
}

/**
 * PID at an advance, in the RNG Reporter convention the house goldens
 * use: the top 32 bits of the LCG state after exactly `advance` steps.
 */
export function pidAtAdvance(seed: bigint, advance: number): number {
  return Number(lcgJump(seed, advance) >> 32n);
}

export const NATURES = [
  'Hardy', 'Lonely', 'Brave', 'Adamant', 'Naughty', 'Bold', 'Docile',
  'Relaxed', 'Impish', 'Lax', 'Timid', 'Hasty', 'Serious', 'Jolly',
  'Naive', 'Modest', 'Mild', 'Quiet', 'Bashful', 'Rash', 'Calm',
  'Gentle', 'Sassy', 'Careful', 'Quirky',
] as const;

export type Nature = (typeof NATURES)[number];

/** Nature index of a PID: PID % 25. */
export function natureIndexOfPid(pid: number): number {
  return (pid >>> 0) % 25;
}

export function natureOfPid(pid: number): Nature {
  return NATURES[natureIndexOfPid(pid)]!;
}

/** Ability slot of a PID: bit 16. */
export function abilityOfPid(pid: number): number {
  return (pid >>> 16) & 1;
}

/** Shiny XOR for a PID against a trainer: < 8 means shiny. */
export function shinyXor(pid: number, tid: number, sid: number): number {
  const p = pid >>> 0;
  return (tid ^ sid ^ (p >>> 16) ^ (p & 0xffff)) >>> 0;
}

export function isShinyPid(pid: number, tid: number, sid: number): boolean {
  return shinyXor(pid, tid, sid) < 8;
}

/** Chatot pitch (0-99) for a stream draw's top 32 bits. */
export function chatotPitch(top32: number): number {
  // ((r * 0x1FFF) >> 32) / 82; the product stays below 2^45, exact in a double.
  return Math.floor(Math.floor(((top32 >>> 0) * 0x1fff) / 0x100000000) / 82);
}
