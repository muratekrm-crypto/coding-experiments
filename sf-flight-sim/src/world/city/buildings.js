// Building tiles: bucketing, nearest-first streaming through the worker pool, LOD visibility,
// exclusions, aviation lights, obstacle grid.
import * as THREE from 'three';
import { TILE, AVIATION_LIGHT_HEIGHT } from './config.js';
import { BuildingGrid } from './spatial.js';
import { buildingName } from './data.js';
import { WORLD_BOUNDS } from '../../core/geo.js';

/** CSR bucket of building indices per tile. */
export function bucketBuildings(B, size, originX, originZ, pick) {
  const nx = Math.ceil((WORLD_BOUNDS.maxX - originX) / size) + 1;
  const nz = Math.ceil((WORLD_BOUNDS.maxZ - originZ) / size) + 1;
  const tileOf = new Int32Array(B.count).fill(-1);
  const counts = new Uint32Array(nx * nz + 1);
  for (let i = 0; i < B.count; i++) {
    if (!pick(i)) continue;
    const tx = Math.floor((B.cx[i] - originX) / size);
    const tz = Math.floor((B.cz[i] - originZ) / size);
    if (tx < 0 || tz < 0 || tx >= nx || tz >= nz) continue;
    const t = tz * nx + tx;
    tileOf[i] = t;
    counts[t + 1]++;
  }
  for (let t = 0; t < nx * nz; t++) counts[t + 1] += counts[t];
  const items = new Uint32Array(counts[nx * nz]);
  const fill = counts.slice(0, nx * nz);
  for (let i = 0; i < B.count; i++) if (tileOf[i] >= 0) items[fill[tileOf[i]]++] = i;
  return { nx, nz, size, originX, originZ, start: counts, items, tileOf };
}

/** Distance (m) from (x, z) to an axis-aligned tile rectangle. */
export function distToRect(x, z, x0, z0, x1, z1) {
  const dx = x < x0 ? x0 - x : x > x1 ? x - x1 : 0;
  const dz = z < z0 ? z0 - z : z > z1 ? z - z1 : 0;
  return Math.hypot(dx, dz);
}

export class BuildingSystem {
  /**
   * @param {object} ctx engine context
   * @param {object} B prepared buildings
   * @param {object} opts { lod, pool, material, heightAt }
   */
  constructor(ctx, B, { lod, pool, material, heightAt }) {
    this.ctx = ctx;
    this.B = B;
    this.lod = lod;
    this.pool = pool;
    this.material = material;
    this.heightAt = heightAt;
    this.group = new THREE.Group();
    this.group.name = 'city-buildings';
    ctx.scene.add(this.group);
    const fineSize = TILE.size;
    const coarseSize = TILE.size * TILE.coarseFactor;
    this.layers = [
      { name: 'minor', major: 0, bucket: bucketBuildings(B, fineSize, TILE.originX, TILE.originZ, (i) => !B.major[i]), tiles: new Map() },
      { name: 'major', major: 1, bucket: bucketBuildings(B, coarseSize, TILE.originX, TILE.originZ, (i) => !!B.major[i]), tiles: new Map() },
    ];
    for (const L of this.layers) {
      // list of non-empty tile ids
      L.nonEmpty = [];
      const { start, nx, nz } = L.bucket;
      for (let t = 0; t < nx * nz; t++) if (start[t + 1] > start[t]) L.nonEmpty.push(t);
    }
    this.getBase = (i) => {
      let b = B.base[i];
      if (b === b) return b;
      b = Infinity;
      const s = B.ringStart[i];
      const e = B.ringStart[i + 1];
      for (let k = s; k < e; k++) {
        const h = heightAt(B.xz[2 * k], B.xz[2 * k + 1]);
        if (h < b) b = h;
      }
      const hc = heightAt(B.cx[i], B.cz[i]);
      if (hc < b) b = hc;
      if (!Number.isFinite(b)) b = 0;
      b -= 0.8; // skirt below the lowest point: no gaps where the terrain mesh is coarser
      B.base[i] = b;
      return b;
    };
    this.grid = new BuildingGrid(B, WORLD_BOUNDS, 64, this.getBase);
    this.obstacle = {
      name: 'city-buildings',
      test: (x, y, z, r) => {
        const i = this.grid.query(x, y, z, r);
        if (i < 0) return null;
        const label = buildingName(B, i);
        return label ? { name: 'building', label } : { name: 'building' };
      },
    };
    this.offObstacle = ctx.world?.addObstacle?.(this.obstacle);
    this.aviation = createAviationLights(ctx);
    this.group.add(this.aviation.points);
    this.stats = { tilesLoaded: 0, building: 0, vertices: 0, triangles: 0, jobs: 0, buildMs: 0 };
    this._camX = NaN;
    this._camZ = NaN;
    this._queue = [];
    this._requeueIn = 0;
  }

