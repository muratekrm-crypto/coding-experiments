/**
 * Works out the light in the house: what comes straight from sky, sun and lamps, then a few rounds from surface to surface.
 * Light adds up, so daylight and lamps are worked out apart. The same input always gives the same numbers.
 */
import { createKernel, WAYS } from './kernel';
import { createWriter, type Colours, type Writer } from './harmonics';
import { BOTTOM, CELL, createScene, SIDES, UP, type Plan, type Rgb, type Scene, type Triple } from './scene';
import { lightFrom, type Sky } from './sky';
import { waysInCorner, type Way } from './ways';

/** A lamp: a ball, or a line from one end to the other. */
export interface Lit {
  from: Triple;
  to: Triple;
  /** What a white surface one metre away sends back. */
  colour: Rgb;
  /** Metres after which nothing is left. */
  reach: number;
  /** Share of its light that goes up, compared with what goes down. */
  above: number;
}

export type Care = 'quick' | 'fine';

export interface Solver {
  enter(plan: Plan): void;
  day(sky: Sky, care: Care): Colours;
  lamps(lamps: readonly Lit[], care: Care): Colours;
}

/** Directions in each eighth of the sphere, in sixes, for light from the sky and from surfaces, rounds of the latter, and samples. */
const CARE = {
  quick: { sky: waysInCorner(12), bounce: waysInCorner(6), rounds: 2, sun: 2, lamp: 1 },
  fine: { sky: waysInCorner(48), bounce: waysInCorner(18), rounds: 4, sun: 4, lamp: 4 },
} as const;
/** No room is quite black. Ceilings shine a little, blue at night, and by day with this share of the sky above: it finds its way in somehow. */
const LEAST = [0.016, 0.023, 0.046] as const;
const SOMEHOW = 0.13;
/** Surfaces throw back this share of what they should when a lamp lights them, or its island would fill the whole room. */
const OF_LAMPS = 0.42;
/** The place of a shade: metres around the middle of its lamp, and layers of cells above the one with the lamp in it. */
const AROUND = 0.5;
const SHADE = 2;
/** Lamps of the street, above the kerb. Their light comes in through the windows. */
const STREET_LAMPS: readonly Triple[] = [[-1.4, 4.2, 3.4], [10.6, 4.2, 3.4], [22.6, 4.2, 3.4]];
const STREET_LAMP = { colour: [2.6, 1.75, 0.9], reach: 16, above: 0.7 } as const;

