import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, History, Search, Sparkles, Users } from 'lucide-react';
import { gameBadgeClass3, gameShort3 } from '../../components/layout/gameBadges';
import { isCalibrated3 } from '../../engine/gen3/profile3';

export { gameBadgeClass3, gameShort3 } from '../../components/layout/gameBadges';
import {
  loadProfileStore3, loadSession3, saveProfileStore3, saveSession3,
  type ProfileStore3, type Session3,
} from '../../services/gen3Storage';
import { useApp, type Gen3Section } from '../../store/AppContext';
import { cardClass } from '../gen6/fields';
import { Profiles3Page } from './Profiles3Page';
import { Searcher3Page } from './Searcher3Page';

/** Honest placeholder for a Gen 3 phase that has not been built yet. */
function ComingSoon3({ titleKey, phaseKey, bodyKey }: {
  titleKey: string; phaseKey: string; bodyKey: string;
}) {
  const { i18n } = useApp();
  const { t } = i18n;
  return <div className={cardClass}>
    <div className="flex flex-wrap items-center gap-2">
      <h1 className="text-base font-bold">{t(titleKey)}</h1>
      <span className="rounded border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wide text-[var(--accent)] uppercase">
        {t(phaseKey)}
      </span>
    </div>
    <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{t(bodyKey)}</p>
  </div>;
}

export default function Gen3Shell() {
  const { i18n, tab3: tab, selectSection3, setActiveGen } = useApp();
  const { t } = i18n;
  const [store, setStore] = useState(loadProfileStore3);
  const [session, setSession] = useState(loadSession3);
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
      saveProfileStore3(store);
      setProfileSaveFailed(false);
    } catch {
      setProfileSaveFailed(true);
    }
  }, [store]);

  useEffect(() => {
    try {
      saveSession3(session);
      setSessionSaveFailed(false);
    } catch {
      setSessionSaveFailed(true);
    }
  }, [session]);

  const updateSession = (next: Partial<Session3>) => setSession(current => ({ ...current, ...next }));
  const updateStore = (next: ProfileStore3) => setStore(next);

  const navItems: { id: Gen3Section; label: string; icon: typeof Search }[] = [
    { id: 'searcher', label: t('gen3.searcher'), icon: Search },
    { id: 'initial-seed', label: t('gen3.initialSeed'), icon: History },
    { id: 'seed-assistant', label: t('gen3.seedAssistant'), icon: Sparkles },
    { id: 'profiles', label: t('gen3.profiles'), icon: Users },
  ];

  return <div data-gen="gen3" className="app-shell min-h-dvh bg-[var(--bg-base)] text-[var(--text-primary)] flex flex-col">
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
              onClick={() => selectSection3(item.id)}
              className="min-h-11 border-b-2 border-transparent text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] aria-[current=page]:border-[var(--accent)] aria-[current=page]:text-[var(--accent)] xl:text-sm">
              {item.label}
            </button>
          ))}
        </nav>
        <label className="flex min-w-0 flex-1 items-center gap-1 pr-1 text-xs lg:max-w-56 lg:text-sm">
          <span className={`shrink-0 rounded px-1 py-0.5 font-mono text-[11px] ${gameBadgeClass3(profile.game)}`}>
            {gameShort3(profile.game)}
          </span>
          <span className="sr-only">{t('gen3.profiles')}</span>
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
    <div className="status-strip" role="status">
      <span>
        <span className={`lamp ${isCalibrated3(profile) ? 'lamp-on' : 'lamp-warn'}`} aria-hidden="true" />
        {isCalibrated3(profile) ? <span className="ok">Cal OK</span> : <span className="warn">Cal —</span>}
      </span>
      <span>Profile <b>{profile.name}</b></span>
      <span>Game <b>{gameShort3(profile.game)}</b></span>
      {profile.tid !== null && <span>TID <b>{String(profile.tid).padStart(5, '0')}</b></span>}
      {profile.sid !== null && <span>SID <b>{String(profile.sid).padStart(5, '0')}</b></span>}
    </div>
    {(profileSaveFailed || sessionSaveFailed) &&
      <p role="alert" className="px-3 py-1 text-xs text-rose-300">{t('gen6.storageError')}</p>}
    <main ref={mainRef} className="flex-1 w-full max-w-xl mx-auto px-3 pt-3 pb-20 lg:pb-6">
      {tab === 'searcher' && (
        <Searcher3Page
          profile={profile}
          session={session}
          updateSession={updateSession}
          onOpenProfiles={() => selectSection3('profiles')}
        />
      )}
      {tab === 'initial-seed' && (
        <ComingSoon3 titleKey="gen3.initialSeedTitle" phaseKey="gen3.initialSeedPhase" bodyKey="gen3.initialSeedBody" />
      )}
      {tab === 'seed-assistant' && (
        <ComingSoon3 titleKey="gen3.seedAssistantTitle" phaseKey="gen3.seedAssistantPhase" bodyKey="gen3.seedAssistantBody" />
      )}
      {tab === 'profiles' && <Profiles3Page store={store} updateStore={updateStore} />}
    </main>
    <nav aria-label={t('nav.navigation')} className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--bg-base)] border-t border-[var(--border-subtle)] safe-pb">
      <div className="max-w-xl mx-auto grid grid-cols-4 h-15">
        {navItems.map(item => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => selectSection3(item.id)}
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
