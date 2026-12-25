/**
 * What comes out of the cars in the shop and before it, and whatever else hangs in its air: dust that is
 * stirred by whoever walks through the light and shaken down by the shutter, breath in the cold, the
 * curl over a glass of tea, the stove. How cotton and water move is in `src/world/fx/`.
 */
import { Vector3 } from 'three';
import { dateOf, skyOf } from '../../../sim/index.ts';
import type { Emission } from '../../car/gives.ts';
import { loadWool } from '../../fx/cloud.ts';
import { mouth } from '../../fx/cotton.ts';
import { Motes } from '../../fx/motes.ts';
import { Outpour } from '../../fx/outpour.ts';
import type { Pool } from '../../fx/puddles.ts';
import type { Space } from '../../fx/space.ts';
import type { Opening } from '../../render/place.ts';
import { luck } from '../../looks/motion/twos.ts';
import { groundAt } from './cars.ts';
import type { Car } from './cars.ts';
import type { Shop } from '../shop.ts';
import type { Part } from './parts.ts';

const MOTES = 120;
/** Metres. Nobody sees more of a car further away than that it smokes. */
const FAR = 26;
/** Bonnets that are open less than this are lids: what is under them comes out at their rim. */
const SHUT = 0.3;
/** Along that rim, in a car with its front axle behind it: from the grille round to the hinge. */
const RIM: readonly (readonly [number, number, number])[] = [[-0.42, 0.82, -1.86], [0.02, 0.83, -1.88], [0.44, 0.82, -1.86], [-0.68, 0.86, -1.35], [0.69, 0.86, -1.3], [-0.3, 0.95, -0.70], [0.34, 0.95, -0.70]];

/** The hall, its pit and the canopy before it. */
const SPACE: Space = {
  floor: (x, z) => (Math.abs(x) < 0.42 && z > -0.95 && z < 2.6 ? -1.45 : groundAt(z)),
  ceiling: (x, z) => (z < 5.2 ? 3.95 : z < 6.7 && x > -2.5 && x < 2.1 ? 3 : Infinity),
};

const SHUTTER = { left: -1.9, right: 1.5, y: 2.86, z: 5.16 } as const;
const STOVE = new Vector3(-1.45, 0.92, -6.6);
/** Seconds from one breath to the next, and how long one breathes out. */
const BREATHES = 3.6;
const OUT = 0.7;
/** °C under which one sees it. */
const COLD = 9;

