/**
 * The player's two hands: what they hold, what they are doing, and the way between. Between two pieces of work a hand
 * goes back to what it holds, or down out of the picture. One press after the other may come at any time: whatever a
 * hand was doing, it sets off from where it is.
 */
import { Euler, Matrix4, Quaternion, Vector3, type PerspectiveCamera } from 'three';
import type { Ctx } from '../../app';
import { weightOf } from '../../game/carry/spot';
import { HOUR } from '../../shared/calendar';
import type { ProductId } from '../../data/types';
import { insideOf, roomIn } from '../../sim/state/shop';
import { carriedBy } from '../../sim/systems/cartons';
import type { Unit } from '../goods/types';
import { createArm, type Arm } from './arm';
import type { Drawn } from './draw';
import { createGrabs, handOn, type Grab } from './grab';
import { socketOf, type Socket } from './grip';
import { createHold, holdCarton, holdTray, type CartonHold, type Hold, type Size } from './hold';
import { createLimb, type Goal, type Limb, type Step } from './limb';
import { SIDES, type Side } from './pack';
import type { Rig } from './rig';
import type { Shade } from './shade';
import { but, SHAPES } from './shape';
import { MOMENTS, type Action, type Moment } from './timing';
import type { Hands, Movable, Order, Playing, Target } from './types';
import { makers } from './work/list';
import { DISH } from './work/till';
import { createSpot, SOME, standing, type Tools, type Work } from './work/work';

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
}

/** What a hand does when it has nothing to do. */
type Base = 'rest' | 'carton' | 'cards' | 'unit';

/** Seconds: to a carton that comes, back to what it holds, and down out of the picture. */
const COMES = 0.13;
const BACK = 0.2;
const DOWN = 0.3;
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
/** Where a hand waits for a moment in case there is more to do, and how long. */
const WAITING = { x: 0.15, y: -0.235, z: -0.5, seconds: 0.5 };
/** Seconds after which a package lies in the hand as it should, wherever it came from. */
const JOINS = 0.09;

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

const [ONE, UP] = [new Vector3(1, 1, 1), new Vector3(0, 1, 0)];
/** Where the front of something looks. */
const headingOf = (elements: readonly number[]) => Math.atan2(elements[8] as number, elements[10] as number);
/** Between the shoulders and the eyes the left hip is here: ahead, to the left, down. The hand lies on the cardboard there. */
const HIP = { ahead: 0.27, left: 0.36, down: 0.62 };
/** The middle of a hand that holds a package, as the eye sees it, and lower for each metre that a tall one stands over it. */
const HELD = new Vector3(0.215, -0.2, -0.46);
const LOWER = 0.35;
const OVER_CARDS = but(SHAPES.flat, { index: [-3, 14, 18, 10], middle: [0, 16, 18, 10], ring: [2, 18, 20, 12], little: [6, 20, 20, 12], thumb: [4, -18, 2, 6, 8] });

