import { describe, expect, it } from 'vitest';
import { runId6Search } from '../src/engine/gen6/searches';
import { runId7Search } from '../src/engine/gen7/searches';
import type { IdFilterOptions, IdResult6, IdResult7 } from '../src/engine/core/types';
import { formatEggSeedStr, toHex32, toHex64 } from '../src/engine/math/uint';

function formatId7Row(r: IdResult7): string {
  return [
    r.frame,
    String(r.tid).padStart(5, '0'),
    String(r.sid).padStart(5, '0'),
    String(r.tsv).padStart(4, '0'),
    r.trv,
    String(r.g7tid).padStart(6, '0'),
    r.clock,
    toHex64(r.randLo, r.randHi),
  ].join('|');
}

function formatId6Row(r: IdResult6): string {
  return [
    r.frame,
    String(r.tid).padStart(5, '0'),
    String(r.sid).padStart(5, '0'),
    String(r.tsv).padStart(4, '0'),
    r.trv,
    toHex32(r.rand),
    formatEggSeedStr(r.state),
  ].join('|');
}

function makeFilter(overrides: Partial<IdFilterOptions> = {}): IdFilterOptions {
  return {
    skip: false,
    idType: 3,
    regex: false,
    idList: [],
    tsvList: [],
    randList: [],
    ...overrides,
  };
}

