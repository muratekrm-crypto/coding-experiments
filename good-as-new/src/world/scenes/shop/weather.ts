/**
 * The weather before the door: rain on the apron and off the canopy, drops on the glass overhead, fog that
 * drifts, snow that settles. The game says what it is to be, and here it becomes that slowly. The light follows by itself.
 */
import { Matrix4 } from 'three';
import type { Mesh, Object3D } from 'three';
import { loadWool } from '../../fx/cloud.ts';
import { luck } from '../../looks/motion/twos.ts';
import { Mist } from '../../weather/mist.ts';
import { glassOf, Pane } from '../../weather/panes.ts';
import { Rain } from '../../weather/rain.ts';
import type { Cover } from '../../weather/rain.ts';
import { Sky } from '../../weather/sky.ts';
import type { Weather } from '../../weather/sky.ts';
import { Snow } from '../../weather/snow.ts';
import { ARMS, BEAT, LONG, SCREEN, wipes } from '../../weather/wipers.ts';
import type { Car } from './cars.ts';
import type { Shop } from '../shop.ts';
import type { Part } from './parts.ts';

/** The hall, the canopy before it, and the roofs of the row on both sides. */
const COVERS: readonly Cover[] = [
  { low: [-40, -20], high: [40, 5.3], top: 50 },
  { low: [-2.5, 5.2], high: [2.1, 6.66], top: 3.1 },
  { low: [-40, 19.7], high: [40, 40], top: 50 },
];
/** Where water runs off when there is more of it than a gutter can take. */
const EDGES = [
  { from: [-2.44, 2.99, 6.67], to: [2.04, 2.99, 6.67], thick: 11, out: [0, 0.18] },
  // One corner of the canopy hangs, and most of it goes there.
  { from: [-2.46, 2.97, 6.6], to: [-2.40, 2.97, 6.68], thick: 90, out: [-0.12, 0.45] },
  // The gutter over the shop opposite has been full of leaves for years.
  { from: [-3.4, 6.5, 19.2], to: [4.1, 6.5, 19.2], thick: 5, out: [0, -0.35] },
  { from: [1.0, 6.5, 19.2], to: [1.35, 6.5, 19.15], thick: 40, out: [0, -0.7] },
  { from: [-9.5, 6.2, 5.55], to: [-3.2, 6.2, 5.55], thick: 4, out: [0, 0.3] },
  // What gets behind the canopy comes down the housing of the shutter, right before whoever stands in the door.
  { from: [-1.85, 2.84, 5.34], to: [1.45, 2.84, 5.34], thick: 8, out: [0, 0.05] },
  // Şeref's awning has one low place, and he knows where.
  { from: [-19.1, 2.6, 18.24], to: [-9.8, 2.6, 18.24], thick: 7, out: [0, -0.1] },
  { from: [-14.6, 2.58, 18.24], to: [-14.4, 2.58, 18.24], thick: 24, out: [0, -0.25] },
  { from: [2.5, 6.0, 5.55], to: [9.0, 6.0, 5.55], thick: 4, out: [0, 0.3] },
] as const;

const ROOFS = [
  { from: [-2.4, 3.68, 5.34], to: [2.0, 3.0, 6.62] },
  { from: [-19, 3.34, 19.7], to: [-9.9, 2.72, 18.34] },
] as const;
/** Bonnet, roof and boot of a Keklik. */
const PANELS = ([[-0.5, 0.5, 0.88, -1.7, 0.95, -0.75, 26], [-0.48, 0.48, 1.495, -0.08, 1.485, 0.8, 20], [-0.45, 0.45, 0.97, 1.4, 0.95, 1.9, 12]] as const)
  .flatMap(([left, right, y, z, y2, z2, many]) => Array.from({ length: many }, (_, i) => {
    const along = luck(i, 31);
    return [left + (right - left) * luck(i, 32), y + (y2 - y) * along, z + (z2 - z) * along] as const;
  }));

/** The canopy, as seen from above: low x and z, high x and z. */
const ROOF = [-2.45, 5.2, 2.05, 6.65] as const;

/** The skylight, from above. */
const TOP = new Matrix4().set(1, 0, 0, 0, 0, 0, 1, 3, 0, 1, 0, 0, 0, 0, 0, 1);
/** Behind this a car stands under a roof. */
const OUT = 7;

