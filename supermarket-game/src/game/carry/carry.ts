/**
 * What is in the hands: low in front of the body, so that one sees over it, a little behind every turn, heavier or
 * lighter. It comes into the hands in one movement that begins in the picture of the press. The way down to the floor or
 * into a rack belongs to the goods (src/render/goods); only a throw is flown here, and put down where it lands.
 */
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { Ctx } from '../../app';
import { economy } from '../../data/economy';
import { turnBetween } from '../../shared/heading';
import { insideOf, type Carton } from '../../sim/state/shop';
import { operatedBy } from '../../sim/state/tills';
import { carriedBy } from '../../sim/systems/cartons';
import type { ReasonCode } from '../../sim/types';
import { FOLD } from '../../render/goods/pace';
import { follow, part, type Spring } from '../camera/spring';
import type { Spot3 } from '../interact/things';
import { contactOf, solidsNear, type Contact } from '../move/solids';
import { partly } from '../player';
import { weightOf, type Spot } from './spot';
import { airTime, RISE, tossTo } from './toss';

/** A place in the air with every way to turn. Radians. */
export interface Held extends Spot3 {
  heading: number;
  pitch: number;
  roll: number;
}

export interface Carry {
  /** Where the carton would stand if it was put down now, or why it cannot. null with nothing to put down. */
  readonly spot: Spot | ReasonCode | null;
  /** It was thrown and is still in the air. */
  readonly isBusy: boolean;
  /** A throw touches the ground at this very moment. Whoever hears of `carton.put` then knows that it has come all the way. */
  readonly isLanding: boolean;
  /** Where the carton, tray or cardboard is now. null: the hands are empty. */
  readonly held: Readonly<Held> | null;
  /** Where the lowest of the flat cartons under the arm is, whatever else is carried. null: there are none. */
  readonly cards: Readonly<Held> | null;
  /** Seconds that are left of a movement into or out of the hands. */
  readonly moving: number;
  /** The empty carton in the hands is folded right now and leaves them in the same movement, with so many flat ones in all. null: it does not. */
  readonly letsGo: number | null;
  /** Folds the empty carton in the hands and lets it go with all those under the arm: into that cage, or at the kerb. */
  letGoOfAll(cage?: number): void;
  /** Lets it go there. `land` gives the command and says whether it was obeyed; if not, it comes back. */
  toss(spot: Spot, land: () => boolean): void;
  /** 0 to 1: how far one has wound up for a throw. null: not at all. */
  windUp(share: number | null): void;
  /** It is tipped towards what is before it, for as long as somebody pours out of it. */
  lean(isLeaning: boolean): void;
  /** Where a throw of this strength would land, or why there is no place. */
  tossTo(share: number): Spot | ReasonCode;
}

/** For whoever moves the player. */
export interface CarryParts extends Carry {
  readonly wound: number | null;
  /** How heavy it is, from 0 to 1. Cardboard and empty hands are nothing. */
  readonly load: number;
  /** Something comes into the hands from there; the carton they have just set down from wherever it is by now. */
  receive(from: Held, carton?: number): void;
  /** What was asked for is not possible: whatever is held gives way a little, and is back at once. */
  nod(): void;
  /** That carton is on its way out of the hands to there, for so many seconds. The goods show it. */
  leave(carton: number, to: Held, seconds: number): void;
  /** The same as `cards`, for the goods: worked out by `frame`. `false` while nobody may see them. */
  readonly underArm: Matrix4 | null | false;
  /** Another world. */
  reset(): void;
  aimAt(spot: Spot | ReasonCode | null): void;
  /** `hands`: where the eyes are, where the view goes, and how much the steps lift the head. */
  frame(ctx: Ctx, dt: number, hands: Hands): Matrix4 | null;
}

export interface Hands {
  eye: Spot3;
  heading: number;
  pitch: number;
  bob: number;
  /** Metres per second on foot. */
  speed: number;
}

/** Seconds a carton still stands there after the press: hands have to be at it first. */
export const WAITS = 0.08;
/** Metres from the eye to its middle. */
const AHEAD = 0.5;
/**
 * How far below the middle of the picture its upper front edge is seen, in radians: looking straight ahead only the edge
 * and the tips of the thumbs show; looking down, where one wants to put it down, it still leaves the middle free.
 */
