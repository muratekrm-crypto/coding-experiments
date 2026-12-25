/**
 * One hand on its way. It takes any place on the body or in the world, comes there in an arc from
 * wherever it is, a little behind the arm that carries it, and lies down on what it touches from
 * outside. `puppet.ts` bends the arm: it asks for `goal` once a picture, when the trunk is where it is.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Arm } from '../puppet-arms.ts';
import type { Girth } from '../puppet-mesh.ts';
import { ease } from '../puppet-moves.ts';
import type { Moves } from '../puppet-moves.ts';
import type { ArmGoal, Grip } from '../puppet-poses.ts';
import { way } from '../puppet-rig.ts';
import type { Joint, Rig, Side } from '../puppet-rig.ts';
import { HANDS, SPOTS } from './spots.ts';
import type { HandShape, Out, Where } from './spots.ts';
import { Track } from './track.ts';
import type { How, Swing } from './track.ts';

const UP = new Vector3(0, 1, 0);
const clamp = (x: number, low: number, high: number): number => Math.min(high, Math.max(low, x));

/** Curls of the fingers as nine numbers: thumb, index, middle and the last two, first joint and second, and how far they spread. */
const CURLS = 9;
function curls(name: HandShape): number[] {
  const [thumb, index, middle, ring, spread = 0] = HANDS[name] as readonly [readonly number[], readonly number[], readonly number[], readonly number[], number?];
  return [...thumb, ...index, ...middle, ...ring, spread];
}

/** Fingers and palm as one turn. */
function frame(fingers: Vector3, palm: Vector3, to: Quaternion): Quaternion {
  const f = v7.copy(fingers).normalize();
  const p = v8.copy(palm).addScaledVector(f, -palm.dot(f)).normalize();
  return to.setFromRotationMatrix(m1.makeBasis(v9.crossVectors(f, p), f, p));
}

/** A hand somewhere: the middle of the palm, its turn, and where the elbow points. */
interface Held {
  readonly at: Vector3;
  readonly turn: Quaternion;
  readonly elbow: Vector3;
}
const held = (): Held => ({ at: new Vector3(), turn: new Quaternion(), elbow: new Vector3(0.5, -1, 0.3) });

export interface Body {
  readonly rig: Rig;
  readonly moves: Moves;
  readonly girth: Girth;
  readonly swing: Swing;
  /** How late things come. */
  readonly loose: number;
}

export class Palm {
  readonly side: Side;
  /** What his arm is too short for, metres, in his own space. The trunk helps. */
  readonly lacks = new Vector3();
  readonly fingers = new Track(CURLS);
  readonly #more = [0, 0, 0, 0, 0, 0];
  readonly #curl = Array.from({ length: CURLS }, () => 0);
  readonly #body: Body;
  readonly #arm: Arm;
  readonly #joints: Record<'shoulder' | 'arm' | 'fore' | 'roll' | 'hand' | 'chest' | 'waist' | 'neck' | 'head', Joint>;
  readonly #long: number;
  readonly #way = new Track(1);
  readonly #share = new Track(1);
  /** Where it set off, in the space of the chest, so that it stays with him while he turns. */
  readonly #from = held();
  #to: Where | null = null;
  /** When nothing of it is left after it has been let go. */
  #leaves: number | null = null;
  /** It lay on something that is under it: up first, then away. */
  #lay = false;
  #arc = 0;
  #last: Vector3 | null = null;

  constructor(body: Body, arm: Arm) {
    this.#body = body;
    this.#arm = arm;
    this.side = arm.side;
    const joint = (name: string) => body.rig.joint(name);
    const s = arm.side;
    this.#joints = { shoulder: joint(`shoulder_${s}`), arm: joint(`arm_${s}`), fore: joint(`fore_${s}`), roll: joint(`roll_${s}`), hand: joint(`hand_${s}`), chest: joint('chest'), waist: joint('waist'), neck: joint('neck'), head: joint('head') };
    this.#long = this.#joints.fore.offset.length() + v1.copy(this.#joints.roll.offset).add(this.#joints.hand.offset).length();
  }

