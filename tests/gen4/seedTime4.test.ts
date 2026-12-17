import { describe, expect, it } from 'vitest';
import { calculateTimes4, createSeed4 } from '../../src/engine/gen4/seedTime4';
import fixture from './seedtotime4.json';

/**
 * Gate: PokeFinder's published SeedTime4 vectors (Test/Gen4/
 * seedtotime4.json). Every published case must reproduce result for
 * result, in order, and every published result must round-trip back
 * to its seed through createSeed4.
 */
describe('SeedTime4 calculateTimes (seedtotime4.json)', () => {
  it.each(fixture.calculateTimes)('$name', (entry) => {
    const got = calculateTimes4(entry.seed, entry.year);
    expect(got).toEqual(entry.results);
  });

  it.each(fixture.calculateTimes)('$name results round-trip through createSeed4', (entry) => {
    for (const result of entry.results) {
      expect(createSeed4(result)).toBe(entry.seed >>> 0);
    }
  });
});

describe('createSeed4 layout', () => {
  it('packs month*day + minute + second into the top byte', () => {
    // 7*29 + 53 + 0 = 256, which wraps to top byte 0; seed 0 overall.
    expect(
      createSeed4({ year: 2000, month: 7, day: 29, hour: 0, minute: 53, second: 0, delay: 0 }),
    ).toBe(0);
  });
});
