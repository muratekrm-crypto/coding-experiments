/**
 * What one hears of the others: their steps, their baskets, their hands on the goods.
 *
 * Forty people make more sounds than anybody can tell apart, and evenly strewn over the shop they would be rain. So a
 * few of them, the nearest, are heard step by step and stay so for a while; all the others together are one soft bustle
 * that comes from where they are. And hands have to share: the busier it is, the nearer one must be to be heard.
 */
import type { ProductId } from '../../data/types';
import type { Body, Gesture, GestureKind } from '../../sim/state/people';
import { frontOf } from '../../sim/state/shop';
import type { WorldState } from '../../sim/types';
import { boardUnder } from '../board';
import { feetOf, stepLength, type Feet } from '../feet';
import { groundAt, isBehindGlass, isInside, spotOfBody } from '../places';
import type { Hit, Loop, SoundMap } from '../rules';
import { fall, type Spot } from '../space';
import { sounds, type SoundId } from '../table';
import { slotSpot, touchOf, type Touch } from './stock';

/** So many are heard step by step. */
export const CLEAR = 4;
/** Ticks for which somebody stays one of them, and ticks between two looks at who is. */
const STAYS = 25;
const LOOK = 4;
/** Decibels by which others tread more softly than we ourselves. */
const OTHERS = 0.5;
/** Steps in the street, heard from inside: more than the pane would let through, or nobody would ever pass. Most in a quiet shop. */
const behindGlass = () => 17 - Math.min(8, stir);
/** What somebody who stands adds to the life in the shop, against somebody who walks. */
const STANDS = 0.35;
/** Decibels that pane and door take, for guessing how loud something will be. */
const FRONT = 13;
/** Softer than this at the ear it is not worth playing. */
const LEAST = -57;
/** A jump and not a walk. */
const JUMP = 1.5;
/** Metres in a tick that are no more than a sway. */
const STILL = 0.006;

/** Handling: so many sounds in reserve, so many more each tick, and what one has to be louder than when few or none are left. */
const HANDS = { most: 4, each: 0.24, usual: -50, scarce: -39 };

interface Walker {
  x: number;
  z: number;
  heading: number;
  /** Metres since the last step. */
  way: number;
  steps: number;
  feet: Feet;
  /** Ticks without a stop; negative: ticks of standing. */
  going: number;
  /** Metres per second in this tick. */
  speed: number;
  /** How loud its next step will be at the ear, in LUFS. */
  level: number;
  /** Heard step by step until this tick. */
  clearUntil: number;
  /** Goods in the basket, or −1 if there is none in its hands. */
  basket: number;
  gesture: Gesture | null;
  /** This gesture has been heard. */
  told: boolean;
}

const walkers = new Map<number, Walker>();
/** Of all those who are not heard one by one: how loud together, and from where. */
const rest = { energy: 0, x: 4, z: -3 };
/** How much life there is inside, smoothed: whoever walks counts as one, whoever stands as a third. */
let stir = 0;
let reserve = HANDS.most;

/** How much life there is in the shop. Clock and lamps are only heard when it is little. */
export const stirring = (): number => stir;

const energyOf = (db: number) => 10 ** (db / 10);

/** Decibels between a place and the ear. A guess for choosing; space.ts knows it exactly. */
function lost({ player }: WorldState, { x, y, z }: Spot): number {
  const straight = Math.hypot(x - player.x, y - 1.6, z - player.z);
  return fall(straight) - (isInside(x, z) === isInside(player.x, player.z) ? 0 : FRONT);
}

/** Handling takes from the reserve; when that runs low only what is close is heard. */
function handle(state: WorldState, cost: number, hits: Hit[]): Hit[] {
  const [first] = hits;
  if (!first?.at) return [];
  const level = sounds[first.sound].lufs + (first.db ?? 0) + lost(state, first.at);
  const full = Math.max(0, reserve) / HANDS.most;
  if (reserve < cost || level < HANDS.scarce + (HANDS.usual - HANDS.scarce) * full) return [];
  reserve -= cost;
  return hits.map((hit) => ({ weight: 0 as const, ...hit }));
}