  // ---- What it is told

  /** 0 hangs, 1 is where it was sent. */
  get share(): number {
    return this.#share.now[0] as number;
  }

  get to(): Where | null {
    return this.#to;
  }

  /** On its way: 0 to 1. */
  get come(): number {
    return clamp(this.#way.now[0] as number, 0, 1);
  }

  /** `arc` is how far it goes round, as a share of the way. */
  send(to: Where, start: number, over: number, how: How, arc = 0.16): void {
    this.#lay = this.#lies();
    this.#sample();
    this.#to = to;
    this.#leaves = null;
    this.#way.set([0]);
    this.#way.go([1], start, over, how);
    this.#share.set([1]);
    this.#arc = arc;
    if (to.grip !== undefined) this.close(to.grip, start + over * 0.35, over * 0.65);
  }

  /** Let go: it falls back to where arms hang. */
  drop(start: number, over: number): void {
    if (this.#to === null) return;
    if (this.#lies()) {
      // An arm that fell from here would fall through the wing: it is taken back first.
      this.send(SPOTS.before_belly, start, over * 0.7, 'soft');
      this.#share.go([0], start + over * 0.45, over * 0.7, 'soft');
      this.close('rest', start, over);
      this.#leaves = start + over * 1.2;
      return;
    }
    this.#sample();
    this.#share.go([0], start, over, 'soft');
    this.#to = null;
    this.close('rest', start, over);
  }

  /** Is it on something, with something under it? */
  #lies(): boolean {
    return this.#to !== null && 'on' in this.#to && this.come > 0.5 && ((this.#to.palm ?? [0, -1, 0])[1] < -0.6);
  }

  close(grip: HandShape, start: number, over: number): void {
    this.fingers.go(curls(grip), start, over, 'soft');
  }

  /** On top of where it is, for this pose: `Nudge` and `Curl` in `frame.ts`. */
  more(nudge: readonly number[], curl: readonly number[]): void {
    for (let i = 0; i < 6; i++) this.#more[i] = nudge[i] ?? 0;
    for (let i = 0; i < CURLS; i++) this.#curl[i] = curl[i] ?? 0;
  }

  // ---- Once a pose

  tick(clock: number): void {
    const { swing } = this.#body;
    if (this.#leaves !== null && clock >= this.#leaves) this.#to = this.#leaves = null;
    this.#way.at(clock, swing);
    this.#share.at(clock);
    this.fingers.at(clock);
  }

  /** What his fingers do in this pose. */
  get curled(): Grip {
    const at = (i: number): number => (this.fingers.now[i] as number) + (this.#curl[i] as number);
    return [[at(0), at(1)], [at(2), at(3)], [at(4), at(5)], [at(6), at(7)], at(8)];
  }

  /** Bones after the last picture, as they are: `soften` has changed them. */
  #follow(): void {
    const { rig } = this.#body;
    const { arm, fore, roll, hand } = this.#joints;
    for (const joint of [arm, fore, roll, hand]) rig.follow(joint);
  }

  /** Where the palm is right now, in the space of the puppet. */
  now(to = new Vector3()): Vector3 {
    this.#follow();
    return this.#palm(to);
  }

  /**
   * Where it is going to be in this picture. Arms are bent one after the other, so whoever reaches for
   * the hand of an arm that is still to come would find it where that arm hangs.
   */
  led(to = new Vector3()): Vector3 {
    return this.#last !== null && (this.#share.now[0] as number) > 0.5 ? to.copy(this.#last) : this.now(to);
  }

  #palm(to: Vector3): Vector3 {
    const { hand } = this.#joints;
    q1.copy(hand.world).multiply(hand.rest.turn);
    return to.copy(hand.at).addScaledVector(v1.set(0, 1, 0).applyQuaternion(q1), 0.075 * hand.size).addScaledVector(v1.set(0, 0, 1).applyQuaternion(q1), 0.018 * hand.size);
  }

  #sample(): void {
    this.#follow();
    const { chest, arm, fore, hand } = this.#joints;
    const back = q2.copy(chest.world).invert();
    this.#palm(this.#from.at).sub(chest.at).applyQuaternion(back);
    this.#from.turn.copy(back).multiply(hand.world).multiply(hand.rest.turn);
    const { elbow } = this.#from;
    elbow.copy(fore.at).sub(v1.copy(arm.at).add(hand.at).multiplyScalar(0.5));
    // A straight arm has no elbow to speak of.
    if (elbow.length() < 0.03) elbow.set(way(this.side) * 0.5, -1, 0.6);
    elbow.normalize().applyQuaternion(back);
  }

