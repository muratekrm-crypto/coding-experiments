/**
 * Scenes for the ear: a busy minute, a quiet morning. People without minds go from shelf to shelf, pay and leave, and
 * what the rules make of it is written down as a script that the browser renders (tools/listen.mjs), or counted.
 */
import type { Ctx } from '../../src/app';
import { createChances } from '../../src/audio/chances';
import { maps } from '../../src/audio/maps';
import type { Scripted } from '../../src/audio/offline';
import { createPlayer } from '../../src/audio/player';
import type { AnyRule, Hit, Loop } from '../../src/audio/rules';
import { usualClerk } from '../../src/data/tills';
import { chance, createRng, int, pick, range } from '../../src/shared/rng';
import { exitPoint } from '../../src/sim/nav/places';
import type { Body } from '../../src/sim/state/people';
import { frontOf, slotId } from '../../src/sim/state/shop';
import { standAt } from '../../src/sim/state/tills';
import type { Exit } from '../../src/sim/state/walking';
import type { Command, Sim, SimEvent } from '../../src/sim/types';
import { startPreset } from '../../src/test/presets';

export interface Heard extends Hit {
  /** Seconds. */
  time: number;
  why: string;
}

/** Listens to a simulation as the module does, without a browser: every event, every tick, ten looks a second. */
export function createEars(sim: Sim, now: () => number = () => 0) {
  const ctx = { sim } as Ctx;
  const player = createPlayer(1);
  const chances = createChances(maps.flatMap((map) => map.chances ?? []), 2);
  for (const map of maps) map.reset?.(ctx);
  const heard: Heard[] = [];
  const script: Scripted[] = [];
  const cost = { sum: 0, worst: 0, ticks: 0, usual: () => took.toSorted((a, b) => a - b)[took.length >> 1] ?? 0 };
  const took: number[] = [];
  const start = sim.state.tick;
  let loops: readonly Loop[] = [];

  const list = (hits: Hit | readonly Hit[] | null) => (hits === null ? [] : Array.isArray(hits) ? (hits as readonly Hit[]) : [hits as Hit]);
  return {
    heard,
    script,
    cost,
    get loops() {
      return loops;
    },
    /** One tick of the simulation and everything one hears of it. */
    tick(): Heard[] {
      sim.tick();
      const events: SimEvent[] = sim.drain();
      const { player: body, tick, walking } = sim.state;
      const time = (tick - start) / 10;
      const begin = now();
      const news: Heard[] = [];
      const note = (hits: readonly Hit[], why: string) => {
        for (const hit of hits) if (hit.at !== null) news.push({ ...hit, time, why });
      };
      for (const event of events) for (const map of maps) note(list((map.events?.[event.type] as AnyRule | undefined)?.(event, ctx, player) ?? null), event.type);
      for (const map of maps) note(map.tick?.(ctx, player) ?? [], 'tick');
      loops = maps.flatMap((map) => map.loops?.(ctx) ?? []);
      for (const { name, hits } of chances.pass(ctx, 0.1)) note(hits, `now and then: ${name}`);
      const spent = now() - begin;
      took.push(spent);
      cost.sum += spent;
      cost.worst = Math.max(cost.worst, spent);
      cost.ticks++;

      heard.push(...news);
      const doors = Object.entries(walking.doors).filter(([, door]) => door.open > 0.3).map(([id]) => id);
      script.push({ time, ear: { x: body.x, y: 1.62, z: body.z, heading: body.heading }, loops, doors });
      for (const { sound, time: _, why: __, ...options } of news) script.push({ time, id: sound, options });
      return news;
    },
  };
}

/* ------------------------------------------------------------------ people */

const LOOKS = ['commuter', 'dockhand', 'pensioner', 'parent', 'tourist', 'angler', 'bargain', 'gourmet', 'backpacker', 'clerk', 'magpie', 'schoolchild'];
const WAYS: [Exit, Exit][] = [['left', 'right'], ['right', 'left'], ['far_left', 'far_right'], ['far_right', 'far_left'], ['side', 'left'], ['left', 'side']];

interface Shopper {
  id: number;
  stage: 'comes' | 'basket' | 'shelves' | 'reaches' | 'queue' | 'pays' | 'goes' | 'passes';
  shelves: number;
  slot: string | null;
  /** Tick at which it goes on. */
  next: number;
}

export interface Crowd {
  /** At the same time in the shop, and in the street. */
  shoppers: number;
  passers: number;
  seed?: number;
}

