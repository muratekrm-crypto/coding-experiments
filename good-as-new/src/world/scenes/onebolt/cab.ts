/** What a hand finds at the wheel: the key in its barrel, the knob for the lights, and the red lamp that belongs to the belt. */
import { Mesh, Object3D, Vector3 } from 'three';
import type { Ray } from 'three';
import type { Signals } from '../../../sim/index.ts';
import { GLOWS } from '../../render/craft.ts';
import type { SceneMaterial } from '../../render/materials.ts';
import type { Stage } from '../../render/stage.ts';
import { all, ball, block, ring, tube } from '../../corner/shape.ts';
import type { Shape } from '../../corner/shape.ts';
import { facing } from './facing.ts';

export type Switch = 'key' | 'lights';
type Point = readonly [number, number, number];

/** On the face of the dashboard, which leans a little: all of it beside the wheel, where somebody at the open door sees it. */
const PANEL = [-0.535, 0.815, -0.331] as const;
const KEY = [-0.465, 0.813, -0.322] as const;
const KNOB = [-0.612, 0.813, -0.322] as const;
const LAMP = [-0.539, 0.813, -0.322] as const;
/** Radians, clockwise for whoever sits there. */
const TURNS = { off: 0, on: 0.95, start: 1.65 } as const;
const PULLED = 0.016;
const NEAR = 0.055;


function barrel(): Shape {
  return all(
    facing([[0, 0.004], [0.017, 0.004], [0.019, 0], [0.024, -0.004], [0.024, -0.012]], { segments: 28 }).of('chrome', 'chrome'),
    facing([[0, 0.009], [0.0095, 0.009], [0.011, 0.007], [0.011, 0]], { segments: 22 }).of('steel', 'grey_dark'),
  );
}

/** A key one can see is a key: a loop to get two fingers on. A little ball of wool hangs from it that somebody's child made. */
function key(): Shape {
  const bow = tube(ring(1, 20).map(([a, b]) => [0, a * 0.0112, 0.0245 + b * 0.0098]), 0.0034, { segments: 8, steps: 2, loop: true, flat: 0.55 });
  return all(
    bow.of('brass', 'brass'),
    block(0.0026, 0.0085, 0.022, { round: 0.0006, bow: 0 }).at(0, 0, 0.006).of('brass', 'brass'),
  );
}

function fob(): Shape {
  return all(
    tube([[0, 0.004, 0], [0.009, -0.004, 0], [0, -0.013, 0], [-0.009, -0.004, 0]], 0.0009, { segments: 6, loop: true, steps: 5 }).of('steel', 'steel'),
    tube([[0, -0.013, 0], [0.002, -0.03, 0.001], [0.001, -0.046, 0]], 0.0011, { segments: 5 }).of('rope', 'wool_cream'),
    ball(0.0155, 20).at(0.001, -0.058, 0.002).of('knit', 'tomato'),
  );
}

function knob(): Shape {
  return all(
    facing([[0, 0.028], [0.009, 0.027], [0.0125, 0.021], [0.0125, 0.017], [0.008, 0.012], [0.0045, 0.01], [0.0045, -0.03]], { segments: 24 }).of('bakelite', 'bakelite_black'),
  );
}

const collar = (): Shape => facing([[0.0055, 0.004], [0.0135, 0.003], [0.0145, 0], [0.0145, -0.004]], { segments: 24 }).of('chrome', 'chrome');

/** Stamped steel, screwed on: it keeps the three clear of the padding behind them. */
function panel(): Shape {
  const screw = (x: number): Shape => facing([[0, 0.0022], [0.0035, 0.0018], [0.0042, 0]], { segments: 14 }).at(x, 0, 0.0085).of('chrome', 'chrome');
  return all(
    block(0.256, 0.07, 0.013, { round: 0.004, bow: 0 }).at(0, 0, 0).of('chrome', 'chrome'),
    block(0.246, 0.06, 0.0045, { round: 0.0015, bow: 0 }).at(0, 0, 0.006).of('enamel', 'cream'),
    screw(-0.116), screw(0.116),
  );
}

