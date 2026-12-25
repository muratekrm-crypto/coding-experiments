/**
 * What somebody always has with them and holds in the left hand: a briefcase, a handbag, a walking stick, an umbrella. When the hand is
 * needed for a basket or a bag, it goes under the arm; what has a crook hangs over a level forearm instead.
 * art/people/belongings.py makes these things as they hang from the grip, y up and z ahead; here they get a joint of their own,
 * behind the eyes.
 */
import { Quaternion, Vector3 } from 'three';
import type { PeopleMeta } from './cast';
import type { Foot } from './feet';
import { soft, type Puppet } from './puppet';
import type { Root } from './track';
import type { Pack } from '../pack';

export type Held = 'briefcase' | 'handbag' | 'stick' | 'umbrella';

interface Tucked {
  /** Where its grip is under the arm: metres outwards from the ribs, above the joint of the chest, and ahead. */
  at: readonly [out: number, up: number, ahead: number];
  /** Radians about the axes to the left, up and ahead. */
  turn: readonly [pitch: number, yaw: number, roll: number];
  /** Radians by which the arm makes room for it. */
  room: number;
}

const TUCKED: Record<Held, Tucked> = {
  briefcase: { at: [0.068, 0.2, -0.05], turn: [0.1, 0, 0.1], room: 0.2 },
  handbag: { at: [0.074, 0.24, -0.03], turn: [0.06, 0, 0.12], room: 0.24 },
  stick: { at: [0.05, 0.12, 0.04], turn: [0.42, 0, 0.12], room: 0.07 },
  umbrella: { at: [0.055, 0.11, 0.03], turn: [0.42, 0, 0.12], room: 0.09 },
};
/**
 * Over the forearm: metres from the elbow towards the hand, behind a basket that hangs there, and from the middle of the arm to
 * the top of the crook. `steep`: metres that a forearm goes down per metre when it begins to lose the crook, and when it has lost it.
 */
const HOOKS = { from: -0.02, over: 0.04, steep: [0.5, 0.8] } as const;
/** From the joint of the chest to the ribs, clothes included (metres, usual width). */
const RIBS = { wide: 0.152, clothes: 0.03 };
/** Seconds until it is under the arm, or in the hand again. */
const TUCKS = 0.16;
/** A stick stands so far beside the shoulder and ahead of the other foot (metres), and the hand goes this part of its way along. */
const STANDS = { beside: 0.12, ahead: 0.13, along: 0.35 };
/** Metres it is lifted on its way. */
const LIFTS = 0.055;
/** Whoever turns on the spot sets it anew when it is so far away from where it belongs, in so many seconds. */
const SETS = { far: 0.17, long: 0.34 };
/** A case swings with the arm: radians per metre that the hand is ahead of the shoulder; and it hangs clear of the leg. */
const SWINGS = 0.9;
const CLEAR = 0.05;

/** Hangs these things on the joint behind the eyes instead of on the hand. */
export function loosenBelongings({ blocks, meta }: Pack<PeopleMeta>): void {
  const { joints, weights } = blocks as { joints: Uint8Array; weights: Uint8Array };
  const row = meta.rig.joints.length + 2;
  for (const { parts } of Object.values(meta.people)) {
    for (const { part, shape } of parts) {
      if (!(part in TUCKED)) continue;
      for (const { v: [first, count] } of meta.meshes[shape]?.lods ?? []) {
        for (let at = first * 4; at < (first + count) * 4; at += 4) {
          joints.set([row, 0, 0, 0], at);
          weights.set([255, 0, 0, 0], at);
        }
      }
    }
  }
}

export const hasCrook = (kind: Held | undefined) => kind === 'stick' || kind === 'umbrella';

export class Belonging {
  readonly kind: Held;
  /** Metres from the grip to its other end. */
  readonly long: number;
  /** 0 in the hand, 1 under the arm. */
  private tucked = 0;
  /** The foot of a stick on the floor of the room; where it came from, how far its own step is, and how high it is. */
  private readonly tip = { x: 0, z: 0, fromX: 0, fromZ: 0, part: 1, lift: 0, goes: false, isNew: true };
  /** Metres from the middle of the body to where the stick stands beside it. */
  private beside = 0.35;

  constructor({ part, long }: { part: Held; long: number }) {
    this.kind = part;
    this.long = long;
  }

  reset(isNeeded: boolean): void {
    this.tucked = isNeeded ? 1 : 0;
    this.tip.isNew = true;
  }

  /** The stick goes with the other foot, the right one, and stands as long as that one does. */
  goesWith(foot: Foot, { x, z, heading }: Root, dt: number): void {
    if (this.kind !== 'stick') return;
    const { tip, beside } = this;
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    // Beside the body, ahead of the foot.
    const ahead = (foot.x - x) * sin + (foot.z - z) * cos + STANDS.ahead;
    const [toX, toZ] = [x + cos * beside + sin * ahead, z - sin * beside + cos * ahead];
    if (tip.isNew) Object.assign(tip, { x: toX, z: toZ, part: 1, lift: 0, goes: false, isNew: false });
    const setsOut = () => Object.assign(tip, { fromX: tip.x, fromZ: tip.z });
    if (foot.isUp) {
      if (!tip.goes) setsOut();
      tip.goes = true;
      tip.part = 1;
      const part = soft(Math.min(1, foot.part));
      tip.x = tip.fromX + (toX - tip.fromX) * part;
      tip.z = tip.fromZ + (toZ - tip.fromZ) * part;
      tip.lift = LIFTS * Math.sin(Math.PI * Math.min(1, foot.part));
      return;
    }
    tip.goes = false;
    if (tip.part >= 1) {
      tip.lift = 0;
      if (Math.hypot(toX - tip.x, toZ - tip.z) < SETS.far) return;
      setsOut();
      tip.part = 0;
    }
    tip.part = Math.min(1, tip.part + dt / SETS.long);
    const part = soft(tip.part);
    tip.x = tip.fromX + (toX - tip.fromX) * part;
    tip.z = tip.fromZ + (toZ - tip.fromZ) * part;
    tip.lift = LIFTS * Math.sin(Math.PI * tip.part);
  }