describe('3DSRNGTool v1.0.6 ID RNG parity (ID7 & ID6)', () => {
  it('matches US/UM ID7 rows for seed 0x11223344 (corr=0) and clamps startFrame to 1132', () => {
    const expected = [
      '1132|53905|05006|3089|15|127121|2|5A08BD86138ED291',
      '1133|11062|07243|0887|13|688310|14|7B7340381C4B2B36',
      '1134|26359|51841|2759|6|478135|12|40F839BBCA8166F7',
      '1135|51699|21494|2464|5|682483|2|4BF1337853F6C9F3',
      '1136|11002|38071|3044|13|032058|16|201DCBA694B72AFA',
      '1137|35771|35396|0031|15|748027|16|6AAD512A8A448BBB',
    ];

    const res = runId7Search({
      kind: 'id',
      seed: 0x11223344,
      isUltra: true,
      startFrame: 1132,
      endFrame: 1137,
      clockCorrection: 0,
      filter: makeFilter({ skip: true }),
    });
    expect(res.truncated).toBe(false);
    expect(res.rows.map(formatId7Row)).toEqual(expected);

    const clamped = runId7Search({
      kind: 'id',
      seed: 0x11223344,
      isUltra: true,
      startFrame: 0,
      endFrame: 1137,
      clockCorrection: 0,
      filter: makeFilter({ skip: true }),
    });
    expect(clamped.rows.map(formatId7Row)).toEqual(expected);
  });

  it('matches US/UM ID7 rows for seed 0x11223344 with clockCorrection=7', () => {
    const expected = [
      '1132|53905|05006|3089|15|127121|9|5A08BD86138ED291',
      '1133|11062|07243|0887|13|688310|4|7B7340381C4B2B36',
      '1134|26359|51841|2759|6|478135|2|40F839BBCA8166F7',
      '1135|51699|21494|2464|5|682483|9|4BF1337853F6C9F3',
      '1136|11002|38071|3044|13|032058|6|201DCBA694B72AFA',
      '1137|35771|35396|0031|15|748027|6|6AAD512A8A448BBB',
    ];

    const res = runId7Search({
      kind: 'id',
      seed: 0x11223344,
      isUltra: true,
      startFrame: 1132,
      endFrame: 1137,
      clockCorrection: 7,
      filter: makeFilter({ skip: true }),
    });
    expect(res.rows.map(formatId7Row)).toEqual(expected);
  });

  it('matches S/M ID7 rows for high-bit seed 0xACB13F1B (corr=13) and clamps startFrame to 1012', () => {
    const expected = [
      '1012|04125|08967|0817|10|665437|13|44D8171F2307101D',
      '1013|38282|63524|1754|14|147146|13|402BD8E4F824958A',
      '1014|03336|24159|1333|7|287560|8|AF78172D5E5F0D08',
      '1015|49580|32555|3048|7|574060|1|CC28AD5A7F2BC1AC',
      '1016|39418|32454|3699|12|944762|0|467B4A627EC699FA',
      '1017|04868|17478|1396|2|443076|7|132C0EE844461304',
    ];

    const res = runId7Search({
      kind: 'id',
      seed: 0xacb13f1b,
      isUltra: false,
      startFrame: 1012,
      endFrame: 1017,
      clockCorrection: 13,
      filter: makeFilter({ skip: true }),
    });
    expect(res.rows.map(formatId7Row)).toEqual(expected);

    const clamped = runId7Search({
      kind: 'id',
      seed: 0xacb13f1b,
      isUltra: false,
      startFrame: 0,
      endFrame: 1017,
      clockCorrection: 13,
      filter: makeFilter({ skip: true }),
    });
    expect(clamped.rows.map(formatId7Row)).toEqual(expected);
  });

  it('matches US/UM ID7 rows for seed 0x7959A29B (5000..5005, corr=4) with 64-bit modU64 clocks', () => {
    const expected = [
      '5000|54704|51555|0461|3|763184|10|697517F5C963D5B0',
      '5001|53127|15854|3878|9|060871|14|9A0093693DEECF87',
      '5002|00324|25097|1588|13|757316|1|E69A01C962090144',
      '5003|58022|16993|2572|7|711270|3|E5AE01094261E2A6',
      '5004|19619|33938|3203|1|180387|10|C9DE067284924CA3',
      '5005|59232|55515|1019|11|290272|16|870651C9D8DBE760',
    ];

    const res = runId7Search({
      kind: 'id',
      seed: 0x7959a29b,
      isUltra: true,
      startFrame: 5000,
      endFrame: 5005,
      clockCorrection: 4,
      filter: makeFilter({ skip: true }),
    });
    expect(res.rows.every((r) => (r.randHi >>> 0) >= 0x80000000 || r.frame === 5000)).toBe(true);
    expect(res.rows.map(formatId7Row)).toEqual(expected);
  });

  it('matches IDFilters behavior across TID, SID, Full ID, G7TID, regex, TSV, and Rand', () => {
    const tidMatch = runId7Search({
      kind: 'id',
      seed: 0x7959a29b,
      isUltra: true,
      startFrame: 5000,
      endFrame: 5005,
      clockCorrection: 4,
      filter: makeFilter({ idType: 0, idList: ['00324'] }),
    });
    expect(tidMatch.rows.map((r) => r.frame)).toEqual([5002]);

    const sidMatch = runId7Search({
      kind: 'id',
      seed: 0x11223344,
      isUltra: true,
      startFrame: 1132,
      endFrame: 1137,
      clockCorrection: 0,
      filter: makeFilter({ idType: 1, idList: ['05006'] }),
    });
    expect(sidMatch.rows.map((r) => r.frame)).toEqual([1132]);

    const fullSlash = runId7Search({
      kind: 'id',
      seed: 0x11223344,
      isUltra: true,
      startFrame: 1132,
      endFrame: 1137,
      clockCorrection: 0,
      filter: makeFilter({ idType: 2, idList: ['53905/5006 // comment'] }),
    });
    expect(fullSlash.rows.map((r) => r.frame)).toEqual([1132]);

    const fullHex = runId7Search({
      kind: 'id',
      seed: 0x11223344,
      isUltra: true,
      startFrame: 1132,
      endFrame: 1137,
      clockCorrection: 0,
      filter: makeFilter({ idType: 2, idList: ['138ED291'] }),
    });
    expect(fullHex.rows.map((r) => r.frame)).toEqual([1132]);

    const g7tidPlain = runId7Search({
      kind: 'id',
      seed: 0x11223344,
      isUltra: true,
      startFrame: 1132,
      endFrame: 1137,
      clockCorrection: 0,
      filter: makeFilter({ idType: 3, idList: ['032058'] }),
    });
    expect(g7tidPlain.rows.map((r) => r.frame)).toEqual([1136]);

    const g7tidRegex = runId7Search({
      kind: 'id',
      seed: 0x11223344,
      isUltra: true,
      startFrame: 1132,
      endFrame: 1137,
      clockCorrection: 0,
      filter: makeFilter({ idType: 3, regex: true, idList: ['^03\\d{4}$'] }),
    });
    expect(g7tidRegex.rows.map((r) => r.frame)).toEqual([1136]);

    const tsvMatch = runId7Search({
      kind: 'id',
      seed: 0x11223344,
      isUltra: true,
      startFrame: 1132,
      endFrame: 1137,
      clockCorrection: 0,
      filter: makeFilter({ tsvList: ['0031'] }),
    });
    expect(tsvMatch.rows.map((r) => r.frame)).toEqual([1137]);

    const randMatch = runId7Search({
      kind: 'id',
      seed: 0x11223344,
      isUltra: true,
      startFrame: 1132,
      endFrame: 1137,
      clockCorrection: 0,
      filter: makeFilter({ randList: ['ca8166f7'] }),
    });
    expect(randMatch.rows.map((r) => r.frame)).toEqual([1134]);
  });

  it('matches Gen 6 ID6 rows from TinyMT state [0xddeeff00, 0x99aabbcc, 0x55667788, 0x11223344]', () => {
    const expected = [
      '0|54300|02007|3388|11|07D7D41C|11223344,55667788,99AABBCC,DDEEFF00',
      '1|11873|25517|1244|12|63AD2E61|AAD57F2A,E69AFDCC,55667788,99AABBCC',
      '2|19091|09374|1760|13|249E4A93|01459227,14CA3187,69EAEC22,55667788',
      '3|07025|42306|3043|3|A5421B71|792CA543,36260D68,9BBA2069,69EAEC22',
      '4|39751|02467|2350|4|09A39B47|0921B487,3631A07A,B9561C86,9BBA2069',
      '5|05136|61684|3662|4|F0F41410|B0D7CB7B,1E33B6A0,B941B194,B9561C86',
    ];

    const res = runId6Search({
      state: [0xddeeff00, 0x99aabbcc, 0x55667788, 0x11223344],
      minFrame: 0,
      maxFrame: 5,
    });
    expect(res.truncated).toBe(false);
    expect(res.rows.map(formatId6Row)).toEqual(expected);
  });
});