const BELOW = { level: 0.375, down: 0.24 };
/** Arms are no longer than this: metres from the eye down to its upper edge. */
const ARMS = { least: 0.24, most: 0.76 };
/** Looking down one takes it nearer to the body, by so many metres. */
const PULLED = 0.3;
/** Nearer to the body it does not come, however close the shelf is. */
const LEAST = 0.2;
/** Part of a turn by which it lags behind, the most of it, and how soon it is there again, per second: nothing at all, and a full carton of jars. */
const LAG = { light: 0.2, heavy: 0.6 };
const MOST = 0.18;
const CATCHES_UP = { light: 21, heavy: 11 };
/** Seconds into the hands for something light; heavy things take longer. */
const COMES = 0.17;
const HEAVY = 0.14;
/** While one pours: metres ahead and up, and radians. */
const LEANS = { ahead: 0.05, up: 0.025, pitch: -0.17 };
/**
 * What it does in the hands when it arrives, in metres per second: a heavy one gives way and comes back slowly, a light one
 * comes up higher than one wanted.
 */
const SAGS = { light: 0.22, heavy: -0.95 };
const RIGHTS_ITSELF = { light: 17, heavy: 10 };
/** Metres by which the arms hang lower under it; and more in the first step, for each metre per second one gets faster. */
const HANGS = { light: 0, heavy: 0.075 };
const DRAGS = { light: 0, heavy: 0.17 };
/** A refusal, in metres per second: between one and two centimetres down. */
const NODS = { light: -0.75, heavy: -0.45 };
/** How much the knees feel of it when it arrives. */
const KNEES = 0.7;
/**
 * Flat cardboard under the left arm: out of the picture until one looks down. Its lower edge stands away from the hip, so
 * that one then sees the print and not only a line.
 */
const CARDS = { ahead: 0.2, left: 0.4, down: 0.8, pitch: 0.7 };
/**
 * With something in both hands, with both of them at work behind a counter or at the opera glasses, the elbow presses it
 * against the ribs, further back and lower: whoever looks at their feet sees a corner of it, and nothing of it ahead. How
 * soon it is there, per second: with the glasses it has to be gone before the house is dark.
 */
const TUCKED = { ahead: -0.33, left: 0.3, down: 0.95, pitch: 1.3 };
const TUCKS = 9;
/** The same share while the last one is folded and all of them are about to go: they come up a little, and stay well below what one looks at. */
const GATHERED = 0.62;
/** Metres from its middle to its lower edge. Those who crouch do not push it through the floor. */
const HALF = 0.31;

interface Movement {
  kind: 'in' | 'toss';
  /** Where it began, or where it goes. */
  other: Held;
  seconds: number;
  passed: number;
  land?: () => boolean;
}

const smooth = (from: number, to: number, value: number) => {
  const share = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return share * share * (3 - 2 * share);
};
const by = (weight: number, { light, heavy }: { light: number; heavy: number }) => light + (heavy - light) * weight;
/** How the goods let it down: src/render/goods/cartons.ts. */
const SETS = 0.05;
const contact: Contact = { distance: 0, nx: 0, nz: 0, isSeam: false };

