import { describe, expect, it } from 'vitest';
import { generate3, type Gen3Method, type Ivs3 } from '../../src/engine/gen3/generate3';
import {
  calculateIvs3,
  calculateOriginSeed3,
  calculatePidsFromIvs3,
} from '../../src/engine/gen3/tools3';
import pidToIvFixture from './pidtoivcalculator.json';
import seedToTimeFixture from './seedtotime3.json';

/**
 * Gate: PokeFinder's published PIDToIVCalculator vectors
 * (Test/Gen3/pidtoivcalculator.json). Every published case must
 * reproduce result for result, in order: PokeRNG Method 1/2/4 per
 * recovered candidate, then XDColo, then Channel.
 */
describe('PIDToIVCalculator calculateIVs (pidtoivcalculator.json)', () => {
  it.each(pidToIvFixture.calculateIVs)('$name', (entry) => {
    const got = calculateIvs3(entry.pid).map((r) => ({
      seed: r.seed,
      method: r.method,
      ivs: [...r.ivs],
    }));
    const expected = entry.results.map((r) => ({ seed: r.seed, method: r.method, ivs: r.ivs }));
    expect(got).toEqual(expected);
  });
});

/**
 * Gate: seedtotime3.json's calculateOriginSeed cases (the gated half
 * of the Gen 3 seed-to-time vectors; calculateTimes is deliberately
 * not implemented — see tools3.ts header).
 */
describe('SeedToTimeCalculator3 calculateOriginSeed (seedtotime3.json)', () => {
  it.each(seedToTimeFixture.calculateOriginSeed)('$name', (entry) => {
    expect(calculateOriginSeed3(entry.seed)).toEqual(entry.result);
  });
});

/**
 * IVs -> PID has no published Gen 3 fixture; it is covered by
 * round-trip: a generated mon's IVs + nature must recover its own
 * (seed, PID, method), and every recovered candidate must regenerate
 * the exact IVs it was recovered from.
 */
describe('calculatePidsFromIvs3 round-trip', () => {
  const cases: { seed: number; method: Gen3Method }[] = [
    { seed: 0, method: 'Method1' },
    { seed: 0x12345678, method: 'Method1' },
    { seed: 0xdeadbeef, method: 'Method2' },
    { seed: 0x0badf00d, method: 'Method4' },
    { seed: 0x55555555, method: 'Method1Reverse' },
    { seed: 0xabcdef01, method: 'Method1Reverse' },
  ];
  it.each(cases)('seed $seed $method', ({ seed, method }) => {
    const mon = generate3(seed, method);
    const results = calculatePidsFromIvs3(mon.ivs, mon.nature);
    expect(
      results.some((r) => r.seed === (seed >>> 0) && r.pid === mon.pid && r.method === method),
    ).toBe(true);
    for (const r of results) {
      const regen = generate3(r.seed, r.method);
      expect(regen.pid).toBe(r.pid);
      expect([...regen.ivs]).toEqual([...mon.ivs]);
    }
  });

  it('rejects an out-of-range nature', () => {
    const ivs: Ivs3 = [31, 31, 31, 31, 31, 31];
    expect(() => calculatePidsFromIvs3(ivs, 25)).toThrow(RangeError);
  });
});
