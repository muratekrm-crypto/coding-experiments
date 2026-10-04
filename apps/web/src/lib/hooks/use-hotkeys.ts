'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';

/**
 * Keyboard shortcuts. Keys: "mod+k" (⌘ on macOS, Ctrl elsewhere), single keys ("c", "?"),
 * and two-key sequences ("g i"). Shortcuts never fire while the user types in an input,
 * textarea, select or contenteditable element (except "mod+" combos and Escape), so they
 * cannot interfere with text entry.
 */
export interface Hotkey {
  keys: string;
  handler: (e: KeyboardEvent) => void;
  /** Allow while focus is in a text field (only sensible for mod+ combos). */
  allowInInputs?: boolean;
  enabled?: boolean;
}

/** Apple platforms use ⌘ (meta) where others use Ctrl. */
export function isApplePlatform(
  nav: Pick<Navigator, 'platform' | 'userAgent'> | undefined,
): boolean {
  if (!nav) return false;
  return /Mac|iPhone|iPad|iPod/.test(nav.platform || nav.userAgent);
}

const isMac = () => isApplePlatform(typeof navigator === 'undefined' ? undefined : navigator);

const noSubscription = () => () => {};
/**
 * SSR-safe platform check for rendering shortcut hints: null while server rendering and
 * hydrating (the platform is unknown there, so render no hint rather than a wrong one), then
 * whether the browser runs on an Apple platform.
 */
export function useIsApplePlatform(): boolean | null {
  return useSyncExternalStore(noSubscription, isMac, () => null);
}

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (
    target.isContentEditable ||
    target.closest('[contenteditable]:not([contenteditable="false"])')
  )
    return true;
  const tag = target.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = (target as HTMLInputElement).type;
    return !['checkbox', 'radio', 'button', 'submit', 'reset'].includes(type);
  }
  return target.closest('[role="textbox"], [data-hotkeys-ignore]') !== null;
}

function matchesCombo(combo: string, e: KeyboardEvent): boolean {
  const parts = combo.toLowerCase().split('+');
  const key = parts.pop()!;
  const needMod = parts.includes('mod');
  const needShift = parts.includes('shift');
  const needAlt = parts.includes('alt');
  const mod = isMac() ? e.metaKey : e.ctrlKey;
  if (needMod !== mod) return false;
  if (needAlt !== e.altKey) return false;
  if (needShift && !e.shiftKey) return false;
  return e.key.toLowerCase() === key;
}

export function formatHotkey(keys: string, apple: boolean = isMac()): string[] {
  return keys.split(' ').map((combo) =>
    combo
      .split('+')
      .map((k) =>
        k === 'mod'
          ? apple
            ? '⌘'
            : 'Ctrl'
          : k === 'shift'
            ? '⇧'
            : k === 'alt'
              ? apple
                ? '⌥'
                : 'Alt'
              : k.length === 1
                ? k.toUpperCase()
                : k,
      )
      .join(' '),
  );
}

const SEQUENCE_TIMEOUT_MS = 900;

export function useHotkeys(hotkeys: Hotkey[]): void {
  const ref = useRef(hotkeys);
  useEffect(() => {
    ref.current = hotkeys;
  });

  useEffect(() => {
    let pending: string | null = null;
    let pendingTimer: ReturnType<typeof setTimeout> | null = null;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing) return;
      const typing = isTypingTarget(e.target);
      for (const hk of ref.current) {
        if (hk.enabled === false) continue;
        if (typing && !hk.allowInInputs) continue;
        const steps = hk.keys.split(' ');
        if (steps.length === 1) {
          if (!pending && matchesCombo(steps[0]!, e)) {
            e.preventDefault();
            hk.handler(e);
            return;
          }
        } else if (steps.length === 2) {
          if (pending === steps[0] && matchesCombo(steps[1]!, e)) {
            pending = null;
            e.preventDefault();
            hk.handler(e);
            return;
          }
        }
      }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      const starts = ref.current.some(
        (hk) =>
          hk.enabled !== false &&
          hk.keys.split(' ').length === 2 &&
          matchesCombo(hk.keys.split(' ')[0]!, e),
      );
      if (starts) {
        pending = e.key.toLowerCase();
        if (pendingTimer) clearTimeout(pendingTimer);
        pendingTimer = setTimeout(() => (pending = null), SEQUENCE_TIMEOUT_MS);
      } else {
        pending = null;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (pendingTimer) clearTimeout(pendingTimer);
    };
  }, []);
}
