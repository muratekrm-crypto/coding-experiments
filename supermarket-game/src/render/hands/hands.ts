/**
 * The player's two hands: what they hold, what they are doing, and the way between. Between two pieces of work a hand
 * goes back to what it holds, or down out of the picture. One press after the other may come at any time: whatever a
 * hand was doing, it sets off from where it is.
 */
import { Euler, Matrix4, Quaternion, Vector3, type PerspectiveCamera } from 'three';
import type { Ctx } from '../../app';
import { follow as towards, type Spring } from '../../game/camera/spring';
import type { Held } from '../../game/carry/carry';
import { weightOf } from '../../game/carry/spot';
import { HOUR } from '../../shared/calendar';
import type { ProductId } from '../../data/types';
import { insideOf } from '../../sim/state/shop';
import { carriedBy } from '../../sim/systems/cartons';
import { FLAT } from '../goods/cards';
import type { Unit } from '../goods/types';
import { createArm, type Arm } from './arm';
import type { Drawn } from './draw';
import { createGrabs, handOn, type Grab } from './grab';
import { socketOf, type Socket } from './grip';
import { createHold, createOverCards, holdCarton, holdTray, type CartonHold, type Hold, type Size } from './hold';
import { createLimb, type Goal, type Limb, type Step } from './limb';
import { SIDES, type Side } from './pack';
import type { Rig } from './rig';
import type { Shade } from './shade';
import { SHAPES } from './shape';
import { createSwing, type Swing } from './swing';
import { hurry, MOMENTS, type Action, type Moment } from './timing';
import type { Hands, Movable, Order, Playing, Target } from './types';
import { makers } from './work/list';
import { DISH, HOOK } from './work/till';
import { createSpot, SOME, standing, type Passed, type Spot, type Tools, type Work } from './work/work';

export interface HandsOptions {
  rig: Rig;
  eye: PerspectiveCamera;
  drawn: Drawn;
  shade: Shade;
}

export interface AllHands {
  readonly offer: Hands;
  frame(ctx: Ctx, dt: number): void;
  reset(): void;
  /** For tests. */
  readonly rig: Rig;
  readonly limbs: Record<Side, Limb>;
  readonly arms: Record<Side, Arm>;
}

/** What a hand does when it has nothing to do. */
type Base = 'rest' | 'carton' | 'cards' | 'basket' | 'unit' | 'offer' | 'shown';

/** Seconds: to a carton that comes, back to what it holds, and down out of the picture. */
const COMES = 0.13;
const BACK = 0.2;
const DOWN = 0.42;
/** Seconds after which a hand that has gone down is not drawn any more. */
const AWAY = 0.03;
/** How soon hands feel that a carton has become lighter, per second. */
const FEELS = 7;
/** Which hand does it if nobody says so. */
const LEFT_HANDED: ReadonlySet<Action> = new Set<Action>(['give', 'drop']);

interface Running {
  action: Action;
  order: Order;
  work: Work;
  /** Hands that are still at it. */
  sides: Set<Side>;
  playing: Playing;
}

/** Something that is due in so many seconds. */
interface Due {
  left: number;
  moment: Moment;
  order: Order;
  of: Running;
}

/** Done to the carton or tray in both hands. */
const WITH_CARTON: ReadonlySet<Action> = new Set<Action>(['take', 'put', 'store', 'open', 'flatten', 'pour', 'sweep']);
const MONEY: ReadonlySet<Action | undefined> = new Set(['coin', 'note']);
/** Where a hand waits for a moment in case there is more to do; `beside` the open palm a little further out. */
const WAITING = { x: 0.165, beside: 0.2, y: -0.215, z: -0.47 };
/** Seconds it waits. They never leave together: the one that did the work is the last to go. */
const WAITS: Record<Side, number> = { right: 0.85, left: 0.5 };
/** For a refusal: metres per second downwards, how soon it is back, per second, and how long the empty hand is there. */
const NODS = { speed: -0.8, rate: 18, seconds: 0.3 };
/** An empty hand shows its back, all of its fingers and the thumb. Seen from the side it could as well be a foot. */
const IDLE = { fingers: [-0.1, 0.3, -1], palm: [-0.15, -1, -0.45] } as const;
/** Seconds after which a package lies in the hand as it should, wherever it came from. */
const JOINS = 0.09;
/** Seconds in which the forearms come up behind a carton that is lifted. */
const LIFTS = 0.18;

