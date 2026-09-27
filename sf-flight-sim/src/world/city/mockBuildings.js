// Mock building data with the same shape as src/data/buildings.js loadBuildings(), for the
// sandbox (?mock=1) and unit tests. Generates SF-like blocks: rowhouses, mid-rises, a downtown
// cluster of towers and some industrial sheds, laid out on a rotated street grid.
import { latLonToLocal } from '../../core/geo.js';

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

/**
 * @param {{count?:number, seed?:number, center?:{x:number,z:number}, extent?:number}} [opt]
 * @returns {{count:number,height:Float32Array,minHeight:Float32Array,start:Uint32Array,length:Uint32Array,
 *   xs:Float32Array,zs:Float32Array,cx:Float32Array,cz:Float32Array,kind:Uint8Array}}
 */
export function createMockBuildings({ count = 40000, seed = 7, center, extent = 4500 } = {}) {
  const r = rng(seed);
  const c = center ?? latLonToLocal(37.7897, -122.4072); // downtown-ish
  const downtown = latLonToLocal(37.7905, -122.3990);
  const xs = [];
  const zs = [];
  const start = [];
  const length = [];
  const height = [];
  const minHeight = [];
  const kind = [];
  const cxs = [];
  const czs = [];
  const rot = (-9 * Math.PI) / 180; // SF street grid is rotated a few degrees
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  const push = (poly, h, k) => {
    start.push(xs.length);
    length.push(poly.length);
    let sx = 0;
    let sz = 0;
    for (const [lx, lz] of poly) {
      const x = c.x + lx * cr - lz * sr;
      const z = c.z + lx * sr + lz * cr;
      xs.push(x);
      zs.push(z);
      sx += x;
      sz += z;
    }
    cxs.push(sx / poly.length);
    czs.push(sz / poly.length);
    height.push(h);
    minHeight.push(0);
    kind.push(k);
  };
  const blockW = 125; // SF blocks ~ 125 x 80 m
  const blockD = 85;
  const street = 20;
  const nb = Math.ceil((2 * extent) / (blockW + street));
  for (let bi = 0; bi < nb && start.length < count; bi++) {
    for (let bj = 0; bj < nb && start.length < count; bj++) {
      const x0 = -extent + bi * (blockW + street);
      const z0 = -extent + bj * (blockD + street);
      const wx = c.x + (x0 + blockW / 2) * cr - (z0 + blockD / 2) * sr;
      const wz = c.z + (x0 + blockW / 2) * sr + (z0 + blockD / 2) * cr;
      const dd = Math.hypot(wx - downtown.x, wz - downtown.z);
      if (r() < 0.06) continue; // park / empty block
      if (dd < 900) {
        // downtown: a few big buildings per block, some towers
        const n = 2 + Math.floor(r() * 3);
        const w = blockW / n;
        for (let k = 0; k < n; k++) {
          const tall = r() < Math.max(0.15, 1 - dd / 900);
          const h = tall ? 60 + r() * 180 * (1 - dd / 1100) : 20 + r() * 40;
          const bx = x0 + k * w + 2;
          const bw = w - 4;
          if (r() < 0.3) {
            // L shape
            push([[bx, z0], [bx + bw, z0], [bx + bw, z0 + blockD * 0.5], [bx + bw * 0.5, z0 + blockD * 0.5], [bx + bw * 0.5, z0 + blockD], [bx, z0 + blockD]], h, 2);
          } else {
            push([[bx, z0], [bx + bw, z0], [bx + bw, z0 + blockD], [bx, z0 + blockD]], h, 2);
          }
        }
      } else if (r() < 0.12) {
        // industrial shed
        push([[x0 + 3, z0 + 3], [x0 + blockW - 3, z0 + 3], [x0 + blockW - 3, z0 + blockD - 3], [x0 + 3, z0 + blockD - 3]], 7 + r() * 8, 3);
      } else if (r() < 0.25) {
        // mid-rise apartments around the block edge
        push([[x0, z0], [x0 + blockW, z0], [x0 + blockW, z0 + 25], [x0, z0 + 25]], 15 + r() * 20, 1);
        push([[x0, z0 + blockD - 25], [x0 + blockW, z0 + blockD - 25], [x0 + blockW, z0 + blockD], [x0, z0 + blockD]], 15 + r() * 20, 1);
      } else {
        // rowhouses: two rows of narrow lots (7.6 m) facing the long streets
        const lot = 7.6;
        const nl = Math.floor(blockW / lot);
        for (let row = 0; row < 2; row++) {
          const zz = row === 0 ? z0 : z0 + blockD - 28;
          for (let l = 0; l < nl; l++) {
            if (r() < 0.05) continue;
            const depth = 18 + r() * 10;
            const zA = row === 0 ? zz : z0 + blockD - depth;
            push([[x0 + l * lot, zA], [x0 + (l + 1) * lot - 0.3, zA], [x0 + (l + 1) * lot - 0.3, zA + depth], [x0 + l * lot, zA + depth]], 7 + r() * 6, 1);
          }
        }
      }
    }
  }
  return {
    count: start.length,
    height: Float32Array.from(height),
    minHeight: Float32Array.from(minHeight),
    start: Uint32Array.from(start),
    length: Uint32Array.from(length),
    xs: Float32Array.from(xs),
    zs: Float32Array.from(zs),
    cx: Float32Array.from(cxs),
    cz: Float32Array.from(czs),
    kind: Uint8Array.from(kind),
  };
}
