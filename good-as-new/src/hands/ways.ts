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
import { Euler, Plane, Quaternion, Ray, Vector3 } from 'three';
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
/** The same where the bolt sits on something a hand could take hold of, and beside something it has nothing to do with. */
export const CROWDED = { own: 0.034, other: 0.02 } as const;
/** The same while the ring is still over that bolt: what one sees is what one means. */
const NEAR_READY = 0.075;
/** A line is never as exact as a click. */
const NEAR_LINE = 0.062;
/**
 * So far from the bolt, as share of the same height, going round it begins to count. Any less, and
 * the way out from a press a little beside the middle would already be half a turn.
 */
const ROUND = 0.07;

export class Ways {
  way: WayName = 'pull';
  /** How near a ray has to come to a bolt where it is on something a hand could take, too, in shares of the height of the picture. */
  crowded: (ray: Ray) => ((bolt: Bolt) => number) | null = () => null;
  /** Whether a line goes on from one to the other, or only passes over it. */
  alike: (first: Bolt, other: Bolt) => boolean = () => true;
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

  /** Somebody has pressed on a bolt and not let go. */
  get holding(): boolean {
    return this.#holding;
  }

  /** The bolt a ray means, if any. */
  under(ray: Ray, near: number | null = null, like: Bolt | null = null): Bolt | null {
    const crowd = near === null ? this.crowded(ray) : null;
    const { pointer } = this.#player;
    const at = pointer.screen(ray.origin.clone().addScaledVector(ray.direction, 1))!;
    let best: Bolt | null = null;
    let least = Infinity;
    for (const bolt of this.#work.bolts) {
      if (like !== null && !this.alike(like, bolt)) continue;
      const seen = pointer.screen(bolt.ring(0));
      if (seen === null) continue;
      const far = seen.distanceTo(at);
      const most = near ?? crowd?.(bolt) ?? NEAR;
      if (far < Math.min(least, most * pointer.size.y) && !this.#work.hides(bolt) && !this.#work.away(bolt)) [best, least] = [bolt, far];
    }
    return best;
  }

  /** What a press there takes hold of: what the ray means, what the hand is over at that moment, or one that lies in the dish. */
  meant(ray: Ray): Bolt | null {
    const { over, dish, bolts, away } = this.#work;
    const meant = this.under(ray) ?? (over !== null && this.under(ray, NEAR_READY) === over ? over : null);
    if (meant !== null) return meant;
    const lying = bolts.filter((bolt) => bolt.where === 'loose' && (bolt.astray || dish.things.has(bolt.loose)) && ray.distanceToPoint(bolt.at) < 0.02 && !away(bolt));
    return lying.sort((a, b) => ray.distanceToPoint(a.at) - ray.distanceToPoint(b.at))[0] ?? null;
  }

  /** Once a frame, after the player has moved. */
  frame(dt: number): void {
    const { pointer, gestures } = this.#player;
    // A press without any movement never becomes a gesture, but the ring is on the bolt all the same.
    if (this.#holding && !gestures.busy) this.#let();
    const ray = pointer.ray();
    this.#work.look(ray, this.#taken({ ray }) ? null : this.under(ray), dt);
  }

  #hold(bolt: Bolt, lying = false): void {
    this.#holding = true;
    this.#work.grab(bolt, lying);
  }

  /** Whether a press meant the bolt in the dish and not the hole it belongs in. Carrying one from there is no pull. */
  #lies(bolt: Bolt, { ray }: Press): boolean {
    return bolt.where === 'loose' && this.under(ray, NEAR_READY) !== bolt;
  }

  #let(): void {
    this.#holding = false;
    this.#work.release();
  }

  #bolt(press: Press, way: WayName): Bolt | null {
    if (this.way !== way || press.mode !== 'hand' || this.#taken(press)) return null;
    return this.meant(press.ray);
  }

  /** Metres the pointer goes from a press on, across what is there, as one sees it at the press. A head that leans over meanwhile is no pull. */
  #across({ ray: { origin, direction } }: Press, at: Vector3): (ray: Ray) => Vector3 {
    const { rig } = this.#player;
    const faces = () => new Quaternion().setFromEuler(new Euler(rig.pitch, rig.yaw, 0, 'YXZ'));
    const [eye, plane, faced] = [origin.clone(), new Plane().setFromNormalAndCoplanarPoint(direction, at), faces()];
    const meets = (way: Vector3) => new Ray(eye, way).intersectPlane(plane, new Vector3()) ?? at;
    const from = meets(direction).clone();
    return (ray) => meets(ray.direction.clone().applyQuaternion(faces().invert()).applyQuaternion(faced)).clone().sub(from);
  }

  #listenPull(): void {
    let bolt: Bolt | null = null;
    let across: ((ray: Ray) => Vector3) | null = null;
    let last = 0;
    let speed = 0;
    let then = 0;
    let line: Line | null = null;
    let opens = false;
    let lying = false;
    // One way always undoes a bolt and the opposite one does it up, wherever its handle happens to lie.
    const [way, shaft] = [new Vector3(), new Vector3()];
    this.#player.gestures.on('pull', {
      grab: (press) => {
        bolt = this.#bolt(press, 'pull');
        if (bolt === null) return null;
        [last, speed, then, line] = [0, 0, 0, null];
        opens = this.#work.known(bolt) >= LINE.after;
        lying = this.#lies(bolt, press);
        this.#hold(bolt, lying);
        // What one sees of a way is what counts of it, however slanted it lies. Otherwise two thumbs of mouse would be three of pull.
        const ahead = press.ray.direction;
        shaft.copy(this.#work.middle(bolt));
        way.crossVectors(bolt.out(), shaft);
        for (const each of [way, shaft]) each.addScaledVector(ahead, -each.dot(ahead)).normalize();
        across = this.#across(press, bolt.ring(0));
        return { at: bolt.ring(0) };
      },
      move: ({ ray, t }) => {
        if (bolt === null || across === null) return;
        const moved = across(ray);
        if (opens && this.#drawOn(bolt, (line ??= new Line(bolt, way, lying, this.#work.known(bolt) >= LINE.nips)), t, moved)) return;
        const far = moved.length();
        const right = far < 1e-6 ? 0 : moved.dot(way) / far;
        // Nobody pulls quite straight. Within a wide fan the whole pull counts.
        const counts = Math.abs(right) < PULL.along ? 0 : Math.sign(right) * Math.min(1, Math.abs(right) / PULL.sloppy);
        const pull = far * counts;
        const dt = t - then;
        if (dt > 0) speed += ((pull - last) / dt - speed) * Math.min(1, dt / 0.04);
        [last, then] = [pull, t];
        this.#work.wish({ pull, speed, strain: moved.dot(shaft) * (counts === 0 ? 1 : 0.35) });
      },
      end: () => this.#let(),
      cancel: () => this.#let(),
    });
  }

  /** Whether the cursor is past pulling, and draws a line over other bolts. */
  #drawOn(first: Bolt, line: Line, t: number, moved: Vector3): boolean {
    const before = line.going;
    const next = line.draw(t, moved, this.under(this.#player.pointer.ray(), NEAR_LINE, first));
    if (line.sense === null || !line.going) return false;
    if (!before) this.#work.goOn(line.sense);
    for (const bolt of next) this.#work.order({ bolt, sense: line.sense, nips: line.nips });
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
