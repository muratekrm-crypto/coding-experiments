/** The shop as a scene of the frame, and what scripts hold it by. */
import { slice } from '../content/days.ts';
import { demirkuyu } from '../content/people/index.ts';
import { describeCar } from '../sim/index.ts';
import type { Command, Comes, Look } from '../sim/index.ts';
import { testing, whenReady } from '../test/api.ts';
import type { YouEvent } from '../content/story/index.ts';
import type { Cast } from '../world/scenes/cast.ts';
import { Shop } from '../world/scenes/shop.ts';
import type { Visiting } from '../world/scenes/shop/visit/visiting.ts';
import type { Stand } from '../world/scenes/shop/traffic.ts';
import { onlyThis, visitOf } from '../world/scenes/shop/visit.ts';
import type { LampName } from '../world/shop/room.ts';
import type { App } from './app.ts';
import type { Handle, Kind } from './scene.ts';
import { ShopPapers } from './shop-papers.ts';

/** From where the budget is measured, and what one wants to see from outside. */
const views: Handle['views'] = {
  wide: { p: [-1.7, 1.55, -4.6], t: [0.5, 0.95, 0.2], fov: 60 },
  in: { p: [0.4, 1.6, 4.2], t: [0, 1.2, -3], fov: 60 },
  out: { p: [0.5, 1.6, 0.6], t: [-0.9, 1.35, 9], fov: 60 },
  door: { p: [-0.2, 1.6, 4.6], t: [-3, 1.6, 20], fov: 60 },
  bay: { p: [0, 1.42, -2.5], t: [0, 0.68, -1.5], fov: 50 },
  bench: { p: [0.9, 1.55, -1.6], t: [2.7, 1.05, -2.3], fov: 55 },
  office: { p: [0.9, 1.6, -4.7], t: [0.9, 1.1, -7.4], fov: 64 },
  dark: { p: [-0.9, 1.6, -0.4], t: [-4.6, 0.9, 2.6], fov: 60 },
  loft: { p: [1.6, 3.5, -5.4], t: [-0.2, 1.2, 3], fov: 60 },
  up: { p: [0.5, 1.5, 1], t: [-0.5, 4, -2.5], fov: 60 },
  apron: { p: [2.6, 1.6, 8.4], t: [-1.6, 1.5, 4.2], fov: 60 },
  arch: { p: [1.4, 1.6, 8.2], t: [-20, 2, 12.6], fov: 60 },
  bend: { p: [-3, 1.6, 8.2], t: [14, 2.4, 14], fov: 60 },
  across: { p: [-0.6, 1.6, 7.4], t: [0.6, 2.4, 19.8], fov: 60 },
  front: { p: [-1.2, 1.6, 17.5], t: [-0.9, 2.2, 5], fov: 60 },
};

export interface Wish {
  /** The shutter, 0 to 1, at once. */
  shutter?: number;
  /** The minute of the day it is to look at, from now on. The game doesn't hear of it. */
  minute?: number;
  weather?: { look: Look; much: number };
  /** Whatever one can click on, by its name, from wherever one is. */
  use?: string;
  /** Lamps that burn, and no other. */
  lamps?: LampName[];
  /** To put somebody somewhere: metres, degrees. */
  to?: { x: number; z: number; yaw?: number; pitch?: number; above?: boolean };
  /** A car that stands there, as if it had always. */
  put?: { car: string; spot: Stand };
  /** By itself, or as this says. */
  arrive?: string | { car: string; how: Comes };
  leave?: string;
  /** Straight to the rules. */
  command?: Command;
  /** Something you do that only the people in there understand: a nod, a question. */
  you?: YouEvent;
}

