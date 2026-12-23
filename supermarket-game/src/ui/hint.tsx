/** The slip that explains the thing one points at. Any element gets one with data-hint="…", 70 characters at most. */
import { signal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import { Paper } from './paper/paper';
import { after } from './timers';

const WAIT = 0.35;

interface Shown {
  text: string;
  box: DOMRect;
}
const shown = signal<Shown | null>(null);

/** Listens on the root of the interface. Returns a function that ends it. */
export function watchHints(root: HTMLElement): () => void {
  let stop = () => {};
  let of: Element | null = null;

  const point = (target: EventTarget | null, wait: number) => {
    const next = target instanceof Element ? target.closest('[data-hint]') : null;
    if (next === of) return;
    stop();
    of = next;
    const text = next?.getAttribute('data-hint');
    if (!next || !text) return void (shown.value = null);
    // From one thing with a hint to the next without waiting again.
    const show = () => (shown.value = { text, box: next.getBoundingClientRect() });
    if (shown.peek()) show();
    else stop = after(wait, show);
  };
  const over = (event: PointerEvent) => point(event.target, WAIT);
  const focus = (event: FocusEvent) => {
    if (event.target instanceof Element && event.target.matches(':focus-visible')) point(event.target, 0.1);
  };
  const leave = () => point(null, 0);

  root.addEventListener('pointerover', over);
  root.addEventListener('pointerleave', leave);
  root.addEventListener('pointerdown', leave);
  root.addEventListener('focusin', focus);
  root.addEventListener('focusout', leave);
  root.addEventListener('scroll', leave, true);
  return () => {
    leave();
    root.removeEventListener('pointerover', over);
    root.removeEventListener('pointerleave', leave);
    root.removeEventListener('pointerdown', leave);
    root.removeEventListener('focusin', focus);
    root.removeEventListener('focusout', leave);
    root.removeEventListener('scroll', leave, true);
  };
}

/** The thing it belongs to is gone. */
export function hideHint(): void {
  shown.value = null;
}

export function HintLayer() {
  const slip = useRef<HTMLDivElement>(null);
  const now = shown.value;
  useEffect(() => {
    const element = slip.current;
    if (!now || !element) return;
    const { width, height } = element.getBoundingClientRect();
    const [margin, gap] = [8, 8];
    const below = now.box.bottom + gap + height < window.innerHeight - margin;
    const left = Math.min(window.innerWidth - width - margin, Math.max(margin, now.box.left));
    element.style.translate = `${Math.round(left)}px ${Math.round(below ? now.box.bottom + gap : now.box.top - gap - height)}px`;
    element.style.visibility = 'visible';
  }, [now]);
  return (
    <div class="layer layer-hint">
      {now && (
        <div key={now.text} ref={slip} class="hint" role="tooltip">
          <Paper stock="butter">{now.text}</Paper>
        </div>
      )}
    </div>
  );
}