const handOf = ({ x, z, height }: Body, y = 0.62): Spot => ({ x, y: height * y, z });

function basketOf({ hands }: Body) {
  const { left, right } = hands;
  return left?.kind === 'basket' ? left.goods : right?.kind === 'basket' ? right.goods : null;
}

/* ------------------------------------------------------------------ steps */

function step(state: WorldState, body: Body, walker: Walker, length: number, over: number, moved: number): Hit[] {
  const { x, z, gait, id } = body;
  const { feet, speed } = walker;
  walker.steps++;
  const delay = 0.1 * (1 - over / moved);
  const isSmall = gait === 'shuffle' || gait === 'squeeze' || gait === 'turn';
  const boards = boardUnder(state, x, z, feet.weight, delay, isSmall ? -10 : -5, 9);
  if (walker.clearUntil < state.tick || walker.level < LEAST) return boards;

  const at = { x, y: 0.1, z };
  const side = walker.steps % 2 === 0 ? 1 : -1;
  const glass = !isInside(x, z) && isBehindGlass(state) ? behindGlass() : 0;
  const late = side > 0 ? (feet.uneven * length) / Math.max(0.4, speed) : 0;
  const line = `${id}`;
  const hits = boards;
  if (feet.wheels !== 'wheelchair') {
    hits.push({ sound: `tread_${feet.shoe}_${groundAt(state, x, z)}`, at, db: treadLevel(feet, speed) + glass + 0.5 * side - (isSmall ? 4 : 0), pitch: (1 - feet.weight) * 4 + 0.25 * side, delay: delay + late, line, most: 2, weight: 0 });
  }
  if (feet.along && walker.steps % feet.along.every === 0) hits.push({ sound: feet.along.sound, at: handOf(body, 0.5), db: feet.along.db + glass - (isSmall ? 5 : 0), delay: delay + 0.02, line, weight: 0 });
  // The handle swings with every step, but only gives way at some of them; a full basket more than an empty one.
  if (walker.basket >= 0 && (walker.steps + id) % 3 === 0 && !isSmall) hits.push({ sound: 'basket_creak', at: handOf(body, 0.5), db: -6 + Math.min(6, walker.basket * 0.7), delay: delay + 0.06, line, weight: 0 });
  return hits;
}

const treadLevel = ({ tread, weight }: Feet, speed: number) => tread - OTHERS + 5 * Math.log2(weight) + Math.max(-5, Math.min(3, 4 * Math.log2(Math.max(0.2, speed) / 1.25)));

/** Who is heard step by step: the loudest at the ear, but whoever was chosen stays for a while. */
function choose(state: WorldState): void {
  const { tick } = state;
  const inside = isInside(state.player.x, state.player.z);
  const going = [...walkers.values()].filter((walker) => walker.going > 0);
  const chosen = going
    .filter(({ level }) => level > LEAST)
    .toSorted((a, b) => rank(b, tick) - rank(a, tick))
    .slice(0, CLEAR);
  for (const walker of chosen) if (walker.clearUntil < tick + LOOK) walker.clearUntil = tick + (walker.clearUntil < tick ? STAYS : LOOK);
  for (const walker of going) if (!chosen.includes(walker)) walker.clearUntil = Math.min(walker.clearUntil, tick - 1);

  let [energy, x, z, count] = [0, 0, 0, 0];
  for (const walker of going) {
    if (!isInside(walker.x, walker.z)) continue;
    count++;
    if (walker.clearUntil >= tick || !inside) continue;
    const share = energyOf(walker.level + 31);
    [energy, x, z] = [energy + share, x + walker.x * share, z + walker.z * share];
  }
  for (const walker of walkers.values()) if (walker.going <= 0 && isInside(walker.x, walker.z)) count += STANDS;
  stir += (count - stir) * 0.12;
  const swift = energy > rest.energy ? 0.2 : 0.1;
  if (energy > 0) {
    // Nobody was there: then it begins where they are, and does not come flying.
    const share = rest.energy < 1e-4 ? 1 : swift;
    [rest.x, rest.z] = [rest.x + (x / energy - rest.x) * share, rest.z + (z / energy - rest.z) * share];
  }
  rest.energy += (energy - rest.energy) * swift;
}

