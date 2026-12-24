/**
 * Two ways of steering the hand, over the same bolts and the same `Work`.
 *
 *   pull    press on a bolt and pull the handle the way it should go. Draw on over its neighbours
 *           without letting go, and they do the same (`line.ts`)
 *   turn    press on a bolt and go round it with the cursor. For setting something *to* a place
 *
 * They only read gestures and say what is wished. That a bolt creaks, holds and jumps is not
 * theirs to decide.
 */
import { Plane, Vector3 } from 'three';
import type { Ray } from 'three';
import type { Press } from '../input/gestures/types.ts';
import type { Player } from '../world/camera/player.ts';
import type { Bolt } from './bolts.ts';
import { LINE, PULL } from './feel.ts';
import { Line } from './line.ts';
import type { Work } from './work.ts';

export type WayName = 'pull' | 'turn';
export const WAYS: readonly WayName[] = ['pull', 'turn'];

/** Share of the height of the picture within which a cursor means a bolt. */
const NEAR = 0.05;
/** The same where the bolt sits on something else a hand could take hold of. */
export const NEAR_CROWDED = 0.034;
/** So near the hand already goes there. Nothing else happens yet, so it may well be mistaken. */
const NEAR_READY = 0.11;
/** A line is never as exact as a click. */
const NEAR_LINE = 0.062;
/**
 * So far from the bolt, as share of the same height, going round it begins to count. Any less, and
 * the way out from a press a little beside the middle would already be half a turn.
 */
const ROUND = 0.07;

export class Ways {
  way: WayName = 'pull';
  readonly #player: Player;
  readonly #work: Work;
  /** Presses something else has a better claim to. */
  readonly #taken: (press: Pick<Press, 'ray'>) => boolean;
  #holding = false;

  constructor(player: Player, work: Work, taken: (press: Pick<Press, 'ray'>) => boolean) {
    this.#player = player;
    this.#work = work;
    this.#taken = taken;
    this.#listenPull();
    this.#listenTurn();
  }

  /** The bolt a ray means, if any. */
  under(ray: Ray, near = NEAR): Bolt | null {
    const { pointer } = this.#player;
    const at = pointer.screen(ray.origin.clone().addScaledVector(ray.direction, 1))!;
    let best: Bolt | null = null;
    let least = near * pointer.size.y;
    for (const bolt of this.#work.bolts) {
      if (this.#work.away(bolt)) continue;
      const seen = pointer.screen(bolt.ring(0));
      if (seen === null) continue;
      const far = seen.distanceTo(at);
      if (far < least) [best, least] = [bolt, far];
    }
    return best;
  }

  /** Once a frame, after the player has moved. */
  frame(dt: number): void {
    const { pointer, gestures } = this.#player;
    // A press without any movement never becomes a gesture, but the ring is on the bolt all the same.
    if (this.#holding && !gestures.busy) this.#let();
    const ray = pointer.ray();
    this.#work.look(ray, this.#taken({ ray }) ? null : (this.under(ray) ?? this.#next(ray)), dt);
  }

  #next(ray: Ray): Bolt | null {
    const bolt = this.under(ray, NEAR_READY);
    return bolt?.where === 'hole' ? bolt : null;
  }

  #hold(bolt: Bolt): void {
    this.#holding = true;
    this.#work.grab(bolt);
  }

  #let(): void {
    this.#holding = false;
    this.#work.release();
  }

  #bolt(press: Press, way: WayName): Bolt | null {
    if (this.way !== way || press.mode !== 'hand' || this.#taken(press)) return null;
    return this.under(press.ray);
  }

  #listenPull(): void {
    let bolt: Bolt | null = null;
    let last = 0;
    let speed = 0;
    let then = 0;
    let line: Line | null = null;
    let opens = false;
    this.#player.gestures.on('pull', {
      grab: (press) => {
        bolt = this.#bolt(press, 'pull');
        if (bolt === null) return null;
        [last, speed, then, line] = [0, 0, 0, null];
        opens = this.#work.done >= LINE.after;
        this.#hold(bolt);
        const [at, out] = [bolt.ring(0), bolt.out()];
        // On the plane the handle swings in, unless one looks along it.
        const flat = Math.abs(out.dot(press.ray.direction)) > 0.4;
        return { at, plane: new Plane().setFromNormalAndCoplanarPoint(flat ? out : press.ray.direction, at) };
      },
      move: ({ moved, t }) => {
        if (bolt === null || moved === null) return;
        const { out, along } = this.#work.handle();
        const way = new Vector3().crossVectors(out, along);
        if (opens && this.#drawOn((line ??= new Line(bolt, way.clone())), t, moved)) return;
        const far = moved.length();
        const right = far < 1e-6 ? 0 : moved.dot(way) / far;
        // Nobody pulls quite straight. Within a wide fan the whole pull counts.
        const counts = Math.abs(right) < PULL.along ? 0 : Math.sign(right) * Math.min(1, Math.abs(right) / PULL.sloppy);
        const pull = far * counts;
        const dt = t - then;
        if (dt > 0) speed += ((pull - last) / dt - speed) * Math.min(1, dt / 0.04);
        [last, then] = [pull, t];
        this.#work.wish({ pull, speed, strain: moved.dot(along) * (counts === 0 ? 1 : 0.35) });
      },
      end: () => this.#let(),
      cancel: () => this.#let(),
    });
  }

  /** Whether the cursor is past pulling, and draws a line over other bolts. */
  #drawOn(line: Line, t: number, moved: Vector3): boolean {
    const before = line.going;
    const next = line.draw(t, moved, this.under(this.#player.pointer.ray(), NEAR_LINE));
    if (line.sense === null || !line.going) return false;
    if (!before) this.#work.goOn(line.sense);
    for (const bolt of next) this.#work.order({ bolt, sense: line.sense });
    return true;
  }

  #listenTurn(): void {
    this.#player.gestures.on('turn', {
      grab: (press) => {
        const bolt = this.#bolt(press, 'turn');
        if (bolt === null) return null;
        this.#hold(bolt);
        return { centre: bolt.ring(0), axis: bolt.out(), dead: ROUND * this.#player.pointer.size.y };
      },
      move: ({ angle, rate, radius }) => this.#work.wish({ pull: 0, speed: rate * radius, strain: 0, round: { angle, radius } }),
      end: () => this.#let(),
      cancel: () => this.#let(),
    });
  }
}
