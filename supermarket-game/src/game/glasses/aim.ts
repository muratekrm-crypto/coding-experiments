/** What one points at through the glasses: any slot and any shopper as far as one can see, with what stands in between. */
import type { Ctx } from '../../app';
import type { Aimed } from '../interact/aim';
import { enter, facing, missedBy, pointOn, type Ray } from '../interact/ray';
import type { ReadyBox, Target } from '../interact/things';
import { partly } from '../player';

declare module '../interact/things' {
  interface Targets {
    /** A stretch of a board, seen through the glasses. */
    seen_slot: { slot: string };
    /** A shopper, seen through the glasses, by the number of the body. */
    seen_shopper: { body: number };
  }
}

/** Metres: from one end of the largest shop to the other. */
const FAR = 24;
/** People move: they may be missed by this much, and by more for every metre of distance. */
const MISSED = 0.05;
const PER_METRE = 0.012;
/** Whoever is pointed at already keeps the aim while the hand trembles. */
const KEEPS = 0.05;
/** Slots are seen flatter than by a hand that reaches for them, but not along their front. */
const LEAST_FACING = 0.03;

const shopperBox = (id: number, x: number, z: number, height: number): ReadyBox => ({
  target: { kind: 'seen_shopper', body: id }, x, y: height / 2, z, halfW: 0.22, halfH: height / 2, halfD: 0.22, heading: 0, sin: 0, cos: 1, seen: 0,
});

/** `last` is what was pointed at in the picture before. */
export function pointThrough(ctx: Ctx, ray: Ray, alpha: number, last: Target | null): Aimed | null {
  const { sim: { state }, player: { things } } = ctx;
  const flat = Math.hypot(ray.dx, ray.dz);
  const direction = flat > 1e-6 ? { x: ray.dx / flat, z: ray.dz / flat } : { x: 0, z: 1 };
  const boxes = things.along(ctx, ray, direction, FAR * flat, alpha);
  const near = (box: ReadyBox, isLast: boolean) => (isLast ? enter(ray, box, KEEPS) : enter(ray, box));

  let wall = Infinity;
  let wallPiece: number | undefined;
  let board = Infinity;
  for (const box of boxes) {
    if (box.isThin || box.target?.kind === 'person' || box.target?.kind === 'carton' || box.target?.kind === 'place') continue;
    if (box.isOpenInFront) {
      if (facing(ray, box) >= LEAST_FACING) board = Math.min(board, enter(ray, box));
      continue;
    }
    const far = enter(ray, box);
    if (far < wall) [wall, wallPiece] = [far, box.piece];
  }

  let best: Aimed | null = null;
  const take = (target: Target, far: number, box: ReadyBox) => {
    if (!best || far < best.far) best = { target, at: pointOn(ray, far), far, box };
  };
  for (const box of boxes) {
    if (box.target?.kind !== 'slot' || facing(ray, box) < LEAST_FACING) continue;
    const isLast = last?.kind === 'seen_slot' && last.slot === box.target.slot;
    const far = near(box, isLast);
    // The body of a shelf begins behind its goods; another one hides them.
    if (far === Infinity || far > wall + (box.piece === wallPiece ? 0.6 : 0.015)) continue;
    // What is kept only because it was there must not hide what one really points at.
    if (isLast && enter(ray, box) === Infinity && board < Infinity && board > far + 0.12) continue;
    take({ kind: 'seen_slot', slot: box.target.slot }, isLast ? far - 0.06 : far, box);
  }

  const drawn = partly(ctx).view?.people;
  for (const { id } of Object.values(state.shoppers)) {
    const body = state.bodies[id];
    if (!body || body.role !== 'shopper') continue;
    const { x, z } = drawn?.place(id) ?? body;
    if (z > 0 || Math.hypot(x - ray.x, z - ray.z) < 0.25) continue;
    const box = shopperBox(id, x, z, body.height);
    const allowed = MISSED + PER_METRE * Math.hypot(x - ray.x, z - ray.z) + (last?.kind === 'seen_shopper' && last.body === id ? KEEPS : 0);
    if (missedBy(ray, box) > allowed) continue;
    const far = enter(ray, box, allowed);
    if (far === Infinity || far > wall) continue;
    take({ kind: 'seen_shopper', body: id }, far, box);
  }
  return best;
}
