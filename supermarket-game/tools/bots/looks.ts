/**
 * The pictures by which the three looks are compared (docs/briefs/looks.md, "The same pictures for all three"): eight
 * moments and three movements in the shop of preset `slice`, seed 1. Everything is staged here, in Node, so that every
 * look gets the same people at the same places with the same goods. Nobody comes by chance: who is in a picture was
 * sent. The moment is the one in which they stand best for the camera.
 */
import type { KindId } from '../../src/data/kinds';
import { HOUR } from '../../src/shared/calendar';
import * as exact from '../../src/shared/exact';
import { shelvesOf } from '../../src/sim/look/shelves';
import { slotAt } from '../../src/sim/state/displays';
import type { Body } from '../../src/sim/state/people';
import type { Command, Sim, WorldState } from '../../src/sim/types';
import { startPreset } from '../../src/test/presets';
import type { Tripod } from './scenes';
import { hire } from './week';

export interface Scene {
  name: string;
  says: string;
  /** The hour of the light. */
  hour: number;
  /** One second before the picture: doors, hands and eyes need a moment to find their places. */
  state: string;
  /** null: the eyes of the player. */
  camera: Tripod | null;
}

export interface Movement extends Scene {
  /** What the player does meanwhile, by tick. */
  commands: [tick: number, command: Command][];
  pictures: number;
}

export interface Staged {
  views: Scene[];
  /** The first view at other hours. */
  hours: Scene[];
  strips: Movement[];
}

/** Ticks between the state of a scene and its picture. */
export const LEAD = 10;
const HOURS = [7, 9, 13, 17, 21];

export const CAMERAS = {
  door: { pos: [6.75, 1.62, -1.2], look: [2.4, 1.15, -4.4], fov: 62 },
  aisle: { pos: [4.4, 1.6, -5], look: [2.7, 1.2, -1.4], fov: 60 },
  shelf: { pos: [2.02, 1.3, -4.5], look: [2.02, 1.02, -5.6], fov: 60 },
  window: { pos: [4.7, 1.55, -3.3], look: [2.6, 1.75, 1], fov: 54 },
  floor: { pos: [2.95, 0.8, -4.9], look: [4.5, 0.5, 0], fov: 60 },
  night: { pos: [5.1, 1.62, 3.7], look: [3.6, 1.35, -2], fov: 58 },
  shopper: { pos: [3.75, 1.5, -4.35], look: [2.98, 1.12, -2.5], fov: 38 },
} satisfies Record<string, Tripod>;
/** Behind the till, with an eye on the belt and on who stands before it. */
export const AT_WORK = { x: 6.1, z: -5.05, heading: -0.2, pitch: -0.42 };

/** There are recipes for two people. Whoever adds more of them can send others here: nobody should be there twice. */
interface Guest {
  who: 'halloran' | 'fenwick';
  kind: KindId;
  /** Ticks after the shop has opened. */
  after: number;
  luck: number;
  needs: string[];
}

