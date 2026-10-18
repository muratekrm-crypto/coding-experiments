// Building tiles: bucketing, nearest-first streaming through the worker pool, LOD visibility,
// exclusions, aviation lights, obstacle grid.
//
// Two layers: MAJOR buildings (tall / large: kept far, 4 km tiles, full detail) and MINOR buildings
// (1 km tiles) with two geometry products streamed independently — FAR (oriented boxes, out to the
// minor radius) and NEAR (full footprints, only around the camera). Main-thread work per tile (base
// heights = lowest terrain point under each footprint) is time-sliced; geometry is built in workers.
import * as THREE from 'three';
import { TILE, AVIATION_LIGHT_HEIGHT } from './config.js';
import { BuildingGrid } from './spatial.js';
import { buildingName } from './data.js';
import { POS_SCALE } from './buildingGeometry.js';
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

const SLICE_MS = 2.5; // main-thread budget per frame for tile preparation

/** Wall skirt below the lowest ground point (m): no gaps where the terrain mesh is coarser. */
export const BASE_SKIRT = 0.8;
/** Deck height (m MSL) assumed under buildings standing over open water (SF piers ≈ 2–3 m). */
export const PIER_DECK = 2.5;

/**
 * Base (wall bottom, m MSL) of building i — computed once and cached in B.base[i].
 * On land: the LOWEST terrain point under the footprint (ring vertices + centroid) minus the skirt
 * (SF hills: the downhill wall reaches the street). Over open water (`isWater` and below 0.5 m —
 * terrain heights there are the SEABED, never used): the building stands on a pier deck at
 * PIER_DECK (or at its lowest LAND sample when that is higher, e.g. on a seawall), its walls reach
 * down into the water, and B.height[i] is extended so the roof stays at deck + data height.
 * @param {object} B prepared buildings (xz, ringStart, cx, cz, height, base)
 * @param {number} i building index
 * @param {(x:number, z:number) => number} heightAt terrain/seabed height
 * @param {null | ((x:number, z:number) => boolean)} isWater open water at sea level
 */
export function computeBase(B, i, heightAt, isWater) {
  let b = B.base[i];
  if (b === b) return b;
  let land = Infinity;
  let water = false;
  const sample = (x, z) => {
    const h = heightAt(x, z);
    if (!Number.isFinite(h)) return;
    // seabed: open water, or clearly below sea level (piers the land cover maps as land, bilinear
    // blends at seawalls)
    if (h < -0.5 || (h < 0.5 && isWater && isWater(x, z))) water = true;
    else if (h < land) land = h;
  };
  const s = B.ringStart[i];
  const e = B.ringStart[i + 1];
  for (let k = s; k < e; k++) sample(B.xz[2 * k], B.xz[2 * k + 1]);
  sample(B.cx[i], B.cz[i]);
  if (water) {
    // pier / wharf / over-water building: deck reference, walls down to the water line
    const ref = Number.isFinite(land) ? Math.max(land, PIER_DECK) : PIER_DECK;
    b = -BASE_SKIRT;
    B.height[i] += ref; // top = ref − skirt + data height, as on land
    // facade shader: pier substructure below the deck, windows / storefronts start on the deck
    (B.pier ??= new Uint8Array(B.count))[i] = 1;
  } else b = (Number.isFinite(land) ? land : 0) - BASE_SKIRT;
  B.base[i] = b;
  return b;
}

