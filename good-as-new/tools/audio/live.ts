/** Puts somebody into the shop or in front of it and lets time go by, as fast as this machine can. */
import type { Spot } from '../../src/audio/graph.ts';
import { Foley } from '../../src/audio/foley.ts';
import { Surroundings } from '../../src/audio/room.ts';
import type { Around } from '../../src/audio/room.ts';
import { Street } from '../../src/audio/street.ts';
import type { HabitId } from '../../src/audio/street-habits.ts';
import type { PlaceId } from '../../src/audio/graph.ts';
import type { VoiceKind } from '../../src/audio/worklet/voices.ts';
import { dB, weighted } from './analyse.ts';
import { QUANTUM, Stage } from './stage.ts';

export const STANDS = {
  /** At the open bonnet, looking at the back wall. */
  shop: { at: [0.3, 1.62, -1.9], ahead: [0, 0, 1], place: 'shop' },
  door: { at: [0.3, 1.62, 4.3], ahead: [0, 0, 1], place: 'shop' },
  street: { at: [0.3, 1.62, 8.4], ahead: [0, 0, 1], place: 'outside' },
  cabin: { at: [-0.35, 1.15, 0.4], ahead: [0, 0, -1], place: 'cabin' },
} as const satisfies Record<string, { at: Spot; ahead: Spot; place: PlaceId }>;
export type StandId = keyof typeof STANDS;

export interface Happening {
  t: number;
  who: HabitId;
  what: string;
  at: Spot;
}

export interface Life {
  seconds: number;
  around?: Partial<Around>;
  ear?: StandId;
  seed?: number;
  /** Hours per minute. */
  pace?: number;
  rate?: number;
  /** Called before every frame, for whoever wants to do something in the meantime. */
  frame?: (t: number, room: Surroundings, street: Street, foley: Foley) => void;
}

export function live({ seconds, around = {}, ear = 'shop', seed = 1, pace = 1 / 60, rate = 48000, frame }: Life): {
  rate: number; channels: [Float32Array, Float32Array]; events: Happening[]; cost: Map<VoiceKind, number>;
} {
  const stage = new Stage(rate);
  const events: Happening[] = [];
  let t = 0;
  const foley = new Foley(stage.graph, { clock: () => t * 1000 });
  const room = new Surroundings(stage.graph, { foley, seed });
  const street = new Street(stage.graph, room, { seed, heard: (who, what, at) => events.push({ t, who, what, at }) });
  room.set({ ...around });
  const from = room.now.hour;
  const { at, ahead, place } = STANDS[ear];
  stage.place(place);
  stage.listen(at, ahead);
  const length = Math.round((seconds * rate) / QUANTUM) * QUANTUM;
  const channels: [Float32Array, Float32Array] = [new Float32Array(length), new Float32Array(length)];
  let next = 0;
  for (let k = 0; k < length; k += QUANTUM) {
    t = k / rate;
    while (t >= next) {
      room.set({ hour: from + (t / 60) * pace });
      frame?.(t, room, street, foley);
      room.tick(1 / 60, at);
      street.tick(1 / 60);
      next += 1 / 60;
    }
    stage.play(channels[0].subarray(k, k + QUANTUM), channels[1].subarray(k, k + QUANTUM));
  }
  return { rate, channels, events, cost: stage.cost };
}

/** Loudness of every three seconds, from the quietest to the loudest, in LUFS. */
export function short(channels: readonly Float32Array[], rate: number): number[] {
  const parts = channels.map((x) => weighted(x, rate));
  const block = 3 * rate;
  const list: number[] = [];
  for (let at = 0; at + block <= parts[0]!.length; at += rate) {
    let sum = 0;
    for (const y of parts) for (let i = at; i < at + block; i++) sum += y[i]! ** 2;
    list.push(-0.691 + dB(sum / block));
  }
  return list.sort((a, b) => a - b);
}
