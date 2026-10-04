'use client';

import { useEffect, useEffectEvent } from 'react';

/*
 * Keyboard shortcuts. Bindings are strings: single keys ("c", "?"), modifier combos
 * ("mod+k", where mod is ⌘ on macOS and Ctrl elsewhere) and two-key sequences
 * ("g i"). Shortcuts never fire while typing in a text field unless `allowInInputs`.
 */

export interface HotkeyOptions {
  allowInInputs?: boolean;
  enabled?: boolean;
}

export const isMac = (): boolean =>
  typeof navigator !== 'undefined' &&
  /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = (target as HTMLInputElement).type;
    return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color'].includes(type);
  }
  return target.getAttribute('role') === 'combobox' || target.getAttribute('role') === 'textbox';
}

function normalizeKey(key: string): string {
  return key.length === 1 ? key.toLowerCase() : key.toLowerCase();
}

/** Does this keydown match a single chord like "mod+shift+k" or "?" ? */
export function matchesChord(e: KeyboardEvent, chord: string): boolean {
  const parts = chord.split('+');
  const key = parts.pop() as string;
  const mods = new Set(parts);
  const mod = isMac() ? e.metaKey : e.ctrlKey;
  if (mods.has('mod') !== mod) return false;
  if (mods.has('shift') !== e.shiftKey && key.length > 1) return false;
  if (mods.has('alt') !== e.altKey) return false;
  if (!mods.has('mod') && (e.metaKey || e.ctrlKey)) return false;
  return normalizeKey(e.key) === normalizeKey(key);
}

const SEQUENCE_TIMEOUT_MS = 1_000;

/*
 * The pending sequence prefix is shared by all hooks: after "g" (of "g i"), single-key
 * bindings elsewhere ("i" = assign to me in a list) must not also fire on the "i".
 */
let pendingPrefix: { key: string; at: number; event: KeyboardEvent } | null = null;

function currentPrefix(e: KeyboardEvent): string | null {
  if (!pendingPrefix || pendingPrefix.event === e) return null;
  if (e.timeStamp - pendingPrefix.at > SEQUENCE_TIMEOUT_MS) {
    pendingPrefix = null;
    return null;
  }
  return pendingPrefix.key;
}

export function useHotkeys(
  bindings: Record<string, (e: KeyboardEvent) => void>,
  options: HotkeyOptions = {},
): void {
  const enabled = options.enabled ?? true;
  const allowInInputs = options.allowInInputs ?? false;
  const handle = useEffectEvent((e: KeyboardEvent) => {
    const prefix = currentPrefix(e);
    for (const [binding, action] of Object.entries(bindings)) {
      const steps = binding.split(' ');
      if (steps.length === 2) {
        if (prefix === steps[0] && matchesChord(e, steps[1] as string)) {
          pendingPrefix = null;
          e.preventDefault();
          action(e);
          return;
        }
        continue;
      }
      if (!prefix && matchesChord(e, binding)) {
        e.preventDefault();
        action(e);
        return;
      }
    }
    // Remember a potential sequence prefix ("g" of "g i").
    const starts = Object.keys(bindings)
      .map((b) => b.split(' '))
      .find((st) => st.length === 2 && matchesChord(e, st[0] as string));
    if (starts) {
      pendingPrefix = { key: starts[0] as string, at: e.timeStamp, event: e };
    } else if (prefix) {
      // Unmatched second key: drop the prefix once every hook has seen this event.
      const stale = pendingPrefix;
      setTimeout(() => {
        if (pendingPrefix === stale) pendingPrefix = null;
      }, 0);
    }
  });

  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing) return;
      const typing = isTypingTarget(e.target);
      if (typing && !allowInInputs && !(e.metaKey || e.ctrlKey)) return;
      handle(e);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled, allowInInputs]);
}

/** Display form of a binding for the current platform ("mod+k" → "⌘K" / "Ctrl+K"). */
export function formatHotkey(binding: string): string {
  const mac = isMac();
  return binding
    .split(' ')
    .map((step) =>
      step
        .split('+')
        .map((p) => {
          if (p === 'mod') return mac ? '⌘' : 'Ctrl';
          if (p === 'shift') return mac ? '⇧' : 'Shift';
          if (p === 'alt') return mac ? '⌥' : 'Alt';
          if (p === 'enter') return '↵';
          if (p === 'escape') return 'Esc';
          return p.length === 1 ? p.toUpperCase() : p;
        })
        .join(mac ? '' : '+'),
    )
    .join(' ');
}