export async function weather(shop: Shop): Promise<Part> {
  const { stage, cars } = shop;
  const wool = await loadWool(stage);
  const sky = new Sky();
  const rain = new Rain(stage, { edges: EDGES, covers: COVERS, roofs: ROOFS, car: PANELS });
  const snow = new Snow(stage, wool, ROOF);
  const mist = new Mist(stage, wool);
  const skylight = glassOf(stage.scene, 'skylight-milky');
  const above = skylight === undefined ? null : new Pane(stage, skylight.geometry, TOP, 0.12);
  if (above !== null) {
    above.mesh.matrixAutoUpdate = false;
    above.mesh.matrix.copy(skylight!.matrixWorld);
    stage.join(above.mesh, { casts: false });
  }
  /** One windscreen is enough: of the car one sees best. All of them have the same. */
  let screen: Pane | null = null;

  const nearest = (): Car | null => {
    let best: Car | null = null, far = 14;
    for (const car of cars.all) {
      const { position } = car.view.root, away = position.distanceTo(stage.camera.position);
      if (position.z <= OUT || away >= far) continue;
      best = car;
      far = away;
    }
    return best;
  };

  const glasses = new WeakMap<Object3D, Mesh | undefined>();
  const inFront = ({ view: { root } }: Car): Mesh | undefined => {
    if (!glasses.has(root)) glasses.set(root, glassOf(root, 'glass_screen'));
    return glasses.get(root);
  };

  const windscreen = (dt: number): void => {
    const car = sky.rain > 0.01 ? nearest() : null;
    rain.on = car === null ? null : car.view.root.matrixWorld;
    const glass = car === null ? undefined : inFront(car);
    if (screen === null && glass !== undefined) {
      screen = new Pane(stage, glass.geometry, SCREEN, 1, ARMS.map(({ at: [x, y] }) => [x, y, LONG, 0] as const));
      screen.mesh.matrixAutoUpdate = false;
      stage.join(screen.mesh, { casts: false });
    }
    if (screen === null) return;
    screen.much = car === null ? 0 : sky.rain;
    screen.step(dt);
    if (car === null || glass === undefined) return;
    glass.updateWorldMatrix(true, false);
    screen.mesh.matrix.copy(glass.matrixWorld);
    // They hang on the ignition: where the engine is dead, so are they, and the drops stay where they are.
    const goes = car.signals.rpm > 200;
    ARMS.forEach((one, i) => {
      const arm = car.view.sees(one.slot) ? car.view.part(one.slot) : null;
      screen!.wipes(i, goes && arm !== null ? BEAT : 0);
      if (arm !== null) wipes(arm, one, goes ? screen!.time : null);
    });
  };

  /** What somebody else has said it should be, and what was said last from here. */
  let goal: Weather = shop.weather;
  let said: Weather = shop.weather;
  const uniforms = stage.materials.set().uniforms;
  let time = 0;
  let { day } = shop.hour;

  const fall = (dt: number): void => {
    rain.view(stage.camera, dt);
    snow.view(stage.camera, dt);
    mist.view(dt);
  };

  sky.set(goal);

  return {
    step(dt) {
      time += dt;
      if (shop.weather !== said) {
        goal = shop.weather;
        said = goal;
        // Whoever holds the sun for a picture wants all of it at once, and what has come in a night has been there for hours.
        if (shop.hour.held || shop.hour.day !== day) sky.set(goal);
        ({ day } = shop.hour);
      }
      sky.step(dt, goal);
      if (sky.now !== said) shop.weather = said = sky.now;
      // Wind comes in gusts, and one sees them pass through the rain.
      const gust = 0.05 + 0.06 * Math.sin(time * 0.31) + 0.05 * Math.sin(time * 0.83 + 1) ** 3;
      rain.gust.set(gust * (0.6 + sky.rain), 0.35 * gust);
      rain.much = sky.rain;
      snow.gust.copy(rain.gust);
      snow.much = sky.snow;
      snow.lies = sky.lies;
      mist.much = sky.fog;
      rain.few = snow.few = mist.few = stage.quality === 'low';
      if (above !== null) {
        above.much = sky.rain;
        above.step(dt);
      }
      windscreen(dt);
      fall(dt);
    },
    view() {
      // Time passes in `step`, also while somebody only watches. Here it all just follows the eye.
      fall(0);
      uniforms.uRain!.value = sky.wet;
    },
    stand() {
      goal = said = shop.weather;
      ({ day } = shop.hour);
      sky.set(goal);
    },
    stop() {
      for (const one of [rain, snow, mist, above, screen]) one?.dispose();
    },
  };
}
