// World query service: ground height / surface type, collision, building exclusions.
// Subsystems REGISTER providers here; the flight model, camera and traffic QUERY it.
//
//   terrain system  -> world.setTerrain({ getHeight(x,z), getNormal(x,z,outVec3), isWater(x,z) })
//   airport/landmarks -> world.addSurface({...}), world.addCollider({...}), world.addBuildingExclusion(...)
//   city            -> world.addColliderProvider((center, radius) => hit | null)

import * as THREE from 'three';

const _v = new THREE.Vector3();

export class World {
  constructor(engine) {
    this.engine = engine;
    this.terrain = null;
    this.surfaces = [];          // flat paved/deck surfaces
    this.colliders = [];         // analytic colliders
    this.colliderProviders = []; // functions (center: Vector3, radius) => hit | null
    this.exclusions = [];        // building exclusion zones
  }

  // ---------------------------------------------------------------- terrain
  setTerrain(provider) { this.terrain = provider; }

  /** Terrain (hydro-flattened DEM) height in meters MSL. Water areas return the seabed (<0). */
  getTerrainHeight(x, z) { return this.terrain ? this.terrain.getHeight(x, z) : 0; }

  isWater(x, z) { return this.terrain ? this.terrain.isWater(x, z) : false; }

  // ---------------------------------------------------------------- surfaces
  /**
   * Register a flat surface the aircraft can roll on.
   * s = { name, type: 'runway'|'taxiway'|'apron'|'deck'|'helipad'|'pier',
   *       polygon: [[x,z],...] (convex or concave, CCW or CW), height: meters MSL,
   *       friction?: 0..1 (default 0.8 paved) }
   */
  addSurface(s) {
    const poly = s.polygon;
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (const [x, z] of poly) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
    this.surfaces.push({ friction: 0.8, ...s, bbox: [minX, minZ, maxX, maxZ] });
  }

  /**
   * Ground under (x, z). `refY` (optional, meters MSL) lets elevated decks (bridges)
   * be found only when the query point is above them.
   * Returns { height, type, friction, normal: Vector3, water: boolean, name }.
   * type: 'water' | 'runway' | 'taxiway' | 'apron' | 'deck' | 'pier' | 'grass' | 'ground'
   */
  getGround(x, z, refY = Infinity, out = { normal: new THREE.Vector3() }) {
    let best = null;
    for (const s of this.surfaces) {
      const b = s.bbox;
      if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue;
      if (s.height > refY + 1.0) continue;
      if (!pointInPolygon(x, z, s.polygon)) continue;
      if (!best || s.height > best.height) best = s;
    }
    const th = this.getTerrainHeight(x, z);
    const water = this.isWater(x, z);
    if (best && (best.height >= th - 0.5 || water)) {
      out.height = best.height; out.type = best.type; out.friction = best.friction; out.name = best.name; out.water = false;
      out.normal.set(0, 1, 0);
      return out;
    }
    if (water) {
      out.height = 0; out.type = 'water'; out.friction = 0.05; out.name = 'water'; out.water = true;
      out.normal.set(0, 1, 0);
      return out;
    }
    out.height = th; out.type = 'ground'; out.friction = 0.55; out.name = 'terrain'; out.water = false;
    if (this.terrain?.getNormal) this.terrain.getNormal(x, z, out.normal); else out.normal.set(0, 1, 0);
    return out;
  }

  // ---------------------------------------------------------------- collision
  /**
   * c = { name, type: 'obb', center: Vector3, halfSize: Vector3, quaternion?: Quaternion }
   *   | { name, type: 'sphere', center: Vector3, radius }
   *   | { name, type: 'capsule', a: Vector3, b: Vector3, radius }
   */
  addCollider(c) {
    if (c.type === 'obb') {
      c.quaternion = c.quaternion || new THREE.Quaternion();
      c.inv = c.quaternion.clone().invert();
      c.boundR = c.halfSize.length();
    }
    this.colliders.push(c);
    return c;
  }

  removeCollider(c) { const i = this.colliders.indexOf(c); if (i >= 0) this.colliders.splice(i, 1); }

  addColliderProvider(fn) { this.colliderProviders.push(fn); }

  /** Sphere vs world (terrain NOT included — use getGround for that). Returns {name, point, normal, depth} | null */
  collideSphere(center, radius) {
    for (const c of this.colliders) {
      let hit = null;
      if (c.type === 'sphere') {
        const d = center.distanceTo(c.center);
        if (d < radius + c.radius) hit = { name: c.name, depth: radius + c.radius - d, normal: center.clone().sub(c.center).normalize(), point: c.center.clone() };
      } else if (c.type === 'obb') {
        if (center.distanceTo(c.center) > c.boundR + radius) continue;
        _v.copy(center).sub(c.center).applyQuaternion(c.inv);
        const hx = c.halfSize.x, hy = c.halfSize.y, hz = c.halfSize.z;
        const px = Math.max(-hx, Math.min(hx, _v.x)), py = Math.max(-hy, Math.min(hy, _v.y)), pz = Math.max(-hz, Math.min(hz, _v.z));
        const dx = _v.x - px, dy = _v.y - py, dz = _v.z - pz;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < radius * radius) {
          const p = new THREE.Vector3(px, py, pz).applyQuaternion(c.quaternion).add(c.center);
          hit = { name: c.name, depth: radius - Math.sqrt(d2), normal: center.clone().sub(p).normalize(), point: p };
        }
      } else if (c.type === 'capsule') {
        const p = closestPointOnSegment(center, c.a, c.b, new THREE.Vector3());
        const d = center.distanceTo(p);
        if (d < radius + c.radius) hit = { name: c.name, depth: radius + c.radius - d, normal: center.clone().sub(p).normalize(), point: p };
      }
      if (hit) return hit;
    }
    for (const fn of this.colliderProviders) {
      const hit = fn(center, radius);
      if (hit) return hit;
    }
    return null;
  }

  // ---------------------------------------------------------------- building exclusions
  /** zone = { polygon: [[x,z],...] } | { x, z, radius }  (+ optional tag). Buildings whose centroid is inside are not generated by the city. */
  addBuildingExclusion(zone) {
    if (zone.polygon) {
      let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
      for (const [x, z] of zone.polygon) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
      zone.bbox = [minX, minZ, maxX, maxZ];
    }
    this.exclusions.push(zone);
  }

  isBuildingExcluded(x, z) {
    for (const e of this.exclusions) {
      if (e.polygon) {
        const b = e.bbox;
        if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue;
        if (pointInPolygon(x, z, e.polygon)) return true;
      } else if ((x - e.x) ** 2 + (z - e.z) ** 2 < e.radius * e.radius) return true;
    }
    return false;
  }
}

export function pointInPolygon(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

export function closestPointOnSegment(p, a, b, out) {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / (abx * abx + aby * aby + abz * abz || 1)));
  return out.set(a.x + abx * t, a.y + aby * t, a.z + abz * t);
}
