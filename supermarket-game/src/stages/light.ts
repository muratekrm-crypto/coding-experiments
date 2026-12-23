/**
 * The light in the rooms for review: `?stage=light`, with `&preset=full_shop` for all rooms. Keys: 1 white balls in the
 * air, 2 a slice seen from above, 3 one seen from the street, 4 the shop alone; up and down move a slice; left and right
 * change the hour; O switches the lamps, one after the other; S puts the first shelf in front of the window and back; C
 * goes through the places where mistakes would show.
 * Scripts: `await __sc.light.show('lying', 1.1)`, `await __sc.light.place(3)`, `await __sc.light.lamps(1)`.
 */
import type { Ctx, Stage } from '../app';
import { furniture } from '../data/index';
import type { Tripod } from '../render/camera';
import { createBalls, createSlice } from '../render/light/review';
import type { Exhibit } from '../render/review/exhibit';
import { picture, view } from '../render/view';
import { HOUR } from '../shared/calendar';

const VIEWS = ['balls', 'lying', 'standing', 'shop'] as const;
type What = (typeof VIEWS)[number];

declare module '../test/api' {
  interface TestApi {
    light: {
      /** Balls, a slice at this height, one at this depth, or the shop alone. */
      show(what: What, at?: number): Promise<void>;
      /** One of the eight places where light would leak or leave blotches. */
      place(number: number): Promise<void>;
      /** So many lamps are on. */
      lamps(count: number): Promise<void>;
    };
  }
}

/** Corners, edges and what stands close to walls: where cells of walls and furniture would show. */
const PLACES: Tripod[] = [
  { pos: [2.6, 1.6, -2.4], look: [0, 2.6, -6] },
  { pos: [5.4, 1.6, -3.2], look: [8, 2.4, 0] },
  { pos: [3.2, 0.5, -4.4], look: [2.6, 0.1, -6] },
  { pos: [3.4, 1.5, -3.2], look: [2, 0.4, -3.1] },
  { pos: [6, 1.5, -5.2], look: [8, 0.2, -6] },
  { pos: [4, 0.6, -3], look: [4, 3.2, -4.6] },
  { pos: [6.6, 1.6, -4.6], look: [7.4, 1, -7.6] },
  { pos: [2.2, 1.6, 2.6], look: [4.4, 0.8, -0.4] },
];
const START = { lying: 1.1, standing: -3 };

let shown: Exhibit | null = null;
let what: What = 'balls';
let at = 0;
let place = 0;

function show(ctx: Ctx, next: What, where = next === 'standing' ? START.standing : START.lying): void {
  shown?.dispose();
  [what, at] = [next, where];
  shown = next === 'balls' ? createBalls(ctx.view) : next === 'shop' ? null : createSlice(ctx.view, next, where);
  ctx.view.camera.tripod = shown?.camera ?? { pos: [6.5, 1.62, -0.6], look: [2.5, 1.2, -5.5] };
}

function goTo(ctx: Ctx, number: number): void {
  show(ctx, 'shop');
  place = (number + PLACES.length) % PLACES.length;
  ctx.view.camera.tripod = PLACES[place] ?? null;
}

const lampsOf = ({ sim }: Ctx) => Object.values(sim.state.shop.furniture).filter(({ kind }) => furniture.get(kind).lamp);

function light(ctx: Ctx, count: number): void {
  lampsOf(ctx).forEach(({ id, on }, i) => {
    if (on !== i < count) ctx.do({ type: 'furniture.switch', piece: id, on: i < count });
  });
}

/** Where the shelf stood before it was put in front of the window. */
let home: { x: number; z: number; rot: 0 | 1 | 2 | 3 } | null = null;

function moveShelf(ctx: Ctx): void {
  const shelf = Object.values(ctx.sim.state.shop.furniture).find(({ kind }) => furniture.get(kind).levels);
  if (!shelf) return;
  const { x, z, rot } = shelf;
  const to = home ?? { x: 3, z: -0.8, rot: 0 as const };
  if (ctx.do({ type: 'furniture.move', piece: shelf.id, ...to }).ok) home = home ? null : { x, z, rot };
}

function listen(ctx: Ctx): void {
  addEventListener('keydown', ({ key }) => {
    const next = VIEWS[Number(key) - 1];
    const hours = { ArrowRight: 0.5, ArrowLeft: -0.5 }[key];
    const step = { ArrowUp: 1, ArrowDown: -1 }[key];
    if (next) show(ctx, next);
    if (hours) ctx.do({ type: 'clock.set', time: ctx.sim.state.clock.time + hours * HOUR });
    if (step && what === 'lying') show(ctx, what, Math.min(3.1, Math.max(0.05, at + step * 0.19)));
    if (step && what === 'standing') show(ctx, what, at + step * 0.25);
    if (key === 'o') light(ctx, (lampsOf(ctx).filter(({ on }) => on).length + 1) % (lampsOf(ctx).length + 1));
    if (key === 's') moveShelf(ctx);
    if (key === 'c') goTo(ctx, place + 1);
  });
}

export const stage: Stage = {
  preset: 'slice',
  modules: [
    view,
    {
      id: 'light_stage',
      init(ctx) {
        const { test } = ctx;
        const draw = () => test?.advance(0) ?? Promise.resolve();
        if (test) {
          test.light = {
            show: (next, where) => (show(ctx, next, where), draw()),
            place: (number) => (goTo(ctx, number), draw()),
            lamps: (count) => (light(ctx, count), draw()),
          };
        }
        listen(ctx);
      },
      reset: () => (home = null),
      frame(ctx) {
        // The rooms are known only once the view has drawn them for the first time.
        if (shown || what !== 'balls' || ctx.view.house.rooms.length === 0) return;
        const wanted = new URLSearchParams(location.search).get('show');
        show(ctx, VIEWS.find((one) => one === wanted) ?? 'balls');
      },
    },
    picture,
  ],
};
