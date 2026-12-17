/**
 * Gen 4 seed <-> date/time/delay conversion, matching PokeFinder's
 * SeedTime4 observable behavior exactly (gated on Test/Gen4/
 * seedtotime4.json: all four published cases reproduce result for
 * result, in order).
 *
 * Seed layout (32 bits):
 *   top byte   = (month * day + minute + second) mod 256
 *   next byte  = hour
 *   low 16     = delay + (year - 2000), mod 2^16
 *
 * calculateTimes inverts a seed for one year. Per the published
 * vectors it enumerates month / day / minute with the second fixed at
 * 0 (the seconds contribution is folded into the top-byte sum when a
 * seed is created, but the calculator's search space is seconds = 0),
 * and reports delay as an unsigned 32-bit value: (low 16 bits) -
 * (year - 2000), wrapping. For years after 2000 with a small low word
 * that wrap is exactly what the vectors show (e.g. seed 0 in 2025
 * reports delay 4294967271, i.e. -25 as u32).
 */

export interface SeedTime4 {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  /** Unsigned 32-bit delay as reported by the calculator. */
  delay: number;
}

/** Build the seed for a boot at the given date/time with the given delay. */
export function createSeed4(time: Omit<SeedTime4, 'delay'> & { delay: number }): number {
  const { year, month, day, hour, minute, second, delay } = time;
  const top = (month * day + minute + second) & 0xff;
  const low = ((delay + (year - 2000)) >>> 0) & 0xffff;
  return ((top << 24) | ((hour & 0xff) << 16) | low) >>> 0;
}

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    return leap ? 29 : 28;
  }
  return DAYS_IN_MONTH[month - 1]!;
}

/**
 * Every (month, day, hour, minute) in `year` whose boot produces
 * `seed`, in the vectors' enumeration order (month, then day, then
 * minute ascending; second fixed at 0; hour taken from the seed).
 */
export function calculateTimes4(seed: number, year: number): SeedTime4[] {
  const s = seed >>> 0;
  const top = (s >>> 24) & 0xff;
  const hour = (s >>> 16) & 0xff;
  const delay = ((s & 0xffff) - (year - 2000)) >>> 0;
  const out: SeedTime4[] = [];
  for (let month = 1; month <= 12; month++) {
    const dim = daysInMonth(year, month);
    for (let day = 1; day <= dim; day++) {
      for (let minute = 0; minute < 60; minute++) {
        if (((month * day + minute) & 0xff) === top) {
          out.push({ year, month, day, hour, minute, second: 0, delay });
        }
      }
    }
  }
  return out;
}
