import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createDefaultProfileStore3, defaultSearcherSession3, exportProfiles3Json, importProfiles3Json,
  loadProfileStore3, loadSession3, saveProfileStore3, saveSession3,
  type Session3,
} from '../../src/services/gen3Storage';
import { exportProfiles5Json, createDefaultProfileStore5 } from '../../src/services/gen5Storage';

afterEach(() => vi.unstubAllGlobals());

function stubStorage() {
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  });
  return values;
}

describe('Gen 3 storage', () => {
  it('round-trips the profile store and session through localStorage', () => {
    const values = stubStorage();
    const store = createDefaultProfileStore3();
    store.profiles.push({
      id: 'fr-main', name: 'FireRed main', game: 'firered',
      tid: 4518, sid: 10, sound: 'mono', buttonMode: 'help', calibrated: true,
    });
    store.activeProfileId = 'fr-main';
    saveProfileStore3(store);
    saveSession3(loadSession3());
    const session: Session3 = { version: 1, searcher: defaultSearcherSession3() };
    expect(loadProfileStore3()).toEqual(store);
    expect(loadSession3()).toEqual(session);
    expect(values.get('gen3_rng_profiles_v1')).toBe(JSON.stringify(store));
    expect(values.get('gen3_rng_session_v1')).toBe(JSON.stringify(session));
    expect(importProfiles3Json(exportProfiles3Json(store))).toEqual(store);
  });

  it('rejects cross-generation imports', () => {
    expect(() => importProfiles3Json(exportProfiles5Json(createDefaultProfileStore5())))
      .toThrow('Expected a Gen 3 profile file');
    const store = createDefaultProfileStore3();
    expect(() => importProfiles3Json(JSON.stringify({ ...store, generation: 5 })))
      .toThrow('Expected a Gen 3 profile file');
  });

  it('strips FRLG settings from RSE profiles and falls back on invalid data', () => {
    stubStorage();
    const store = createDefaultProfileStore3();
    const smuggled = {
      ...store,
      profiles: [{
        id: 'ruby-1', name: 'Ruby', game: 'ruby', tid: 1, sid: 2,
        sound: 'stereo', buttonMode: 'lr', calibrated: false,
      }],
      activeProfileId: 'ruby-1',
    };
    const imported = importProfiles3Json(JSON.stringify(smuggled));
    expect(imported.profiles[0]).toMatchObject({ game: 'ruby', sound: null, buttonMode: null });

    const values = stubStorage();
    values.set('gen3_rng_profiles_v1', '{"generation":3,"version":1,"profiles":"nope"}');
    expect(loadProfileStore3()).toEqual(createDefaultProfileStore3());
    values.set('gen3_rng_profiles_v1', 'not json');
    expect(loadProfileStore3()).toEqual(createDefaultProfileStore3());
  });
});
