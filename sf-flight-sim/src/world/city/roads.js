// Road ribbons (draped, time-sliced on the main thread: the work is height sampling) and street
// lights (one Points per coarse tile, generated for every road incl. minor streets so the city
// glitters far beyond the ribbon LOD).
//
// Bridges: every bridge polyline has ONE deck profile (roadGeometry.bridgeProfile, built lazily and
// cached) shared by its tile pieces, its street lights and ctx.city.roadInfo.deckHeight*: straight
// between the polyline's end vertices, also across creeks; only open-water runs > 300 m are cut.
// Pieces carry `s0`, their arc-length offset along the polyline. Map roads that run along a
// landmark bridge's modelled deck are not drawn (setCoverage, ./coverage.js).
import * as THREE from 'three';
import { TILE, ROAD, RF, ROAD_WIDTH, LANE_WIDTH, SIDEWALK_WIDTH, ROAD_LIFT, isMajorRoad, tileKey } from './config.js';
import { splitPolylineByGrid, drapePiece, appendRibbon, appendDeckStructure, RibbonBuffer, placeLights, mulberry32, MASK, bridgeProfileSteps, profileY, inCuts } from './roadGeometry.js';
import { isDrawnRoad } from './data.js';
import { createLightPoints } from './lights.js';
import { distToRect } from './buildings.js';

/** Carriageway width (m) for a road. */
export function roadWidth(cls, lanes, flags) {
  if (lanes > 0) return Math.max(3, lanes * (LANE_WIDTH[cls] || 3.4) + (cls <= ROAD.TRUNK ? 2.2 : 0.6));
  let w = ROAD_WIDTH[cls] ?? 6;
  if (flags & RF.ONEWAY && cls <= ROAD.SECONDARY) w *= 0.8;
  return w;
}

/** Polyline length (m) of a flat x,z array. */
function pathLength(pts) {
  let L = 0;
  for (let i = 2; i < pts.length; i += 2) L += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
  return L;
}

/** Endpoint key on the data's 0.25 m vertex grid (connected polylines share bit-identical ends). */
const endKey = (x, z) => Math.round(x * 4) * 1048576 + Math.round(z * 4);

export class RoadSystem {
  /**
   * @param {object} ctx
   * @param {object} R normalised roads
   * @param {object} opts { lod, material, lightMaterial, heightAt, maskAt, urbanAt?, elevatedDecks? }
   */
  constructor(ctx, R, { lod, material, lightMaterial, heightAt, maskAt, urbanAt = null, elevatedDecks = false }) {
    this.ctx = ctx;
    this.R = R;
    /** raise decks by the data's z-order level (see config ELEVATED_DECKS) */
    this.elevate = !!elevatedDecks && !!R.level;
    /** polyline id → deck profile (lazy; cleared by invalidateAll) */
    this._profiles = new Map();
    /** landmark-deck coverage test (setCoverage) */
    this.covered = null;
    this.lod = lod;
    this.material = material;
    this.lightMaterial = lightMaterial;
    this.heightAt = heightAt;
    this.maskAt = maskAt;
    this.group = new THREE.Group();
    this.group.name = 'city-roads';
    this.lightGroup = new THREE.Group();
    this.lightGroup.name = 'city-street-lights';
    ctx.scene.add(this.group, this.lightGroup);
    const fine = TILE.size;
    const coarse = TILE.size * TILE.coarseFactor;
    this.fineSize = fine;
    this.coarseSize = coarse;
    // bucket pieces: minor → fine tiles, major → coarse tiles; every piece also feeds its coarse light tile
    this.minor = new Map();
    this.major = new Map();
    this.lightTiles = new Map(); // coarse key → { tx, tz, pieces: [] }
    const addLight = (piece) => {
      // light tile by the piece's first point
      const tx = Math.floor((piece.pts[0] - TILE.originX) / coarse);
      const tz = Math.floor((piece.pts[1] - TILE.originZ) / coarse);
      const k = tileKey(tx, tz, true);
      let lt = this.lightTiles.get(k);
      if (!lt) this.lightTiles.set(k, (lt = { tx, tz, pieces: [], points: null, state: 0 }));
      lt.pieces.push(piece);
    };
    for (let i = 0; i < R.count; i++) {
      const cls = R.cls[i];
      if (!isDrawnRoad(cls)) continue;
      let flags = R.flags ? R.flags[i] : 0;
      // urban streets get sidewalks (built-up land cover at the polyline's middle vertex)
      if (urbanAt && SIDEWALK_WIDTH[cls] > 0 && !(flags & (RF.BRIDGE | RF.TUNNEL | RF.LINK))) {
        const m = (R.start[i] + R.start[i + 1]) >> 1;
        if (urbanAt(R.xz[2 * m], R.xz[2 * m + 1])) flags |= RF.SIDEWALK;
      }
      const lanes = R.lanes ? R.lanes[i] : 0;
      const major = isMajorRoad(cls);
      const size = major ? coarse : fine;
      const map = major ? this.major : this.minor;
      const width = roadWidth(cls, lanes, flags);
      // bridge / above ground level / freeway / ramp: the landmark deck's own road where it runs
      // along one, whatever height the map draws it at (coverage.js)
      const structural = !!(flags & (RF.BRIDGE | RF.LINK)) || cls <= ROAD.TRUNK || (R.level ? R.level[i] > 0 : false);
      let s0 = 0; // arc length of the next piece's first vertex along the polyline
      splitPolylineByGrid(R.xz, R.start[i], R.start[i + 1], size, TILE.originX, TILE.originZ, (tx, tz, pts) => {
        const k = tileKey(tx, tz, major);
        let t = map.get(k);
        if (!t) map.set(k, (t = { tx, tz, size, major, pieces: [], mesh: null, state: 0 }));
        const piece = { pts: Float32Array.from(pts), cls, flags, lanes, width, id: i, s0, structural };
        s0 += pathLength(pts);
        t.pieces.push(piece);
        addLight(piece);
      });
    }
    this.stats = { tiles: 0, triangles: 0, vertices: 0, lights: 0, lightTiles: 0, buildMs: 0 };
    this._queue = [];
    this._camX = NaN;
    this._camZ = NaN;
    this._replanIn = 0;
  }

