import { describe, expect, it } from 'vitest';
import { generate3, type Gen3Method } from '../../src/engine/gen3/generate3';
import { searchSeeds3, type SearchRequest3 } from '../../src/engine/gen3/search3';
import { POKE_RNG, lcrngJump, recoverIvSeeds } from '../../src/engine/gen4/lcrng';
import staticFixture from './static3.json';

/**
 * Gate: PokeFinder's published Gen 3 searcher vectors
 * (Test/Gen3/static3.json, staticsearcher3). The published results
 * are hit counts over the full 2^32 state space for an exact IV
 * spread, so the gate recovers the candidate IV states from the
 * spread (the shared LCRNG recovery, itself gated on PokeFinder's
 * recovery vectors), maps them back to seeds, and checks that the
 * recovered seed set has exactly the published size and that every
 * seed in it generates the spread. The bounded sweep itself is then
 * checked against those seeds window by window, and cross-checked
 * against brute-force generate3 filtering for every method.
 */

interface SearcherEntry {
  name: string;
  min: number[];
  max: number[];
  method: string;
  results: number;
}

const ENTRIES = (staticFixture.staticsearcher3 as { search: SearcherEntry[] }).search;

/** Recover the full-space seed set whose advance-0 IVs equal `ivs`. */
function recoverSeeds(method: Gen3Method, ivs: readonly number[]): number[] {
  const recoveryMethod = method === 'Method4' ? 'Method4' : 'Method1';
  const seeds: number[] = [];
  for (const s of recoverIvSeeds(POKE_RNG, recoveryMethod, ivs)) {
    // The recovered state carries IV word 1; in both Method 1 and
    // Method 4 that word is draw 2, i.e. the state 3 steps in.
    const seed = lcrngJump(POKE_RNG, s, -3);
    const mon = generate3(seed, method, 0);
    if ([...mon.ivs].every((v, i) => v === ivs[i])) {
      seeds.push(seed);
    }
  }
  return seeds.sort((a, b) => a - b);
}

function requestFor(entry: SearcherEntry, seedMin: number, seedMax: number): SearchRequest3 {
  return {
    method: entry.method as Gen3Method,
    tid: 0,
    sid: 0,
    seedMin,
    seedMax,
    ivMin: entry.min,
    ivMax: entry.max,
    natures: null,
    hiddenPowerType: null,
    shinyOnly: false,
  };
}

describe('StaticSearcher3 counts (static3.json staticsearcher3)', () => {
  for (const entry of ENTRIES) {
    it(`${entry.name} recovers exactly ${entry.results} seeds`, () => {
      const seeds = recoverSeeds(entry.method as Gen3Method, entry.min);
      expect(seeds.length).toBe(entry.results);
    });

    it(`${entry.name}: single-seed sweeps return exactly the recovered hits`, () => {
      const seeds = recoverSeeds(entry.method as Gen3Method, entry.min);
      for (const seed of seeds) {
        const out = searchSeeds3(requestFor(entry, seed, seed));
        expect(out.rows.length).toBe(1);
        expect(out.rows[0]!.seed).toBe(seed);
        expect([...out.rows[0]!.ivs]).toEqual(entry.min);
      }
    });

    it(`${entry.name}: a bounded sweep returns exactly the recovered seeds inside it`, () => {
      const seeds = recoverSeeds(entry.method as Gen3Method, entry.min);
      const hi = 0xffffff;
      const out = searchSeeds3(requestFor(entry, 0, hi));
      expect(out.rows.map((r) => r.seed)).toEqual(seeds.filter((s) => s <= hi));
      expect(out.seedsSearched).toBe(hi + 1);
    });
  }
});

describe('Searcher cross-check vs brute-force generate3', () => {
  const WINDOWS: [number, number][] = [
    [0, 199999],
    [0x7fff0000, 0x7fff0000 + 49999],
  ];
  const METHODS: Gen3Method[] = ['Method1', 'Method2', 'Method4', 'Method1Reverse'];

  for (const method of METHODS) {
    it(`${method} matches brute force with IV and nature filters`, () => {
      for (const [lo, hi] of WINDOWS) {
        const req: SearchRequest3 = {
          method, tid: 12345, sid: 54321, seedMin: lo, seedMax: hi,
          ivMin: [24, 24, 24, 24, 24, 24], ivMax: [31, 31, 31, 31, 31, 31],
          natures: new Set([0, 5, 10, 15, 20]), hiddenPowerType: null, shinyOnly: false,
        };
        const expected: number[] = [];
        for (let seed = lo; seed <= hi; seed++) {
          const mon = generate3(seed, method, 0, req.tid, req.sid);
          if (
            mon.ivs.every((v) => v >= 24) &&
            req.natures!.has(mon.nature)
          ) {
            expected.push(seed);
          }
        }
        const out = searchSeeds3(req);
        expect(out.rows.map((r) => r.seed)).toEqual(expected);
        for (const row of out.rows) {
          const mon = generate3(row.seed, method, 0, req.tid, req.sid);
          expect(row.pid).toBe(mon.pid);
          expect([...row.ivs]).toEqual([...mon.ivs]);
        }
      }
    });
  }

  it('matches brute force with Hidden Power and shiny filters', () => {
    const [lo, hi] = [0, 99999] as const;
    const hpReq: SearchRequest3 = {
      method: 'Method1', tid: 12345, sid: 54321, seedMin: lo, seedMax: hi,
      ivMin: [0, 0, 0, 0, 0, 0], ivMax: [31, 31, 31, 31, 31, 31],
      natures: null, hiddenPowerType: 15, shinyOnly: false,
    };
    const hpExpected: number[] = [];
    const shinyReq: SearchRequest3 = { ...hpReq, hiddenPowerType: null, shinyOnly: true };
    const shinyExpected: number[] = [];
    for (let seed = lo; seed <= hi; seed++) {
      const mon = generate3(seed, 'Method1', 0, hpReq.tid, hpReq.sid);
      if (mon.hiddenPowerType === 15) hpExpected.push(seed);
      if (mon.shiny) shinyExpected.push(seed);
    }
    expect(searchSeeds3(hpReq).rows.map((r) => r.seed)).toEqual(hpExpected);
    expect(searchSeeds3(shinyReq).rows.map((r) => r.seed)).toEqual(shinyExpected);
    expect(shinyExpected.length).toBeGreaterThan(0);
  });
});
