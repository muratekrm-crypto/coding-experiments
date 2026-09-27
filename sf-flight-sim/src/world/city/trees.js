// Trees: placed from the landcover tree-cover channel (+ SF's named forests and palm-lined
// streets), streamed in 200 m cells around the camera, drawn with instancing:
//   near  (< ~400 m)   low-poly 3D models, one instanced draw per species, wind sway
//   mid/far            camera-facing impostors (one draw): lumpy crown silhouette, sphere-normal
//                      lighting that matches the 3D crowns, thinned + enlarged with distance
//                      ("dense near, sparser far"), shrinking away at the far edge (~3–4 km).
// Instance buffers are rebuilt only when the camera has moved/turned enough, from per-cell
// arrays (plain typed-array copies) with per-cell frustum culling.
import * as THREE from 'three';
import { latLonToLocal } from '../../core/geo.js';
import { hash01, pointInPolygon } from './geom2d.js';
import { buildSpeciesGeometry, SPECIES, SPECIES_COUNT, FOLIAGE, TRUNK, MODEL_HEIGHT, CROWN } from './treeModels.js';
import { onPavement } from './roads.js';

export { SPECIES };

export const TREE_LOD = {
  low: { near: 240, mid: 1000, far: 2600, spacing: 10.5, maxNear: 2500, maxImp: 32000 },
  medium: { near: 340, mid: 1300, far: 3200, spacing: 9.5, maxNear: 3500, maxImp: 45000 },
  high: { near: 440, mid: 1600, far: 3800, spacing: 8.5, maxNear: 5000, maxImp: 55000 },
};
const CELL = 200;
const F = 8; // floats per tree in cell arrays: x, y, z, h, rot, species, tint, rank

// ---- species regions -------------------------------------------------------------------------
const llPoly = (pts) => pts.map(([lat, lon]) => {
  const p = latLonToLocal(lat, lon);
  return [p.x, p.z];
});
const llCircle = (lat, lon, r) => {
  const p = latLonToLocal(lat, lon);
  return { x: p.x, z: p.z, r };
};
// weights: [cypress, pine, eucalyptus, oak, street, palm]; boost: extra density for named forests
const REGIONS = [
  { name: 'Sutro Forest', circle: llCircle(37.7583, -122.4578, 650), w: [0, 0.08, 0.92, 0, 0, 0], boost: 0.35 },
  { name: 'Mount Davidson', circle: llCircle(37.7383, -122.4538, 380), w: [0.05, 0.1, 0.85, 0, 0, 0], boost: 0.25 },
  { name: 'Stern Grove', circle: llCircle(37.7358, -122.4775, 450), w: [0.1, 0.2, 0.7, 0, 0, 0], boost: 0.2 },
  { name: 'Glen Canyon', circle: llCircle(37.7392, -122.4418, 480), w: [0, 0.05, 0.7, 0.25, 0, 0], boost: 0.1 },
  { name: 'McLaren Park', circle: llCircle(37.7185, -122.4195, 1000), w: [0.2, 0.3, 0.5, 0, 0, 0], boost: 0.15 },
  { name: 'Lands End', poly: llPoly([[37.7905, -122.5135], [37.7905, -122.4915], [37.7770, -122.4915], [37.7770, -122.5135]]), w: [0.6, 0.25, 0.15, 0, 0, 0], boost: 0.3 },
  { name: 'Golden Gate Park', poly: llPoly([[37.7735, -122.5112], [37.7743, -122.4530], [37.7718, -122.4468], [37.7700, -122.4468], [37.7688, -122.4530], [37.7645, -122.4535], [37.7640, -122.5112]]), w: [0.36, 0.3, 0.26, 0.08, 0, 0], boost: 0.3 },
  { name: 'Presidio', poly: llPoly([[37.8080, -122.4860], [37.8060, -122.4460], [37.7985, -122.4460], [37.7880, -122.4470], [37.7865, -122.4580], [37.7870, -122.4780], [37.7900, -122.4860]]), w: [0.3, 0.3, 0.37, 0.03, 0, 0], boost: 0.3 },
  { name: 'Marin', poly: llPoly([[37.96, -122.65], [37.96, -122.40], [37.8255, -122.4600], [37.8150, -122.4820], [37.83, -122.65]]), w: [0.08, 0.35, 0.12, 0.45, 0, 0], boost: 0 },
  { name: 'East Bay', poly: llPoly([[37.96, -122.33], [37.96, -122.10], [37.45, -122.10], [37.45, -122.20], [37.70, -122.24], [37.80, -122.27]]), w: [0.05, 0.3, 0.35, 0.3, 0, 0], boost: 0 },
];
const URBAN = [0.03, 0.04, 0.08, 0.08, 0.72, 0.05];
const NATURAL = [0.12, 0.28, 0.25, 0.35, 0, 0];
const SIZE_RANGE = [
  [0.75, 1.25], // cypress (× MODEL_HEIGHT)
  [0.7, 1.3],
  [0.65, 1.3],
  [0.7, 1.3],
  [0.7, 1.35],
  [0.75, 1.2],
];