  /** Where the way ends right now, in the space of the puppet. */
  #resolve(to: Where, out: Held): void {
    const { rig, moves } = this.#body;
    const w = way(this.side);
    const turn = (dir: Out, along: Quaternion | null, into: Vector3) => {
      into.set(w * dir[0], dir[1], -dir[2]);
      if (along !== null) into.applyQuaternion(along);
      return into;
    };
    let along: Quaternion | null = null;
    if ('on' in to) {
      const on = typeof to.on === 'function' ? to.on() : to.on;
      out.at.copy(on).sub(moves.root).applyAxisAngle(UP, (-moves.yaw * Math.PI) / 180);
    } else {
      this.#arm.place(to as ArmGoal, 0, out.at);
      along = to.from === 'head' ? this.#joints.head.world : to.from === 'neck' ? this.#joints.neck.world : to.from === 'chest' || to.from === 'waist' ? this.#joints.chest.world : rig.joint('hips').world;
    }
    const { fingers = [-0.1, -0.1, 1], palm = [-0.05, -1, 0], elbow = [0.7, -1, -0.2] } = to;
    frame(turn(fingers, along, v2), turn(palm, along, v3), out.turn);
    turn(elbow, along, out.elbow).normalize();
  }

  /** What `puppet.ts` gets: a place told from the neck, the one bone that no belly shifts. */
  goal(): ArmGoal {
    const { rig, loose } = this.#body;
    const { chest, neck, arm } = this.#joints;
    const w = way(this.side);
    const at = v4;
    const turn = q3;
    const elbow = v5;
    // As it was when it set off, carried along by the chest.
    at.copy(this.#from.at).applyQuaternion(chest.world).add(chest.at);
    turn.copy(chest.world).multiply(this.#from.turn);
    elbow.copy(this.#from.elbow).applyQuaternion(chest.world);
    this.lacks.set(0, 0, 0);
    let touches = 0;
    if (this.#to !== null) {
      this.#resolve(this.#to, there);
      const s = this.#way.now[0] as number;
      const inside = clamp(s, 0, 1);
      const far = there.at.distanceTo(at);
      // Metal, wood and one's own nose don't give way: nothing goes too far there.
      touches = 'on' in this.#to || this.#to.from === 'head' ? 1 : 0;
      const over = 'on' in this.#to ? v7.set(0, 0, -1).applyQuaternion(there.turn) : null;
      const below = over === null ? 0 : v8.copy(at).sub(there.at).dot(over);
      let bulge = Math.sin(Math.PI * inside) * far * this.#arc;
      if (over !== null && over.y > 0.6 && below < 0.05) {
        // Onto a wing from below: up beside it first, then over the edge. Never through the tin.
        const aside = v8.addScaledVector(over, -below);
        at.copy(there.at).addScaledVector(aside, 1 - ease((inside - 0.4) / 0.6)).addScaledVector(over, below * (1 - ease(inside * 2.2)) + 0.07 * Math.sin(Math.PI * inside));
        bulge = 0;
      } else if (this.#lay) {
        // Down from it: over the edge first. Up from it: up first.
        const [soon, late] = [ease(s * 1.8), ease((s - 0.4) / 0.6)];
        const [up, away] = there.at.y > at.y ? [soon, late] : [late, soon];
        at.set(at.x + (there.at.x - at.x) * away, at.y + (there.at.y - at.y) * up + 0.08 * Math.sin(Math.PI * inside), at.z + (there.at.z - at.z) * away);
        bulge = 0;
      } else at.lerp(there.at, touches === 1 ? inside : s);
      turn.slerp(there.turn, inside);
      elbow.lerp(there.elbow, inside);
      // Round the body on the way, and from outside onto whatever it is.
      const out = touches === 1 ? v6.set(0, 0, -1).applyQuaternion(there.turn).multiplyScalar(1.2) : v6.set(w * 0.7, 0.1, -0.8).applyQuaternion(chest.world);
      at.addScaledVector(out, bulge);
      if (inside > 0.02 && inside < 0.98) this.#outside(at, 4 * inside * (1 - inside));
      if ('on' in this.#to) {
        rig.follow(arm);
        const wrist = v2.copy(there.at).addScaledVector(v3.set(0, 1, 0).applyQuaternion(there.turn), -0.075).sub(arm.at);
        const short = wrist.length() - this.#long * 0.97;
        if (short > 0) this.lacks.copy(wrist).setLength(short * inside);
      }
    }
    const [out, up, front, twist, tip, sway] = this.#more as [number, number, number, number, number, number];
    at.add(v2.set(w * out, up, -front).multiplyScalar(0.01).applyQuaternion(chest.world));
    if (twist !== 0) turn.multiply(q1.setFromAxisAngle(v2.set(0, 1, 0), (-w * twist * Math.PI) / 180));
    if (tip !== 0) turn.multiply(q1.setFromAxisAngle(v2.set(1, 0, 0), (tip * Math.PI) / 180));
    if (sway !== 0) turn.multiply(q1.setFromAxisAngle(v2.set(0, 0, 1), (w * sway * Math.PI) / 180));
    // The wrist is a joint, not a weld: fingers point back to where they come from.
    const fingers = v2.set(0, 1, 0).applyQuaternion(turn);
    const palm = v3.set(0, 0, 1).applyQuaternion(turn);
    if (this.#last !== null) {
      const drag = v6.copy(at).sub(this.#last).multiplyScalar(-2.2 * loose * (1 - 0.75 * touches));
      if (drag.length() > 0.4) drag.setLength(0.4);
      fingers.add(drag).normalize();
    }
    // An arm that hangs isn't led, so there is nothing for the fingers to come after.
    this.#last = this.share === 0 ? null : (this.#last ?? new Vector3()).copy(at);
    const tell = (v: Vector3, back: Quaternion, scale = 1): Out => {
      v.applyQuaternion(back);
      return [w * v.x * scale, v.y * scale, -v.z * scale];
    };
    const fromChest = q1.copy(chest.world).invert();
    const place = tell(v6.copy(at).sub(neck.at), q2.copy(neck.world).invert(), 100);
    return { from: 'neck', at: place, fingers: tell(fingers, fromChest), palm: tell(palm, fromChest), elbow: tell(elbow, fromChest) };
  }

  /** Nobody pushes a hand through his own belly on the way from the hat to the nose. */
  #outside(at: Vector3, much: number): void {
    const { girth } = this.#body;
    const { waist } = this.#joints;
    const p = v2.copy(at).sub(waist.at).applyQuaternion(q1.copy(waist.world).invert());
    const high = waist.rest.at.y + p.y;
    const [wide, deep] = [girth.side(high) + 0.015, (p.z < 0 ? girth.front(high) : girth.back(high)) + 0.02];
    const [x, z] = [p.x / wide, (p.z + waist.rest.at.z) / deep];
    const r = Math.hypot(x, z);
    if (r >= 1 || r < 1e-3 || high > this.#joints.neck.rest.at.y) return;
    const push = (1 / r - 1) * Math.min(1, much * 1.6);
    p.x += p.x * push;
    p.z += (p.z + waist.rest.at.z) * push;
    at.copy(p.applyQuaternion(waist.world).add(waist.at));
  }
}

const there = held();
const m1 = new Matrix4();
const [q1, q2, q3] = [new Quaternion(), new Quaternion(), new Quaternion()] as const;
const [v1, v2, v3, v4, v5, v6, v7, v8, v9] = Array.from({ length: 9 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];
