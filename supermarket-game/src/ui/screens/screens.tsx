/** Draws the open pages, gives the focus to the one on top and back again, and hears the keys that belong to pages. */
import { useSignal } from '@preact/signals';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { hideHint } from '../hint';
import { after } from '../timers';
import { TIMES } from '../tokens';
import type { Ui } from '../ui';
import { HotkeysOfPage } from './hotkeys';
import type { OpenScreen } from './stack';

export function ScreensLayer({ ui }: { ui: Ui }) {
  const open = ui.screens.value;
  /** Pages on their way out are still drawn, but nobody can touch them. */
  const left = useSignal<readonly OpenScreen[]>([]);
  const before = useRef(open);
  // Already in this drawing: a page that was missing for a moment would start anew, without what happened on it.
  const gone = before.current.filter((screen) => !open.includes(screen));
  const leaving = [...left.value.filter((screen) => !gone.includes(screen)), ...gone];

  useLayoutEffect(() => {
    before.current = open;
    if (gone.length === 0) return;
    hideHint();
    left.value = leaving;
    after(TIMES.flip, () => (left.value = left.peek().filter((screen) => !gone.includes(screen))));
  }, [open]);

  const all = [...open, ...leaving].toSorted((a, b) => a.key - b.key);
  return (
    <div class="layer layer-screens">
      {all.map((screen) => {
        const isOpen = open.includes(screen);
        return <Sheet key={screen.key} ui={ui} screen={screen} isOpen={isOpen} onTop={open.at(-1) === screen} />;
      })}
    </div>
  );
}

const STOPS = 'button:not([tabindex="-1"]), input:not([tabindex="-1"]), textarea, [tabindex="0"]';

function stopsIn(element: HTMLElement): HTMLElement[] {
  return [...element.querySelectorAll<HTMLElement>(STOPS)].filter((stop) => stop.checkVisibility({ visibilityProperty: true }) && !stop.matches(':disabled'));
}

function Sheet({ ui, screen, isOpen, onTop }: { ui: Ui; screen: OpenScreen; isOpen: boolean; onTop: boolean }) {
  const element = useRef<HTMLElement>(null);
  /** Where the focus was when another page came on top of this one. */
  const left = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const page = element.current;
    if (!page || !onTop) return;
    const back = left.current?.isConnected ? left.current : null;
    const first = page.querySelector<HTMLElement>('[data-first]');
    const start = first?.matches(STOPS) ? first : first && stopsIn(first)[0];
    (back ?? start ?? stopsIn(page)[0] ?? page).focus({ preventScroll: true });
    return () => {
      left.current = page.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null;
    };
  }, [onTop]);

  const View = screen.view;
  return (
    <section
      ref={element}
      class={`screen screen-${screen.kind}`}
      role="dialog"
      aria-modal={!screen.walks}
      aria-label={screen.title}
      data-section={screen.section ?? 'shop'}
      data-leaving={isOpen ? undefined : true}
      inert={!onTop}
      tabIndex={-1}
    >
      <HotkeysOfPage.Provider value={screen.hotkeys}>
        <View close={() => ui.close(screen.id)} />
      </HotkeysOfPage.Provider>
    </section>
  );
}

/** Keys that nothing inside the page has used. Returns a function that ends it. */
export function listenToKeys(ui: Ui, root: HTMLElement): () => void {
  const press = (event: KeyboardEvent) => {
    if (event.defaultPrevented) return;
    const top = ui.screens.peek().at(-1);
    const target = event.target instanceof HTMLElement ? event.target : document.body;
    if (event.code === 'Escape') {
      if (event.repeat) return;
      event.preventDefault();
      ui.pointer.escape();
      return;
    }
    if (!top) return;
    if (event.code === 'Tab' && !top.walks) return keepInside(event, root);
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || target.matches('input, textarea')) return;
    // A button under the focus is pressed by these keys itself.
    if ((event.code === 'Enter' || event.code === 'Space') && target.closest('button')) return;
    const hotkey = top.hotkeys.get(event.code === 'NumpadEnter' ? 'Enter' : event.code);
    if (!hotkey) return;
    event.preventDefault();
    hotkey(event);
  };
  window.addEventListener('keydown', press);
  return () => window.removeEventListener('keydown', press);
}

/** The Tab key goes round within the page on top instead of leaving for the browser. */
function keepInside(event: KeyboardEvent, root: HTMLElement): void {
  const page = [...root.querySelectorAll<HTMLElement>('.screen:not([inert])')].at(-1);
  if (!page) return;
  const stops = stopsIn(page);
  const now = stops.indexOf(document.activeElement as HTMLElement);
  const next = event.shiftKey ? (now <= 0 ? stops.at(-1) : null) : now < 0 || now === stops.length - 1 ? stops[0] : null;
  if (stops.length === 0) event.preventDefault();
  if (!next) return;
  event.preventDefault();
  next.focus();
}
