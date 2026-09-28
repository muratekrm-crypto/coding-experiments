// Build context shared by all landmark builders: materials, lights, LOD, ground queries and the
// world registry (deck surfaces, colliders, building exclusions, lane paths for traffic).
import * as THREE from 'three';
import { MaterialLib } from './materials.js';
import { LightBatch } from './lights.js';
import { LodManager } from './lod.js';

export class Ctx {
  constructor(engine, refs) {
    this.engine = engine; this.refs = refs || {}; this.world = engine.world;
    this.mats = new MaterialLib(engine);
    this.lights = new LightBatch(engine.sharedUniforms);
    this.lod = new LodManager();
    this.root = new THREE.Group(); this.root.name = 'landmarks';
    this.root.matrixAutoUpdate = true;
    engine.scene.add(this.root);
    this.lanes = []; this.surfaceCount = 0; this.exclusions = []; this.info = [];
    this.stats = { meshes: 0, triangles: 0, instances: 0 };
  }
  get hasTerrain() { return !!this.world.terrain; }
  /** Terrain height (m MSL) at world (x, z); `fallback` (number or fn) when no terrain data is loaded. */
  ground(x, z, fallback = 0) {
    if (this.world.terrain) { const h = this.world.getTerrainHeight(x, z); if (Number.isFinite(h)) return h; }
    return typeof fallback === 'function' ? fallback(x, z) : fallback;
  }
  /** Min terrain height over a set of world points. */
  groundMin(pts, fallback = 0) { let m = Infinity; for (const [x, z] of pts) m = Math.min(m, this.ground(x, z, fallback)); return m; }
  /** Group whose local +X runs along (dx, dz), local +Z to the right of it, origin at (x0, 0, z0). */
  frameGroup(name, x0, z0, dx, dz) {
    const g = new THREE.Group(); g.name = name;
    g.position.set(x0, 0, z0); g.rotation.y = Math.atan2(-dz, dx);
    this.root.add(g); g.updateMatrixWorld(true);
    return g;
  }
  /** Plain group at a world position with rotation about Y (radians). */
  siteGroup(name, x, y, z, rotY = 0) {
    const g = new THREE.Group(); g.name = name; g.position.set(x, y, z); g.rotation.y = rotY;
    this.root.add(g); g.updateMatrixWorld(true);
    return g;
  }
  mesh(name, builder, material, { cast = false, receive = false } = {}) {
    const geo = builder.isBufferGeometry ? builder : builder.toGeometry();
    const m = new THREE.Mesh(geo, material); m.name = name;
    m.castShadow = cast; m.receiveShadow = receive; m.matrixAutoUpdate = false; m.layers.enable(1);
    this.stats.meshes++; this.stats.triangles += (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
    return m;
  }
  instanced(name, geo, material, matrices, { cast = false, receive = false } = {}) {
    const m = new THREE.InstancedMesh(geo, material, Math.max(1, matrices.length));
    m.name = name; m.castShadow = cast; m.receiveShadow = receive; m.layers.enable(1);
    for (let i = 0; i < matrices.length; i++) m.setMatrixAt(i, matrices[i]);
    m.count = matrices.length; m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere(); m.frustumCulled = true;
    this.stats.instances += matrices.length;
    this.stats.triangles += ((geo.index ? geo.index.count : geo.attributes.position.count) / 3) * matrices.length;
    return m;
  }
  /**
   * Deck surfaces for physics along a parametric deck: pt(s, t) -> world Vector3, s in [s0, s1], t in [tMin, tMax].
   * Adaptive segment length so each flat polygon deviates < ~0.12 m from the true (sloped) deck.
   */
  deckSurfaces(name, pt, s0, s1, tMin, tMax, { maxLen = 60, minLen = 4, tol = 0.12, friction = 0.8 } = {}) {
    let s = s0, n = 0;
    while (s < s1 - 0.01) {
      let ds = Math.min(maxLen, s1 - s);
      for (;;) {
        const ya = pt(s, 0).y, yb = pt(s + ds, 0).y, ym = pt(s + ds / 2, 0).y;
        const err = Math.max(Math.abs(ya - yb) / 2, Math.abs(ym - (ya + yb) / 2));
        if (err <= tol || ds <= minLen) break;
        ds = Math.max(minLen, ds / 2);
      }
      const a = pt(s, tMin), b = pt(s + ds, tMin), c = pt(s + ds, tMax), d = pt(s, tMax);
      const h = (pt(s, 0).y + pt(s + ds, 0).y) / 2;
      this.world.addSurface({ name, type: 'deck', polygon: [[a.x, a.z], [b.x, b.z], [c.x, c.z], [d.x, d.z]], height: h, friction });
      s += ds; n++;
    }
    this.surfaceCount += n;
    return n;
  }
  /** Building exclusion from a local rectangle (u0..u1, t0..t1) mapped through toWorld(u, t) -> [x, z]. */
  excludeRect(toWorld, u0, u1, t0, t1) {
    const poly = [toWorld(u0, t0), toWorld(u1, t0), toWorld(u1, t1), toWorld(u0, t1)];
    this.world.addBuildingExclusion({ polygon: poly }); this.exclusions.push(poly);
    return poly;
  }
  excludePoly(poly, grow = 0) {
    let p = poly;
    if (grow) {
      let cx = 0, cz = 0; for (const [x, z] of poly) { cx += x; cz += z; } cx /= poly.length; cz /= poly.length;
      p = poly.map(([x, z]) => { const dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz) || 1; return [x + (dx / l) * grow, z + (dz / l) * grow]; });
    }
    this.world.addBuildingExclusion({ polygon: p }); this.exclusions.push(p);
    return p;
  }
  excludeCircle(x, z, radius) { this.world.addBuildingExclusion({ x, z, radius }); this.exclusions.push({ x, z, radius }); }
  /** OBB collider from a world centre, half size and rotation about Y. */
  boxCollider(name, cx, cy, cz, hx, hy, hz, rotY = 0) {
    return this.world.addCollider({ name, type: 'obb', center: new THREE.Vector3(cx, cy, cz), halfSize: new THREE.Vector3(hx, hy, hz), quaternion: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY) });
  }
  capsuleCollider(name, a, b, radius) { return this.world.addCollider({ name, type: 'capsule', a: a.clone(), b: b.clone(), radius }); }
}
