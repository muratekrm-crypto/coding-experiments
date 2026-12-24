/**
 * The corner of the shop that the look of the game is chosen by: the set of src/world/corner/, and in
 * it a Keklik, its engine, a hand, cameras and light. It says nothing about the look and nobody acts
 * in it: that is up to the pages that use it (docs/tasks/0.09.md).
 *
 *     const corner = await buildCorner(stage);       // after or beside stage.load()
 *     corner.light('evening');
 *     corner.cam('bay');
 *     corner.run(dt, 13);                            // the engine turns 13 times a second
 *
 * Things to move: `corner.sabri`, `corner.hand`, `corner.body`, `corner.bay` are models with
 * `find` and `pose`; `corner.lamps` are what glows.
 */
import { Matrix4, Mesh, Object3D, Quaternion, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import type { FreeCam } from '../test/api.ts';
import { buildSet } from '../world/corner/set.ts';
import type { SceneMaterial } from '../world/render/materials.ts';
import type { Model, Models } from '../world/render/model.ts';
import { CASTS_STILL } from '../world/render/shadows.ts';
import type { Stage } from '../world/render/stage.ts';
import { Belt } from './corner/belt.ts';
import type { Pulley } from './corner/belt.ts';
import { LIGHTS, LIGHT_NAMES } from './corner/lights.ts';
import type { LightName } from './corner/lights.ts';

export { LIGHTS, LIGHT_NAMES };
export type { LightName };

export const CAMERAS = {
  wide: { p: [-1.9, 1.55, -4.6], t: [0.5, 0.95, 0.2], fov: 60 },
  bay: { p: [0.1, 1.55, -2.75], t: [0, 0.72, -1.45], fov: 50 },
  man: { p: [0.7, 1.35, -0.9], t: [1.95, 1.05, 0.75], fov: 45 },
} as const satisfies Record<string, FreeCam>;
export type CameraName = keyof typeof CAMERAS;

/** Where the player's hand is, seen from the eye, while they work in the bay. */
const HAND = { at: [0.25, -0.16, -0.5], turn: [0.45, 0.42, 0.15] } as const;
/** The wandering lamp: by day it lies beside the pit, in the evening it hangs under the bonnet. */
const LAMP = { at: [0.2, 1.27, -1.05], to: [-0.12, 0.62, -1.38] } as const;

export interface Corner {
  readonly models: Models;
  /** Both hang on `car`. */
  readonly body: Model;
  readonly bay: Model;
  readonly car: Object3D;
  readonly sabri: Model;
  /** Follows the camera as long as it is visible. */
  readonly hand: Model;
  /** Meshes of the still set, by region, and the glowing glass by its name in the pack. */
  readonly still: ReadonlyMap<string, Mesh<BufferGeometry, SceneMaterial>>;
  /** Any of it by name, for scripts. */
  find(name: string): Object3D | undefined;
  light(name: LightName): void;
  cam(name: CameraName | FreeCam): void;
  /** Lets the engine turn for `dt` seconds. */
  run(dt: number, turnsPerSecond: number): void;
  /** Once per frame before `stage.draw`. */
  update(): void;
}

export async function buildCorner(stage: Stage): Promise<Corner> {
  const set = await buildSet(stage);
  const { models, sabri, still } = set;
  const [bodyMould, bayMould, handMould] = await Promise.all([models.load('keklik_body'), models.load('keklik_bay'), models.load('hand_first')]);

  const car = new Object3D();
  car.name = 'car';
  const body = bodyMould.make({ slots: { paint_a: 'cream', paint_b: 'cream' }, grime: { dust: 0.05 } });
  const bay = bayMould.make({ slots: { paint_a: 'cream' }, grime: { dust: 0.03, oil: 0.05 } });
  body.bundle();
  const belt = new Belt(bay.meshOf('slot:belt') as Mesh, bay.props('slot:belt').pulleys as readonly Pulley[]);
  bay.bundle(['slot:belt']);
  car.add(body, bay);
  // It is parked: only fan and belt move, and nobody misses their shadows.
  stage.join(car, { still: true });
  for (const model of [body, bay]) {
    model.traverse((child) => {
      if (child instanceof Mesh && (child.material as SceneMaterial).kind !== 'set') child.layers.disable(CASTS_STILL);
    });
  }
  stage.shades.add({ object: car, at: [0, 0.6, 0.05], half: [0.36, 0, 1.44], radius: 0.46, strength: 0.96 });

  const hand = handMould.make();
  hand.pose('grip');
  hand.visible = false;
  stage.join(hand);
  const inEye = new Matrix4().compose(new Vector3(...HAND.at), new Quaternion().setFromEuler(new Object3D().rotation.set(...HAND.turn)), new Vector3(1, 1, 1));

  const spin = (name: string, angle: number) => bay.find(name).rotateZ(angle);
  const pulleyOf = (slot: string) => (bay.props('slot:belt').pulleys as readonly Pulley[]).find((p) => p.slot === slot)?.r ?? 1;
  const [crank, pump, alternator] = [pulleyOf('crank_pulley'), pulleyOf('water_pump'), pulleyOf('alternator')];
  let time = 0;

  const lamp = stage.lamp;
  lamp.at.set(...LAMP.at);
  lamp.to.set(...LAMP.to).sub(lamp.at).normalize();

  const named = (name: string): Object3D | undefined => {
    for (const model of [bay, body, sabri, hand]) if (model.has(name)) return model.find(name);
    return still.get(name) ?? stage.scene.getObjectByName(name);
  };

  const update = () => {
    const { camera } = stage;
    camera.updateMatrixWorld();
    if (hand.visible) new Matrix4().multiplyMatrices(camera.matrixWorld, inEye).decompose(hand.position, hand.quaternion, hand.scale);
    stage.scene.updateMatrixWorld();
    for (const model of [body, bay, hand]) model.refine(camera, stage.renderer.domElement.height, stage.quality);
    set.refine();
  };

  return {
    models, body, bay, car, sabri, hand, still, find: named,
    light(name) {
      set.light(LIGHTS[name]);
      Object.assign(lamp, { on: name === 'evening' || name === 'lamp', colour: '#ffcf96', strength: 1.5, angle: 1.05, reach: 5 });
      stage.blink();
      stage.settle();
    },
    cam(name) {
      const { p, t, fov }: FreeCam = typeof name === 'string' ? CAMERAS[name] : name;
      stage.camera.position.set(...p);
      stage.camera.lookAt(...t);
      stage.camera.fov = fov;
      stage.camera.updateProjectionMatrix();
      hand.visible = name === 'bay';
      stage.lens.lean = { wide: 0, bay: 0.35, man: 0.5 }[name as CameraName] ?? 0;
      stage.lens.focus = Math.hypot(...p.map((c, i) => c - (t[i] as number)));
      stage.blink();
      update();
    },
    run(dt, turnsPerSecond) {
      time += dt;
      const turn = -turnsPerSecond * dt * 2 * Math.PI;
      spin('crank_pulley', turn);
      spin('pump_pulley', (turn * crank) / pump);
      spin('slot:fan', (turn * crank) / pump);
      spin('alternator_pulley', (turn * crank) / alternator);
      bay.find('slot:rotor').rotateY(turn / 2);
      belt.run(turn * crank, turnsPerSecond > 0 ? 0.0012 : 0, time);
    },
    update,
  };
}
