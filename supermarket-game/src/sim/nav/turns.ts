/**
 * Taking turns where somebody stands in a narrow aisle: there is room for one to get past, not for two who meet
 * there. Whoever is nearer goes first, the other one waits a step before it, where the first one can get out.
 */
import * as exact from '../../shared/exact';
import type { Point } from '../../shared/grid';
import type { Walk } from '../state/walking';
import { goAside } from './aside';
import { reachOf, type Mover } from './mover';
import { onRoute } from './plan';
import { freeTowards } from './route';
import type { Scene } from './scene';

/** Metres of the way ahead that matter. */
const SEES = 3;
/** Free metres beside somebody who stands that are enough for two. */
const TWO_LANES = 0.95;
/** Metres one stays away from the narrow place. */
const WAITS = 0.6;
/** Metres the one who waits keeps from the way of the first one, and how far ahead that way counts. */
const CLEAR = 0.05;
const COMES_OUT = 4.5;
/** Metres before the narrow place from which on whoever stands in its way out steps aside for the first one. */
const NEAR = 1.6;
/** Metres between two who go through one after the other. */
const FILE = 0.5;
/** Metres along the aisle within which people who stand make the same place narrow. */
const BESIDE = 0.35;
/** Ticks after which one no longer lets somebody go first who does not get on. */
const PATIENCE = 12;
/** Metres before its place at which somebody who arrives counts as standing there. */
const ARRIVES = 0.4;

/** Somebody whose way leads past the one who stands: after how many metres, and in which direction. */
interface Pass {
  who: Mover;
  far: number;
  x: number;
  z: number;
}

/** Stops those who would meet somebody just where a third one stands. */
export function takeTurns(scene: Scene): void {
  const { movers } = scene;
  for (const it of movers) {
    if (it.going && it.rest > ARRIVES) continue;
    const passes = passesOf(it);
    if (passes.length < 2) continue;
    passes.sort((a, b) => (goesBefore(a, b, scene.tick) ? -1 : 1));
    const first = passes[0] as Pass;
    let before = first;
    for (const pass of passes) {
      if (pass === first || freeBeside(scene, it, pass) >= TWO_LANES) continue;
      const { who } = pass;
      if (pass.x * first.x + pass.z * first.z > -0.2) {
        // The same way: one behind the other.
        const gap = pass.far - before.far - FILE;
        if (gap < 0 && pass.far < 1.5) letGo(who, before.who, Math.max(0, who.want + 3 * gap));
        before = pass;
        continue;
      }
      // Both are in it already: then they have to sort it out.
      if (pass.far < 0.3 && first.far < 0.3) continue;
      const left = Math.min(pass.far - WAITS, metresClear(who, pass.far, first.who));
      if (left <= 0 && first.far < NEAR && isInTheWay(who, first.who) && goAside(scene, who, first.who)) continue;
      letGo(who, first.who, left <= 0.02 ? 0 : Math.sqrt(2 * left));
      who.waits = left < 0.4;
    }
  }
}

/** How far one can go on without standing where the other one comes out. */
function metresClear(who: Mover, most: number, first: Mover): number {
  const { route, at } = who.walk as Walk;
  for (let far = 0; far <= most; far += 0.25) if (isOnWayOf(first, onRoute(route, at + far * 4), who.radius + first.radius + CLEAR)) return far - 0.25;
  return most;
}

function isInTheWay(who: Mover, first: Mover): boolean {
  return isOnWayOf(first, who, who.radius + first.radius);
}

function isOnWayOf({ walk }: Mover, { x, z }: Point, apart: number): boolean {
  const { route, at } = walk as Walk;
  const last = Math.min(route.length / 2 - 1, at + COMES_OUT * 4);
  for (let i = at; i <= last; i += 1) {
    const point = onRoute(route, i);
    if (exact.square(point.x - x) + exact.square(point.z - z) < apart * apart) return true;
  }
  return false;
}

function letGo(who: Mover, first: Mover, want: number): void {
  if (want >= who.want) return;
  who.want = want;
  if (want < 0.9) who.waitsTurnOf = first;
}

function goesBefore(a: Pass, b: Pass, tick: number): boolean {
  const [waits, others] = [isStuck(a.who, tick), isStuck(b.who, tick)];
  if (waits !== others) return others;
  return a.far === b.far ? a.who.id < b.who.id : a.far < b.far;
}

function isStuck({ speed, walk }: Mover, tick: number): boolean {
  return speed < 0.1 && walk !== null && tick - walk.trouble.since > PATIENCE;
}

function passesOf(it: Mover): Pass[] {
  const passes: Pass[] = [];
  for (const who of it.near) {
    if (!who.walk || !who.going || who.rest <= ARRIVES || who.inLine >= 0) continue;
    // Too far away, wherever their way leads. Saves half the time.
    if (exact.square(who.x - it.x) + exact.square(who.z - it.z) > exact.square(SEES + 1.5)) continue;
    const pass = passOf(who, who.walk, it);
    if (pass) passes.push(pass);
  }
  return passes;
}

function passOf(who: Mover, { route, at }: Walk, it: Mover): Pass | null {
  const near = exact.square(who.radius + it.radius);
  const end = route.length / 2 - 1;
  const last = Math.min(end, at + SEES * 4);
  const part = at - Math.floor(at);
  for (let i = at; i <= last; i++) {
    // As onRoute() says, but this is asked too often to make a point each time.
    const k = 2 * Math.floor(i);
    const next = Math.min(k + 2, 2 * end);
    const x = i === at ? who.x : (route[k] as number) + ((route[next] as number) - (route[k] as number)) * part;
    const z = i === at ? who.z : (route[k + 1] as number) + ((route[next + 1] as number) - (route[k + 1] as number)) * part;
    if (exact.square(x - it.x) + exact.square(z - it.z) >= near) continue;
    const [a, b] = [onRoute(route, i - 1), onRoute(route, i + 2)];
    const length = Math.max(1e-6, exact.length(b.x - a.x, b.z - a.z));
    // Already past.
    const along = { x: (b.x - a.x) / length, z: (b.z - a.z) / length };
    return i === at && (it.x - who.x) * along.x + (it.z - who.z) * along.z < -0.1 ? null : { who, far: (i - at) / 4, ...along };
  }
  return null;
}

/** How wide the way past somebody is who stands there, with all who stand next to them. */
function freeBeside({ floor }: Scene, it: Mover, { x, z }: Point): number {
  const right = { x: -z, z: x };
  let width = Infinity;
  for (const along of [0, -BESIDE, BESIDE]) {
    const at = { x: it.x + x * along, z: it.z + z * along };
    width = Math.min(width, freeTowards(floor, at, right, 1) + freeTowards(floor, at, right, -1));
  }
  let taken = 2 * reachOf(it, right.x, right.z);
  for (const other of it.near) {
    if (other.going) continue;
    const [ox, oz] = [other.x - it.x, other.z - it.z];
    if (Math.abs(ox * x + oz * z) < BESIDE && Math.abs(ox * right.x + oz * right.z) < 1.5) taken += 2 * reachOf(other, right.x, right.z);
  }
  return width - taken;
}
