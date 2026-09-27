// Development stand-in for buildings.bin / roads.bin (same shapes as src/data/buildings.js and
// src/data/roads.js). Used only when the real files are missing (sandbox + graceful degradation):
// a few SF-like districts at their real positions — Financial District towers, SoMa, the Mission
// and the Sunset's row-house grid — with a street grid and a freeway.
import { latLonToLocal } from '../../core/geo.js';
import { hash01 } from './geom2d.js';

function ll(lat, lon) {
  const p = latLonToLocal(lat, lon);
  return [p.x, p.z];
}

class Builder {
  constructor() {
    this.xs = [];
    this.zs = [];
    this.start = [];
    this.length = [];
    this.height = [];
    this.kind = [];
    this.roof = [];
    this.names = [];
  }
  add(ring, height, kind, roof, name = '') {
    this.start.push(this.xs.length);
    this.length.push(ring.length);
    for (const [x, z] of ring) {
      this.xs.push(x);
      this.zs.push(z);
    }
    this.height.push(height);
    this.kind.push(kind);
    this.roof.push(...roof);
    this.names.push(name);
  }
}

const rot = (cx, cz, a) => (x, z) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [cx + x * c - z * s, cz + x * s + z * c];
};

/** Mock buildings in the loadBuildings() shape (kind: 0 unknown, 1 residential, 2 commercial, 3 industrial). */
export function createMockBuildings() {
  const b = new Builder();
  let seed = 1;
  const r = () => hash01(seed++, 17);

  // Row-house districts: blocks of lots along both long sides of each block
  const rowDistrict = (lat, lon, ang, nbx, nbz, blockW, blockL, street, hBase, hVar) => {
    const [cx, cz] = ll(lat, lon);
    const T = rot(cx, cz, ang);
    for (let bx = 0; bx < nbx; bx++) {
      for (let bz = 0; bz < nbz; bz++) {
        const x0 = (bx - nbx / 2) * (blockW + street);
        const z0 = (bz - nbz / 2) * (blockL + street);
        const lotW = 7.6;
        const depth = blockW / 2 - 4;
        const lots = Math.floor(blockL / lotW);
        for (let side = 0; side < 2; side++) {
          for (let k = 0; k < lots; k++) {
            if (r() < 0.04) continue;
            const za = z0 + k * lotW;
            const xa = side === 0 ? x0 : x0 + blockW - depth;
            const d = depth * (0.7 + 0.3 * r());
            const xb = side === 0 ? xa + d : x0 + blockW;
            const xa2 = side === 0 ? xa : xb - d;
            const ring = [T(xa2, za), T(xb, za), T(xb, za + lotW - 0.2), T(xa2, za + lotW - 0.2)];
            const h = hBase + r() * hVar;
            const g = 150 + r() * 70;
            b.add(ring, h, r() < 0.1 ? 2 : 1, [g, g - 3, g - 8]);
          }
        }
      }
    }
  };
  rowDistrict(37.7535, -122.4905, 0, 14, 5, 80, 180, 22, 8, 5); // Sunset
  rowDistrict(37.7605, -122.4185, 0, 8, 6, 90, 110, 20, 9, 7); // Mission
  rowDistrict(37.7985, -122.4260, 0, 6, 5, 80, 120, 21, 10, 8); // Russian Hill / Marina-ish

  // Downtown towers
  const [dx, dz] = ll(37.7905, -122.3990);
  for (let i = 0; i < 9; i++) {
    for (let j = 0; j < 9; j++) {
      const x0 = dx + (i - 4.5) * 115;
      const z0 = dz + (j - 4.5) * 115;
      const nb = 1 + Math.floor(r() * 3);
      for (let k = 0; k < nb; k++) {
        const w = 30 + r() * 30;
        const d = 30 + r() * 30;
        const ox = x0 + (k % 2) * 50;
        const oz = z0 + Math.floor(k / 2) * 50;
        const distC = Math.hypot(i - 4.5, j - 4.5);
        const h = Math.max(20, (230 - distC * 38) * (0.4 + 0.8 * r()));
        const g = 120 + r() * 80;
        b.add([[ox, oz], [ox + w, oz], [ox + w, oz + d], [ox, oz + d]], h, 2, [g, g, g], h > 150 ? `Tower ${i}-${j}` : '');
      }
    }
  }
  // SoMa warehouses (rotated grid)
  const T = rot(...ll(37.7765, -122.4040), Math.PI / 4);
  for (let i = 0; i < 12; i++) {
    for (let j = 0; j < 8; j++) {
      const w = 40 + r() * 50;
      const d = 30 + r() * 60;
      const x = (i - 6) * 110;
      const z = (j - 4) * 120;
      const h = r() < 0.2 ? 30 + r() * 40 : 8 + r() * 10;
      const g = 140 + r() * 90;
      b.add([T(x, z), T(x + w, z), T(x + w, z + d), T(x, z + d)], h, r() < 0.5 ? 3 : 2, [g, g - 5, g - 10]);
    }
  }

  const count = b.height.length;
  const start = Uint32Array.from(b.start);
  const length = Uint32Array.from(b.length);
  const xs = Float32Array.from(b.xs);
  const zs = Float32Array.from(b.zs);
  const cx = new Float32Array(count);
  const cz = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    let sx = 0;
    let sz = 0;
    for (let k = start[i]; k < start[i] + length[i]; k++) {
      sx += xs[k];
      sz += zs[k];
    }
    cx[i] = sx / length[i];
    cz[i] = sz / length[i];
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let k = 0; k < xs.length; k++) {
    minX = Math.min(minX, xs[k]);
    maxX = Math.max(maxX, xs[k]);
    minZ = Math.min(minZ, zs[k]);
    maxZ = Math.max(maxZ, zs[k]);
  }
  return {
    count,
    height: Float32Array.from(b.height),
    minHeight: new Float32Array(count),
    start,
    length,
    xs,
    zs,
    cx,
    cz,
    kind: Uint8Array.from(b.kind),
    roof: Uint8Array.from(b.roof),
    id: Uint32Array.from({ length: count }, (_, i) => i),
    names: b.names,
    bounds: { minX, maxX, minZ, maxZ },
    mock: true,
  };
}