  setLod(lod) {
    this.lod = lod;
    this._requeueIn = 0;
  }

  /** Marks buildings excluded after tiles were built: rebuild the affected tiles. */
  invalidate(indices) {
    if (!indices.length) return;
    const set = new Set(indices);
    this.grid.remove((i) => set.has(i));
    for (const L of this.layers) {
      for (const i of indices) {
        const t = L.bucket.tileOf[i];
        if (t < 0) continue;
        const tile = L.tiles.get(t);
        if (tile) tile.dirty = true;
      }
    }
    this._requeueIn = 0;
  }

  _radius(L) {
    return L.major ? this.lod.majorBuildings : this.lod.minorBuildings;
  }

  _tileRect(L, t) {
    const { nx, size, originX, originZ } = L.bucket;
    const tx = t % nx;
    const tz = (t - tx) / nx;
    const x0 = originX + tx * size;
    const z0 = originZ + tz * size;
    return [x0, z0, x0 + size, z0 + size];
  }

  _requeue(cx, cz) {
    const q = [];
    for (const L of this.layers) {
      const R = this._radius(L);
      for (const t of L.nonEmpty) {
        const r = this._tileRect(L, t);
        const d = distToRect(cx, cz, r[0], r[1], r[2], r[3]);
        const tile = L.tiles.get(t);
        if (d < R + 400) {
          if (!tile || (tile.dirty && !tile.pending)) q.push({ L, t, d: L.major ? d * 0.85 : d });
        } else if (tile && d > R + 1800 && !tile.pending) {
          this._dispose(L, t, tile);
        }
      }
    }
    q.sort((a, b) => a.d - b.d);
    this._queue = q;
  }

  _dispose(L, t, tile) {
    if (tile.mesh) {
      this.group.remove(tile.mesh);
      tile.mesh.geometry.dispose();
      this.stats.vertices -= tile.vertices;
      this.stats.triangles -= tile.triangles;
      this.stats.tilesLoaded--;
    }
    if (tile.aviation) this.aviation.remove(tile.aviation);
    L.tiles.delete(t);
  }

