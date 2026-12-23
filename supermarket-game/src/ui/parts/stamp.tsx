/** A rubber stamp: comes down once, a little crooked, with worn spots where the rubber is old. */
import { useLayoutEffect, useRef } from 'preact/hooks';
import { cue } from '../cues';
import { play } from '../motion';
import type { Ink } from '../tokens';

export interface StampProps {
  /** One to three words: "Paid", "Pair found". */
  children: string;
  /** A smaller line below: a date, a number. */
  below?: string;
  /** Any ink that can be read on the paper. */
  ink?: Ink;
  /** Degrees. */
  tilt?: number;
  /** Comes down now, with its cue. Otherwise it has been there for long. */
  lands?: boolean;
}

export function Stamp({ children, below, ink = 'berry', tilt = -6, lands = false }: StampProps) {
  const element = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (!lands) return;
    cue('stamp', { where: element.current });
    play(element.current, [{ scale: 1.5, opacity: 0 }, { scale: 0.97, opacity: 1, offset: 0.7 }, { scale: 1 }], 0.18, 'cubic-bezier(0.5, 0, 0.9, 0.6)');
  }, [lands]);
  return (
    <span ref={element} class="stamp" style={{ color: `var(--${ink})`, rotate: `${tilt}deg` }}>
      <span class="stamp-word">{children}</span>
      {below && <span class="stamp-below t-machine">{below}</span>}
    </span>
  );
}