export function createHands({ rig, eye, drawn, shade }: HandsOptions): AllHands {
  const limbs: Record<Side, Limb> = { right: createLimb('right', rig), left: createLimb('left', rig) };
  const arms: Record<Side, Arm> = { right: createArm(rig), left: createArm(rig) };
  const grabs = createGrabs(rig);
  const base: Record<Side, Base> = { right: 'rest', left: 'rest' };
  const running: Partial<Record<Side, Running>> = {};
  const due: Due[] = [];
  const loose: Loose[] = [];
  const kept = new Set<{ thing: Movable; side: Side; socket: Socket; lies: Matrix4 }>();
  const carton = { place: new Matrix4(), size: { w: 0.42, h: 0.32, d: 0.3 } as Size, isOpen: false, isTray: false };
  const holds = new Map<string, CartonHold>();
  const hold: Hold = createHold();
  const watch = { hour: 0, minute: 0 };
  const [v, way, q, turned, angles, matrix, own] = [new Vector3(), new Vector3(), new Quaternion(), new Quaternion(), new Euler(), new Matrix4(), new Matrix4()];
  let ctx: Ctx | null = null;
  let weight = 0;
  /** A package that belongs to somebody else and goes with the right hand for a while. */
  let carried: { thing: Movable; inHand: Matrix4; order: Order; unit?: Unit } | null = null;
  /** What the simulation says is in the right hand. */
  let inHand: { product: ProductId; unit: Unit | null; grab: Grab } | null = null;
  /** It is still where the hand is going to take it from. */
  let fetching: Matrix4 | null = null;
  /** How far it is from where it should lie in the hand, and for how long already. */
  const apart = { by: new Vector3(), passed: JOINS };
  let script = 0;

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
    goal.fingers.set(-0.25 * out, 0.35, -1);
    goal.palm.set(-0.45 * out, -1, -0.2);
  }

  /** The flat of the left hand on the cardboard under its arm. */
  function onCards(goal: Goal): void {
    const m = eye.matrixWorld.elements;
    const heading = Math.atan2(-(m[8] as number), -(m[10] as number));
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    const { ahead, left, down } = HIP;
    Object.assign(goal, { socket: 'palm', shape: OVER_CARDS, isHeld: true });
    goal.at.set(eye.position.x + sin * ahead + cos * left, eye.position.y - down, eye.position.z + cos * ahead - sin * left);
    goal.fingers.set(sin * 0.86, -0.5, cos * 0.86);
    goal.palm.set(-cos, -0.12, sin);
  }

  /** In front of the player, upright, its label turned a little outwards. */
  function placeOfHeld(into: Matrix4): Matrix4 {
    const { side = 0, high = 0, thing } = inHand?.grab ?? {};
    v.copy(HELD).applyMatrix4(eye.matrixWorld);
    v.y -= LOWER * Math.max(0, (thing?.h ?? 0) - high - 0.06);
    const m = eye.matrixWorld.elements;
    const heading = headingOf(m);
    into.makeRotationFromEuler(angles.set(-0.12, heading + 0.25, -0.06, 'YXZ'));
    return into.setPosition(v.sub(way.set(side, high, 0).applyMatrix4(into)));
  }

  const bases: Record<Base, (side: Side, goal: Goal) => void> = {
    rest: atRest, carton: onCarton, cards: (_, goal) => onCards(goal),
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

  function follow({ sim: { state }, player }: Ctx, dt: number): Record<Side, Base> {
    const { left, right } = state.player.hands;
    const at = player.carry.held;
    const found = carriedBy(state, 0);
    if (found) {
      const { w, h, d } = insideOf(found);
      Object.assign(carton.size, { w, h, d });
      Object.assign(carton, { isOpen: found.open, isTray: found.kind === 'tray' });
      const goal = weightOf(found, roomIn(found));
      weight += (goal - weight) * (base.right === 'carton' ? 1 - Math.exp(-FEELS * dt) : 1);
    }
    if (at && found) carton.place.compose(v.set(at.x, at.y, at.z), q.setFromEuler(angles.set(at.pitch, at.heading, at.roll, 'YXZ')), ONE);
    // Thrown: it flies on without them.
    if (found && at && !player.carry.isBusy) return { right: 'carton', left: 'carton' };
    return { right: right?.kind === 'product' ? 'unit' : 'rest', left: left?.kind === 'cards' ? 'cards' : 'rest' };
  }

  /** Asked for in the picture in which it was taken, the package flies into the hand by itself. */
  function followHeld({ sim: { state }, view }: Ctx): void {
    const { right } = state.player.hands;
    const product = right?.kind === 'product' ? right.product : null;
    if (product === (inHand?.product ?? null)) return;
    const run = running.right;
    // Put back: the hand takes it all the way there.
    if (inHand?.unit && !product && run?.action === 'place') carried = { thing: inHand.unit, inHand: inHand.grab.inverse, order: run.order, unit: inHand.unit };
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
    eye, grabs, carton, onCarton, home, palmUp,
    spot: (target) => createSpot(eye, target),
    grabOf(order) {
      const product = order.product;
      return product ? grabs.of(product) : grabs.around(SOME);
    },
    go: (step) => limbs.right.go([step]),
    fetch(place) {
      fetching = place;
    },
    carry(order, how) {
      join();
      if (!order.thing) return;
      const lies = 'inverse' in how ? how.inverse : placeOf('right', 'wrist', new Matrix4()).invert().multiply(standing(how, how.at, matrix));
      carried = { thing: order.thing, inHand: lies, order };
    },
    letGo(falls = 0) {
      if (!carried) return;
      const { thing, inHand: lies, order: { to }, unit } = carried;
      if (falls > 0 && to) loose.push({ thing, from: placeOf('right', 'wrist', new Matrix4()).multiply(lies), to: wayTo(to), passed: 0, time: falls, falls: true });
      unit?.remove();
      carried = null;
    },
  };

  /** What it goes for lies in the hand now, or has to come after it. */
  function join(): void {
    if (!fetching) return;
    placeOf('right', 'wrist', own);
    const grab = inHand?.grab;
    if (grab) own.multiply(grab.inverse);
    apart.by.setFromMatrixPosition(fetching).sub(v.setFromMatrixPosition(own));
    apart.passed = 0;
    fetching = null;
  }

  /** Low in the picture, open: whatever comes next begins from here. */
  const waiting = (side: Side): Step => ({
    takes: 0.2,
    get lasts() { return base[side] === 'rest' ? WAITING.seconds : 0; },
    aim(goal) {
      const out = side === 'right' ? 1 : -1;
      const { x, y, z } = WAITING;
      Object.assign(goal, { isSeen: true, socket: 'pads', shape: SHAPES.loose });
      goal.at.set(x * out, y, z);
      goal.fingers.set(-0.3 * out, 0.12, -1);
      goal.palm.set(-0.5 * out, -1, -0.1);
    },
  });

  /** Back to what it holds. With nothing in it, it waits a little before it goes. */
  function toHome(side: Side, run: Running | null): Step[] {
    const first = waiting(side);
    if (run) first.begins = () => leave(side, run);
    return [first, home(side)];
  }

  function leave(side: Side, run: Running): void {
    run.sides.delete(side);
    if (running[side] === run) delete running[side];
    if (run.sides.size === 0) run.work.ends?.();
  }

  const wayTo = (target: Target) => {
    const spot = createSpot(eye, target);
    return () => spot.read().at;
  };
  const [palm, hollow] = [new Matrix4(), new Vector3()];
  const intoPalm = () => hollow.setFromMatrixPosition(placeOf('left', 'palm', palm));

  /** The hand has something else to do: what it still had flies on to where it should have gone. */
  function release(order?: Order): void {
    join();
    if (!carried) return;
    if (carried.unit) return tools.letGo();
    const { thing, inHand: lies, order: of } = carried;
    const { to } = of;
    const last = due.findLast((one) => one.order === of);
    // Money without a place to go to belongs into the other hand.
    const goes = to ? wayTo(to) : MONEY.has(last?.of.action) ? intoPalm : null;
    if (of !== order && goes && last) loose.push({ thing, from: placeOf('right', 'wrist', new Matrix4()).multiply(lies), to: goes, passed: 0, time: Math.max(0.02, last.left), falls: false });
    carried = null;
  }

  const nothing = (action: Action): Playing => ({ action, isOn: false, stop: () => undefined });

  function isPossible(action: Action, { target }: Order): boolean {
    if (!WITH_CARTON.has(action) || (target && (action === 'open' || action === 'flatten'))) return true;
    // One that is being put down is not in the state any more.
    return base.right === 'carton' || (ctx !== null && carriedBy(ctx.sim.state, 0) !== null);
  }

  function play(action: Action, order: Order = {}): Playing {
    if (!ctx) return nothing(action);
    const hand = order.hand ?? (LEFT_HANDED.has(action) ? 'left' : 'right');
    const before = running[hand];
    if (before?.action === action && before.work.again?.(order)) {
      expect(before, order);
      return before.playing;
    }
    // Only `give` and `drop` leave the right hand alone.
    if (hand === 'right') release(order);
    // Without a carton there is nothing to put down; what hangs on the moments comes all the same.
    const work = isPossible(action, order) ? makers[action](tools, order, hand) : { steps: {} };
    const sides = SIDES.filter((side) => work.steps[side]);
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
    for (const [moment, milliseconds] of Object.entries(MOMENTS[run.action])) due.push({ left: milliseconds / 1000, moment: moment as Moment, order, of: run });
  }

  function finish(run: Running): void {
    if (run.sides.has('right')) tools.letGo();
    for (const side of run.sides) {
      limbs[side].go(toHome(side, null));
      leave(side, run);
    }
  }

  function goOn(dt: number): void {
    const runs = new Set(Object.values(running));
    let isLeaning = false;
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
    const now = due.filter(({ left }) => left <= 1e-6).toSorted((a, b) => a.left - b.left);
    for (const one of now) due.splice(due.indexOf(one), 1);
    for (const { order, moment } of now) order.at?.(moment);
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
    const one = { thing, side, socket, lies: lies.clone() };
    kept.add(one);
    return () => void kept.delete(one);
  }

  function movePackages(dt: number): void {
    for (const { thing, side, socket, lies } of kept) thing.moveTo(placeOf(side, socket, matrix).multiply(lies));
    placeOf('right', 'wrist', own);
    const lies = carried?.inHand ?? inHand?.grab.inverse;
    if (lies) own.multiply(lies);
    if (apart.passed < JOINS) {
      apart.passed += dt;
      const rest = Math.max(0, 1 - apart.passed / JOINS) ** 2;
      own.setPosition(v.setFromMatrixPosition(own).addScaledVector(apart.by, rest));
    }
    if (carried) carried.thing.moveTo(own);
    if (inHand?.unit && inHand.unit !== carried?.thing) inHand.unit.moveTo(fetching ?? own);
    for (let i = loose.length - 1; i >= 0; i--) {
      const one = loose[i] as Loose;
      one.passed += dt;
      const t = Math.min(1, one.passed / one.time);
      v.setFromMatrixPosition(one.from).lerp(one.to(), one.falls ? t * t : t);
      if (!one.falls) v.y += 0.08 * 4 * t * (1 - t);
      // What falls comes to stand upright.
      matrix.copy(one.from);
      if (one.falls) matrix.makeRotationFromQuaternion(q.setFromRotationMatrix(one.from).slerp(turned.setFromAxisAngle(UP, headingOf(one.from.elements)), t));
      one.thing.moveTo(matrix.setPosition(v));
      if (t === 1) loose.splice(i, 1);
    }
  }

  function drawArm(side: Side): void {
    const [limb, arm] = [limbs[side], arms[side]];
    const isAway = base[side] === 'rest' && !running[side] && limb.rested > AWAY;
    drawn.show(side, !isAway);
    if (isAway) return;
    arm.wrist.copy(limb.wrist);
    arm.hand.copy(limb.hand);
    arm.follow(eye, limb.rise);
    rig.pose(arm, limb.shape, watch);
    drawn.write(side, rig.matrices, eye, limb);
    // One that is on its way is drawn nearer than it is, and has let go.
    shade.touch(side, eye, arm.wrist, base[side] === 'carton' ? 1 - limb.over : 0);
  }

  function settle(): void {
    due.length = loose.length = 0;
    tools.letGo();
    fetching = null;
    for (const side of SIDES) {
      delete running[side];
      limbs[side].go([home(side)]);
      limbs[side].settle();
    }
  }

  const offer: Hands = {
    play, keep, placeOf, settle,
    doing: (side) => running[side]?.action ?? null,
    get script() { return script; },
    get triangles() { return drawn.triangles; },
  };

  return {
    offer, rig, limbs,
    reset() {
      inHand?.unit?.remove();
      inHand = null;
      base.right = base.left = 'rest';
      // Another shop, and everything in it is new.
      kept.clear();
      settle();
    },
    frame(given, dt) {
      const began = performance.now();
      ctx = given;
      const { time } = ctx.sim.state.clock;
      // Worn on the inside of the arm's line: three o'clock points to the fingers.
      watch.hour = ((time / HOUR / 12) % 1) * 2 * Math.PI - Math.PI / 2;
      watch.minute = ((time / HOUR) % 1) * 2 * Math.PI - Math.PI / 2;
      const next = follow(ctx, dt);
      followHeld(ctx);
      const isThrown = base.right === 'carton' && next.right === 'rest' && ctx.player.carry.isBusy;
      goOn(dt);
      shade.on(next.right === 'carton' ? carton : null);
      for (const side of SIDES) {
        if (next[side] !== base[side]) {
          const comes = next[side] === 'carton';
          base[side] = next[side];
          if (!running[side]) limbs[side].go(isThrown ? [throws(side), home(side)] : comes ? [{ ...home(side), takes: COMES }] : [home(side)]);
        }
        limbs[side].frame(eye, dt);
        drawArm(side);
      }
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
