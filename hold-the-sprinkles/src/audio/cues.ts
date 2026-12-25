// Every sound in the bank, by kind: the bus it plays on, whether it carries
// information (the podcast preset keeps only those), and, for the sounds that
// repeat within seconds, how far each play may wander in pitch and time. The
// engine (src/audio/engine.ts) reads this table; sfx.ts may say otherwise for
// a single event (the same bell is information when a ticket is spiked, and
// decoration when the player rings it for nothing).
//
// Information is what the player might act on or would otherwise have to look
// for: a sale, a purchase stamped, a refusal, the pouch filling and full, a
// ticket printing and spiked, a busbot done, the bells of the lunch rush and
// Last Call, the bell that ends the shift, a find, the fork's ticks, a fly to
// shoo, a zone certified or finished, a milestone's fanfare, a plaque. The
// rest is decoration: the verb's own ticks and textures (the eye sees every
// piece go), the hums of machines, rides and steps, flourishes, the room and
// the crew at work. Nothing in either list is carried by sound alone (CMF-038).

import type { Bus } from './mix.ts';

export interface Cue {
  bus: Bus;
  /** Kept by the podcast preset. */
  info: boolean;
  /** Each play's pitch wanders by up to this many cents either way (a triangular spread). */
  cents?: number;
  /** Each play starts up to this many milliseconds late. */
  ms?: number;
}

const fx = (info: boolean, cents = 0, ms = 0): Cue => ({ bus: 'sfx', info, cents, ms });
const amb = (info: boolean): Cue => ({ bus: 'ambience', info });

export const CUES: Readonly<Record<string, Cue>> = {
  // the verb: a tick per hand pluck (the one sound per event the brief allows), the tools' textures
  tick: fx(false, 15, 8),
  brush: fx(false),
  scrape: fx(false),
  vac: fx(false),
  vacMotor: fx(false),
  deck: fx(false),
  engine: fx(false),
  gust: fx(false, 40),
  whoosh: fx(false, 50),
  // the pouch and the inlets
  fill: fx(true),
  thump: fx(true, 20, 5),
  dull: fx(true, 50, 5),
  rattle: fx(false),
  tally: fx(false, 35, 5),
  register: fx(true, 15, 10),
  // buying and progress
  stamp: fx(true),
  drawer: fx(false),
  chord: fx(true),
  jingle: fx(true),
  fanfare: fx(true),
  ratchet: fx(false),
  plaque: fx(true),
  horn: fx(false),
  chalk: fx(false, 35, 10),
  erase: fx(false, 35, 10),
  // the work getting done
  tile: fx(false, 20, 15),
  shimmer: fx(false),
  pop: fx(false, 100, 12),
  crackle: fx(false),
  // the Pass
  printer: fx(true, 35, 10),
  bell: fx(true),
  beep: fx(true, 25, 20),
  sting: fx(true),
  dowse: fx(true),
  // moving about and placing things
  hop: fx(false, 40, 5),
  land: fx(false, 70, 10),
  zip: fx(false),
  set: fx(false, 40, 10),
  pickup: fx(false, 40, 10),
  // the moments
  mug: fx(false),
  dripFall: fx(false),
  splash: fx(false, 35),
  // the world going on round the player: the room, the crew, the flies
  room: amb(false),
  crew: amb(false),
  swarm: amb(false),
  buzz: amb(true),
  // the interface's own click, and photo mode's shutter (the press was taken), on their own bus
  ui: { bus: 'ui', info: true },
  shutter: { bus: 'ui', info: true },
};

/** The kind of a sound: the numbered ones (the pluck ticks, the candy pops) share their table row. */
export function soundKind(name: string): string {
  if (/^tick\d+$/.test(name)) return 'tick';
  if (/^pop\d+$/.test(name)) return 'pop';
  return name;
}

const PLAIN: Cue = { bus: 'sfx', info: false };

export function cueOf(name: string): Cue {
  return CUES[soundKind(name)] ?? PLAIN;
}

/**
 * A play's wander, from three uniform draws in 0..1: a playback-rate factor
 * (the pitch triangular in plus or minus `cents`) and a delay in seconds (0 to `ms`).
 */
export function vary(cue: Cue, r1: number, r2: number, r3: number): { rate: number; delay: number } {
  const c = cue.cents ?? 0;
  const m = cue.ms ?? 0;
  return { rate: c > 0 ? 2 ** (((r1 + r2 - 1) * c) / 1200) : 1, delay: m > 0 ? (r3 * m) / 1000 : 0 };
}
