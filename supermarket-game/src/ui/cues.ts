/**
 * What the interface does, told in the same frame to whoever makes it heard (src/audio) or counts it (tests).
 * The interface itself makes no sound.
 */

export interface UiCues {
  /** Something with an effect was pressed. `value` 1 for the main thing on a page, 0 for the others. */
  press: true;
  /** Pressed, but not possible now. */
  refuse: true;
  /** Turned over: a tab, a switch. `value` 1 on, 0 off. */
  flip: true;
  /** One step of a number or a slider. `value` is where it is now, 0 to 1. */
  step: true;
  /** A letter typed or taken away. */
  type: true;
  /** A line of a list was chosen. */
  pick: true;
  /** A page is put down, or taken away. */
  'page.open': true;
  'page.close': true;
  /** A small slip comes in. */
  slip: true;
  /** A rubber stamp comes down. */
  stamp: true;
  /** Paper is torn along its holes. */
  tear: true;
  /** A machine prints one line. */
  print: true;
}
export type UiCueName = keyof UiCues;

export interface UiCue {
  name: UiCueName;
  value: number;
  /** From −1, the left edge of the window, to 1. */
  pan: number;
}

const listeners = new Set<(cue: UiCue) => void>();

/** `where` is the thing it happens to, or the event that caused it. */
export function cue(name: UiCueName, { value = 0, where }: { value?: number; where?: Element | null } = {}): void {
  if (listeners.size === 0) return;
  const box = where?.getBoundingClientRect();
  const pan = box ? Math.max(-1, Math.min(1, ((box.left + box.width / 2) / window.innerWidth) * 2 - 1)) : 0;
  for (const listener of listeners) listener({ name, value, pan });
}

/** Returns a function that ends it. */
export function onCue(listener: (cue: UiCue) => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

