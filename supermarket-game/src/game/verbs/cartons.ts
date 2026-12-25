/** Cartons and trays with both hands: take, put down, stack, throw, store, open, flatten. */
import type { Ctx } from '../../app';
import { economy } from '../../data/economy';
import { carriedBy, areHandsFree, onTopOf } from '../../sim/systems/cartons';
import type { Carton } from '../../sim/state/shop';
import type { Spot } from '../carry/spot';
import type { Verb, Why } from '../interact/verbs';
import { tearOpen } from '../stock/pour';

const carried = (ctx: Ctx): Carton | null => carriedBy(ctx.sim.state, 0);

/** Seconds: a shorter press on the key puts down, a longer one throws. */
const TAP = 0.22;
/** Seconds after that until one throws as far as one can. */
const WINDS_UP = 0.65;

const take: Verb<'carton'> = {
  id: 'carton.take', on: 'carton', by: 'take', says: 'Take',
  when(ctx, { carton: id }) {
    const { shop, player } = ctx.sim.state;
    const carton = shop.cartons[id];
    if (!carton) return false;
    // With an empty one in the hands the button is for that one.
    if (!areHandsFree(player.hands)) return carried(ctx)?.count !== 0 && 'hands_full';
    return !onTopOf(shop, carton) || 'something_on_top';
  },
  press: (ctx, { carton }) => void ctx.player.act({ type: 'carton.take', carton }),
};

/** Whoever tries the key on one that stands there finds it opening, but it is not named: the button for it is that of the hands. */
const openThere: Verb<'carton'> = {
  id: 'carton.open', on: 'carton', by: 'use', says: 'Open', shown: 'never',
  when(ctx, { carton: id }) {
    const { shop } = ctx.sim.state;
    const carton = shop.cartons[id];
    return !!carton && !carton.open && !carried(ctx) && (!onTopOf(shop, carton) || 'something_on_top');
  },
  press: (ctx, { carton }) => void ctx.player.act({ type: 'carton.open', carton }),
};

const flattenThere: Verb<'carton'> = {
  id: 'carton.flatten', on: 'carton', by: 'use', says: 'Flatten',
  when(ctx, { carton: id }) {
    const { shop, player } = ctx.sim.state;
    const carton = shop.cartons[id];
    if (!carton || carton.count > 0 || carried(ctx)) return false;
    if (onTopOf(shop, carton)) return 'something_on_top';
    return areHandsFree(player.hands) || 'hands_full';
  },
  press: (ctx, { carton }) => void ctx.player.act({ type: 'carton.flatten', carton }),
};

/* ------------------------------------------------------------------ the one in the hands */

const isClosed = (ctx: Ctx) => carried(ctx)?.open === false;
/**
 * The button that uses what is in the hands opens a closed one, wherever one looks, and held it goes on into pouring as soon
 * as one looks at a place for it: src/game/stock/pour.ts.
 */
const openHeld: Verb<'anywhere'> = {
  // One press does not go on by itself on the way to the shelf.
  id: 'held.open', on: 'anywhere', by: 'take', chain: 'pour', mustHold: true, isHeld: false,
  // Over other cartons it has to say which one.
  says: (ctx, target) => (target?.kind === 'carton' ? 'Open yours' : 'Open the carton'),
  // Whoever clicks on the sign wants to turn it, and is told why that does not go.
  when: (ctx, target) => isClosed(ctx) && target?.kind !== 'sign',
  press: tearOpen,
};
/** Nothing else is on this key there, and somebody may try it. */
const openHeldToo: Verb<'anywhere'> = { ...openHeld, id: 'held.open.use', by: 'use', when: isClosed, shown: 'never', chain: undefined } as Verb<'anywhere'>;

const isEmpty = (ctx: Ctx) => carried(ctx)?.count === 0;
const flatten = (ctx: Ctx) => void ctx.player.act({ type: 'carton.flatten' });
const cardsUnderArm = ({ sim }: Ctx) => {
  const { left } = sim.state.player.hands;
  return left?.kind === 'cards' ? left.count : 0;
};
const flattenHeld: Verb<'anywhere'> = {
  id: 'held.flatten', on: 'anywhere', by: 'take', says: 'Flatten',
  when: (ctx) => isEmpty(ctx) && (cardsUnderArm(ctx) < economy.cartons.cardsUnderArm || 'arm_full'),
  press: flatten,
};
const flattenHeldToo: Verb<'anywhere'> = { ...flattenHeld, id: 'held.flatten.use', by: 'use', shown: 'never' };

