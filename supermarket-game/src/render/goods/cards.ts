/** Flat cartons: how an empty one is folded and tucked away, those under the arm of somebody, and those in the cage. */
import { Matrix4, Quaternion, Vector3, type PerspectiveCamera } from 'three';
import { town } from '../../data/index';
import type { ProductId } from '../../data/types';
import { LAMP_FOOT } from '../../sim/nav/grid';
import type { WorldState } from '../../sim/types';
import type { Furniture } from '../furniture';
import type { Solid, Solids } from '../solids/solids';
import { arrive, glide, held as part } from './ease';
import type { Labels } from './labels';
import { flatAt, FOLD, STAMPS, TOSS, TUCK } from './pace';
import { copyPose, createPose, mixTurn, poseOf, standAt, within, type Pose } from './pose';

/** Size of the model of a carton, which is stretched to what each product needs, and of a flat one. */
export const MODEL = { w: 0.42, h: 0.32, d: 0.3 };
export const FLAT = { w: 0.72, h: 0.62, d: 0.0105 };
/** How far each flap of an open carton hangs down, in radians, and in which of the two pairs it swings: first those on top. */
export const FLAPS_OPEN = [['flap_front', 3.8, 0], ['flap_back', 3.87, 0], ['flap_left', 3.58, 1], ['flap_right', 3.7, 1]] as const;

/** The same in the hands of the player: the far one stands and leans back, those at the sides are pressed down under the palms. */
export const FLAPS_IN_HANDS: Readonly<Record<string, number>> = { flap_front: 4.15, flap_back: 2.82, flap_left: 3.7, flap_right: 3.7 };

/** In the cage they lean so far against the back, as a rule. */
export const LEANS = 0.06;
/** Lying it looks up, on its edge it looks to the front. */
const UPRIGHT = Math.PI / 2;

/** Seen from the lowest of them: number i of those under an arm. */
export const onArm = (i: number, target: Pose) => standAt(target, 0, i * FLAT.d, 0, 0);
/** And in the cage: on the long edge and leaning against the back, no two quite alike. */
export function inCage(i: number, target: Pose): Pose {
  const tilt = LEANS + 0.006 * (((i * 5) % 4) - 1.5);
  const half = FLAT.h / 2;
  return standAt(target, 0.012 * (((i * 7) % 5) - 2), half * Math.cos(tilt), i * FLAT.d - half * Math.sin(tilt) + half * 0.05, 0, tilt - UPRIGHT);
}

/** Up from under the arm, over and in; `t` goes from 0 to 1. The hand of the player goes the same way. */
export function tossed(from: Pose, to: Pose, t: number, target: Pose): Pose {
  const way = glide(t);
  mixTurn(from, to, way, target);
  target.x = from.x + (to.x - from.x) * way;
  target.y = from.y + (to.y - from.y) * way + 0.12 * Math.sin(Math.PI * way);
  target.z = from.z + (to.z - from.z) * way;
  return target;
}

/** One that is being folded and tucked under the arm. */
interface Folding {
  solid: Solid;
  flat: Solid | null;
  from: Pose;
  size: { w: number; h: number; d: number };
  product: ProductId;
  since: number;
  by: number;
  /** It is let go of before it was under the arm: into that place of a cage, or down to there. */
  goes?: { cage: number; place: number } | { to: Pose };
}

/** Some on their way from an arm into a cage. */
interface Toss {
  by: number;
  solids: Solid[];
  products: (ProductId | null)[];
  /** Where the arm was, and which of those under it they were. */
  from: Pose;
  lowest: number;
  cage: number;
  /** The place of the first one in there. */
  first: number;
  since: number;
}

/** Some that somebody leaves at the kerb. Nobody counts them there: they lie until one has seen it. */
interface Left {
  by: number;
  solids: Solid[];
  from: Pose;
  to: Pose;
  since: number;
}