  /** `isNeeded`: the hand has something else to do. */
  update(dt: number, isNeeded: boolean): void {
    this.tucked += ((isNeeded ? 1 : 0) - this.tucked) * (1 - Math.exp(-dt / TUCKS));
  }

  /** How much of it is in the hand. */
  get inHand(): number {
    return 1 - soft(this.tucked);
  }

  /** Before the hands get to work: the arm makes room for what is under it. */
  makeRoom(puppet: Puppet, share: number): void {
    const much = TUCKED[this.kind].room * (1 - this.inHand) * share;
    if (much > 0.002) puppet.turnAll(puppet.arms.l.upper, q1.setFromAxisAngle(AHEAD, much));
  }

  /** The hand on the stick. */
  leanOn(puppet: Puppet, { x, z, heading }: Root): void {
    if (this.kind !== 'stick' || this.inHand < 0.01) return;
    const shoulder = puppet.body.places[puppet.arms.l.upper] as Vector3;
    this.beside = shoulder.x + STANDS.beside;
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    const [dx, dz] = [this.tip.x - x, this.tip.z - z];
    tip.set(cos * dx - sin * dz, this.tip.lift + 0.004, sin * dx + cos * dz);
    v1.set(shoulder.x + STANDS.beside * 0.8 + 0.5 * (tip.x - this.beside), 0, shoulder.z + STANDS.ahead + STANDS.along * (tip.z - shoulder.z - STANDS.ahead));
    v1.y = tip.y + Math.sqrt(Math.max(0.01, this.long ** 2 - (tip.x - v1.x) ** 2 - (tip.z - v1.z) ** 2));
    puppet.handTurn('l', v2.set(-0.1, -0.55, 0.83), v3.set(-0.5, -0.8, -0.3), q1);
    puppet.reach('l', v1, q1, v2.set(0.45, -0.3, -1), this.inHand);
    puppet.curl('l', 0.8, 0.7, this.inHand);
  }

  /** After the hands: where it is now. */
  hang(puppet: Puppet): void {
    const { held, body: { places, turns }, index, figure } = puppet;
    const { kind, long, inHand } = this;
    const shoulder = places[puppet.arms.l.upper] as Vector3;
    puppet.gripOf('l', held.at);
    if (kind === 'stick') held.turn.setFromUnitVectors(DOWN, v1.copy(tip).sub(held.at).normalize());
    else held.turn.setFromAxisAngle(AHEAD, CLEAR).multiply(q1.setFromAxisAngle(LEFT, -(held.at.z - shoulder.z) * SWINGS));
    held.isSet = true;
    if (kind === 'stick' && inHand > 0.99) held.at.copy(tip).addScaledVector(v1, -long);
    if (inHand > 0.99) return;
    const chest = index.spine_02 as number;
    const { at: [out, up, ahead], turn: [pitch, yaw, roll] } = TUCKED[kind];
    const { x: wide, y: high } = figure.scale[chest] as Vector3;
    const turn = turns[chest] as Quaternion;
    v2.set(RIBS.wide * wide + RIBS.clothes + out, up * high, ahead).applyQuaternion(turn).add(places[chest] as Vector3);
    const hangsOver = hasCrook(kind);
    q1.setFromAxisAngle(LEFT, pitch).multiply(q2.setFromAxisAngle(UP, yaw)).multiply(q2.setFromAxisAngle(AHEAD, roll));
    // Something long points down however deep the back bends, and does not swing up behind it.
    q1.premultiply(hangsOver ? q2.set(0, turn.y, 0, turn.w).normalize() : turn);
    if (hangsOver) this.hook(puppet, v2, q1);
    held.at.lerp(v2, 1 - inHand);
    held.turn.slerp(q1, 1 - inHand);
  }

  /** From under the arm to where the crook hangs over the forearm, straight down on the outside, as long as that is level. */
  private hook({ arms, body: { places } }: Puppet, at: Vector3, turn: Quaternion): void {
    const elbow = places[arms.l.lower] as Vector3;
    v3.copy(places[arms.l.hand] as Vector3).sub(elbow).normalize();
    const [level, steep] = HOOKS.steep;
    const share = 1 - soft(Math.min(1, Math.max(0, (-v3.y - level) / (steep - level))));
    if (share <= 0) return;
    turn.slerp(q2.setFromAxisAngle(UP, Math.atan2(v3.x, v3.z) + Math.PI / 2), share);
    v3.multiplyScalar(HOOKS.from).add(elbow);
    v3.y += HOOKS.over;
    at.lerp(v3, share);
  }
}

const UP = new Vector3(0, 1, 0);
const DOWN = new Vector3(0, -1, 0);
const LEFT = new Vector3(1, 0, 0);
const AHEAD = new Vector3(0, 0, 1);
const [v1, v2, v3, tip] = Array.from({ length: 4 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3];
const [q1, q2] = [new Quaternion(), new Quaternion()];
