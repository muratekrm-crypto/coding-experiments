/**
 * One looks at whoever one talks to. Nobody shakes a hand over an open engine: one straightens up. And before one
 * says what one has to say about a car, one has them beside the paper and not behind it.
 */
import { MathUtils, Vector3 } from 'three';
import type { PerspectiveCamera } from 'three';
import type { Player } from '../../../camera/player.ts';

type Face = () => Vector3 | null;

/** Seconds from the engine to a face. */
const TAKES = 0.9;
/** Shares of half the picture: where a face stays clear of a paper on the other side, and up to where it isn't at the edge. */
const [CLEAR, EDGE] = [0.55, 0.85] as const;
/** Whoever doesn't get farther than that, metres, for so many seconds, has stopped. */
const [SWAYS, STOPS] = [0.15, 0.5] as const;

/** One goes along with whoever comes over: for so many seconds at most, from so many degrees off the middle on, and so much of it in a second. */
const [FOLLOWS, OFF, SOFT] = [12, MathUtils.degToRad(8), 3.5] as const;
/** Radians and metres. Somebody who moves the mouse or walks looks where they want to. */
const [TURNED, WALKED] = [0.003, 0.03] as const;

const eased = (t: number): number => t * t * (3 - 2 * t);
/** The short way round. */
const round = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

export class Glance {
  readonly #player: Player;
  readonly #camera: PerspectiveCamera;
  #turns: { readonly face: Face; readonly beside: number | null; for: number } | null = null;
  #follows: { readonly face: Face; for: number; yaw: number; pitch: number; readonly eye: Vector3 } | null = null;
  #stood = { at: new Vector3(Infinity, 0, 0), for: 0 };

  constructor(player: Player, camera: PerspectiveCamera) {
    [this.#player, this.#camera] = [player, camera];
  }

  /** And goes along with them while they come over. Whoever looks somewhere else then does so: that is one's own business. */
  at(face: Face): void {
    this.#player.leave();
    this.#follows = null;
    this.#turns = { face, beside: null, for: 0 };
  }

  /** So far to the side that a paper has room, on the side where they are already. */
  beside(face: Face): void {
    this.#follows = null;
    const at = face();
    if (at === null || this.#player.rig.dock !== null) return;
    const { x, z } = at.clone().project(this.#camera);
    if (z < 1 && Math.abs(x) > CLEAR && Math.abs(x) < EDGE) return;
    this.#turns = { face, beside: this.side(at) === 'left' ? -CLEAR : CLEAR, for: 0 };
  }

  /** On which side of you somebody is. */
  side(at: Vector3): 'left' | 'right' {
    const { x, z } = at.clone().project(this.#camera);
    // Behind you the picture is the other way round.
    return (z < 1 ? x : -x) < 0 ? 'left' : 'right';
  }

  /** Whether whoever one has to do with stands there, and isn't on the way any more. */
  get stands(): boolean {
    return this.#stood.for > STOPS;
  }

  /** `other`: the face of whoever one has to do with. */
  step(dt: number, other: Vector3 | null): void {
    const { at: before } = this.#stood;
    if (other !== null && Math.hypot(other.x - before.x, other.z - before.z) > SWAYS) this.#stood = { at: other.clone(), for: 0 };
    else this.#stood.for += dt;
    this.#turn(dt);
    this.#goesAlong(dt);
  }

  #goesAlong(dt: number): void {
    const follows = this.#follows;
    const at = follows?.face() ?? null;
    if (follows === null || at === null) return;
    const { rig } = this.#player;
    // Straightening up isn't walking.
    if (rig.way !== null) follows.eye.copy(rig.eye);
    const own = Math.abs(rig.look.yaw - follows.yaw) + Math.abs(rig.look.pitch - follows.pitch) > TURNED || Math.hypot(rig.eye.x - follows.eye.x, rig.eye.z - follows.eye.z) > WALKED;
    if (own || (follows.for += dt) > FOLLOWS) {
      this.#follows = null;
      return;
    }
    const [x, y, z] = [at.x - rig.eye.x, at.y - rig.eye.y, at.z - rig.eye.z];
    const share = 1 - Math.exp(-SOFT * dt);
    const rest = (off: number): number => (off - MathUtils.clamp(off, -OFF, OFF)) * share;
    rig.turn(rest(round(Math.atan2(-x, -z) - rig.yaw)), rest(Math.atan2(y, Math.hypot(x, z)) - rig.pitch));
    [follows.yaw, follows.pitch] = [rig.look.yaw, rig.look.pitch];
  }

  #turn(dt: number): void {
    const turns = this.#turns;
    const at = turns?.face() ?? null;
    if (turns === null || at === null) return;
    const { rig } = this.#player;
    const [before, now] = [eased(turns.for / TAKES), eased(Math.min(1, (turns.for + dt) / TAKES))];
    const share = (now - before) / (1 - before);
    const [x, y, z] = [at.x - rig.eye.x, at.y - rig.eye.y, at.z - rig.eye.z];
    const { fov, aspect } = this.#camera;
    const aside = turns.beside === null ? 0 : Math.atan(turns.beside * Math.tan(MathUtils.degToRad(fov / 2)) * aspect);
    rig.turn(round(Math.atan2(-x, -z) + aside - rig.yaw) * share, turns.beside === null ? (Math.atan2(y, Math.hypot(x, z)) - rig.pitch) * share : 0);
    turns.for += dt;
    if (turns.for < TAKES) return;
    this.#turns = null;
    if (turns.beside === null) this.#follows = { face: turns.face, for: 0, yaw: rig.look.yaw, pitch: rig.look.pitch, eye: rig.eye.clone() };
  }
}
