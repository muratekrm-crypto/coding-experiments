/**
 * What somebody's eyes are on while no gesture needs them. The director says what it is about; nobody
 * stares at that. They look, look away at something of their own, and look again, and whoever hears a
 * voice looks at the mouth it comes out of. Never anything here is about what is wrong with a car.
 */
import type { PersonId } from '../../../sim/index.ts';

export interface EyesNow {
  /** On what it is about, or on something of their own. */
  on: boolean;
  /** Seconds until that changes. */
  left: number;
  /** Who is being listened to, and how long until one turns to them. */
  hears: PersonId | null;
  late: number;
  /** Whether they were speaking a moment ago. */
  spoke: boolean;
  /** What they are on, by its name. */
  to: string | null;
}

/** Seconds: how long one looks at somebody, how long away, and how long it takes one to notice a voice. */
export interface Looks {
  readonly at: readonly [number, number];
  readonly off: readonly [number, number];
  readonly late: number;
}
const MOST: Looks = { at: [3.2, 7], off: [0.9, 2.4], late: 0.45 };
const EYES: Readonly<Record<string, Looks>> = {
  /** He hears nobody, and sees everything. */
  sabri: { at: [4, 9], off: [1.2, 3], late: 1.1 },
  /** Never long into anybody's face, and always back again. */
  hayri: { at: [1.8, 4], off: [0.8, 2], late: 0.35 },
  fikret: { at: [3.5, 8], off: [0.6, 1.4], late: 0.6 },
};

export const eyesOf = (who: string): Looks => EYES[who] ?? MOST;
export const freshEyes = (): EyesNow => ({ on: true, left: 4, hears: null, late: 0, spoke: false, to: null });

/** Seconds that somebody looks at whom he speaks to, before he dares to look at anything else. */
const FIRST_WORD = [1.3, 2.2] as const;

const some = ([low, high]: readonly [number, number], luck: () => number): number => low + (high - low) * luck();

/** What to look at now by its name; null lets them find something themselves. `own` is what they have in their hands. */
export function looksAt(now: EyesNow, dt: number, { about, own, speaker, stirs, speaks, looks, luck }: { about: string | null; own: string | null; speaker: PersonId | null; stirs: PersonId | null; speaks: boolean; looks: Looks; luck: () => number }): string | null {
  if (speaker !== now.hears) [now.hears, now.late] = [speaker, looks.late * (0.7 + 0.8 * luck())];
  now.late -= dt;
  now.left -= dt;
  if (now.left <= 0) {
    now.on = !now.on;
    // Whoever speaks looks away to think, and quickly comes back to see how it was taken.
    now.left = some(now.on ? looks.at : looks.off, luck) * (speaks && !now.on ? 0.6 : 1);
  }
  if (speaks && !now.spoke) [now.on, now.left] = [true, some(FIRST_WORD, luck)];
  now.spoke = speaks;
  if (speaker !== null && now.late <= 0) return now.on ? speaker : about ?? speaker;
  // Nobody goes on looking at you while somebody else walks through the shop.
  if (stirs !== null && speaker === null && !speaks && (about === null || about === 'you')) return now.on ? stirs : about;
  return now.on ? about : own;
}