  setLod(lod) {
    this.lod = lod;
    this._replanIn = 0;
  }

  /** Rebuild everything (e.g. airport surfaces appeared late). */
  invalidateAll() {
    this._profiles.clear();
    this._invalidate(null);
  }

  /** Marks built tiles (all, or those intersecting one of `boxes` [x0, z0, x1, z1]) for rebuilding. */
  _invalidate(boxes) {
    const hit = (t, size) => {
      if (!boxes) return true;
      const r = this._rect(t, size);
      return boxes.some((b) => r[0] < b[2] && r[2] > b[0] && r[1] < b[3] && r[3] > b[1]);
    };
    if (this._job && hit(this._job.t, this._job.kind === 'light' || this._job.t.major ? this.coarseSize : this.fineSize)) {
      this._job.t.state = 3;
      this._job = null;
    }
    for (const map of [this.minor, this.major]) for (const t of map.values()) if (t.state === 2 && hit(t, t.major ? this.coarseSize : this.fineSize)) t.state = 3;
    for (const lt of this.lightTiles.values()) if (lt.state === 2 && hit(lt, this.coarseSize)) lt.state = 3;
    this._replanIn = 0;
  }

  /**
   * Landmark-deck coverage (./coverage.js buildLaneCoverage result, or null): map roads running
   * along a modelled landmark deck are not drawn. Rebuilds the tiles the old and new decks touch.
   */
  setCoverage(cov) {
    const boxes = [...(this._coverage?.boxes ?? []), ...(cov?.boxes ?? [])];
    this._coverage = cov ?? null;
    this.covered = cov?.covered ?? null;
    if (boxes.length) this._invalidate(boxes);
  }

  /** Levels of the elevated roads continuing at polyline `id`'s first / last vertex (0 = ground). */
  _endLevels(id) {
    const R = this.R;
    if (!this._ends) {
      // endpoints of every road above ground level (1.4k polylines): key → [id, level, …]
      this._ends = new Map();
      for (let i = 0; i < R.count; i++) {
        const lv = R.level[i];
        if (lv <= 0) continue;
        for (const v of [R.start[i], R.start[i + 1] - 1]) {
          const k = endKey(R.xz[2 * v], R.xz[2 * v + 1]);
          let a = this._ends.get(k);
          if (!a) this._ends.set(k, (a = []));
          a.push(i, lv);
        }
      }
    }
    const at = (v) => {
      const a = this._ends.get(endKey(R.xz[2 * v], R.xz[2 * v + 1]));
      let best = 0;
      if (a) for (let j = 0; j < a.length; j += 2) if (a[j] !== id && a[j + 1] > best) best = a[j + 1];
      return best;
    };
    return { levelStart: at(R.start[id]), levelEnd: at(R.start[id + 1] - 1) };
  }

