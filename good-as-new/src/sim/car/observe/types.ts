/**
 * Ways of testing, and what comes of each. An observation holds physical facts a person could have
 * got hold of with ears, eyes, hands and nose. No name of a fault is in here and none can be: the
 * functions that make these don't know any.
 */
import type { NoiseKind } from '../signals.ts';
import type { MaterialId, NodeId, PlaceId, PlaceKind, RegionId, Sign, SlotId, ThingId, Who } from '../types.ts';
import type { OnTheWay } from '../../drive/lap.ts';
import type { Stopped } from './stops.ts';

/** Where somebody stands, or lies. */
export type Spot = 'front' | 'left' | 'right' | 'cabin' | 'under' | 'rear';

/**
 * What lets the engine run by itself ends at the first thing nobody would sit through (`stops.ts`), and
 * tells why. The same again with `on` goes past that, until something worse comes.
 */
interface Alone {
  on?: boolean;
}

export type Test =
  /** Just standing there, with all senses. */
  | { kind: 'stand'; from: Spot }
  | { kind: 'listen'; from: Spot }
  /** The listening rod on one piece of metal, and the Scribbler's needle on it. */
  | { kind: 'rod'; at: NodeId }
  | { kind: 'strip'; at: NodeId }
  /** A glass of tea on the engine. */
  | { kind: 'tea' }
  /** The hand: for heat, for shaking, for wet, for play. */
  | { kind: 'heat'; slot: SlotId }
  | { kind: 'buzz'; slot: SlotId }
  | { kind: 'wet'; slot: SlotId }
  | { kind: 'play'; slot: SlotId }
  | { kind: 'smell' }
  /** With the lamp. */
  | { kind: 'look'; slot: SlotId }
  /** Wipe everything dry, get it hot, and see what shows up first. */
  | ({ kind: 'wipe' } & Alone)
  /** Water on the running belt. */
  | { kind: 'splash' }
  /** Mist on the leads, in the dark. */
  | { kind: 'mist' }
  /** One lead after the other off a running engine. */
  | { kind: 'pull' }
  /** A plug or a lead changes places with its neighbour's. With `mist` they are wet while you listen. */
  | { kind: 'swap'; what: 'plug' | 'lead'; mist?: boolean }
  /** The thumb on the belt. */
  | { kind: 'press' }
  | { kind: 'beltoff' }
  /** Belt off, and turned by hand. */
  | { kind: 'spin'; slot: SlotId }
  /** A hose between the fingers. With `hot` the engine is warmed up for it. */
  | ({ kind: 'squeeze'; slot: SlotId; hot?: boolean } & Alone)
  /** A battery clamp turned by hand, and the key again. */
  | { kind: 'twist'; slot: SlotId }
  /** A jump lead round the clamps, round the earth strap, or from another battery. */
  | { kind: 'jump'; over: 'clamps' | 'strap' | 'battery' }
  /** Rev it up, hold it, let it settle. */
  | { kind: 'rev' }
  | { kind: 'overnight' }
  /** Dipstick and caps. */
  | { kind: 'dip' }
  /** Handbrake on and the clutch half in: the engine has to work. */
  | { kind: 'clutch' }
  | { kind: 'key' }
  | { kind: 'lights' }
  /** The feeler gauge through all tappets, and a blade in the gap while it runs. */
  | { kind: 'feeler' }
  /** Once round the loop, or over one place of it, listening at the wheel. */
  | ({ kind: 'drive'; place?: PlaceId } & Alone)
  /** By hand: the end of the exhaust, a shield, a plate, a wheel trim. */
  | { kind: 'shake'; slot: SlotId }
  /** A finger on a sheet of tin, at the revs at which it is loudest. */
  | { kind: 'finger'; slot: SlotId }
  /** Open it and look. */
  | { kind: 'boot' }
  /** Soapy water on a joint, or a pipe pinched shut, while it runs. */
  | { kind: 'soap'; slot: SlotId }
  | { kind: 'pinch'; slot: SlotId }
  /** The distributor turned a few degrees one way and the other while it runs. */
  | { kind: 'dist' }
  /** Listen, wait until it is warm, listen again. */
  | ({ kind: 'warm' } & Alone)
  /** Leave it as it is, stay beside it for so many minutes, and keep an eye on it. */
  | ({ kind: 'wait'; minutes: number } & Alone)
  | { kind: 'dash' };

