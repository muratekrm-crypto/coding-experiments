/**
 * Hands that arrive. A clip lifts the arm; here the right hand finds the one unit in front of it, comes to it with open
 * fingers, closes round it, draws it out along its shelf, and lets go of it in the basket on the left arm. What an arm is
 * too short for, shoulder, back and toes make up. Also keeps where the basket hangs. All of it on the puppet, after the feet.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Act } from './acts';
import { BASKET, type Size } from './contents';
import { heldLike, Load, type Item } from './load';
import { soft, type Puppet } from './puppet';
import { closedOn, gripOn, ORDINARY, type Thing } from './things';

/** One thing that the right hand does. */
interface Errand {
  kind: 'take' | 'give' | 'stow';
  start: number;
  /** When it has the thing, or lets go of it. */
  at: number;
  size: Size;
  /** The thing and the hand on it, in the room; not for the basket, which moves. */
  thing: Matrix4;
  grip: Vector3;
  /** Away from the shelf. */
  out: Vector3;
  /** Metres under and over the grip that a hand has between two boards. */
  low: number;
  high: number;
  /** What it gives lies in the basket still, and is taken out at `picks`. */
  item: Item | null;
  picks: number;
}

/** A basket on its way from a stack or a counter to the arm, or back there. */
interface Fetch {
  from: number;
  isBack: boolean;
  place: Matrix4;
}

/** Seconds in which a basket is fetched or put away, how high it is lifted over the straight way, and how far an arm goes for it (metres). */
const FETCHES = 0.62;
const LIFTED = 0.1;
const NEAR = 0.62;

/** Metres before the thing from which on the hand goes straight, how far it draws back, and how high it lifts. */
const BEFORE = 0.11;
const BACK = 0.26;
/** Metres that a hand keeps from a shelf on its way along it. */
const CLEAR = 0.14;
const UP_BY = 0.02;
/** Seconds that a hand still belongs to a thing after it has it, and in which it goes over to what comes next. */
const STAYS = 0.2;
const LEAVES = 0.24;
/** Radians: how far shoulders turn and a back bends for a hand. */
const TWISTS = 0.5;
const LIFTS = 0.55;
const BENDS = 0.5;
/** And how far a back leans to the other side, so that this shoulder gets higher. */
const LEANS = 0.4;
/** Metres: how far hips go over the toes, and heels rise. */
const OVER = 0.12;
const TOES = 0.075;
/** Part of the way from elbow to wrist at which the basket hangs, and how thick the arm is there. */
const HANGS = { part: 0.72, thick: 0.036 };
/** From the floor of the basket to the underside of its grips: the socket `hang` of art/props/basket.py. */
const HANG = 0.3285;
/** How a basket swings: rounds per second times 2π, and how soon it is quiet. */
const SWING = { quick: 6.4, calm: 0.3 };
const OPEN = 0.1;
/** Part of the time in which something is given that it takes to get it out of the basket. */
const PICKS = 0.45;

export class Hands {
  readonly load = new Load();
  /** In the room: what is held is measured against these. */
  readonly right = new Matrix4();
  readonly left = new Matrix4();
  readonly basket = new Matrix4();
  private readonly errands: Errand[] = [];
  /** How far the hand is closed, and round what. */
  private shut = 0;
  private closed = 0.5;
  /** How the basket hangs from straight down, forwards and to the left, and how fast that changes. */
  private fetch: Fetch | null = null;
  private readonly swing = { ahead: 0, aside: 0, goesAhead: 0, goesAside: 0 };

  reset(): void {
    this.errands.length = 0;
    this.fetch = null;
    this.shut = 0;
    Object.assign(this.swing, { ahead: 0, aside: 0, goesAhead: 0, goesAside: 0 });
  }

  /** The basket on the left arm comes from a place in the room, or goes there (`isBack`). If that is out of reach, it is a place nearer by. */
  bringBasket(place: Matrix4, isBack: boolean, now: number, x: number, z: number): void {
    const to = place.clone();
    const { elements: e } = to;
    const [dx, dz] = [(e[12] as number) - x, (e[14] as number) - z];
    const far = Math.hypot(dx, dz);
    if (far > NEAR) to.setPosition(x + (dx / far) * NEAR, Math.min(e[13] as number, 0.42), z + (dz / far) * NEAR);
    this.fetch = { from: now, isBack, place: to };
  }