export class BuildingSystem {
  /**
   * @param {object} ctx engine context
   * @param {object} B prepared buildings
   * @param {object} opts { lod, pool, material, heightAt, isWater? }
   */
  constructor(ctx, B, { lod, pool, material, heightAt, isWater = null }) {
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
      { name: 'minor', major: 0, lods: ['near', 'far'], bucket: bucketBuildings(B, fineSize, TILE.originX, TILE.originZ, (i) => !B.major[i]), tiles: new Map() },
      { name: 'major', major: 1, lods: ['near'], bucket: bucketBuildings(B, coarseSize, TILE.originX, TILE.originZ, (i) => !!B.major[i]), tiles: new Map() },
    ];
    for (const L of this.layers) {
      L.nonEmpty = [];
      const { start, nx, nz } = L.bucket;
      for (let t = 0; t < nx * nz; t++) if (start[t + 1] > start[t]) L.nonEmpty.push(t);
    }
    // base height, lazily (terrain sampling): lowest land point, or a pier deck over water
    this.getBase = (i) => {
      const b = B.base[i];
      return b === b ? b : computeBase(B, i, heightAt, isWater);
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
    this.stats = { tilesLoaded: 0, building: 0, vertices: 0, triangles: 0, jobs: 0, buildMs: 0, prepMs: 0 };
    this._camX = NaN;
    this._camZ = NaN;
    this._queue = [];
    this._requeueIn = 0;
    this._prep = null; // active time-sliced job preparation (generator)
    this._ready = []; // finished worker results waiting to be installed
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
        if (!tile) continue;
        for (const k of L.lods) if (tile[k]) tile[k].dirty = true;
      }
    }
    this._requeueIn = 0;
  }

  _tileRect(L, t) {
    const { nx, size, originX, originZ } = L.bucket;
    const tx = t % nx;
    const tz = (t - tx) / nx;
    const x0 = originX + tx * size;
    const z0 = originZ + tz * size;
    return [x0, z0, x0 + size, z0 + size];
  }

  /** Streaming radius (m, horizontal distance to the tile) per layer / LOD product. */
  _want(L, lod) {
    if (L.major) return this.lod.majorBuildings;
    return lod === 'far' ? this.lod.minorBuildings : (this.lod.nearDetail ?? 900) + 450;
  }

  _requeue(cx, cz) {
    const q = [];
    for (const L of this.layers) {
      for (const t of L.nonEmpty) {
        const r = this._tileRect(L, t);
        const d = distToRect(cx, cz, r[0], r[1], r[2], r[3]);
        let tile = L.tiles.get(t);
        for (const lod of L.lods) {
          const R = this._want(L, lod);
          const slot = tile?.[lod];
          if (d < R + 250) {
            if (!slot || (slot.dirty && !slot.pending)) {
              // far boxes first (cheap, cover everything), then near detail, majors slightly favoured
              const pri = lod === 'far' ? d * 0.6 : L.major ? d * 0.8 : d + 150;
              q.push({ L, t, lod, d: pri });
            }
          } else if (slot && d > R + (lod === 'near' && !L.major ? 900 : 700) && !slot.pending) {
            this._drop(L, t, lod);
          }
        }
        tile = L.tiles.get(t);
        if (tile && !L.lods.some((k) => tile[k])) L.tiles.delete(t);
      }
    }
    q.sort((a, b) => a.d - b.d);
    this._queue = q;
  }

  _slot(L, t, lod) {
    let tile = L.tiles.get(t);
    if (!tile) {
      tile = { rect: this._tileRect(L, t), aviation: null };
      L.tiles.set(t, tile);
    }
    let slot = tile[lod];
    if (!slot) slot = tile[lod] = { mesh: null, pending: false, dirty: false, vertices: 0, triangles: 0 };
    return { tile, slot };
  }

  _removeMesh(slot) {
    if (!slot.mesh) return;
    this.group.remove(slot.mesh);
    slot.mesh.geometry.dispose();
    slot.mesh = null;
    this.stats.vertices -= slot.vertices;
    this.stats.triangles -= slot.triangles;
    this.stats.tilesLoaded--;
  }

  _drop(L, t, lod) {
    const tile = L.tiles.get(t);
    const slot = tile?.[lod];
    if (!slot) return;
    this._removeMesh(slot);
    if (lod === 'near' && tile.aviation) {
      this.aviation.remove(tile.aviation);
      tile.aviation = null;
    }
    tile[lod] = null;
  }

  /** Time-sliced job preparation: base heights (terrain sampling) + packed arrays, then dispatch. */
  *_prepare(L, t, lod) {
    const B = this.B;
    const { start, items } = L.bucket;
    const { tile, slot } = this._slot(L, t, lod);
    slot.pending = true;
    slot.dirty = false;
    this.stats.building++;
    const ids = [];
    for (let k = start[t]; k < start[t + 1]; k++) if (!B.excluded[items[k]]) ids.push(items[k]);
    let t0 = performance.now();
    let nv = 0;
    for (let k = 0; k < ids.length; k++) {
      const i = ids[k];
      nv += B.ringStart[i + 1] - B.ringStart[i];
      this.getBase(i);
      if ((k & 63) === 63 && performance.now() > this._deadline) {
        this.stats.prepMs += performance.now() - t0;
        yield;
        t0 = performance.now();
      }
    }
    // packed Int16 positions are relative to the tile CENTRE (±4.1 km range at 1/8 m)
    const x0 = (tile.rect[0] + tile.rect[2]) / 2;
    const z0 = (tile.rect[1] + tile.rect[3]) / 2;
    const xz = new Float32Array(nv * 2);
    const ringStart = new Uint32Array(ids.length + 1);
    const height = new Float32Array(ids.length);
    const base = new Float32Array(ids.length);
    const roof = B.roof ? new Uint8Array(ids.length * 3) : null;
    const kind = B.kind ? new Uint8Array(ids.length) : null;
    const pier = B.pier ? new Uint8Array(ids.length) : null;
    const solid = B.solid ? new Uint8Array(ids.length) : null;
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
      base[k] = B.base[i];
      if (roof) {
        roof[3 * k] = B.roof[3 * i];
        roof[3 * k + 1] = B.roof[3 * i + 1];
        roof[3 * k + 2] = B.roof[3 * i + 2];
      }
      if (kind) kind[k] = B.kind[i];
      if (pier) pier[k] = B.pier[i];
      if (solid) solid[k] = B.solid[i];
      gid[k] = i;
    }
    this.stats.prepMs += performance.now() - t0;
    const near = lod === 'near';
    const job = {
      origin: [x0, z0],
      xz,
      ringStart,
      height,
      base,
      roof,
      kind,
      pier,
      solid,
      ids: gid,
      major: L.major,
      lod,
      houses: !L.major,
      aviationHeight: L.major && near ? AVIATION_LIGHT_HEIGHT : 0,
    };
    const transfer = [xz.buffer, ringStart.buffer, height.buffer, base.buffer, gid.buffer];
    if (roof) transfer.push(roof.buffer);
    if (kind) transfer.push(kind.buffer);
    if (pier) transfer.push(pier.buffer);
    if (solid) transfer.push(solid.buffer);
    const tj = performance.now();
    this.pool
      .run(job, transfer)
      .then((res) => {
        slot.pending = false;
        this.stats.building--;
        this.stats.jobs++;
        this.stats.buildMs += performance.now() - tj;
        if (this.disposed || L.tiles.get(t) !== tile || tile[lod] !== slot) return; // dropped meanwhile
        // installed from update(): a bounded number of uploads per frame (GPU upload hitches)
        slot.ready = res.geometry;
        this._ready.push({ L, t, tile, slot, lod });
      })
      .catch((err) => {
        slot.pending = false;
        this.stats.building--;
        if (this.disposed) return;
        if (err?.retry && (slot.retries = (slot.retries ?? 0) + 1) <= 2) {
          slot.dirty = true; // re-prepared and rebuilt (on the main thread) at the next re-plan
          this._requeueIn = 0;
        } else console.warn('[city] building tile failed', err);
      });
  }

  _install(L, t, tile, slot, lod, r) {
    this._removeMesh(slot);
    if (lod === 'near' && tile.aviation) {
      this.aviation.remove(tile.aviation);
      tile.aviation = null;
    }
    if (!r || !r.vertices) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(r.position, 3)); // Int16, 1/POS_SCALE m
    g.setAttribute('normal', new THREE.BufferAttribute(r.normal, 3, true));
    g.setAttribute('uv', new THREE.BufferAttribute(r.uv, 2)); // Uint16, 1/FAC_SCALE m (shader rescales)
    g.setAttribute('aCol', new THREE.BufferAttribute(r.color, 3, true));
    g.setAttribute('aBld', new THREE.BufferAttribute(r.bld, 4, false));
    g.setIndex(new THREE.BufferAttribute(r.index, 1));
    if (r.bounds && r.bounds.length === 10) {
      // computed by the worker (packed units): no main-thread passes over ~100k vertices
      const b = r.bounds;
      g.boundingBox = new THREE.Box3(new THREE.Vector3(b[0], b[1], b[2]), new THREE.Vector3(b[3], b[4], b[5]));
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(b[6], b[7], b[8]), b[9]);
    } else {
      g.computeBoundingSphere();
      g.computeBoundingBox();
    }
    const x0 = (tile.rect[0] + tile.rect[2]) / 2;
    const z0 = (tile.rect[1] + tile.rect[3]) / 2;
    const mesh = new THREE.Mesh(g, this.material);
    mesh.name = `city-${L.name}-${lod}-${t}`;
    mesh.position.set(x0, 0, z0);
    mesh.scale.setScalar(1 / POS_SCALE);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.visible = false;
    this.group.add(mesh);
    slot.mesh = mesh;
    slot.vertices = r.vertices;
    slot.triangles = r.triangles;
    this.stats.vertices += r.vertices;
    this.stats.triangles += r.triangles;
    this.stats.tilesLoaded++;
    if (lod === 'near' && r.aviation && r.aviation.length) tile.aviation = this.aviation.add(r.aviation);
  }

  /**
   * @param {number} dt
   * @param {{position:{x:number,y:number,z:number}}} camera
   * @param {number} [budgetMs] main-thread time for tile preparation this frame
   */
  update(dt, camera, budgetMs = SLICE_MS) {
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
    // install finished tiles: ≤ ~1.5 M vertices of new geometry per frame
    let budget = 1.5e6;
    while (this._ready.length && budget > 0) {
      const it = this._ready.shift();
      const r = it.slot.ready;
      it.slot.ready = null;
      if (!r || it.L.tiles.get(it.t) !== it.tile || it.tile[it.lod] !== it.slot) continue;
      this._install(it.L, it.t, it.tile, it.slot, it.lod, r);
      budget -= r.vertices * 6;
    }
    // prepare + dispatch nearest-first within a main-thread time budget
    this._deadline = performance.now() + budgetMs;
    while (performance.now() < this._deadline) {
      if (!this._prep) {
        if (!this._queue.length || this.pool.inFlight >= this.pool.capacity) break;
        const { L, t, lod } = this._queue.shift();
        const slot = L.tiles.get(t)?.[lod];
        if (slot && (slot.pending || !slot.dirty)) continue;
        this._prep = this._prepare(L, t, lod);
      }
      if (this._prep.next().done) this._prep = null;
    }
    // visibility by distance (frustum culling is done by three per mesh). Minor tiles show the
    // full-detail product within lod.nearDetail (3D distance: from altitude everything is "far").
    const agl = Math.max(0, camera.position.y - this.heightAt(cx, cz));
    const nearD = this.lod.nearDetail ?? 900;
    for (const L of this.layers) {
      const R = L.major ? this.lod.majorBuildings : this.lod.minorBuildings + 50;
      for (const tile of L.tiles.values()) {
        const r = tile.rect;
        const d = distToRect(cx, cz, r[0], r[1], r[2], r[3]);
        const vis = d < R;
        const nm = tile.near?.mesh;
        const fm = tile.far?.mesh;
        const useNear = !!nm && (L.major || !fm || Math.hypot(d, agl) < nearD);
        if (nm) nm.visible = vis && useNear;
        if (fm) fm.visible = vis && !useNear;
      }
    }
    this.aviation.update(dt, camera);
  }

  /** Number of tile products still waiting/pending within range (0 = settled). */
  get backlog() {
    return this._queue.length + this.stats.building + this._ready.length + (this._prep ? 1 : 0);
  }

  dispose() {
    this.disposed = true;
    for (const L of this.layers) for (const t of [...L.tiles.keys()]) for (const k of L.lods) this._drop(L, t, k);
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
      varying float vPx;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float d = max(-mvPosition.z, 1.0);
        // obstruction lights flash ~0.75 Hz (on 45 %), staggered per light
        float blink = step(0.55, fract(uTime * 0.75 + aPhase));
        float px = 6.0 * uScale / d;
        vI = blink * uNight;
        gl_PointSize = clamp(px, 2.5, 7.0);
        if (vI <= 0.001) gl_PointSize = 0.0;
        vPx = gl_PointSize;
        #include <logdepthbuf_vertex>
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      #include <logdepthbuf_pars_fragment>
      varying float vI;
      varying float vPx;
      void main() {
        #include <logdepthbuf_fragment>
        float rpx = length(gl_PointCoord - 0.5) * vPx;   // falloff in pixels
        if (rpx > 0.5 * vPx) discard;
        float s = max(0.8, 0.22 * vPx);
        float a = exp(-rpx * rpx / (s * s)) + 0.25 * exp(-rpx * rpx / (4.0 * s * s));
        gl_FragColor = vec4(vec3(1.0, 0.06, 0.03) * a * vI * 2.4, 1.0);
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
