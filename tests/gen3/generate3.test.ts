import { describe, expect, it } from 'vitest';
import {
  generate3,
  generateIdsFrlge3,
  generateIdsRs3,
  generateIdsXdColo3,
  type Gen3Method,
} from '../../src/engine/gen3/generate3';
import staticFixture from './static3.json';
import idFixture from './id3.json';

/**
 * Gate: PokeFinder's published StaticGenerator3 vectors
 * (Test/Gen3/static3.json). The generator test profile is TID 12345 /
 * SID 54321; every published result's PID, IVs, nature, Hidden Power,
 * ability bit, and shiny flag must reproduce. (Level/stats/gender in
 * the fixture are species-data outputs and are not part of the
 * engine's contract; gender is gated here as the raw gender value.)
 */
describe('StaticGenerator3 generate (static3.json)', () => {
  for (const entry of staticFixture.staticgenerator3.generate) {
    it(entry.name, () => {
      for (const result of entry.results) {
        const mon = generate3(entry.seed, entry.method as Gen3Method, result.advances, 12345, 54321);
        expect(mon.pid).toBe(result.pid);
        expect([...mon.ivs]).toEqual(result.ivs);
        expect(mon.nature).toBe(result.nature);
        expect(mon.hiddenPowerType).toBe(result.hiddenPower);
        expect(mon.hiddenPowerPower).toBe(result.hiddenPowerStrength);
        expect(mon.abilityBit).toBe(result.ability);
        expect(mon.shiny).toBe(result.shiny !== 0);
        expect(mon.genderValue).toBe(result.pid & 0xff);
      }
    });
  }
});

describe('generate3 method layouts', () => {
  it('Method 1 Reverse swaps the PID halves and keeps the Method 1 IVs', () => {
    const seed = 0x12345678;
    const forward = generate3(seed, 'Method1');
    const reverse = generate3(seed, 'Method1Reverse');
    expect(reverse.pid).toBe(((forward.pid & 0xffff) << 16) | (forward.pid >>> 16));
    expect(reverse.ivs).toEqual(forward.ivs);
  });
});

/**
 * Gate: PokeFinder's published IDGenerator3 vectors (Test/Gen3/
 * id3.json), all three sections, advances 0-9, states in order.
 */
describe('IDGenerator3 (id3.json)', () => {
  for (const entry of idFixture.xdcolo) {
    it(entry.name, () => {
      expect(generateIdsXdColo3(entry.seed)).toEqual(entry.results);
    });
  }
  for (const entry of idFixture.rs) {
    it(entry.name, () => {
      expect(generateIdsRs3(entry.seed)).toEqual(entry.results);
    });
  }
  for (const entry of idFixture.frlge) {
    it(entry.name, () => {
      expect(generateIdsFrlge3(entry.tid)).toEqual(entry.results);
    });
  }
});