  /** A basket that is put away is still to be seen for a moment. */
  puts(now: number): boolean {
    const { fetch } = this;
    return fetch !== null && fetch.isBack && now < fetch.from + FETCHES;
  }

  /** The right hand goes for something. `thing` is what stands at the target; nobody knows of anything there: null. */
  begin(act: Act, thing: Thing | null, heading: number): void {
    const { target, hand, at, times: [start] } = act;
    if (!hand) return;
    const errand: Errand = { kind: hand, start: start as number, at, size: ORDINARY, thing: new Matrix4(), grip: new Vector3(), out: new Vector3(), low: 0, high: 0, item: null, picks: start as number };
    const { errands, load } = this;
    const held = load.in('right');
    if (errands.length > 2) errands.shift();
    if (!target) {
      if (hand !== 'give') return;
      errand.kind = 'stow';
      errand.size = held?.size ?? ORDINARY;
      errands.push(errand);
      return;
    }
    if (hand === 'give' && !held) {
      errand.item = load.items.findLast(({ by, lying }) => by === 'basket' && lying) ?? null;
      if (errand.item) errand.picks += (at - errand.picks) * PICKS;
    }
    const { w, h, d } = held?.size ?? errand.item?.size ?? thing ?? ORDINARY;
    const { turn: facing, free } = thing ?? { turn: heading + Math.PI, free: 0.3 };
    errand.size = { w, h, d };
    errand.thing.makeRotationY(facing).setPosition(target.x, target.y, target.z);
    const { x, y, z } = gripOn(errand.size);
    errand.grip.set(x, y, z).applyMatrix4(errand.thing);
    errand.out.set(Math.sin(facing), 0, Math.cos(facing));
    errand.low = y;
    errand.high = h + free - y;
    this.closed = closedOn(errand.size);
    errands.push(errand);
  }

  /** Between two pictures. `ahead` and `aside` are what pushes at the basket, as a part of what the earth does. */
  move(dt: number, now: number, ahead: number, aside: number): void {
    const { errands, load, swing } = this;
    for (let k = errands.length - 1; k >= 0; k--) if (now > (errands[k] as Errand).at + STAYS + LEAVES) errands.splice(k, 1);
    const last = errands.at(-1);
    load.update(now, last?.kind === 'stow' ? last.at : null);
    const isShut = load.in('right') !== null || (last !== undefined && last.kind === 'take' && now > last.at - 0.13 && now < last.at + 0.12);
    this.shut += ((isShut ? 1 : 0) - this.shut) * (1 - Math.exp(-dt / 0.045));
    const { quick, calm } = SWING;
    for (let rest = dt; rest > 1e-6; rest -= 1 / 60) {
      const step = Math.min(rest, 1 / 60);
      swing.goesAhead += (-(swing.ahead + ahead) * quick * quick - 2 * calm * quick * swing.goesAhead) * step;
      swing.goesAside += (-(swing.aside + aside) * quick * quick - 2 * calm * quick * swing.goesAside) * step;
      swing.ahead += swing.goesAhead * step;
      swing.aside += swing.goesAside * step;
    }
  }

  /** Puts the hands where they belong. `place` is where the person is drawn, `heading` how it is turned, `size` how large. */
  apply(puppet: Puppet, place: Matrix4, heading: number, now: number, hasBasket: boolean, holds: number, eyes: number): void {
    toPerson.copy(place).invert();
    turnBack.setFromAxisAngle(UP, -heading);
    const { load } = this;
    this.hang(puppet, place, heading, hasBasket || this.puts(now));
    if (this.fetch) this.bringAlong(puppet, this.fetch, now);
    if (holds > 0.01) this.holdUp(puppet, holds, eyes);
    let some = 0;
    for (const errand of this.errands) some = Math.max(some, errand.kind === 'stow' ? this.stow(puppet, errand, now) : this.go(puppet, errand, now));
    const much = Math.max(some, holds, load.in('right') ? 1 : 0);
    if (much > 0) puppet.curl('r', OPEN + (this.closed - OPEN) * this.shut, 0.15 + 0.6 * this.shut, much);
    frameOf(puppet, 'grip_r', place, this.right);
    frameOf(puppet, 'grip_l', place, this.left);
    load.place(now, this.right, this.left, this.basket);
  }

