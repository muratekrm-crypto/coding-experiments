/**
 * What burns in the street, and how far: the lamp over the door, the windows opposite, the bakery. As long as
 * nobody has baked it, each of them is a ball of light that nothing stands in the way of. The sky is the same
 * everywhere.
 */
import { Data3DTexture, LinearFilter, RGBAFormat, Vector3, Vector4 } from 'three';
import { levelsAt } from '../render/place.ts';
import type { Four, LightVolume, Point } from '../render/place.ts';

interface Part {
  /** What is there without any lamp, and where it comes from. */
  readonly level: number;
  readonly from: Point;
  /** Where one burns, how much of it there is, and at how many metres half of that is left. */
  readonly balls?: readonly (readonly [at: Point, much: number, half: number])[];
}

/** In the order of `GLOWS_IN_ORDER`: the sky, what comes back from the ground, windows, lamps. */
const PARTS: readonly Part[] = [
  { level: 0.62, from: [0, 0.8, 0] },
  { level: 0.35, from: [0, -0.5, 0] },
  {
    level: 0.12, from: [0, 0.2, 0], balls: [
      [[-1.4, 1.7, 19.5], 2.6, 2.2], [[2.6, 1.7, 19.5], 1.6, 2], [[-12.2, 1.6, 19.4], 2.6, 2], [[-16.6, 1.6, 19.4], 2.6, 2],
      [[-29.4, 1.6, 5.6], 2.4, 1.8],
    ],
  },
  { level: 0.12, from: [0, 0.6, 0], balls: [[[0.62, 4.7, 6.7], 6.5, 2.2]] },
];

/** The road between the shops, from the bakery to the bend. Whoever stands beside it has what its edge has. */
const LOW: Point = [-34, 0, 5.2];
const SIZE: Point = [58, 6, 15];
const CELLS: Point = [59, 7, 16];
const MOST: Four = [1, 1, 3, 7];

export function streetLight(): LightVolume {
  const [nx, ny, nz] = CELLS;
  const data = new Uint8Array(nx * ny * nz * 4 * 4);
  const alpha = new Uint8Array(nx * ny * nz * 4);
  const [at, way, sum] = [new Vector3(), new Vector3(), new Vector3()];
  PARTS.forEach(({ level, from, balls = [] }, part) => {
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      at.set(LOW[0] + (SIZE[0] * i) / (nx - 1), LOW[1] + (SIZE[1] * j) / (ny - 1), LOW[2] + (SIZE[2] * k) / (nz - 1));
      let all = level;
      sum.set(...from).multiplyScalar(level);
      for (const [ball, much, half] of balls) {
        way.set(...ball).sub(at);
        const share = much / (1 + (way.length() / half) ** 2);
        all += share;
        sum.addScaledVector(way.normalize(), share * 0.9);
      }
      sum.divideScalar(all);
      const cell = ((part * nz + k) * ny + j) * nx + i;
      alpha[cell] = Math.round(Math.sqrt(Math.min(1, all / MOST[part]!)) * 255);
      data.set([...sum.toArray().map((x) => Math.round((x * 0.5 + 0.5) * 255)), alpha[cell]!], cell * 4);
    }
  });
  const texture = new Data3DTexture(data, nx, ny, nz * 4);
  texture.format = RGBAFormat;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return {
    texture, low: new Vector3(...LOW), size: new Vector3(...SIZE), reach: new Vector4(...MOST),
    levels: (p) => levelsAt(alpha, { low: LOW, size: SIZE, cells: CELLS, reach: MOST }, p), dispose: () => texture.dispose(),
  };
}