function handle(app: App): Handle {
  const scene = (): Shop => app.picture!.scene as Shop;
  /** Through the side door one comes in alone. */
  const people = (): Cast | undefined => (scene().alone ? undefined : scene().part('cast') as Cast | undefined);
  const visit = (): Visiting | undefined => scene().part('visit') as Visiting | undefined;
  return {
    views,
    state: () => {
      const { game: { state }, room, cars, hour, weather, ground, chain, things, hands: { on, verbs, parts } } = scene();
      const { feet } = scene().player.rig.walker;
      return {
        story: null, people: [], ...people()?.told, visit: visit()?.told ?? null,
        day: state.days.number, stage: state.days.stage, clock: state.clock, shown: hour.shown, weather, money: state.money,
        callers: state.days.callers.map(({ id, who, car, stage }) => ({ id, who, car, stage })),
        jobs: state.jobs.map(({ id, who, car, stage, price, paid, said, outcome }) => ({ id, who, car, stage, price, paid, say: said?.say ?? null, outcome })),
        shutter: room.open, goal: chain.goal, gap: room.shutter.gap, above: ground.above, feet, things: things.names,
        hands: {
          on: on?.id ?? null, here: verbs.work.here, tool: verbs.tool, task: verbs.work.task === null ? null : { bolt: verbs.work.task.bolt, phase: verbs.work.task.phase },
          busy: verbs.work.busy, lies: parts.layout.all.map(({ what }) => what),
          bolts: on === null ? {} : Object.fromEntries(Object.entries(state.cars[on.id]!.bolts).map(([id, { turn }]) => [id, turn])),
        },
        cars: cars.all.map(({ id, spot, pose, rolls: { going, nose }, signals, view }) => ({
          id, spot, pose, nose, rpm: signals.rpm, tight: signals.belt.tension, squeals: signals.noises.find(({ kind }) => kind === 'squeal')?.loud ?? 0,
          doors: Object.fromEntries(view.doors.map((door) => [door, view.isOpen(door)])), ...(going !== null && { to: going.to, at: going.at, speed: going.speed, by: going.by, leg: going.leg }),
        })),
      };
    },
    text: () => {
      const { room, cars, hour, under, hands } = scene();
      const [h, m] = [Math.floor(hour.shown / 60), Math.floor(hour.shown % 60)];
      const share = room.open < 0.02 ? 'down' : room.open < 0.9 ? 'half way up' : 'up';
      const told = cars.all.map(({ id, spot, rolls: { going } }) => {
        const where = going !== null ? (going.to === 'gone' ? 'leaves' : 'comes in') : { bay: 'stands in the bay', apron: 'waits on the apron', kerb: 'stands at the kerb', wall: 'stands at the wall', road: 'waits in the road', way: 'hangs on the hook' }[spot];
        return `The car "${id}" ${where}. ${going === null ? describeCar(cars.run(id), 'front') : ''}`;
      });
      return [`It is ${h}:${String(m).padStart(2, '0')}. The shutter is ${share}.`, ...told, hands.verbs.work.here ? 'Your hands are over the engine.' : '', under === null ? '' : `Under the cursor: ${under}.`].filter(Boolean).join('\n');
    },
    send: (command) => {
      const one = scene();
      const { shutter, minute, weather, use, lamps, to, put, arrive, leave, command: straight, you } = command as Wish;
      if (weather !== undefined) one.weather = weather;
      if (minute !== undefined) {
        one.hour.set({ day: one.game.state.clock.day, minute });
        one.hour.held = true;
      }
      if (shutter !== undefined || lamps !== undefined || to !== undefined || minute !== undefined) {
        const now = one.place();
        const { yaw = now.yaw * 180 / Math.PI, pitch = now.pitch * 180 / Math.PI, ...where } = to ?? {};
        one.stand({ ...now, ...where, ...(to !== undefined && { dock: null, above: to.above ?? false }), yaw: yaw * Math.PI / 180, pitch: pitch * Math.PI / 180, ...(shutter !== undefined && { shutter }) });
        if (lamps !== undefined) for (const name of one.lamps) one.room.switch(name, lamps.includes(name));
      }
      if (use !== undefined) one.use(use);
      if (put !== undefined) one.cars.put(put.car, put.spot);
      if (arrive !== undefined) one.day.comes(...(typeof arrive === 'string' ? [arrive, 'wheels'] as const : [arrive.car, arrive.how] as const));
      if (leave !== undefined) one.cars.leave(leave);
      if (straight !== undefined) one.game.dispatch(straight);
      if (you !== undefined) people()?.does(you);
    },
    point: (name) => people()?.troupe.face(name) ?? scene().point(name),
  };
}

export const shop: Kind = {
  build: (kit) => {
    const asked = new URLSearchParams(location.search);
    const visit = visitOf(asked);
    const content = { ...demirkuyu, plan: slice };
    const seed = Number(asked.get('seed') ?? NaN);
    const building = Shop.build(kit, {
      content: visit === null ? content : onlyThis(content, visit), visit,
      seed: () => (Number.isFinite(seed) ? seed : testing ? 1 : Math.floor(Math.random() * 2 ** 31)),
    });
    // Nobody who plays waits for whatever comes later, but a script would see an empty shop.
    if (testing) whenReady(building.then(({ soon }) => Promise.all(soon)), 'whatever comes soon');
    return building;
  },
  errands: (app) => new ShopPapers(app),
  handle,
};