  /** To the shelf and back. */
  private go(puppet: Puppet, errand: Errand, now: number): number {
    const { kind, picks, at, grip, out, thing, low, high } = errand;
    const first = this.pick(puppet, errand, now);
    const part = (now - picks) / Math.max(0.1, at - picks);
    const amount = soft(Math.min(1, Math.max(0, (part - 0.03) / 0.75))) * (1 - soft(Math.min(1, Math.max(0, (now - at - STAYS) / LEAVES))));
    if (amount <= 0) return first;
    const isBack = now > at;
    const away = isBack ? BACK * soft(Math.min(1, Math.max(0, (now - at - 0.04) / 0.34))) : BEFORE * (1 - soft(Math.min(1, Math.max(0, (part - 0.52) / 0.41))));
    goal.copy(grip).addScaledVector(out, away).applyMatrix4(toPerson);
    // Onto a counter from above.
    if (!isBack && kind === 'give' && high > 0.25) goal.y += away * 0.6;
    if (isBack && kind === 'take') goal.y += UP_BY * soft(Math.min(1, (now - at) / 0.12));
    outward.copy(out).applyQuaternion(turnBack);

    // Fingers go into the shelf, a little the way the arm comes, and do not touch the boards.
    const shoulder = puppet.body.places[puppet.arms.r.upper] as Vector3;
    way.copy(goal).sub(shoulder);
    const flat = Math.hypot(way.x, way.z);
    const pitch = Math.max(-Math.asin(Math.min(0.75, Math.max(0, high - 0.05) / 0.12)), Math.min(Math.asin(Math.min(0.75, Math.max(0, low - 0.03) / 0.12)), Math.atan2(way.y, flat) * 0.8));
    const straight = Math.atan2(-outward.x, -outward.z);
    const aside = Math.max(-0.5, Math.min(0.5, turnTo(straight, Math.atan2(way.x, way.z)) * 0.6));
    const yaw = straight + aside;
    fingers.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    palm.set(Math.cos(yaw), -0.12, -Math.sin(yaw));
    puppet.handTurn('r', fingers, palm, turn);

    this.lean(puppet, amount);
    // The elbow hangs, and goes out where the shelf is high.
    elbow.set(-0.6, -1, -0.25);
    this.bring(puppet, amount, grip, out, false);

    if (!isBack) {
      // Where the thing will be in the hand, if it is there as it should be.
      const { grasp } = this.load;
      hand.compose(grip, q1.copy(turnBack).invert().multiply(turn), ONE);
      own.copy(hand).invert().multiply(thing);
      if (kind === 'take') {
        grasp.own.copy(own);
        grasp.thing.copy(thing);
        grasp.until = at + 0.15;
      } else {
        // It is given back as it will stand.
        const held = this.load.in('right');
        if (held && now >= picks) blend(held.own, own, soft(Math.min(1, Math.max(0, (part - 0.2) / 0.6))));
      }
    }
    return Math.max(first, amount);
  }

  /** What is to be given comes out of the basket first. */
  private pick(puppet: Puppet, { item, start, picks }: Errand, now: number): number {
    if (!item) return 0;
    if (now >= picks && item.by === 'basket') {
      heldLike(item.size, item.own);
      this.load.give(item, 'right', now, 0.1);
    }
    const amount = soft(Math.min(1, Math.max(0, (now - start) / Math.max(0.1, picks - start - 0.03)))) * (1 - soft(Math.min(1, Math.max(0, (now - picks - 0.05) / 0.3))));
    if (amount > 0) this.overBasket(puppet, item, amount, 0);
    return amount;
  }

