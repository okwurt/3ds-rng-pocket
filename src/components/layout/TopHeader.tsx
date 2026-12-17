import { SectionNavigation, type NavigationSection } from './BottomNav';
import { useDialogFocus } from '../common/useDialogFocus';
import { ArrowLeft, ChevronDown, Clock, Layers, SlidersHorizontal, Sparkles, Target, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { GameVersion6, GameVersionId } from '../../engine/core/types';
import { useApp } from '../../store/AppContext';
import { HexSeedInput } from '../common/HexSeedInput';
import { parseHex32, toHex32 } from '../../engine/math/uint';
import { NumberStepper } from '../common/NumberStepper';

export type HeaderVersion = GameVersionId | GameVersion6;

export function getVersionBadgeClass(ver: HeaderVersion): string {
  switch (ver) {
    case 'X':
      return 'bg-sky-500/20 text-sky-300';
    case 'Y':
      return 'bg-rose-500/20 text-rose-300';
    case 'OR':
      return 'bg-orange-500/20 text-orange-300';
    case 'AS':
      return 'bg-blue-500/20 text-blue-300';
    case 'US':
      return 'bg-orange-500/20 text-orange-300';
    case 'UM':
      return 'bg-indigo-500/20 text-indigo-300';
    case 'S':
      return 'bg-amber-500/20 text-amber-300';
    case 'M':
      return 'bg-sky-500/20 text-sky-300';
  }
}

export function TopHeader() {
  const app = useApp();
  return <GenerationHeader
    active={app.activeTab === 'more' ? app.moreSection : app.activeTab} select={app.selectSection7}
    activeProfile={app.activeProfile} profiles={app.profileStore.profiles} selectProfile={app.selectProfile}
    initialSeedHex={app.initialSeedHex} setInitialSeedHex={app.setInitialSeedHex}
    targetFrame={app.targetFrame} setTargetFrame={app.setTargetFrame}
    openProfiles={() => app.selectSection7('profiles')}
    openSeed={() => app.setActiveTab('seed')}
  />;
}

interface HeaderProfile {
  id: string;
  name: string;
  gameVersion: HeaderVersion;
  shinyCharm: boolean;
  tsv: number;
}

interface GenerationHeaderProps {
  active: NavigationSection;
  select: (section: NavigationSection) => void;
  activeProfile: HeaderProfile;
  profiles: HeaderProfile[];
  selectProfile: (id: string) => void;
  initialSeedHex: string;
  setInitialSeedHex: (seed: string) => void;
  targetFrame: number;
  setTargetFrame: (frame: number) => void;
  openProfiles: () => void;
  openSeed: () => void;
  mt?: boolean;
}

export function GenerationHeader({
  active, select, activeProfile, profiles, selectProfile, initialSeedHex, setInitialSeedHex,
  targetFrame, setTargetFrame, openProfiles, openSeed, mt = false,
}: GenerationHeaderProps) {
  const { lang, setLang, i18n, setActiveGen, isOnline } = useApp();
  const seedLabel = i18n.t(mt ? 'gen6.mtSeed' : 'seed.manualHex');

  const [draftSeed, setDraftSeed] = useState(initialSeedHex);
  const [showPicker, setShowPicker] = useState(false);
  const [showSeedPopover, setShowSeedPopover] = useState(false);
  const [showTargetPopover, setShowTargetPopover] = useState(false);

  const anyPopoverOpen = showPicker || showSeedPopover || showTargetPopover;
  const dialogRef = useDialogFocus(anyPopoverOpen);
  useEffect(() => {
    if (!anyPopoverOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowPicker(false);
        setShowSeedPopover(false);
        setShowTargetPopover(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [anyPopoverOpen]);

  return (
    <>
      <header className="safe-pt sticky top-0 z-30 shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]">
        <div className="top-bar">
          <button type="button" onClick={() => setActiveGen('home')}
            aria-label={i18n.t('home.backToMenu')} title={i18n.t('home.backToMenu')}
            className="flex min-w-11 shrink-0 items-center justify-center gap-2">
            <ArrowLeft size={20} className="lg:hidden" aria-hidden="true" />
            <img className="hidden size-10 rounded-lg lg:block" src="./icons/icon-192.png" alt="" />
            <span className="hidden text-base font-bold tracking-tight xl:block">{i18n.t('app.title')}</span>
          </button>
          <SectionNavigation active={active} select={select} />
          <button
            type="button"
            onClick={() => {
              setShowSeedPopover(false);
              setShowTargetPopover(false);
              setShowPicker(v => !v);
            }}
            className="flex min-w-0 flex-1 items-center gap-1 pr-1 text-xs lg:max-w-56 lg:text-sm"
            title={activeProfile.name}
            aria-haspopup="dialog" aria-expanded={showPicker}
          >
            {!isOnline && <span className="size-1.5 shrink-0 rounded-full bg-zinc-500" role="img" aria-label={i18n.t('app.offline')} />}
            <span className={`shrink-0 rounded px-1 py-0.5 font-mono text-[11px] ${getVersionBadgeClass(activeProfile.gameVersion)}`}>
              {activeProfile.gameVersion}
            </span>
            <span className="truncate">{activeProfile.name}</span>
            {activeProfile.shinyCharm && <Sparkles className="size-3 shrink-0 text-amber-400" aria-hidden="true" />}
            <ChevronDown className="hidden size-3.5 shrink-0 min-[430px]:block" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              setShowPicker(false);
              setShowTargetPopover(false);
              setDraftSeed(initialSeedHex);
              setShowSeedPopover((v) => !v);
            }}
            className="header-value"
            title={seedLabel} aria-label={`${seedLabel} · ${initialSeedHex}`}
            aria-haspopup="dialog" aria-expanded={showSeedPopover}
          >
            <small>{mt ? 'MT Seed' : 'Seed'}</small>
            <span>{initialSeedHex}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowPicker(false);
              setShowSeedPopover(false);
              setShowTargetPopover((v) => !v);
            }}
            className="header-value"
            title={i18n.t('search.targetFrame')} aria-label={`${i18n.t('search.targetFrame')} · ${targetFrame}`}
            aria-haspopup="dialog" aria-expanded={showTargetPopover}
          >
            <small>Target</small>
            <span>{targetFrame.toLocaleString(lang)}</span>
          </button>

          <button
            type="button"
            onClick={() => setLang(lang === 'it' ? 'en' : 'it')}
            aria-label={i18n.t('profiles.language')}
            className="w-11 shrink-0 text-xs uppercase"
          >
            {lang}
          </button>
        </div>
      </header>

      {showPicker && (
        <div
          className="fixed inset-0 z-40 bg-black/70"
          onClick={() => setShowPicker(false)}
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={i18n.t('profiles.title')}
        >
          <div
            className="header-popover max-w-xl mx-auto px-2.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2 shadow-2xl space-y-1">
              {profiles.map((p) => {
                const active = p.id === activeProfile.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      selectProfile(p.id);
                      setShowPicker(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left transition ${
                      active
                        ? 'bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-text)]'
                        : 'hover:bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${getVersionBadgeClass(
                          p.gameVersion,
                        )}`}
                      >
                        {p.gameVersion}
                      </span>
                      <span className="font-medium truncate">{p.name}</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 whitespace-nowrap font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                      <span>TSV {String(p.tsv).padStart(4, '0')}</span>
                      {p.shinyCharm && <Sparkles className="w-3.5 h-3.5 text-amber-400" />}
                    </div>
                  </button>
                );
              })}

              <div className="pt-1.5 border-t border-[var(--border-subtle)] space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowPicker(false);
                    openProfiles();
                  }}
                  className="ui-btn-secondary w-full h-11 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 active:scale-95 transition"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>{i18n.t('profiles.manage')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowPicker(false);
                    setActiveGen('home');
                  }}
                  className="ui-btn-secondary w-full h-11 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 active:scale-95 transition"
                >
                  <Layers className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>{i18n.t('home.backToMenu')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showSeedPopover && (
        <div
          className="fixed inset-0 z-40 bg-black/70"
          onClick={() => setShowSeedPopover(false)}
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={seedLabel}
        >
          <div
            className="header-popover max-w-xl mx-auto px-2.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3.5 shadow-2xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[var(--text-primary)]">
                  {seedLabel}
                </span>
                <button
                  type="button"
                  onClick={() => setShowSeedPopover(false)}
                  aria-label={i18n.t('app.close')}
                  className="ui-btn-secondary h-9 w-9 flex items-center justify-center rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {mt ? <form className="space-y-2" onSubmit={event => {
                event.preventDefault();
                const seed = parseHex32(draftSeed);
                if (seed === null) return;
                setInitialSeedHex(toHex32(seed));
                setShowSeedPopover(false);
              }}>
                <HexSeedInput label={seedLabel} value={draftSeed} onDraftChange={setDraftSeed} />
                <button type="submit" disabled={parseHex32(draftSeed) === null}
                  className="ui-btn-primary h-11 w-full rounded-lg text-xs font-bold disabled:opacity-50">
                  {i18n.t('app.apply')}
                </button>
              </form> : <HexSeedInput value={initialSeedHex} onChange={setInitialSeedHex} />}

              <button
                type="button"
                onClick={() => {
                  setShowSeedPopover(false);
                  openSeed();
                }}
                className="ui-btn-secondary w-full h-11 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 active:scale-95 transition"
              >
                <Clock className="w-4 h-4 text-[var(--accent)]" />
                <span>
                  {i18n.t('nav.seed')}{!mt && ' / ' + i18n.t('seed.modeQr')}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {showTargetPopover && (
        <div
          className="fixed inset-0 z-40 bg-black/70"
          onClick={() => setShowTargetPopover(false)}
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={i18n.t('search.targetFrame')}
        >
          <div
            className="header-popover max-w-xl mx-auto px-2.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3.5 shadow-2xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[var(--accent-text)] flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5" />
                  <span>{i18n.t('search.targetFrame')}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowTargetPopover(false)}
                  aria-label={i18n.t('app.close')}
                  className="ui-btn-secondary h-9 w-9 flex items-center justify-center rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <NumberStepper
                label={mt ? i18n.t('search.targetFrame') : undefined}
                value={targetFrame}
                min={0}
                onChange={setTargetFrame}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