/** A day of the average bot, recorded, with these guests. */
export function createStage(guests: readonly Guest[]) {
  const sim = startPreset('slice', { seed: 1, visitors: 0 }, { record: true });
  const job = hire(sim, 'average', 1).day();
  const waiting = [...guests];
  const ids: number[] = [];
  /** The last states, the oldest first. */
  const past: string[] = [];
  let opened: number | null = null;

  return {
    sim,
    bodyOf: (guest: number): Body | undefined => sim.state.bodies[ids[guest] ?? -1],
    doing: (guest: number) => sim.state.shoppers[ids[guest] ?? -1]?.doing,
    /** The state so many ticks ago. */
    before: (ticks: number): string => (ticks === 0 ? JSON.stringify(sim.state) : (past.at(-ticks) as string)),
    /** One tick. `rests`: the bot stands still, and somebody else gives the commands. */
    step(rests = false): void {
      const { state } = sim;
      past.push(JSON.stringify(state));
      if (past.length > LEAD + 20) past.shift();
      if (state.clock.phase === 'open') opened ??= state.tick;
      const [next] = waiting;
      if (next && opened !== null && state.tick >= opened + next.after) {
        waiting.shift();
        const { who, kind, luck, needs } = next;
        const sent = sim.do({ type: 'shopper.send', kind, luck, from: ids.length % 2 ? 'left' : 'right', needs: needs.map((group) => ({ group, units: 1 })), money: 5000 });
        if (!sent.ok) throw new Error(`${who} cannot be sent: ${sent.reason}`);
        const { id } = sent as unknown as { id: number };
        Object.assign(state.bodies[id] as Body, { look: who, person: who });
        ids.push(id);
      }
      if (!rests && job.next().done) throw new Error('The day is over before everything has been seen');
      sim.tick();
      sim.drain();
    },
  };
}
export type Stage = ReturnType<typeof createStage>;

export function until(stage: Stage, what: string, isIt: () => boolean, rests = () => false): void {
  for (let i = 0; i < 12_000; i++) {
    if (isIt()) return;
    stage.step(rests());
  }
  throw new Error(`This does not happen: ${what}`);
}

/** `player`: where the player is instead. With a tripod they look at the ceiling, or what they aim at would shine. */
export function sceneFrom(state: string, name: string, says: string, hour: number, camera: Tripod | null, player: Partial<WorldState['player']> = camera ? { pitch: 1.3 } : {}): Scene {
  const world = JSON.parse(state) as WorldState;
  world.clock.time = hour * HOUR;
  // Whoever shops in the evening finds the sign at OPEN.
  world.clock.closes = Math.max(world.clock.closes, (hour + 1) * HOUR);
  Object.assign(world.player, player);
  return { name, says, hour, camera, state: JSON.stringify(world) };
}

/** How well people stand for a camera: seen from the front rather than from behind, one beside the other, at work. */
export function poseOf({ state }: Sim, { pos, look, fov = 58 }: Tripod, wide = 16 / 9): { count: number; score: number } {
  const ahead = exact.atan2(look[0] - pos[0], look[2] - pos[2]);
  const half = exact.atan2(exact.sin((fov * Math.PI) / 360) * wide, exact.cos((fov * Math.PI) / 360));
  const seen = Object.values(state.bodies).flatMap((body) => {
    const [dx, dz] = [body.x - pos[0], body.z - pos[2]];
    const far = exact.length(dx, dz);
    const turn = exact.atan2(dx, dz) - ahead;
    const side = exact.atan2(exact.sin(turn), exact.cos(turn));
    if (Math.abs(side) > half + 0.3) return [];
    return [{ body, far, side, width: 0.27 / far, front: exact.cos(body.heading - exact.atan2(-dx, -dz)) }];
  });
  const inside = seen.filter(({ side, far, width }) => Math.abs(side) < half - width && far < 7.5);
  // Half a person at the edge, or one right before the lens, spoils it.
  if (inside.length < seen.length || inside.some(({ far }) => far < 1.7)) return { count: inside.length, score: -1 };
  let score = 0;
  for (const one of inside) {
    score += 1 + 0.7 * one.front + (one.body.gesture?.kind === 'reach' ? 0.5 : 0) - 0.08 * Math.abs(one.far - 3);
    for (const other of inside) {
      if (other === one) continue;
      const gap = Math.abs(one.side - other.side) - one.width - other.width;
      score -= 1.5 * Math.min(1, Math.max(0, -gap / (one.width + other.width)));
      // Nobody has a twin standing next to them.
      if (other.body.look === one.body.look) score -= Math.max(0, 0.5 - Math.abs(one.side - other.side));
    }
  }
  return { count: inside.length, score };
}