/** A package that was still on its way when its hand had to do something else. */
interface Loose {
  thing: Movable;
  from: Matrix4;
  /** Asked again in every picture: the place may move. */
  to(): Vector3;
  passed: number;
  time: number;
  /** Let go over its place, or left on its way by a hand with other work. */
  falls: boolean;
}

interface Carried {
  thing: Movable;
  inHand: Matrix4;
  order: Order;
  unit?: Unit;
  /** Where it is laid down. */
  goes?: () => Vector3;
  swing?: Swing;
  /** Let go of in the middle of a movement: in this picture it still goes with the hand. */
  isLast?: boolean;
}

/** How far something is from where it should lie in the hand, and for how long already. */
interface Apart {
  by: Vector3;
  turn: Quaternion;
  passed: number;
}

interface Kept {
  thing: Movable;
  side: Side;
  socket: Socket;
  lies: Matrix4;
  /** How it came into this hand. */
  from: Matrix4 | null;
  passed: number;
}

interface Rolling {
  moves(share: number): void;
  from: number;
  to: number;
  passed: number;
  time: number;
}

const [ONE, UP] = [new Vector3(1, 1, 1), new Vector3(0, 1, 0)];
/** Where the front of something looks. */
const headingOf = (elements: readonly number[]) => Math.atan2(elements[8] as number, elements[10] as number);

/** The same with left and right changed. A package is the same on both sides. */
function mirrored({ elements }: Matrix4): Matrix4 {
  const next = new Matrix4().fromArray(elements);
  for (const place of [1, 2, 4, 8, 12]) next.elements[place] = -(elements[place] as number);
  return next;
}
/** The middle of a hand that holds a package, as the eye sees it, and lower for each metre that a tall one stands over it. */
const HELD = new Vector3(0.215, -0.2, -0.46);
const LOWER = 0.35;
/** Metres from the eye to a hand that has a basket in it. */
const BESIDE = { ahead: 0.3, left: 0.3, down: 0.42 };
/** Beside a page that covers the left half: the back of the hand, its share of the way from the middle to the edge, and metres. */
const SHOWN = { across: 0.55, y: -0.05, z: -0.46, fingers: [-0.3, 0.86, -0.42], palm: [-0.32, -0.3, -0.9] } as const;

