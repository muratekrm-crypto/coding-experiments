/** What a tape is while it runs, and what whoever listens can turn meanwhile. */
import type { AudioGraph } from '../audio/graph.ts';
import type { EarId } from '../content/listen.ts';

/** Left: what the tape is about. Right: what it is held against. */
export type Side = 0 | 1;

export interface Setting {
  /** One of the tape's choices, or empty when it has none. */
  choice: string;
  side: Side;
  ear: EarId;
  /** Where the dial stands, and whether somebody has put it there. Before that a tape shows by itself what it can do. */
  dial: number;
  touched: boolean;
}

export interface Playing {
  /** Lives on for `dt` seconds. False when it is over. The setting may have changed since. */
  tick(dt: number, now: Setting): boolean;
  /** For good, at once. */
  stop(): void;
  /** Where the dial would have to stand for what is going on, while nobody holds it. */
  readonly dial?: number;
  /** What can be heard right now, for tapes on which that changes. A name in `NEIGHBOURS`. */
  readonly now?: string | null;
}

export type Source = (graph: AudioGraph, setting: Setting) => Playing;