function regionAt(x, z) {
  for (const r of REGIONS) {
    if (r.circle) {
      const dx = x - r.circle.x;
      const dz = z - r.circle.z;
      if (dx * dx + dz * dz < r.circle.r * r.circle.r) return r;
    } else if (pointInPolygon(x, z, r.poly)) return r;
  }
  return null;
}

function pick(w, r) {
  let s = 0;
  for (let k = 0; k < w.length; k++) s += w[k];
  let a = r * s;
  for (let k = 0; k < w.length; k++) {
    a -= w[k];
    if (a <= 0) return k;
  }
  return w.length - 1;
}

/**
 * Bilinear sampler over the landcover RGBA raster (row 0 = north edge).
 * @param {{width:number, height:number, data:Uint8Array|Uint8ClampedArray, bounds:object}} lc
 */
export function createLandcoverSampler(lc) {
  const { width: W, height: Hh, data, bounds: b } = lc;
  const sx = W / (b.maxX - b.minX);
  const sz = Hh / (b.maxZ - b.minZ);
  function sample(x, z, ch) {
    let fx = (x - b.minX) * sx - 0.5;
    let fz = (z - b.minZ) * sz - 0.5;
    if (fx < 0) fx = 0;
    if (fz < 0) fz = 0;
    if (fx > W - 1.001) fx = W - 1.001;
    if (fz > Hh - 1.001) fz = Hh - 1.001;
    const i = fx | 0;
    const j = fz | 0;
    const tx = fx - i;
    const tz = fz - j;
    const k = (j * W + i) * 4 + ch;
    const a = data[k] + (data[k + 4] - data[k]) * tx;
    const c = data[k + W * 4] + (data[k + W * 4 + 4] - data[k + W * 4]) * tx;
    return (a + (c - a) * tz) / 255;
  }
  return {
    water: (x, z) => sample(x, z, 0),
    tree: (x, z) => sample(x, z, 1),
    built: (x, z) => sample(x, z, 2),
    grass: (x, z) => sample(x, z, 3),
  };
}

/** Palms along SF's palm-lined streets (by road name): Dolores St median, The Embarcadero. */
function namedPalms(R, nameOf) {
  const out = [];
  if (!R || !nameOf) return out;
  const seen = new Set();
  for (let i = 0; i < R.count; i++) {
    const name = nameOf(i);
    if (!name) continue;
    let spacing = 0;
    let offset = 0;
    if (/^dolores st/i.test(name)) spacing = 11;
    else if (/embarcadero/i.test(name)) {
      spacing = 14;
      offset = 0;
    } else if (/^mission bay blvd|^king st|^the embarcadero/i.test(name)) spacing = 16;
    if (!spacing) continue;
    const s = R.start[i];
    let next = spacing / 2;
    let v = 0;
    for (let k = s + 1; k < s + R.length[i]; k++) {
      const ax = R.xs[k - 1];
      const az = R.zs[k - 1];
      const dx = R.xs[k] - ax;
      const dz = R.zs[k] - az;
      const L = Math.hypot(dx, dz);
      while (next <= v + L) {
        const t = (next - v) / L;
        const x = ax + dx * t + (-dz / L) * offset;
        const z = az + dz * t + (dx / L) * offset;
        const key = `${Math.round(x / 7)},${Math.round(z / 7)}`;
        if (!seen.has(key)) {
          seen.add(key);
          out.push(x, z);
        }
        next += spacing;
      }
      v += L;
    }
  }
  return out;
}

