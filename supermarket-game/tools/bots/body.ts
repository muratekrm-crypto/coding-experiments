/**
 * The body of a player who is played by a script: legs, arms and a watch. Everything takes the time it takes in the
 * game: the feet are those of src/game/move, hands reach as far as they do there, and every way of using them costs its
 * seconds. A job is a generator that gives back control after every tenth of a second, so that the shop goes on
 * meanwhile. It runs in Node (tools/bots.mjs) and inside the page (tools/day.mjs).
 */
import { SPEED, createWalker, walk, type Someone } from '../../src/game/move/walk';
import { POUR_PER_SECOND } from '../../src/render/goods/pace';
import * as exact from '../../src/shared/exact';
import type { Point } from '../../src/shared/grid';
import { headingTo } from '../../src/shared/heading';
import { createRng, range, type Rng } from '../../src/shared/rng';
import { isFree, RADIUS } from '../../src/game/move/solids';
import { keep, waysFor, type Floor, type Walker, type Ways } from '../../src/sim/nav/floor';
import { COLUMNS, nodeAt, pointOf, POINTS, STEP as GRID } from '../../src/sim/nav/grid';
import { findWay, priceOfLine, stepOn } from '../../src/sim/nav/search';
import type { Command, CommandResult, CommandType, Derived, WorldState } from '../../src/sim/types';
import { EYE_CROUCHED, EYE_STANDING } from '../../src/sim/systems/player';

/** The shop as a job sees it: a simulation in Node, or the one of the page. */
export interface World {
  readonly state: WorldState;
  readonly derived: Derived;
  do(command: Command): CommandResult;
}

/**
 * The way on foot from here to a place, as corners with straight lines between them, or null. Nobody walks along a grid:
 * it goes straight on wherever nothing stands between.
 */
export function routeTo(world: Pick<World, 'derived'>, here: Point, place: Point): Point[] | null {
  const ways = waysOnFoot(world.derived.walkFloor);
  const from = stepOn(ways, here, 1.5);
  const to = from < 0 ? -1 : nearestTo(ways, place, ways.part[from] as number);
  const way = to < 0 ? null : findWay(ways, from, to);
  if (!way) return null;
  const points = way.nodes.map(pointOf);
  const corners: Point[] = [];
  let at = here;
  for (let i = 0; i < points.length; ) {
    let next = i;
    while (next + 1 < points.length && priceOfLine(ways, at, points[next + 1] as Point) < Infinity) next++;
    at = points[next] as Point;
    corners.push(at);
    i = next + 1;
  }
  return corners;
}

/** One step: a tenth of a second of real time, a tick of the simulation if the clock runs. */
export const STEP = 0.1;

export type Job<T = void> = Generator<void, T>;

/** How quick somebody is, in seconds. */
export interface Pace {
  /** To look at the next thing and press the button. */
  aim: number;
  /** To find the page or the line one wants, at the desk. */
  read: number;
  /** For each thing at the till, and for each coin or other move. */
  perUnit: number;
  perPiece: number;
}

/**
 * What a player can do at the shelf, at the door, at the till, at the desk and with the plan of the shop. Whoever wants
 * more is no player: a bot that needs another command is wrong, or the game has a new one, and then it belongs here.
 */
const ALLOWED: ReadonlySet<CommandType> = new Set<CommandType>([
  'player.pose',
  'carton.take', 'carton.put', 'carton.store', 'carton.open', 'carton.flatten', 'cards.drop',
  'slot.pour', 'slot.sweep', 'slot.exchange', 'slot.face', 'slot.putBack', 'slot.reserve', 'goods.discard',
  'shop.open', 'shop.close', 'day.end',
  'till.enter', 'till.leave', 'till.scan', 'till.weigh', 'till.type', 'till.putAside', 'till.give', 'till.takeBack', 'till.handOver',
  'till.layCard', 'till.pullLever', 'till.tearSlip', 'till.collect', 'till.deposit',
  'price.set', 'price.rule',
  'order.write', 'order.clear', 'order.repeat', 'order.send', 'order.express', 'line.open',
  'furniture.buy', 'furniture.move', 'furniture.sell', 'furniture.switch', 'room.buy',
]);

