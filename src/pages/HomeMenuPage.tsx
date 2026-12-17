import type { ReactNode } from 'react';
import { ChevronRight, Globe, WifiOff } from 'lucide-react';
import {
  gameBadgeClass3, gameBadgeClass4, gameBadgeClass5, gameShort3, gameShort4,
} from '../components/layout/gameBadges';
import { getVersionBadgeClass, type HeaderVersion } from '../components/layout/TopHeader';
import { useApp } from '../store/AppContext';
import type { Gen3Game } from '../engine/gen3/profile3';
import type { Gen4Game } from '../engine/gen4/profile4';

const GEN3_GAMES: Gen3Game[] = ['ruby', 'sapphire', 'emerald', 'firered', 'leafgreen'];
const GEN4_GAMES: Gen4Game[] = ['diamond', 'pearl', 'platinum', 'heartgold', 'soulsilver'];
const GEN5_GAMES: ('black' | 'white')[] = ['black', 'white'];

export function HomeMenuPage() {
  const { i18n, lang, setLang, isOnline } = useApp();
  return (
    <div className="safe-pt safe-pb mx-auto flex min-h-dvh max-w-md flex-col px-5 lg:max-w-5xl lg:px-10">
      <div className="flex h-14 items-center">
        {!isOnline && (
          <span role="status" className="flex items-center gap-2 text-sm text-[var(--warn)]">
            <WifiOff size={16} aria-hidden="true" />
            {i18n.t('app.offline')}
          </span>
        )}
        <button
          type="button"
          className="ml-auto flex h-11 min-w-11 items-center gap-2 text-sm font-semibold uppercase"
          aria-label={i18n.t('profiles.language')}
          onClick={() => setLang(lang === 'it' ? 'en' : 'it')}
        >
          <Globe size={17} aria-hidden="true" />
          {lang}
        </button>
      </div>
      <main className="my-auto py-8">
        <div className="mb-8 flex items-center gap-4">
          <img src="./icons/icon-192.png" alt="" className="rounded-md size-[64px] ring-1 ring-[var(--border-control)] lg:size-20" />
          <div>
            <h1 className="font-mono text-[1.75rem] leading-tight font-semibold tracking-[0.04em] uppercase lg:text-4xl">
              {i18n.t('app.title')}
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">{i18n.t('home.chooseGen')}</p>
          </div>
        </div>
        <div className="door-grid">
          <Gen3Door />
          <DsDoor />
          <GenerationDoor generation="gen6" doorClass="door-gen6" versions={['X', 'Y', 'OR', 'AS']} descKey="home.gen6Desc" />
          <GenerationDoor generation="gen7" doorClass="door-gen7" versions={['US', 'UM', 'S', 'M']} descKey="home.gen7Desc" />
        </div>
      </main>
      <footer className="pb-6 text-xs text-[var(--text-secondary)]">{i18n.t('home.credits')}</footer>
    </div>
  );
}

function DoorShell({ doorClass, title, games, desc, pills, onOpen, label }: {
  doorClass: string;
  title: string;
  games: string;
  desc?: string;
  pills: ReactNode;
  onOpen: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      className={`gen-door ${doorClass}`}
      onClick={onOpen}
    >
      <span className="min-w-0">
        <span className="door-title">{title}</span>
        <span className="door-games">{games}</span>
        {desc && <span className="door-desc">{desc}</span>}
        <span aria-hidden="true" className="door-pills">{pills}</span>
      </span>
      <ChevronRight className="door-chevron" size={24} aria-hidden="true" />
    </button>
  );
}

function GenerationDoor({ generation, doorClass, versions, descKey }: {
  generation: 'gen6' | 'gen7';
  doorClass: string;
  versions: HeaderVersion[];
  descKey: string;
}) {
  const { i18n, setActiveGen } = useApp();
  const title = i18n.t(`home.${generation}Title`);
  return (
    <DoorShell
      doorClass={doorClass}
      title={title}
      games={i18n.t(`home.${generation}Games`)}
      desc={i18n.t(descKey)}
      label={`${title} — ${i18n.t('home.openGen')}`}
      onOpen={() => setActiveGen(generation)}
      pills={versions.map(version => (
        <span key={version} className={`game-pill ${getVersionBadgeClass(version)}`}>
          {version}
        </span>
      ))}
    />
  );
}

function Gen3Door() {
  const { i18n, setActiveGen } = useApp();
  const title = i18n.t('home.gen3Title');
  return (
    <DoorShell
      doorClass="door-gen3"
      title={title}
      games={i18n.t('home.gen3Games')}
      desc={i18n.t('home.gen3Desc')}
      label={`${title} — ${i18n.t('home.openGen')}`}
      onOpen={() => setActiveGen('gen3')}
      pills={GEN3_GAMES.map(game => (
        <span key={game} className={`game-pill ${gameBadgeClass3(game)}`}>
          {gameShort3(game)}
        </span>
      ))}
    />
  );
}

function DsDoor() {
  const { i18n, setActiveGen } = useApp();
  const title = i18n.t('home.dsTitle');
  return (
    <DoorShell
      doorClass="door-ds"
      title={title}
      games={i18n.t('home.dsGames')}
      desc={i18n.t('home.dsDesc')}
      label={`${title} — ${i18n.t('home.openGen')}`}
      onOpen={() => setActiveGen('ds')}
      pills={<>
        {GEN4_GAMES.map(game => (
          <span key={game} className={`game-pill ${gameBadgeClass4(game)}`}>
            {gameShort4(game)}
          </span>
        ))}
        {GEN5_GAMES.map(game => (
          <span key={game} className={`game-pill ${gameBadgeClass5(game)}`}>
            {game === 'black' ? 'B' : 'W'}
          </span>
        ))}
        <span className="game-pill game-pill-note">{i18n.t('home.dsGen4Note')}</span>
      </>}
    />
  );
}
