import { describe, expect, it } from 'vitest';
import {
  BwRng,
  NATURES,
  abilityOfPid,
  chatotPitch,
  computeSeed,
  idDraws,
  initialAdvancesBw,
  initialAdvancesBwId,
  keypressValue,
  lcgJump,
  missingCalibration5,
  mtIvDraws,
  natureOfPid,
  nazoBw,
  parseMac5,
  pidAtAdvance,
  roamerIvs,
  sha1DigestWords,
  shinyXor,
  stationaryIvs,
  tsvGen5,
  tsvModern,
  withConsole5,
  type Gen5Profile,
} from '../../src/engine';

// ---------------------------------------------------------------------------
// PokeFinder published vectors (Test/RNG/sha1.json, BW1 entries only; the
// profile is ENG / DS / MAC 41860346966 / VFrame 5 / GxStat 6 / no keypress,
// hashed at PokeFinder's default dates 2000-01-01 00:00 and 12:00).
// ---------------------------------------------------------------------------

function shaProfile(game: 'black' | 'white', vcount: number): Gen5Profile {
  return {
    game,
    language: 'english',
    console: 'ds',
    mac: 41860346966,
    timer0Min: null,
    timer0Max: null,
    vcount,
    vframe: 5,
    gxstat: 6,
  };
}

const SHA_VECTORS = [
  { game: 'black', timer0: 1544, vcount: 46, hour: 0, seed: 6812116909077463616n },
  { game: 'black', timer0: 1544, vcount: 46, hour: 12, seed: 12618516553663214562n },
  { game: 'white', timer0: 1569, vcount: 47, hour: 0, seed: 12718926928427950449n },
  { game: 'white', timer0: 1569, vcount: 47, hour: 12, seed: 8449681635637948927n },
] as const;

describe('Gen 5 seed construction (PokeFinder sha1.json vectors)', () => {
  it.each(SHA_VECTORS)('$game timer0=$timer0 hour=$hour', ({ game, timer0, vcount, hour, seed }) => {
    const got = computeSeed(shaProfile(game, vcount), timer0, keypressValue(0), {
      year: 2000, month: 1, day: 1, hour, minute: 0, second: 0,
    });
    expect(got).toBe(seed);
  });

  it('SHA-1 core matches the FIPS "abc" vector', () => {
    const words = sha1DigestWords(new TextEncoder().encode('abc'));
    expect(words.map((w) => w.toString(16).padStart(8, '0')).join(''))
      .toBe('a9993e364706816aba3e25717850c26c9cd0d89d');
  });
});

// ---------------------------------------------------------------------------
// PokeFinder published ID vector (Test/Gen5/id5.json, "Black": seed 0,
// advances 25-34).
// ---------------------------------------------------------------------------

const ID5_EXPECTED = [
  [25, 18185, 39382, 7131], [26, 45109, 2547, 5944], [27, 33963, 62051, 3801],
  [28, 48671, 57259, 3126], [29, 20018, 10415, 3283], [30, 16700, 11109, 3403],
  [31, 17216, 3711, 2471], [32, 5565, 2362, 912], [33, 33146, 38423, 749],
  [34, 49315, 21809, 4786],
] as const;

describe('Gen 5 ID generation (PokeFinder id5.json vector)', () => {
  it('reproduces all 10 states from seed 0', () => {
    const rows = idDraws(0n, 9).map((d) => [d.advances, d.tid, d.sid, d.tsvGen5]);
    expect(rows).toEqual(ID5_EXPECTED.map((r) => [...r]));
  });
});

// ---------------------------------------------------------------------------
// Gen 5 crash-course worked example, seed 107F0E74BE890E98.
// ---------------------------------------------------------------------------

const COURSE_SEED = 0x107f0e74be890e98n;

