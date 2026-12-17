/**
 * Gen 5 IV stream: MT19937 seeded with the top 32 bits of the seed,
 * values taken as next() >> 27. Ported from the house-verified Python
 * reference; reuses the app's verified MT19937.
 *
 * IVs are returned in display order [HP, Atk, Def, SpA, SpD, Spe].
 */
import { MT19937 } from '../rng/mt19937';

export type Ivs5 = readonly [number, number, number, number, number, number];

/** Raw MT IV draws (each 0-31) after skipping `skip` draws. */
export function mtIvDraws(seed: bigint, skip: number, count = 6): number[] {
  const mt = new MT19937(Number((seed >> 32n) & 0xffffffffn));
  for (let i = 0; i < skip; i++) mt.nextU32();
  return Array.from({ length: count }, () => mt.nextU32() >>> 27);
}

/**
 * Stationary / wild IVs at an IV advance. The draws land in the order
 * HP, Atk, Def, Spe, SpA, SpD and are reordered here to display order.
 */
export function stationaryIvs(seed: bigint, ivAdvance = 0): Ivs5 {
  const d = mtIvDraws(seed, ivAdvance * 6);
  return [d[0]!, d[1]!, d[2]!, d[4]!, d[5]!, d[3]!];
}

/**
 * Roamer IVs at an IV advance. Roamers consume one extra MT draw before
 * the IVs (offset +1 at IV advance 0), and the draw order permutes:
 * the draws assign HP, Atk, Def, SpD, Spe, SpA.
 */
export function roamerIvs(seed: bigint, ivAdvance = 0): Ivs5 {
  const d = mtIvDraws(seed, 1 + ivAdvance * 6);
  return [d[0]!, d[1]!, d[2]!, d[5]!, d[3]!, d[4]!];
}
