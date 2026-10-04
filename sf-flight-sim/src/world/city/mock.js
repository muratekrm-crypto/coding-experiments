// Synthetic stand-ins for the data agent's buildings / roads / landcover and for the terrain, used
// by the sandbox (?mock=1, or when the real files are missing) and the unit tests. Same shapes as
// the normalised data produced by ./data.js.
import { latLonToLocal, WORLD_BOUNDS } from '../../core/geo.js';
import { KIND, ROAD, RF } from './config.js';
import { mulberry32 } from './roadGeometry.js';

/** Smooth fake SF-like hills (m). */
export function mockHeight(x, z) {
  const tp = latLonToLocal(37.7544, -122.4477); // Twin Peaks
  const d = Math.hypot(x - tp.x, z - tp.z);
  let h = 260 * Math.exp(-(d * d) / (2 * 1600 * 1600));
  h += 25 * Math.sin(x / 700) * Math.cos(z / 900) + 30;
  return h;
}

/** Synthetic downtown-ish grid: towers near Salesforce Tower, houses elsewhere. */
export function mockBuildings({ centerX = -1583, centerZ = -18699, radius = 3500, spacing = 110 } = {}) {
  const rand = mulberry32(42);
  const xz = [];
  const ringStart = [0];
  const height = [];
  const roof = [];
  const kind = [];
  const names = [];
  const nameIdx = [];
  const addBox = (x, z, w, d, rot, h, k, name) => {
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const pts = [
      [-w / 2, -d / 2],
      [w / 2, -d / 2],
      [w / 2, d / 2],
      [-w / 2, d / 2],
    ];
    for (const [px, pz] of pts) xz.push(x + px * c - pz * s, z + px * s + pz * c);
    ringStart.push(xz.length / 2);
    height.push(h);
    const g = 90 + Math.floor(rand() * 80);
    roof.push(g, g - 5, g - 10);
    kind.push(k);
    nameIdx.push(name ? names.push(name) - 1 : -1);
  };
  addBox(centerX, centerZ, 52, 52, 0.1, 326, KIND.COMMERCIAL, 'Salesforce Tower');
  for (let gx = -radius; gx <= radius; gx += spacing) {
    for (let gz = -radius; gz <= radius; gz += spacing) {
      const d = Math.hypot(gx, gz);
      if (d > radius || d < 60) continue;
      const bx = centerX + gx;
      const bz = centerZ + gz;
      // each block: a few lots
      const lots = d < 900 ? 3 : 6;
      for (let l = 0; l < lots; l++) {
        const ox = (rand() - 0.5) * spacing * 0.6;
        const oz = (rand() - 0.5) * spacing * 0.6;
        const tall = d < 900 ? 40 + rand() * 180 * Math.exp(-d / 500) : 6 + rand() * 9;
        const w = d < 900 ? 25 + rand() * 20 : 7 + rand() * 8;
        const dd = d < 900 ? 25 + rand() * 20 : 14 + rand() * 12;
        addBox(bx + ox, bz + oz, w, dd, 0.12, tall, d < 900 ? KIND.COMMERCIAL : KIND.RESIDENTIAL);
      }
    }
  }
  return {
    count: height.length,
    xz: Float32Array.from(xz),
    ringStart: Uint32Array.from(ringStart),
    height: Float32Array.from(height),
    roof: Uint8Array.from(roof),
    kind: Uint8Array.from(kind),
    names,
    nameIdx: Int32Array.from(nameIdx),
  };
}

/** Synthetic road grid around the same centre (+ one freeway). */
export function mockRoads({ centerX = -1583, centerZ = -18699, radius = 3500, spacing = 110 } = {}) {
  const xz = [];
  const start = [0];
  const cls = [];
  const flags = [];
  const lanes = [];
  const add = (pts, c, f = 0, l = 0) => {
    for (const p of pts) xz.push(p[0], p[1]);
    start.push(xz.length / 2);
    cls.push(c);
    flags.push(f);
    lanes.push(l);
  };
  const r = radius;
  for (let g = -r; g <= r; g += spacing) {
    const half = Math.sqrt(Math.max(0, r * r - g * g));
    const c = Math.abs(g) % (spacing * 5) < 1 ? ROAD.SECONDARY : ROAD.RESIDENTIAL;
    add([[centerX + g + 55, centerZ - half], [centerX + g + 55, centerZ + half]], c);
    add([[centerX - half, centerZ + g + 55], [centerX + half, centerZ + g + 55]], c);
  }
  add([[centerX - r, centerZ + 600], [centerX, centerZ + 300], [centerX + r, centerZ + 900]], ROAD.MOTORWAY, RF.ONEWAY, 4);
  add([[centerX - r, centerZ + 625], [centerX, centerZ + 325], [centerX + r, centerZ + 925]].reverse(), ROAD.MOTORWAY, RF.ONEWAY, 4);
  return {
    count: cls.length,
    xz: Float32Array.from(xz),
    start: Uint32Array.from(start),
    cls: Uint8Array.from(cls),
    flags: Uint8Array.from(flags),
    lanes: Uint8Array.from(lanes),
    names: null,
    nameIdx: null,
  };
}

/** Synthetic landcover sampler: trees in a "park" disc west of the centre. */
export function mockLandcover({ centerX = -1583 - 2200, centerZ = -18699 + 600 } = {}) {
  const b = WORLD_BOUNDS;
  return {
    bounds: b,
    sample(x, z, out) {
      const d = Math.hypot(x - centerX, z - centerZ);
      out.water = 0;
      out.tree = d < 900 ? 0.8 : 0.05;
      out.built = d < 900 ? 0.1 : 0.7;
      out.grass = d < 1000 ? 0.8 : 0;
      return out;
    },
  };
}
