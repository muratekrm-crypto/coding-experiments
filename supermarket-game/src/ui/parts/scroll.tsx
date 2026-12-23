/** Something longer than its place. Beside it a thin rule with a stroke of ink that shows where one is, and can be drawn along. */
import type { ComponentChildren, HTMLAttributes } from 'preact';
import { useEffect, useRef } from 'preact/hooks';

let lastScroll = -Infinity;
/** Somebody is on the way through a list right now. */
export const isScrolling = (): boolean => performance.now() - lastScroll < 180;

export interface ScrollAreaProps extends HTMLAttributes<HTMLDivElement> {
  children: ComponentChildren;
  /** Without anything inside that takes the focus, the area itself does, so that the keyboard can scroll it. */
  reads?: boolean;
}

export function ScrollArea({ children, reads = false, class: more, ...rest }: ScrollAreaProps) {
  const area = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLDivElement>(null);
  const measured = useRef({ seen: 1, all: 1, track: 1, length: 1 });

  const place = () => {
    const { seen, all, track, length } = measured.current;
    if (!area.current || !thumb.current) return;
    const share = all > seen ? area.current.scrollTop / (all - seen) : 0;
    thumb.current.style.translate = `0 ${share * (track - length)}px`;
    area.current.dataset['moved'] = share > 0 ? 'yes' : 'no';
  };

  const scrolled = () => {
    lastScroll = performance.now();
    place();
  };

  useEffect(() => {
    const element = area.current;
    const inside = element?.firstElementChild;
    if (!element || !inside) return;
    const measure = () => {
      const [seen, all, track] = [element.clientHeight, element.scrollHeight, element.clientHeight];
      const length = Math.max(24, (seen / all) * track);
      measured.current = { seen, all, track, length };
      if (bar.current) bar.current.hidden = all <= seen + 1;
      if (thumb.current) thumb.current.style.height = `${length}px`;
      place();
    };
    // One picture later: the bar takes room from the area, which would change its size again while that is being told.
    let next = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(next);
      next = requestAnimationFrame(measure);
    });
    observer.observe(element);
    observer.observe(inside);
    return () => {
      cancelAnimationFrame(next);
      observer.disconnect();
    };
  }, []);

  const drag = (event: PointerEvent) => {
    if (event.button !== 0 || !area.current || !bar.current) return;
    const { seen, all, track, length } = measured.current;
    const element = area.current;
    const target = event.currentTarget as HTMLElement;
    const top = bar.current.getBoundingClientRect().top;
    const onThumb = event.target === thumb.current;
    const grip = onThumb ? event.clientY - (thumb.current?.getBoundingClientRect().top ?? 0) : length / 2;
    const to = (y: number) => (element.scrollTop = ((y - top - grip) / (track - length)) * (all - seen));
    target.setPointerCapture(event.pointerId);
    to(event.clientY);
    const move = (next: PointerEvent) => to(next.clientY);
    target.addEventListener('pointermove', move);
    target.addEventListener('lostpointercapture', () => target.removeEventListener('pointermove', move), { once: true });
  };

  return (
    <div class={`scroll ${more ?? ''}`} {...rest}>
      {/* A region one can reach with the Tab key if there is nothing in it to stop at. */}
      <div ref={area} class="scroll-area" onScroll={scrolled} tabIndex={reads ? 0 : -1}>
        <div class="scroll-inside">{children}</div>
      </div>
      <div ref={bar} class="scroll-bar" onPointerDown={drag} aria-hidden="true">
        <div ref={thumb} class="scroll-thumb" />
      </div>
    </div>
  );
}
