import { describe, expect, it } from 'vitest';
import {
  Lcrng,
  POKE_RNG,
  XD_RNG,
  lcrngDistance,
  lcrngJump,
  lcrngNext,
  lcrngPrev,
  recoverIvSeeds,
  recoverPidSeeds,
  recoverXdPidSeeds,
  type LcrngParams,
} from '../../src/engine/gen4/lcrng';
import lcrngFixture from './lcrng.json';
import lcrngReverseFixture from './lcrngreverse.json';

/**
 * Gate: PokeFinder's published LCRNG vectors (Test/RNG/lcrng.json and
 * lcrngreverse.json), reproduced state for state. The vectors exercise
 * three parameter sets in a fixed order and report (forward, backward)
 * result pairs per set:
 *   set 0: mult 0x6C078965, inc 1 (covered because the gate covers it;
 *          Gen 4 generation does not use this set)
 *   set 1: PokeRNG 0x41C64E6D / 0x6073 (the Gen 4 LCRNG)
 *   set 2: XDRNG 0x343FD / 0x269EC3
 *
 * Out of scope: lcrngreverse.json's recoverChannelIV section. Its
 * returned states do not sit at the first IV draw the way the PokeRNG
 * and XDRNG recoveries do (different field layout, verified against
 * the fixture), so Channel recovery is not asserted here.
 */
const SETS: LcrngParams[] = [
  { mult: 0x6c078965, inc: 1 },
  POKE_RNG,
  XD_RNG,
];

interface PairEntry {
  name: string;
  results: number[];
}

function expectPairs(entry: PairEntry, got: (set: LcrngParams) => [number, number]) {
  SETS.forEach((params, i) => {
    const [forward, backward] = got(params);
    expect(forward, `${entry.name} set ${i} forward`).toBe(entry.results[i * 2]);
    expect(backward, `${entry.name} set ${i} backward`).toBe(entry.results[i * 2 + 1]);
  });
}

describe('LCRNG next/prev (lcrng.json)', () => {
  it.each(lcrngFixture.next)('$name', (entry) => {
    expectPairs(entry, (p) => [lcrngNext(p, entry.seed), lcrngPrev(p, entry.seed)]);
  });
});

describe('LCRNG advance (lcrng.json)', () => {
  it.each(lcrngFixture.advance)('$name', (entry) => {
    expectPairs(entry, (p) => [
      lcrngJump(p, entry.seed, entry.advances),
      lcrngJump(p, entry.seed, -entry.advances),
    ]);
  });
});

describe('LCRNG jump (lcrng.json)', () => {
  it.each(lcrngFixture.jump)('$name', (entry) => {
    expectPairs(entry, (p) => [
      lcrngJump(p, entry.seed, entry.advances),
      lcrngJump(p, entry.seed, -entry.advances),
    ]);
  });
});

describe('LCRNG distance (lcrng.json)', () => {
  it.each(lcrngFixture.distance)('$name', (entry) => {
    expectPairs(entry, (p) => [
      lcrngDistance(p, entry.start, entry.end),
      lcrngDistance(p, entry.end, entry.start),
    ]);
  });
});

describe('Lcrng stream class', () => {
  it('steps forward and backward around a seed', () => {
    const rng = new Lcrng(POKE_RNG, 0);
    expect(rng.next()).toBe(24691);
    expect(rng.prev()).toBe(0);
    rng.jump(5);
    expect(rng.getState()).toBe(lcrngJump(POKE_RNG, 0, 5));
    const clone = rng.clone();
    expect(clone.next()).toBe(rng.next());
  });
});

describe('PID seed recovery (lcrngreverse.json)', () => {
  it.each(lcrngReverseFixture.recoverPokeRNGPID_data)('$name', (entry) => {
    expect(recoverPidSeeds(POKE_RNG, entry.pid)).toEqual(entry.results);
  });
  it.each(lcrngReverseFixture.recoverXDRNGPID)('$name', (entry) => {
    expect(recoverXdPidSeeds(entry.pid)).toEqual(entry.results);
  });
});

describe('IV seed recovery (lcrngreverse.json)', () => {
  // The candidate SETS reproduce exactly for every entry. PokeFinder's
  // result ORDER does not follow a single monotone enumeration key
  // across entries (checked against step-relative keys in both
  // directions), so the sets are compared order-insensitively; the
  // PID recoveries above do reproduce in order.
  const sorted = (xs: readonly number[]) => [...xs].sort((a, b) => a - b);
  it.each(lcrngReverseFixture.recoverPokeRNGIV)('$name', (entry) => {
    const method = entry.method === 'Method4' ? 'Method4' : 'Method1';
    expect(sorted(recoverIvSeeds(POKE_RNG, method, entry.ivs))).toEqual(sorted(entry.results));
  });
  it.each(lcrngReverseFixture.recoverXDRNGIV)('$name', (entry) => {
    expect(sorted(recoverIvSeeds(XD_RNG, 'Method1', entry.ivs))).toEqual(sorted(entry.results));
  });
});
