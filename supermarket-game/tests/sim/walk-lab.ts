/** People for tests of walking, without minds: they go from shelf to shelf, pay and leave. And eyes that watch how they move. */
import { furniture } from '../../src/data/index';
import { turnBetween } from '../../src/shared/heading';
import { chance, int, pick, range } from '../../src/shared/rng';
import { createSim } from '../../src/sim/kernel';
import type { Point } from '../../src/shared/grid';
import { roomAt, type Floor } from '../../src/sim/nav/floor';
import { GROUND, isSolid, nodeAt } from '../../src/sim/nav/grid';
import { exitPoint } from '../../src/sim/nav/places';
import { freeTowards } from '../../src/sim/nav/route';
import type { Body } from '../../src/sim/state/people';
import type { Exit } from '../../src/sim/state/walking';
import { addBody, removeBody } from '../../src/sim/systems/bodies';
import { systems } from '../../src/sim/systems/index';
import { walkTo } from '../../src/sim/systems/movement';
import type { Sim, SimContext, SimSystem } from '../../src/sim/types';
import { startPreset } from '../../src/test/presets';
import { fullShop } from './full-shop';

interface Wanderer {
  id: number;
  /** Shelves still to visit. */
  shelves: number;
  /** Tick at which it goes on. */
  next: number;
  stage: 'shelves' | 'till' | 'leaving' | 'passing' | 'working';
}

declare module '../../src/sim/types' {
  interface WorldState {
    wanderers: { people: Record<number, Wanderer>; crowd: Crowd; moved: number };
  }
  interface NewGame {
    crowd?: Partial<Crowd>;
  }
}

export interface Crowd {
  /** In the shop at the same time. */
  shoppers: number;
  /** How many of them push a pram or sit in a wheelchair: 0 to 1. */
  wide: number;
  /** How many carry a basket: 0 to 1. */
  baskets: number;
  passers: number;
  staff: number;
  /** Ticks between two changes of the layout, or 0. */
  rebuild: number;
}

const USUAL: Crowd = { shoppers: 40, wide: 0, baskets: 0, passers: 6, staff: 4, rebuild: 0 };
const ENDS: Exit[] = ['left', 'right', 'side'];

/** Takes the place of the minds. */
export const wanderers: SimSystem = {
  id: 'wanderers',
  part: 'minds',

  init(c, { crowd }) {
    c.state.wanderers = { people: {}, crowd: { ...USUAL, ...crowd }, moved: 0 };
  },

  tick(c) {
    const { people, crowd } = c.state.wanderers;
    const { tick } = c.state;
    const count = (stage: (one: Wanderer) => boolean) => Object.values(people).filter(stage).length;
    if ((tick < 200 || tick % 10 === 0) && count(({ stage }) => stage === 'shelves' || stage === 'till') < crowd.shoppers) enter(c);
    if (tick % 50 === 0 && count(({ stage }) => stage === 'passing') < crowd.passers) passBy(c);
    if (tick % 20 === 0 && count(({ stage }) => stage === 'working') < crowd.staff) work(c);
    if (crowd.rebuild > 0 && tick % crowd.rebuild === 0) rebuild(c);
    for (const one of Object.values(people)) if (one.next > 0 && tick >= one.next) goOn(c, one);
  },

  on: {
    'walk.arrived'(c, { id, goal }) {
      const one = c.state.wanderers.people[id];
      if (!one) return;
      if (goal.to === 'away') {
        removeBody(c, id);
        delete c.state.wanderers.people[id];
        return;
      }
      one.next = c.state.tick + int(c.rng(), goal.to === 'queue' ? 25 : 12, 60);
    },
    'walk.failed'(c, { id }) {
      const one = c.state.wanderers.people[id];
      if (one) one.next = c.state.tick + 5;
    },
  },
};

function person(c: SimContext, role: Body['role'], x: number, z: number, isWide: boolean): Body {
  const rng = c.rng();
  const radius = isWide ? 0.5 : range(rng, 0.24, 0.3);
  return addBody(c, { role, x, z, radius, look: isWide ? 'pram' : 'somebody', pace: isWide ? range(rng, 0.9, 1.15) : range(rng, 0.8, 1.5) });
}