  /**
   * Takes the hand a part of the way from where it is to `goal`, on a straight line, turned like `turn` when it is there.
   * `shelf` is a grip in the room, and `out` the way out of its shelf: unless the hand is in front of that one, it stays
   * out of the boards. With `inBow` it comes down in front of the body, and nothing goes past the nose.
   */
  private bring(puppet: Puppet, amount: number, shelf: Vector3 | null, out: Vector3 | null, inBow: boolean): void {
    const { arms: { r: { upper, lower, hand: wrist } }, body: { places, turns } } = puppet;
    puppet.gripOf('r', from);
    const bow = inBow ? Math.min(0.16, Math.max(0, from.y - goal.y) * 0.4) * 4 * amount * (1 - amount) : 0;
    from.lerp(goal, amount);
    from.z += bow;
    if (shelf && out) {
      outward.copy(out).applyQuaternion(turnBack);
      v2.copy(from).sub(v1.copy(shelf).applyMatrix4(toPerson));
      const away = v2.dot(outward);
      const beside = v2.addScaledVector(outward, -away).length();
      const least = CLEAR * soft(Math.min(1, beside / 0.16));
      if (away < least) from.addScaledVector(outward, least - away);
    }
    v2.copy(places[lower] as Vector3).addScaledVector(places[upper] as Vector3, -0.5).addScaledVector(places[wrist] as Vector3, -0.5).multiplyScalar(6);
    elbow.normalize().lerp(v2, 1 - amount);
    q1.copy(turns[wrist] as Quaternion).slerp(turn, amount);
    puppet.reach('r', from, q3.copy(q1), elbow, soft(Math.min(1, amount * 5)));
  }

  /** What the arm is too short for: hips, shoulder and toes for what is high, then the back. */
  private lean(puppet: Puppet, amount: number): void {
    const { index, body } = puppet;
    let gap = puppet.missing('r', goal, turn) + 0.02;
    if (gap <= 0) return;
    const shoulder = body.places[puppet.arms.r.upper] as Vector3;
    const above = goal.y - shoulder.y;
    const flatly = Math.max(0.05, Math.hypot(goal.x - shoulder.x, goal.z - shoulder.z));
    if (above > 0) {
      const high = Math.min(1, above / 0.2) * amount;
      const hips = high * Math.min(OVER, (gap * 0.8 * Math.hypot(above, flatly)) / flatly);
      puppet.leanOver((hips * (goal.x - shoulder.x)) / flatly, -hips * 0.06, (hips * (goal.z - shoulder.z)) / flatly);
      gap = Math.max(0, puppet.missing('r', goal, turn) + 0.02);
      puppet.turnAll(index.clavicle_r as number, q1.setFromAxisAngle(AHEAD, -high * Math.min(LIFTS, gap * 5)));
      gap = Math.max(0, puppet.missing('r', goal, turn) + 0.01);
      const side = high * Math.min(LEANS, gap * 5);
      turnBy(puppet, index.spine_01 as number, q1.setFromAxisAngle(AHEAD, -side * 0.5));
      turnBy(puppet, index.spine_02 as number, q1.setFromAxisAngle(AHEAD, -side * 0.5));
      gap = Math.max(0, puppet.missing('r', goal, turn) + 0.015);
      puppet.tiptoe(high * Math.min(gap * 1.4, TOES));
      gap = puppet.missing('r', goal, turn) + 0.01;
    }
    const twist = amount * Math.min(TWISTS, Math.max(0, gap) * 5);
    turnBy(puppet, index.spine_02 as number, q1.setFromAxisAngle(UP, twist * 0.5));
    turnBy(puppet, index.spine_03 as number, q1.setFromAxisAngle(UP, twist * 0.5));
    // The other arm does not swing along.
    puppet.turnAll(index.upperarm_l as number, q1.setFromAxisAngle(UP, -twist));
    gap = puppet.missing('r', goal, turn) + 0.01;
    if (gap <= 0) return;
    const [dx, dz] = [goal.x - shoulder.x, goal.z - shoulder.z];
    const flat = Math.max(0.05, Math.hypot(dx, dz));
    const bend = amount * Math.min(BENDS, (gap * Math.hypot(flat, goal.y - shoulder.y)) / flat / 0.4);
    v1.set(dz / flat, 0, -dx / flat);
    turnBy(puppet, index.spine_01 as number, q1.setFromAxisAngle(v1, bend * 0.6));
    turnBy(puppet, index.spine_02 as number, q1.setFromAxisAngle(v1, bend * 0.4));
    // And what is still missing, the hips do.
    gap = puppet.missing('r', goal, turn) + 0.005;
    if (above <= 0 || gap <= 0) return;
    const more = amount * Math.min(0.05, gap * 1.6);
    puppet.leanOver((more * dx) / flat, 0, (more * dz) / flat);
  }