const rank = ({ level, clearUntil }: Walker, tick: number) => level + (clearUntil >= tick + LOOK ? 100 : clearUntil >= tick ? 4 : 0);

/* ------------------------------------------------------------------ hands */

/** What stands on the shelf where somebody reaches to. */
function goodsAt({ shop }: WorldState, target: Spot): Touch | null {
  let best: ProductId | null = null;
  let near = 0.6;
  for (const piece of Object.values(shop.furniture)) {
    if (Math.abs(piece.x - target.x) > 1.4 || Math.abs(piece.z - target.z) > 1.4) continue;
    for (const [level, row] of piece.slots.entries()) {
      for (const [index, slot] of row.entries()) {
        if (!slot.product || slot.count === 0) continue;
        const front = frontOf(piece, level, index);
        const far = Math.hypot(front.x - target.x, front.y - target.y, front.z - target.z);
        if (far < near) [best, near] = [slot.product, far];
      }
    }
  }
  return best === null ? null : touchOf(best);
}

/** What a body says without a word. `y`: how high up, as a share of the height. */
const GESTURES: Partial<Record<GestureKind, Pick<Hit, 'sound' | 'db' | 'pitch'> & { y: number }>> = {
  kneel: { sound: 'stoop', y: 0.4 },
  // Too dear, or too narrow; and nowhere to be found.
  shrug: { sound: 'shrug', y: 0.6 },
  scratch: { sound: 'scratch', y: 0.95 },
  // In a line that does not move: back with the cuff, and arms crossed for good.
  watch: { sound: 'coat', y: 0.6, db: -5, pitch: 4 },
  fold: { sound: 'coat', y: 0.65, db: -1, pitch: 1 },
};

/** Ticks after which a hand on the goods is more than a grip: somebody takes a look. */
const A_LOOK = 10;

function gestures(state: WorldState, body: Body, walker: Walker): Hit[] {
  const { gesture } = body;
  const before = walker.gesture;
  const isNew = gesture?.start !== before?.start || gesture?.kind !== before?.kind;
  const hits: Hit[] = [];
  const touch = ({ target }: Gesture) => {
    walker.told = true;
    const what = target && goodsAt(state, target);
    return what && target ? handle(state, 1, [{ sound: `touch_${what}`, at: target }]) : [];
  };
  if (isNew) {
    // It let go again without taking anything.
    if (before?.kind === 'reach' && !walker.told) hits.push(...touch(before));
    walker.gesture = gesture;
    walker.told = false;
    const what = gesture && GESTURES[gesture.kind];
    if (what) hits.push(...handle(state, 0.5, [{ ...what, at: handOf(body, what.y) }]));
  } else if (gesture?.kind === 'reach' && !walker.told && (gesture.duration ?? 2 * A_LOOK) >= A_LOOK && state.tick - gesture.start >= (gesture.duration ?? 2 * A_LOOK) / 2) {
    hits.push(...touch(gesture));
  }
  return hits;
}

function basket(state: WorldState, body: Body, walker: Walker): Hit[] | null {
  const now = basketOf(body)?.length ?? -1;
  const before = walker.basket;
  walker.basket = now;
  if (now < 0 === before < 0) return null;
  if (now >= 0) return handle(state, 1, [{ sound: 'basket_take', at: handOf(body, 0.4) }]);
  // At the till it is told by an event: map/till.ts.
  const isServed = Object.values(state.tills).some(({ visits }) => visits.some(({ customer }) => customer === body.id));
  return isServed ? [] : handle(state, 1, [{ sound: 'basket_down', at: { x: body.x, y: 0.2, z: body.z }, db: before > 0 ? 2 : -2 }]);
}