/** From the street, or on the first tick somewhere in the shop. */
function enter(c: SimContext): void {
  const { people, crowd } = c.state.wanderers;
  const rng = c.rng();
  const isWide = chance(rng, crowd.wide);
  const at = c.state.tick < 200 ? somewhere(c, isWide ? 0.5 : 0.3) : exitPoint(pick(rng, ENDS));
  if (!at || Object.values(c.state.bodies).some(({ x, z }) => Math.hypot(at.x - x, at.z - z) < 1.1)) return;
  const body = person(c, 'shopper', at.x, at.z, isWide);
  if (crowd.baskets > 0 && chance(rng, crowd.baskets)) body.hands.left = { kind: 'basket', goods: [] };
  people[body.id] = { id: body.id, shelves: int(rng, 4, 10), next: c.state.tick, stage: 'shelves' };
}

/** A free place in one of the sales rooms, or null. */
function somewhere(c: SimContext, room: number) {
  const floor = c.derived.walkFloor;
  const [x, z] = [range(c.rng(), 0, 21), range(c.rng(), -17, 0)];
  const isSales = floor.grid.ground[nodeAt(x, z)] === GROUND.sales;
  return isSales && roomAt(floor, x, z) >= room ? { x, z } : null;
}

function passBy(c: SimContext): void {
  const rng = c.rng();
  const [from, to] = pick(rng, [['left', 'right'], ['right', 'left'], ['far_left', 'far_right'], ['far_right', 'far_left'], ['side', 'left']] as [Exit, Exit][]);
  const start = exitPoint(from);
  if (Object.values(c.state.bodies).some(({ x, z }) => Math.hypot(start.x - x, start.z - z) < 1.1)) return;
  const body = person(c, 'pedestrian', start.x, start.z, false);
  c.state.wanderers.people[body.id] = { id: body.id, shelves: 0, next: 0, stage: 'passing' };
  walkTo(c, body.id, { to: 'away', way: to });
}

function work(c: SimContext): void {
  if (Object.values(c.state.bodies).some(({ x, z }) => Math.hypot(1.5 - x, -8 - z) < 0.8)) return;
  const body = person(c, 'staff', 1.5, -8, false);
  c.state.wanderers.people[body.id] = { id: body.id, shelves: 0, next: c.state.tick, stage: 'working' };
}

function goOn(c: SimContext, one: Wanderer): void {
  const rng = c.rng();
  one.next = 0;
  if (one.stage === 'till') one.stage = 'leaving';
  if (one.stage === 'shelves' && one.shelves-- <= 0) one.stage = 'till';
  const pieces = Object.values(c.state.shop.furniture);
  if (one.stage === 'till') {
    const tills = pieces.filter(({ kind }) => kind === 'dots_counter');
    walkTo(c, one.id, { to: 'queue', piece: pick(rng, tills).id });
  } else if (one.stage === 'leaving') {
    walkTo(c, one.id, { to: 'away', way: pick(rng, ENDS) });
  } else {
    const isStore = (kind: string) => kind === 'storage_rack';
    const shelves = pieces.filter(({ kind, z }) => furniture.get(kind).levels && z < 0 && (one.stage === 'working' || !isStore(kind)));
    const piece = one.stage === 'working' && chance(rng, 0.5) ? pick(rng, pieces.filter(({ kind }) => isStore(kind))) : pick(rng, shelves);
    const levels = furniture.get(piece.kind).levels ?? [];
    if (piece.slots.some((slots) => slots.length > 0)) {
      walkTo(c, one.id, { to: 'slot', slot: `${piece.id}:${int(rng, 0, levels.length - 1)}:${int(rng, 0, 1)}` });
    } else {
      walkTo(c, one.id, { to: 'side', piece: piece.id });
    }
  }
}

