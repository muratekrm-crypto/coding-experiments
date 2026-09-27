// Seagull flocks circling near the shore (Pier 39, Crissy Field, Alcatraz, Ocean Beach, Fort Point,
// Treasure Island). One InstancedMesh; wings flap in the vertex shader (PART.WING) with glide pauses;
// the CPU only places the few birds whose flock is near the camera.
import { latLonToLocal } from '../core/geo.js';
import { hash01 } from './rng.js';

export const FLOCKS = [
  { name: 'Pier 39', lat: 37.8105, lon: -122.4095, alt: 28, radius: 70, birds: 9 },
  { name: 'Crissy Field', lat: 37.8065, lon: -122.4615, alt: 22, radius: 90, birds: 8 },
  { name: 'Alcatraz', lat: 37.8278, lon: -122.4228, alt: 45, radius: 110, birds: 10 },
  { name: 'Fort Point', lat: 37.8098, lon: -122.4762, alt: 35, radius: 80, birds: 7 },
  { name: 'Ocean Beach', lat: 37.7605, lon: -122.5125, alt: 18, radius: 120, birds: 8 },
  { name: 'Ferry Building', lat: 37.7962, lon: -122.3905, alt: 25, radius: 60, birds: 6 },
];

/**
 * @param {{seed?: number}} [opts]
 * @returns {{total:number, update(T:number, camX:number, camY:number, camZ:number, fleet:object, range?:number): number}}
 */
export function createBirdFlocks({ seed = 3 } = {}) {
  const flocks = FLOCKS.map((f, fi) => {
    const p = latLonToLocal(f.lat, f.lon);
    const birds = [];
    for (let b = 0; b < f.birds; b++) {
      const r = (k) => hash01(seed, fi * 100 + b, k);
      birds.push({
        radius: f.radius * (0.45 + 0.75 * r(1)),
        omega: (0.12 + 0.1 * r(2)) * (r(3) < 0.2 ? -1 : 1), // most circle the same way
        phase: r(4) * Math.PI * 2,
        dy: (r(5) - 0.5) * 16,
        bob: 2 + r(6) * 4,
        wobble: 0.3 + r(7),
        flapRate: 9 + r(8) * 4,
        flapPhase: r(9) * 6.28,
        scale: 0.85 + r(10) * 0.35,
      });
    }
    return { ...f, x: p.x, z: p.z, birds };
  });
  const total = flocks.reduce((a, f) => a + f.birds.length, 0);
  return {
    total,
    flocks,
    /** Places the gulls of flocks within `range` m of the camera into `fleet` (an InstancedFleet). */
    update(T, camX, camY, camZ, fleet, range = 2500) {
      fleet.begin();
      for (const f of flocks) {
        const d = Math.hypot(f.x - camX, f.alt - camY, f.z - camZ);
        if (d > range) continue;
        for (const b of f.birds) {
          const a = b.phase + b.omega * T + 0.35 * Math.sin(T * 0.13 * b.wobble + b.phase);
          const R = b.radius * (1 + 0.15 * Math.sin(T * 0.21 + b.phase * 2));
          const x = f.x + Math.cos(a) * R;
          const z = f.z + Math.sin(a) * R;
          const y = f.alt + b.dy + b.bob * Math.sin(T * 0.6 + b.phase);
          // tangent heading of the circle (derivative of the position)
          const tx = -Math.sin(a) * Math.sign(b.omega);
          const tz = Math.cos(a) * Math.sign(b.omega);
          const heading = ((Math.atan2(tx, -tz) * 180) / Math.PI + 360) % 360;
          const roll = Math.sign(b.omega) * 18;
          // flap bursts with glides in between
          const flapping = Math.sin(T * 0.45 + b.phase * 3) > -0.25 ? 1 : 0;
          const amp = flapping ? 0.55 : 0.04;
          fleet.add(x, y, z, heading, 2, roll, b.scale, amp, b.flapRate, 1, b.flapPhase, 0xffffff);
        }
      }
      fleet.end();
      return fleet.n;
    },
  };
}
