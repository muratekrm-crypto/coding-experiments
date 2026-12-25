/** Keys that press a button. They count on the page on top only, and not while somebody types. */
import { createContext } from 'preact';
import { useContext, useLayoutEffect, useRef } from 'preact/hooks';

export type Hotkeys = Map<string, (event: KeyboardEvent) => void>;

/** Every page has a list of its own. */
export const HotkeysOfPage = createContext<Hotkeys | null>(null);

export function useHotkey(code: string | undefined, press: (event: KeyboardEvent) => void): void {
  const keys = useContext(HotkeysOfPage);
  const latest = useRef(press);
  latest.current = press;
  // With the button and not after the next picture: the first one of the title takes seconds on a slow computer, and a
  // key that comes in between would be lost.
  useLayoutEffect(() => {
    if (!code || !keys) return;
    const listener = (event: KeyboardEvent) => latest.current(event);
    keys.set(code, listener);
    return () => {
      if (keys.get(code) === listener) keys.delete(code);
    };
  }, [code, keys]);
}