  _dispatch(L, t) {
    const B = this.B;
    const { start, items } = L.bucket;
    const ids = [];
    for (let k = start[t]; k < start[t + 1]; k++) if (!B.excluded[items[k]]) ids.push(items[k]);
    let tile = L.tiles.get(t);
    if (!tile) {
      tile = { mesh: null, pending: false, dirty: false, vertices: 0, triangles: 0, aviation: null };
      L.tiles.set(t, tile);
    }
    tile.dirty = false;
    const [x0, z0] = this._tileRect(L, t);
    let nv = 0;
    for (const i of ids) nv += B.ringStart[i + 1] - B.ringStart[i];
    const xz = new Float32Array(nv * 2);
    const ringStart = new Uint32Array(ids.length + 1);
    const height = new Float32Array(ids.length);
    const base = new Float32Array(ids.length);
    const roof = B.roof ? new Uint8Array(ids.length * 3) : null;
    const kind = B.kind ? new Uint8Array(ids.length) : null;
    const gid = new Uint32Array(ids.length);
    let o = 0;
    for (let k = 0; k < ids.length; k++) {
      const i = ids[k];
      const s = B.ringStart[i];
      const e = B.ringStart[i + 1];
      xz.set(B.xz.subarray(2 * s, 2 * e), 2 * o);
      o += e - s;
      ringStart[k + 1] = o;
      height[k] = B.height[i];
      base[k] = this.getBase(i);
      if (roof) {
        roof[3 * k] = B.roof[3 * i];
        roof[3 * k + 1] = B.roof[3 * i + 1];
        roof[3 * k + 2] = B.roof[3 * i + 2];
      }
      if (kind) kind[k] = B.kind[i];
      gid[k] = i;
    }
    const job = { origin: [x0, z0], xz, ringStart, height, base, roof, kind, ids: gid, major: L.major, aviationHeight: L.major ? AVIATION_LIGHT_HEIGHT : 0 };
    const transfer = [xz.buffer, ringStart.buffer, height.buffer, base.buffer, gid.buffer];
    if (roof) transfer.push(roof.buffer);
    if (kind) transfer.push(kind.buffer);
    tile.pending = true;
    this.stats.building++;
    const t0 = performance.now();
    this.pool
      .run(job, transfer)
      .then((res) => {
        tile.pending = false;
        this.stats.building--;
        this.stats.jobs++;
        this.stats.buildMs += performance.now() - t0;
        if (L.tiles.get(t) !== tile || this.disposed) return; // unloaded meanwhile
        this._install(L, t, tile, res, x0, z0);
      })
      .catch((err) => {
        tile.pending = false;
        this.stats.building--;
        if (!this.disposed) console.warn('[city] building tile failed', err);
      });
  }