/** Moves one shelf by half a metre or a metre, or back again, if it does not land in another one or in front of a door. */
function rebuild(c: SimContext): void {
  const rng = c.rng('rebuild');
  const { shop } = c.state;
  const pieces = Object.values(shop.furniture);
  for (let tries = 0; tries < 30; tries++) {
    const piece = pick(rng, pieces);
    const spec = furniture.get(piece.kind);
    if (spec.stands === 'ceiling' || piece.kind === 'dots_counter') continue;
    const before = { x: piece.x, z: piece.z };
    const [x, z] = [piece.x + int(rng, -2, 2) * 0.5, piece.z + int(rng, -2, 2) * 0.5];
    const half = (piece.rot % 2 === 0 ? [spec.w, spec.d] : [spec.d, spec.w]).map((size) => size / 2) as [number, number];
    const others = c.derived.walkFloor.grid;
    piece.x = -100;
    c.layoutChanged();
    const free = c.derived.walkFloor;
    let fits = others !== free.grid;
    for (let dx = -half[0] + 0.05; dx <= half[0]; dx += 0.2) for (let dz = -half[1] + 0.05; dz <= half[1]; dz += 0.2) fits &&= !isSolid(free.grid.near, x + dx, z + dz);
    fits &&= free.grid.doors.every((door) => Math.hypot(door.x - x, door.z - z) > 2);
    fits &&= z < 0 && (x !== before.x || z !== before.z);
    [piece.x, piece.z] = fits ? [x, z] : [before.x, before.z];
    c.layoutChanged();
    if (!fits) continue;
    c.state.wanderers.moved++;
    return;
  }
}

/* ------------------------------------------------------------------ watching */

export interface Report {
  ticks: number;
  people: number;
  /** Hours all of them together spent here. */
  hours: number;
  /** Seconds somebody made less than 0.3 m although they were on the way: longest, and how often more than 5 s. */
  longestStuck: number;
  stuck: string[];
  failed: string[];
  /** Pairs closer than 10 cm below the sum of their circles for more than half a second. */
  overlaps: number;
  touches: string[];
  deepest: number;
  /** Ticks with a centre inside something solid, and the least room to it. */
  inside: number;
  leastRoom: number;
  /** Fastest turn in degrees per second. */
  fastestTurn: number;
  /** Changes between left and right turns of more than 6° within a second, per minute of walking. */
  wiggles: number;
  /** Walking speed as part of the free speed: in aisles of 1.5 m, of 1 m, and everywhere. */
  pace: { wide: number; narrow: number; all: number };
  /** Largest change of speed within a tick, and how often it was more than 0.35 m/s: per hour of somebody's life. */
  jolt: number;
  jolts: number;
  /** Metres walked sideways per tick at most while the gait is `walk`. */
  slide: number;
  /** Metres somebody moved in one tick at most, and all steps that no legs could make. */
  jump: number;
  jumps: string[];
  events: Record<string, number>;
  /** Milliseconds per tick. */
  cost: number;
  worst: number;
}

/** Metres between the shelves of the aisle this place is in, or 0: an aisle is at least twice as long as it is wide. */
function aisleAt(floor: Floor, at: Point): number {
  const bare = { ...floor, clear: floor.grid.clear };
  const free = (direction: Point) => freeTowards(bare, at, direction, 1) + freeTowards(bare, at, direction, -1);
  const [x, z] = [free({ x: 1, z: 0 }), free({ x: 0, z: 1 })];
  return Math.max(x, z) >= 2 * Math.min(x, z) ? Math.min(x, z) : 0;
}

interface Trail {
  xs: number[];
  zs: number[];
  heading: number;
  speed: number;
  lastTurn: number;
  turned: number;
  turnedAt: number;
  since: number;
}

