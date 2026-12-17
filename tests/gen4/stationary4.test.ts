import { describe, expect, it } from 'vitest';
import {
  appointmentsForSeed4,
  generateStationary4,
  searchStationary4,
  PASS_ALL_FILTER4,
  type Gen4Lead,
  type Gen4Method,
  type StationaryFilter4,
  type StationaryTemplate4,
} from '../../src/engine/gen4/stationary4';
import { calculateTimes4, createSeed4 } from '../../src/engine/gen4/seedTime4';
import staticFixture from './static4.json';

/**
 * Gate: PokeFinder's published Gen 4 stationary vectors
 * (Test/Gen4/static4.json). The generator test profile is TID 12345 /
 * SID 54321, generator parameters initialAdvances 0, maxAdvances 9,
 * offset 0, pass-all filter. Every published state must reproduce:
 * advances, PID, IVs, nature, ability, shiny, gender, Hidden Power
 * and level. Species data (level from the fixture itself; gender
 * ratio and shiny lock are the species' published personal data).
 */

interface FixtureResult {
  advances: number;
  pid: number;
  nature: number;
  ivs: number[];
  ability: number;
  shiny: number;
  gender: number;
  hiddenPower: number;
  hiddenPowerStrength: number;
  level: number;
}

interface FixtureEntry {
  name: string;
  seed: number;
  lead?: string;
  results: FixtureResult[];
}

const TID = 12345;
const SID = 54321;

/** Species facts keyed by fixture entry name: [genderRatio, shiny]. */
const SPECIES: Record<string, { genderRatio: number; shiny: StationaryTemplate4['shiny'] }> = {
  Manaphy: { genderRatio: 255, shiny: 'natural' },
  'Lake of Rage Gyrados': { genderRatio: 127, shiny: 'always' },
  Articuno: { genderRatio: 255, shiny: 'natural' },
  Registeel: { genderRatio: 255, shiny: 'natural' },
  'Heatran Cute Charm': { genderRatio: 127, shiny: 'natural' },
  'Giratina Synchronize': { genderRatio: 255, shiny: 'natural' },
  'Lapras Cute Charm': { genderRatio: 127, shiny: 'natural' },
  'Ho-Oh Synchronize': { genderRatio: 255, shiny: 'natural' },
};

function templateFor(entry: FixtureEntry): StationaryTemplate4 {
  const species = SPECIES[entry.name];
  if (!species) throw new Error(`No species data for fixture entry ${entry.name}`);
  return {
    name: entry.name,
    level: entry.results[0]!.level,
    genderRatio: species.genderRatio,
    shiny: species.shiny,
  };
}

function leadFor(entry: FixtureEntry): Gen4Lead {
  switch (entry.lead ?? 'None') {
    case 'None':
      return { kind: 'none' };
    case 'CuteCharmF':
      return { kind: 'cuteCharmF' };
    case 'CuteCharmM':
      return { kind: 'cuteCharmM' };
    case 'Synchronize':
      // The fixture's generic Synchronize lead is nature index 0.
      return { kind: 'synchronize', nature: 0 };
    default:
      throw new Error(`Unhandled fixture lead ${entry.lead}`);
  }
}

const SECTIONS: [string, Gen4Method][] = [
  ['generateMethod1', 'Method1'],
  ['generateMethodJ', 'MethodJ'],
  ['generateMethodK', 'MethodK'],
];

describe('StaticGenerator4 generate (static4.json)', () => {
  for (const [section, method] of SECTIONS) {
    const entries = (staticFixture.staticgenerator4 as Record<string, FixtureEntry[]>)[section]!;
    for (const entry of entries) {
      it(`${method} reproduces ${entry.name} (${entry.results.length} states)`, () => {
        const states = generateStationary4(
          entry.seed, method, leadFor(entry), templateFor(entry), TID, SID, 0, 9, 0,
          PASS_ALL_FILTER4,
        );
        expect(states.length).toBe(entry.results.length);
        states.forEach((state, i) => {
          const want = entry.results[i]!;
          expect(state.advances).toBe(want.advances);
          expect(state.pid).toBe(want.pid);
          expect([...state.ivs]).toEqual(want.ivs);
          expect(state.nature).toBe(want.nature);
          expect(state.abilityBit).toBe(want.ability);
          expect(state.shiny).toBe(want.shiny);
          expect(state.gender).toBe(want.gender);
          expect(state.hiddenPowerType).toBe(want.hiddenPower);
          expect(state.hiddenPowerPower).toBe(want.hiddenPowerStrength);
          expect(state.level).toBe(want.level);
        });
      });
    }
  }
});