/** How a noise keeps time with the marks, one for each turn of the crank. */
export type Beat =
  | 'every mark' | 'every second mark' | 'many a mark' | 'drifts' | 'steady' | 'rapid' | 'once' | 'with the wheels';

export interface Heard {
  kind: NoiseKind;
  beat: Beat;
  /** 0 to 1, as it arrives. */
  loud: number;
  bright: number;
  rough: number;
  /** By ear a zone, through metal the place the rod stands on. */
  from: string;
}

/** What turning the key brings. */
export interface Cranking {
  starts: boolean;
  /** On the key until it caught, or until the hand gave up. */
  seconds: number;
  rpm: number;
  /** Clicks a second, if clicking is all it does. */
  clicks: number;
  /** How much of their light the lamps lose meanwhile. */
  dims: number;
}

export interface Named {
  slot: SlotId;
  name: string;
}

/** What a hand was after. `hiddenBy`: what is in the way, by name. Then the rest tells of that, or of nothing. */
export interface Reached extends Named {
  hiddenBy: string[];
}

/** Something that lies about where it doesn't belong. `whose`: what is scratched into it. */
export interface Lying {
  what: ThingId;
  name: string;
  where: string;
  whose: Who | null;
}

export interface Stain {
  region: RegionId;
  where: string;
  of: 'water' | 'crust' | 'oil' | 'soot' | 'dust';
  much: number;
}

/** Something that has appeared where it was dry, and after how many minutes. */
export interface Shows extends Omit<Stain, 'much'> {
  minutes: number;
}

export interface Smells {
  rubber: number;
  petrol: number;
  sweet: number;
  oil: number;
  exhaust: number;
}

/** All that hangs in the air. `paint` is what hot iron does to it, and nobody has to smell that twice. */
export interface Air extends Smells {
  paint: number;
}

/** What the engine as a whole is doing. `uneven`: 0 round, 1 a beat is missing. */
export interface Mood {
  runs: boolean;
  rpm: number;
  uneven: number;
}

/** Hands of the dials from 0 to 1, and how bright the warning lamps are. */
export interface Dash {
  temp: number;
  charge: number;
  lamps: { charge: number; oil: number };
  /** °C of the air out of the heater. */
  heater: number;
}

export interface Smoke {
  white: number;
  blue: number;
  black: number;
}

