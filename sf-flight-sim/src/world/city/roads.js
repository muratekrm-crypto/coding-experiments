// Roads: draped ribbons (roadGeometry.js) merged per tile — major roads (motorway … secondary)
// in coarse tiles drawn far, minor streets in fine tiles near the camera — built progressively,
// nearest first, on the main thread (they need terrain heights), time-sliced.
//
// One material: MeshStandardMaterial + applyDepthBias (log depth: polygonOffset does nothing) +
// onBeforeCompile for concrete/asphalt by class, lane markings on freeways (dashed, box-filtered),
// double-yellow centre lines on arterials, a street-light glow at night (pools of light that line
// up with lights.js lamps), and a smooth distance fade (transparent, no depth writes).
import * as THREE from 'three';
import { applyDepthBias } from '../../core/depth.js';
import { createRibbonBuilder, roadWidth, isMajor, RC, LIFT } from './roadGeometry.js';
import { bucketize, distToBox } from './tiling.js';

export { RC };

/** Road LOD per quality: minor streets fade out over [a, b] m, major roads over [c, d] m. */
export const ROAD_LOD = {
  low: { minor: [2600, 3600], major: [12000, 15000] },
  medium: { minor: [3500, 5000], major: [16000, 20000] },
  high: { minor: [4500, 6500], major: [20000, 25000] },
};

/** Lamp spacing (m) per class — shared with lights.js so pools and lamps line up. */
export const LAMP_SPACING = [48, 44, 36, 36, 38, 40, 0, 44, 0];

const MAJOR_TILE = 8000;
const MINOR_TILE = 2000;

const PAVED = new Set(['runway', 'taxiway', 'apron']);
/**
 * Is (x, z) on airport pavement? (ctx.world.surfaces providers — O(1) grids from the airport
 * system.) Roads, street lamps and trees are kept off runways, taxiways and aprons.
 */
export function onPavement(ctx, x, z) {
  const list = ctx.world.surfaces;
  for (let i = 0; i < list.length; i++) {
    const r = list[i].sample(x, z);
    if (r && PAVED.has(r.type)) return true;
  }
  return false;
}

/**
 * Maps the data's road classes onto RC codes. Accepts name tables (clsNames/classNames) or numeric
 * codes that already follow RC's order.
 */
export function roadClassCodes(R) {
  const out = new Uint8Array(R.count);
  const names = R.clsNames ?? R.classNames ?? R.classes ?? null;
  const byName = (s) => {
    s = String(s ?? '').toLowerCase();
    if (/motorway/.test(s)) return RC.MOTORWAY;
    if (/trunk/.test(s)) return RC.TRUNK;
    if (/primary/.test(s)) return RC.PRIMARY;
    if (/secondary/.test(s)) return RC.SECONDARY;
    if (/tertiary/.test(s)) return RC.TERTIARY;
    if (/residential|living/.test(s)) return RC.RESIDENTIAL;
    if (/service|driveway|parking|alley/.test(s)) return RC.SERVICE;
    if (/unclassified|road|street|minor/.test(s)) return RC.OTHER;
    return RC.PATH;
  };
  if (Array.isArray(names) && names.length) {
    const map = names.map(byName);
    for (let i = 0; i < R.count; i++) out[i] = map[R.cls[i]] ?? RC.PATH;
  } else {
    for (let i = 0; i < R.count; i++) out[i] = Math.min(R.cls[i], RC.PATH);
  }
  return out;
}