/** Seconds until they lie, and until they are gone. */
const [FALLS, LIES] = [0.32, 1.6];
/** Metres from the player to where they lie: in sight, wherever the arm had them. */
const FALL = { ahead: 0.8, left: 0.32 };
/** Half of one from corner to corner, however it is turned. */
const REACH = Math.hypot(FLAT.w, FLAT.h) / 2;
/** What stands out there, with as much room around it as they need to lie beside it. */
const STANDS = [...town.things, ...town.lamps.map(({ x, z }) => ({ x, z, solid: LAMP_FOOT }))]
  .flatMap(({ x, z, solid }) => (solid ? [{ x, z, w: solid[0] + REACH, d: solid[1] + REACH }] : []));

/** Beside a hydrant or a lamp post, and not through it. */
export function besideThings(x: number, z: number): { x: number; z: number } {
  const near = STANDS.find((one) => Math.abs(x - one.x) < one.w && Math.abs(z - one.z) < one.d);
  if (!near) return { x, z };
  const [aside, far] = [x - near.x, z - near.z];
  return near.w - Math.abs(aside) < near.d - Math.abs(far)
    ? { x: near.x + (aside < 0 ? -near.w : near.w), z }
    : { x, z: near.z + (far < 0 ? -near.d : near.d) };
}

interface Stack {
  solids: Solid[];
  products: (ProductId | null)[];
  /** Where it was when its cartons were put in their places. */
  at: Pose;
  version: number;
  isSeen: boolean;
}

export interface Cards {
  /** `holding` is where the player has theirs, if somebody says so. `false`: they are not in the picture. */
  follow(state: WorldState, now: number, holding: Pose | null | false): void;
  /** Takes over the solid of an open, empty carton. */
  fold(solid: Solid, from: Pose, size: { w: number; h: number; d: number }, product: ProductId, by: number, now: number): void;
  /** They leave an arm for a cage, and are the last `count` of those `inside` then. */
  toss(by: number, count: number, cage: number, inside: number, now: number): void;
  /** They leave an arm and fall flat on the ground: a step ahead of the player, at the feet of others. */
  leave(by: number, count: number, now: number): void;
  /** Nothing is on its way any more. */
  settle(): void;
  reset(): void;
  readonly count: number;
}

