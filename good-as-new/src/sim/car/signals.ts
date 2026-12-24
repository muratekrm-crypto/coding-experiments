/**
 * What the machine gives off: everything an ear, an eye, a hand or a nose can get hold of. Sound,
 * picture, the tea on the bonnet, the tests and the bots all read this and nothing else.
 */
import type { NodeId, PlaceId, SlotId, Surface } from './types.ts';

/** The twelve kinds of noise (design/faults.md). `miss` is the beat that should be there and isn't. */
export type NoiseKind =
  | 'tick' | 'knock' | 'squeal' | 'growl' | 'hiss' | 'hum' | 'whine' | 'clunk' | 'rattle' | 'scrape'
  | 'pop' | 'miss';

/** What a noise keeps time with. `cam` turns once while the crank turns twice. */
export type Sync = 'crank' | 'cam' | 'belt' | 'wheel' | 'prop' | 'free' | 'event';

export interface Noise {
  /** Stays the same from frame to frame, so a voice can hold on to it. For machines, not for players. */
  id: string;
  kind: NoiseKind;
  at: NodeId;
  sync: Sync;
  /** Where in the turn of whatever it keeps time with the beat falls, 0 to 1. */
  phase: number;
  /** Beats per turn of what it keeps time with. For `free` per second, for `event` 0. */
  rate: number;
  /** Beats per second right now, whatever they keep time with. 0 for something that doesn't beat. */
  hz: number;
  /** 0 to 1: at the source, before the metal and the air take their share. */
  loud: number;
  /** 0 dull, 1 sharp. */
  bright: number;
  /** 0 clean, 1 all grit. */
  rough: number;
}

export interface CylinderSignal {
  /** Its last push: 0 dead, 1 healthy. */
  push: number;
}

export interface Signals {
  rpm: number;
  /** Turns, 0 to 2. 0 is cylinder 1 firing. */
  crank: number;
  cyl: CylinderSignal[];
  throttle: number;
  /** How full the cylinders are, 0 to 1. */
  load: number;
  /** km/h */
  speed: number;
  gear: number;
  clutch: number;
  noises: Noise[];
  smoke: { white: number; blue: number; black: number; steam: { slot: SlotId; amount: number }[] };
  /** `amp`: how much the engine shakes. `uneven`: how much of that comes from pushes that differ. */
  shake: { amp: number; uneven: number };
  /** Hands of the dials, 0 to 1. */
  needles: { temp: number; charge: number; oil: number; fuel: number; speed: number };
  /** °C of the air out of the heater. */
  heater: number;
  /** 0 dark, 1 bright. */
  lamps: { charge: number; oil: number; hand: number; head: number };
  slotTemp(slot: SlotId): number;
  slotWet(slot: SlotId): number;

  /** For the voice of the engine. */
  engine: {
    /** Degrees the spark comes late. */
    spark: number;
    /** 0 stone cold, 1 at working temperature. */
    heat: number;
    /** How wide each cylinder's exhaust port blows right now. */
    gap: number[];
    /** Hole in the silencer. */
    hole: number;
    /** 1 is a healthy film of oil. */
    oil: number;
    /** What the starter gives. */
    starter: number;
    /** Valve gap beyond the right one, inlet and outlet of cylinder 1, then of 2, and so on. */
    lash: number[];
    /** Speed of the fan as a share of what it should have. */
    fan: number;
  };
  /** For the voice of the belt and for whoever draws it. */
  belt: {
    /** Share of its speed that is lost. 1 stands still while the pulley turns. */
    slip: number;
    /** What hangs on it, 0 to 1. */
    load: number;
    wet: number;
    /** 1 is right, below it flaps, above it sings. */
    tension: number;
    /** Turns of the crank pulley the belt has followed, 0 to 1000. */
    turns: number;
  };
  /** Turns of the wheels, 0 to 1000. */
  wheels: number;
  /**
   * What the car feels of the road, and how its body lies. `bump`: m/s² up, over each axle. `sway` and
   * `surge`: m/s² to the right and forward, so in a left-hand bend `sway` is below zero and everything
   * loose goes right. `roll` and `pitch`: radians its right side and its nose hang low. `lift`: metres
   * the body stands higher over each axle than at rest.
   */
  ride: {
    bump: { front: number; rear: number };
    sway: number;
    surge: number;
    roll: number;
    pitch: number;
    lift: { front: number; rear: number };
  };
  /** Only on the loop: where, on what, how the wheel is turned (-1 left, 1 right), and whether the traffic light shows red. */
  road: { place: PlaceId | null; under: Surface; steer: number; red: boolean } | null;
  /** Ignition jumping where it shouldn't: visible in the dark. */
  sparks: { slot: SlotId; amount: number }[];
  /** What hangs in the air. */
  smells: { rubber: number; petrol: number; sweet: number; oil: number; exhaust: number; paint: number };
}
