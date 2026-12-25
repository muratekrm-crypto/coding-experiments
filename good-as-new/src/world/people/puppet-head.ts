/** Where a head is turned to and what the bones of a face do: looks and moods become turns. */
import { Quaternion, Vector3 } from 'three';
import type { Face } from './face.ts';
import { Late } from './puppet-moves.ts';
import type { Moves } from './puppet-moves.ts';
import { SIDES, turned, way } from './puppet-rig.ts';
import type { Rig, Side } from './puppet-rig.ts';

const DEG = 180 / Math.PI;
const clamp = (x: number, low: number, high: number): number => Math.min(high, Math.max(low, x));

/** An eye as it was modelled, with what moves round it. */
export interface Socket {
  /** How far the lids are from where he looks, degrees, and how the corners slant. */
  open: number;
  below: number;
  slant: number;
  /** Radius of the eye, metres. */
  ball: number;
  /** Points along the lower edge of the brow, four numbers each: x, y, z, and how much it follows its bone there. */
  brow: readonly number[];
}

/** Eyes that are torn open look alike on everybody, however heavy the lids are when nothing happens: degrees. */
const WIDE = 37;
/** Metres that a head comes down for every degree it is raised. */
const SINKS = 0.0006;

export class Head {
  readonly #rig: Rig;
  readonly #sockets: Record<Side, Socket>;
  readonly #yaw = new Late(0.2, 0.86);
  readonly #pitch = new Late(0.22, 0.88);
  readonly #chest = new Late(0.1, 0.62);
  /** What he looks at, in the space of the puppet. */
  readonly #at = new Vector3();
  /** How long the neck is, metres. */
  readonly #high: number;

  /** `rig` as it was built for this person. */
  constructor(rig: Rig, sockets: Record<Side, Socket>) {
    this.#rig = rig;
    this.#high = rig.joint('head').offset.y;
    this.#sockets = sockets;
  }