/** How deep two people are in each other, in metres. From above somebody is an oval, wider than deep; a pram the other way round. */
export function overlap(a: Body, b: Body): number {
  const distance = Math.hypot(a.x - b.x, a.z - b.z);
  if (distance > a.radius + b.radius) return 0;
  const toOther = Math.atan2(b.x - a.x, b.z - a.z);
  const reach = ({ radius, heading }: Body) => {
    const [halfWidth, halfDepth] = radius > 0.35 ? [radius - 0.2, radius] : [radius, radius * 0.6];
    return Math.hypot(Math.sin(toOther - heading) * halfWidth, Math.cos(toOther - heading) * halfDepth);
  };
  return reach(a) + reach(b) - distance;
}

/** Plays on for this many ticks and watches everybody. */
export function watch(sim: Sim, ticks: number, now: () => number = () => 0): Report {
  const report: Report = {
    ticks, people: 0, hours: 0, longestStuck: 0, stuck: [], failed: [], overlaps: 0, touches: [], deepest: 0, inside: 0, leastRoom: 1, fastestTurn: 0, wiggles: 0,
    pace: { wide: 0, narrow: 0, all: 0 }, jolt: 0, jolts: 0, slide: 0, jump: 0, jumps: [], events: {}, cost: 0, worst: 0,
  };
  const trails = new Map<number, Trail>();
  const close = new Map<string, number>();
  const seen = new Set<number>();
  const sums = { wide: [0, 0], narrow: [0, 0], all: [0, 0] };
  let walked = 0;

  for (let t = 0; t < ticks; t++) {
    const begin = now();
    sim.tick();
    const took = now() - begin;
    report.cost += took / ticks;
    report.worst = Math.max(report.worst, took);
    for (const event of sim.drain()) {
      const name = 'reason' in event ? `${event.type} ${event.reason}` : event.type;
      report.events[name] = (report.events[name] ?? 0) + 1;
      if (event.type === 'walk.failed' || event.type === 'walk.rescued') {
        const body = sim.state.bodies[event.id];
        report.failed.push(`${event.tick}: ${name} ${event.id} at ${body?.x.toFixed(2)}, ${body?.z.toFixed(2)} ${JSON.stringify('goal' in event ? event.goal : event.from)}`);
      }
    }
    const { state } = sim;
    const floor = sim.derived.walkFloor;
    const bodies = Object.values(state.bodies);
    report.hours += bodies.length / 36_000;
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i]!;
      seen.add(a.id);
      const walk = state.walking.walks[a.id]!;
      const inLine = walk.goal?.to === 'queue' && state.walking.queues[walk.goal.piece]?.line.some(({ id }) => id === a.id);
      // Whoever waits beside a shelf for its place is not stuck.
      const waits = walk.second && walk.route.length === 0;
      const isGoing = walk.goal !== null && !walk.there && !inLine && !waits && !walk.out;
      const room = roomAt(floor, a.x, a.z);
      // Whoever comes out from under a shelf that was put there cannot help it.
      if (!walk.out) report.leastRoom = Math.min(report.leastRoom, room);
      if (!walk.out && isSolid(floor.grid.near, a.x, a.z)) report.inside++;

      const trail = trails.get(a.id) ?? { xs: [], zs: [], heading: a.heading, speed: 0, lastTurn: 0, turned: 0, turnedAt: 0, since: state.tick };
      trails.set(a.id, trail);
      const [px, pz] = [trail.xs.at(-1) ?? a.x, trail.zs.at(-1) ?? a.z];
      const step = Math.hypot(a.x - px, a.z - pz);
      const turn = turnBetween(trail.heading, a.heading);
      report.fastestTurn = Math.max(report.fastestTurn, (Math.abs(turn) * 1800) / Math.PI);
      report.jump = Math.max(report.jump, step);
      if (step > 0.24) report.jumps.push(`${state.tick}: ${a.id} (${a.gait}) from ${px.toFixed(2)}, ${pz.toFixed(2)} to ${a.x.toFixed(2)}, ${a.z.toFixed(2)}`);
      if (step < 0.4) {
        const jolt = Math.abs(a.speed - trail.speed);
        report.jolt = Math.max(report.jolt, jolt);
        if (jolt > 0.35) report.jolts++;
      }
      if (a.gait === 'walk' && step > 0.01 && step < 0.4) {
        const sideways = Math.abs((a.x - px) * Math.cos(a.heading - turn / 2) - (a.z - pz) * Math.sin(a.heading - turn / 2));
        report.slide = Math.max(report.slide, sideways);
      }
      // Turns that take back what the last one did.
      if (Math.sign(turn) !== Math.sign(trail.lastTurn) && Math.abs(turn) > 0.01) {
        if (Math.abs(trail.turned) > 0.1 && state.tick - trail.turnedAt < 10) report.wiggles++;
        trail.turned = 0;
        trail.turnedAt = state.tick;
      }
      if (Math.abs(turn) > 0.01) [trail.lastTurn, trail.turned] = [turn, trail.turned + turn];
      trail.heading = a.heading;
      trail.speed = a.speed;

      if (!isGoing) {
        trail.xs = [];
        trail.zs = [];
        trail.since = state.tick;
      }
      trail.xs.push(a.x);
      trail.zs.push(a.z);
      if (trail.xs.length > 51) {
        trail.xs.shift();
        trail.zs.shift();
      }
      if (isGoing) {
        walked++;
        // How long since it was 0.3 m away from here?
        let k = trail.xs.length - 1;
        while (k >= 0 && Math.hypot(trail.xs[k]! - a.x, trail.zs[k]! - a.z) < 0.3) k--;
        if (k < 0 && trail.xs.length > 50) {
          report.longestStuck = Math.max(report.longestStuck, (state.tick - trail.since) / 10);
          report.stuck.push(`${state.tick}: ${a.id} at ${a.x.toFixed(1)}, ${a.z.toFixed(1)} to ${JSON.stringify(walk.goal)}${walk.second ? ' (second)' : ''} waits for ${a.waitsFor}`);
          trail.since = state.tick;
          trail.xs = [];
          trail.zs = [];
        } else if (k >= 0) {
          report.longestStuck = Math.max(report.longestStuck, (trail.xs.length - 1 - k) / 10);
          trail.since = state.tick - (trail.xs.length - 1 - k);
        }
        const isUnderWay = walk.route.length / 2 - walk.at > 5 && walk.at > 4;
        const share = (list: number[]) => [list[0]! + step, list[1]! + walk.pace * 0.1];
        if (isUnderWay && a.radius < 0.35) {
          sums.all = share(sums.all);
          const width = aisleAt(floor, a);
          if (Math.abs(width - 1.5) < 0.1) sums.wide = share(sums.wide);
          if (Math.abs(width - 1) < 0.1) sums.narrow = share(sums.narrow);
        }
      }

      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j]!;
        const depth = overlap(a, b);
        if (depth <= 0.02) continue;
        report.deepest = Math.max(report.deepest, depth);
        const name = `${a.id} ${b.id}`;
        if (depth <= 0.1) {
          close.delete(name);
          continue;
        }
        const count = (close.get(name) ?? 0) + 1;
        close.set(name, count);
        if (count !== 6) continue;
        report.overlaps++;
        report.touches.push(`${state.tick}: ${a.id} (${a.gait}) and ${b.id} (${b.gait}) at ${a.x.toFixed(1)}, ${a.z.toFixed(1)}: ${depth.toFixed(2)} m`);
      }
    }
  }
  report.people = seen.size;
  report.jolts /= report.hours;
  report.wiggles /= Math.max(1, walked / 600);
  for (const kind of ['wide', 'narrow', 'all'] as const) report.pace[kind] = sums[kind][0]! / Math.max(0.01, sums[kind][1]!);
  return report;
}

/** A shop full of people: that of these tests, or a preset. */
export function startCrowd(crowd: Partial<Crowd>, seed: number, preset?: string): Sim {
  const options = { systems: [...systems, wanderers] };
  const game = { seed, bot: true, crowd };
  const sim = preset ? startPreset(preset, game, options) : createSim({ ...game, shop: fullShop }, options);
  sim.drain();
  return sim;
}
