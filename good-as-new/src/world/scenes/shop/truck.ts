/** What one sees and hears of the tow truck: `tow.ts` says where it is and what it does. */
import { Quaternion, Vector3 } from 'three';
import type { Mesh, Object3D } from 'three';
import { Machine } from '../../../audio/machine.ts';
import type { Model } from '../../render/model.ts';
import type { SceneMaterial } from '../../render/materials.ts';
import type { CarsKit } from './cars.ts';
import { groundAt } from './cars.ts';
import type { Tow } from './tow.ts';

/** Radians: all the way up, and let down as far as somebody's car stands on its wheels. */
const CRANE = { up: -0.42, down: 0.24 } as const;
/** Metres: its wheels, and how far under the crane the chain swings. */
const WHEEL = 0.41;
const CHAIN = 1.5;
/** Turns of the lamp on the roof in a second. */
const BEACON = 1.4;
const [ACROSS, UP] = [new Vector3(1, 0, 0), new Vector3(0, 1, 0)];

type Lit = Mesh & { material: SceneMaterial };

export class Truck {
  readonly #kit: CarsKit;
  readonly #model: Model;
  readonly #crane: Object3D;
  readonly #hook: Object3D;
  readonly #beacon: Lit;
  readonly #wheels: readonly { readonly node: Object3D; readonly rest: Quaternion; readonly front: boolean }[];
  #voice: Machine | null = null;
  /** The chain when nothing hangs on it: how far it is out, and how fast. */
  #swing = 0;
  #swings = 0;
  #speed = 0;
  #turned = 0;

  static async load(kit: CarsKit): Promise<Truck> {
    return new Truck(kit, (await kit.models.load('tow_truck')).make());
  }

  private constructor(kit: CarsKit, model: Model) {
    this.#kit = kit;
    this.#model = model;
    this.#crane = model.find('door:crane');
    this.#hook = model.find('door:hook');
    this.#beacon = model.meshOf('lamp:beacon') as Lit;
    this.#beacon.material = kit.stage.materials.set();
    this.#wheels = ['fl', 'fr', 'rl', 'rr'].map((name) => {
      const node = model.find(`node:wheel_${name}`);
      return { node, rest: node.quaternion.clone(), front: name.startsWith('f') };
    });
    kit.stage.join(model);
    kit.stage.shades.add({ object: model, at: [0, 0.72, 0], half: [0.4, 0, 1.65], radius: 0.5, strength: 0.96 });
    model.visible = false;
  }

  show(dt: number, ear: readonly [number, number, number], tow: Tow | null): void {
    this.#model.visible = tow !== null;
    if (tow === null) {
      this.#voice?.stop();
      this.#voice = null;
      return;
    }
    const { pose: { x, z, turn }, rolled, steer, crane, signals } = tow;
    const model = this.#model;
    model.position.set(x, groundAt(z), z);
    model.rotation.set(-signals.ride.pitch, turn, 0, 'YXZ');
    for (const { node, rest, front } of this.#wheels) {
      node.quaternion.setFromAxisAngle(UP, front ? steer : 0).multiply(spin.setFromAxisAngle(ACROSS, -rolled / WHEEL)).multiply(rest);
    }
    const leans = crane < 0 ? -crane * CRANE.up : crane * CRANE.down;
    this.#crane.rotation.x = leans;
    this.#hangs(dt, tow);
    this.#hook.rotation.x = this.#swing - leans;
    this.#turned = (this.#turned + dt * BEACON) % 1;
    this.#beacon.material.glow = 0.4 + 5 * Math.max(0, Math.cos(this.#turned * 2 * Math.PI)) ** 6;
    const { camera, renderer, quality } = this.#kit.stage;
    model.updateMatrixWorld(true);
    model.refine(camera, renderer.domElement.height, quality);
    this.#voice ??= new Machine(this.#kit.sound, tow.run, { character: 'pickup' });
    this.#voice.stand([x, 0, z], turn);
    this.#voice.hear(signals, ear);
  }

  /** A chain with nothing on it swings after every jolt. With a car on it, it is as straight as a rod. */
  #hangs(dt: number, tow: Tow): void {
    const speed = tow.run.live.speed;
    const jolt = dt > 0 ? (speed - this.#speed) / dt : 0;
    this.#speed = speed;
    if (tow.car !== null) {
      this.#swing = this.#swings = 0;
      return;
    }
    this.#swings += (-(9.8 / CHAIN) * this.#swing - 0.7 * this.#swings + jolt / CHAIN) * dt;
    this.#swing = Math.min(0.5, Math.max(-0.5, this.#swing + this.#swings * dt));
  }

  stop(): void {
    this.#voice?.stop();
  }
}

const spin = new Quaternion();