  /** Does polyline `id` follow a deck profile (bridges; roads above ground when decks are elevated)? */
  _hasProfile(id) {
    const R = this.R;
    return !!((R.flags ? R.flags[id] : 0) & RF.BRIDGE) || (this.elevate && (R.level ? R.level[id] : 0) > 0);
  }

  /** Resumable profile computation (generator; returns the profile, caches it). */
  *_profileSteps(id) {
    const R = this.R;
    const level = R.level ? R.level[id] : 0;
    const o = this.elevate && level > 0 ? { elevate: true, level, ...this._endLevels(id) } : undefined;
    const p = yield* bridgeProfileSteps(R.xz, R.start[id], R.start[id + 1], R.cls[id], this.heightAt, this.maskAt, o);
    this._profiles.set(id, p);
    return p;
  }

  /** Time-sliced builders: computes polyline `id`'s profile if needed, yielding past the deadline. */
  *_ensureProfile(id) {
    if (!this._hasProfile(id) || this._profiles.has(id)) return;
    const job = this._profileSteps(id);
    for (;;) {
      if (job.next().done) return;
      if (performance.now() > this._deadline) yield;
    }
  }

  /**
   * Deck profile of polyline `id` (bridges; also roads above ground level when decks are elevated),
   * or null for roads draped on the terrain. Cached.
   */
  profile(id) {
    if (!this._hasProfile(id)) return null;
    if (!this._profiles.has(id)) {
      const job = this._profileSteps(id);
      while (!job.next().done);
    }
    return this._profiles.get(id);
  }

  /** Point (and unit direction) of polyline `id` at arc length `s` (clamped to the polyline). */
  _pointAt(id, s, out = this._pt ?? (this._pt = { x: 0, z: 0, ux: 1, uz: 0 })) {
    const R = this.R;
    let acc = 0;
    let x = R.xz[2 * R.start[id]];
    let z = R.xz[2 * R.start[id] + 1];
    out.x = x;
    out.z = z;
    for (let v = R.start[id] + 1; v < R.start[id + 1]; v++) {
      const bx = R.xz[2 * v];
      const bz = R.xz[2 * v + 1];
      const len = Math.hypot(bx - x, bz - z);
      if (len > 0) {
        out.ux = (bx - x) / len;
        out.uz = (bz - z) / len;
        const t = Math.min(1, Math.max(0, (s - acc) / len));
        out.x = x + (bx - x) * t;
        out.z = z + (bz - z) * t;
        if (acc + len >= s) break;
      }
      acc += len;
      x = bx;
      z = bz;
    }
    return out;
  }

  /** Drawn road surface height of polyline `id` at arc length `s` (m) from its first vertex. */
  deckHeightAt(id, s) {
    const p = this._pointAt(id, s);
    return this._surface(id, p.x, p.z, s);
  }

  /**
   * Does the city draw polyline `id` at arc length `s`? false in tunnels, over water (bridges: only
   * in their open-water cuts), on airport pavement and where a landmark deck carries the road.
   */
  isDrawnAt(id, s) {
    const R = this.R;
    const flags = R.flags ? R.flags[id] : 0;
    if (flags & RF.TUNNEL) return false;
    const p = this._pointAt(id, s);
    const m = this.maskAt ? this.maskAt(p.x, p.z) : 0;
    const prof = this.profile(id);
    if (prof ? m & MASK.PAVEMENT || inCuts(prof, s) : m) return false;
    if (this.covered) {
      const cls = R.cls[id];
      const structural = !!(flags & (RF.BRIDGE | RF.LINK)) || cls <= ROAD.TRUNK || (R.level ? R.level[id] > 0 : false);
      if (this.covered(p.x, p.z, p.ux, p.uz, this._surface(id, p.x, p.z, s), structural)) return false;
    }
    return true;
  }