/** Somebody who may go wherever the player may. */
const LEGS: Walker = { radius: 0.28, role: 'staff' };
/** Metres from the eye at which one is content with where one stands. The arm reaches 2.6. */
const COMFORTABLE = 1.95;
/** Metres before a shelf, a rack, a counter. */
const BEFORE = 0.6;
/** So many seconds against people, and one looks for another way. */
const PATIENT = 1.6;

/**
 * Where the player fits. People squeeze past cartons, the player does not: the ways of the staff, less every point at
 * which the feet of the player would touch something.
 */
function waysOnFoot(floor: Floor): Ways {
  return keep(floor, 'ways of a bot', () => {
    const { need, cost: usual } = waysFor(floor, LEGS);
    const cost = usual.slice();
    const part = new Uint16Array(POINTS);
    for (let node = 0; node < POINTS; node++) {
      if (cost[node] === 0) continue;
      const { x, z } = pointOf(node);
      if (!isFree(floor, x, z, RADIUS + 0.02)) cost[node] = 0;
    }
    let number = 0;
    for (let first = 0; first < POINTS; first++) {
      if (cost[first] === 0 || part[first] !== 0) continue;
      const open = [first];
      part[first] = ++number;
      for (let node = open.pop(); node !== undefined; node = open.pop()) {
        const i = node % COLUMNS;
        for (const next of [i > 0 ? node - 1 : -1, i < COLUMNS - 1 ? node + 1 : -1, node - COLUMNS, node + COLUMNS]) {
          if (next < 0 || next >= POINTS || cost[next] === 0 || part[next] !== 0) continue;
          part[next] = number;
          open.push(next);
        }
      }
    }
    return { need, cost, part };
  });
}

/** The point nearest to a place that one gets to from this part of the floor, or −1: between two cartons is no way. */
function nearestTo(ways: Ways, { x, z }: Point, part: number): number {
  let [best, nearest] = [-1, exact.square(1.6)];
  for (let dz = -1.5; dz <= 1.5; dz += GRID) {
    for (let dx = -1.5; dx <= 1.5; dx += GRID) {
      const node = nodeAt(x + dx, z + dz);
      if (ways.cost[node] === 0 || ways.part[node] !== part) continue;
      const point = pointOf(node);
      const far = exact.square(point.x - x) + exact.square(point.z - z);
      if (far < nearest) [best, nearest] = [node, far];
    }
  }
  return best;
}

export interface Body {
  readonly world: World;
  readonly dice: Rng;
  readonly pace: Pace;
  /** Seconds of real time since the beginning, and metres on foot. */
  readonly spent: number;
  readonly metres: number;
  /** Commands that were refused, and why. */
  readonly refused: Record<string, number>;
  /** Ways that led nowhere. */
  readonly lost: string[];
  /** Gives a command. Throws if no player could give it. */
  act<C extends Command>(command: C): CommandResult;
  /** Turns the eyes to something. */
  lookAt(thing: Point & { y: number }): void;
  /** Lets some time pass. Hands and eyes are never twice the same: more or less a fifth. */
  wait(seconds: number, exactly?: boolean): Job;
  /** Goes there on foot. False if no way leads there, or somebody never gets out of it. */
  goTo(place: Point, near?: number): Job<boolean>;
  /** Goes to a thing until the hand can touch it. `out` is where its front looks. */
  reach(thing: Point & { y: number }, out?: Point): Job<boolean>;
  /** Pours or sweeps so many units: only the time. */
  stream(units: number): Job;
}

