import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Fingerprint, Users } from 'lucide-react';
import {
  loadProfileStore5, loadSession5, saveProfileStore5, saveSession5,
  type ProfileStore5, type Session5,
} from '../../services/gen5Storage';
import { useApp, type DsSection } from '../../store/AppContext';
import { Id5Page } from './Id5Page';
import { Profiles5Page } from './Profiles5Page';

export function gameBadgeClass5(game: 'black' | 'white'): string {
  return game === 'black'
    ? 'bg-zinc-800 text-zinc-100 ring-1 ring-zinc-600'
    : 'bg-zinc-100 text-zinc-900';
}

export default function Gen5Shell() {
  const { i18n, tabDs: tab, selectSectionDs, setActiveGen } = useApp();
  const { t } = i18n;
  const [store, setStore] = useState(loadProfileStore5);
  const [session, setSession] = useState(loadSession5);
  const [profileSaveFailed, setProfileSaveFailed] = useState(false);
  const [sessionSaveFailed, setSessionSaveFailed] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const profile = store.profiles.find(entry => entry.id === store.activeProfileId) ?? store.profiles[0]!;

  useEffect(() => {
    mainRef.current?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }, [tab]);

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

  const updateSession = (next: Partial<Session5>) => setSession(current => ({ ...current, ...next }));
  const updateStore = (next: ProfileStore5) => setStore(next);
  const profileScope = JSON.stringify([
    profile.game, profile.language, profile.console, profile.mac,
    profile.timer0Min, profile.timer0Max, profile.vcount, profile.vframe, profile.gxstat,
  ]);

  const navItems: { id: DsSection; label: string; icon: typeof Fingerprint }[] = [
    { id: 'id', label: t('ds.id'), icon: Fingerprint },
    { id: 'profiles', label: t('ds.profiles'), icon: Users },
  ];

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
          {navItems.map(item => (
            <button key={item.id} type="button" aria-current={tab === item.id ? 'page' : undefined}
              onClick={() => selectSectionDs(item.id)}
              className="min-h-11 border-b-2 border-transparent text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] aria-[current=page]:border-[var(--accent)] aria-[current=page]:text-[var(--accent)] xl:text-sm">
              {item.label}
            </button>
          ))}
        </nav>
        <label className="flex min-w-0 flex-1 items-center gap-1 pr-1 text-xs lg:max-w-56 lg:text-sm">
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
        </label>
      </div>
    </header>
    {(profileSaveFailed || sessionSaveFailed) &&
      <p role="alert" className="px-3 py-1 text-xs text-rose-300">{t('gen6.storageError')}</p>}
    <main ref={mainRef} className="flex-1 w-full max-w-xl mx-auto px-3 pt-3 pb-20 lg:pb-6">
      <p className="mb-3 rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-secondary)]">
        {t('ds.gen4Planned')}
      </p>
      {tab === 'id' && (
        <Id5Page
          key={profileScope}
          profile={profile}
          session={session}
          updateSession={updateSession}
          onOpenProfiles={() => selectSectionDs('profiles')}
        />
      )}
      {tab === 'profiles' && <Profiles5Page store={store} updateStore={updateStore} />}
    </main>
    <nav aria-label={t('nav.navigation')} className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--bg-base)] border-t border-[var(--border-subtle)] safe-pb">
      <div className="max-w-xl mx-auto grid grid-cols-2 h-15">
        {navItems.map(item => {
          const Icon = item.icon;
          const active = tab === item.id;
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
      </div>
    </nav>
  </div>;
}
