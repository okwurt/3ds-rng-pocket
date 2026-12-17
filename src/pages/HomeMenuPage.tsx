import { ChevronRight, Globe, WifiOff } from 'lucide-react';
import { getVersionBadgeClass, type HeaderVersion } from '../components/layout/TopHeader';
import { useApp } from '../store/AppContext';

export function HomeMenuPage() {
  const { i18n, lang, setLang, isOnline } = useApp();
  return (
    <div className="safe-pt safe-pb mx-auto flex min-h-dvh max-w-md flex-col px-6 lg:max-w-4xl lg:px-12">
      <div className="flex h-14 items-center">
        {!isOnline && (
          <span role="status" className="flex items-center gap-2 text-sm text-amber-300">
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
      <main className="my-auto py-8 lg:grid lg:grid-cols-2 lg:items-center lg:gap-16">
        <div className="mb-10 lg:mb-0">
          <img src="./icons/icon-192.png" alt="" className="-ml-2 mb-3 rounded-2xl size-[74px] lg:size-24" />
          <h1 className="text-[2.125rem] leading-tight font-bold tracking-[-0.06em] lg:text-4xl">
            {i18n.t('app.title')}
          </h1>
          <p className="mt-2 text-[var(--text-secondary)]">{i18n.t('home.chooseGen')}</p>
        </div>
        <div className="lg:border-b lg:border-[var(--border-subtle)]">
          <GenerationLink generation="gen7" versions={['US', 'UM', 'S', 'M']} />
          <GenerationLink generation="gen6" versions={['X', 'Y', 'OR', 'AS']} />
          <Gen3Link />
          <DsLink />
        </div>
      </main>
      <footer className="pb-6 text-xs text-[var(--text-secondary)]">{i18n.t('home.credits')}</footer>
    </div>
  );
}

function Gen3Link() {
  const { i18n, setActiveGen } = useApp();
  return (
    <button
      type="button"
      data-gen="gen3"
      className="flex w-full items-center justify-between gap-2 border-t border-[var(--border-subtle)] py-6 text-left hover:bg-white/5 focus-visible:outline-[var(--accent)]"
      onClick={() => setActiveGen('gen3')}
    >
      <span>
        <span className="block text-[22px] font-semibold tracking-tight text-[var(--accent)]">
          {i18n.t('home.gen3Title')}
        </span>
        <span className="mt-1 block text-sm">{i18n.t('home.gen3Games')}</span>
        <span aria-hidden="true" className="mt-3.5 flex gap-2">
          <span className="min-w-6 rounded bg-red-950 px-1.5 py-0.5 text-center font-mono text-xs font-semibold text-red-200 ring-1 ring-red-800">R</span>
          <span className="min-w-6 rounded bg-blue-950 px-1.5 py-0.5 text-center font-mono text-xs font-semibold text-blue-200 ring-1 ring-blue-800">S</span>
          <span className="min-w-6 rounded bg-emerald-950 px-1.5 py-0.5 text-center font-mono text-xs font-semibold text-emerald-200 ring-1 ring-emerald-800">E</span>
          <span className="min-w-6 rounded bg-orange-950 px-1.5 py-0.5 text-center font-mono text-xs font-semibold text-orange-200 ring-1 ring-orange-800">FR</span>
          <span className="min-w-6 rounded bg-green-950 px-1.5 py-0.5 text-center font-mono text-xs font-semibold text-green-200 ring-1 ring-green-800">LG</span>
        </span>
      </span>
      <ChevronRight className="shrink-0" size={21} aria-hidden="true" />
    </button>
  );
}

function DsLink() {
  const { i18n, setActiveGen } = useApp();
  return (
    <button
      type="button"
      data-gen="ds"
      className="flex w-full items-center justify-between gap-2 border-t border-[var(--border-subtle)] py-6 text-left hover:bg-white/5 focus-visible:outline-[var(--accent)]"
      onClick={() => setActiveGen('ds')}
    >
      <span>
        <span className="block text-[22px] font-semibold tracking-tight text-[var(--accent)]">
          {i18n.t('home.dsTitle')}
        </span>
        <span className="mt-1 block text-sm">{i18n.t('home.dsGames')}</span>
        <span aria-hidden="true" className="mt-3.5 flex gap-2">
          <span className="min-w-6 rounded bg-zinc-800 px-1.5 py-0.5 text-center font-mono text-xs font-semibold text-zinc-100 ring-1 ring-zinc-600">B</span>
          <span className="min-w-6 rounded bg-zinc-100 px-1.5 py-0.5 text-center font-mono text-xs font-semibold text-zinc-900">W</span>
          <span className="rounded px-1.5 py-0.5 font-mono text-xs font-semibold text-[var(--text-secondary)]">
            {i18n.t('home.dsGen4Note')}
          </span>
        </span>
      </span>
      <ChevronRight className="shrink-0" size={21} aria-hidden="true" />
    </button>
  );
}

function GenerationLink({ generation, versions }: {
  generation: 'gen6' | 'gen7';
  versions: HeaderVersion[];
}) {
  const { i18n, setActiveGen } = useApp();
  return (
    <button
      type="button"
      data-gen={generation}
      className="flex w-full items-center justify-between gap-2 border-t border-[var(--border-subtle)] py-6 text-left hover:bg-white/5 focus-visible:outline-[var(--accent)]"
      onClick={() => setActiveGen(generation)}
    >
      <span>
        <span className="block text-[22px] font-semibold tracking-tight text-[var(--accent)]">
          {i18n.t(`home.${generation}Title`)}
        </span>
        <span className="mt-1 block text-sm">{i18n.t(`home.${generation}Games`)}</span>
        <span aria-hidden="true" className="mt-3.5 flex gap-2">
          {versions.map(version => (
            <span key={version} className={`min-w-6 rounded px-1.5 py-0.5 text-center font-mono text-xs font-semibold ${getVersionBadgeClass(version)}`}>
              {version}
            </span>
          ))}
        </span>
      </span>
      <ChevronRight className="shrink-0" size={21} aria-hidden="true" />
    </button>
  );
}
