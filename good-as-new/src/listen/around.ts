/** The shop and the street in front of it, at some hour and in some weather, and what runs by itself in there. */
import { compose } from '../audio/dsp/hit-events.ts';
import { composeShop } from '../audio/dsp/hit-shop.ts';
import { Rand } from '../audio/dsp/core.ts';
import type { AudioGraph, PlaceId, Spot } from '../audio/graph.ts';
import { Surroundings } from '../audio/room.ts';
import type { Around } from '../audio/room.ts';
import { Mouth, Street } from '../audio/street.ts';
import { HOMES } from '../audio/street-habits.ts';
import type { EarId } from '../content/listen.ts';
import { handsOf } from './hands.ts';
import type { Playing, Setting, Source } from './play.ts';

/** By the open shutter, and outside on the pavement. */
const STANDS: Partial<Record<EarId, { at: Spot; place: PlaceId }>> = {
  shop: { at: [0.3, 1.62, 1.6], place: 'shop' },
  street: { at: [0.3, 1.62, 8.4], place: 'outside' },
};

function standAt(graph: AudioGraph, ear: EarId): Spot {
  const { at, place } = STANDS[ear] ?? STANDS.shop!;
  graph.listen(at, [0, 0, 1]);
  graph.place(place);
  handsOf(graph).at([at[0], at[1] - 0.6, at[2] + 0.7]);
  return at;
}

const FAIR = { day: 2, month: 9, celsius: 22, wind: 0.15, shutter: 1, engine: 0 } as const;
/** Seconds of the street that have gone by before somebody listens. Neighbours take their time. */
const EARLIER = 90;
const FRAME = 0.05;
/** Seconds for which a neighbour is named after having been heard. */
const NAMED = 3.5;

function moment(weather: Partial<Around> & { hour: number }, seed: number): Source {
  return (graph, setting) => {
    const room = new Surroundings(graph, { foley: handsOf(graph) });
    room.set({ ...FAIR, ...weather });
    let who: string | null = null;
    let named = 0;
    const street = new Street(graph, room, { seed, heard: (id) => { who = id; named = NAMED; } });
    let ear = setting.ear;
    let at = standAt(graph, ear);
    room.tick(FRAME, at);
    // The first of them is about to make a sound when the tape begins.
    for (let t = 0; t < EARLIER || (who === null && t < 4 * EARLIER); t += FRAME) street.tick(FRAME);
    let { hour } = weather;
    return {
      get now() { return named > 0 ? who : null; },
      tick(dt, now) {
        if (now.ear !== ear) at = standAt(graph, (ear = now.ear));
        named -= dt;
        hour += dt / 3600;
        room.set({ hour });
        room.tick(dt, at);
        street.tick(dt);
        return true;
      },
      stop() {
        street.stop();
        room.stop();
      },
    } satisfies Playing;
  };
}

/** Something in the shop that runs by itself, with the rest of it as quiet as at night. */
function indoors(what: Partial<Around>, seconds: number, act: (graph: AudioGraph, room: Surroundings, t: number, dt: number, now: Setting) => void = () => {}): Source {
  return (graph, setting) => {
    const room = new Surroundings(graph, { foley: handsOf(graph) });
    room.set({ ...FAIR, hour: 14, shutter: 0, wind: 0, ...what });
    const at = standAt(graph, setting.ear);
    let t = 0;
    return {
      tick(dt, now) {
        act(graph, room, t, dt, now);
        t += dt;
        room.tick(dt, at);
        return t < seconds;
      },
      stop: () => room.stop(),
    };
  };
}

/**
 * The tyre man of `street-habits.ts` with one wheel, without the minutes he takes between two of them:
 * the same mouth, as far away and as loud. Seconds, and how hard the nut makes it.
 */
const NUTS = [[0.2, 0.75, 0.9], [1.5, 0.5, 0.6], [2.6, 0.3, 0.8], [3.1, 0.55, 0.7], [4.4, 0.45, 0.5], [5.5, 0.9, 1]] as const;
const wheelGun: Source = (graph) => {
  const room = new Surroundings(graph, { foley: handsOf(graph) });
  room.set({ ...FAIR, hour: 10.5 });
  const at = standAt(graph, 'street');
  const mouth = new Mouth(graph.voice('far', { spots: { far: HOMES.tyres } }), { next: 0 });
  Object.assign(mouth, { spot: HOMES.tyres, loud: 0.55, bright: 8000, echo: 0.45 });
  const chance = new Rand(5);
  let t = 0;
  let load = 0;
  let next = 0;
  const falls: [number, () => void][] = [
    [7, () => mouth.hit(composeShop('clatter', chance, 2))],
    [8.6, () => mouth.hit(compose('part.pop', chance, 0.5, 'rubber'))],
  ];
  mouth.take('tyres', 0, 10);
  room.tick(FRAME, at);
  return {
    tick(dt) {
      t += dt;
      const nut = NUTS.find(([from, long]) => t >= from && t < from + long);
      if (!nut) mouth.halt();
      else if (t >= next) {
        next = t + 0.09;
        load = Math.min(1, Math.max(0.15, nut[2] - (0.3 * (t - nut[0])) / nut[1] + 0.12 * chance.white()));
        mouth.run({ machine: 'impact', speed: 1, load });
      }
      if (falls.length > 0 && t >= falls[0]![0]) falls.shift()![1]();
      room.tick(dt, at);
      mouth.look(t, room);
      return t < 10;
    },
    stop() {
      mouth.stop();
      room.stop();
    },
  };
};

export const AROUND = {
  morning: moment({ hour: 7.83, shutter: 0.5 }, 3),
  noon: moment({ hour: 12.8 }, 4),
  evening: moment({ hour: 18.5 }, 5),
  night: moment({ hour: 22.5, wind: 0.45, shutter: 0 }, 6),
  rain: moment({ hour: 15, rain: 0.4, month: 10, celsius: 14, leak: 0.5 }, 7),
  storm: moment({ hour: 16, rain: 1, wind: 0.55, celsius: 18, leak: 1 }, 8),
  snow: moment({ hour: 11, snow: 1, month: 12, celsius: -4, stove: 0.7, shutter: 0.3 }, 9),
  wheel_gun: wheelGun,
  compressor: indoors({ compressor: true }, 25, (_, room, t, dt) => { if (t < 4) room.use(dt * 4); }),
  stove: indoors({ stove: 0.8 }, 16, (graph, _, t, dt) => {
    const { stove } = handsOf(graph);
    const due = (when: number): boolean => t <= when && t + dt > when;
    if (due(0.1)) stove.door(0.4);
    if (due(1.2)) stove.log();
    if (due(2.6)) stove.door(0.6);
  }),
  tubes: indoors({ tubes: 0 }, 10, (graph, room, t, dt, { dial }) => {
    const { light } = handsOf(graph);
    const due = (when: number): boolean => t <= when && t + dt > when;
    if (due(0.1)) light.switch();
    if (due(0.35)) light.tube(dial);
    if (due(1.6)) room.set({ tubes: 1, old: dial });
  }),
} satisfies Record<string, Source>;
