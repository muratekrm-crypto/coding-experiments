'use client';

import { useEffect, useRef } from 'react';
import { isTypingTarget } from '@/lib/hooks/use-hotkeys';

/**
 * Guard for single-key shortcuts that collide with the shell's two-key "g …" navigation
 * sequences (g p, g l, g s, g c…). A capture-phase listener runs before every bubble-phase
 * shortcut listener and records whether the current key directly follows a "g".
 */
const SEQUENCE_MS = 900;
let lastKey: string | null = null;
let lastAt = 0;
let continuesSequence = false;

if (typeof window !== 'undefined') {
  window.addEventListener(
    'keydown',
    (e) => {
      const now = Date.now();
      continuesSequence = lastKey === 'g' && now - lastAt < SEQUENCE_MS;
      lastKey = e.metaKey || e.ctrlKey || e.altKey ? null : e.key.toLowerCase();
      lastAt = now;
    },
    { capture: true },
  );
}

/** True while handling the second key of a "g …" sequence. */
export function isSequenceKey(): boolean {
  return continuesSequence;
}

/**
 * Page-level shortcuts for issue surfaces. Unlike `useHotkeys`, an event is only consumed
 * (preventDefault) when a handler returns true, so unhandled keys keep their default action
 * and other shortcut layers (e.g. "g …" navigation) still see them. Keys are written like
 * "j", "shift+j", "mod+a", "arrowdown". Never fires while typing or inside a "g …" sequence.
 */
export function useIssueShortcuts(
  handlers: Record<string, (e: KeyboardEvent) => boolean | void>,
  enabled = true,
): void {
  const ref = useRef(handlers);
  useEffect(() => {
    ref.current = handlers;
  });
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || isTypingTarget(e.target)) return;
      if (continuesSequence || e.altKey) return;
      const mac = /Mac|iPhone|iPad/.test(navigator.platform);
      const mod = mac ? e.metaKey : e.ctrlKey;
      if ((e.metaKey || e.ctrlKey) && !mod) return;
      const key = `${mod ? 'mod+' : ''}${e.shiftKey ? 'shift+' : ''}${e.key.toLowerCase()}`;
      const handler = ref.current[key];
      if (handler && handler(e) === true) e.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
}
