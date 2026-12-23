/** What a person standing in the shop hears: the same places, echo and limiter as in the game. */
import { BEHIND_GLASS, BUS_GAIN, GLASS, IN_WORLD, distanceGain, echoGain } from '../../src/audio/worklet/levels.ts';
import type { BusId } from '../../src/audio/worklet/levels.ts';
import { Limiter, Room } from '../../src/audio/worklet/room.ts';
import type { PlaceId } from '../../src/audio/worklet/room.ts';

export interface Stem {
  name: string;
  bus: BusId;
  sound: Float32Array;
  /** Where it is, for sounds that aren't among those in `CAR`. */
  at?: Spot;
}

type Spot = readonly [x: number, y: number, z: number];

/** Where a car's sounds come from, in metres. The middle of the engine is above 0, the car goes on along z. */
export const CAR: Readonly<Record<string, Spot>> = {
  block: [0, 0.75, 0],
  intake: [0.15, 0.95, 0.1],
  starter: [-0.3, 0.5, 0.35],
  belt: [0, 0.7, -0.35],
  exhaust: [0.45, 0.3, 3.35],
};

export interface Ear {
  readonly at: Spot;
  readonly ahead: Spot;
  readonly place: PlaceId;
}

export const EARS = {
  bonnet: { at: [0.15, 1.62, -1.05], ahead: [0, 0, 1], place: 'shop' },
  behind: { at: [0.9, 1.62, 4.9], ahead: [0, 0, -1], place: 'outside' },
  seat: { at: [-0.35, 1.15, 1.55], ahead: [0, 0, -1], place: 'cabin' },
} as const satisfies Record<string, Ear>;

export type EarId = keyof typeof EARS;

export interface MixOptions {
  ear?: EarId;
  limit?: boolean;
}

/** Two channels, as the browser would make them, except for the finer work of its 3D panning. */
export function mixdown(stems: readonly Stem[], rate: number, { ear = 'bonnet', limit = true }: MixOptions = {}): [Float32Array, Float32Array] {
  const length = Math.max(...stems.map((s) => s.sound.length));
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  const send = new Float32Array(length);
  const { at, ahead, place } = EARS[ear];
  for (const { name, bus, sound, at: own } of stems) {
    const spot = own ?? CAR[name] ?? CAR.block!;
    const away = [spot[0] - at[0], spot[1] - at[1], spot[2] - at[2]] as const;
    const metres = Math.hypot(...away);
    const flat = Math.hypot(away[0], away[2]) || 1;
    // Both loudspeakers get something of everything, as both ears would.
    const side = ((away[2] * ahead[0] - away[0] * ahead[2]) / flat) * 0.5;
    const angle = ((side + 1) * Math.PI) / 4;
    const gain = distanceGain(metres) * BUS_GAIN[bus] * Math.SQRT2;
    const echo = IN_WORLD[bus] ? echoGain(metres) * BUS_GAIN[bus] : 0;
    const heard = place === 'cabin' && BEHIND_GLASS[bus] ? dulled(sound, rate) : sound;
    for (let i = 0; i < heard.length; i++) {
      left[i] = left[i]! + heard[i]! * gain * Math.cos(angle);
      right[i] = right[i]! + heard[i]! * gain * Math.sin(angle);
      send[i] = send[i]! + heard[i]! * echo;
    }
  }
  const room = new Room(rate);
  room.set(place);
  // The room needs a moment to move its walls.
  const nothing = new Float32Array(Math.round(rate / 2));
  room.render(nothing, nothing.slice(), nothing.slice(), nothing.length);
  room.render(send, left, right, length);
  if (limit) new Limiter(rate).render(left, right, length);
  return [left, right];
}

/** The browser's high shelf, sample by sample. What it returns works in place and remembers where it was. */
export function shelf(rate: number, { hz, gain }: { hz: number; gain: number }): (x: Float32Array) => void {
  const a = 10 ** (gain / 40);
  const w = (2 * Math.PI * hz) / rate;
  const cos = Math.cos(w);
  const bend = 2 * Math.sqrt(a) * (Math.sin(w) / Math.SQRT2);
  const a0 = a + 1 - (a - 1) * cos + bend;
  const b0 = (a * (a + 1 + (a - 1) * cos + bend)) / a0;
  const b1 = (-2 * a * (a - 1 + (a + 1) * cos)) / a0;
  const b2 = (a * (a + 1 + (a - 1) * cos - bend)) / a0;
  const a1 = (2 * (a - 1 - (a + 1) * cos)) / a0;
  const a2 = (a + 1 - (a - 1) * cos - bend) / a0;
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  return (x) => {
    for (let i = 0; i < x.length; i++) {
      const v = b0 * x[i]! + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      [x2, x1, y2, y1] = [x1, x[i]!, y1, v];
      x[i] = v;
    }
  };
}

/** A whole recording through such a shelf, which leaves the recording itself alone. */
export function dulled(sound: Float32Array, rate: number, by: { hz: number; gain: number } = GLASS): Float32Array {
  const heard = sound.slice();
  shelf(rate, by)(heard);
  return heard;
}
