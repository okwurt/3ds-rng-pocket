/**
 * Initial-advance calculation for BW: how many LCG advances the game
 * burns between boot and the first usable frame, for save loads and for
 * the new-game ID draw. Ported line by line from the house-verified
 * Python reference (probability-table walk).
 */
import { BwRng } from './bwrng';

/** One probability table; returns how many LCG calls it consumed. */
function probabilityTable(rng: BwRng): number {
  let count = 0;
  rng.next();
  count += 1;
  let r = rng.nextUInt(101);
  count += 1;
  if (r > 50) {
    rng.next();
    count += 1;
  }
  r = rng.nextUInt(101);
  count += 1;
  if (r > 30) {
    rng.next();
    count += 1;
  }
  r = rng.nextUInt(101);
  count += 1;
  if (r > 25) {
    r = rng.nextUInt(101);
    count += 1;
    if (r > 30) {
      rng.next();
      count += 1;
    }
  }
  r = rng.nextUInt(101);
  count += 1;
  if (r > 20) {
    r = rng.nextUInt(101);
    count += 1;
    if (r > 25) {
      r = rng.nextUInt(101);
      count += 1;
      if (r > 33) {
        rng.next();
        count += 1;
      }
    }
  }
  return count;
}

/** Save-load initial advances (five probability tables). */
export function initialAdvancesBw(seed: bigint): number {
  const rng = new BwRng(seed);
  let total = 0;
  for (let i = 0; i < 5; i++) total += probabilityTable(rng);
  return total;
}

/**
 * ID-draw initial advances, plus the RNG state after exactly that many
 * steps (the count starts at 2 and adds three probability tables).
 */
export function idStartBw(seed: bigint): { advances: number; rng: BwRng } {
  const rng = new BwRng(seed);
  let total = 2;
  for (let i = 0; i < 3; i++) total += probabilityTable(rng);
  rng.next();
  rng.next();
  return { advances: total, rng };
}

/** ID-draw initial advances only. */
export function initialAdvancesBwId(seed: bigint): number {
  return idStartBw(seed).advances;
}