/** Lets the guests come, shop and go, and keeps the best moment for each camera, with at least so many people in it. */
export function bestMoments(guests: readonly Guest[], cameras: Record<string, { camera: Tripod; people: number }>): Record<string, { state: string; score: number }> {
  const stage = createStage(guests);
  const best: Record<string, { state: string; score: number }> = {};
  until(stage, 'the first comes in', () => (stage.bodyOf(0)?.z ?? 9) < -0.6);
  for (let i = 0; i < 1600; i++) {
    stage.step();
    for (const [name, { camera, people }] of Object.entries(cameras)) {
      const { count, score } = poseOf(stage.sim, camera);
      if (count >= people && score > (best[name]?.score ?? 0)) best[name] = { state: stage.before(LEAD), score };
    }
  }
  return best;
}

export const THREE: Guest[] = [
  { who: 'fenwick', kind: 'pensioner', after: 0, luck: 1, needs: ['tea', 'tinned_vegetables', 'sugar', 'biscuits'] },
  { who: 'halloran', kind: 'pensioner', after: 30, luck: 2, needs: ['tinned_vegetables', 'spreads', 'biscuits', 'tea'] },
  { who: 'fenwick', kind: 'commuter', after: 120, luck: 3, needs: ['sugar', 'spreads', 'tea', 'tinned_vegetables'] },
];

/** From `before` ticks ago on, for so many pictures. `act` gives the commands of the player; without it the bot goes on. */
function movementFrom(stage: Stage, state: string, scene: Omit<Scene, 'state'>, pictures: number, player: Partial<WorldState['player']> | undefined, act?: (i: number) => void): Movement {
  const start = (JSON.parse(state) as WorldState).tick;
  for (let i = 0; stage.sim.state.tick < start + pictures; i++) {
    act?.(i);
    stage.step(act !== undefined);
  }
  const all = (stage.sim.recording?.commands ?? []) as Movement['commands'];
  return { ...sceneFrom(state, scene.name, scene.says, scene.hour, scene.camera, player), pictures, commands: all.filter(([tick, { type }]) => tick >= start && tick < start + pictures && !(player && type === 'player.pose')) };
}

/** A full carton of jam into an empty slot at the height of the hands. */
function pourOut(): Movement {
  const stage = createStage([]);
  const { sim } = stage;
  const { shop } = sim.state;
  const top = Object.values(shop.cartons).find(({ product, at }) => product === 'bramble_end_plum_jam' && at.where === 'floor' && (at.y ?? 0) > 0);
  const slot = shelvesOf(sim).all.filter(({ kind, outX, y }) => kind === 'low_aisle_shelf' && outX > 0.9 && y > 0.75 && y < 1.2).find(({ place }) => slotAt(shop, place)?.count === 0);
  if (!top || !slot) throw new Error('No jam, or no room for it');
  const eye = 1.62;
  const pose = { x: slot.x + 0.8, z: slot.z, heading: -Math.PI / 2, pitch: exact.atan2(slot.y - 0.02 - eye, 0.8) * 0.92, crouched: false };
  const act = (command: Command) => {
    const result = sim.do(command);
    if (!result.ok) throw new Error(`${command.type} is refused: ${result.reason}`);
  };
  const { at } = top;
  if (at.where !== 'floor') throw new Error('The jam stands somewhere else');
  act({ type: 'player.pose', x: at.x + 0.7, z: at.z, heading: -Math.PI / 2, pitch: -0.9, crouched: false });
  act({ type: 'carton.take', carton: top.id });
  act({ type: 'carton.open' });
  act({ type: 'player.pose', ...pose });
  for (let i = 0; i < LEAD; i++) stage.step(true);
  return movementFrom(stage, stage.before(0), { name: 'strip-pour', says: 'a carton is poured into a shelf', hour: 10, camera: null }, 12, pose, (i) => {
    if (i === 1) act({ type: 'slot.pour', slot: slot.place.id });
  });
}