export function createCards({ prints, labels, furniture, eye }: { prints: Solids; labels: Labels; furniture: Furniture; eye: PerspectiveCamera }): Cards {
  /** By the number of whoever carries them, and by that of the cage. */
  const [arms, cages] = [new Map<number, Stack>(), new Map<number, Stack>()];
  const foldings: Folding[] = [];
  const tosses: Toss[] = [];
  const leaving: Left[] = [];
  /** What is printed on those that were folded, or have just left an arm. */
  const folded: (ProductId | null)[] = [];
  const [arm, goal, own, spot, start, end] = [createPose(), createPose(), createPose(), createPose(), createPose(), createPose()];
  const matrix = new Matrix4();
  const [point, turn, scale] = [new Vector3(), new Quaternion(), new Vector3()];
  const show = (solid: Solid, { x, y, z, qx, qy, qz, qw }: Pose) => solid.moveTo(matrix.compose(point.set(x, y, z), turn.set(qx, qy, qz, qw), scale.set(1, 1, 1)));

  /** Where the first one under an arm is: outside of the left hip, on its edge, looking away from the body. */
  function armOf({ bodies }: WorldState, by: number, holding: Pose | null): boolean {
    let [x, y, z, heading] = [0, 0, 0, 0];
    if (by !== 0) {
      const body = bodies[by];
      if (!body) return false;
      ({ x, z, heading } = body);
      y = body.height * 0.5;
    } else if (holding) {
      copyPose(holding, arm);
      return true;
    } else {
      const m = eye.matrixWorld.elements;
      heading = Math.atan2(-(m[8] as number), -(m[10] as number));
      [x, y, z] = [m[12] as number, (m[13] as number) - 0.74, m[14] as number];
    }
    const [ahead, beside] = [0.12, 0.3];
    // The left of somebody who looks along +z is +x.
    standAt(arm, x + Math.sin(heading) * ahead + Math.cos(heading) * beside, y, z + Math.cos(heading) * ahead - Math.sin(heading) * beside, heading + Math.PI / 2, -UPRIGHT);
    return true;
  }

  /** The state only counts flat cartons. After a load they are some of those the shop sells. */
  function guess({ shop }: WorldState, seed: number): ProductId | null {
    const sold = new Set<ProductId>();
    for (const { slots } of Object.values(shop.furniture)) for (const { product } of slots.flat()) if (product) sold.add(product);
    const list = [...sold].toSorted();
    return list[seed % Math.max(1, list.length)] ?? null;
  }

  /** `ownPlace` writes the place of one of them, seen from the stack. */
  function setStack(stacks: Map<number, Stack>, key: number, count: number, state: WorldState, at: Pose, ownPlace: (i: number, target: Pose) => void): void {
    let stack = stacks.get(key);
    if (!stack) {
      if (count === 0) return;
      stack = { solids: [], products: [], at: createPose(), version: -1, isSeen: true };
      stacks.set(key, stack);
    }
    const { solids, products } = stack;
    stack.isSeen = true;
    const isSame = solids.length === count && stack.version === labels.version && stack.at.x === at.x && stack.at.y === at.y && stack.at.z === at.z && stack.at.qy === at.qy && stack.at.qw === at.qw;
    if (isSame) return;
    while (solids.length > count) {
      solids.pop()?.remove();
      folded.push(products.pop() ?? null);
    }
    while (solids.length < count) {
      const product = folded.pop() ?? guess(state, key + solids.length);
      products.push(product);
      solids.push(print(product, stacks === arms && key === 0));
    }
    solids.forEach((solid, i) => {
      const product = products[i];
      solid.label(product ? labels.layerOf('carton', product) : labels.bareCarton);
      ownPlace(i, own);
      show(solid, within(at, own, spot));
    });
    copyPose(at, stack.at);
    stack.version = labels.version;
  }

  function carry(state: WorldState, by: number, count: number, holding: Pose | null): void {
    let busy = 0;
    for (const folding of foldings) if (folding.by === by && !folding.goes) busy++;
    if (armOf(state, by, holding)) setStack(arms, by, Math.max(0, count - busy), state, arm, onArm);
  }

  /** Those nobody has asked for this time are gone. */
  function sweep(stacks: Map<number, Stack>): void {
    for (const [key, stack] of stacks) {
      if (!stack.isSeen || stack.solids.length === 0) {
        for (const solid of stack.solids) solid.remove();
        folded.push(...stack.products);
        stacks.delete(key);
      }
      stack.isSeen = false;
    }
  }

  function followFolding(state: WorldState, one: Folding, now: number, holding: Pose | null): boolean {
    const { solid, from, size: { w, h, d }, product, since, by } = one;
    const t = now - since;
    if (t >= (one.goes ? FOLD : TUCK)) return false;
    if (t < FOLD) {
      // It comes up to meet the hand. Then the flaps swing out, and the sides go down between them.
      const way = flatAt(t);
      const meets = 0.018 * arrive(t / STAMPS) * (1 - way);
      for (const [flap, open] of FLAPS_OPEN) solid.move(flap, open + (Math.PI - open) * way);
      const low = h * (1 - 0.95 * way);
      scale.set((w + (FLAT.w - w) * way * 0.6) / MODEL.w, low / MODEL.h, (d + (FLAT.h - d) * way * 0.6) / MODEL.d);
      solid.moveTo(matrix.compose(point.set(from.x, from.y + (h - low) * 0.3 + meets, from.z), turn.set(from.qx, from.qy, from.qz, from.qw), scale));
      return true;
    }
    if (!one.flat) {
      solid.show(false);
      one.flat = print(product, by === 0);
    }
    if (!armOf(state, by, holding)) return false;
    const { left } = by === 0 ? state.player.hands : (state.bodies[by]?.hands ?? { left: null });
    onArm(Math.max(0, (left?.kind === 'cards' ? left.count : 1) - 1), own);
    within(arm, own, goal);
    const way = glide((t - FOLD) / (TUCK - FOLD));
    mixTurn(from, goal, way, spot);
    const y = from.y + h * 0.3;
    spot.x = from.x + (goal.x - from.x) * way;
    spot.y = y + (goal.y - y) * way;
    spot.z = from.z + (goal.z - from.z) * way;
    show(one.flat, spot);
    return true;
  }

  function drop({ solid, flat }: Folding): void {
    solid.remove();
    flat?.remove();
  }

  /** Flat now, it goes on with the others. */
  function letGo({ from: { y, ...from }, size: { h }, product, since, by, goes }: Folding, now: number): void {
    if (!goes) return;
    const at = { ...from, y: y + h * 0.3 };
    const go = { by, solids: [print(product, by === 0)], from: at, since: Math.min(now, since + FOLD) };
    if ('to' in goes) leaving.push({ ...go, to: goes.to });
    else tosses.push({ ...go, products: [product], lowest: 0, cage: goes.cage, first: goes.place });
  }

  /**
   * The uppermost `count` leave this arm. Those of them that are still being folded go last, and nobody waits for them but
   * the rest: `since` is when all of them set off.
   */
  function letGoOf(by: number, count: number, now: number) {
    const fresh = foldings.filter((one) => one.by === by && !one.goes).slice(-count);
    const since = fresh.reduce((latest, one) => Math.max(latest, one.since + FOLD), now);
    // A full arm was emptied right before the last one was folded.
    for (const one of [...tosses, ...leaving]) if (one.by === by && now - one.since < 0.02) one.since = since;
    const stack = arms.get(by);
    const rest = count - fresh.length;
    const lowest = stack && rest > 0 ? Math.max(0, stack.solids.length - rest) : 0;
    const taken = stack && rest > 0 ? { solids: stack.solids.splice(lowest), products: stack.products.splice(lowest), from: { ...stack.at }, lowest } : null;
    return { fresh, since, taken: taken && taken.solids.length > 0 ? taken : null };
  }

  /** How many of those in this cage are still in the air. `goal` is where the cage has its first one. */
  function followTosses(state: WorldState, cage: number, now: number, holding: Pose | null): number {
    let flying = foldings.filter(({ goes }) => goes && 'cage' in goes && goes.cage === cage).length;
    for (let i = tosses.length - 1; i >= 0; i--) {
      const { by, solids, products, from, lowest, cage: into, first, since } = tosses[i] as Toss;
      if (into !== cage) continue;
      if (now < since) keepUnderArm(state, by, from, holding);
      const t = (now - since) / TOSS;
      if (t >= 1) {
        for (const solid of solids) solid.remove();
        folded.push(...products.toReversed());
        tosses.splice(i, 1);
        continue;
      }
      flying += solids.length;
      solids.forEach((solid, n) => show(solid, tossed(within(from, onArm(lowest + n, own), start), within(goal, inCage(first + n, own), end), t, spot)));
    }
    return flying;
  }

  /** They wait where they are for the one that is being folded, wherever the arm goes. */
  function keepUnderArm(state: WorldState, by: number, from: Pose, holding: Pose | null): void {
    if (armOf(state, by, holding)) copyPose(arm, from);
  }

  /** Down like a leaf that is too heavy to sail. Returns false once they are gone. */
  function followLeft({ solids, from, to, since }: Left, now: number): boolean {
    const t = (now - since) / FALLS;
    const way = part(t) ** 1.7;
    const size = 1 - part((now - since - LIES) / 0.2);
    if (size === 0) return false;
    mixTurn(from, to, glide(t), start);
    Object.assign(start, { x: from.x + (to.x - from.x) * part(t), y: from.y + (to.y - from.y) * way, z: from.z + (to.z - from.z) * part(t) });
    solids.forEach((solid, i) => {
      const { x, y, z, qx, qy, qz, qw } = within(start, onArm(i, own), spot);
      solid.moveTo(matrix.compose(point.set(x, y, z), turn.set(qx, qy, qz, qw), scale.setScalar(size)));
    });
    return true;
  }

  /** One more of them. Those of the player cover every outline behind them, as their hands do. */
  function print(product: ProductId | null, isMine: boolean): Solid {
    const solid = prints.add('carton_flat', matrix.identity(), { shadow: false });
    solid.label(product ? labels.layerOf('carton', product) : labels.bareCarton);
    if (isMine) solid.hold(true);
    return solid;
  }

  const cards: Cards = {
    follow(state, now, at) {
      const { player: { hands: { left } }, bodies, shop } = state;
      const holding = at || null;
      /** Of those that are being folded, how many each one still has: they may lie in the cage already. */
      const rest = new Map<number, number>();
      for (let i = foldings.length - 1; i >= 0; i--) {
        const one = foldings[i] as Folding;
        if (one.goes) {
          if (followFolding(state, one, now, holding)) continue;
          letGo(one, now);
          drop(one);
          foldings.splice(i, 1);
          continue;
        }
        const held = one.by === 0 ? left : bodies[one.by]?.hands.left;
        const has = rest.get(one.by) ?? (held?.kind === 'cards' ? held.count : 0);
        rest.set(one.by, has - 1);
        if (has > 0 && followFolding(state, one, now, holding)) continue;
        drop(one);
        foldings.splice(i, 1);
      }
      if (left?.kind === 'cards') carry(state, 0, at === false ? 0 : left.count, holding);
      for (const id in bodies) {
        const held = bodies[id]?.hands.left;
        if (held?.kind === 'cards') carry(state, Number(id), held.count, holding);
      }
      sweep(arms);
      for (const id in shop.cages) {
        const solid = furniture.get(Number(id));
        if (!solid?.socket('cards', matrix)) continue;
        poseOf(matrix.elements, goal);
        setStack(cages, Number(id), Math.max(0, (shop.cages[id] ?? 0) - followTosses(state, Number(id), now, holding)), state, goal, inCage);
      }
      sweep(cages);
      for (let i = leaving.length - 1; i >= 0; i--) {
        const one = leaving[i] as Left;
        if (now < one.since) keepUnderArm(state, one.by, one.from, holding);
        if (followLeft(one, now)) continue;
        for (const solid of one.solids) solid.remove();
        leaving.splice(i, 1);
      }
      // Whoever left an arm has found a cage by now, or lies at the kerb and is gone.
      if (foldings.length === 0) folded.length = 0;
    },
    fold(solid, from, size, product, by, now) {
      folded.push(product);
      foldings.push({ solid, flat: null, from: { ...from }, size, product, since: now, by });
    },
    toss(by, count, cage, inside, now) {
      const { fresh, since, taken } = letGoOf(by, count, now);
      fresh.forEach((one, i) => void (one.goes = { cage, place: inside - fresh.length + i }));
      if (taken) tosses.push({ by, ...taken, cage, first: inside - count, since });
    },
    leave(by, count, now) {
      const at = arms.get(by)?.at;
      const { elements: m } = eye.matrixWorld;
      const heading = Math.atan2(-(m[8] as number), -(m[10] as number));
      const { fresh, since, taken } = letGoOf(by, count, now);
      const under = leaving.filter((one) => one.by === by && one.since === since).reduce((sum, { solids }) => sum + solids.length, 0);
      const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
      const { x, z } = by === 0
        ? besideThings((m[12] as number) + sin * FALL.ahead + cos * FALL.left, (m[14] as number) + cos * FALL.ahead - sin * FALL.left)
        : { x: at?.x ?? fresh[0]?.from.x ?? 0, z: at?.z ?? fresh[0]?.from.z ?? 0 };
      const ground = (i: number): Pose => standAt(createPose(), x, 0.006 + i * FLAT.d, z, heading + 0.25);
      if (taken) leaving.push({ by, solids: taken.solids, from: taken.from, to: ground(under), since });
      fresh.forEach((one, i) => void (one.goes = { to: ground(under + (taken?.solids.length ?? 0) + i) }));
    },
    settle() {
      foldings.forEach(drop);
      for (const { solids } of [...tosses, ...leaving]) for (const solid of solids) solid.remove();
      foldings.length = tosses.length = leaving.length = 0;
    },
    reset() {
      cards.settle();
      for (const stacks of [arms, cages]) {
        for (const { solids } of stacks.values()) for (const solid of solids) solid.remove();
        stacks.clear();
      }
      folded.length = 0;
    },
    get count() {
      // Nobody counts what lies at the kerb.
      let count = foldings.filter(({ goes }) => !goes || 'cage' in goes).length + tosses.reduce((sum, { solids }) => sum + solids.length, 0);
      for (const stacks of [arms, cages]) for (const { solids } of stacks.values()) count += solids.length;
      return count;
    },
  };
  return cards;
}