/** Keeps so many people busy. To be called before every tick. */
export function createCrowd(sim: Sim, { shoppers, passers, seed = 3 }: Crowd) {
  const rng = createRng(seed, 'lab');
  const people = new Map<number, Shopper>();
  const command = (what: Command) => sim.do(what);
  const counter = Object.values(sim.state.shop.furniture).find(({ kind }) => kind === 'dots_counter');
  if (!counter) throw new Error('No counter');
  const stack = Object.values(sim.state.shop.furniture).find(({ kind }) => kind === 'basket_stack');

  function enter(role: 'shopper' | 'pedestrian'): void {
    const [from, to] = pick(rng, WAYS);
    const at = exitPoint(from);
    if (Object.values(sim.state.bodies).some(({ x, z }) => Math.hypot(at.x - x, at.z - z) < 1.1)) return;
    const look = pick(rng, LOOKS);
    const isChild = look === 'schoolchild';
    const pram = look === 'parent' && chance(rng, 0.6);
    const body: Partial<Body> = { role, look, x: at.x, z: at.z, height: isChild ? range(rng, 1.2, 1.45) : range(rng, 1.58, 1.86), radius: pram ? 0.5 : 0.27, pace: isChild ? range(rng, 1.3, 1.7) : range(rng, 0.8, 1.45) };
    const made = command({ type: 'body.place', body });
    if (!made.ok) return;
    const { id } = made as unknown as { id: number };
    people.set(id, { id, stage: role === 'shopper' ? 'comes' : 'passes', shelves: int(rng, 2, 6), slot: null, next: 0 });
    if (role === 'pedestrian') command({ type: 'body.walk', id, goal: { to: 'away', way: to } });
    else command({ type: 'body.walk', id, goal: stack ? { to: 'side', piece: stack.id } : { to: 'door', door: 'shop_door', side: 'in' } });
  }

  function toShelf(one: Shopper): void {
    const full = Object.values(sim.state.shop.furniture).filter(({ kind, z }) => kind !== 'storage_rack' && z > -6.2).flatMap((piece) => piece.slots.flatMap((row, level) => row.flatMap((slot, i) => (slot.count > 0 ? [slotId(piece.id, level, i)] : []))));
    one.slot = pick(rng, full);
    one.stage = 'shelves';
    command({ type: 'body.walk', id: one.id, goal: { to: 'slot', slot: one.slot } });
  }

  function goOn(one: Shopper): void {
    const { tick, bodies, shop } = sim.state;
    const body = bodies[one.id];
    if (!body) return;
    one.next = 0;
    if (one.stage === 'comes') {
      if (chance(rng, 0.8)) command({ type: 'body.place', body: { id: one.id, hands: { left: { kind: 'basket', goods: [] }, right: null } } });
      else command({ type: 'body.place', body: { id: one.id, hands: { left: null, right: null } } });
      one.stage = 'basket';
      one.next = tick + 6;
    } else if (one.stage === 'basket') toShelf(one);
    else if (one.stage === 'shelves' && one.slot) {
      const [piece, level, index] = one.slot.split(':').map(Number) as [number, number, number];
      const target = shop.furniture[piece];
      const duration = int(rng, 6, 18);
      if (target) body.gesture = { kind: 'reach', start: tick, duration, target: frontOf(target, level, index) };
      one.stage = 'reaches';
      one.next = tick + duration;
    } else if (one.stage === 'reaches') {
      body.gesture = null;
      const hasBasket = body.hands.left?.kind === 'basket';
      if (one.slot && hasBasket && chance(rng, 0.8)) {
        for (let i = chance(rng, 0.3) ? 2 : 1; i > 0; i--) command({ type: 'slot.take', slot: one.slot, into: 'basket', by: one.id });
      }
      if (--one.shelves > 0) {
        if (chance(rng, 0.3)) {
          // The next thing on the same shelf.
          one.stage = 'shelves';
          one.next = tick + int(rng, 8, 25);
        } else toShelf(one);
      } else if (hasBasket && body.hands.left?.kind === 'basket' && body.hands.left.goods.length > 0) {
        one.stage = 'queue';
        command({ type: 'body.walk', id: one.id, goal: { to: 'queue', piece: counter!.id } });
      } else leave(one);
    } else if (one.stage === 'queue') {
      const joined = command({ type: 'till.join', till: counter!.id, by: one.id, payer: { patience: 80 } });
      if (joined.ok) one.stage = 'pays';
      else one.next = tick + 5;
    }
  }

  function leave(one: Shopper): void {
    one.stage = 'goes';
    command({ type: 'body.walk', id: one.id, goal: { to: 'away' } });
  }

  function told(events: readonly SimEvent[]): void {
    for (const event of events) {
      if (event.type === 'walk.arrived') {
        const one = people.get(event.id);
        if (!one) continue;
        if (one.stage === 'goes' || one.stage === 'passes') {
          command({ type: 'body.remove', id: one.id });
          people.delete(one.id);
        } else if (one.stage !== 'queue') one.next = sim.state.tick + int(rng, 4, 22);
      } else if (event.type === 'walk.failed') {
        const one = people.get(event.id);
        if (one) one.next = sim.state.tick + 8;
      } else if (event.type === 'queue.reached') {
        const one = people.get(event.id);
        if (one?.stage === 'queue') goOn(one);
      } else if (event.type === 'till.done') {
        const one = people.get(event.customer);
        if (one) leave(one);
      }
    }
  }

  return {
    people,
    told,
    step(): void {
      const { tick } = sim.state;
      const count = (test: (one: Shopper) => boolean) => [...people.values()].filter(test).length;
      if (tick % 6 === 0 && count(({ stage }) => stage !== 'passes' && stage !== 'goes') < shoppers) enter('shopper');
      if (tick % 45 === 0 && count(({ stage }) => stage === 'passes') < passers) enter('pedestrian');
      for (const one of people.values()) if (one.next > 0 && tick >= one.next) goOn(one);
    },
  };
}