/** True if it can be put down now, or why not. False without anything to put down. */
function hasSpot(ctx: Ctx): boolean | Why {
  const { carry } = ctx.player;
  if (!carried(ctx) || carry.isBusy) return false;
  return typeof carry.spot === 'string' ? carry.spot : carry.spot !== null;
}

function putAt(ctx: Ctx, { x, z, heading }: Spot): boolean {
  return ctx.player.act({ type: 'carton.put', x, z, heading }).ok;
}

function putDown(ctx: Ctx): void {
  const { spot } = ctx.player.carry;
  if (spot && typeof spot !== 'string') putAt(ctx, spot);
}

const putOn = <K extends 'floor' | 'carton'>(on: K): Verb<K> => ({ id: `held.put.${on}`, on, by: 'take_back', says: 'Put down', when: hasSpot, press: putDown }) as Verb<K>;

/** A tap puts it down in front of the feet, or where one looks. Held, it is thrown on release: a short way, and it lands on its bottom. */
const drop: Verb<'anywhere'> = {
  id: 'held.throw', on: 'anywhere', by: 'put_down', says: 'Throw', mustHold: true, shown: 'never',
  when: (ctx) => carried(ctx) !== null && !ctx.player.carry.isBusy,
  hold(ctx, _, grip) {
    if (grip.seconds < TAP) return;
    grip.share = Math.min(1, (grip.seconds - TAP) / WINDS_UP);
    ctx.player.carry.windUp(grip.share);
  },
  release(ctx, _, { seconds, share, isLost }) {
    const { carry } = ctx.player;
    carry.windUp(null);
    if (isLost || !carried(ctx)) return;
    if (seconds < TAP) {
      const why = hasSpot(ctx);
      if (typeof why === 'string') ctx.player.refuse(why);
      else putDown(ctx);
      return;
    }
    const landing = carry.tossTo(share);
    if (typeof landing === 'string') ctx.player.refuse(landing);
    else carry.toss(landing, () => putAt(ctx, landing));
  },
};

/** The same, said where one looks at the floor. */
const dropThere = { ...drop, id: 'held.throw.floor', on: 'floor', shown: undefined } as unknown as Verb<'floor'>;

function store(by: 'take' | 'take_back' | 'put_down'): Verb<'place'> {
  return {
    id: `held.store.${by}`, on: 'place', by, says: 'Store',
    ...(by !== 'take' && { shown: 'never' }),
    when: (ctx) => carried(ctx) !== null && !ctx.player.carry.isBusy,
    press: (ctx, { place }) => void ctx.player.act({ type: 'carton.store', place }),
  };
}

/** Outside, the paper man takes them from the kerb: all of them at once, and an empty carton is folded on the way down. */
const flattenAtKerb: Verb<'floor'> = {
  id: 'held.flatten.kerb', on: 'floor', by: 'take',
  says: (ctx) => (cardsUnderArm(ctx) > 0 ? 'Flatten, leave all here' : 'Flatten, leave it here'),
  when: (ctx, target) => target.kerb && ctx.player.pose.z > 0.5 && isEmpty(ctx),
  press: (ctx) => ctx.player.carry.letGoOfAll(),
};
const kerb: Verb<'floor'> = {
  id: 'cards.kerb', on: 'floor', by: 'take', says: 'Leave cardboard here',
  when: (ctx, target) => target.kerb && ctx.player.pose.z > 0.5 && !carried(ctx) && cardsUnderArm(ctx) > 0,
  press: (ctx) => void ctx.player.act({ type: 'cards.drop' }),
};

export const cartonVerbs = [take, openThere, flattenThere];
export const heldVerbs = [openHeld, openHeldToo, flattenHeld, flattenHeldToo, drop];
export const placeVerbs = [store('take'), store('take_back'), store('put_down')];
export const floorVerbs = [putOn('floor'), flattenAtKerb, kerb, dropThere];
export const stackVerbs = [putOn('carton')];
