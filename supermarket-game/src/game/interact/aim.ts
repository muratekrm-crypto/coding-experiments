/**
 * What one points at. The nearest thing one can do something with wins; small things may be missed by a little, and
 * what was aimed at last is kept while the hand trembles.
 */
import type { Ctx } from '../../app';
import { REACH } from '../../sim/systems/player';
import { enter, facing, missedBy, pointOn, type Ray } from './ray';
import { keyOf, type ReadyBox, type Spot3, type Target, type Things } from './things';

export interface Aimed {
  target: Target;
  /** Where the ray meets it. */
  at: Spot3;
  /** Metres from the eye. */
  far: number;
  /** The box it was found by; the floor has none. */
  box: ReadyBox | null;
}

/** 2: something can be done with it. 1: only a reason why not. 0: nothing. */
export type Use = 0 | 1 | 2;

/** The rules have some patience for the way since the last tick; this is a part of it. */
const PATIENCE = 0.1;
/** Around everything, in metres, and more for each metre of distance. */
const MARGIN = 0.012;
const PER_METRE = 0.008;
/**
 * Where one points at nothing one could use, the thing that is missed by the least is meant: so many metres more for each metre
 * of distance, about two fingers at arm's length. A cursor has wider margins already.
 */
const NEARLY = 0.032;
/** For what is aimed at already: so much wider. */
const KEEPS = 1.6;
/** Metres a hand trembles. What it touches only at such a rim counts as further away, so nothing flickers at an edge. */
const TREMBLES = 0.008;
const AT_RIM = 0.14;
/** What one misses counts as further away: metres for a miss by the whole margin. */
const MISSED = 0.35;
/** Seconds the last thing stays when there is nothing else, as long as it is missed by no more than so many metres: who looks or clicks somewhere else does not mean it. */
const LINGERS = 0.12;
const SLIPS = 0.15;
/** Metres at which one still means a thing by pressing. */
const BEYOND = 5;
/** Metres to the side at which the floor is still in reach. */
const FLOOR_REACH = 2.45;
/** Things whose front is seen flatter than this are seen from behind. */
const FROM_BEHIND = 0.06;
/** Steeper than this one looks into them from above. */
const FROM_ABOVE = -0.35;

export interface Aim {
  readonly now: Aimed | null;
  /** `width` makes all margins wider: more for a cursor on a trackpad than for the middle of the picture. */
  frame(ctx: Ctx, ray: Ray, dt: number, alpha: number, things: Things, use: (target: Target) => Use, width: number): Aimed | null;
  /** What one means that is too far away: the same with a longer arm, for a press that has found nothing. */
  beyond(ctx: Ctx, ray: Ray, alpha: number, things: Things, use: (target: Target) => Use): Target | null;
  forget(): void;
}

interface Found {
  box: ReadyBox | null;
  target: Target;
  far: number;
  cost: number;
}

export function createAim(): Aim {
  let now: Aimed | null = null;
  let lost = 0;

  return {
    get now() {
      return now;
    },
    forget() {
      now = null;
      lost = 0;
    },
    frame(ctx, ray, dt, alpha, things, use, width) {
      const best = find(ctx, ray, alpha, things, use, width, now, REACH + PATIENCE);
      if (best) {
        now = { target: best.target, at: pointOn(ray, best.far), far: best.far, box: best.box };
        lost = 0;
      } else if (now) {
        lost += dt;
        if (lost > LINGERS || !now.box || missedBy(ray, now.box) > SLIPS || !things.of(now.target.kind)) now = null;
      }
      return now;
    },
    beyond(ctx, ray, alpha, things, use) {
      const target = find(ctx, ray, alpha, things, use, 1, null, BEYOND)?.target;
      return target && target.kind !== 'floor' && use(target) === 2 ? target : null;
    },
  };
}

const isNear = (ray: Ray, { x, y, z }: Spot3, reach: number) => (x - ray.x) ** 2 + (y - ray.y) ** 2 + (z - ray.z) ** 2 <= reach ** 2;

/** One looks at its back, where it is closed. */
const isBehind = (ray: Ray, box: ReadyBox) => facing(ray, box) < FROM_BEHIND && ray.dy > FROM_ABOVE;

