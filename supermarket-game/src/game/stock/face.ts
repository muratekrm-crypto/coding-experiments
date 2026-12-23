/**
 * Facing up is one gesture for a whole shelf. The button is held, the view goes along, and in every place it passes the rows
 * close up from where the aim came in, as fast as it goes. Over places that are tidy already the hand only glides.
 */
import type { Ctx } from '../../app';
import { slotPacking } from '../../data/fitting';
import { packages, products } from '../../data/index';
import { touchOf } from '../../audio/map/stock';
import { headingOfTurn } from '../../shared/heading';
import type { SlotPlace } from '../../sim/state/displays';
import { findSlot } from '../../sim/state/shop';
import { areHandsFree } from '../../sim/systems/cartons';
import { canReach } from '../../sim/systems/player';
import type { Spot3 } from '../interact/things';
import type { Grip } from '../interact/verbs';
import { partly } from '../player';
import { beside, passed } from './along';
import { slotOf, type Aimed, type SlotVerb } from './hands';

/** Metres per second at which rows close to both sides of a hand that stands still, and the least and most of one that goes along. */
const SPREADS = 3;
const [SLOWEST, FASTEST] = [1.6, 8];
/** Per second: the speed of the hand is smoothed. */
const FOLLOWS = 18;

interface Sweep {
  place: Readonly<SlotPlace>;
  at: Spot3;
  /** Metres per second along the shelf. */
  speed: number;
  /** Seconds of the grip. */
  time: number;
}

const sweeps = new WeakMap<Grip, Sweep>();

/** One place is passed. The rows of others than the one aimed at follow without a word if the rules say no. */
function tidy(ctx: Ctx, place: Readonly<SlotPlace>, x: number, delay: number, speed: number, isAimed: boolean): void {
  const slot = findSlot(ctx.sim.state.shop, place.id)?.slot;
  if (!slot?.product || slot.count === 0) return;
  if (slot.pulled === 0) {
    glide(ctx, place, x);
    return;
  }
  if (!isAimed && !canReach(ctx.sim.state, undefined, place.front)) return;
  const { view } = partly(ctx);
  view?.goods?.wave(place.id, { x, delay, speed });
  const command = { type: 'slot.face', slot: place.id } as const;
  if (isAimed) ctx.player.act(command);
  else ctx.do(command);
}

/** Nothing to do here: fingertips along the front row. */
function glide(ctx: Ctx, place: Readonly<SlotPlace>, x: number): void {
  const found = findSlot(ctx.sim.state.shop, place.id);
  const product = found?.slot.product;
  if (!found || !product) return;
  const { front } = place;
  const heading = headingOfTurn(front.rot);
  const { view, audio } = partly(ctx);
  const { places } = slotPacking(found.piece.kind, found.level, product);
  const top = Math.max(...places.slice(0, found.slot.count).map(({ y }) => y)) + packages.get(products.get(product).package).h;
  const at = { x: front.x + Math.cos(heading) * x, y: front.y, z: front.z - Math.sin(heading) * x };
  view?.hands?.play('face', { target: { ...at, heading }, size: { w: 0.1, h: top } });
  audio?.play(`touch_${touchOf(product)}`, { at: { ...at, y: at.y + top / 2 }, db: -4 }, 'a hand glides along the goods');
}

/** The button goes down, or the aim has come to another place. */
function begin(ctx: Ctx, { slot }: Aimed, grip: Grip): void {
  const place = ctx.sim.derived.slots.get(slot);
  const { aim } = ctx.player;
  if (!place || !aim) return;
  const { at } = aim;
  const last = sweeps.get(grip);
  if (!last) {
    sweeps.set(grip, { place, at: { ...at }, speed: 0, time: grip.seconds });
    tidy(ctx, place, beside(place, at), 0, SPREADS, true);
    return;
  }
  const { state, derived } = ctx.sim;
  const way = passed(state.shop, derived.slots, last.place, last.at, at).filter((one) => one.place.id !== last.place.id);
  const speed = follow(last, at, grip);
  last.place = place;
  for (const one of way) tidy(ctx, one.place, one.x, one.after / speed, speed, one.place.id === slot);
  // Around a corner the hand begins anew.
  if (!way.some((one) => one.place.id === slot)) tidy(ctx, place, beside(place, at), 0, SPREADS, true);
}

/** How fast the hand goes, as fast as rows can close. */
function follow(sweep: Sweep, at: Spot3, { seconds }: Grip): number {
  const dt = seconds - sweep.time;
  if (dt > 0) {
    const now = Math.hypot(at.x - sweep.at.x, at.y - sweep.at.y, at.z - sweep.at.z) / dt;
    sweep.speed += (now - sweep.speed) * (1 - Math.exp(-FOLLOWS * dt));
    sweep.time = seconds;
    Object.assign(sweep.at, at);
  }
  return Math.min(FASTEST, Math.max(SLOWEST, sweep.speed));
}

function goOn(ctx: Ctx, _: Aimed, grip: Grip): void {
  const { aim } = ctx.player;
  const sweep = sweeps.get(grip);
  if (aim && sweep) follow(sweep, aim.at, grip);
}

const filled = (ctx: Ctx, target: Aimed) => {
  const slot = slotOf(ctx, target)?.slot;
  return slot?.product && slot.count > 0 && areHandsFree(ctx.sim.state.player.hands) ? slot : null;
};

const face: SlotVerb = {
  id: 'slot.face', on: 'slot', by: 'take', says: 'Face up', chain: 'face',
  when: (ctx, target) => (filled(ctx, target)?.pulled ?? 0) > 0,
  press: begin,
  hold: goOn,
};

/** So that the gesture may begin anywhere, and goes on over what is tidy. */
const along: SlotVerb = {
  id: 'slot.along', on: 'slot', by: 'take', says: 'Face up', chain: 'face', shown: 'never',
  when: (ctx, target) => filled(ctx, target)?.pulled === 0,
  press: begin,
  hold: goOn,
};

export const faceVerbs = [face, along];
