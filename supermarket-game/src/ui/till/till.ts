/** What the interface says while somebody serves. Written by src/game/till, drawn by line.tsx. */
import { signal } from '@preact/signals';

export type TillLine =
  /** The last thing that went over the glass, and the sum so far. Nothing yet: only the keys. */
  | { about: 'goods'; what: string; price: number; total: number; count: number }
  /** Loose goods lie on the scale and wait for their picture. */
  | { about: 'weighing'; what: string; grams: number }
  /** A torn label: the price as far as it is typed. `said` is what the customer remembers. */
  | { about: 'typing'; what: string; cents: number; said: number | null }
  /** The sum is asked for; by card or from a purse. */
  | { about: 'total'; total: number; way: 'cash' | 'card' }
  /** What is due and what is in the hand. */
  | { about: 'change'; total: number; due: number; inHand: number };

export interface TillWords {
  text: string;
  /** Counts up, so that the same words can be said again. */
  key: number;
  isWrong: boolean;
}

/** The card of somebody who comes again, while the stamp comes down on it, or does not. */
export interface TillCard {
  /** So many fields were full before. */
  full: number;
  fields: number;
  /** On its way, on the card, or not earned this time. */
  mark: 'comes' | 'lands' | 'none';
  /** What it is for, or what was missing: a few words. */
  why: string;
}

/** null: nobody serves, or there is nobody to be served. */
export const tillLine = signal<TillLine | null>(null);
/** One remark on it for a moment: what was wrong, what the customer says. */
export const tillWords = signal<TillWords | null>(null);
/** It lies in place of the line for a moment. */
export const tillCard = signal<TillCard | null>(null);
/** The keys are named beside it. */
export const tillKeys = signal<readonly { keys: readonly string[]; does: string }[]>([]);