  /** The eyes are there first, the head comes after them, and the chest only if it is worth it. */
  turn(face: Face, moves: Moves, at: Vector3 | null, toLocal: Quaternion, poses: number): void {
    const head = this.#rig.joint('head');
    let [yaw, pitch] = [0, 0];
    // Nothing in particular: straight on, a little downwards.
    if (at === null) this.#at.set(head.at.x, head.at.y - 0.25, head.at.z - 3);
    else {
      this.#at.copy(at).sub(moves.root).applyQuaternion(toLocal);
      const to = v1.copy(this.#at);
      to.y -= head.at.y + 0.03;
      to.x -= head.at.x;
      to.z -= head.at.z;
      // What he holds under his nose is before him, however far he bends over it: nobody turns round to see his own hands.
      if (to.y < -0.1 && Math.hypot(to.x, to.z) < 0.25) to.z = Math.min(to.z, -0.12);
      // Behind him: he looks as far round as he can.
      yaw = clamp(Math.atan2(-to.x, -to.z) * DEG, -100, 100);
      pitch = Math.atan2(to.y, Math.hypot(to.x, to.z)) * DEG;
    }
    const [turn, nod] = [this.#yaw, this.#pitch];
    const twist = this.#chest.follow(Math.abs(yaw) > 28 ? (yaw - Math.sign(yaw) * 28) * 0.45 : 0, poses);
    const before = turn.now;
    turn.follow(clamp(yaw * 0.78, -62, 62) - twist * 0.8, poses);
    nod.follow(clamp(pitch * 0.7, -32, 26), poses);
    if (poses > 0) face.advance(poses, Math.abs(turn.now - before) > 5 * poses);
    const [up, left, lean] = face.now.head;
    const more = (name: string, x: number, y: number, z: number) => this.#rig.joint(name).turn.premultiply(turned(x, y, z, q1));
    // Nearer: from the hips up, and the face stays level.
    const bow = face.now.near * 1.15;
    more('waist', -bow * 0.5, 0, 0);
    more('chest', -bow * 0.5, twist, 0);
    // A head that is raised lies back on its neck, it doesn't grow out of the collar.
    head.offset.y = this.#high - clamp(nod.now + up, 0, 40) * SINKS;
    more('neck', nod.now * 0.35 + up * 0.35 - bow * 0.6, turn.now * 0.42 + left * 0.4, lean * 0.35 - turn.now * 0.03);
    more('head', nod.now * 0.65 + up * 0.65 + bow * 1.6, turn.now * 0.58 + left * 0.6, lean * 0.65);
  }

  /** Eyes, lids, brows, cheeks and jaw. */
  features({ now }: Face): void {
    const rig = this.#rig;
    const [strayLeft, strayUp] = now.stray;
    const back = q1.copy(rig.joint('head').world).invert();
    SIDES.forEach((side, i) => {
      const w = way(side);
      const k = i as 0 | 1;
      // What the head has not done is left to the eyes, to each of them alone: they meet in what is near.
      // They never go further than eyes go.
      const eye = rig.joint(`eye_${side}`);
      rig.follow(eye);
      const to = v1.copy(this.#at).sub(eye.at).applyQuaternion(back);
      const left = clamp(Math.atan2(-to.x, -to.z) * DEG + strayLeft, -34, 34);
      const up = clamp(Math.atan2(to.y, Math.hypot(to.x, to.z)) * DEG + strayUp, -25, 21);
      turned(up, left, 0, eye.turn);
      rig.follow(eye);
      const socket = this.#sockets[side];
      const { open, below, slant } = socket;
      // Lids ride on the eye. Shut, both are at one line below the middle: the lower one comes up the last of the way,
      // or white would look out between them.
      const meet = below * 0.62 + up * 0.35;
      const more = now.lids[k] - 1;
      const upper = open + up * 0.55 + (more > 0 ? (more / 0.4) * Math.max(WIDE - open, 6) : more * (open + up * 0.55 - meet));
      const raised = below + up * 0.35 + now.under[k] * -below * 0.6;
      const lower = raised + Math.max(0, meet - raised) * clamp(1 - now.lids[k] * 2.2, 0, 1);
      const axis = v1.set(Math.cos(slant / DEG), -w * Math.sin(slant / DEG), 0);
      rig.joint(`lid_${side}`).turn.setFromAxisAngle(axis, (Math.max(upper, lower) - open) / DEG);
      rig.joint(`under_${side}`).turn.setFromAxisAngle(axis, (lower - below) / DEG);
      const high = now.brows[k];
      const knit = now.knit[k];
      // Anger has to win against brows that are made to look worried.
      const cross = Math.max(0, knit);
      this.#brow(side, high * (high > 0 ? 9.5 : 7.5) - cross * 4, w * cross * 6, w * (knit > 0 ? knit * 28 : knit * 17));
      const ear = rig.find(`ear_${side}`);
      if (ear !== null) turned(now.ears[k] * 5, w * now.ears[k] * 15, w * now.ears[k] * 5, ear.turn);
      const cheek = now.cheeks[k];
      turned(cheek * 8, -w * cheek * 2, 0, rig.joint(`cheek_${side}`).turn);
    });
    turned(-now.jaw, 0, 0, rig.joint('jaw').turn);
  }

  /** Slides a brow over the bone. It stops at the edge of the socket: below that would be the eye. */
  #brow(side: Side, up: number, inwards: number, lean: number): void {
    const { ball, brow } = this.#sockets[side];
    const joint = this.#rig.joint(`brow_${side}`);
    const eye = this.#rig.joint(`eye_${side}`).rest.at;
    const [wide, high] = [ball * 1.1, ball * 0.78];
    let lifted = 0;
    for (let round = 0; round < 3; round++) {
      turned(up + lifted, inwards, lean, joint.turn);
      let more = 0;
      for (let i = 0; i < brow.length; i += 4) {
        const share = brow[i + 3] as number;
        const p = v1.set(brow[i] as number, brow[i + 1] as number, brow[i + 2] as number).sub(joint.rest.at);
        const from = v2.copy(p);
        p.applyQuaternion(joint.turn).lerp(from, 1 - share).add(joint.rest.at);
        const beside = (p.x - eye.x) / wide;
        if (Math.abs(beside) >= 1) continue;
        const below = eye.y + high * Math.sqrt(1 - beside * beside) - p.y;
        more = Math.max(more, ((below / Math.max(joint.rest.at.z - p.z, 0.04)) * DEG) / Math.max(share, 0.3));
      }
      if (more < 0.05) return;
      lifted += more;
    }
    turned(up + lifted, inwards, lean, joint.turn);
  }
}

const q1 = new Quaternion();
const v1 = new Vector3();
const v2 = new Vector3();
