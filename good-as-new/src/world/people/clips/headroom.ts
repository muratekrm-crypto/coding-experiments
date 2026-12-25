/**
 * Nobody's head goes through a roof.
 *
 * A Keklik is lower than most of its owners: whoever sits in it sits as low as he has to, and whoever
 * puts his head out of the window goes below the frame first. It is worked out from this one pose,
 * without a memory, so it is the same after loading, and no clip has to know how tall anybody is.
 */
import type { BufferAttribute } from 'three';
import { Quaternion, Vector3 } from 'three';
import { turned } from '../puppet-rig.ts';
import type { Puppet } from '../puppet.ts';

/** As small as a back can make itself: degrees for each joint. The face stays where it looks. */
const SMALL = { waist: -34, chest: -27, neck: -18, head: 48 } as const;
const BENDS = Object.keys(SMALL) as (keyof typeof SMALL)[];

export class Headroom {
  readonly #puppet: Puppet;
  /** A head with its hair is a ball for this: how big, and how far above the bone its middle is. */
  readonly #ball: number;
  readonly #up: number;

  constructor(puppet: Puppet) {
    this.#puppet = puppet;
    const points = puppet.mesh.geometry.getAttribute('position') as BufferAttribute;
    const middle = puppet.rig.joint('head').rest.at.z;
    let [top, wide] = [0, 0];
    for (let i = 0; i < points.count; i++) top = Math.max(top, points.getY(i));
    for (let i = 0; i < points.count; i++) if (points.getY(i) > top - 0.1) wide = Math.max(wide, Math.abs(points.getX(i)), Math.abs(points.getZ(i) - middle));
    this.#ball = Math.min(0.17, Math.max(0.11, wide + 0.01));
    this.#up = top - puppet.rig.joint('head').rest.at.y - this.#ball;
  }

  /** `rail` is the lower edge of the roof above the window, `ceiling` the roof above the seat: both as the puppet has them. */
  fits(rail: Vector3, ceiling: Vector3, share: number): void {
    const { rig } = this.#puppet;
    const r = this.#ball;
    const joints = BENDS.map((name) => rig.joint(name));
    const as = joints.map(({ turn }) => turn.clone());
    const inside = across.copy(ceiling).sub(rail).setY(0);
    const wide = inside.length();
    inside.divideScalar(wide);
    const lacks = (much: number): number => {
      joints.forEach((joint, i) => {
        joint.turn.copy(as[i] as Quaternion);
        if (much > 0) joint.turn.premultiply(turned(SMALL[BENDS[i] as keyof typeof SMALL] * much, 0, 0, bent));
        rig.follow(joint);
      });
      const head = joints[3] as (typeof joints)[number];
      ball.set(0, this.#up, 0).applyQuaternion(head.world).add(head.at);
      const far = at.copy(ball).sub(rail).dot(inside);
      if (far < -r) return 0;
      const below = rail.y - Math.sqrt(Math.max(0, r * r - far * far));
      const roof = far > 0 ? ceiling.y - r - (ceiling.y - rail.y) * Math.max(0, 1 - far / wide) ** 2 : Infinity;
      return ball.y - Math.min(below, roof);
    };
    if (lacks(0) <= 0) return;
    let [low, high] = [0, 1];
    for (let i = 1; i <= 6; i++) {
      if (lacks(i / 6) > 0) continue;
      [low, high] = [(i - 1) / 6, i / 6];
      break;
    }
    for (let i = 0; i < 6; i++) {
      const half = (low + high) / 2;
      if (lacks(half) > 0) low = half;
      else high = half;
    }
    lacks(high * share);
  }
}

const bent = new Quaternion();
const [across, ball, at] = [new Vector3(), new Vector3(), new Vector3()] as const;