export function createSolver(): Solver & { readonly scene: Scene | null } {
  const kernel = createKernel();
  const { call } = kernel;
  let scene: Scene | null = null;
  let write: Writer | null = null;
  let [totalAt, sumAt] = [0, 0];

  function enter(plan: Plan): void {
    scene = createScene(plan);
    const [nx, ny, nz] = scene.size;
    const count = nx * ny * nz;
    const colours = scene.inks.flatMap((ink) => [...ink, 0]);
    const all = count * SIDES * 16;
    const [kinds, passes, inks, palette, light, shine, total, slab, row, sum] = kernel.take(
      count, scene.pass.byteLength, scene.ink.length, colours.length * 4, all, all, all, nx * ny * WAYS * 16, nx * WAYS * 16, 16,
    ) as [number, number, number, number, number, number, number, number, number, number];
    kernel.bytes(kinds, count).set(scene.kind);
    kernel.floats(passes, scene.pass.length).set(scene.pass);
    kernel.bytes(inks, scene.ink.length).set(scene.ink);
    kernel.floats(palette, colours.length).set(colours);
    call.house(nx, ny, nz, scene.min[0], BOTTOM, scene.min[2], CELL, UP, kinds, passes, inks, palette, light, shine, total, slab, row);
    [totalAt, sumAt] = [total, sum];
    write = createWriter(scene);
  }

  /** Light goes through the house in all directions. Without a sky it only comes from surfaces. */
  function sweep(ways: readonly Way[], sky: Sky | null): void {
    const colour: [number, number, number] = [0, 0, 0];
    for (let first = 0; first < ways.length; first += WAYS) {
      for (let corner = 0; corner < 8; corner++) {
        for (let number = 0; number < WAYS; number++) {
          const { x, y, z, weight } = ways[first + number] as Way;
          if (sky) lightFrom(sky, corner & 1 ? x : -x, corner & 2 ? y : -y, corner & 4 ? z : -z, colour);
          call.way(number, x, y, z, weight / Math.PI, ...colour);
        }
        call.sweep(corner, sky ? 1 : 0);
      }
    }
  }

  /** Light goes round. What would come after the last round is added at once: each one brings the same share of the one before. */
  function bounce(ways: readonly Way[], rounds: number, share: number): void {
    let before = [0, 0, 0];
    for (let round = 1; round <= rounds; round++) {
      call.turn(share);
      sweep(ways, null);
      const isLast = round === rounds;
      call.keep(isLast ? 0 : 1, isLast ? 0 : 1, isLast ? 0 : 1, sumAt);
      const now = [...kernel.floats(sumAt, 3)];
      if (isLast) call.keep(...(now.map((sum, i) => 1 / (1 - Math.min(0.85, sum / Math.max(1e-9, before[i] as number)))) as [number, number, number]), sumAt);
      before = now;
    }
  }

  /**
   * What a lamp throws up through its shade is for the ceiling. Around the shade itself only light counts that has met a
   * wall or the ceiling before: otherwise the enamel mirrors a bulb that it hides, and red turns into pink.
   */
  function hideUnderShade({ from, to }: Lit): void {
    if (!scene) return;
    const { min, size: [nx, ny, nz] } = scene;
    const total = kernel.floats(totalAt, nx * ny * nz * SIDES * 4);
    const cells = (axis: 0 | 2, count: number): [number, number] => {
      const at = (place: number) => Math.min(count, Math.max(0, Math.round((place - min[axis]) / CELL)));
      return [at(Math.min(from[axis], to[axis]) - AROUND), at(Math.max(from[axis], to[axis]) + AROUND)];
    };
    const [[x0, x1], [z0, z1]] = [cells(0, nx), cells(2, nz)];
    const layer = Math.floor((from[1] - BOTTOM) / UP);
    for (let k = z0; k < z1; k++) {
      for (let j = layer; j <= Math.min(layer + SHADE, ny - 1); j++) {
        const row = (k * ny + j) * nx;
        total.fill(0, (row + x0) * SIDES * 4, (row + x1) * SIDES * 4);
      }
    }
  }

  function result(outside: readonly number[] | null): Colours {
    if (!scene || !write) throw new Error('The solver has no house yet');
    const [nx, ny, nz] = scene.size;
    return write(kernel.floats(totalAt, nx * ny * nz * SIDES * 4), outside);
  }

  return {
    get scene() {
      return scene;
    },
    enter,
    day(sky, care) {
      const { sky: ways, bounce: fewer, rounds, sun, lamp } = CARE[care];
      call.clear();
      const [red, green, blue] = sky.zenith;
      call.ceiling(LEAST[0] + SOMEHOW * red, LEAST[1] + SOMEHOW * green, LEAST[2] + SOMEHOW * blue);
      sweep(ways, sky);
      if (sky.lamps > 0) {
        const [r, g, b] = STREET_LAMP.colour.map((part) => part * sky.lamps) as [number, number, number];
        for (const at of STREET_LAMPS) call.lamp(...at, r, g, b, STREET_LAMP.reach, STREET_LAMP.above, lamp, 1);
      }
      call.keep(1, 1, 1, sumAt);
      // The shader adds what comes straight from the sun, so only what it throws back is kept.
      if (sky.sunward[1] > 0.01) call.sun(...sky.sunward, ...sky.sun, sun);
      bounce(fewer, rounds, 1);
      return result(sky.outside);
    },
    lamps(lamps, care) {
      const { bounce: ways, rounds, lamp: samples } = CARE[care];
      call.clear();
      for (const { from, to, colour, reach, above } of lamps) {
        const long = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
        const points = long > 0.2 ? Math.ceil(long / 0.3) : 1;
        for (let p = 0; p < points; p++) {
          const at = (axis: 0 | 1 | 2) => from[axis] + ((p + 0.5) / points) * (to[axis] - from[axis]);
          call.lamp(at(0), at(1), at(2), colour[0] / points, colour[1] / points, colour[2] / points, reach, above, samples, 0);
        }
      }
      call.keep(1, 1, 1, sumAt);
      for (const lamp of lamps) if (lamp.above < 1) hideUnderShade(lamp);
      if (lamps.length > 0) bounce(ways, rounds, OF_LAMPS);
      return result(null);
    },
  };
}
