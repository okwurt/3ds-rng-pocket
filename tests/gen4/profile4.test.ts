import { describe, expect, it } from 'vitest';
import {
  familyOfGame4,
  isCalibrated4,
  missingCalibration4,
  withConsole4,
  type Gen4Profile,
} from '../../src/engine/gen4/profile4';

const blank: Gen4Profile = {
  game: 'platinum',
  console: 'dslite',
  delayMin: null,
  delayMax: null,
  targetSecond: null,
  calibrated: false,
};

describe('Gen4Profile', () => {
  it('maps games to families', () => {
    expect(familyOfGame4('diamond')).toBe('dppt');
    expect(familyOfGame4('pearl')).toBe('dppt');
    expect(familyOfGame4('platinum')).toBe('dppt');
    expect(familyOfGame4('heartgold')).toBe('hgss');
    expect(familyOfGame4('soulsilver')).toBe('hgss');
  });

  it('reports every missing calibration field on a blank profile', () => {
    expect(missingCalibration4(blank)).toEqual(['delayMin', 'delayMax', 'targetSecond']);
    expect(isCalibrated4(blank)).toBe(false);
  });

  it('requires the confirmed flag even with all fields filled', () => {
    const filled: Gen4Profile = {
      ...blank,
      delayMin: 600,
      delayMax: 700,
      targetSecond: 14,
    };
    expect(missingCalibration4(filled)).toEqual([]);
    expect(isCalibrated4(filled)).toBe(false);
    expect(isCalibrated4({ ...filled, calibrated: true })).toBe(true);
  });

  it('flags an inverted delay window', () => {
    const inverted: Gen4Profile = { ...blank, delayMin: 700, delayMax: 600, targetSecond: 14 };
    expect(missingCalibration4(inverted)).toContain('delayRange');
  });

  it('switching console clears calibration', () => {
    const calibratedProfile: Gen4Profile = {
      ...blank,
      delayMin: 600,
      delayMax: 700,
      targetSecond: 14,
      calibrated: true,
    };
    const switched = withConsole4(calibratedProfile, '3ds');
    expect(switched.console).toBe('3ds');
    expect(switched.delayMin).toBeNull();
    expect(switched.delayMax).toBeNull();
    expect(switched.targetSecond).toBeNull();
    expect(switched.calibrated).toBe(false);
    expect(switched.game).toBe('platinum');
  });
});
