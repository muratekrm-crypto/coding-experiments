/** Everything a director knows, as plain JSON: a save in the middle of a word goes on in the middle of the word. */
import type { ActId, Heard, SceneId, SpotId, Thing } from './names.ts';
import type { LineId, PersonId, Said } from '../sim/index.ts';
import type { Mood } from '../content/words/index.ts';

/** What one person is doing. */
export interface Doing {
  does: ActId;
  at: SpotId;
  with: Thing | null;
  looks: string | null;
  since: number;
  /** When it has been done, walking there included. */
  until: number;
}

export interface Body {
  now: Doing;
  /** Out of a scene, or their own idea. */
  own: 'scene' | 'habit' | 'rest';
  /** Their last idea. Nobody has the same one twice running. */
  last: ActId | null;
}

/** A line, from the moment somebody opens their mouth. */
export interface Speech {
  who: PersonId;
  id: LineId | SceneId;
  how: 'says' | 'chalk' | 'does';
  bubbles: string[];
  mood: Mood;
  seen?: string;
  since: number;
  until: number;
}

/** Somebody has something to say and waits for a mouth to be free. */
export interface Turn {
  who: PersonId;
  said: Said | null;
  scene: SceneId | null;
  /** The scene that wants to know when it is over. */
  run: number | null;
  hush: number;
}

export interface Run {
  key: number;
  id: string;
  step: string;
  /** Seconds in this step that belonged to it, and not to something more important. */
  time: number;
  owner: PersonId | null;
  comer: PersonId | null;
  job: number | null;
  /** Conditions that have come true once and stay so, by their place in the step. */
  heard: string[];
  /** Asides of this step that have been played. */
  aside: string[];
  /** What its people have been told to do. */
  does: Record<PersonId, Omit<Doing, 'since' | 'until'> & { until: number }>;
  /** Lines of this step that haven't been said yet. */
  open: number;
}

/** Something has set a scene off, and its people are still busy. */
export interface Due {
  id: string;
  at: number;
  owner: PersonId | null;
  comer: PersonId | null;
  job: number | null;
}

export interface Story {
  now: number;
  /** Of a beat, that has passed already. */
  rest: number;
  /** The memory of its stream of chance, and the next number for a scene. */
  chance: { story: number };
  next: number;
  bodies: Record<PersonId, Body>;
  runs: Run[];
  dues: Due[];
  /** When a scene was played, in which visit, on which day. */
  played: Record<string, { at: number; visit: number | null; day: number }>;
  /** When the street last did something of its own. */
  street: number;
  /** When something was last to be seen. */
  acts: Record<ActId, number>;
  /** Which day it is, since when, and when it was a quarter of a second ago. */
  day: number;
  dawn: number;
  minute: number;
  /** How often something was to be seen today, and what there was to see on the last day you worked: scenes and acts. */
  often: Record<string, number>;
  before: string[];
  /** The shutter has been up today. */
  works: boolean;
  /** So many things somebody has done today of their own accord. */
  did: Record<PersonId, number>;
  mouth: {
    now: Speech | null;
    /** Which scene has asked for it, and seconds after it that belong to nobody. */
    speaks: number | null;
    hush: number;
    turns: Turn[];
    /** Nobody opens their mouth before that. */
    free: number;
    /** When it last fell silent. */
    last: number;
    /** What was said lately, word for word. Nobody says the same sentence again as if it were new. */
    said: { who: PersonId; text: string; at: number }[];
    /** So many things somebody has said of their own accord, by visit. */
    small: Record<string, number>;
  };
  /** What happened in the last minute or two, with whatever of it is a plain value. */
  lately: { type: string; at: number; of: Record<string, string | number | boolean | null> }[];
  you: {
    job: number | null; at: string; idle: number; pulls: number; leaves: number;
    /** You have used the rod. */
    rod: boolean;
    /** When you last had your hands in there, and when it last stopped. */
    hands: number; off: number;
  };
  /** How somebody's car came, and whether it caught when the key was last turned. */
  cars: Record<PersonId, { how: string; runs: boolean | null }>;
  ear: Ear;
  /** When a beat came back, until it is clear whether another one is still missing. */
  round: number | null;
  /** Whoever has come and hasn't been shown yet. */
  comes: PersonId[];
  /** Has gone home, and won't be back today unless they come back. */
  gone: PersonId[];
  /** Has gone for a walk. */
  out: PersonId[];
  orders: { what: string; who: PersonId | null }[];
}

export interface Ear {
  runs: number;
  noise: number;
  squealed: number;
  last: number;
  whine: number;
  whined: number;
  uneven: number;
  limped: number;
  touched: boolean;
  quiet: number;
  eased: boolean;
  /** What it was when it was last switched off, and whether this car has made a noise in this visit. */
  before: Heard;
  noisy: boolean;
  /** And whether somebody has done anything since. An engine that thinks better of it by itself is nobody's work. */
  hands: boolean;
}
