// World queries: ground height / surface type, collision, building exclusions.
// Providers REGISTER here (terrain, airport, landmarks, city); flight model & cameras QUERY.
import * as THREE from 'three';
const _v = new THREE.Vector3();

export class World {
  constructor(engine) {
    this.engine = engine;
    this.terrain = null;         // { getHeight(x,z), getNormal(x,z,outV3), isWater(x,z) }
    this.surfaces = [];          // paved / deck surfaces
    this.colliders = [];         // analytic colliders
    this.colliderProviders = []; // (center, radius) => hit | null
    this.exclusions = [];        // building exclusion zones
  }
  setTerrain(p) { this.terrain = p; }
  getTerrainHeight(x, z) { return this.terrain ? this.terrain.getHeight(x, z) : 0; }
  isWater(x, z) { return this.terrain ? this.terrain.isWater(x, z) : false; }

  /** s = { name, type:'runway'|'taxiway'|'apron'|'deck'|'pier'|'helipad', polygon:[[x,z]...], height, friction? } */
  addSurface(s) {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const [x, z] of s.polygon) { a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, z); d = Math.max(d, z); }
    this.surfaces.push({ friction: 0.8, ...s, bbox: [a, b, c, d] });
  }

  /** Ground under (x,z). refY lets elevated decks be found only from above. */
  getGround(x, z, refY = Infinity, out = { normal: new THREE.Vector3() }) {
    let best = null;
    for (const s of this.surfaces) {
      const bb = s.bbox;
      if (x < bb[0] || x > bb[2] || z < bb[1] || z > bb[3] || s.height > refY + 1.0) continue;
      if (!pointInPolygon(x, z, s.polygon)) continue;
      if (!best || s.height > best.height) best = s;
    }
    const th = this.getTerrainHeight(x, z);
    const water = this.isWater(x, z);
    if (best && (best.height >= th - 0.5 || water)) {
      out.height = best.height; out.type = best.type; out.friction = best.friction; out.name = best.name; out.water = false; out.normal.set(0, 1, 0);
      return out;
    }
    if (water) { out.height = 0; out.type = 'water'; out.friction = 0.05; out.name = 'water'; out.water = true; out.normal.set(0, 1, 0); return out; }
    out.height = th; out.type = 'ground'; out.friction = 0.55; out.name = 'terrain'; out.water = false;
    if (this.terrain?.getNormal) this.terrain.getNormal(x, z, out.normal); else out.normal.set(0, 1, 0);
    return out;
  }

  /** c = {name,type:'obb',center,halfSize,quaternion?} | {name,type:'sphere',center,radius} | {name,type:'capsule',a,b,radius} */
  addCollider(c) {
    if (c.type === 'obb') { c.quaternion = c.quaternion || new THREE.Quaternion(); c.inv = c.quaternion.clone().invert(); c.boundR = c.halfSize.length(); }
    this.colliders.push(c);
    return c;
  }
  removeCollider(c) { const i = this.colliders.indexOf(c); if (i >= 0) this.colliders.splice(i, 1); }
  addColliderProvider(fn) { this.colliderProviders.push(fn); }

  /** Sphere vs world objects (not terrain). Returns {name, point, normal, depth} | null */
  collideSphere(center, radius) {
    for (const c of this.colliders) {
      let hit = null;
      if (c.type === 'sphere') {
        const d = center.distanceTo(c.center);
        if (d < radius + c.radius) hit = { name: c.name, depth: radius + c.radius - d, normal: center.clone().sub(c.center).normalize(), point: c.center.clone() };
      } else if (c.type === 'obb') {
        if (center.distanceTo(c.center) > c.boundR + radius) continue;
        _v.copy(center).sub(c.center).applyQuaternion(c.inv);
        const h = c.halfSize;
        const px = Math.max(-h.x, Math.min(h.x, _v.x)), py = Math.max(-h.y, Math.min(h.y, _v.y)), pz = Math.max(-h.z, Math.min(h.z, _v.z));
        const dx = _v.x - px, dy = _v.y - py, dz = _v.z - pz, d2 = dx * dx + dy * dy + dz * dz;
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
    for (const fn of this.colliderProviders) { const hit = fn(center, radius); if (hit) return hit; }
    return null;
  }

  /** zone = {polygon:[[x,z]...]} | {x,z,radius}. The city skips buildings whose centroid is inside. */
  addBuildingExclusion(zone) {
    if (zone.polygon) {
      let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
      for (const [x, z] of zone.polygon) { a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, z); d = Math.max(d, z); }
      zone.bbox = [a, b, c, d];
    }
    this.exclusions.push(zone);
  }
  isBuildingExcluded(x, z) {
    for (const e of this.exclusions) {
      if (e.polygon) { const b = e.bbox; if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue; if (pointInPolygon(x, z, e.polygon)) return true; }
      else if ((x - e.x) ** 2 + (z - e.z) ** 2 < e.radius * e.radius) return true;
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
