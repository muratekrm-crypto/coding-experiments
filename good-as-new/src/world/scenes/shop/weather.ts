/**
 * The weather before the door: rain on the apron and off the canopy, drops on the glass overhead, fog that
 * drifts, snow that settles. The game says what it is to be, and here it becomes that slowly. The light follows by itself.
 */
import { Rain } from '../../weather/rain.ts';
import type { Cover } from '../../weather/rain.ts';
import { Sky } from '../../weather/sky.ts';
import type { Weather } from '../../weather/sky.ts';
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
  { from: [2.5, 6.0, 5.55], to: [9.0, 6.0, 5.55], thick: 4, out: [0, 0.3] },
] as const;

export function weather(shop: Shop): Part {
  const { stage } = shop;
  const sky = new Sky();
  const rain = new Rain(stage, { edges: EDGES, covers: COVERS });
  /** What somebody else has said it should be, and what was said last from here. */
  let goal: Weather = shop.weather;
  let said: Weather = shop.weather;
  const uniforms = stage.materials.set().uniforms;
  let time = 0;

  const all = (): void => {
    if (sky.now !== said) shop.weather = said = sky.now;
  };
  sky.set(goal);

  return {
    step(dt) {
      time += dt;
      if (shop.weather !== said) {
        goal = shop.weather;
        said = goal;
        // Whoever holds the sun for a picture wants all of it at once.
        if (shop.hour.held) sky.set(goal);
      }
      sky.step(dt, goal);
      all();
      // Wind comes in gusts, and one sees them pass through the rain.
      const gust = 0.05 + 0.06 * Math.sin(time * 0.31) + 0.05 * Math.sin(time * 0.83 + 1) ** 3;
      rain.gust.set(gust * (0.6 + sky.rain), 0.35 * gust);
      rain.much = sky.rain;
      rain.few = stage.quality === 'low';
    },
    view(dt) {
      rain.view(stage.camera, dt);
      uniforms.uRain!.value = sky.wet;
    },
    stand() {
      goal = said = shop.weather;
      sky.set(goal);
    },
    stop: () => rain.dispose(),
  };
}
