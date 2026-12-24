/** Sounds in words. The interface decides how they look; here one hears which of them are worth reading now. */
import type { Weight } from './rules';
import type { Spot } from './space';

export interface Caption {
  text: string;
  /** 2: must be known. 1: good to know. 0: atmosphere. */
  weight: Weight;
  /** −1 left to 1 right. */
  pan: number;
  /** Metres. */
  distance: number;
  /** Where it is, if it has a place: whoever turns round finds it. */
  at?: Spot;
  /** Seconds it takes. */
  seconds: number;
}

export interface Captions {
  tell(caption: Caption, now: number): void;
  /** Returns a function that ends it. */
  on(listener: (caption: Caption) => void): () => void;
}

/** The same words again only after so many seconds. */
const AGAIN = 4;

export function createCaptions(): Captions {
  const listeners = new Set<(caption: Caption) => void>();
  const told = new Map<string, number>();
  return {
    tell(caption, now) {
      const before = told.get(caption.text);
      if (before !== undefined && now >= before && now - before < AGAIN) return;
      told.set(caption.text, now);
      for (const listener of listeners) listener(caption);
    },
    on(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
