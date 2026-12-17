import { ChevronDown, ChevronUp } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useApp } from '../../store/AppContext';

interface SearchWorkspaceProps {
  children: ReactNode;
  results: ReactNode;
  actions: ReactNode;
  title: string;
  collapsible?: boolean;
}

export function SearchWorkspace({ children, results, actions, title, collapsible }: SearchWorkspaceProps) {
  const { i18n } = useApp();
  const [compact, setCompact] = useState(false);
  const paramsId = useId();
  const params = useRef<HTMLDivElement>(null);
  const hideParams = collapsible && compact;

  useEffect(() => {
    const form = params.current;
    const main = form?.closest('main');
    if (!form || !main) return;

    const viewport = window.visualViewport;
    let timer: number;
    function revealField() {
      const field = document.activeElement;
      if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)
        || !form?.contains(field) || !main || window.matchMedia('(min-width: 64rem)').matches) return;

      const rect = field.getBoundingClientRect();
      const bounds = main.getBoundingClientRect();
      const top = Math.max(bounds.top, viewport?.offsetTop ?? 0) + 8;
      const bottom = Math.min(bounds.bottom, viewport ? viewport.offsetTop + viewport.height : innerHeight) - 8;
      if (bottom - top < rect.height) return;
      if (rect.bottom > bottom) main.scrollTop += Math.ceil(rect.bottom - bottom);
      else if (rect.top < top) main.scrollTop -= Math.ceil(top - rect.top);
    }

    // Chrome can pan the focused input after resizing for the keyboard.
    function schedule() {
      window.clearTimeout(timer);
      timer = window.setTimeout(revealField, 150);
    }
    form.addEventListener('focusin', schedule);
    viewport?.addEventListener('resize', schedule);
    window.addEventListener('resize', schedule);
    return () => {
      window.clearTimeout(timer);
      form.removeEventListener('focusin', schedule);
      viewport?.removeEventListener('resize', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  return (
    <div className="search-workspace encounter-workspace space-y-3 pb-6">
      <div ref={params} id={paramsId} className={`workspace-params space-y-3 ${hideParams ? 'hidden lg:block' : ''}`}>
        {children}
      </div>
      <div className="workspace-actions !mt-0">{actions}</div>
      <div className="workspace-results">
        {collapsible && (
          <div className="encounter-title mobile-results-title">
            <h2>{title}</h2>
            <button
              type="button"
              aria-controls={paramsId}
              aria-expanded={!hideParams}
              className="ui-btn-secondary inline-flex items-center gap-2 mb-2 min-h-11 rounded-lg px-3 text-xs font-semibold active:scale-95 transition"
              onClick={() => {
                setCompact(!hideParams);
                if (hideParams) requestAnimationFrame(() => params.current?.scrollIntoView({ block: 'start' }));
              }}
            >
              {hideParams ? <ChevronDown size={15} className="text-[var(--accent)]" /> : <ChevronUp size={15} />}
              {i18n.t(hideParams ? 'search.editParams' : 'search.collapseParams')}
            </button>
          </div>
        )}
        {results}
      </div>
    </div>
  );
}