/** These baskets are gone from the hands with a sound of their own: map/till.ts. */
function putDown(id: number): null {
  const walker = walkers.get(id);
  if (walker) walker.basket = -1;
  return null;
}

export const people: SoundMap = {
  reset: () => {
    walkers.clear();
    [rest.energy, stir, reserve] = [0, 0, HANDS.most];
  },

  events: {
    /** The player's own hands: stock.ts. */
    'slot.taken'({ slot, product, count, into, by }, { sim: { state } }) {
      const at = slotSpot(state.shop, slot);
      const body = state.bodies[by];
      if (by === 0 || !at) return null;
      const touch = touchOf(product);
      const walker = walkers.get(by);
      if (walker) walker.told = true;
      const hits: Hit[] = [{ sound: `take_${touch}`, at, db: -8 }];
      if (into === 'basket' && body) {
        const goods = basketOf(body) ?? [];
        const wire = handOf(body, 0.45);
        hits.push({ sound: `lay_${touch}`, at: wire, delay: 0.42 });
        // What lies there already answers. The new ones are the last ones in the list.
        const there = new Set(goods.slice(0, Math.max(0, goods.length - count)).map((unit) => touchOf(unit.product)));
        const hard = touch === 'tin' || touch === 'glass';
        if (hard && there.has('glass')) hits.push({ sound: 'knock_glass', at: wire, delay: 0.5, db: touch === 'glass' ? 0 : -3 });
        else if (hard && there.has('tin')) hits.push({ sound: 'knock_tin', at: wire, delay: 0.5 });
        if (count > 1) hits.push({ sound: `lay_${touch}`, at: wire, delay: 0.68, db: -2, gap: 0 });
      }
      return handle(state, 1, hits);
    },

    'slot.returned'({ slot, product, by }, { sim: { state } }) {
      const at = slotSpot(state.shop, slot);
      if (by === 0 || !at) return null;
      const walker = walkers.get(by);
      if (walker) walker.told = true;
      // Lifted out of the wire, and back to the others.
      const hits: Hit[] = [{ sound: `take_${touchOf(product)}`, at, delay: 0.25, db: -6, pitch: -2 }];
      return handle(state, 1, hits);
    },

    /** Turns to it on one foot; a full basket swings on. Nothing at all in a full shop, unless it is right beside us. */
    'shopper.noticed'({ id }, { sim: { state } }) {
      const body = state.bodies[id];
      if (!body || !isInside(body.x, body.z)) return null;
      const hits: Hit[] = [{ sound: 'heed', at: { x: body.x, y: 0.1, z: body.z } }];
      if ((basketOf(body)?.length ?? 0) > 0) hits.push({ sound: 'basket_creak', at: handOf(body, 0.5), delay: 0.16, db: -3, line: `${id}` });
      return handle(state, 0.5, hits);
    },

    'door.passed'({ id, way }, { sim: { state } }) {
      // One in three was brought up well.
      const at = spotOfBody(state, id);
      return at && way === 'in' && id % 3 === 0 ? handle(state, 1, [{ sound: 'wipe_feet', at: { ...at, y: 0.05 }, delay: 0.55 }]) : null;
    },

    'till.abandoned': ({ customer }) => putDown(customer),
    'till.deposited': ({ by }) => putDown(by),
    'basket.emptied': ({ by }) => putDown(by),
    'basket.discarded': ({ by }) => putDown(by),

    'till.totalled': ({ customer }, { sim: { state } }) => ({ sound: 'purse_open', at: spotOfBody(state, customer), delay: 0.35, db: 2, line: `${customer}`, weight: 0 }),
    'till.paid': ({ customer, change }, { sim: { state } }) => ({ sound: 'purse_shut', at: spotOfBody(state, customer), delay: 0.95 + Math.min(9, change.length) * 0.05, db: 2, line: `${customer}`, weight: 0 }),
  },

  tick({ sim: { state } }) {
    const { tick, bodies } = state;
    const hits: Hit[] = [];
    reserve = Math.min(HANDS.most, reserve + HANDS.each);
    for (const body of Object.values(bodies)) {
      const { id, x, z, heading, gait } = body;
      let walker = walkers.get(id);
      const moved = walker ? Math.hypot(x - walker.x, z - walker.z) : 0;
      if (!walker || moved > JUMP) {
        walker = { x, z, heading, way: 0, steps: id, feet: feetOf(body), going: 0, speed: 0, level: -99, clearUntil: 0, basket: basketOf(body)?.length ?? -1, gesture: body.gesture, told: true };
        walkers.set(id, walker);
        continue;
      }
      [walker.x, walker.z] = [x, z];
      walker.speed = moved * 10;
      if (body.gesture || walker.gesture) hits.push(...gestures(state, body, walker));
      const swapped = basket(state, body, walker);
      if (swapped) hits.push(...swapped);

      const length = stepLength(walker.feet, body.height, walker.speed);
      if (moved > STILL) {
        // Whoever has stood for a while takes the coat along, and the first step comes soon.
        if (walker.going < 0) {
          walker.way = length * 0.5;
          if (walker.going < -25 && gait !== 'shuffle') hits.push(...handle(state, 0.5, [{ sound: 'coat', at: handOf(body, 0.55), db: -2 }]));
        }
        walker.going = Math.max(1, walker.going + 1);
        walker.way += moved;
        if (tick % LOOK === 0 || walker.going === 1) walker.level = -31 + treadLevel(walker.feet, walker.speed) + lost(state, { x, y: 0.1, z }) + (isInside(x, z) ? 0 : behindGlass());
        if (walker.way >= length) {
          walker.way = Math.min(moved, walker.way - length);
          hits.push(...step(state, body, walker, length, walker.way, moved));
        }
      } else {
        // The second foot joins the first.
        if (walker.going > 4 && walker.clearUntil >= tick && walker.level > LEAST && !walker.feet.wheels) {
          hits.push({ sound: `tread_${walker.feet.shoe}_${groundAt(state, x, z)}`, at: { x, y: 0.1, z }, db: walker.feet.tread - OTHERS - 5, pitch: (1 - walker.feet.weight) * 4, delay: 0.14, line: `${id}`, most: 2, weight: 0 });
        }
        walker.going = Math.min(-1, walker.going - 1);
      }
    }
    for (const id of walkers.keys()) if (!bodies[id]) walkers.delete(id);
    if (tick % LOOK === 0) choose(state);
    return hits;
  },

  loops({ sim: { state } }) {
    const list: Loop[] = [];
    const level = 10 * Math.log10(rest.energy + 1e-9);
    if (level > -17) {
      const at = { x: rest.x, y: 0.8, z: rest.z };
      // The energy is that at the ear, so the way there is not to be paid for twice.
      list.push({ key: 'bustle', sound: 'bustle', at, db: Math.min(-1, level - 1) - lost(state, at), fade: 1.5 });
    }
    const rolling = [...walkers].filter(([, walker]) => walker.feet.wheels && walker.going > 0 && walker.level > LEAST).toSorted(([, a], [, b]) => b.level - a.level);
    for (const [id, walker] of rolling.slice(0, 2)) {
      list.push({ key: `wheels ${id}`, sound: walker.feet.wheels as SoundId, at: { x: walker.x, y: 0.3, z: walker.z }, db: Math.max(-9, Math.min(4, 6 * Math.log2(Math.max(0.2, walker.speed)))), fade: 0.35 });
    }
    return list;
  },
};