describe('Gen 5 crash-course worked example', () => {
  it('initial advances (BW save load) == 49', () => {
    expect(initialAdvancesBw(COURSE_SEED)).toBe(49);
  });

  it('PID / nature / ability rows at advances 49-58', () => {
    const rng = new BwRng(COURSE_SEED);
    const tops = Array.from({ length: 90 }, () => rng.nextU32());
    const rows: [number, string, number][] = [
      [0xede08b65, 'Gentle', 0], [0x22b0ebb8, 'Gentle', 0],
      [0x00bf92cb, 'Gentle', 1], [0x74ffa3f1, 'Lonely', 1],
      [0xbfd43185, 'Lonely', 0], [0x4bb8273d, 'Bold', 0],
      [0x6a55b678, 'Sassy', 1], [0x52c87093, 'Adamant', 0],
      [0xfc63e4a5, 'Relaxed', 1], [0xb9f2ad26, 'Calm', 0],
    ];
    rows.forEach(([pidExp, natExp, abExp], k) => {
      const pid = tops[49 + 2 * k]!;
      const nature = NATURES[Math.floor((tops[50 + 2 * k]! * 25) / 0x100000000)]!;
      expect(pid, `row ${k} pid`).toBe(pidExp);
      expect(nature, `row ${k} nature`).toBe(natExp);
      expect(abilityOfPid(pid), `row ${k} ability`).toBe(abExp);
    });
  });

  it('Chatot pitches from advance 49 == H92 H84 L13 H87 L0 H85 M45 L6', () => {
    const rng = new BwRng(COURSE_SEED);
    const tops = Array.from({ length: 90 }, () => rng.nextU32());
    const pitches = Array.from({ length: 8 }, (_, k) => chatotPitch(tops[49 + k]!));
    expect(pitches).toEqual([92, 84, 13, 87, 0, 85, 45, 6]);
    const band = (p: number) => (p < 20 ? 'L' : p < 40 ? 'ML' : p < 60 ? 'M' : p < 80 ? 'MH' : 'H');
    expect(pitches.map(band)).toEqual(['H', 'H', 'L', 'H', 'L', 'H', 'M', 'L']);
  });

  it('IVs at IV advance 0 == 23/26/4/0/13/4 (draw order HP/Atk/Def/Spe/SpA/SpD)', () => {
    expect(mtIvDraws(COURSE_SEED, 0)).toEqual([23, 26, 4, 0, 13, 4]);
    expect(stationaryIvs(COURSE_SEED, 0)).toEqual([23, 26, 4, 13, 4, 0]);
  });

  it('manual ID trace: advances 32, TID 65489, SID 55186', () => {
    expect(initialAdvancesBwId(COURSE_SEED)).toBe(32);
    const first = idDraws(COURSE_SEED, 0)[0]!;
    expect([first.advances, first.tid, first.sid]).toEqual([32, 65489, 55186]);
    expect(tsvGen5(65489, 55186)).toBe(1288);
    expect(tsvModern(65489, 55186)).toBe(644);
  });
});

// ---------------------------------------------------------------------------
// Wallace golden cases (real retail hunts, TID 0 / SID 15217).
// ---------------------------------------------------------------------------

describe('Wallace golden case 1: seed 9ACD00021935E659', () => {
  const seed = 0x9acd00021935e659n;

  it('roamer IVs at IV advance 0 == 23/8/26/31/31/24', () => {
    expect(roamerIvs(seed, 0)).toEqual([23, 8, 26, 31, 31, 24]);
  });

  it('PID at advance 1926 is E78ADCF9 (Impish, shiny XOR 2)', () => {
    const pid = pidAtAdvance(seed, 1926);
    expect(pid).toBe(0xe78adcf9);
    expect(natureOfPid(pid)).toBe('Impish');
    expect(shinyXor(pid, 0, 15217)).toBe(2);
  });
});

describe('Wallace golden case 2: seed FEA91310E76EB259', () => {
  const seed = 0xfea91310e76eb259n;

  it('roamer IVs at IV advance 0 == 23/21/18/15/25/31', () => {
    expect(roamerIvs(seed, 0)).toEqual([23, 21, 18, 15, 25, 31]);
  });

  it('PID at advance 1872 is 29E71295 (Naughty, shiny XOR 3)', () => {
    const pid = pidAtAdvance(seed, 1872);
    expect(pid).toBe(0x29e71295);
    expect(natureOfPid(pid)).toBe('Naughty');
    expect(shinyXor(pid, 0, 15217)).toBe(3);
  });

  it('PIDs at advances 1691 and 1717 are both Docile', () => {
    expect(natureOfPid(pidAtAdvance(seed, 1691))).toBe('Docile');
    expect(natureOfPid(pidAtAdvance(seed, 1717))).toBe('Docile');
  });
});

// ---------------------------------------------------------------------------
// Engine mechanics.
// ---------------------------------------------------------------------------

describe('Gen 5 engine mechanics', () => {
  it('LCG jump matches step-by-step iteration', () => {
    const seed = 0x0123456789abcdefn;
    const rng = new BwRng(seed);
    for (let i = 0; i < 1000; i++) rng.next();
    expect(lcgJump(seed, 1000)).toBe(rng.getState());
    expect(lcgJump(seed, 0)).toBe(seed);
  });

  it('parseMac5 handles house formats', () => {
    expect(parseMac5('E0-E7-51-EC-2F-7B')).toBe(0xe0e751ec2f7b);
    expect(parseMac5('00-09-BF-51-31-CB')).toBe(0x0009bf5131cb);
  });

  it('console toggle clears console-specific calibration', () => {
    const profile: Gen5Profile = {
      game: 'black', language: 'english', console: 'ds', mac: 0x0009bf5131cb,
      timer0Min: 0xc7c, timer0Max: 0xc7d, vcount: 60, vframe: 6, gxstat: 6,
    };
    expect(missingCalibration5(profile)).toEqual([]);
    const on3ds = withConsole5(profile, '3ds');
    expect(on3ds.console).toBe('3ds');
    expect(on3ds.vframe).toBe(8);
    expect(missingCalibration5(on3ds)).toEqual(['timer0Min', 'timer0Max', 'vcount']);
  });

  it('nazo words for English Black on DS start with the swapped base', () => {
    expect(nazoBw(0x022160b0)[0]).toBe(0xb0602102);
  });
});