/** Mock roads in the loadRoads() shape. cls: 0 motorway … 5 residential (see roads.js CLASS). */
export function createMockRoads() {
  const pl = [];
  const add = (pts, cls, lanes = 2, isBridge = 0, name = '') => pl.push({ pts, cls, lanes, isBridge, name });
  const grid = (lat, lon, ang, nbx, nbz, blockW, blockL, street) => {
    const [cx, cz] = ll(lat, lon);
    const T = rot(cx, cz, ang);
    const W = nbx * (blockW + street);
    const L = nbz * (blockL + street);
    for (let i = 0; i <= nbx; i++) {
      const x = (i - nbx / 2) * (blockW + street) - street / 2;
      add([T(x, -L / 2 - street), T(x, L / 2)], i % 4 === 0 ? 3 : 5, 2);
    }
    for (let j = 0; j <= nbz; j++) {
      const z = (j - nbz / 2) * (blockL + street) - street / 2;
      add([T(-W / 2 - street, z), T(W / 2, z)], j % 3 === 0 ? 2 : 5, j % 3 === 0 ? 4 : 2);
    }
  };
  grid(37.7535, -122.4905, 0, 14, 5, 80, 180, 22);
  grid(37.7605, -122.4185, 0, 8, 6, 90, 110, 20);
  grid(37.7985, -122.4260, 0, 6, 5, 80, 120, 21);
  grid(37.7905, -122.3990, 0, 9, 9, 95, 95, 20);
  // US-101-ish freeway: SFO → downtown
  add([ll(37.6130, -122.3960), ll(37.6600, -122.4030), ll(37.7080, -122.3980), ll(37.7400, -122.4050), ll(37.7650, -122.4060), ll(37.7720, -122.4150)], 0, 4, 0, 'US 101');
  add([ll(37.7720, -122.4150), ll(37.7790, -122.3990), ll(37.7870, -122.3900)], 0, 4, 0, 'I-80');

  const count = pl.length;
  const start = new Uint32Array(count);
  const length = new Uint32Array(count);
  const xsA = [];
  const zsA = [];
  pl.forEach((p, i) => {
    start[i] = xsA.length;
    length[i] = p.pts.length;
    for (const [x, z] of p.pts) {
      xsA.push(x);
      zsA.push(z);
    }
  });
  return {
    count,
    cls: Uint8Array.from(pl.map((p) => p.cls)),
    isBridge: Uint8Array.from(pl.map((p) => p.isBridge)),
    isTunnel: new Uint8Array(count),
    isLink: new Uint8Array(count),
    level: new Int8Array(count),
    lanes: Uint8Array.from(pl.map((p) => p.lanes)),
    start,
    length,
    xs: Float32Array.from(xsA),
    zs: Float32Array.from(zsA),
    names: pl.map((p) => p.name),
    mock: true,
  };
}
