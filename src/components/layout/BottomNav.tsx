import { Clock, Compass, Crosshair, Egg, MoreHorizontal } from 'lucide-react';
import { useApp, type AppTab } from '../../store/AppContext';

export function BottomNav() {
  const { activeTab, setActiveTab } = useApp();
  return <MobileNavigation activeTab={activeTab} selectTab={setActiveTab} />;
}

export function MobileNavigation({ activeTab, selectTab }: { activeTab: AppTab; selectTab: (tab: AppTab) => void }) {
  const { i18n } = useApp();

  const items: { id: AppTab; label: string; icon: typeof Clock }[] = [
    { id: 'seed', label: i18n.t('nav.seed'), icon: Clock },
    { id: 'stationary', label: i18n.t('nav.stationary'), icon: Crosshair },
    { id: 'wild', label: i18n.t('nav.wild'), icon: Compass },
    { id: 'egg', label: i18n.t('nav.egg'), icon: Egg },
    { id: 'more', label: i18n.t('nav.more'), icon: MoreHorizontal },
  ];

  return (
    <nav aria-label={i18n.t('nav.navigation')} className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--bg-base)] border-t border-[var(--border-subtle)] safe-pb">
      <div className="max-w-xl mx-auto grid grid-cols-5 h-15">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => selectTab(item.id)}
              className={`relative flex flex-col items-center justify-center gap-1 transition active:scale-95 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[var(--accent)] ${
                active ? 'text-[var(--accent-text)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? 'stroke-[2.2]' : 'stroke-[1.75]'}`} />
              <span className="text-[11px] font-medium tracking-tight leading-none">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export const secondaryTabs = ['event', 'id', 'tools', 'profiles'] as const;
export type NavigationSection = Exclude<AppTab, 'more'> | (typeof secondaryTabs)[number];

export function SectionNavigation({ active, select, secondary = false }: {
  active: NavigationSection;
  select: (section: NavigationSection) => void;
  secondary?: boolean;
}) {
  const { i18n } = useApp();
  const sections = secondary ? secondaryTabs : ['seed', 'stationary', 'wild', 'egg', ...secondaryTabs] as const;
  return <nav aria-label={i18n.t(secondary ? 'nav.more' : 'nav.navigation')}
    className={secondary
      ? 'lg:hidden grid grid-cols-4 border-b border-[var(--border-subtle)]'
      : 'hidden lg:flex lg:items-stretch h-full gap-3 xl:gap-5 mr-auto'}>
    {sections.map(section => <button key={section} type="button" aria-current={active === section ? 'page' : undefined}
      aria-pressed={secondary ? active === section : undefined}
      onClick={() => select(section)}
      className="min-h-11 border-b-2 border-transparent text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] aria-[current=page]:border-[var(--accent)] aria-[current=page]:text-[var(--accent)] lg:text-[13px] xl:text-sm">
      {section === 'id' ? 'ID RNG' : i18n.t(section === 'tools' ? 'misc.tools' : section === 'profiles' ? 'profiles.shortTitle' : `nav.${section}`)}
    </button>)}
  </nav>;
}
