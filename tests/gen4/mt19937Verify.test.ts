import { describe, expect, it } from 'vitest';
import { MT19937 } from '../../src/engine/rng/mt19937';
import fixture from './mt.json';

/**
 * Gate: PokeFinder's published MT vectors (Test/RNG/mt.json), run
 * through the shared MT19937 module the Gen 5/6/7 engines already use.
 *
 * PokeFinder's conventions differ by one word between the two
 * sections: the advance section's result after advancing n is the
 * n-th word of the stream (1-based), i.e. advance(n - 1) steps plus
 * one nextU32() here; the jump section's result after jumping n is
 * the word at 0-based index n, i.e. advance(n) steps plus nextU32().
 */
describe('MT19937 next (mt.json)', () => {
  it.each(fixture.next)('$name', (entry) => {
    expect(new MT19937(entry.seed).nextU32()).toBe(entry.result);
  });
});

describe('MT19937 advance (mt.json)', () => {
  it.each(fixture.advance)('$name', (entry) => {
    const mt = new MT19937(entry.seed);
    mt.advance(entry.advances - 1);
    expect(mt.nextU32()).toBe(entry.result);
  });
});

describe('MT19937 block advance equivalence', () => {
  it('advance() matches single-stepping across block boundaries', () => {
    const fast = new MT19937(12345);
    const slow = new MT19937(12345);
    const n = 624 * 3 + 17;
    fast.advance(n);
    for (let i = 0; i < n; i++) slow.nextU32();
    for (let i = 0; i < 100; i++) {
      expect(fast.nextU32()).toBe(slow.nextU32());
    }
  });

  it('advance() from a mid-block index stays on the stream', () => {
    const fast = new MT19937(999);
    const slow = new MT19937(999);
    for (let i = 0; i < 100; i++) {
      fast.nextU32();
      slow.nextU32();
    }
    fast.advance(2000);
    for (let i = 0; i < 2000; i++) slow.nextU32();
    for (let i = 0; i < 100; i++) {
      expect(fast.nextU32()).toBe(slow.nextU32());
    }
  });
});

describe('MT19937 jump (mt.json)', () => {
  it(
    'reaches every published jump target from seed 0, cumulatively',
    () => {
      // All four jump entries share seed 0 and ascend; walk one stream
      // forward and check each target word as it passes.
      const entries = [...fixture.jump].sort((a, b) => a.advances - b.advances);
      const mt = new MT19937(0);
      let twists = 0;
      for (const entry of entries) {
        expect(entry.seed).toBe(0);
        mt.advance(entry.advances - twists);
        twists = entry.advances;
        expect(mt.nextU32(), entry.name).toBe(entry.result);
        twists = entry.advances + 1;
      }
    },
    300_000,
  );
});