const ROAD_VERT_PARS = /* glsl */ `
attribute vec4 aRoad; // u across, v along (m), width (m), class*16 + lanes
varying vec4 vRoad;
`;
const ROAD_FRAG_PARS = /* glsl */ `
varying vec4 vRoad;
uniform float uNight;
uniform vec4 uFade; // minor fade start/end, major fade start/end (m)
const vec3 ROAD_COL[9] = vec3[9](
  vec3(0.2, 0.2, 0.19), vec3(0.17, 0.17, 0.165), vec3(0.075, 0.075, 0.073), vec3(0.08, 0.08, 0.078),
  vec3(0.085, 0.085, 0.083), vec3(0.085, 0.085, 0.083), vec3(0.11, 0.11, 0.105), vec3(0.09, 0.09, 0.088), vec3(0.2));
const float ROAD_GLOW[9] = float[9](0.3, 0.28, 0.22, 0.2, 0.17, 0.14, 0.0, 0.12, 0.0);
const float ROAD_SPACING[9] = float[9](${LAMP_SPACING.map((v) => (v || 40).toFixed(1)).join(', ')});
float roadStep( float e, float x, float w ) { return clamp( ( x - e ) / max( w, 1e-4 ) + 0.5, 0.0, 1.0 ); }
float roadPulseInt( float x, float a, float b ) { return floor( x ) * ( b - a ) + clamp( fract( x ), a, b ) - a; }
float roadPulse( float x, float a, float b, float w ) {
  w = max( w, 1e-4 );
  return ( roadPulseInt( x + 0.5 * w, a, b ) - roadPulseInt( x - 0.5 * w, a, b ) ) / w;
}
`;
const ROAD_FRAG_COLOR = /* glsl */ `
float rPack = floor( vRoad.w + 0.5 );
float rCls = floor( rPack / 16.0 );
float rLanes = rPack - rCls * 16.0;
int rc = int( rCls );
float rHw = vRoad.z * 0.5;
float rX = vRoad.x * rHw;           // metres from the centre line
float rV = vRoad.y;
float rFwX = max( fwidth( rX ), 1e-4 );
float rFwV = max( fwidth( rV ), 1e-4 );
float rDist = length( vViewPosition );
vec3 rCol = ROAD_COL[ rc ];
float rMark = 0.0;
vec3 rMarkCol = vec3( 0.75, 0.75, 0.72 );
float rSharp = 1.0 - smoothstep( 0.12, 0.35, rFwX ); // markings vanish before they alias
if ( rc <= ${RC.TRUNK} ) {
  float edge = rHw - 0.7;
  float n = rLanes > 0.5 ? rLanes : max( 1.0, floor( 2.0 * edge / 3.6 + 0.5 ) );
  float laneW = 2.0 * edge / n;
  rMark = max( rMark, 1.0 - roadStep( 0.09, abs( abs( rX ) - edge ), rFwX ) );
  float lx = ( rX + edge ) / laneW;
  float d = abs( fract( lx + 0.5 ) - 0.5 ) * laneW;
  float inside = step( 0.5, lx ) * step( lx, n - 0.5 );
  float dash = roadPulse( rV / 12.0, 0.0, 0.25, rFwV / 12.0 );
  rMark = max( rMark, ( 1.0 - roadStep( 0.075, d, rFwX ) ) * dash * inside );
  // concrete panels
  rCol *= 0.94 + 0.06 * roadPulse( rV / 4.6, 0.0, 0.97, rFwV / 4.6 );
} else if ( rc <= ${RC.SECONDARY} ) {
  float yl = 1.0 - roadStep( 0.07, abs( abs( rX ) - 0.16 ), rFwX );
  rMark = yl;
  rMarkCol = mix( rMarkCol, vec3( 0.75, 0.55, 0.12 ), 1.0 );
  if ( rLanes >= 4.0 ) {
    float laneW = rHw / ( rLanes * 0.5 );
    float d = abs( fract( abs( rX ) / laneW + 0.5 ) - 0.5 ) * laneW;
    float dash = roadPulse( rV / 10.0, 0.0, 0.3, rFwV / 10.0 );
    float w = ( 1.0 - roadStep( 0.06, d, rFwX ) ) * dash * step( laneW * 0.5, abs( rX ) ) * step( abs( rX ), rHw - 1.0 );
    rMark = max( rMark, w );
  }
}
rMark *= rSharp;
vec3 rAlb = mix( rCol, rMarkCol, rMark );
// soft kerb edge
float rEdge = 1.0 - roadStep( rHw - 0.35, abs( rX ), rFwX );
diffuseColor.rgb = rAlb;
bool rMajor = rc <= ${RC.SECONDARY};
vec2 rFade = rMajor ? uFade.zw : uFade.xy;
diffuseColor.a *= ( 1.0 - smoothstep( rFade.x, rFade.y, rDist ) ) * mix( 0.35, 1.0, rEdge ) * ( rMajor ? 0.97 : 0.88 );
vec3 rEmit = vec3( 0.0 );
if ( uNight > 0.001 ) {
  float sp = ROAD_SPACING[ rc ];
  // pools of light under the lamps (v = (k + ½)·spacing, see lights.js), averaged when unresolved
  float pool = pow( 0.5 + 0.5 * cos( 6.2831853 * ( rV / sp - 0.5 ) ), 4.0 );
  pool = mix( pool, 0.273, smoothstep( 0.02, 0.12, rFwV / sp ) );
  vec3 lampCol = rc <= ${RC.TRUNK} ? vec3( 1.0, 0.78, 0.5 ) : vec3( 1.0, 0.56, 0.22 );
  rEmit = lampCol * ( 0.04 + 1.25 * pool ) * ROAD_GLOW[ rc ] * uNight;
  rEmit += rAlb * rMark * 0.4 * uNight; // retro-reflective paint
}
`;

