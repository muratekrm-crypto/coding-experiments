// Road ribbons (draped, time-sliced on the main thread: the work is height sampling) and street
// lights (one Points per coarse tile, generated for every road incl. minor streets so the city
// glitters far beyond the ribbon LOD).
import * as THREE from 'three';
import { TILE, ROAD, RF, ROAD_WIDTH, LANE_WIDTH, SIDEWALK_WIDTH, isMajorRoad, tileKey } from './config.js';
import { splitPolylineByGrid, drapePiece, appendRibbon, RibbonBuffer, placeLights, mulberry32, MASK } from './roadGeometry.js';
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

export class RoadSystem {
  /**
   * @param {object} ctx
   * @param {object} R normalised roads
   * @param {object} opts { lod, material, lightMaterial, heightAt, maskAt }
   */
  constructor(ctx, R, { lod, material, lightMaterial, heightAt, maskAt, urbanAt = null }) {
    this.ctx = ctx;
    this.R = R;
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
      splitPolylineByGrid(R.xz, R.start[i], R.start[i + 1], size, TILE.originX, TILE.originZ, (tx, tz, pts) => {
        const k = tileKey(tx, tz, major);
        let t = map.get(k);
        if (!t) map.set(k, (t = { tx, tz, size, major, pieces: [], mesh: null, state: 0 }));
        const piece = { pts: Float32Array.from(pts), cls, flags, lanes, width, id: i };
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
    if (this._job) {
      this._job.t.state = 3;
      this._job = null;
    }
    for (const map of [this.minor, this.major]) for (const t of map.values()) if (t.state === 2) t.state = 3;
    for (const lt of this.lightTiles.values()) if (lt.state === 2) lt.state = 3;
    this._replanIn = 0;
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
    for (const p of t.pieces) {
      const runs = drapePiece(p.pts, p.cls, p.flags, this.heightAt, this.maskAt);
      const sw = p.flags & RF.SIDEWALK ? SIDEWALK_WIDTH[p.cls] : 0;
      let along = 0;
      for (const run of runs) along = appendRibbon(buf, run, p.width, p.cls, p.lanes, p.flags, x0, z0, along, sw);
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
      placeLights(p.pts, p.cls, p.width, p.flags, this.heightAt, mask, rand, out, rand());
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