/* ------------------------------------------------------------------ scenes */

/** Where the player stands: x, z, heading. */
export const PLACES = { counter: [6.35, -4.9, 0], aisle: [3.2, -3, Math.PI], door: [6.5, -0.9, Math.PI], pavement: [4.6, 1.9, Math.PI] } as const;

export interface Scene {
  shoppers: number;
  passers: number;
  place: keyof typeof PLACES;
  /** Seconds that are heard, and seconds before that in which the shop fills. */
  seconds: number;
  before?: number;
  hour?: number;
  day?: number;
  phase?: 'morning' | 'open' | 'evening';
  /** The player goes from place to place instead of standing. */
  walks?: boolean;
  preset?: string;
  seed?: number;
}

export function playScene({ shoppers, passers, place, seconds, before = 45, hour, day = 2, phase = 'open', walks = false, preset = 'slice', seed = 3 }: Scene, now?: () => number) {
  const sim = startPreset(preset, { day, seed, bot: false });
  const counter = Object.values(sim.state.shop.furniture).find(({ kind }) => kind === 'dots_counter')!;
  // Only those of the scene: nobody comes by themselves.
  sim.state.arrivals.visitors = 0;
  if (phase !== 'morning') sim.do({ type: 'shop.open' });
  if (hour !== undefined) sim.state.clock.time = hour * 3600;
  if (phase === 'evening') sim.state.clock.phase = 'evening';
  const stand = ([x, z, heading]: readonly [number, number, number]) => sim.do({ type: 'player.pose', x, z, heading, pitch: 0, crouched: false });
  stand(PLACES[place]);
  if (shoppers > 0) {
    const at = standAt(counter, 'operator');
    const made = sim.do({ type: 'body.place', body: { role: 'staff', x: at.x, z: at.z } }) as unknown as { id: number };
    sim.do({ type: 'till.enter', till: counter.id, by: made.id, clerk: { ...usualClerk, mistakes: 0 } });
  }
  const crowd = createCrowd(sim, { shoppers, passers, seed });
  for (let i = 0; i < before * 10; i++) {
    crowd.step();
    sim.tick();
    crowd.told(sim.drain());
  }
  // The rules get to know everybody before one listens.
  if (hour !== undefined) sim.state.clock.time = hour * 3600;
  const ears = createEars(sim, now);
  const drain = sim.drain.bind(sim);
  sim.drain = () => {
    const events = drain();
    crowd.told(events);
    return events;
  };
  const stops: (keyof typeof PLACES)[] = ['aisle', 'door', 'counter'];
  let goal = 0;
  let rest = 20;
  for (let i = 0; i < seconds * 10; i++) {
    crowd.step();
    if (walks) {
      const { x, z } = sim.state.player;
      const [gx, gz] = PLACES[stops[goal % 3] as keyof typeof PLACES];
      const far = Math.hypot(gx - x, gz - z);
      if (rest > 0) rest--;
      else if (far < 0.2) [goal, rest] = [goal + 1, 30];
      else stand([x + ((gx - x) / far) * 0.15, z + ((gz - z) / far) * 0.15, Math.atan2(gx - x, gz - z)]);
    }
    ears.tick();
  }
  return { sim, ears, crowd };
}

/** How full it may be, for tools/balance.mjs: nobody, a usual hour, and as many as ever fit. */
export const CROWDS = {
  empty: { shoppers: 0, passers: 1, hour: 15, before: 5 },
  normal: { shoppers: 12, passers: 4, hour: 11 },
  full: { shoppers: 40, passers: 6, hour: 12, before: 60, preset: 'full_shop' },
} as const satisfies Record<string, Omit<Scene, 'place' | 'seconds'>>;

/** Everything tools/listen.mjs draws. */
export const scenes: Record<string, Scene> = {
  busy_counter: { shoppers: 14, passers: 5, place: 'counter', seconds: 60, hour: 11 },
  busy_aisle: { shoppers: 14, passers: 5, place: 'aisle', seconds: 60, hour: 11 },
  busy_door: { shoppers: 14, passers: 5, place: 'door', seconds: 60, hour: 11 },
  crowd: { shoppers: 40, passers: 6, place: 'aisle', seconds: 60, hour: 12, preset: 'full_shop', before: 60 },
  morning: { shoppers: 0, passers: 1, place: 'counter', seconds: 60, phase: 'morning', before: 5 },
  afternoon: { shoppers: 2, passers: 2, place: 'counter', seconds: 60, hour: 15 },
  evening: { shoppers: 0, passers: 0, place: 'aisle', seconds: 60, hour: 19.2, phase: 'evening', before: 5 },
  own_steps: { shoppers: 6, passers: 3, place: 'counter', seconds: 40, hour: 11, walks: true },
};