/**
 * @param {object} ctx
 * @param {object} R loaded roads (src/data/roads.js shape)
 */
export function createRoads(ctx, R) {
  const t0 = performance.now();
  const terrain = ctx.world.terrain;
  const heightAt = terrain ? (x, z) => terrain.getHeight(x, z) : () => 0;
  const normalAt = terrain?.getNormal ? (x, z, o) => terrain.getNormal(x, z, o) : null;
  const spacingAt = terrain?.spacingAt ? (x, z) => terrain.spacingAt(x, z) : null;
  const skipAt = (x, z) => onPavement(ctx, x, z);
  const cls = roadClassCodes(R);
  const n = R.count;
  const waterAt = terrain?.isWater ? (x, z) => terrain.isWater(x, z) : () => false;

  // which polylines are drawn, and where
  const cxs = new Float32Array(n);
  const czs = new Float32Array(n);
  const draw = new Uint8Array(n);
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < n; i++) {
    const c = cls[i];
    if (c >= RC.PATH || R.isTunnel?.[i]) continue;
    const s = R.start[i];
    const len = R.length[i];
    if (len < 2) continue;
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (let k = s; k < s + len; k++) {
      const x = R.xs[k];
      const z = R.zs[k];
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (z < z0) z0 = z;
      if (z > z1) z1 = z;
    }
    const mx = (x0 + x1) / 2;
    const mz = (z0 + z1) / 2;
    if (R.isBridge?.[i]) {
      // bridges over water are the landmark models' job; overpasses on land stay draped
      let wet = false;
      for (let k = s; k < s + len && !wet; k++) wet = waterAt(R.xs[k], R.zs[k]) || heightAt(R.xs[k], R.zs[k]) < -0.5;
      if (!wet) wet = waterAt(mx, mz) || heightAt(mx, mz) < -0.5;
      if (wet) continue;
    }
    draw[i] = 1;
    cxs[i] = mx;
    czs[i] = mz;
    if (x0 < minX) minX = x0;
    if (x1 > maxX) maxX = x1;
    if (z0 < minZ) minZ = z0;
    if (z1 > maxZ) maxZ = z1;
  }
  if (!(maxX > minX)) {
    minX = minZ = 0;
    maxX = maxZ = 1;
  }

  function makeTiles(size, major) {
    const tx0 = Math.floor(minX / size) * size;
    const tz0 = Math.floor(minZ / size) * size;
    const nx = Math.max(1, Math.ceil((maxX - tx0) / size));
    const nz = Math.max(1, Math.ceil((maxZ - tz0) / size));
    const key = (i) => {
      if (!draw[i] || isMajor(cls[i]) !== major) return -1;
      const ix = Math.min(nx - 1, Math.max(0, Math.floor((cxs[i] - tx0) / size)));
      const iz = Math.min(nz - 1, Math.max(0, Math.floor((czs[i] - tz0) / size)));
      return iz * nx + ix;
    };
    const b = bucketize(n, nx * nz, key);
    const tiles = [];
    for (let t = 0; t < nx * nz; t++) {
      const a = b.start[t];
      const e = b.start[t + 1];
      if (e === a) continue;
      const ix = t % nx;
      const iz = Math.floor(t / nx);
      const bounds = { minX: tx0 + ix * size, maxX: tx0 + (ix + 1) * size, minZ: tz0 + iz * size, maxZ: tz0 + (iz + 1) * size };
      tiles.push({ major, items: b.items.subarray(a, e), bounds, cx: (bounds.minX + bounds.maxX) / 2, cz: (bounds.minZ + bounds.maxZ) / 2, mesh: null, builder: null, cursor: 0, done: false, tris: 0 });
    }
    return tiles;
  }
  const tiles = [...makeTiles(MAJOR_TILE, true), ...makeTiles(MINOR_TILE, false)];

  // ---- material ------------------------------------------------------------------------------
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93, metalness: 0, transparent: true, depthWrite: false });
  material.name = 'city-roads';
  const uniforms = { uNight: { value: 0 }, uFade: { value: new THREE.Vector4() } };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${ROAD_VERT_PARS}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoad = aRoad;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${ROAD_FRAG_PARS}`)
      .replace('#include <color_fragment>', ROAD_FRAG_COLOR)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += rEmit;');
  };
  material.customProgramCacheKey = () => 'city-roads-v1';
  applyDepthBias(material, 0.0012);

  const group = new THREE.Group();
  group.name = 'city-roads';
  let lod = ROAD_LOD[ctx.settings.quality] ?? ROAD_LOD.medium;

  function makeMesh(tile, part) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(part.position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(part.normal, 4, true));
    g.setAttribute('aRoad', new THREE.BufferAttribute(part.road, 4));
    g.setIndex(new THREE.BufferAttribute(part.index, 1));
    for (const a of [...Object.values(g.attributes), g.index]) a.onUpload(function () {
      this.array = null;
    });
    const b = part.bounds;
    g.boundingBox = new THREE.Box3(new THREE.Vector3(b.minX, b.minY, b.minZ), new THREE.Vector3(b.maxX, b.maxY, b.maxZ));
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(g, material);
    m.position.set(tile.cx, 0, tile.cz);
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    m.renderOrder = -1; // before other transparent things (they sit on top of the road)
    m.receiveShadow = true;
    group.add(m);
    return m;
  }

  /** Continues building `tile` until `deadline`. Returns true when finished. */
  function advance(tile, deadline) {
    if (!tile.builder) tile.builder = createRibbonBuilder({ heightAt, normalAt, spacingAt, skipAt, originX: tile.cx, originZ: tile.cz });
    const items = tile.items;
    while (tile.cursor < items.length) {
      for (let q = 0; q < 64 && tile.cursor < items.length; q++) {
        const i = items[tile.cursor++];
        const c = cls[i];
        const lanes = R.lanes ? R.lanes[i] : 0;
        const link = R.isLink ? R.isLink[i] : 0;
        const width = roadWidth(c, lanes, link);
        tile.builder.add(R.xs, R.zs, R.start[i], R.length[i], {
          width,
          cls: c,
          lanes,
          lift: LIFT[c] + (link ? 0.03 : 0),
        });
      }
      if (performance.now() > deadline) return false;
    }
    const part = tile.builder.finish();
    tile.builder = null;
    tile.done = true;
    if (part) {
      tile.mesh = makeMesh(tile, part);
      tile.tris = part.triangleCount;
      stats.triangles += part.triangleCount;
    }
    stats.tilesBuilt++;
    return true;
  }

  const stats = { polylines: n, drawn: draw.reduce((a, b) => a + b, 0), tilesTotal: tiles.length, tilesBuilt: 0, triangles: 0, initMs: 0 };
  const cam = new THREE.Vector3();
  let current = null;

  function update(camera, { night = 0, unlimited = false, budgetMs = 3 } = {}) {
    camera.getWorldPosition(cam);
    lod = ROAD_LOD[ctx.settings.quality] ?? ROAD_LOD.medium;
    uniforms.uNight.value = night;
    uniforms.uFade.value.set(lod.minor[0], lod.minor[1], lod.major[0], lod.major[1]);
    // build the nearest needed tile(s)
    const deadline = performance.now() + (unlimited ? 1e9 : budgetMs);
    for (;;) {
      if (!current) {
        let best = null;
        let bestD = Infinity;
        for (const t of tiles) {
          if (t.done) continue;
          const d = distToBox(cam.x, cam.z, t.bounds);
          const range = (t.major ? lod.major[1] : lod.minor[1]) + (unlimited ? 0 : 1500);
          if (d > range) continue;
          if (d < bestD) {
            bestD = d;
            best = t;
          }
        }
        if (!best) break;
        current = best;
      }
      if (!advance(current, deadline)) break;
      current = null;
      if (performance.now() > deadline) break;
    }
    refreshVisibility(camera);
  }

  /** LOD visibility only (cheap), e.g. right before rendering with the final camera. */
  function refreshVisibility(camera) {
    camera.getWorldPosition(cam);
    for (const t of tiles) {
      if (!t.mesh) continue;
      const d = distToBox(cam.x, cam.z, t.bounds);
      t.mesh.visible = d < (t.major ? lod.major[1] : lod.minor[1]);
    }
  }

  function visibleStats() {
    let calls = 0;
    let tris = 0;
    for (const t of tiles) {
      if (t.mesh?.visible) {
        calls++;
        tris += t.tris;
      }
    }
    return { meshes: calls, triangles: tris };
  }

  /** Builds every tile in range of the camera now (manual/test mode). */
  function buildNear(camera) {
    update(camera, { unlimited: true });
  }

  stats.initMs = performance.now() - t0;
  return { group, material, uniforms, update, refreshVisibility, buildNear, visibleStats, stats, classes: cls, draw };
}
