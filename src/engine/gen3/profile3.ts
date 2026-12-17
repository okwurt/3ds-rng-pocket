/**
 * Gen 3 (Ruby / Sapphire / Emerald / FireRed / LeafGreen) profile: the
 * cartridge parameters and calibration settings the Gen 3 workflow
 * keys off (the Ten Lines Calibration tab's shape: game, IDs, and for
 * FRLG the in-game settings its seed lists are built from).
 *
 * Seeding differs per game: Emerald always seeds at 0, Ruby/Sapphire
 * seed from the RTC (dead battery parks at 0x5A0), and FireRed/
 * LeafGreen seed from settings-dependent lists — the sound and button
 * mode settings below are what those lists key off, so they are part
 * of an FRLG profile's calibration, not decoration. GameCube games
 * (Colosseum / XD / Channel) are a later phase and are not profile
 * games here.
 *
 * Nothing here carries an invented default: TID/SID are null until
 * known, and the FRLG settings are null until the profile records the
 * settings the cartridge is actually configured with.
 */

export type Gen3Game = 'ruby' | 'sapphire' | 'emerald' | 'firered' | 'leafgreen';

/** FRLG sound setting (Options: Mono / Stereo); keys the FRLG seed lists. */
export type Gen3Sound = 'mono' | 'stereo';

/** FRLG button mode setting (Options: Normal / Help / L/R). */
export type Gen3ButtonMode = 'normal' | 'help' | 'lr';

export function isFrlg3(game: Gen3Game): boolean {
  return game === 'firered' || game === 'leafgreen';
}

export interface Gen3Profile {
  game: Gen3Game;
  /** The save's trainer ID; null until known. Needed for shiny checks. */
  tid: number | null;
  /** The save's secret ID; null until known. Needed for shiny checks. */
  sid: number | null;
  /**
   * FRLG sound setting; part of FRLG calibration. Null until recorded
   * (and not applicable to RSE, whose seeding does not read it).
   */
  sound: Gen3Sound | null;
  /** FRLG button mode; part of FRLG calibration, same rule as sound. */
  buttonMode: Gen3ButtonMode | null;
  /**
   * Set once the profile's settings have been confirmed against the
   * cartridge in game. A profile with values but no confirmation is
   * filled in, not calibrated.
   */
  calibrated: boolean;
}

/**
 * Names of the calibration fields still missing from a profile.
 * TID/SID are always required (every shiny check needs the pair);
 * the FRLG settings are required only for FireRed/LeafGreen.
 */
export function missingCalibration3(profile: Gen3Profile): string[] {
  const missing: string[] = [];
  if (profile.tid === null) missing.push('tid');
  if (profile.sid === null) missing.push('sid');
  if (isFrlg3(profile.game)) {
    if (profile.sound === null) missing.push('sound');
    if (profile.buttonMode === null) missing.push('buttonMode');
  }
  return missing;
}

/** Calibrated means: every required field present AND confirmed in game. */
export function isCalibrated3(profile: Gen3Profile): boolean {
  return profile.calibrated && missingCalibration3(profile).length === 0;
}