/** `mood`: what the engine was doing meanwhile. Many tests say nothing if it can't be got to run. */
export type Observation =
  | {
    test: 'stand'; from: Spot; mood: Mood; heard: Heard[]; smells: Air; stains: Stain[];
    smoke: Smoke; steam: (Named & { much: number })[];
    /** Only for whoever sits at the wheel. */
    dash: Dash | null;
    /** Somebody has tied something on, and whoever stands there can't not see it. */
    trails?: Lying[];
  }
  | { test: 'listen'; from: Spot; mood: Mood; heard: Heard[] }
  | { test: 'rod'; where: string; mood: Mood; heard: Heard[] }
  /** `dead`: how many of four beats leave no mark. */
  | { test: 'strip'; where: string; mood: Mood; heard: Heard[]; dead: number }
  | { test: 'tea'; mood: Mood; ripples: number; pattern: 'smooth' | 'one corner' | 'in threes' | 'wild' }
  /** The hand held close: `puffs` is how hard gas blows against the palm, in beats. */
  | ({ test: 'heat'; degrees: number; puffs: number } & Reached)
  | ({ test: 'buzz'; buzz: number; gritty: number } & Reached)
  | ({ test: 'wet'; water: number; oil: number; crust: number } & Named)
  | ({ test: 'play'; mm: number } & Reached)
  | { test: 'smell'; smells: Air }
  | ({
    test: 'look'; fitted: boolean; hiddenBy: string[]; signs: { sign: Sign; much: number }[]; stains: Stain[];
    /** Nuts and bolts that simply aren't there. */
    missing: number;
    things: Lying[];
    patch: { material: MaterialId; name: string; place: PlaceKind; state: 'good' | 'tired' | 'gone' } | null;
  } & Named)
  /** In the order they turned up. */
  | { test: 'wipe'; mood: Mood; shows: Shows[]; stopped: Stopped | null }
  /** `mood` and what is heard are how it runs in the end. `minutes`: so long somebody stayed. */
  | { test: 'wait'; mood: Mood; minutes: number; shows: Shows[]; heard: Heard[]; stopped: Stopped | null }
  | { test: 'splash'; mood: Mood; before: Heard[]; after: Heard[] }
  | { test: 'mist'; mood: Mood; after: Mood; heard: Heard[]; sparks: (Named & { much: number })[] }
  /** rpm lost with each lead off, in the order of the cylinders. */
  | { test: 'pull'; mood: Mood; drops: number[] }
  /** Which cylinder is dead, before and after. 0: none. */
  | { test: 'swap'; mood: Mood; what: 'plug' | 'lead'; before: number; after: number; moves: boolean }
  /** Why it hangs, if it does: `free` when nobody holds the alternator, `long` when it is too long for where that stands. */
  | { test: 'press'; mm: number; hangs: 'free' | 'long' | null }
  | { test: 'beltoff'; mood: Mood; before: Heard[]; after: Heard[] }
  /** `coasts`: turns it goes on by itself. */
  | ({ test: 'spin'; rough: number; coasts: number } & Reached)
  | ({ test: 'squeeze'; hard: number; perished: number; degrees: number; stopped: Stopped | null } & Named)
  | ({ test: 'twist'; moves: boolean; before: Cranking; after: Cranking } & Named)
  | { test: 'jump'; over: 'clamps' | 'strap' | 'battery'; before: Cranking; after: Cranking }
  | { test: 'rev'; idle: Heard[]; blip: Heard[]; high: Heard[]; mood: Mood; pops: number }
  | { test: 'overnight'; key: Cranking; heard: Heard[]; smoke: Smoke }
  | { test: 'dip'; oil: number; petrol: number; water: number; ring: number }
  | { test: 'clutch'; mood: Mood; after: Mood; heard: Heard[] }
  | { test: 'key'; key: Cranking }
  | { test: 'lights'; mood: Mood; idle: number; high: number; lamp: number; heard: Heard[] }
  /** Gaps in mm, and how much quieter it gets with the blade in the widest. */
  | { test: 'feeler'; mood: Mood; gaps: number[]; widest: number; quieter: number }
  | { test: 'warm'; mood: Mood; minutes: number; degrees: number; cold: Heard[]; hot: Heard[]; stopped: Stopped | null }
  | ({ test: 'dash'; mood: Mood } & Dash)
  /** `where`: what people say for each place. `pulls`: m/s² with the foot down on the straight. */
  | { test: 'drive'; mood: Mood; home: boolean; pulls: number; where: Record<PlaceId, string>; places: Record<PlaceId, OnTheWay[]>; stopped: Stopped | null }
  /** `gives`: millimetres it moves under a hand. `knocks`: how loud it hits something then. */
  | ({ test: 'shake'; gives: number; knocks: number } & Named)
  | ({ test: 'finger'; mood: Mood; rpm: number; before: Heard[]; after: Heard[] } & Named)
  | { test: 'boot'; things: Lying[] }
  /** `sinks`: rpm lost by it. `bubbles`: how much blows out there. */
  | ({ test: 'soap'; mood: Mood; then: Mood; sinks: number; bubbles: number } & Named)
  | ({ test: 'pinch'; mood: Mood; then: Mood; sinks: number; before: Heard[]; after: Heard[] } & Named)
  /** rpm gained with the spark a little earlier, and a little later. */
  | { test: 'dist'; mood: Mood; early: number; late: number };
