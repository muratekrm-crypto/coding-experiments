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
/** And upwards: a head so far above the middle leaves room for the hands under it, also when somebody small stands close to you. From the middle up to `HIGH` it may stay where it is. */
const [ABOVE, HIGH] = [0.3, 0.5] as const;
/** Whoever doesn't get farther than that, metres, for so many seconds, has stopped. */
const [SWAYS, STOPS] = [0.15, 0.5] as const;

/** One goes along with somebody: for so many seconds at most, from so many degrees on, and so much of it in a second. */
const [FOLLOWS, OFF, SOFT] = [20, MathUtils.degToRad(8), 3.5] as const;
/** Metres from which on whoever has answered you is on their way, and nobody stares after them. */
const GONE = 3;
/** Radians and metres. Somebody who moves the mouse or walks looks where they want to. */
const [TURNED, WALKED] = [0.003, 0.03] as const;

const eased = (t: number): number => t * t * (3 - 2 * t);
/** The short way round. */
const round = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Whose face it is, where in the picture one wants it, in shares of half of it, and up to how many metres away one cares. */
interface Aim {
  readonly face: Face;
  readonly aside: number;
  readonly above: number;
  readonly near: number;
}

export class Glance {
  readonly #player: Player;
  readonly #camera: PerspectiveCamera;
  #turns: (Aim & { for: number }) | null = null;
  #follows: (Aim & { for: number; yaw: number; pitch: number; readonly eye: Vector3 }) | null = null;
  #stood = { at: new Vector3(Infinity, 0, 0), for: 0 };

  constructor(player: Player, camera: PerspectiveCamera) {
    [this.#player, this.#camera] = [player, camera];
  }

  /** And goes along with them while they come over. Whoever looks somewhere else then does so: that is one's own business. */
  at(face: Face): void {
    this.#player.leave();
    this.#looks({ face, aside: 0, above: 0, near: Infinity });
  }

  /** Somebody comes with something for you: one sees who it is, and then what is in their hand. */
  brings(face: Face): void {
    this.#player.leave();
    this.#looks({ face, aside: 0, above: ABOVE, near: Infinity });
  }

  /** You have said it, and now one sees all of them: the face they make, and the hand with the money. */
  answers(face: Face): void {
    this.#player.leave();
    this.#looks({ face, aside: 0, above: ABOVE, near: GONE });
  }

  /** So far to the side that a paper has room, on the side where they are already. */
  beside(face: Face): void {
    const at = face();
    this.#follows = null;
    if (at === null || this.#player.rig.dock !== null) return;
    const { x, y, z } = at.clone().project(this.#camera);
    const aim = { face, aside: this.side(at) === 'left' ? -CLEAR : CLEAR, above: ABOVE, near: Infinity };
    if (z < 1 && Math.abs(x) > CLEAR && Math.abs(x) < EDGE && y > 0 && y < HIGH) this.#follow(aim);
    else this.#looks(aim);
  }

  #looks(aim: Aim): void {
    this.#follows = null;
    this.#turns = { ...aim, for: 0 };
  }

  #follow({ face, aside, above, near }: Aim): void {
    const { look, eye } = this.#player.rig;
    this.#follows = { face, aside, above, near, for: 0, yaw: look.yaw, pitch: look.pitch, eye: eye.clone() };
  }

  /** How far one has to turn until the face is where one wants it. */
  #off({ aside, above }: Aim, at: Vector3): { readonly yaw: number; readonly pitch: number } {
    const { eye, yaw, pitch } = this.#player.rig;
    const [x, y, z] = [at.x - eye.x, at.y - eye.y, at.z - eye.z];
    const half = Math.tan(MathUtils.degToRad(this.#camera.fov / 2));
    const side = Math.atan(aside * half * this.#camera.aspect);
    return { yaw: round(Math.atan2(-x, -z) + side - yaw), pitch: Math.atan2(y, Math.hypot(x, z) * Math.cos(side)) - Math.atan(above * half) - pitch };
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
    if (own || (follows.for += dt) > FOLLOWS || Math.hypot(at.x - rig.eye.x, at.z - rig.eye.z) > follows.near) {
      this.#follows = null;
      return;
    }
    const share = 1 - Math.exp(-SOFT * dt);
    const rest = (off: number): number => (off - MathUtils.clamp(off, -OFF, OFF)) * share;
    const { yaw, pitch } = this.#off(follows, at);
    rig.turn(rest(yaw), rest(pitch));
    [follows.yaw, follows.pitch] = [rig.look.yaw, rig.look.pitch];
  }

  #turn(dt: number): void {
    const turns = this.#turns;
    const at = turns?.face() ?? null;
    if (turns === null || at === null) return;
    const { rig } = this.#player;
    const [before, now] = [eased(turns.for / TAKES), eased(Math.min(1, (turns.for + dt) / TAKES))];
    const share = (now - before) / (1 - before);
    const { yaw, pitch } = this.#off(turns, at);
    rig.turn(yaw * share, pitch * share);
    turns.for += dt;
    if (turns.for < TAKES) return;
    this.#turns = null;
    this.#follow(turns);
  }
}