function find(ctx: Ctx, ray: Ray, alpha: number, things: Things, use: (target: Target) => Use, width: number, last: Aimed | null, reach: number): Found | null {
  const flat = Math.sqrt(ray.dx * ray.dx + ray.dz * ray.dz);
  const direction = flat > 1e-6 ? { x: ray.dx / flat, z: ray.dz / flat } : { x: 0, z: 0 };
  const boxes = things.along(ctx, ray, direction, (reach + 0.4) * flat, alpha);
  const lastKey = last && keyOf(last.target);

  // First what hides the rest. Behind the goods on a board are only its back and the boards below and above.
  let wall = Infinity;
  let wallPiece: number | undefined;
  let board = Infinity;
  for (const box of boxes) {
    if (box.isThin || (box.isOpenInFront && isBehind(ray, box))) continue;
    const far = enter(ray, box);
    if (box.isOpenInFront) board = Math.min(board, far);
    else if (far < wall) [wall, wallPiece] = [far, box.piece];
  }

  const isHidden = (box: ReadyBox, far: number) => far > wall + (box.piece !== undefined && box.piece === wallPiece ? 0.6 : 0.015) || (box.isOpenInFront === true && far > board + 0.02);

  const found: Found[] = [];
  for (const box of boxes) {
    const { target } = box;
    if (!target || !isNear(ray, box.touch ?? box, reach)) continue;
    if (box.isOpenInFront && isBehind(ray, box)) continue;
    const isLast = lastKey !== null && keyOf(target) === lastKey;
    const margin = ((box.margin ?? 0) + MARGIN) * width * (isLast ? KEEPS : 1);
    let far = enter(ray, box);
    let cost = far;
    if (far === Infinity) {
      const most = margin + PER_METRE * width * reach;
      far = enter(ray, box, most);
      if (far === Infinity) continue;
      const missed = missedBy(ray, box);
      const allowed = margin + PER_METRE * far * width;
      if (missed > allowed) continue;
      // It was hit where its margin begins; the thing itself is that much further away.
      cost = far + most + MISSED * (missed / allowed) + 0.02;
      if (isLast) cost -= AT_RIM / 2;
    } else if (lastKey !== null && !isLast && enter(ray, box, -Math.min(TREMBLES, box.halfW / 2, box.halfH / 2, box.halfD / 2)) === Infinity) cost += AT_RIM;
    if (isHidden(box, far)) continue;
    found.push({ box, target, far, cost });
  }
  const floor = floorAt(ray, wall);
  if (floor) found.push(floor);
  found.sort((a, b) => a.cost - b.cost);

  // A step back is worth it for something one can use, but not across the room.
  const least = found[0]?.cost ?? 0;
  let best: Found | null = null;
  let bestUse: Use = 0;
  for (const each of found) {
    if (each.cost > least + MISSED + 0.05) break;
    const its = use(each.target);
    if (its > bestUse) [best, bestUse] = [each, its];
    if (bestUse === 2) break;
  }
  return best ?? nearly() ?? found.find(({ target }) => target.kind !== 'floor') ?? null;

  function nearly(): Found | null {
    let closest: Found | null = null;
    for (const box of boxes) {
      const { target } = box;
      if (!target || !isNear(ray, box.touch ?? box, reach) || (box.isOpenInFront && isBehind(ray, box))) continue;
      const margin = ((box.margin ?? 0) + MARGIN) * width;
      const far = enter(ray, box, margin + NEARLY * reach);
      if (far === Infinity || isHidden(box, far)) continue;
      const missed = missedBy(ray, box);
      if (missed > margin + NEARLY * far) continue;
      // Here the cost is what it is missed by, as an angle.
      const cost = missed / Math.max(0.3, far);
      if ((closest === null || cost < closest.cost) && use(target) === 2) closest = { box, target, far, cost };
    }
    return closest;
  }
}

function floorAt(ray: Ray, wall: number): Found | null {
  if (ray.dy > -0.05) return null;
  const far = -ray.y / ray.dy;
  const flat = far * Math.sqrt(1 - ray.dy * ray.dy);
  if (far > wall || flat > FLOOR_REACH) return null;
  return { box: null, target: { kind: 'floor', kerb: ray.z + ray.dz * far > 0.5 }, far, cost: far + 0.05 };
}