export function stageLooks(): Staged {
  const morning = JSON.stringify(startPreset('slice', { seed: 1 }).state);
  const moments = bestMoments(THREE, { door: { camera: CAMERAS.door, people: 2 }, aisle: { camera: CAMERAS.aisle, people: 3 }, night: { camera: CAMERAS.night, people: 2 } });
  const at = (name: string) => {
    const moment = moments[name];
    if (!moment) throw new Error(`Nobody ever stands right for ${name}`);
    return moment.state;
  };

  const walker = createStage(THREE.slice(0, 1));
  until(walker, 'somebody stands at a shelf', () => walker.doing(0) === 'compares');
  const shopper = movementFrom(walker, walker.before(5), { name: 'strip-shopper', says: 'a shopper walks, notices, reaches, takes', hour: 10, camera: CAMERAS.shopper }, 24, { pitch: 1.3 });

  /* Halloran at the counter: the bot waits until enough lies on the belt, scans it, and she goes with her bag. */
  const counter = createStage([{ who: 'halloran', kind: 'pensioner', after: 0, luck: 2, needs: ['tea', 'spreads', 'tinned_vegetables', 'biscuits', 'sugar'] }]);
  const belt = () => Object.values(counter.sim.state.tills)[0]?.belt ?? [];
  until(counter, 'four things lie on the belt', () => belt().length >= 4, () => belt().length > 0);
  for (let i = 0; i < LEAD; i++) counter.step(true);
  const till = sceneFrom(counter.before(LEAD), '5-till', 'behind the till, goods on the belt', 10, null, AT_WORK);
  const scan = movementFrom(counter, counter.before(0), { name: 'strip-scan', says: 'three goods are scanned', hour: 10, camera: null }, 12, AT_WORK, (i) => {
    const next = belt().toSorted((a, b) => a.at - b.at)[0];
    if (i % 4 === 0 && next) counter.sim.do({ type: 'till.scan', unit: next.id });
  });
  until(counter, 'she has paid', () => counter.doing(0) === 'leaves');
  const face = faceOf(counter);

  const door = sceneFrom(at('door'), '1-door', 'from the door into the shop', 9, CAMERAS.door);
  return {
    views: [
      door,
      sceneFrom(at('aisle'), '2-aisle', 'the aisle at eye height, three shoppers', 10.5, CAMERAS.aisle),
      sceneFrom(morning, '3-shelf', 'a shelf from 1 m: tins, tea, jam', 10, CAMERAS.shelf),
      face,
      till,
      sceneFrom(morning, '6-window', 'through the window to the street at dusk', 18.5, CAMERAS.window),
      sceneFrom(morning, '7-morning', 'the low sun on the floor of the empty shop', 7.5, CAMERAS.floor),
      sceneFrom(at('night'), '8-night', 'from the pavement into the lit shop', 21, CAMERAS.night),
    ],
    hours: HOURS.map((hour) => sceneFrom(door.state, `1-door-${hour}`, 'from the door', hour, CAMERAS.door)),
    strips: [shopper, pourOut(), scan],
  };
}

/**
 * She turns away from the counter: now her face has the window before it. The player stands where the camera is, so that
 * she looks there.
 */
export function faceOf(counter: Stage, turned = 0.1, aside = -0.3, hour = 10): Scene {
  until(counter, 'she has turned to the light', () => Math.abs(counter.bodyOf(0)?.heading ?? 3) < turned);
  const { x, z, heading } = counter.bodyOf(0) as Body;
  const to = heading + aside;
  const [px, pz] = [x + exact.sin(to) * 1.5, z + exact.cos(to) * 1.5];
  return sceneFrom(counter.before(LEAD), '4-face', 'Greet Halloran at the counter, from 1.5 m', hour, { pos: [px, 1.55, pz], look: [x, 1.49, z], fov: 31 }, { x: px, z: pz, heading: to + Math.PI, pitch: 1.3 });
}
