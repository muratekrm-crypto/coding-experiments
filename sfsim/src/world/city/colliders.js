// D — building collisions for engine.world.addColliderProvider: per-tile spatial hash (32 m cells) over A2's
// footprints, sphere vs extruded footprint (base..top). Uses the decoded A2 tiles (engine.data.city).
import * as THREE from 'three';

const CELL = 32, OFF = 128, N = Math.ceil((1024 + 2 * OFF) / CELL);

export function createBuildingCollider(engine, data) {
  const cache = new Map();   // tile object -> index
  const world = engine.world;

  function indexTile(t) {
    let e = cache.get(t);
    if (e) return e;
    const B = t.buildings;
    if (!B || !B.count) { e = { empty: true }; cache.set(t, e); return e; }
    const n = B.count, bbox = new Float32Array(4 * n), cnt = new Uint32Array(N * N + 1);
    let maxTop = -1e9;
    const each = (b, f) => {
      const v0 = B.vertStart[B.ringStart[b]], v1 = B.vertStart[B.ringStart[b] + 1];
      let a = 1e9, c = 1e9, d = -1e9, g = -1e9;
      for (let v = v0; v < v1; v++) { const x = B.xz[2 * v], z = B.xz[2 * v + 1]; a = Math.min(a, x); d = Math.max(d, x); c = Math.min(c, z); g = Math.max(g, z); }
      bbox[4 * b] = a; bbox[4 * b + 1] = c; bbox[4 * b + 2] = d; bbox[4 * b + 3] = g;
      const i0 = Math.max(0, Math.floor((a + OFF) / CELL)), i1 = Math.min(N - 1, Math.floor((d + OFF) / CELL));
      const j0 = Math.max(0, Math.floor((c + OFF) / CELL)), j1 = Math.min(N - 1, Math.floor((g + OFF) / CELL));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f(j * N + i);
    };
    for (let b = 0; b < n; b++) { if (B.flags[b] & 8) continue; maxTop = Math.max(maxTop, B.top[b]); each(b, (k) => cnt[k + 1]++); }
    for (let k = 0; k < N * N; k++) cnt[k + 1] += cnt[k];
    const fill = cnt.slice(0, N * N), list = new Uint32Array(cnt[N * N]);
    for (let b = 0; b < n; b++) { if (B.flags[b] & 8) continue; each(b, (k) => { list[fill[k]++] = b; }); }
    e = { B, bbox, cnt, list, maxTop, excl: new Int8Array(n).fill(-1), x0: t.x0, z0: t.z0 };
    if (cache.size > 64) cache.delete(cache.keys().next().value);
    cache.set(t, e);
    return e;
  }

  function isExcl(e, b) {
    if (e.excl[b] >= 0) return e.excl[b] === 1;
    const B = e.B, v0 = B.vertStart[B.ringStart[b]], v1 = B.vertStart[B.ringStart[b] + 1];
    let mx = 0, mz = 0; for (let v = v0; v < v1; v++) { mx += B.xz[2 * v]; mz += B.xz[2 * v + 1]; }
    const r = world.isBuildingExcluded(mx / (v1 - v0) + e.x0, mz / (v1 - v0) + e.z0);
    e.excl[b] = r ? 1 : 0;
    return r;
  }

  function testTile(e, cx, cy, cz, r) {
    if (e.empty || cy - r > e.maxTop) return null;
    const lx = cx - e.x0, lz = cz - e.z0, B = e.B;
    const i0 = Math.max(0, Math.floor((lx - r + OFF) / CELL)), i1 = Math.min(N - 1, Math.floor((lx + r + OFF) / CELL));
    const j0 = Math.max(0, Math.floor((lz - r + OFF) / CELL)), j1 = Math.min(N - 1, Math.floor((lz + r + OFF) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const c = j * N + i;
      for (let k = e.cnt[c]; k < e.cnt[c + 1]; k++) {
        const b = e.list[k];
        if (cy - r > B.top[b] || cy + r < B.base[b]) continue;
        if (lx + r < e.bbox[4 * b] || lx - r > e.bbox[4 * b + 2] || lz + r < e.bbox[4 * b + 1] || lz - r > e.bbox[4 * b + 3]) continue;
        const v0 = B.vertStart[B.ringStart[b]], v1 = B.vertStart[B.ringStart[b] + 1];
        let inside = false, best = Infinity, bx = 0, bz = 0;
        for (let v = v0, w = v1 - 1; v < v1; w = v++) {
          const xi = B.xz[2 * v], zi = B.xz[2 * v + 1], xj = B.xz[2 * w], zj = B.xz[2 * w + 1];
          if ((zi > lz) !== (zj > lz) && lx < ((xj - xi) * (lz - zi)) / (zj - zi) + xi) inside = !inside;
          const ex = xj - xi, ez = zj - zi, L2 = ex * ex + ez * ez || 1;
          const t = Math.max(0, Math.min(1, ((lx - xi) * ex + (lz - zi) * ez) / L2));
          const px = xi + ex * t, pz = zi + ez * t, d2 = (lx - px) ** 2 + (lz - pz) ** 2;
          if (d2 < best) { best = d2; bx = px; bz = pz; }
        }
        const d = Math.sqrt(best);
        if (!inside && d > r) continue;
        if (isExcl(e, b)) continue;
        const top = B.top[b];
        const name = B.names?.get(b) || 'building';
        if (inside && cy > top - r * 0.5) {
          return { name, depth: top - (cy - r), normal: new THREE.Vector3(0, 1, 0), point: new THREE.Vector3(cx, top, cz) };
        }
        const n = inside ? new THREE.Vector3(bx - lx, 0, bz - lz) : new THREE.Vector3(lx - bx, 0, lz - bz);
        if (n.lengthSq() < 1e-8) n.set(0, 1, 0); else n.normalize();
        return { name, depth: inside ? r + d : r - d, normal: n, point: new THREE.Vector3(bx + e.x0, Math.min(cy, top), bz + e.z0) };
      }
    }
    return null;
  }

  return function collideBuildings(center, radius) {
    const S = data.tileSize;
    const i0 = Math.floor((center.x - radius - data.x0) / S), i1 = Math.floor((center.x + radius - data.x0) / S);
    const j0 = Math.floor((center.z - radius - data.z0) / S), j1 = Math.floor((center.z + radius - data.z0) / S);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (!data.hasTile(i, j)) continue;
      const t = data.getTile(i, j);
      if (!t) { if (center.y - radius < 700) data.loadTile(i, j).catch(() => {}); continue; }
      const hit = testTile(indexTile(t), center.x, center.y, center.z, radius);
      if (hit) return hit;
    }
    return null;
  };
}