export function createHands({ rig, eye, drawn, shade }: HandsOptions): AllHands {
  const limbs: Record<Side, Limb> = { right: createLimb('right', rig), left: createLimb('left', rig) };
  const arms: Record<Side, Arm> = { right: createArm(rig), left: createArm(rig) };
  const grabs = createGrabs(rig);
  const base: Record<Side, Base> = { right: 'rest', left: 'rest' };
  /** 1 while a carton is in both hands, and on the way there and back in between. */
  const carries: Record<Side, number> = { right: 0, left: 0 };
  const running: Partial<Record<Side, Running>> = {};
  const due: Due[] = [];
  const loose: Loose[] = [];
  const kept = new Set<Kept>();
  const carton = { place: new Matrix4(), size: { w: 0.42, h: 0.32, d: 0.3 } as Size, isOpen: false, isTray: false, get isIn() { return base.right === 'carton'; } };
  /** Flat ones under the left arm. */
  const cards = { place: new Matrix4(), count: 0, thick: 1 };
  const overCards = createOverCards(rig);
  const holds = new Map<string, CartonHold>();
  const hold: Hold = createHold();
  const watch = { hour: 0, minute: 0 };
  const [v, way, q, turned, angles, matrix, own] = [new Vector3(), new Vector3(), new Quaternion(), new Quaternion(), new Euler(), new Matrix4(), new Matrix4()];
  let ctx: Ctx | null = null;
  let weight = 0;
  let now = 0;
  /** Something that belongs to somebody else and goes with a hand for a while. */
  const carried: Record<Side, Carried | null> = { right: null, left: null };
  const passed: Passed[] = [];
  const others = new WeakMap<Grab, Grab>();
  /** Levers and drawers on the rest of their way. */
  const rolling: Rolling[] = [];
  /** The left hand stays open in the picture. */
  let isOffering = false;
  /** The right one is looked at. */
  let isShown = false;
  /** What the simulation says is in the right hand. */
  let inHand: { product: ProductId; unit: Unit | null; grab: Grab } | null = null;
  /** It is still where the hand is going to take it from. */
  let fetching: Matrix4 | null = null;
  const apart: Record<Side, Apart> = { right: { by: new Vector3(), turn: new Quaternion(), passed: JOINS }, left: { by: new Vector3(), turn: new Quaternion(), passed: JOINS } };
  let script = 0;
  /** Metres the hands are lower than they would be. */
  const nodding: Spring = { at: 0, speed: 0 };

  /* ---------------------------------------------------------------- what they hold */

  function holdNow(): Hold {
    const { size: { w, h, d }, isOpen, isTray } = carton;
    const key = `${w} ${h} ${d} ${isOpen} ${isTray}`;
    let found = holds.get(key);
    if (!found) holds.set(key, (found = isTray ? holdTray(rig, { w, h, d }) : holdCarton(rig, { w, h, d }, isOpen)));
    return found.at(weight, hold);
  }

  function onCarton(side: Side, goal: Goal, place = carton.place): void {
    const { wrist, fingers, palm, shape } = holdNow();
    const out = side === 'right' ? 1 : -1;
    goal.socket = 'wrist';
    goal.isHeld = true;
    goal.on = place;
    goal.at.set(wrist.x * out, wrist.y, wrist.z).applyMatrix4(place);
    goal.fingers.set(fingers.x * out, fingers.y, fingers.z).transformDirection(place);
    goal.palm.set(palm.x * out, palm.y, palm.z).transformDirection(place);
    goal.shape = shape;
  }

  /** Below the edge of the picture, ready to come up. */
  function atRest(side: Side, goal: Goal): void {
    const far = 0.4;
    const edge = Math.tan((eye.fov * Math.PI) / 360) * far;
    const out = side === 'right' ? 1 : -1;
    Object.assign(goal, { isSeen: true, socket: 'pads', shape: SHAPES.loose });
    goal.at.set(out * Math.min(0.17, edge * eye.aspect * 0.5), -edge - 0.07, -far);
    idle(goal, out);
  }

  function idle({ fingers, palm }: Goal, out: number): void {
    fingers.set(IDLE.fingers[0] * out, IDLE.fingers[1], IDLE.fingers[2]);
    palm.set(IDLE.palm[0] * out, IDLE.palm[1], IDLE.palm[2]);
  }

  /** The left hand on the outermost of `count` cards, its thumb over the upper edge of as many as there were last. */
  function onCards(goal: Goal, { place, count } = cards): void {
    const { at, fingers, palm, shape } = overCards(cards.thick);
    Object.assign(goal, { socket: 'palm', shape, isHeld: true });
    goal.at.set(at.x, FLAT.d * count + at.y, at.z).applyMatrix4(place);
    goal.fingers.copy(fingers).transformDirection(place);
    goal.palm.copy(palm).transformDirection(place);
  }

  /** The left one around the handles of a basket, beside the body: out of the picture until one looks down. */
  function onHandles(goal: Goal): void {
    const { ahead, left, down } = BESIDE;
    const heading = headingOf(eye.matrixWorld.elements) + Math.PI;
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    Object.assign(goal, { socket: 'palm', shape: HOOK, isHeld: true });
    goal.at.setFromMatrixPosition(eye.matrixWorld).add(v.set(sin * ahead + cos * left, -down, cos * ahead - sin * left));
    goal.fingers.set(sin * 0.97 - cos * 0.2, -0.16, cos * 0.97 + sin * 0.2);
    goal.palm.set(0, -1, 0);
  }

  /** In front of the player, upright, its label turned a little outwards. */
  function placeOfHeld(into: Matrix4): Matrix4 {
    const { side = 0, high = 0, thing } = inHand?.grab ?? {};
    v.copy(HELD).applyMatrix4(eye.matrixWorld);
    v.y += nodding.at - LOWER * Math.max(0, (thing?.h ?? 0) - high - 0.06);
    const m = eye.matrixWorld.elements;
    const heading = headingOf(m);
    into.makeRotationFromEuler(angles.set(-0.12, heading + 0.25, -0.06, 'YXZ'));
    return into.setPosition(v.sub(way.set(side, high, 0).applyMatrix4(into)));
  }

  const bases: Record<Base, (side: Side, goal: Goal) => void> = {
    rest: atRest, carton: onCarton, cards: (_, goal) => onCards(goal), basket: (_, goal) => onHandles(goal), offer: (_, goal) => palmUp(goal),
    shown(_, goal) {
      const { across, y, z, fingers, palm: looks } = SHOWN;
      Object.assign(goal, { isSeen: true, socket: 'palm', shape: SHAPES.open });
      goal.at.set(-z * Math.tan((eye.fov * Math.PI) / 360) * eye.aspect * across, y, z);
      goal.fingers.set(...fingers);
      goal.palm.set(...looks);
    },
    unit(_, goal) {
      if (!inHand) return;
      handOn(goal, inHand.grab, placeOfHeld(matrix));
      goal.shape = inHand.grab.shape;
    },
  };

  /** Back to what it holds. */
  const home = (side: Side): Step => ({
    get takes() { return base[side] === 'rest' ? DOWN : BACK; },
    aim: (goal) => bases[base[side]](side, goal),
  });

  function compose(at: Readonly<Held>, into: Matrix4): void {
    into.compose(v.set(at.x, at.y, at.z), q.setFromEuler(angles.set(at.pitch, at.heading, at.roll, 'YXZ')), ONE);
  }

  function follow({ sim: { state }, player }: Ctx, dt: number): Record<Side, Base> {
    const { left, right } = state.player.hands;
    const at = player.carry.held;
    const found = carriedBy(state, 0);
    if (found) {
      const { w, h, d } = insideOf(found);
      Object.assign(carton.size, { w, h, d });
      Object.assign(carton, { isOpen: found.open, isTray: found.kind === 'tray' });
      const goal = weightOf(found);
      weight += (goal - weight) * (base.right === 'carton' ? 1 - Math.exp(-FEELS * dt) : 1);
    }
    cards.count = left?.kind === 'cards' ? left.count : 0;
    if (cards.count > 0) cards.thick = cards.count;
    if (found && at) compose(at, carton.place);
    if (player.carry.cards) compose(player.carry.cards, cards.place);
    // Thrown: it flies on without them.
    if (found && at && !player.carry.isBusy) return { right: 'carton', left: 'carton' };
    return { right: right?.kind === 'product' ? 'unit' : isShown ? 'shown' : 'rest', left: isOffering ? 'offer' : left?.kind === 'cards' || left?.kind === 'basket' ? left.kind : 'rest' };
  }

  /** Asked for in the picture in which it was taken, the package flies into the hand by itself. */
  function followHeld({ sim: { state }, view }: Ctx): void {
    const { right } = state.player.hands;
    const product = right?.kind === 'product' ? right.product : null;
    if (product === (inHand?.product ?? null)) return;
    const run = running.right;
    // Put back: the hand takes it all the way there.
    if (inHand?.unit && !product && run?.action === 'place') carried.right = { thing: inHand.unit, inHand: inHand.grab.inverse, order: run.order, unit: inHand.unit };
    else inHand?.unit?.remove();
    inHand = product ? { product, unit: view.goods?.unit(product, 'hand', fetching !== null) ?? null, grab: grabs.of(product) } : null;
  }

  /* ---------------------------------------------------------------- what they do */

  const palmUp = (goal: Goal) => {
    Object.assign(goal, { isSeen: true, socket: 'palm', shape: DISH });
    goal.at.set(-0.105, -0.195, -0.47);
    goal.fingers.set(0.5, 0.12, -0.86);
    goal.palm.set(0.05, 1, 0.3);
  };

  const tools: Tools = {
    eye, grabs, carton, onCarton, cards, onCards, home, palmUp,
    spot: (target) => createSpot(eye, target),
    get now() { return now; },
    grabOf({ product }, side = 'right') {
      const grab = product ? grabs.of(product) : grabs.around(SOME);
      return side === 'left' ? otherOf(grab) : grab;
    },
    go: (step) => limbs.right.go([step]),
    fetch(place) {
      fetching = place;
    },
    carry(order, how, as, side = 'right') {
      if (side === 'right') join();
      const { thing, to } = order;
      if (!thing) return;
      const isGrab = 'inverse' in how;
      const spot = isGrab ? createSpot(eye, order.target) : how.read();
      const goes = to && (as === 'lands' || !isGrab) ? { goes: wayTo(to) } : {};
      placeOf(side, 'wrist', own);
      if (isGrab) {
        carried[side] = { thing, inHand: how.inverse, order, ...goes };
        own.multiply(how.inverse);
      } else {
        // As it lies there.
        const lies = own.clone().invert();
        const one: Carried = { thing, inHand: lies.multiply(standing(spot, spot.at, own)), order, ...goes };
        carried[side] = one;
        const last = due.findLast((other) => other.order === order);
        if (as === 'hangs' && last) one.swing = createSwing(spot.at, headingOfSpot(spot), headingOfSpot(createSpot(eye, to ?? order.target)), last.left);
      }
      comes(apart[side], spot.at, own);
    },
    letGo(falls = 0, side = 'right') {
      const one = carried[side];
      if (!one) return;
      const { thing, order, unit, goes, swing } = one;
      const place = placeOfCarried(side, new Matrix4());
      if (falls > 0 && order.to) loose.push({ thing, from: place, to: wayTo(order.to), passed: 0, time: falls, falls: true });
      // Laid down, and not let go of on the way: it lies there exactly.
      else if (goes && due.some((other) => other.order === order && other.left < JOINS)) thing.moveTo(swing ? swing.place(goes(), 1, place) : place.setPosition(goes()));
      else if (!unit) return void (one.isLast = true);
      unit?.remove();
      carried[side] = null;
    },
    get isLeftFree() { return base.left === 'rest' && (!running.left || running.left.action === 'scan'); },
    passed,
    pass: (one) => void passed.push(one),
    take(one) {
      const { order, grab } = one;
      const { thing, to } = order;
      one.isTaken = true;
      if (!thing) return;
      const flying = loose.findIndex((other) => other.thing === thing);
      const place = carried.right?.thing === thing ? placeOfCarried('right', matrix) : flying >= 0 ? wayOfLoose(loose[flying] as Loose, matrix) : null;
      if (!place) return;
      if (carried.right?.thing === thing) carried.right = null;
      else loose.splice(flying, 1);
      carried.left = { thing, inHand: grab.inverse, order, ...(to && { goes: wayTo(to) }) };
      placeOf('left', 'wrist', own).multiply(grab.inverse);
      comes(apart.left, v.setFromMatrixPosition(place), own, place);
    },
    runOut(moves, from, to, time) {
      if (from !== to) rolling.push({ moves, from, to, passed: 0, time });
    },
  };

  /** The left hand does what the right one does, the other way round. */
  function otherOf(grab: Grab): Grab {
    let other = others.get(grab);
    if (!other) others.set(grab, (other = { ...grab, side: -grab.side, hand: mirrored(grab.hand), inverse: mirrored(grab.inverse) }));
    return other;
  }

  /** What is at `from` belongs at `goal` in its hand, and gets there soon. `lies`: it is turned otherwise, too. */
  function comes(one: Apart, from: Vector3, goal: Matrix4, lies?: Matrix4): void {
    one.by.copy(from).sub(way.setFromMatrixPosition(goal));
    if (lies) one.turn.setFromRotationMatrix(lies).multiply(q.setFromRotationMatrix(goal).invert());
    else one.turn.identity();
    one.passed = 0;
  }

  /** What it goes for lies in the hand now, or has to come after it. */
  function join(): void {
    if (!fetching) return;
    placeOf('right', 'wrist', own);
    const grab = inHand?.grab;
    if (grab) own.multiply(grab.inverse);
    comes(apart.right, v.setFromMatrixPosition(fetching), own);
    fetching = null;
  }

  /** Low in the picture, open: whatever comes next begins from here. */
  const waiting = (side: Side, seconds = WAITS[side]): Step => ({
    takes: 0.2,
    get lasts() { return base[side] === 'rest' ? seconds : 0; },
    aim(goal) {
      const out = side === 'right' ? 1 : -1;
      const { x, beside, y, z } = WAITING;
      Object.assign(goal, { isSeen: true, socket: 'pads', shape: SHAPES.loose });
      goal.at.set((isOffering ? beside : x) * out, y + nodding.at, z);
      idle(goal, out);
    },
  });

  /** Back to what it holds. With nothing in it, it waits a little before it goes. */
  function toHome(side: Side, run: Running | null): Step[] {
    const steps = run?.work.leaves === side || run?.work.leaves === 'both' ? [home(side)] : [waiting(side), home(side)];
    if (run) (steps[0] as Step).begins = () => leave(side, run);
    return steps;
  }

  function leave(side: Side, run: Running): void {
    run.sides.delete(side);
    if (running[side] === run) delete running[side];
    if (run.sides.size === 0) run.work.ends?.();
  }

  const headingOfSpot = ({ out }: Spot) => Math.atan2(out.x, out.z);
  const wayTo = (target: Target) => {
    const spot = createSpot(eye, target);
    return () => spot.read().at;
  };
  const [palm, hollow] = [new Matrix4(), new Vector3()];
  const intoPalm = () => hollow.setFromMatrixPosition(placeOf('left', 'palm', palm));

  /** The hand has something else to do: what it still had flies on to where it should have gone. */
  function release(side: Side, order?: Order): void {
    if (side === 'right') join();
    const one = carried[side];
    if (!one) return;
    if (one.unit) return tools.letGo(0, side);
    const { thing, order: of } = one;
    const { to } = of;
    const last = due.findLast((other) => other.order === of);
    // Money without a place to go to belongs into the other hand.
    const goes = to ? wayTo(to) : MONEY.has(last?.of.action) ? intoPalm : null;
    if (of !== order && goes && last) loose.push({ thing, from: placeOfCarried(side, new Matrix4()), to: goes, passed: 0, time: Math.max(0.02, last.left), falls: false });
    carried[side] = null;
  }

  /** The right hand never waits: what the left one has not taken by now flies on by itself. */
  function passOn(): void {
    for (let i = passed.length - 1; i >= 0; i--) {
      const { order, passes, lands, isTaken } = passed[i] as Passed;
      if (now < passes || (isTaken && now < lands)) continue;
      if (!isTaken && carried.right?.order === order) release('right');
      passed.splice(i, 1);
    }
  }

  function roll(dt: number): void {
    for (const one of rolling) {
      one.passed += dt;
      const t = Math.min(1, one.passed / one.time);
      one.moves(one.from + (one.to - one.from) * t * (2 - t));
    }
    for (let i = rolling.length - 1; i >= 0; i--) if ((rolling[i] as Rolling).passed >= (rolling[i] as Rolling).time) rolling.splice(i, 1);
  }

  const nothing = (action: Action): Playing => ({ action, isOn: false, stop: () => undefined });

  function isPossible(action: Action, { target }: Order): boolean {
    if (!WITH_CARTON.has(action) || (target && (action === 'open' || action === 'flatten'))) return true;
    // One that is being put down is not in the state any more.
    return base.right === 'carton' || (ctx !== null && carriedBy(ctx.sim.state, 0) !== null);
  }

  function play(action: Action, given: Order = {}): Playing {
    if (!ctx) return nothing(action);
    // A stamp goes back to where it stood.
    const order = action === 'stamp' ? { to: given.target, ...given } : given;
    const hand = order.hand ?? (LEFT_HANDED.has(action) ? 'left' : 'right');
    const before = running[hand];
    if (before?.action === action && before.work.again?.(order)) {
      expect(before, order);
      return before.playing;
    }
    if (hand === 'right') release('right', order);
    // Without a carton there is nothing to put down; what hangs on the moments comes all the same.
    const work = isPossible(action, order) ? makers[action](tools, order, hand) : { steps: {} };
    const sides = SIDES.filter((side) => work.steps[side]);
    // What it takes over from the right one goes on into the bag, whatever comes after it.
    if (sides.includes('left') && action !== 'scan') release('left', order);
    const run: Running = {
      action, order, work, sides: new Set(sides),
      playing: {
        action,
        get isOn() { return run.sides.size > 0; },
        stop() {
          for (let i = due.length - 1; i >= 0; i--) if (due[i]?.of === run) due.splice(i, 1);
          finish(run);
        },
      },
    };
    for (const side of sides) {
      const other = running[side];
      if (other) leave(side, other);
      running[side] = run;
      const steps = work.steps[side] as Step[];
      limbs[side].go(work.isOver ? steps : [...steps, ...toHome(side, run)]);
    }
    expect(run, order);
    return run.playing;
  }

  function expect(run: Running, order: Order): void {
    const share = run.action === 'scan' ? hurry(order.quick) : 1;
    for (const [moment, milliseconds] of Object.entries(MOMENTS[run.action])) due.push({ left: (milliseconds / 1000) * share, moment: moment as Moment, order, of: run });
  }

  function finish(run: Running): void {
    for (let i = passed.length - 1; i >= 0; i--) if (passed[i]?.order === run.order) passed.splice(i, 1);
    for (const side of run.sides) {
      tools.letGo(0, side);
      carried[side] = null;
      limbs[side].go(toHome(side, null));
      leave(side, run);
    }
  }

  function goOn(dt: number): void {
    const runs = new Set(Object.values(running));
    let isLeaning = false;
    roll(dt);
    for (const run of runs) {
      run.work.frame?.(dt);
      if (run.work.isOver?.()) finish(run);
      else if (run.work.leans) isLeaning = true;
    }
    ctx?.player.carry.lean(isLeaning);
  }

  /** In the order in which they come, and at the end, when the hands are where they should be then. */
  function tellMoments(dt: number): void {
    for (const one of due) one.left -= dt;
    if (!due.some(({ left }) => left <= 1e-6)) return;
    const come = due.filter(({ left }) => left <= 1e-6).toSorted((a, b) => a.left - b.left);
    for (const one of come) due.splice(due.indexOf(one), 1);
    for (const { order, moment } of come) order.at?.(moment);
  }

  /* ---------------------------------------------------------------- in the picture */

  /** Hand and part of a hand in the world. The left one is worked out as a right one, so it is mirrored back. */
  function placeOf(side: Side, socket: Socket, into: Matrix4): Matrix4 {
    const { wrist, hand, shape, depth } = limbs[side];
    socketOf(rig, socket, shape, v).applyQuaternion(hand).add(wrist).multiplyScalar(depth);
    q.copy(hand);
    if (side === 'left') {
      v.x *= -1;
      q.set(q.x, -q.y, -q.z, q.w);
    }
    return into.compose(v, q, ONE).premultiply(eye.matrixWorld);
  }

  function keep(thing: Movable, side: Side, socket: Socket, lies = new Matrix4()): () => void {
    const { place } = thing;
    const from = place ? placeOf(side, socket, new Matrix4()).invert().multiply(place) : null;
    const one: Kept = { thing, side, socket, lies: lies.clone(), from, passed: 0 };
    kept.add(one);
    // Whoever brought it may only be about to open their fingers.
    for (const other of SIDES) if (carried[other]?.thing === thing) carried[other] = null;
    return () => void kept.delete(one);
  }

  /** What goes with this hand, `dt` seconds after the last picture. */
  function placeOfCarried(side: Side, into: Matrix4, dt = 0): Matrix4 {
    placeOf(side, 'wrist', into);
    const one = carried[side];
    const lies = one?.inHand ?? (side === 'right' ? inHand?.grab.inverse : undefined);
    if (lies) into.multiply(lies);
    const { by, turn, passed: since } = apart[side];
    if (since < JOINS) {
      const rest = (1 - since / JOINS) ** 2;
      v.setFromMatrixPosition(into).addScaledVector(by, rest);
      if (turn.w !== 1) into.makeRotationFromQuaternion(q.setFromRotationMatrix(into).premultiply(turned.identity().slerp(turn, rest)));
      into.setPosition(v);
    }
    // To a place that is further away than an arm is long it goes the last bit by itself, along the line of sight.
    const { goes, order, swing } = one ?? {};
    const last = goes && due.findLast((other) => other.order === order);
    const share = last ? Math.min(1, Math.max(0, 1 - (last.left - dt) / JOINS)) : 0;
    v.setFromMatrixPosition(into);
    if (last) v.lerp(goes(), share);
    return swing ? swing.place(v, share, into) : into.setPosition(v);
  }

  function moveCarried(side: Side, dt: number): void {
    apart[side].passed += dt;
    const one = carried[side];
    if (!one && side === 'left') return;
    placeOfCarried(side, own, dt);
    if (one?.swing) {
      one.swing.follow(v.setFromMatrixPosition(own), dt);
      placeOfCarried(side, own, dt);
    }
    one?.thing.moveTo(own);
    if (one?.isLast) carried[side] = null;
    if (side === 'right' && inHand?.unit && inHand.unit !== one?.thing) inHand.unit.moveTo(fetching ?? own);
  }

  /** Where it is on its way. */
  function wayOfLoose({ from, to, passed: since, time, falls }: Loose, into: Matrix4): Matrix4 {
    const t = Math.min(1, since / time);
    // Asked before anything else: where a palm is, is worked out in the same vector.
    const goal = to();
    v.setFromMatrixPosition(from).lerp(goal, falls ? t * t : t);
    if (!falls) v.y += 0.08 * 4 * t * (1 - t);
    into.copy(from);
    // What falls comes to stand upright.
    if (falls) into.makeRotationFromQuaternion(q.setFromRotationMatrix(from).slerp(turned.setFromAxisAngle(UP, headingOf(from.elements)), t));
    return into.setPosition(v);
  }

  function movePackages(dt: number): void {
    for (const one of kept) {
      const { thing, side, socket, lies, from } = one;
      placeOf(side, socket, matrix);
      one.passed += dt;
      const t = Math.min(1, one.passed / JOINS);
      if (from && t < 1) {
        const turn = turned.setFromRotationMatrix(from).slerp(q.setFromRotationMatrix(lies), t);
        matrix.multiply(own.makeRotationFromQuaternion(turn).setPosition(v.setFromMatrixPosition(from).lerp(way.setFromMatrixPosition(lies), t)));
      } else {
        matrix.multiply(lies);
      }
      thing.moveTo(matrix);
    }
    for (const side of SIDES) moveCarried(side, dt);
    for (let i = loose.length - 1; i >= 0; i--) {
      const one = loose[i] as Loose;
      one.passed += dt;
      one.thing.moveTo(wayOfLoose(one, matrix));
      if (one.passed >= one.time) loose.splice(i, 1);
    }
  }

  function drawArm(side: Side, dt: number): void {
    const both = base.right === 'carton' ? 1 : 0;
    carries[side] += Math.max(-dt / LIFTS, Math.min(dt / LIFTS, both - carries[side]));
    const [limb, arm] = [limbs[side], arms[side]];
    const isAway = base[side] === 'rest' && !running[side] && limb.rested > AWAY;
    drawn.show(side, !isAway);
    if (isAway) return;
    arm.wrist.copy(limb.wrist);
    arm.hand.copy(limb.hand);
    arm.follow(eye, limb.rise, carries[side]);
    rig.pose(arm, limb.shape, watch);
    drawn.write(side, rig.matrices, eye, limb);
    // One that is on its way is drawn nearer than it is, and has let go.
    shade.touch(side, eye, arm.wrist, base[side] === 'carton' ? 1 - limb.over : 0);
  }

  function settle(): void {
    due.length = loose.length = passed.length = 0;
    for (const side of SIDES) {
      tools.letGo(0, side);
      carried[side] = null;
    }
    for (const run of new Set(Object.values(running))) run.work.ends?.();
    roll(Infinity);
    fetching = null;
    for (const side of SIDES) {
      delete running[side];
      limbs[side].go([home(side)]);
      limbs[side].settle();
    }
  }

  const offer: Hands = {
    play, keep, placeOf, settle,
    offer: (isOn) => void (isOffering = isOn),
    show: (isOn) => void (isShown = isOn),
    nod() {
      nodding.speed = NODS.speed;
      if (base.right === 'rest' && !running.right) limbs.right.go([{ ...waiting('right', NODS.seconds), takes: 0.12, lasts: NODS.seconds }, home('right')]);
    },
    doing: (side) => running[side]?.action ?? null,
    get script() { return script; },
    get triangles() { return drawn.triangles; },
  };

  return {
    offer, rig, limbs, arms,
    reset() {
      inHand?.unit?.remove();
      inHand = null;
      base.right = base.left = 'rest';
      // Another shop, and everything in it is new.
      kept.clear();
      for (const side of SIDES) delete running[side];
      rolling.length = 0;
      isOffering = isShown = false;
      settle();
    },
    frame(given, dt) {
      const began = performance.now();
      ctx = given;
      const { time } = ctx.sim.state.clock;
      // Worn on the inside of the arm's line: three o'clock points to the fingers.
      watch.hour = ((time / HOUR / 12) % 1) * 2 * Math.PI - Math.PI / 2;
      watch.minute = ((time / HOUR) % 1) * 2 * Math.PI - Math.PI / 2;
      now += dt;
      towards(nodding, 0, NODS.rate, dt);
      const next = follow(ctx, dt);
      followHeld(ctx);
      const isThrown = base.right === 'carton' && next.right === 'rest' && ctx.player.carry.isBusy;
      goOn(dt);
      shade.on(next.right === 'carton' ? carton : null);
      for (const side of SIDES) {
        const wasShown = base[side] === 'shown';
        if (next[side] !== base[side]) {
          const isCarton = next[side] === 'carton';
          base[side] = next[side];
          if (!running[side]) limbs[side].go(isThrown ? [throws(side), home(side)] : isCarton ? [{ ...home(side), takes: COMES }] : [home(side)]);
        }
        limbs[side].frame(eye, dt);
        // The game stands still: then it has no time to come and go in.
        if ((wasShown || base[side] === 'shown') && given.paused && !running[side]) limbs[side].settle();
        drawArm(side, dt);
      }
      passOn();
      movePackages(dt);
      tellMoments(dt);
      script = performance.now() - began;
    },
  };

  /** The hands go on after it for a moment, open. */
  function throws(side: Side): Step {
    const out = side === 'right' ? 1 : -1;
    return {
      takes: 0.14, lasts: 0.13, shapes: 0.08,
      aim(goal) {
        Object.assign(goal, { isSeen: true, socket: 'palm', shape: SHAPES.open });
        goal.at.set(0.24 * out, -0.2, -0.62);
        goal.fingers.set(-0.1 * out, 0.35, -1);
        goal.palm.set(-0.7 * out, 0.2, -0.4);
      },
    };
  }
}
