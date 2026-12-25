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

const eased = (t: number): number => t * t * (3 - 2 * t);
/** The short way round. */
const round = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

export class Glance {
  readonly #player: Player;
  readonly #camera: PerspectiveCamera;
  #turns: { readonly face: Face; readonly beside: number | null; for: number } | null = null;
  #stood = { at: new Vector3(Infinity, 0, 0), for: 0 };

  constructor(player: Player, camera: PerspectiveCamera) {
    [this.#player, this.#camera] = [player, camera];
  }

  /** Once. Where one looks after that is one's own business. */
  at(face: Face): void {
    this.#player.leave();
    this.#turns = { face, beside: null, for: 0 };
  }

  /** So far to the side that a paper has room, on the side where they are already. */
  beside(face: Face): void {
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
    if (turns.for >= TAKES) this.#turns = null;
  }
}