  /** Over the rim and into the basket. */
  private stow(puppet: Puppet, { start, at, size }: Errand, now: number): number {
    const part = Math.min(1, Math.max(0, (now - start - 0.04) / Math.max(0.1, at - start - 0.05)));
    const amount = soft(part) * (1 - soft(Math.min(1, Math.max(0, (now - at - 0.05) / LEAVES))));
    if (amount <= 0) return 0;
    const item = this.load.in('right') ?? this.load.items.findLast(({ by }) => by === 'basket') ?? null;
    // Over the rim, and then down.
    this.overBasket(puppet, item, amount, 0.03 + Math.min(0.09, size.h * 0.3) + 0.1 * (1 - soft(Math.max(0, part * 2 - 1))));
    return amount;
  }

  /** The hand to the place of something in the basket, so many metres over the rim. */
  private overBasket(puppet: Puppet, item: Item | null, amount: number, over: number): void {
    const lying = item?.lying;
    const { h, w } = BASKET;
    // Not into the middle, where handles and arm are.
    const x = lying ? Math.sign(lying.box.x || -1) * Math.max(0.11, Math.abs(lying.box.x)) : -w * 0.27;
    const deep = lying ? lying.box.z * 0.6 : 0;
    goal.set(x, h + over, deep).applyMatrix4(this.basket).applyMatrix4(toPerson);
    fingers.set(0.62, -0.6, 0.5);
    palm.set(0.35, -0.35, -0.85);
    puppet.handTurn('r', fingers, palm, turn);
    elbow.set(-1, -0.55, 0.1);
    const shelf = this.errands.findLast(({ kind }) => kind !== 'stow');
    this.bring(puppet, amount, shelf?.grip ?? null, shelf?.out ?? null, true);
  }

  /** A single thing is carried in front of the body, and lifted before the eyes when it is looked at. */
  private holdUp(puppet: Puppet, amount: number, eyes: number): void {
    const { index, body } = puppet;
    const chest = body.places[index.spine_01 as number] as Vector3;
    goal.set(-0.15 + 0.07 * eyes, 0.02 + 0.27 * eyes, 0.31 + 0.05 * eyes).add(chest);
    fingers.set(0.45, 0.15 + 0.2 * eyes, 0.88);
    palm.set(0.88, -0.1, -0.45);
    puppet.handTurn('r', fingers, palm, turn);
    elbow.set(-0.5, -1, -0.35);
    this.bring(puppet, amount, null, null, false);
  }

  /** The left hand has the handles of a basket until it hangs on the arm. */
  private bringAlong(puppet: Puppet, { from: since, isBack, place }: Fetch, now: number): void {
    const part = (now - since) / FETCHES;
    if (part >= 1) {
      this.fetch = null;
      return;
    }
    const share = soft(Math.min(1, Math.max(0, ((isBack ? 1 - part : part) - 0.16) / 0.74)));
    hand.copy(this.basket);
    this.basket.copy(place);
    blend(this.basket, hand, share);
    this.basket.elements[13] = (this.basket.elements[13] as number) + LIFTED * 4 * share * (1 - share);
    // Goes to the handles first, and comes away from under them at the end.
    const amount = soft(Math.min(1, part / 0.16)) * (1 - soft(Math.min(1, Math.max(0, (part - 0.62) / 0.38))));
    goal.set(0, HANG + 0.012, 0).applyMatrix4(this.basket).applyMatrix4(toPerson);
    q3.copy(puppet.body.turns[puppet.arms.l.hand] as Quaternion);
    const short = Math.max(0, puppet.missing('l', goal, q3));
    if (short > 0) {
      const shoulder = puppet.body.places[puppet.arms.l.upper] as Vector3;
      const [dx, dz] = [goal.x - shoulder.x, goal.z - shoulder.z];
      const flat = Math.max(0.05, Math.hypot(dx, dz));
      turnBy(puppet, puppet.index.spine_01 as number, q1.setFromAxisAngle(v1.set(dz / flat, 0, -dx / flat), amount * Math.min(0.4, short * 3)));
    }
    puppet.reach('l', goal, q3, elbow.set(0.5, -0.4, -1), amount);
    puppet.curl('l', 0.8, 0.6, amount);
  }

