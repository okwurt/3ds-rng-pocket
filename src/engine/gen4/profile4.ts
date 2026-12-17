/**
 * Gen 4 (Diamond / Pearl / Platinum / HeartGold / SoulSilver) profile:
 * the console + cartridge parameters that feed seed construction.
 * Gen 4 seeds are date + time + delay, so what a profile calibrates is
 * a delay window and a target second, not a Timer0 range. Calibration
 * is done with EonTimer plus in-game checks (the Pokétch Coin Flip app
 * in DPPt, Elm/Joey phone calls in HGSS).
 *
 * No delay window is fixed by the literature: the window a given
 * console + cartridge hits is a property of that hardware pair and
 * only exists once it has been calibrated. Console presets therefore
 * carry nulls rather than invented numbers, and switching console
 * clears the calibration, mirroring the Gen 5 profile's rule.
 */

export type Gen4Game = 'diamond' | 'pearl' | 'platinum' | 'heartgold' | 'soulsilver';

export type Gen4Family = 'dppt' | 'hgss';

export type Gen4Console = 'dslite' | 'dsi' | '3ds';

export function familyOfGame4(game: Gen4Game): Gen4Family {
  return game === 'heartgold' || game === 'soulsilver' ? 'hgss' : 'dppt';
}

export interface Gen4Profile {
  game: Gen4Game;
  console: Gen4Console;
  /** Calibrated delay window; null until the profile is calibrated. */
  delayMin: number | null;
  delayMax: number | null;
  /** EonTimer target second for this console; null until calibrated. */
  targetSecond: number | null;
  /**
   * Set once the delay window has been confirmed in game (coin flips
   * or phone calls). A profile with numbers but no confirmation is
   * filled in, not calibrated.
   */
  calibrated: boolean;
}

export interface Gen4ConsolePreset {
  console: Gen4Console;
  /** No literature-fixed delay window exists; calibration sets it. */
  delayMin: number | null;
  delayMax: number | null;
  targetSecond: number | null;
}

export const GEN4_CONSOLE_PRESETS: Record<Gen4Console, Gen4ConsolePreset> = {
  dslite: { console: 'dslite', delayMin: null, delayMax: null, targetSecond: null },
  dsi: { console: 'dsi', delayMin: null, delayMax: null, targetSecond: null },
  '3ds': { console: '3ds', delayMin: null, delayMax: null, targetSecond: null },
};

/**
 * Switch a profile to another console family. Delay calibration does
 * not transfer across consoles (boot speed differs), so the window,
 * the target second, and the calibrated flag are all cleared.
 */
export function withConsole4(profile: Gen4Profile, console: Gen4Console): Gen4Profile {
  const preset = GEN4_CONSOLE_PRESETS[console];
  return {
    ...profile,
    console,
    delayMin: preset.delayMin,
    delayMax: preset.delayMax,
    targetSecond: preset.targetSecond,
    calibrated: false,
  };
}

const CALIBRATION_FIELDS = ['delayMin', 'delayMax', 'targetSecond'] as const;

/** Names of the calibration fields still missing from a profile. */
export function missingCalibration4(profile: Gen4Profile): string[] {
  const missing: string[] = CALIBRATION_FIELDS.filter((f) => profile[f] === null);
  if (
    profile.delayMin !== null &&
    profile.delayMax !== null &&
    profile.delayMin > profile.delayMax
  ) {
    missing.push('delayRange');
  }
  return missing;
}

/** Calibrated means: every field present AND confirmed in game. */
export function isCalibrated4(profile: Gen4Profile): boolean {
  return profile.calibrated && missingCalibration4(profile).length === 0;
}