export class Cab {
  readonly #key = new Object3D();
  readonly #fob = new Object3D();
  readonly #knob = new Object3D();
  readonly #lamp: SceneMaterial;
  #turn = 0;
  #speed = 0;
  #pull = 0;
  #swing = 0;
  #swings = 0;

  constructor(stage: Stage) {
    const metal = stage.materials.set();
    const put = (shape: Shape, to: Object3D, material = metal): Mesh => {
      const mesh = new Mesh(shape.geometry(), material);
      to.add(mesh);
      return mesh;
    };
    const home = new Object3D();
    home.name = 'cab';
    this.#lamp = stage.materials.set();
    this.#lamp.glow = 0;
    const on = ([x, y, z]: Point): Object3D => {
      const spot = new Object3D();
      spot.position.set(x, y, z);
      spot.rotation.x = -0.06;
      home.add(spot);
      return spot;
    };
    const [lock, light, lamp] = [on(KEY), on(KNOB), on(LAMP)];
    put(panel(), on(PANEL));
    put(barrel(), lock);
    // Larger than life, as everything is that a puppet has to use.
    for (const one of [lock, light, lamp]) one.scale.setScalar(1.35);
    lock.add(this.#key);
    this.#key.position.z = 0.009;
    put(key(), this.#key);
    this.#fob.position.set(0, -0.0085, 0.031);
    lock.add(this.#fob);
    put(fob(), this.#fob);
    put(collar(), light);
    light.add(this.#knob);
    put(knob(), this.#knob);
    put(facing([[0.0065, 0.004], [0.0095, 0.003], [0.0105, 0], [0.0105, -0.004]], { segments: 24 }).of('chrome', 'chrome'), lamp);
    put(facing([[0, 0.0045], [0.004, 0.0038], [0.0068, 0.0015], [0.0068, -0.002]], { segments: 20 }).of('resin', 'red', 0.4, GLOWS), lamp, this.#lamp);
    stage.join(home, { casts: false });
  }

  /** What of these a ray is on. */
  under(ray: Ray): Switch | null {
    const far = (at: Point) => ray.distanceToPoint(new Vector3(...at));
    const [one, other] = [far(KEY), far(KNOB)];
    if (Math.min(one, other) > NEAR) return null;
    return one < other ? 'key' : 'lights';
  }

  point(name: Switch): Vector3 {
    return new Vector3(...(name === 'key' ? KEY : KNOB));
  }

  /** Where two fingers take hold of it, as it is now, and how far it is turned. */
  held(name: Switch): { at: Vector3; turned: number } {
    const [object, far] = name === 'key' ? [this.#key, 0.03] : [this.#knob, 0.021];
    object.updateWorldMatrix(true, false);
    return { at: object.localToWorld(new Vector3(0, 0, far)), turned: name === 'key' ? this.#turn : 0 };
  }

  /** `key` and `lights` as the rules have them. */
  step(dt: number, { key: where, lights }: { key: keyof typeof TURNS; lights: boolean }, { lamps, shake }: Signals): void {
    // A key is a spring against a cam: quick, and stiffer towards the starter.
    const steps = Math.max(1, Math.ceil(dt * 240));
    for (let i = 0; i < steps; i++) {
      const h = dt / steps;
      this.#speed += ((TURNS[where] - this.#turn) * 900 - this.#speed * 46) * h;
      this.#turn += this.#speed * h;
      this.#swings += (-this.#swing * 130 - this.#swings * 2.6 - this.#speed * 7 + Math.sin(this.#turn * 40) * shake.amp * 6) * h;
      this.#swing += this.#swings * h;
    }
    this.#key.rotation.z = -this.#turn;
    this.#fob.rotation.z = this.#swing * 0.5;
    this.#pull += ((lights ? PULLED : 0) - this.#pull) * (1 - Math.exp(-dt / 0.035));
    this.#knob.position.z = this.#pull;
    this.#lamp.glow = lamps.charge * 5;
  }
}
