import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Crosshair, Fingerprint, Users } from 'lucide-react';
import {
  loadProfileStore4, loadSession4, saveProfileStore4, saveSession4,
  type ProfileStore4, type Session4,
} from '../../services/gen4Storage';
import { isCalibrated4 } from '../../engine/gen4/profile4';
import { isCalibrated5 } from '../../engine/gen5/profile5';
import {
  loadProfileStore5, loadSession5, saveProfileStore5, saveSession5,
  type ProfileStore5, type Session5,
} from '../../services/gen5Storage';
import { useApp, type Ds4Section, type DsSection } from '../../store/AppContext';
import { gameBadgeClass4, gameShort4, Profiles4Page } from '../gen4/Profiles4Page';
import { Stationary4Page } from '../gen4/Stationary4Page';
import { Id5Page } from './Id5Page';
import { Profiles5Page } from './Profiles5Page';

export { gameBadgeClass5 } from '../../components/layout/gameBadges';
import { gameBadgeClass5 } from '../../components/layout/gameBadges';

export default function Gen5Shell() {
  const {
    i18n, tabDs: tab, selectSectionDs, dsGen, setDsGen,
    tabDs4: tab4, selectSectionDs4, setActiveGen,
  } = useApp();
  const { t } = i18n;
  const [store, setStore] = useState(loadProfileStore5);
  const [session, setSession] = useState(loadSession5);
  const [store4, setStore4] = useState(loadProfileStore4);
  const [session4, setSession4] = useState(loadSession4);
  const [profileSaveFailed, setProfileSaveFailed] = useState(false);
  const [sessionSaveFailed, setSessionSaveFailed] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const profile = store.profiles.find(entry => entry.id === store.activeProfileId) ?? store.profiles[0]!;
  const profile4 = store4.profiles.find(entry => entry.id === store4.activeProfileId) ?? store4.profiles[0]!;

  useEffect(() => {
    mainRef.current?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }, [tab, tab4, dsGen]);

  useEffect(() => {
    try {
      saveProfileStore5(store);
      setProfileSaveFailed(false);
    } catch {
      setProfileSaveFailed(true);
    }
  }, [store]);

  useEffect(() => {
    try {
      saveSession5(session);
      setSessionSaveFailed(false);
    } catch {
      setSessionSaveFailed(true);
    }
  }, [session]);

  useEffect(() => {
    try {
      saveProfileStore4(store4);
      setProfileSaveFailed(false);
    } catch {
      setProfileSaveFailed(true);
    }
  }, [store4]);

  useEffect(() => {
    try {
      saveSession4(session4);
      setSessionSaveFailed(false);
    } catch {
      setSessionSaveFailed(true);
    }
  }, [session4]);

  const updateSession = (next: Partial<Session5>) => setSession(current => ({ ...current, ...next }));
  const updateStore = (next: ProfileStore5) => setStore(next);
  const updateStore4 = (next: ProfileStore4) => setStore4(next);
  const updateSession4 = (next: Partial<Session4>) =>
    setSession4(current => ({ ...current, ...next }));
  const profileScope = JSON.stringify([
    profile.game, profile.language, profile.console, profile.mac,
    profile.timer0Min, profile.timer0Max, profile.vcount, profile.vframe, profile.gxstat,
  ]);

  const navItems5: { id: DsSection; label: string; icon: typeof Fingerprint }[] = [
    { id: 'id', label: t('ds.id'), icon: Fingerprint },
    { id: 'profiles', label: t('ds.profiles'), icon: Users },
  ];
  const navItems4: { id: Ds4Section; label: string; icon: typeof Fingerprint }[] = [
    { id: 'stationary', label: t('ds.stationary'), icon: Crosshair },
    { id: 'profiles', label: t('ds.profiles'), icon: Users },
  ];
  const activeTab: string = dsGen === 'gen5' ? tab : tab4;

  return <div data-gen="ds" className="app-shell min-h-dvh bg-[var(--bg-base)] text-[var(--text-primary)] flex flex-col">
    <header className="safe-pt sticky top-0 z-30 shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]">
      <div className="top-bar">
        <button type="button" onClick={() => setActiveGen('home')}
          aria-label={t('home.backToMenu')} title={t('home.backToMenu')}
          className="flex min-w-11 shrink-0 items-center justify-center gap-2">
          <ArrowLeft size={20} className="lg:hidden" aria-hidden="true" />
          <img className="hidden size-10 rounded-lg lg:block" src="./icons/icon-192.png" alt="" />
          <span className="hidden text-base font-bold tracking-tight xl:block">{t('app.title')}</span>
        </button>
        <nav aria-label={t('nav.navigation')} className="hidden lg:flex lg:items-stretch h-full gap-3 xl:gap-5 mr-auto">
          {dsGen === 'gen5' && navItems5.map(item => (
            <button key={item.id} type="button" aria-current={tab === item.id ? 'page' : undefined}
              onClick={() => selectSectionDs(item.id)}
              className="min-h-11 border-b-2 border-transparent text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] aria-[current=page]:border-[var(--accent)] aria-[current=page]:text-[var(--accent)] xl:text-sm">
              {item.label}
            </button>
          ))}
          {dsGen === 'gen4' && navItems4.map(item => (
            <button key={item.id} type="button" aria-current={tab4 === item.id ? 'page' : undefined}
              onClick={() => selectSectionDs4(item.id)}
              className="min-h-11 border-b-2 border-transparent text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] aria-[current=page]:border-[var(--accent)] aria-[current=page]:text-[var(--accent)] xl:text-sm">
              {item.label}
            </button>
          ))}
        </nav>
        <label className="flex min-w-0 flex-1 items-center gap-1 pr-1 text-xs lg:max-w-56 lg:text-sm">
          {dsGen === 'gen5' ? <>
            <span className={`shrink-0 rounded px-1 py-0.5 font-mono text-[11px] ${gameBadgeClass5(profile.game)}`}>
              {profile.game === 'black' ? 'B' : 'W'}
            </span>
            <span className="sr-only">{t('ds.profiles')}</span>
            <select
              className="min-w-0 flex-1 truncate bg-transparent py-2"
              value={profile.id}
              onChange={event => setStore(current => ({ ...current, activeProfileId: event.target.value }))}
            >
              {store.profiles.map(entry => (
                <option key={entry.id} value={entry.id}>{entry.name}</option>
              ))}
            </select>
          </> : <>
            <span className={`shrink-0 rounded px-1 py-0.5 font-mono text-[11px] ${gameBadgeClass4(profile4.game)}`}>
              {gameShort4(profile4.game)}
            </span>
            <span className="sr-only">{t('ds.profiles')}</span>
            <select
              className="min-w-0 flex-1 truncate bg-transparent py-2"
              value={profile4.id}
              onChange={event => setStore4(current => ({ ...current, activeProfileId: event.target.value }))}
            >
              {store4.profiles.map(entry => (
                <option key={entry.id} value={entry.id}>{entry.name}</option>
              ))}
            </select>
          </>}
        </label>
      </div>
    </header>
    {dsGen === 'gen5' ? (
      <div className="status-strip" role="status">
        <span>
          <span className={`lamp ${isCalibrated5(profile) ? 'lamp-on' : 'lamp-warn'}`} aria-hidden="true" />
          {isCalibrated5(profile) ? <span className="ok">Cal OK</span> : <span className="warn">Cal —</span>}
        </span>
        <span>Profile <b>{profile.name}</b></span>
        <span>Game <b>{profile.game === 'black' ? 'Black' : 'White'}</b></span>
        <span>Console <b>{profile.console.toUpperCase()}</b></span>
        {profile.timer0Min !== null && profile.timer0Max !== null && (
          <span>Timer0 <b>{profile.timer0Min.toString(16).toUpperCase()}–{profile.timer0Max.toString(16).toUpperCase()}</b></span>
        )}
        {profile.vcount !== null && <span>VC <b>{profile.vcount}</b></span>}
        {profile.vframe !== null && <span>VF <b>{profile.vframe}</b></span>}
        {profile.gxstat !== null && <span>GX <b>{profile.gxstat}</b></span>}
      </div>
    ) : (
      <div className="status-strip" role="status">
        <span>
          <span className={`lamp ${isCalibrated4(profile4) ? 'lamp-on' : 'lamp-warn'}`} aria-hidden="true" />
          {isCalibrated4(profile4) ? <span className="ok">Cal OK</span> : <span className="warn">Cal —</span>}
        </span>
        <span>Profile <b>{profile4.name}</b></span>
        <span>Game <b>{gameShort4(profile4.game)}</b></span>
        <span>Console <b>{profile4.console.toUpperCase()}</b></span>
        {profile4.delayMin !== null && profile4.delayMax !== null && (
          <span>Delay <b>{profile4.delayMin}–{profile4.delayMax}</b></span>
        )}
        {profile4.targetSecond !== null && <span>Sec <b>{profile4.targetSecond}</b></span>}
      </div>
    )}
    {(profileSaveFailed || sessionSaveFailed) &&
      <p role="alert" className="px-3 py-1 text-xs text-rose-300">{t('gen6.storageError')}</p>}
    <main ref={mainRef} className="flex-1 w-full max-w-xl mx-auto px-3 pt-3 pb-20 lg:pb-6">
      <div className="seg-strip mb-3" role="group" aria-label={t('ds.title')}>
        {(['gen4', 'gen5'] as const).map(gen => (
          <button key={gen} type="button" aria-pressed={dsGen === gen}
            onClick={() => setDsGen(gen)}>
            {t(`ds.${gen}`)}
          </button>
        ))}
      </div>
      {dsGen === 'gen5' && tab === 'id' && (
        <Id5Page
          key={profileScope}
          profile={profile}
          session={session}
          updateSession={updateSession}
          onOpenProfiles={() => selectSectionDs('profiles')}
        />
      )}
      {dsGen === 'gen5' && tab === 'profiles' && <Profiles5Page store={store} updateStore={updateStore} />}
      {dsGen === 'gen4' && tab4 === 'stationary' && (
        <Stationary4Page
          profile={profile4}
          session={session4}
          updateSession={updateSession4}
          onOpenProfiles={() => selectSectionDs4('profiles')}
        />
      )}
      {dsGen === 'gen4' && tab4 === 'profiles' && <Profiles4Page store={store4} updateStore={updateStore4} />}
    </main>
    <nav aria-label={t('nav.navigation')} className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--bg-base)] border-t border-[var(--border-subtle)] safe-pb">
      <div className="max-w-xl mx-auto grid grid-cols-2 h-15">
        {dsGen === 'gen5' && navItems5.map(item => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => selectSectionDs(item.id)}
              className={`relative flex flex-col items-center justify-center gap-1 transition active:scale-95 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[var(--accent)] ${
                active ? 'text-[var(--accent-text)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? 'stroke-[2.2]' : 'stroke-[1.75]'}`} />
              <span className="text-[11px] font-medium tracking-tight leading-none">{item.label}</span>
            </button>
          );
        })}
        {dsGen === 'gen4' && navItems4.map(item => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => selectSectionDs4(item.id)}
              className={`relative flex flex-col items-center justify-center gap-1 transition active:scale-95 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[var(--accent)] ${
                active ? 'text-[var(--accent-text)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? 'stroke-[2.2]' : 'stroke-[1.75]'}`} />
              <span className="text-[11px] font-medium tracking-tight leading-none">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  </div>;
}
