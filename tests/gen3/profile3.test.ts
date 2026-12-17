import { describe, expect, it } from 'vitest';
import {
  isCalibrated3,
  isFrlg3,
  missingCalibration3,
  type Gen3Profile,
} from '../../src/engine/gen3/profile3';

const blankRs: Gen3Profile = {
  game: 'ruby',
  tid: null,
  sid: null,
  sound: null,
  buttonMode: null,
  calibrated: false,
};

const blankFrlg: Gen3Profile = { ...blankRs, game: 'firered' };

describe('Gen3Profile', () => {
  it('identifies the FRLG games', () => {
    expect(isFrlg3('firered')).toBe(true);
    expect(isFrlg3('leafgreen')).toBe(true);
    expect(isFrlg3('ruby')).toBe(false);
    expect(isFrlg3('sapphire')).toBe(false);
    expect(isFrlg3('emerald')).toBe(false);
  });

  it('requires only the ID pair for RSE profiles', () => {
    expect(missingCalibration3(blankRs)).toEqual(['tid', 'sid']);
    expect(isCalibrated3(blankRs)).toBe(false);
    const filled: Gen3Profile = { ...blankRs, tid: 12345, sid: 54321 };
    expect(missingCalibration3(filled)).toEqual([]);
    expect(isCalibrated3(filled)).toBe(false);
    expect(isCalibrated3({ ...filled, calibrated: true })).toBe(true);
  });

  it('requires sound and button mode for FRLG profiles', () => {
    expect(missingCalibration3(blankFrlg)).toEqual(['tid', 'sid', 'sound', 'buttonMode']);
    const partial: Gen3Profile = { ...blankFrlg, tid: 1, sid: 2, sound: 'mono' };
    expect(missingCalibration3(partial)).toEqual(['buttonMode']);
    const filled: Gen3Profile = { ...partial, buttonMode: 'help', calibrated: true };
    expect(missingCalibration3(filled)).toEqual([]);
    expect(isCalibrated3(filled)).toBe(true);
  });
});