  /** The grips lie on the forearm, and the basket swings below. */
  private hang(puppet: Puppet, place: Matrix4, heading: number, isThere: boolean): void {
    if (!isThere) return;
    const { places } = puppet.body;
    const { upper, lower, hand: wrist } = puppet.arms.l;
    // However deep the back bends, this arm hangs from the shoulder, and beside the knee.
    puppet.facing(puppet.index.spine_03 as number, v1, v2);
    const bent = Math.max(0, Math.asin(Math.max(-1, Math.min(1, -v1.y))) - 0.12);
    if (bent > 0) puppet.turnAll(upper, q1.setFromAxisAngle(LEFT, -bent * 0.85).premultiply(q2.setFromAxisAngle(AHEAD, bent * 0.6)));
    v1.copy(places[lower] as Vector3).lerp(places[wrist] as Vector3, HANGS.part);
    v1.y += HANGS.thick;
    v1.applyMatrix4(place);
    way.copy(places[wrist] as Vector3).sub(places[lower] as Vector3);
    const facing = heading + Math.atan2(way.x, way.z);
    const { ahead, aside } = this.swing;
    // Swings about the arm, and with it a little.
    const turned = facing - heading;
    q1.setFromAxisAngle(UP, facing);
    q2.setFromAxisAngle(LEFT, -(ahead * Math.cos(turned) + aside * Math.sin(turned)));
    q1.multiply(q2).multiply(q2.setFromAxisAngle(AHEAD, (aside * Math.cos(turned) - ahead * Math.sin(turned)) * 0.6));
    v2.set(0, -HANG, 0).applyQuaternion(q1).add(v1);
    // On one knee it stands on the floor.
    v2.y = Math.max(v2.y, (place.elements[13] as number) + 0.004);
    this.basket.compose(v2, q1, ONE);
  }
}

/** Turns a part of the back, but not where the head looks. */
function turnBy(puppet: Puppet, joint: number, by: Quaternion): void {
  puppet.turnAll(joint, by);
  puppet.turnAll(puppet.index.head as number, q2.copy(by).invert());
}

/** Place and turn of a socket in the room, without the size of the person. */
function frameOf(puppet: Puppet, name: string, place: Matrix4, target: Matrix4): void {
  puppet.socket(name, target).premultiply(place).decompose(v1, q1, v2);
  target.compose(v1, q1, ONE);
}

function blend(target: Matrix4, to: Matrix4, much: number): void {
  target.decompose(v1, q1, v3);
  to.decompose(v2, q2, v3);
  target.compose(v1.lerp(v2, much), q1.slerp(q2, much), ONE);
}

const turnTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

const UP = new Vector3(0, 1, 0);
const LEFT = new Vector3(1, 0, 0);
const AHEAD = new Vector3(0, 0, 1);
const ONE = new Vector3(1, 1, 1);
const [v1, v2, v3, goal, outward, way, fingers, palm, elbow, from] = Array.from({ length: 10 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];
const [q1, q2, q3, turn, turnBack] = Array.from({ length: 5 }, () => new Quaternion()) as [Quaternion, Quaternion, Quaternion, Quaternion, Quaternion];
const [toPerson, hand, own] = [new Matrix4(), new Matrix4(), new Matrix4()];