export async function gives(shop: Shop): Promise<Part> {
  const { stage, cars, room, hands, player: { rig } } = shop;
  const out = new Outpour(stage, await loadWool(stage), { space: SPACE, more: MOTES });
  const { cotton, puddles } = out;
  const motes = new Motes(room.place.opening as Opening, stage.lamp, MOTES);
  cotton.also = motes.lay;
  motes.light = shop.light;

  /** Under pressure, and somebody has taken the lid off: litres that still want out, and where. */
  const pot = { left: 0, whole: 1, at: new Vector3(), way: new Vector3() };
  const [shutter, steam, breath, stove] = [mouth(), mouth(), mouth(), mouth()];
  let gap = room.shutter.gap;
  let shaken = 0;
  let time = 0;

  /** What a shut bonnet keeps in finds its way out at the rim. */
  const underLid = (car: Car): readonly Emission[] => {
    if (car.view.isOpen('bonnet') >= SHUT) return car.view.gives;
    for (const one of car.view.gives) {
      if ((one.kind !== 'steam' && one.kind !== 'smoke') || one.key.startsWith('tail:')) continue;
      // Now here, now there, but never for shorter than one can see.
      const [x, y, z] = RIM[Math.floor(luck(Math.floor(time * 5) + one.key.length, 7) * RIM.length)]!;
      one.at.set(x, y, z).applyMatrix4(car.view.root.matrixWorld);
      one.way.set(x * 0.4, 1, -0.2).transformDirection(car.view.root.matrixWorld);
    }
    return car.view.gives;
  };

  const comesOut = (dt: number): void => {
    let nth = 0;
    for (const car of cars.all) {
      nth++;
      if (car.view.gives.length === 0 || car.view.root.position.distanceTo(stage.camera.position) > FAR) continue;
      out.hear(underLid(car), dt, nth);
    }
    if (pot.left <= 0) return;
    pot.left -= dt;
    out.geyser(dt, pot.at, pot.way, Math.max(0, pot.left / pot.whole) ** 0.7);
  };

  /** Years of dust lie on the housing. Nobody pulls at the chain without some of it coming down. */
  const shakes = (dt: number): void => {
    const now = room.shutter.gap, fast = dt > 0 ? Math.abs(now - gap) / dt : 0;
    if (fast > 0.02 && dt > 0) {
      at.set(0, 0.6 * now, SHUTTER.z);
      motes.stir(at, way.set(0, 0.05 * Math.sign(now - gap), -0.10 * fast), 1.4);
    }
    gap = now;
    shaken = Math.max(shaken * Math.exp(-dt * 1.6), Math.min(1, fast * 1.5));
    if (shaken < 0.04) return;
    at.set(SHUTTER.left + luck(Math.floor(time * 31), 3) * (SHUTTER.right - SHUTTER.left), SHUTTER.y, SHUTTER.z);
    cotton.breathe('dust', shutter, dt, at, DOWN, shaken * 0.7, 'plaster_old');
    if (luck(Math.floor(time * 60), 4) < shaken * dt * 40) out.water.crumb(at, 0.2, -0.2, -0.2, 0.0014, 'plaster_old', 1.4);
  };

  const others = (dt: number): void => {
    const tea = hands.senses.tea.at;
    if (tea !== null) cotton.breathe('curl', steam, dt, at.copy(tea).setY(tea.y + 0.09), UP, 0.8, 'white');
    const { game: { content: { plan }, state: { clock: { day } } }, hour } = shop;
    const { month } = dateOf(plan!, day), celsius = skyOf(plan!, day).day - Math.abs(hour.shown / 60 - 14);
    if (celsius < COLD && (rig.eye.z > 3.6 || room.open > 0.3)) {
      const phase = time % BREATHES;
      if (phase < OUT) {
        // Down and away, from under the nose: never into one's own eyes.
        stage.camera.getWorldDirection(way);
        at.copy(rig.eye).addScaledVector(way, 0.24).setY(rig.eye.y - 0.13 + way.y * 0.2);
        way.y -= 0.25;
        cotton.breathe('breath', breath, dt, at, way, Math.sin((phase / OUT) * Math.PI) * Math.min(1, (COLD - celsius) / 8), 'white');
      }
    }
    // It is lit from November on, and draws badly.
    if (month >= 11 || month <= 3) cotton.breathe('curl', stove, dt * 0.5, STOVE, UP, 0.4, 'grey_warm');
  };

  return {
    hear(event) {
      if (event.type !== 'fluid.spilled' || event.fluid !== 'coolant' || event.hot < 88) return;
      const cap = cars.bay?.view;
      if (cap === undefined || !cap.leaksAt('rad_cap', pot.at, pot.way)) return;
      pot.whole = pot.left = Math.min(5, 1.6 + event.litres * 1.4);
      // Out of an open neck it goes straight up.
      pot.way.set(pot.way.x * 0.2, 1, pot.way.z * 0.2).normalize();
    },
    lit: (light) => void (motes.light = light),
    step(dt) {
      time += dt;
      out.few = stage.quality === 'low';
      comesOut(dt);
      shakes(dt);
      others(dt);
      const { x, z } = rig.walker.body;
      motes.walks(x, z, dt);
      motes.pass(dt);
      out.step(dt);
    },
    keep: () => puddles.keep(),
    stand(kept) {
      out.clear();
      pot.left = 0;
      gap = room.shutter.gap;
      puddles.stand((kept as readonly Pool[] | undefined) ?? []);
    },
    stop: () => out.dispose(),
  };
}

const [at, way, UP, DOWN] = [new Vector3(), new Vector3(), new Vector3(0, 1, 0), new Vector3(0, -1, 0)];
