/**
 * What moves inside a car because of whoever sits in it or reaches in: the key with all that hangs from it, the
 * knobs of the choke and of the lights, and the glass of the driver's door with its winder. Where the rules have a
 * key it is at once. Here it goes there as fast as a hand turns it.
 */
import { Quaternion, Vector3 } from 'three';
import type { Object3D } from 'three';
import { Key } from '../../../hands/verbs/seat.ts';
import type { Dash, Knob } from '../../../hands/verbs/seat.ts';
import type { CarRun } from '../../../sim/index.ts';
import type { CarView } from '../../car/view.ts';

type Controls = CarRun['live']['controls'];
type Three = readonly [number, number, number];

/** Seconds to a third of the way: a knob that somebody pulls, and a choke that is pushed in with care. */
const [PULLS, CHOKES] = [0.035, 0.16];
/** Seconds a window takes to go all the way, and how much of that it needs to get going and to stop. */
const [WINDS, EASES] = [1.7, 0.18];
/** Metres before the middle of the wheel where a palm lies on it, and before that of a knob: fingers reach past what they hold, and behind it is sheet. */
const [HUB, KNOB] = [0.022, 0.016];

/** Where things were before anybody had touched them. Bodies are handed on, and so nobody finds that out anew. */
const untouched = new WeakMap<Object3D, { readonly at: Vector3; readonly turned: Quaternion }>();
function rest(node: Object3D): { readonly at: Vector3; readonly turned: Quaternion } {
  const known = untouched.get(node) ?? { at: node.position.clone(), turned: node.quaternion.clone() };
  untouched.set(node, known);
  return known;
}

const near = (goal: number, now: number, dt: number, time: number): number => (Math.abs(goal - now) < 0.002 ? goal : now + (goal - now) * (1 - Math.exp(-dt / time)));

export class Inside {
  readonly key: Key;
  readonly #view: CarView;
  readonly #nodes: Readonly<Record<'key' | 'ring' | 'keyGrip' | 'lights' | 'wheel', Object3D>>;
  /** The glass where it is when it is up, and how far down it goes. */
  readonly #glass: { readonly node: Object3D; readonly up: Vector3; readonly way: Vector3 } | null;
  readonly #hangs: Quaternion;
  /** How far down it is, and how fast it goes. */
  #down = 0;
  #speed = 0;
  readonly #at = { choke: 0, lights: 0 };
  #fresh = true;

  /** Null for a body without anything inside. `notch`: the key has clicked, there. */
  static of(view: CarView, notch: (place: 'off' | 'on' | 'start', at: Vector3) => void): Inside | null {
    return view.root.getObjectByName('grip:key') === undefined ? null : new Inside(view, notch);
  }

  private constructor(view: CarView, notch: (place: 'off' | 'on' | 'start', at: Vector3) => void) {
    this.#view = view;
    const named = (name: string): Object3D => {
      const node = view.root.getObjectByName(name);
      if (node === undefined) throw new Error(`There is no '${name}' inside this car`);
      return node;
    };
    this.#nodes = { key: named('key'), ring: named('key_ring'), keyGrip: named('grip:key'), lights: named('grip:lights'), wheel: named('steering') };
    this.key = new Key((place) => notch(place, this.#knob(this.#nodes.keyGrip).at));
    this.#hangs = rest(this.#nodes.ring).turned;
    const glass = view.root.getObjectByName('glass_fl');
    const { slide, open } = (glass?.userData ?? {}) as { slide?: Three; open?: number };
    this.#glass = glass === undefined || slide === undefined || open === undefined ? null
      : { node: glass, up: rest(glass).at, way: new Vector3(...slide).multiplyScalar(open) };
  }

  /** How far down the glass of the driver's door is. */
  get down(): number {
    return this.#down;
  }

  #knob(node: Object3D, before = 0): Knob {
    node.updateWorldMatrix(true, false);
    const axis = new Vector3(0, 1, 0).transformDirection(node.matrixWorld);
    return { at: node.getWorldPosition(new Vector3()).addScaledVector(axis, before), axis };
  }

  /** Where a hand finds everything now. */
  dash(): Dash {
    const { keyGrip, lights, wheel } = this.#nodes;
    return { key: this.#knob(keyGrip), lights: this.#knob(lights, KNOB), horn: this.#knob(wheel, HUB) };
  }

  /** Once a frame, after the car has been brought up to date. `open`: whether the window belongs down. `shake`: metres. */
  step(dt: number, { key, lights, choke }: Controls, shake: number, open: boolean): void {
    const view = this.#view;
    const fresh = this.#fresh;
    this.#fresh = false;
    this.key.step(dt, key, shake);
    this.key.drawn();
    view.move('key', this.key.share);
    // A ring hangs straight down, however far the key is turned that it hangs from.
    this.#nodes.ring.quaternion.copy(back.setFromAxisAngle(UP, this.key.turned)).multiply(this.#hangs).multiply(swings.setFromAxisAngle(OUT, this.key.swing));
    const at = this.#at;
    at.choke = fresh ? choke : near(choke, at.choke, dt, CHOKES);
    at.lights = fresh ? Number(lights) : near(Number(lights), at.lights, dt, PULLS);
    view.move('choke_knob', at.choke);
    view.move('lights_knob', at.lights);
    this.#winds(fresh ? Infinity : dt, open ? 1 : 0);
    this.#nodes.key.updateWorldMatrix(false, true);
  }

  #winds(dt: number, goal: number): void {
    if (this.#glass === null || (dt !== Infinity && this.#down === goal)) return;
    const left = goal - this.#down;
    if (dt === Infinity) [this.#down, this.#speed] = [goal, 0];
    else {
      const most = 1 / WINDS;
      const wants = Math.sign(left) * Math.min(most, Math.sqrt((2 * most * Math.abs(left)) / EASES));
      const change = (most / EASES) * dt;
      this.#speed += Math.max(-change, Math.min(change, wants - this.#speed));
      this.#down += this.#speed * dt;
      if (Math.abs(goal - this.#down) < 0.002 || (goal - this.#down) * left < 0) [this.#down, this.#speed] = [goal, 0];
    }
    const { node, up, way } = this.#glass;
    node.position.copy(up).addScaledVector(way, this.#down);
    node.updateMatrixWorld(true);
    this.#view.move('winder_fl', this.#down);
  }
}

/** The key turns round its own length, and what hangs from it swings along the dashboard. */
const UP = new Vector3(0, 1, 0);
const OUT = new Vector3(0, 0.26, 0.97).normalize();
const [back, swings] = [new Quaternion(), new Quaternion()];
