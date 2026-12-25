/**
 * Light for a room that nobody has baked yet: every lamp and window is a ball of light that nothing
 * stands in the way of. Good enough to model by, never to judge by. `Place` wants four parts that are
 * mixed for each hour: sky, sun that comes back from the floor, tubes, and everything warm.
 */
import { Data3DTexture, LinearFilter, RGBAFormat, Vector3, Vector4 } from 'three';
import { levelsAt } from '../../world/render/place.ts';
import type { LightVolume } from '../../world/render/place.ts';

type P = readonly [number, number, number];
type Source = readonly [at: P, strength: number, reach: number];

const SKY: readonly Source[] = [
  [[-0.2, 1.8, 5.6], 0.62, 3.4], [[-1.2, 3.7, -2.25], 0.3, 1.5], [[0.3, 3.7, -2.25], 0.3, 1.5], [[1.6, 3.7, -2.25], 0.3, 1.5],
  [[0.6, 1.5, -7.3], 0.22, 1], [[-1.2, 3.2, -7.3], 0.2, 0.9], [[1.4, 3.2, -7.3], 0.2, 0.9], [[-6.2, 2.9, -1], 0.24, 1.1], [[-6.2, 2.9, 2.1], 0.24, 1.1],
];
const SUN: readonly Source[] = [[[0.2, 0.5, 5.6], 0.5, 2.8], [[0.2, 0.2, 1.5], 0.16, 2]];
/** Hung lower than the glass is: a tin roof over each throws its light down, on whatever is worked at. */
const TUBES: readonly Source[] = [[[0.68, 2.3, -1.42], 0.85, 2], [[-0.24, 2.3, 1.9], 0.85, 2], [[1.22, 1.9, -6.2], 0.7, 1.2]];
const WARM: readonly Source[] = [[[2.35, 1.75, -2.5], 0.9, 1.15], [[0.9, 3.45, -6.2], 0.6, 0.8], [[-0.4, -0.65, 0.4], 0.4, 0.5], [[-1.2, 0.7, -6.4], 0.55, 0.9]];

/** The two bays, the pit and the loft. */
const LOW: P = [-6.2, -1.3, -7.3];
const SIZE: P = [9, 5.2, 12.2];
const CELLS: P = [20, 10, 28];
/** Between the bays there is a wall with a gap in it. */
const GAP = -2.7;
const REACH = 0.3;

export function roughLight(): LightVolume {
  const [nx, ny, nz] = CELLS;
  const data = new Uint8Array(nx * ny * nz * 4 * 4);
  const [at, way, sum] = [new Vector3(), new Vector3(), new Vector3()];
  const place = (i: number, n: number, low: number, size: number): number => low + size * i / (n - 1);
  [SKY, SUN, TUBES, WARM].forEach((sources, part) => {
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      at.set(place(i, nx, LOW[0], SIZE[0]), place(j, ny, LOW[1], SIZE[1]), place(k, nz, LOW[2], SIZE[2]));
      let level = 0.03;
      sum.set(0, 0.012, 0);
      for (const [from, strength, reach] of sources) {
        way.set(...from).sub(at);
        const share = strength / (1 + (way.length() / reach) ** 2) * (at.x < GAP && from[0] > GAP ? 0.45 : 1);
        level += share;
        sum.addScaledVector(way.normalize(), share * 0.8);
      }
      sum.multiplyScalar(1 / level);
      const cell = (((part * nz + k) * ny + j) * nx + i) * 4;
      data.set([sum.x, sum.y, sum.z].map((x) => Math.round((x * 0.5 + 0.5) * 255)), cell);
      data[cell + 3] = Math.round(Math.min(1, level) * 255);
    }
  });
  const texture = new Data3DTexture(data, nx, ny, nz * 4);
  texture.format = RGBAFormat;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  const alpha = data.filter((_, i) => i % 4 === 3);
  const about = { low: LOW, size: SIZE, cells: CELLS, reach: [REACH, REACH, REACH, REACH] as const };
  return {
    texture, low: new Vector3(...LOW), size: new Vector3(...SIZE), reach: new Vector4(REACH, REACH, REACH, REACH),
    levels: (p) => levelsAt(alpha, about, p), dispose: () => texture.dispose(),
  };
}
