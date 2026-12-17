/**
 * Gen 5 new-game ID generation (BW1): from the ID initial advances, each
 * subsequent advance draws one 32-bit value whose low half is the TID
 * and high half is the SID. Ported from the house-verified Python
 * reference; validated against PokeFinder's id5.json vector.
 */
import { idStartBw } from './initialAdvances5';

export interface IdDraw5 {
  advances: number;
  tid: number;
  sid: number;
  /** PokeFinder Gen 5 TSV scale: (tid ^ sid) >> 3, range 0-8191. */
  tsvGen5: number;
  /** Modern (Gen 6+) TSV scale: (tid ^ sid) >> 4, range 0-4095. */
  tsvModern: number;
}

export function tsvGen5(tid: number, sid: number): number {
  return (tid ^ sid) >> 3;
}

export function tsvModern(tid: number, sid: number): number {
  return (tid ^ sid) >> 4;
}

/** ID draws for advances initial..initial+maxAdvances. */
export function idDraws(seed: bigint, maxAdvances: number): IdDraw5[] {
  if (!Number.isSafeInteger(maxAdvances) || maxAdvances < 0) {
    throw new RangeError(`Invalid max advances: ${maxAdvances}`);
  }
  const { advances: adv0, rng } = idStartBw(seed);
  const out: IdDraw5[] = [];
  for (let cnt = 0; cnt <= maxAdvances; cnt++) {
    const rand = rng.nextUInt(0xffffffff);
    const tid = rand & 0xffff;
    const sid = rand >>> 16;
    out.push({
      advances: adv0 + cnt,
      tid,
      sid,
      tsvGen5: tsvGen5(tid, sid),
      tsvModern: tsvModern(tid, sid),
    });
  }
  return out;
}