// ---- materials -----------------------------------------------------------------------------------
const lin = (hex) => new THREE.Color(hex); // sRGB hex → linear working space (ColorManagement)
const glslVec3Array = (name, arr) => `const vec3 ${name}[${arr.length}] = vec3[${arr.length}](${arr.map((h) => {
  const c = lin(h);
  return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;
}).join(', ')});`;

const LEAF_NOISE = /* glsl */ `
float leafHash( vec3 p ) {
  p = fract( p * 0.3183099 + 0.1 );
  p *= 17.0;
  return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) );
}
float leafNoise( vec3 x ) {
  vec3 i = floor( x );
  vec3 f = fract( x );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( leafHash( i ), leafHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( leafHash( i + vec3( 0, 1, 0 ) ), leafHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
              mix( mix( leafHash( i + vec3( 0, 0, 1 ) ), leafHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( leafHash( i + vec3( 0, 1, 1 ) ), leafHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
}`;

function createNearMaterial(uniforms) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
  m.name = 'city-trees-near';
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uLeafGlow = uniforms.uLeafGlow;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec4 aT0; // x y z scale
attribute vec4 aT1; // rot, tint, species, modelHeight
uniform float uTime;
varying vec3 vLeafP;
varying float vLeafH;`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `vec3 objectNormal = vec3( normal );
float tc = cos( aT1.x ), ts = sin( aT1.x );
objectNormal.xz = mat2( tc, ts, -ts, tc ) * objectNormal.xz;`,
      )
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed = position * aT0.w;
transformed.xz = mat2( tc, ts, -ts, tc ) * transformed.xz;
float th = max( position.y / aT1.w, 0.0 );
float tph = aT0.x * 0.021 + aT0.z * 0.017;
vec2 tsw = vec2( sin( uTime * 1.1 + tph ), cos( uTime * 0.83 + tph * 1.3 ) ) * ( 0.012 + 0.006 * sin( uTime * 2.7 + tph ) );
transformed.xz += tsw * th * th * aT1.w * aT0.w;
vLeafP = position * aT0.w + aT0.xyz * 0.37;
vLeafH = th;
transformed += aT0.xyz;`,
      )
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= 0.78 + 0.44 * aT1.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uLeafGlow;
varying vec3 vLeafP;
varying float vLeafH;
${LEAF_NOISE}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
// leaf clumps + crown self-occlusion (darker low and inside), keeps the low-poly lumps from reading as rocks
float leaf = leafNoise( vLeafP * 0.9 ) * 0.6 + leafNoise( vLeafP * 2.3 ) * 0.4;
diffuseColor.rgb *= ( 0.62 + 0.62 * leaf ) * ( 0.7 + 0.35 * smoothstep( 0.25, 1.0, vLeafH ) );`,
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uLeafGlow;');
  };
  m.customProgramCacheKey = () => 'city-trees-near-v2';
  return m;
}

function createImpostorMaterial(uniforms) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, alphaToCoverage: true });
  m.name = 'city-trees-impostor';
  const crown = CROWN.map((c) => `vec3(${c.r.toFixed(3)}, ${c.c.toFixed(3)}, ${c.aspect.toFixed(3)})`).join(', ');
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uLeafGlow = uniforms.uLeafGlow;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec4 aT0; // x y z height
attribute vec4 aT1; // crown radius, rot, species, tint
uniform float uTime;
varying vec2 vQ;
flat varying vec4 vInfo;
const vec3 CROWN[${CROWN.length}] = vec3[${CROWN.length}](${crown});`,
      )
      .replace(
        '#include <begin_vertex>',
        `int sp = int( aT1.z + 0.5 );
vec3 cr = CROWN[ sp ];
float h = aT0.w;
float r = aT1.x;
vec3 camR = vec3( viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0] );
vec3 camU = vec3( viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1] );
vec3 toT = normalize( aT0.xyz - cameraPosition );
float down = abs( toT.y );
// side view: the whole tree (crown + trunk); top view: just the round crown
float halfH = mix( max( h * 0.5, r * cr.z ), r, down );
vec3 centre = aT0.xyz + vec3( 0.0, mix( h * 0.52, h * cr.y, down ), 0.0 );
vec3 transformed = centre + camR * position.x * r + camU * position.y * halfH;
float tph = aT0.x * 0.021 + aT0.z * 0.017;
transformed.xz += vec2( sin( uTime * 1.1 + tph ), cos( uTime * 0.83 + tph ) ) * 0.012 * h * ( position.y * 0.5 + 0.5 );
vQ = position.xy;
vInfo = vec4( aT1.z, aT1.w, down, h / max( r, 0.1 ) );`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vQ;
flat varying vec4 vInfo;
${glslVec3Array('FOLIAGE', FOLIAGE)}
${glslVec3Array('TRUNKC', TRUNK)}
float tn( vec2 p ) {
  vec2 i = floor( p ), f = fract( p );
  vec2 u = f * f * ( 3.0 - 2.0 * f );
  float a = fract( sin( dot( i, vec2( 127.1, 311.7 ) ) ) * 43758.5453 );
  float b = fract( sin( dot( i + vec2( 1.0, 0.0 ), vec2( 127.1, 311.7 ) ) ) * 43758.5453 );
  float c = fract( sin( dot( i + vec2( 0.0, 1.0 ), vec2( 127.1, 311.7 ) ) ) * 43758.5453 );
  float d = fract( sin( dot( i + vec2( 1.0, 1.0 ), vec2( 127.1, 311.7 ) ) ) * 43758.5453 );
  return mix( mix( a, b, u.x ), mix( c, d, u.x ), u.y );
}`,
      )
      .replace(
        '#include <color_fragment>',
        `int tsp = int( vInfo.x + 0.5 );
float seed = vInfo.y * 91.7;
vec2 q = vQ;
float down = vInfo.z;
// crown occupies the top of the quad in side views (trunk below), all of it from above
float crownFrac = mix( clamp( 1.0 / max( vInfo.w * 0.5, 1.0 ), 0.35, 0.8 ), 1.0, down );
vec2 cq = vec2( q.x, ( q.y - ( 1.0 - crownFrac ) ) / crownFrac );
float ang = atan( cq.y, cq.x );
float lump = 0.8 + 0.12 * tn( vec2( ang * 2.2 + seed, seed ) ) + 0.1 * tn( cq * 4.0 + seed );
float rr = length( cq );
float fw = max( fwidth( rr ), 1e-3 );
float crownA = 1.0 - smoothstep( lump - fw, lump + fw, rr );
float trunk = ( 1.0 - down ) * step( q.y, -1.0 + 2.0 * ( 1.0 - crownFrac ) + 0.1 ) * ( 1.0 - smoothstep( 0.06, 0.06 + fwidth( q.x ) * 1.5, abs( q.x ) ) );
float alpha = max( crownA, trunk );
if ( alpha < 0.06 ) discard;
float leaf = 0.82 + 0.3 * tn( cq * 7.0 + seed * 3.0 );
vec3 fol = FOLIAGE[ tsp ] * ( 0.78 + 0.44 * vInfo.y ) * leaf;
diffuseColor.rgb = mix( TRUNKC[ tsp ], fol, crownA );
diffuseColor.a = alpha;
// sphere normal in view space, biased towards world-up: canopies are lit mostly from above
vec3 upV = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
vec3 impN = normalize( normalize( vec3( cq.x, cq.y * 0.9, sqrt( max( 1.0 - dot( cq, cq ), 0.08 ) ) ) ) + upV * 1.1 );`,
      )
      .replace(
        '#include <normal_fragment_begin>',
        `vec3 normal = crownA > 0.5 ? impN : vec3( 0.0, 0.0, 1.0 );
vec3 nonPerturbedNormal = normal;
float faceDirection = 1.0;`,
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uLeafGlow;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLeafGlow;');
  };
  m.customProgramCacheKey = () => 'city-trees-impostor-v2';
  return m;
}

// ---- system ---------------------------------------------------------------------------------------
/**
 * @param {object} ctx
 * @param {object} o
 * @param {object|null} o.landcover { width, height, data (RGBA), bounds }
 * @param {object|null} o.buildings buildings manager (obstacle grid used to keep trees off roofs)
 * @param {object|null} o.roads roads data (palm-lined streets by name)
 * @param {(i:number)=>string|undefined} [o.roadName]
 */
export function createTrees(ctx, { landcover, buildings, roads, roadName }) {
  const terrain = ctx.world.terrain;
  const H = terrain ? (x, z) => terrain.getHeight(x, z) : () => 0;
  const lc = landcover ? createLandcoverSampler(landcover) : null;
  let lod = TREE_LOD[ctx.settings.quality] ?? TREE_LOD.medium;
  // uLeafGlow: foliage translucency / multiple scattering — lifts the shaded side (day only)
  const uniforms = { uTime: { value: 0 }, uLeafGlow: { value: 0.22 } };
  const group = new THREE.Group();
  group.name = 'city-trees';

  // palms along named streets, bucketed by cell
  const palmPts = namedPalms(roads, roadName);
  const palmCells = new Map();
  for (let k = 0; k < palmPts.length; k += 2) {
    const key = `${Math.floor(palmPts[k] / CELL)},${Math.floor(palmPts[k + 1] / CELL)}`;
    if (!palmCells.has(key)) palmCells.set(key, []);
    palmCells.get(key).push(palmPts[k], palmPts[k + 1]);
  }

  // ---- meshes
  const nearMat = createNearMaterial(uniforms);
  const impMat = createImpostorMaterial(uniforms);
  const near = [];
  for (let s = 0; s < SPECIES_COUNT; s++) {
    const g = buildSpeciesGeometry(s);
    const ig = new THREE.InstancedBufferGeometry();
    ig.index = g.index;
    for (const [k, a] of Object.entries(g.attributes)) ig.setAttribute(k, a);
    const a0 = new THREE.InstancedBufferAttribute(new Float32Array(lod.maxNear * 4), 4).setUsage(THREE.DynamicDrawUsage);
    const a1 = new THREE.InstancedBufferAttribute(new Float32Array(lod.maxNear * 4), 4).setUsage(THREE.DynamicDrawUsage);
    ig.setAttribute('aT0', a0);
    ig.setAttribute('aT1', a1);
    ig.instanceCount = 0;
    const mesh = new THREE.Mesh(ig, nearMat);
    mesh.frustumCulled = false;
    mesh.name = `city-trees-near-${s}`;
    mesh.receiveShadow = true; // no castShadow: the instanced transform would need a custom depth material
    group.add(mesh);
    near.push({ mesh, g: ig, a0, a1, n: 0, tris: g.index.count / 3 });
  }
  const quad = new THREE.PlaneGeometry(2, 2);
  const impG = new THREE.InstancedBufferGeometry();
  impG.index = quad.index;
  impG.setAttribute('position', quad.attributes.position);
  impG.setAttribute('normal', quad.attributes.normal);
  impG.setAttribute('uv', quad.attributes.uv);
  let impA0 = new THREE.InstancedBufferAttribute(new Float32Array(lod.maxImp * 4), 4).setUsage(THREE.DynamicDrawUsage);
  let impA1 = new THREE.InstancedBufferAttribute(new Float32Array(lod.maxImp * 4), 4).setUsage(THREE.DynamicDrawUsage);
  impG.setAttribute('aT0', impA0);
  impG.setAttribute('aT1', impA1);
  impG.instanceCount = 0;
  const impMesh = new THREE.Mesh(impG, impMat);
  impMesh.frustumCulled = false;
  impMesh.name = 'city-trees-impostors';
  group.add(impMesh);

  // ---- cells
  const cells = new Map(); // key -> { ix, iz, data: Float32Array, n, cx, cz, minY, maxY, used }
  let genSpacing = lod.spacing;

  function genCell(ix, iz) {
    const x0 = ix * CELL;
    const z0 = iz * CELL;
    const out = [];
    let minY = Infinity;
    let maxY = -Infinity;
    const push = (x, y, z, sp, r) => {
      const [a, b] = SIZE_RANGE[sp];
      const h = MODEL_HEIGHT[sp] * (a + (b - a) * hash01(r * 1e6 + 1, 13));
      out.push(x, y, z, h, hash01(r * 1e6 + 2, 17) * Math.PI * 2, sp, hash01(r * 1e6 + 3, 19), hash01(r * 1e6 + 4, 23));
      if (y < minY) minY = y;
      if (y + h > maxY) maxY = y + h;
    };
    const s = genSpacing;
    const nCand = Math.round(CELL / s);
    const step = CELL / nCand;
    if (lc) {
      for (let gx = 0; gx < nCand; gx++) {
        for (let gz = 0; gz < nCand; gz++) {
          const seedA = (ix * 73856093) ^ (iz * 19349663) ^ (gx * 83492791) ^ (gz * 2654435761);
          const r1 = hash01(seedA, 1);
          const r2 = hash01(seedA, 2);
          const x = x0 + (gx + 0.15 + 0.7 * r1) * step;
          const z = z0 + (gz + 0.15 + 0.7 * r2) * step;
          let p = lc.tree(x, z);
          if (p < 0.03) continue;
          const reg = regionAt(x, z);
          if (reg?.boost && p > 0.12) p = Math.min(1, p * (1 + reg.boost) + reg.boost * 0.3);
          const r3 = hash01(seedA, 3);
          if (r3 > p) continue;
          if (lc.water(x, z) > 0.45) continue;
          const y = H(x, z);
          if (y < 0.4) continue;
          if (buildings && buildings.obstacles.query(x, y + 3, z, 1.2) >= 0) continue;
          if (onPavement(ctx, x, z)) continue;
          const urban = lc.built(x, z);
          const w = reg ? reg.w : urban > 0.35 ? URBAN : NATURAL;
          push(x, y, z, pick(w, hash01(seedA, 4)), hash01(seedA, 5));
        }
      }
    }
    const palms = palmCells.get(`${ix},${iz}`);
    if (palms) {
      for (let k = 0; k < palms.length; k += 2) {
        const x = palms[k];
        const z = palms[k + 1];
        push(x, Math.max(H(x, z), 0), z, SPECIES.PALM, hash01(Math.round(x * 10), Math.round(z * 10)));
      }
    }
    return { ix, iz, data: Float32Array.from(out), n: out.length / F, cx: x0 + CELL / 2, cz: z0 + CELL / 2, minY: Number.isFinite(minY) ? minY : 0, maxY: Number.isFinite(maxY) ? maxY : 30, used: 0 };
  }

  // ---- streaming + assembly
  const cam = new THREE.Vector3();
  const lastCam = new THREE.Vector3(1e9, 0, 0);
  const lastDir = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const frustum = new THREE.Frustum();
  const projView = new THREE.Matrix4();
  const sphere = new THREE.Sphere();
  let dirty = true;
  let frame = 0;
  const stats = { cells: 0, near: 0, impostors: 0, trees: 0, genMs: 0, assembleMs: 0 };
  let lastQuality = ctx.settings.quality;

  function ensureCapacity() {
    for (const s of near) {
      if (s.a0.count >= lod.maxNear) continue;
      s.a0 = new THREE.InstancedBufferAttribute(new Float32Array(lod.maxNear * 4), 4).setUsage(THREE.DynamicDrawUsage);
      s.a1 = new THREE.InstancedBufferAttribute(new Float32Array(lod.maxNear * 4), 4).setUsage(THREE.DynamicDrawUsage);
      s.g.setAttribute('aT0', s.a0);
      s.g.setAttribute('aT1', s.a1);
    }
    if (impA0.count < lod.maxImp) {
      impA0 = new THREE.InstancedBufferAttribute(new Float32Array(lod.maxImp * 4), 4).setUsage(THREE.DynamicDrawUsage);
      impA1 = new THREE.InstancedBufferAttribute(new Float32Array(lod.maxImp * 4), 4).setUsage(THREE.DynamicDrawUsage);
      impG.setAttribute('aT0', impA0);
      impG.setAttribute('aT1', impA1);
    }
  }

  function assemble(camera) {
    const tA = performance.now();
    camera.updateMatrixWorld();
    projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projView);
    for (const s of near) s.n = 0;
    let ni = 0;
    const nearR2 = lod.near * lod.near;
    const thinStart = lod.mid;
    const far = lod.far;
    const i0 = impA0.array;
    const i1 = impA1.array;
    // nearest cells first so the caps drop the farthest trees
    const list = [];
    for (const c of cells.values()) {
      const dx = c.cx - cam.x;
      const dz = c.cz - cam.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d > far + CELL) continue;
      sphere.center.set(c.cx, (c.minY + c.maxY) / 2, c.cz);
      sphere.radius = CELL * 0.75 + (c.maxY - c.minY) / 2 + 20;
      if (!frustum.intersectsSphere(sphere)) continue;
      c.used = frame;
      c.d = d;
      list.push(c);
    }
    list.sort((a, b) => a.d - b.d);
    let total = 0;
    for (const c of list) {
      const D = c.data;
      const cellNear = c.d < lod.near + CELL;
      for (let t = 0; t < c.n; t++) {
        const o = t * F;
        const x = D[o];
        const y = D[o + 1];
        const z = D[o + 2];
        const dx = x - cam.x;
        const dy = y - cam.y;
        const dz = z - cam.z;
        const d2 = dx * dx + dz * dz + dy * dy * 0.25;
        const sp = D[o + 5];
        const h = D[o + 3];
        if (cellNear && d2 < nearR2) {
          const s = near[sp];
          if (s.n >= lod.maxNear) continue;
          const k = s.n * 4;
          s.a0.array[k] = x;
          s.a0.array[k + 1] = y;
          s.a0.array[k + 2] = z;
          s.a0.array[k + 3] = h / MODEL_HEIGHT[sp];
          s.a1.array[k] = D[o + 4];
          s.a1.array[k + 1] = D[o + 6];
          s.a1.array[k + 2] = sp;
          s.a1.array[k + 3] = MODEL_HEIGHT[sp];
          s.n++;
          total++;
          continue;
        }
        const d = Math.sqrt(d2);
        if (d > far) continue;
        // thin with distance (dense near, sparser far) and grow the survivors to keep the canopy
        let keep = 1;
        if (d > thinStart) keep = 1 - 0.7 * Math.min(1, (d - thinStart) / (far * 0.8 - thinStart + 1));
        if (D[o + 7] > keep) continue;
        if (ni >= lod.maxImp) continue;
        const shrink = 1 - Math.max(0, (d - (far - 350)) / 350);
        const grow = 1 / Math.sqrt(keep);
        const k = ni * 4;
        const cr = CROWN[sp].r * h * grow * shrink;
        i0[k] = x;
        i0[k + 1] = y;
        i0[k + 2] = z;
        i0[k + 3] = h * Math.min(grow, 1.4) * shrink;
        i1[k] = cr;
        i1[k + 1] = D[o + 4];
        i1[k + 2] = sp;
        i1[k + 3] = D[o + 6];
        ni++;
        total++;
      }
    }
    for (const s of near) {
      s.g.instanceCount = s.n;
      s.mesh.visible = s.n > 0;
      if (s.n) {
        s.a0.clearUpdateRanges();
        s.a1.clearUpdateRanges();
        s.a0.addUpdateRange(0, s.n * 4);
        s.a1.addUpdateRange(0, s.n * 4);
        s.a0.needsUpdate = true;
        s.a1.needsUpdate = true;
      }
    }
    impG.instanceCount = ni;
    impMesh.visible = ni > 0;
    if (ni) {
      impA0.clearUpdateRanges();
      impA1.clearUpdateRanges();
      impA0.addUpdateRange(0, ni * 4);
      impA1.addUpdateRange(0, ni * 4);
      impA0.needsUpdate = true;
      impA1.needsUpdate = true;
    }
    stats.near = near.reduce((a, s) => a + s.n, 0);
    stats.impostors = ni;
    stats.trees = total;
    stats.assembleMs = Math.round((performance.now() - tA) * 100) / 100;
  }

  function update(camera, { dt = 0, unlimited = false, budgetMs = 2.5, night = 0 } = {}) {
    frame++;
    uniforms.uTime.value += dt;
    uniforms.uLeafGlow.value = 0.22 * (1 - night);
    if (ctx.settings.quality !== lastQuality) {
      lastQuality = ctx.settings.quality;
      lod = TREE_LOD[lastQuality] ?? TREE_LOD.medium;
      ensureCapacity();
      if (genSpacing !== lod.spacing) {
        genSpacing = lod.spacing;
        cells.clear();
      }
      dirty = true;
    }
    camera.getWorldPosition(cam);
    camera.getWorldDirection(dir);
    // generate missing cells, nearest first
    const R = lod.far + CELL;
    const cx0 = Math.floor((cam.x - R) / CELL);
    const cx1 = Math.floor((cam.x + R) / CELL);
    const cz0 = Math.floor((cam.z - R) / CELL);
    const cz1 = Math.floor((cam.z + R) / CELL);
    const deadline = performance.now() + (unlimited ? 1e9 : budgetMs);
    let generated = 0;
    const t0 = performance.now();
    // spiral-ish: rings of increasing Chebyshev radius around the camera cell
    const ccx = Math.floor(cam.x / CELL);
    const ccz = Math.floor(cam.z / CELL);
    const rMax = Math.max(ccx - cx0, cx1 - ccx, ccz - cz0, cz1 - ccz);
    outer: for (let ring = 0; ring <= rMax; ring++) {
      for (let ix = ccx - ring; ix <= ccx + ring; ix++) {
        for (let iz = ccz - ring; iz <= ccz + ring; iz++) {
          if (Math.max(Math.abs(ix - ccx), Math.abs(iz - ccz)) !== ring) continue;
          const dx = (ix + 0.5) * CELL - cam.x;
          const dz = (iz + 0.5) * CELL - cam.z;
          if (dx * dx + dz * dz > R * R) continue;
          const key = `${ix},${iz}`;
          if (cells.has(key)) continue;
          cells.set(key, genCell(ix, iz));
          generated++;
          if (performance.now() > deadline) break outer;
        }
      }
    }
    if (generated) {
      stats.genMs += performance.now() - t0;
      dirty = true;
    }
    // evict far cells (bounded memory; ~R²π/CELL² ≈ 1000 cells are in range)
    if (cells.size > 1600 && frame % 30 === 0) {
      for (const [k, c] of cells) {
        const dx = c.cx - cam.x;
        const dz = c.cz - cam.z;
        if (dx * dx + dz * dz > (R + 800) * (R + 800)) cells.delete(k);
      }
      dirty = true;
    }
    stats.cells = cells.size;
    // rebuild instance buffers when the view changed enough
    // (cells are culled with generous spheres, so small moves/turns need no rebuild)
    const moved = cam.distanceToSquared(lastCam) > 32 * 32;
    const turned = dir.dot(lastDir) < 0.9975;
    if (dirty || moved || turned) {
      assemble(camera);
      lastCam.copy(cam);
      lastDir.copy(dir);
      dirty = false;
    }
  }

  function visibleStats() {
    let calls = 0;
    let tris = 0;
    for (const s of near) {
      if (s.mesh.visible && s.n) {
        calls++;
        tris += s.n * s.tris;
      }
    }
    if (impMesh.visible && impG.instanceCount) {
      calls++;
      tris += impG.instanceCount * 2;
    }
    return { meshes: calls, triangles: tris };
  }

  return { group, update, visibleStats, stats, uniforms };
}