  /** Drawn road surface height of polyline `id` at (x, z) (projected onto the polyline). */
  deckHeight(id, x, z) {
    const R = this.R;
    let best = Infinity;
    let bestS = 0;
    let acc = 0;
    for (let v = R.start[id] + 1; v < R.start[id + 1]; v++) {
      const ax = R.xz[2 * v - 2];
      const az = R.xz[2 * v - 1];
      const dx = R.xz[2 * v] - ax;
      const dz = R.xz[2 * v + 1] - az;
      const L2 = dx * dx + dz * dz;
      const t = L2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)) : 0;
      const d = (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2;
      const L = Math.sqrt(L2);
      if (d < best) {
        best = d;
        bestS = acc + L * t;
      }
      acc += L;
    }
    return this._surface(id, x, z, bestS);
  }

  _surface(id, x, z, s) {
    const cls = this.R.cls[id];
    const lift = ROAD_LIFT[cls] ?? 0.3;
    const h = this.heightAt(x, z);
    const p = this.profile(id);
    if (!p) return h + lift;
    return Math.max(profileY(p, s), (h > 0 ? h : 0) + lift);
  }

  _rect(t, size) {
    const x0 = TILE.originX + t.tx * size;
    const z0 = TILE.originZ + t.tz * size;
    return [x0, z0, x0 + size, z0 + size];
  }

  _plan(cx, cz) {
    const q = [];
    const consider = (t, size, R, kind) => {
      const r = this._rect(t, size);
      const d = distToRect(cx, cz, r[0], r[1], r[2], r[3]);
      t.dist = d;
      if (d < R + 300) {
        if (t.state === 0 || t.state === 3) q.push({ t, kind, d: kind === 'light' ? d * 0.6 + 400 : d });
      } else if (d > R + 900 && t.state !== 0 && !(this._job && this._job.t === t)) this._drop(t, kind);
    };
    for (const t of this.minor.values()) consider(t, this.fineSize, this.lod.minorRoads, 'ribbon');
    for (const t of this.major.values()) consider(t, this.coarseSize, this.lod.majorRoads, 'ribbon');
    for (const t of this.lightTiles.values()) consider(t, this.coarseSize, this.lod.lights, 'light');
    q.sort((a, b) => a.d - b.d);
    this._queue = q;
  }

  _drop(t, kind) {
    if (kind === 'light') {
      if (t.points) {
        this.lightGroup.remove(t.points);
        t.points.geometry.dispose();
        this.stats.lights -= t.count;
        this.stats.lightTiles--;
        t.points = null;
      }
    } else if (t.mesh) {
      this.group.remove(t.mesh);
      t.mesh.geometry.dispose();
      this.stats.tiles--;
      this.stats.triangles -= t.triangles;
      this.stats.vertices -= t.vertices;
      t.mesh = null;
    }
    t.state = 0;
  }

  /** Ribbon mesh of one tile, built incrementally (yields when the frame budget is used up). */
  *_buildRibbons(t) {
    const size = t.major ? this.coarseSize : this.fineSize;
    const [x0, z0] = this._rect(t, size);
    const buf = (this._buf ??= new RibbonBuffer(1 << 15)); // reused: no regrowth garbage per tile
    buf.reset();
    // ground or water surface under a deck (bridge structure: fascia, soffit, piers)
    const groundAt = (this._groundAt ??= (x, z) => {
      const h = this.heightAt(x, z);
      return h > 0 ? h : 0;
    });
    for (const p of t.pieces) {
      yield* this._ensureProfile(p.id);
      const profile = this.profile(p.id);
      const runs = drapePiece(p.pts, p.cls, p.flags, this.heightAt, this.maskAt, { profile, s0: p.s0, covered: this.covered, structural: p.structural });
      const sw = p.flags & RF.SIDEWALK ? SIDEWALK_WIDTH[p.cls] : 0;
      let along = 0;
      for (const run of runs) {
        along = appendRibbon(buf, run, p.width, p.cls, p.lanes, p.flags, x0, z0, along, sw);
        if (profile) appendDeckStructure(buf, run, p.width, p.cls, groundAt, x0, z0);
      }
      // deadline after every piece (a long freeway piece is ~0.5 ms; a unit of 8 could take 5 ms+)
      if (performance.now() > this._deadline) yield;
    }
    // the typed-array copies of a big tile start a fresh slice
    if (buf.vertexCount > 4096 && performance.now() > this._sliceStart + 0.25) yield;
    if (t.mesh) this._drop(t, 'ribbon');
    t.state = 2;
    if (!buf.vertexCount) return;
    const r = buf.result();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(r.position, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(r.uv, 2));
    g.setAttribute('aRoad', new THREE.BufferAttribute(r.info, 4, false));
    g.setAttribute('aNrm', new THREE.BufferAttribute(r.normal, 3, true)); // up; deck walls / soffits
    g.setIndex(new THREE.BufferAttribute(r.index, 1));
    // bounds from the tile rectangle + height range (no pass over the vertices)
    const ext = size / 2 + 40; // ribbons may overhang the tile edge by half a road width + miter
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(size / 2, (r.minY + r.maxY) / 2, size / 2), Math.hypot(ext, ext, (r.maxY - r.minY) / 2));
    const m = new THREE.Mesh(g, this.material);
    m.name = `city-roads-${t.major ? 'major' : 'minor'}-${t.tx},${t.tz}`;
    m.position.set(x0, 0, z0);
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    m.receiveShadow = true;
    m.renderOrder = -1; // after terrain, before buildings (ties are broken by depth anyway)
    m.visible = false;
    this.group.add(m);
    t.mesh = m;
    t.triangles = r.triangles;
    t.vertices = r.vertices;
    this.stats.tiles++;
    this.stats.triangles += r.triangles;
    this.stats.vertices += r.vertices;
  }

  /** Street-light sprites of one coarse tile, built incrementally. */
  *_buildLights(t) {
    const out = [];
    const rand = mulberry32((t.tx * 73856093) ^ (t.tz * 19349663));
    const mask = this.maskAt;
    let k = 0;
    for (const p of t.pieces) {
      yield* this._ensureProfile(p.id);
      placeLights(p.pts, p.cls, p.width, p.flags, this.heightAt, mask, rand, out, rand(), { profile: this.profile(p.id), s0: p.s0, covered: this.covered, structural: p.structural });
      if ((++k & 3) === 0 && performance.now() > this._deadline) yield;
    }
    if (out.length > 4096 && performance.now() > this._sliceStart + 0.25) yield;
    if (t.points) this._drop(t, 'light');
    t.state = 2;
    if (!out.length) return;
    const pts = createLightPoints(Float32Array.from(out), this.lightMaterial);
    pts.name = `city-street-lights-${t.tx},${t.tz}`;
    pts.visible = false;
    this.lightGroup.add(pts);
    t.points = pts;
    t.count = out.length / 4;
    this.stats.lights += t.count;
    this.stats.lightTiles++;
  }

  /**
   * @param {number} dt
   * @param {{position:{x:number,z:number}}} camera
   * @param {number} night 0..1
   * @param {number} [budgetMs] main-thread time for ribbon / light building this frame
   */
  update(dt, camera, night, budgetMs = 2.5) {
    const cx = camera.position.x;
    const cz = camera.position.z;
    this._replanIn -= dt;
    if (!(Math.hypot(cx - this._camX, cz - this._camZ) < 150) || this._replanIn <= 0) {
      this._camX = cx;
      this._camZ = cz;
      this._replanIn = 2;
      this._plan(cx, cz);
    }
    // time-sliced, resumable building: ~2.5 ms per frame
    const t0 = performance.now();
    this._sliceStart = t0;
    this._deadline = t0 + budgetMs;
    while (performance.now() < this._deadline) {
      if (!this._job) {
        if (!this._queue.length) break;
        const { t, kind } = this._queue.shift();
        if (t.state === 2 || t.state === 1) continue;
        t.state = 1; // building
        this._job = { t, kind, gen: kind === 'light' ? this._buildLights(t) : this._buildRibbons(t) };
      }
      if (this._job.gen.next().done) this._job = null;
    }
    this.stats.buildMs += performance.now() - t0;
    // visibility
    for (const t of this.minor.values()) if (t.mesh) t.mesh.visible = t.dist < this.lod.minorRoads + 200;
    for (const t of this.major.values()) if (t.mesh) t.mesh.visible = t.dist < this.lod.majorRoads + 500;
    this.lightGroup.visible = night > 0.02;
    if (this.lightGroup.visible) for (const t of this.lightTiles.values()) if (t.points) t.points.visible = t.dist < this.lod.lights;
  }

  get backlog() {
    return this._queue.length + (this._job ? 1 : 0);
  }

  dispose() {
    for (const t of this.minor.values()) this._drop(t, 'ribbon');
    for (const t of this.major.values()) this._drop(t, 'ribbon');
    for (const t of this.lightTiles.values()) this._drop(t, 'light');
    this.ctx.scene.remove(this.group, this.lightGroup);
  }
}

export { MASK };
