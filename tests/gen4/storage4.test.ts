import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createDefaultProfileStore4, defaultStationarySession4, exportProfiles4Json, importProfiles4Json,
  loadProfileStore4, loadSession4, saveProfileStore4, saveSession4,
  type Session4,
} from '../../src/services/gen4Storage';
import { createDefaultProfileStore5, exportProfiles5Json } from '../../src/services/gen5Storage';

afterEach(() => vi.unstubAllGlobals());

function stubStorage() {
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  });
  return values;
}

describe('Gen 4 storage', () => {
  it('round-trips the profile store and session through localStorage', () => {
    const values = stubStorage();
    const store = createDefaultProfileStore4();
    store.profiles.push({
      id: 'pearl-main', name: 'Pearl main', game: 'pearl', console: 'dsi',
      delayMin: 600, delayMax: 640, targetSecond: 14, calibrated: true,
    });
    store.activeProfileId = 'pearl-main';
    saveProfileStore4(store);
    saveSession4(loadSession4());
    const session: Session4 = { version: 1, stationary: defaultStationarySession4() };
    expect(loadProfileStore4()).toEqual(store);
    expect(loadSession4()).toEqual(session);
    expect(values.get('gen4_rng_profiles_v1')).toBe(JSON.stringify(store));
    expect(values.get('gen4_rng_session_v1')).toBe(JSON.stringify(session));
    expect(importProfiles4Json(exportProfiles4Json(store))).toEqual(store);
  });

  it('rejects cross-generation imports', () => {
    expect(() => importProfiles4Json(exportProfiles5Json(createDefaultProfileStore5())))
      .toThrow('Expected a Gen 4 profile file');
    const store = createDefaultProfileStore4();
    expect(() => importProfiles4Json(JSON.stringify({ ...store, generation: 3 })))
      .toThrow('Expected a Gen 4 profile file');
  });

  it('falls back to the default store on invalid data', () => {
    const values = stubStorage();
    values.set('gen4_rng_profiles_v1', '{"generation":4,"version":1,"profiles":[]}');
    expect(loadProfileStore4()).toEqual(createDefaultProfileStore4());
    values.set('gen4_rng_profiles_v1', 'not json');
    expect(loadProfileStore4()).toEqual(createDefaultProfileStore4());
    values.set('gen4_rng_session_v1', '{"version":2}');
    expect(loadSession4()).toEqual({ version: 1, stationary: defaultStationarySession4() });
  });
});