export function createCarry(ctx: Ctx): CarryParts {
  const now: Held = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0 };
  const matrix = new Matrix4();
  const swing: Spring = { at: 0, speed: 0 };
  let ahead = AHEAD;
  let lastHeading: number | null = null;
  let movement: Movement | null = null;
  let leaving: { carton: number; from: Held; to: Held; seconds: number; passed: number } | null = null;
  let spot: Spot | ReasonCode | null = null;
  let wound: number | null = null;
  /** The wound-up arms, as they are seen: they follow, and go back by themselves. */
  let drawn = 0;
  let isLeaning = false;
  let leant = 0;
  /** How far it has sunk below the place where it is held. */
  const sag: Spring = { at: 0, speed: 0 };
  let isHolding = false;
  let isLanding = false;
  let last: Hands = { eye: now, heading: 0, pitch: 0, bob: 0, speed: 0 };
  let lastSpeed = 0;

  /** The cardboard, and how far it is tucked away: 0 while it is all one has to do with, 1 while both hands are needed. */
  const flat: Held = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0 };
  const flatMatrix = new Matrix4();
  let tucked = 0;
  /** One sees with the eyes of somebody else, who would see it hang in the air: the player has no body. */
  let isFromOutside = false;
  let hasCards = false;
  let letsGo: number | null = null;
  /** Seconds the arm keeps those that wait for the one that is being folded. */
  let keeps = 0;

  let target: Held = now;

  /** Everything lags a little behind a turn, and what is in the hands gives way. */
  function swingAlong({ heading, speed }: Hands, weight: number, dt: number): void {
    if (lastHeading !== null) swing.at = Math.max(-MOST, Math.min(MOST, swing.at - turnBetween(lastHeading, heading) * by(weight, LAG)));
    lastHeading = heading;
    follow(swing, 0, by(weight, CATCHES_UP), dt);
    drawn += ((wound ?? 0) - drawn) * part(16, dt);
    leant += ((isLeaning ? 1 : 0) - leant) * part(isLeaning ? 13 : 9, dt);
    if (!movement) sag.speed -= Math.max(0, speed - lastSpeed) * by(weight, DRAGS);
    lastSpeed = speed;
    follow(sag, 0, by(weight, RIGHTS_ITSELF), dt);
  }

  /** Where the arm holds the cardboard. The body is under the eyes, wherever these look. */
  function underArm({ eye, heading, bob }: Hands, isBusy: boolean, dt: number): Held {
    const goal = isBusy ? 1 : keeps > 0 ? GATHERED : 0;
    tucked = hasCards ? tucked + (goal - tucked) * part(TUCKS, dt) : isBusy ? 1 : 0;
    const mix = (key: keyof typeof CARDS) => CARDS[key] + (TUCKED[key] - CARDS[key]) * tucked;
    const [far, left, upright, sin, cos] = [mix('ahead'), mix('left'), mix('pitch'), Math.sin(heading), Math.cos(heading)];
    return {
      x: eye.x + sin * far + cos * left, z: eye.z + cos * far - sin * left,
      y: Math.max(HALF * Math.sin(upright) + 0.02, eye.y - mix('down') - bob * 0.5),
      heading: heading + swing.at + Math.PI / 2, pitch: upright, roll: 0,
    };
  }

  /** Where the hands hold the carton in this picture. */
  function atRest({ eye, heading, pitch, bob }: Hands, carton: Carton, weight: number, dt: number): Held {
    const { derived } = ctx.sim;
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    const { d, h } = insideOf(carton);
    // Before a shelf the arms are pulled in.
    let room = AHEAD;
    for (const solid of solidsNear(derived.walkFloor, eye.x, eye.z)) {
      if (solid.isCarton) continue;
      for (let far = LEAST; far < room; far += 0.06) {
        const { distance } = contactOf(solid, eye.x + sin * (far + d / 2), eye.z + cos * (far + d / 2), contact);
        if (distance < 0.02) room = far;
      }
    }
    ahead += (room - ahead) * part(room < ahead ? 26 : 9, dt);
    const down = smooth(0.2, 1, -pitch);
    const up = Math.min(1, Math.max(0, pitch) / 0.8);
    const far = ahead - PULLED * down * (ahead / AHEAD) - 0.1 * drawn + LEANS.ahead * leant;
    // The upper front edge goes along with the view, as far as arms can.
    const edge = far + d / 2;
    const below = Math.min(1.45, Math.max(0, -pitch) + BELOW.level + (BELOW.down - BELOW.level) * smooth(0, 0.35, -pitch));
    const top = Math.min(ARMS.most, Math.max(ARMS.least, Math.tan(below) * edge));
    return {
      x: eye.x + sin * far, z: eye.z + cos * far,
      y: eye.y - top - h - by(weight, HANGS) + 0.16 * up - bob * 0.6 + 0.05 * drawn + LEANS.up * leant + sag.at,
      // Its front, with the label, looks at who carries it.
      heading: heading + Math.PI + swing.at, pitch: 0.1 * up - 0.12 * drawn + LEANS.pitch * leant, roll: swing.at * 0.25,
    };
  }

  function blend(from: Held, to: Held, share: number, rise: number): Held {
    const mix = (a: number, b: number) => a + (b - a) * share;
    return {
      x: mix(from.x, to.x), y: mix(from.y, to.y) + rise * 4 * share * (1 - share), z: mix(from.z, to.z),
      heading: from.heading + turnBetween(from.heading, to.heading) * share, pitch: mix(from.pitch, to.pitch), roll: mix(from.roll, to.roll),
    };
  }

  /** Where the goods have the carton that has just been set down. */
  function onItsWay({ from, to, seconds, passed }: NonNullable<typeof leaving>): Held {
    const share = smooth(0, seconds, passed);
    const at = blend(from, to, share, 0);
    at.y += SETS * Math.sin(Math.PI * share);
    return at;
  }

  function step(rest: Held, dt: number): Held {
    if (!movement) return rest;
    movement.passed += dt;
    const { kind, other, seconds, passed } = movement;
    const share = Math.min(1, Math.max(0, passed) / seconds);
    if (share < 1) {
      if (kind === 'in') return blend(other, rest, 1 - (1 - share) ** 3, 0.03);
      return blend(other, target, share, RISE);
    }
    const { land } = movement;
    movement = null;
    if (!land) {
      const carton = carriedBy(ctx.sim.state, 0);
      if (carton) {
        const weight = weightOf(carton);
        sag.speed = by(weight, SAGS);
        ctx.player.dip(KNEES * weight * weight);
      }
      return rest;
    }
    isLanding = true;
    const isDown = land();
    isLanding = false;
    if (isDown) return rest;
    carry.receive(target);
    return target;
  }

  const carry: CarryParts = {
    get spot() {
      return spot;
    },
    get wound() {
      return wound;
    },
    get load() {
      const carton = carriedBy(ctx.sim.state, 0);
      return carton ? weightOf(carton) : 0;
    },
    get isBusy() {
      return movement?.land !== undefined;
    },
    get isLanding() {
      return isLanding;
    },
    get held() {
      return isHolding ? now : null;
    },
    get cards() {
      return hasCards ? flat : null;
    },
    get underArm() {
      return !hasCards ? null : isFromOutside ? false : flatMatrix;
    },
    get moving() {
      return movement ? movement.seconds - movement.passed : 0;
    },
    get letsGo() {
      return letsGo;
    },
    letGoOfAll(cage) {
      const { hands } = ctx.sim.state.player;
      const count = hands.left?.kind === 'cards' ? hands.left.count : 0;
      const go = () => ctx.player.act(cage === undefined ? { type: 'cards.drop' } : { type: 'cards.drop', piece: cage }).ok;
      letsGo = count + 1;
      // A full arm has to be emptied before the rules let one more under it.
      if ((count < economy.cartons.cardsUnderArm || go()) && ctx.player.act({ type: 'carton.flatten' }).ok && go()) keeps = FOLD;
      letsGo = null;
    },
    toss(to, land) {
      if (!carriedBy(ctx.sim.state, 0) || movement?.land) return;
      movement = { kind: 'toss', other: { ...now }, seconds: airTime(now, to), passed: 0, land };
      target = { ...to, pitch: 0, roll: 0 };
    },
    windUp(share) {
      wound = share;
    },
    lean(is) {
      isLeaning = is;
    },
    tossTo(share) {
      const carton = carriedBy(ctx.sim.state, 0);
      return carton ? tossTo(ctx.sim.state, ctx.sim.derived.walkFloor, carton, last.eye, last.heading, share) : 'nothing_in_hands';
    },
    receive(from, id) {
      const carton = carriedBy(ctx.sim.state, 0);
      const seconds = COMES + HEAVY * (carton ? weightOf(carton) : 0);
      // Before it stands the hands are still at it, so nobody waits for them.
      const isThere = !leaving || leaving.carton !== id || leaving.passed >= leaving.seconds;
      movement = { kind: 'in', other: leaving && !isThere ? onItsWay(leaving) : { ...from }, seconds, passed: isThere ? -WAITS : 0 };
      leaving = null;
    },
    nod() {
      const carton = carriedBy(ctx.sim.state, 0);
      if (carton) sag.speed = by(weightOf(carton), NODS);
    },
    leave(carton, to, seconds) {
      leaving = { carton, from: { ...now }, to, seconds, passed: 0 };
    },
    reset() {
      leaving = null;
      [movement, spot, wound, lastHeading, drawn, leant, isHolding, hasCards, keeps] = [null, null, null, null, 0, 0, false, false, 0];
      [swing.at, swing.speed, sag.at, sag.speed, lastSpeed, ahead] = [0, 0, 0, 0, 0, AHEAD];
    },
    aimAt(next) {
      spot = next;
    },
    frame(_, dt, hands) {
      last = hands;
      if (leaving) leaving.passed += dt;
      const { left, right } = ctx.sim.state.player.hands;
      isHolding = right?.kind === 'carton' || left?.kind === 'cards';
      keeps = Math.max(0, keeps - dt);
      if (!isHolding && keeps === 0) {
        [movement, lastHeading, hasCards] = [null, null, false];
        return null;
      }
      const carton = carriedBy(ctx.sim.state, 0);
      const weight = carton ? weightOf(carton) : 0.3;
      swingAlong(hands, weight, dt);
      if (carton) Object.assign(now, step(atRest(hands, carton, weight, dt), dt));
      else movement = null;
      // Asked again: a throw may just have landed.
      const isBusy = carriedBy(ctx.sim.state, 0) !== null;
      const { glasses } = partly(ctx);
      isFromOutside = (glasses?.inside ?? 0) > 0;
      Object.assign(flat, underArm(hands, isBusy || operatedBy(ctx.sim.state, 0) !== null || (glasses?.raised ?? 0) > 0, dt));
      hasCards = left?.kind === 'cards' || keeps > 0;
      if (hasCards) matrixOf(flat, flatMatrix);
      if (!isBusy && left?.kind !== 'cards') {
        // It has just landed: it is drawn where it stands from now on.
        isHolding = false;
        return null;
      }
      if (!isBusy) Object.assign(now, flat);
      return matrixOf(now, matrix);
    },
  };
  return carry;
}

const angles = new Euler();
const turn = new Quaternion();
const middle = new Vector3();
const ONE = new Vector3(1, 1, 1);

function matrixOf({ x, y, z, heading, pitch, roll }: Held, into: Matrix4): Matrix4 {
  return into.compose(middle.set(x, y, z), turn.setFromEuler(angles.set(pitch, heading, roll, 'YXZ')), ONE);
}
