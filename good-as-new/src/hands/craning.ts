/**
 * Somebody feels for a bolt that sits behind something, and their head goes after the finger: it leans
 * over, shoulders and all, until the eye sees what the hand has found. There it stays for whoever wants
 * to undo that bolt, and goes back when the hands have something else to do.
 */
import { Euler, Quaternion, Vector3 } from 'three';
import { aimAt } from '../world/camera/docks.ts';
import type { Rig } from '../world/camera/rig.ts';
import type { Bolt } from './bolts.ts';
import { clamp, soft } from './ease.ts';
import { CRANES } from './feel.ts';
import { STAND } from './stand.ts';
import type { Work } from './work.ts';

/** From here on, in radians below the horizon, a head turns less and less for what it looks down at, and from there not at all. */
const STEEP = [1.1, 1.4] as const;

/** Metres a head goes for a bolt, or null for one that needs no looking for. Nought is for one that nobody sees from anywhere: that is only felt. */
type Leans = (bolt: Bolt) => Vector3 | null;

const listed: Leans = ({ spot: { id } }) => {
  const by = CRANES.to[id];
  return by === undefined ? null : new Vector3(...by);
};

/** Where one looks for it. Nobody turns their head after one that flies into the dish. */
const belongs = (bolt: Bolt): Vector3 => (bolt.in ? bolt.at : bolt.ring(0));

/**
 * What the eye has to turn to so that `to` stays where it is in the picture when the head goes `by`. Whoever looks nearly
 * straight down at something sees it from any side, and the picture would swing round it, under a pull that has begun, too.
 * So the steeper it gets, the less the head turns: it only nods.
 */
function steadied(by: Vector3, to: Vector3): Vector3 {
  const own = new Vector3(...STAND.at);
  const [before, now] = [to.clone().sub(own), to.clone().sub(own).sub(by)];
  const steep = soft(clamp((Math.atan2(-now.y, Math.hypot(now.x, now.z)) - STEEP[0]) / (STEEP[1] - STEEP[0]), 0, 1));
  if (steep === 0) return to;
  const [faced, faces] = [before, now].map(({ x, z }) => Math.atan2(x, z)) as [number, number];
  const turn = Math.atan2(Math.sin(faces - faced), Math.cos(faces - faced)) * (1 - steep);
  const ahead = now.x * Math.sin(faced + turn) + now.z * Math.cos(faced + turn);
  const nod = Math.atan2(now.y, ahead) - Math.atan2(before.y, Math.hypot(before.x, before.z));
  // Right before the eye, so far aside and down from the way it has come.
  const far = by.length();
  const [yaw, pitch] = [Math.atan2(by.x, by.z) + turn, clamp(Math.asin(by.y / far) + nod, -1.57, 1.57)];
  return new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(far * 1e-3).add(own).add(by);
}

/** How a head that goes `by` for something is turned, against one that stands. */
export function gazed(by: Vector3, to: Vector3): Quaternion {
  if (by.lengthSq() === 0) return new Quaternion();
  const point = steadied(by, to).toArray();
  const [look, here, there] = [aimAt(STAND.at, STAND.to), aimAt(STAND.at, point), aimAt(new Vector3(...STAND.at).add(by).toArray(), point)];
  const turned = (yaw: number, pitch: number) => new Quaternion().setFromEuler(new Euler(pitch, yaw, 0, 'YXZ'));
  return turned(look.yaw + there.yaw - here.yaw, look.pitch + there.pitch - here.pitch).multiply(turned(look.yaw, look.pitch).invert());
}

export class Craning {
  readonly #work: Work;
  readonly #rig: Rig;
  readonly #leans: Leans;
  #bolt: Bolt | null = null;
  /** Seconds it still stays there. */
  #left = 0;
  /** Share of the way from where the head was to where it goes, and what it looks at meanwhile. */
  #way = 1;
  readonly #from = { by: new Vector3(), to: new Vector3() };
  readonly #goal = { by: new Vector3(), to: new Vector3() };
  /** What it is about just now. */
  readonly #to = new Vector3();

  constructor(work: Work, rig: Rig, leans = listed) {
    [this.#work, this.#rig, this.#leans] = [work, rig, leans];
  }

  /** The hidden one a finger has just been on: now one knows where it is. */
  get found(): Bolt | null {
    return this.#left > 0 ? this.#bolt : null;
  }

  /** A finger goes to this one, or a tool. The head goes along if one doesn't see it as one stands. */
  after(bolt: Bolt): void {
    if (bolt !== this.#bolt) {
      const by = this.#leans(bolt);
      if (by === null) {
        this.#left = 0;
        return;
      }
      this.#bolt = bolt;
      this.#go(by, belongs(bolt));
    }
    this.#left = CRANES.stays;
  }

  #go(by: Vector3, to: Vector3): void {
    const { crane } = this.#rig;
    this.#from.by.copy(crane.by);
    this.#from.to.copy(crane.by.lengthSq() > 0 ? this.#to : to);
    this.#goal.by.copy(by);
    this.#goal.to.copy(to);
    this.#way = 0;
  }

  /** Back at once: somebody stands somewhere else, or in another game. */
  stop(): void {
    this.#bolt = null;
    [this.#left, this.#way] = [0, 1];
    this.#goal.by.set(0, 0, 0);
    this.#show(this.#goal);
  }

  /** `still`: somebody wants a picture that doesn't move by itself. */
  step(dt: number, still: boolean): void {
    const bolt = this.#bolt;
    if (bolt === null && this.#way >= 1) return;
    const { here, task } = this.#work;
    if (bolt !== null) {
      if (!here || (task !== null && task.bolt !== bolt.spot.id)) this.#left = 0;
      else if (task === null) this.#left -= dt;
      else this.#left = CRANES.stays;
      if (this.#left <= 0) {
        this.#bolt = null;
        this.#go(new Vector3(), this.#goal.to);
      } else this.#goal.to.copy(belongs(bolt));
    }
    this.#way = still ? 1 : clamp(this.#way + dt / CRANES.seconds, 0, 1);
    const share = soft(this.#way);
    this.#show({ by: this.#from.by.clone().lerp(this.#goal.by, still ? 0 : share), to: this.#from.to.clone().lerp(this.#goal.to, share) });
  }

  #show({ by, to }: { readonly by: Vector3; readonly to: Vector3 }): void {
    const { crane } = this.#rig;
    this.#to.copy(to);
    crane.to.copy(by.lengthSq() > 0 ? steadied(by, to) : to);
    crane.by.copy(by);
    const turned = gazed(by, to);
    for (const { aside, gaze } of Object.values(this.#work.limbs)) {
      aside.copy(by);
      gaze.copy(turned);
    }
  }
}