export function createBody(world: World, pace: Pace, seed: number): Body {
  const dice = createRng(seed, 'bot');
  const { player } = world.state;
  const me = createWalker(player.x, player.z);
  let [spent, metres, left] = [0, 0, 0];
  const refused: Record<string, number> = {};
  const lost: string[] = [];
  const near: Someone[] = [];

  function people(): readonly Someone[] {
    near.length = 0;
    for (const { x, z, radius } of Object.values(world.state.bodies)) if (Math.abs(x - me.x) < 1.5 && Math.abs(z - me.z) < 1.5) near.push({ x, z, radius });
    return near;
  }

  function look(heading: number, pitch: number): void {
    world.do({ type: 'player.pose', x: me.x, z: me.z, heading, pitch, crouched: false });
  }

  function lookAt({ x, y, z }: Point & { y: number }): void {
    look(headingTo(me, { x, z }), exact.atan2(y - EYE_STANDING, exact.length(x - me.x, z - me.z)));
  }

  function* step(): Job {
    spent += STEP;
    yield;
  }

  /** One leg of the way. False if one does not get on. */
  function* leg(to: Point, close: number): Job<boolean> {
    let [stands, nearest] = [0, Infinity];
    for (;;) {
      const [dx, dz] = [to.x - me.x, to.z - me.z];
      const far = exact.length(dx, dz);
      if (far <= close) return true;
      // Whoever only sways between two corners moves, too, but does not get on.
      stands = far < nearest - 0.03 ? 0 : stands + STEP;
      nearest = Math.min(nearest, far);
      const speed = Math.min(SPEED.walk, far / STEP);
      walk(me, { x: (dx / far) * speed, z: (dz / far) * speed }, STEP, world.derived.walkFloor, people());
      metres += me.moved;
      look(exact.atan2(dx, dz), 0);
      yield* step();
      if (stands > PATIENT) return false;
    }
  }

  const body: Body = {
    world, dice, pace, refused, lost, lookAt,
    get spent() { return spent; },
    get metres() { return metres; },

    act(command) {
      if (!ALLOWED.has(command.type) || 'by' in command) throw new Error(`No player can do this: ${JSON.stringify(command)}`);
      const result = world.do(command);
      if (!result.ok) {
        const name = `${command.type} ${result.reason}`;
        refused[name] = (refused[name] ?? 0) + 1;
      }
      return result;
    },

    *wait(seconds, exactly = false) {
      left += exactly ? seconds : seconds * range(dice, 0.8, 1.2);
      while (left >= STEP) {
        left -= STEP;
        yield* step();
      }
    },

    *stream(units) {
      yield* body.wait(units / POUR_PER_SECOND, true);
    },

    *goTo(place, close = 0.2) {
      for (let round = 0; round < 8; round++) {
        const way = routeTo(world, me, place);
        if (!way) {
          // Time goes on also for somebody who only looks round: a job that tries again and again would never end.
          yield* step();
          break;
        }
        let arrives = true;
        for (const [i, at] of way.entries()) {
          arrives = yield* leg(at, i === way.length - 1 ? close : 0.25);
          if (!arrives) break;
        }
        if (arrives) return true;
        // Somebody stands there: a step aside and a moment later there is room.
        yield* body.wait(0.5);
      }
      lost.push(`day ${world.state.clock.day}: no way from ${me.x.toFixed(1)}, ${me.z.toFixed(1)} to ${place.x.toFixed(1)}, ${place.z.toFixed(1)}`);
      return false;
    },

    *reach(thing, out) {
      const far = () => exact.length3(thing.x - me.x, thing.y - EYE_STANDING, thing.z - me.z);
      const isInFront = () => !out || (me.x - thing.x) * out.x + (me.z - thing.z) * out.z > 0.25;
      if (far() > COMFORTABLE || !isInFront()) {
        const place = out ? { x: thing.x + out.x * BEFORE, z: thing.z + out.z * BEFORE } : thing;
        if (!(yield* body.goTo(place, out ? 0.2 : 0.35))) return false;
      }
      lookAt(thing);
      yield* body.wait(pace.aim);
      return far() <= 2.6 || exact.length3(thing.x - me.x, thing.y - EYE_CROUCHED, thing.z - me.z) <= 2.6;
    },
  };
  return body;
}