  _install(L, t, tile, res, x0, z0) {
    if (tile.mesh) {
      this.group.remove(tile.mesh);
      tile.mesh.geometry.dispose();
      this.stats.vertices -= tile.vertices;
      this.stats.triangles -= tile.triangles;
      this.stats.tilesLoaded--;
      tile.mesh = null;
    }
    if (tile.aviation) {
      this.aviation.remove(tile.aviation);
      tile.aviation = null;
    }
    if (!res.vertices) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(res.position, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(res.uv, 2));
    g.setAttribute('aCol', new THREE.BufferAttribute(res.color, 3, true));
    g.setAttribute('aBld', new THREE.BufferAttribute(res.bld, 4, false));
    g.setIndex(new THREE.BufferAttribute(res.index, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    const mesh = new THREE.Mesh(g, this.material);
    mesh.name = `city-${L.name}-${t}`;
    mesh.position.set(x0, 0, z0);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.userData.rect = this._tileRect(L, t);
    mesh.userData.layer = L;
    this.group.add(mesh);
    tile.mesh = mesh;
    tile.vertices = res.vertices;
    tile.triangles = res.triangles;
    this.stats.vertices += res.vertices;
    this.stats.triangles += res.triangles;
    this.stats.tilesLoaded++;
    if (res.aviation && res.aviation.length) tile.aviation = this.aviation.add(res.aviation);
  }

  update(dt, camera) {
    const cx = camera.position.x;
    const cz = camera.position.z;
    // re-plan when the camera moved enough (or periodically)
    this._requeueIn -= dt;
    if (!(Math.hypot(cx - this._camX, cz - this._camZ) < 150) || this._requeueIn <= 0) {
      this._camX = cx;
      this._camZ = cz;
      this._requeueIn = 2;
      this._requeue(cx, cz);
    }
    // dispatch nearest-first, bounded main-thread time
    const t0 = performance.now();
    while (this._queue.length && this.pool.inFlight < this.pool.capacity && performance.now() - t0 < 4) {
      const { L, t } = this._queue.shift();
      const tile = L.tiles.get(t);
      if (tile && (tile.pending || !tile.dirty)) continue;
      this._dispatch(L, t);
    }
    // visibility by distance (frustum culling is done by three per mesh)
    for (const L of this.layers) {
      const R = this._radius(L) + (L.major ? 0 : 50);
      for (const tile of L.tiles.values()) {
        if (!tile.mesh) continue;
        const r = tile.mesh.userData.rect;
        tile.mesh.visible = distToRect(cx, cz, r[0], r[1], r[2], r[3]) < R;
      }
    }
    this.aviation.update(dt, camera);
  }

  /** Number of tiles still waiting/pending within range (0 = settled). */
  get backlog() {
    return this._queue.length + this.stats.building;
  }

  dispose() {
    this.disposed = true;
    for (const L of this.layers) for (const [t, tile] of L.tiles) this._dispose(L, t, tile);
    this.offObstacle?.();
    this.aviation.dispose();
    this.ctx.scene.remove(this.group);
  }
}

/**
 * Blinking red aviation obstruction lights on tall buildings: one Points object, chunks appended
 * as major tiles load. Size-attenuated with a pixel clamp (never blobs up close).
 */
export function createAviationLights(ctx) {
  const MAX = 4096;
  const pos = new Float32Array(MAX * 3);
  const phase = new Float32Array(MAX);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  geo.setDrawRange(0, 0);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      ...(ctx?.env?.fogUniforms ?? {}),
      uTime: { value: 0 },
      uNight: { value: 0 },
      uScale: { value: 500 },
    },
    fog: true,
    defines: { ENV_FOG_ADDITIVE: '' },
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      #include <logdepthbuf_pars_vertex>
      attribute float aPhase;
      uniform float uTime; uniform float uNight; uniform float uScale;
      varying float vI;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float d = max(-mvPosition.z, 1.0);
        float blink = step(0.55, fract(uTime * 0.75 + aPhase));
        float px = 7.0 * uScale / d;
        vI = blink * mix(0.0, 1.0, uNight) * clamp(px / 1.8, 0.35, 1.0);
        gl_PointSize = clamp(px, 2.0, 7.0);
        if (vI <= 0.001) gl_PointSize = 0.0;
        #include <logdepthbuf_vertex>
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      #include <logdepthbuf_pars_fragment>
      varying float vI;
      void main() {
        #include <logdepthbuf_fragment>
        vec2 c = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(c, c);
        if (r2 > 1.0) discard;
        float a = exp(-r2 * 5.0);
        gl_FragColor = vec4(vec3(1.0, 0.08, 0.04) * a * vI * 3.0, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #ifdef ENV_FOG_PARS
        #include <fog_fragment>
        #endif
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.name = 'city-aviation-lights';
  points.frustumCulled = false;
  points.renderOrder = 5;
  const chunks = new Set();
  let count = 0;
  const rebuild = () => {
    count = 0;
    for (const c of chunks) {
      for (let i = 0; i + 3 < c.length + 1 && count < MAX; i += 4) {
        pos[3 * count] = c[i];
        pos[3 * count + 1] = c[i + 1];
        pos[3 * count + 2] = c[i + 2];
        phase[count] = ((c[i] * 0.013 + c[i + 2] * 0.007) % 1 + 1) % 1;
        count++;
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aPhase.needsUpdate = true;
    geo.setDrawRange(0, count);
  };
  return {
    points,
    material: mat,
    add(arr) {
      chunks.add(arr);
      rebuild();
      return arr;
    },
    remove(arr) {
      chunks.delete(arr);
      rebuild();
    },
    get count() {
      return count;
    },
    update(dt, camera) {
      mat.uniforms.uTime.value += dt || 0;
      points.visible = count > 0 && mat.uniforms.uNight.value > 0.02;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
