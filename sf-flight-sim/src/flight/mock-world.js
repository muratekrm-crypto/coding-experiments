// Flat test world for flight-model unit tests and the flight sandbox. Uses the real World class
// so groundAt()/collide() behave exactly like in the game.
import { World } from '../core/world.js';

/**
 * @param {object} [opts]
 * @param {number} [opts.height=4]                 terrain height (m MSL)
 * @param {{x:number,z:number,heading:number,length:number,width:number,height?:number}|null} [opts.runway]
 *        flat paved strip centred on (x, z) along `heading` (deg)
 * @param {(x:number,z:number)=>boolean} [opts.water] true where the terrain is open water (height 0)
 * @param {{name:string,x:number,z:number,w:number,d:number,h:number}[]} [opts.boxes] obstacle boxes (ground-based)
 */
export function createMockWorld({ height = 4, runway = null, water = null, boxes = [] } = {}) {
  const world = new World();
  world.terrain = {
    getHeight: (x, z) => (water && water(x, z) ? -8 : height),
    isWater: (x, z) => !!(water && water(x, z)),
    bounds: { minX: -1e6, maxX: 1e6, minZ: -1e6, maxZ: 1e6 },
  };
  if (runway) {
    const hr = (runway.heading * Math.PI) / 180;
    const dx = Math.sin(hr);
    const dz = -Math.cos(hr);
    const h = runway.height ?? height;
    const res = { height: h, type: 'runway', friction: 0.8 };
    world.addSurface({
      name: 'test runway',
      sample(x, z) {
        const rx = x - runway.x;
        const rz = z - runway.z;
        const along = rx * dx + rz * dz;
        const across = rx * -dz + rz * dx;
        if (Math.abs(along) > runway.length / 2 || Math.abs(across) > runway.width / 2) return null;
        return res;
      },
    });
  }
  for (const b of boxes) {
    const hit = { name: b.name };
    world.addObstacle({
      name: b.name,
      test(x, y, z, r) {
        const cx = Math.max(b.x - b.w / 2, Math.min(x, b.x + b.w / 2));
        const cy = Math.max(b.y0 ?? height, Math.min(y, (b.y0 ?? height) + b.h));
        const cz = Math.max(b.z - b.d / 2, Math.min(z, b.z + b.d / 2));
        const dx = x - cx, dy = y - cy, dz = z - cz;
        return dx * dx + dy * dy + dz * dz <= r * r ? hit : null;
      },
    });
  }
  return world;
}