describe('Stationary searcher (bounded, over fixture seeds)', () => {
  const ALL_31: StationaryFilter4 = {
    ...PASS_ALL_FILTER4,
    ivMin: [31, 31, 31, 31, 31, 31],
    ivMax: [31, 31, 31, 31, 31, 31],
  };

  it('a bounded search over seed 0 returns exactly the fixture states', () => {
    // Seed 0 is top byte 0, hour 0, low word 0: year 2000, delay 0.
    const cases: [Gen4Method, FixtureEntry][] = [
      ['Method1', (staticFixture.staticgenerator4 as Record<string, FixtureEntry[]>).generateMethod1![0]!],
      ['MethodJ', (staticFixture.staticgenerator4 as Record<string, FixtureEntry[]>).generateMethodJ![0]!],
      ['MethodK', (staticFixture.staticgenerator4 as Record<string, FixtureEntry[]>).generateMethodK![0]!],
    ];
    for (const [method, entry] of cases) {
      expect(entry.seed).toBe(0);
      const out = searchStationary4({
        tid: TID, sid: SID, method, lead: leadFor(entry), template: templateFor(entry),
        filter: PASS_ALL_FILTER4,
        delayMin: 0, delayMax: 0, yearMin: 2000, yearMax: 2000,
        targetSecond: null, minAdvances: 0, maxAdvances: 9,
      });
      const mine = out.rows.filter((row) => row.seed === 0);
      expect(mine.length).toBe(entry.results.length);
      mine.forEach((row, i) => {
        const want = entry.results[i]!;
        expect(row.advances).toBe(want.advances);
        expect(row.pid).toBe(want.pid);
        expect([...row.ivs]).toEqual(want.ivs);
        expect(row.nature).toBe(want.nature);
      });
    }
  });

  it('seed enumeration is complete and filter-exact over a small window', () => {
    const template: StationaryTemplate4 = {
      name: 'Manaphy', level: 1, genderRatio: 255, shiny: 'natural',
    };
    const req = {
      tid: TID, sid: SID, method: 'Method1' as Gen4Method, lead: { kind: 'none' } as Gen4Lead,
      template, filter: ALL_31,
      delayMin: 0, delayMax: 3, yearMin: 2000, yearMax: 2000,
      targetSecond: null, minAdvances: 0, maxAdvances: 9,
    };
    const out = searchStationary4(req);
    // Independent brute force over the same seed space.
    const expected: { seed: number; advances: number; pid: number }[] = [];
    for (let delay = 0; delay <= 3; delay++) {
      const low = (delay + 0) & 0xffff;
      for (let top = 0; top < 256; top++) {
        for (let hour = 0; hour < 24; hour++) {
          const seed = ((top << 24) | (hour << 16) | low) >>> 0;
          for (const state of generateStationary4(seed, 'Method1', req.lead, template, TID, SID, 0, 9, 0, ALL_31)) {
            expected.push({ seed, advances: state.advances, pid: state.pid });
          }
        }
      }
    }
    expect(out.rows.map((r) => ({ seed: r.seed, advances: r.advances, pid: r.pid }))).toEqual(expected);
    expect(out.seedsSearched).toBe(4 * 256 * 24);
  });

  it('appointments at second 0 match calculateTimes4 exactly', () => {
    for (const seed of [0, 0x12345678, 0xdeadbeef, 0x0a171234]) {
      for (const year of [2000, 2025, 2026]) {
        const mine = appointmentsForSeed4(seed, year, 0);
        const theirs = calculateTimes4(seed, year);
        expect(mine.length).toBe(theirs.length);
        mine.forEach((appt, i) => {
          const want = theirs[i]!;
          expect(appt.month).toBe(want.month);
          expect(appt.day).toBe(want.day);
          expect(appt.hour).toBe(want.hour);
          expect(appt.minute).toBe(want.minute);
          expect(appt.second).toBe(0);
          expect(appt.delay).toBe(want.delay);
        });
      }
    }
  });

  it('every appointment round-trips through createSeed4', () => {
    for (const seed of [0, 0x12345678, 0x0a171234]) {
      for (const appt of appointmentsForSeed4(seed, 2026, null)) {
        expect(createSeed4(appt)).toBe(seed >>> 0);
      }
      for (const appt of appointmentsForSeed4(seed, 2026, 30)) {
        expect(appt.second).toBe(30);
        expect(createSeed4(appt)).toBe(seed >>> 0);
      }
    }
  });
});
