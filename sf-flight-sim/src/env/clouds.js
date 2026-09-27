// Cumulus / stratocumulus at ~1.2–2.6 km from instanced soft impostor puffs (ONE draw call).
//
// A 48 km toroidal field of cloud slots (each cloud always appears at its periodic image nearest
// the camera, so there are clouds wherever you fly). settings.clouds sets how many slots are active
// and how big they grow: fair-weather cumulus at low coverage, a broken stratocumulus deck near 1.
// Each puff carries precomputed self-shadowing toward the sun and an ambient-occlusion term; the
// fragment shader adds a cauliflower pseudo-normal from the procedural sprite, a steep terminator,
// silver lining on the outer puffs, flat bases, and the global haze/Karl/in-cloud fog. Puffs are
// depth-sorted back to front only when the camera or wind drift moved noticeably.
//
// Also paints a coverage map (alpha of the shared noise texture) for cloud shadows on the ground
// and cloud reflections on the water, and answers densityAt(x, y, z) on the CPU.

import * as THREE from 'three';
import { rng, periodicGradient } from './noise.js';

export const CLOUD_TILE = 48000;
const GRID = 16; // slots per tile side (3 km cells)
const BUDGET = { low: 1200, medium: 2600, high: 4500 }; // puffs (one instanced draw call)

/**
 * Procedural 2×2 atlas of cumulus "cauliflower" sprites: a smooth union of sphere bumps (more on
 * top) plus fractal detail forms a height field; normals come from its gradient (no creases),
 * alpha ramps softly from the rim so overlapping puffs blend into one body.
 * RG = pseudo-normal xy, B = thickness, A = density.
 */
export function createPuffTexture(size = 128) {
  const S = size * 2;
  const data = new Uint8Array(S * S * 4);
  const Hf = new Float32Array(size * size);
  const Nf = new Float32Array(size * size);
  for (let variant = 0; variant < 4; variant++) {
    const r = rng(101 + variant * 31);
    const bumps = [{ x: 0, y: -0.1, r: 0.42 }];
    const nb = 9 + variant * 2;
    for (let b = 0; b < nb; b++) {
      const a = Math.PI * (0.05 + 0.9 * r()) + (b % 4 === 3 ? Math.PI * 0.85 : 0); // mostly upper half
      const d = 0.18 + r() * 0.34;
      bumps.push({ x: Math.cos(a) * d, y: Math.sin(a) * d * 0.85 - 0.04, r: 0.12 + r() * 0.2 });
    }
    // height field: log-sum-exp smooth union of the bumps + fBm detail
    for (let j = 0; j < size; j++) {
      for (let i = 0; i < size; i++) {
        const x = ((i + 0.5) / size) * 2 - 1;
        const y = ((j + 0.5) / size) * 2 - 1;
        let sum = 0;
        for (const b of bumps) {
          const q = b.r * b.r - (x - b.x) ** 2 - (y - b.y) ** 2;
          const h = q > 0 ? Math.sqrt(q) : -Math.sqrt(-q) * 0.6;
          sum += Math.exp(14 * h);
        }
        let h = Math.log(sum) / 14;
        let n = 0;
        let amp = 0.5;
        let f = 3;
        for (let o = 0; o < 4; o++) {
          n += periodicGradient((x * 0.5 + 0.5) * f, (y * 0.5 + 0.5) * f, 64, 7 + variant * 13 + o) * amp;
          amp *= 0.45;
          f *= 2;
        }
        h += n * 0.1;
        Nf[j * size + i] = n;
        // keep the sprite inside its quad
        h -= Math.max(0, Math.hypot(x, y) - 0.72) * 0.9;
        Hf[j * size + i] = h;
      }
    }
    const ox = (variant % 2) * size;
    const oy = Math.floor(variant / 2) * size;
    const at = (i, j) => Hf[Math.min(size - 1, Math.max(0, j)) * size + Math.min(size - 1, Math.max(0, i))];
    for (let j = 0; j < size; j++) {
      for (let i = 0; i < size; i++) {
        const h = at(i, j);
        // gradient → normal (texture-space step 2/size)
        const gx = (at(i + 1, j) - at(i - 1, j)) * (size / 4);
        const gy = (at(i, j + 1) - at(i, j - 1)) * (size / 4);
        const inv = 1 / Math.hypot(gx, gy, 1);
        const nx = -gx * inv;
        const ny = -gy * inv;
        // crisp but finely eroded rim: the fine fBm bites into the edge (cauliflower texture)
        const dens = Math.min(1, Math.max(0, (h + 0.03 + Nf[j * size + i] * 0.2) / 0.22));
        const a = dens * dens * (3 - 2 * dens);
        const o = ((oy + j) * S + ox + i) * 4;
        data[o] = Math.round((nx * 0.5 + 0.5) * 255);
        data[o + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        data[o + 2] = Math.round(Math.min(1, Math.max(0, h / 0.5)) * 255);
        data[o + 3] = Math.round(a * 255);
      }
    }
  }
  const tex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const VERTEX = /* glsl */ `
attribute vec3 aPos;
attribute vec4 aShade; // x unused, y unused, z height fraction, w presence
attribute vec4 aExtra; // x cloud base y, y rotation, z atlas variant, w radius
attribute vec4 aShape; // x horizontal stretch, y vertical squash, z outer-ness, w cloud half-height
attribute vec4 aCloud; // xyz lighting-proxy ellipsoid centre, w horizontal radius
varying vec2 vUv;
varying vec4 vShade;
varying vec3 vWorld;
varying float vBase;
varying vec2 vRot;
varying float vFade;
varying float vOuter;
varying float vRadius;
varying vec4 vCloud;
varying float vCloudH;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
	float size = aExtra.w;
	vec4 mvCenter = viewMatrix * vec4( aPos, 1.0 );
	float dist = length( mvCenter.xyz );
	float c = cos( aExtra.y );
	float s = sin( aExtra.y );
	vec2 corner = position.xy;
	vec2 rc = vec2( c * corner.x - s * corner.y, s * corner.x + c * corner.y ) * aShape.xy;
	vec4 mv = mvCenter + vec4( rc * size, 0.0, 0.0 );
	// fade puffs we are about to fly through (the in-cloud fog takes over)
	vFade = smoothstep( size * 0.55, size * 1.5, dist ) * aShade.w;
	vRot = vec2( c, s );
	float v = aExtra.z;
	vUv = ( corner * 0.5 + 0.5 ) * 0.5 + vec2( mod( v, 2.0 ), floor( v * 0.5 ) ) * 0.5;
	vShade = aShade;
	vBase = aExtra.x;
	vOuter = aShape.z;
	vRadius = size;
	vCloud = aCloud;
	vCloudH = aShape.w;
	vWorld = aPos + ( vec4( rc * size, 0.0, 0.0 ) * viewMatrix ).xyz;
	gl_Position = projectionMatrix * mv;
	if ( vFade < 0.003 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
	#include <logdepthbuf_vertex>
}
`;

const FRAGMENT = /* glsl */ `
uniform sampler2D uPuff;
uniform vec3 uCloudSunDir;
uniform vec3 uCloudSun; // key light (sun or moon) colour × intensity at cloud height
uniform vec3 uAmbTop;
uniform vec3 uAmbBottom;
uniform vec4 uCloudParams; // x albedo, y silver lining, z night factor, w 1/shadow length (1/m)
varying vec2 vUv;
varying vec4 vShade;
varying vec3 vWorld;
varying float vBase;
varying vec2 vRot;
varying float vFade;
varying float vOuter;
varying float vRadius;
varying vec4 vCloud;
varying float vCloudH;
#include <common>
#include <logdepthbuf_pars_fragment>
#include <env_fog_pars>
void main() {
	#include <logdepthbuf_fragment>
	vec4 tex = texture2D( uPuff, vUv );
	float alpha = tex.a * vFade;
	// flat cumulus bases
	alpha *= smoothstep( vBase - 10.0, vBase + 80.0, vWorld.y );
	if ( alpha < 0.004 ) discard;
	vec3 V = normalize( cameraPosition - vWorld );
	// sprite detail normal
	vec2 nxy = tex.rg * 2.0 - 1.0;
	nxy = vec2( vRot.x * nxy.x - vRot.y * nxy.y, vRot.y * nxy.x + vRot.x * nxy.y );
	vec3 nV = vec3( nxy, sqrt( max( 0.0, 1.0 - dot( nxy, nxy ) ) ) );
	vec3 nSprite = normalize( ( vec4( nV, 0.0 ) * viewMatrix ).xyz );
	// lighting proxy: the whole cloud as a soft ellipsoid — one smooth terminator and one smooth
	// self-shadow across all of its puffs (no per-puff "balls")
	vec3 psurf = vWorld + V * ( tex.b * vRadius * 0.35 );
	vec3 radii = vec3( vCloud.w, vCloudH, vCloud.w );
	vec3 q = ( psurf - vCloud.xyz ) / radii;
	vec3 nE = normalize( q / radii );
	vec3 nW = normalize( nE * 1.5 + nSprite * 0.28 );
	vec3 dq = uCloudSunDir / radii;
	float qa = dot( dq, dq );
	float qb = dot( q, dq );
	float qc = dot( q, q ) - 1.0;
	float disc = qb * qb - qa * qc;
	float pathLen = 0.0;
	if ( disc > 0.0 ) {
		float sq = sqrt( disc );
		float tEnter = ( -qb - sq ) / qa;
		float tExit = ( -qb + sq ) / qa;
		pathLen = max( tExit - max( tEnter, 0.0 ), 0.0 );
	}
	float sunVis = mix( 0.1, 1.0, exp( -pathLen * uCloudParams.w ) );
	float ndl = dot( nW, uCloudSunDir );
	float lambert = clamp( ndl * 0.55 + 0.45, 0.0, 1.0 );
	float direct = lambert * lambert * sunVis;
	float depthIn = clamp( 1.0 - length( q ), 0.0, 1.0 );
	float ao = mix( 1.0, 0.62, depthIn ) * mix( 0.72, 1.0, clamp( q.y * 0.6 + 0.55, 0.0, 1.0 ) );
	// silver lining: forward scattering through the thin outer edges (looking toward the sun)
	float cosT = dot( -V, uCloudSunDir );
	float hg = 0.64 / pow( 1.36 - 1.2 * cosT, 1.5 );
	float thin = 1.0 - tex.b;
	float silver = uCloudParams.y * hg * thin * thin * vOuter * mix( 0.3, 1.0, sunVis ) * 0.45;
	// light diffused through the cloud body (multiple scattering keeps shadow sides grey, not
	// black); it has lost most of the sun's tint — lavender-grey at sunset instead of brown
	float sunLum = dot( uCloudSun, vec3( 0.2126, 0.7152, 0.0722 ) );
	vec3 through = mix( uCloudSun, vec3( sunLum ) * normalize( uAmbTop + vec3( 0.02 ) ) * 1.6, 0.75 ) * 0.16 * mix( 0.5, 1.0, sunVis );
	vec3 amb = mix( uAmbBottom, uAmbTop, clamp( nW.y * 0.45 + 0.5, 0.0, 1.0 ) ) * ao;
	// radiance of a bright, thick cloud: albedo/π of the irradiance (sun + sky + bounce)
	vec3 col = ( uCloudSun * ( direct + silver ) + through + amb ) * ( uCloudParams.x * 0.3183 );
	col = envFogApply( col, vWorld - cameraPosition, 0.0 );
	gl_FragColor = vec4( col, alpha );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}
`;

function smooth(a, b, x) {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
}

/**
 * @param {object} fogUniforms shared env fog uniforms (incl. uEnvNoise whose ALPHA we paint)
 * @param {{data:Uint8Array,size:number,texture:THREE.DataTexture}} noise the shared RGBA noise
 */
export function createClouds(fogUniforms, noise, { quality = 'high' } = {}) {
  const rand = rng(4242);
  // --- cloud slots (static)
  const slots = [];
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      const cell = CLOUD_TILE / GRID;
      slots.push({
        x: (i + 0.15 + rand() * 0.7) * cell - CLOUD_TILE / 2,
        z: (j + 0.15 + rand() * 0.7) * cell - CLOUD_TILE / 2,
        threshold: 0.03 + rand() * 0.97, // coverage at which this cloud appears (0 = clear sky)
        size: 0.75 + rand() * 0.5,
        tall: rand(),
        seed: Math.floor(rand() * 1e9),
        base: 1250 + rand() * 300,
        puffs: null, // generated for the current coverage band
        presence: 0,
      });
    }
  }

  let budget = BUDGET[quality] ?? 1800;
  const maxInstances = BUDGET.high;
  const puffTex = createPuffTexture(128);

  // --- instanced geometry
  const base = new THREE.PlaneGeometry(2, 2);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index;
  geo.setAttribute('position', base.getAttribute('position'));
  const aPos = new THREE.InstancedBufferAttribute(new Float32Array(maxInstances * 3), 3);
  const aShade = new THREE.InstancedBufferAttribute(new Float32Array(maxInstances * 4), 4);
  const aExtra = new THREE.InstancedBufferAttribute(new Float32Array(maxInstances * 4), 4);
  const aShape = new THREE.InstancedBufferAttribute(new Float32Array(maxInstances * 4), 4);
  const aCloud = new THREE.InstancedBufferAttribute(new Float32Array(maxInstances * 4), 4);
  for (const a of [aPos, aShade, aExtra, aShape, aCloud]) a.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aPos', aPos);
  geo.setAttribute('aShade', aShade);
  geo.setAttribute('aExtra', aExtra);
  geo.setAttribute('aShape', aShape);
  geo.setAttribute('aCloud', aCloud);
  geo.instanceCount = 0;

  const uniforms = {
    ...fogUniforms,
    uPuff: { value: puffTex },
    uCloudSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uCloudSun: { value: new THREE.Color(3, 3, 3) },
    uAmbTop: { value: new THREE.Color(0.5, 0.6, 0.8) },
    uAmbBottom: { value: new THREE.Color(0.3, 0.3, 0.3) },
    uCloudParams: { value: new THREE.Vector4(0.92, 1, 0, 1 / 380) },
  };
  const material = new THREE.ShaderMaterial({
    name: 'env.clouds',
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: false,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'env.clouds';
  mesh.frustumCulled = false;
  mesh.renderOrder = -1; // before other transparent objects (they are nearer than the clouds)
  mesh.matrixAutoUpdate = false;

  // --- state
  let coverage = -1;
  let drawnCoverage = -1;
  const drift = { x: 0, z: 0 };
  const sunDir = new THREE.Vector3(0, 1, 0);
  const lastSun = new THREE.Vector3(0, -2, 0);
  const lastCam = new THREE.Vector3(1e9, 0, 0);
  let lastDriftX = 0;
  let lastDriftZ = 0;
  let sinceSort = 0;
  let coverageDirty = true;
  let mapTimer = 0;
  const keys = new Float64Array(maxInstances);
  const order = new Uint32Array(maxInstances);

  function cloudShape(slot, cov) {
    // bigger, flatter and more numerous clouds as coverage rises (cumulus → stratocumulus)
    const strato = smooth(0.5, 0.95, cov);
    const width = (1000 + 1500 * slot.size * (0.45 + cov)) * (1 + strato * 0.8);
    const height = (350 + 1000 * slot.tall * slot.tall * (1 - 0.45 * cov)) * (1 - strato * 0.5) + 100;
    return { width, height, strato };
  }

  function buildPuffs(slot, cov, maxPuffs) {
    const r = rng(slot.seed);
    const { width, height, strato } = cloudShape(slot, cov);
    const R = width / 2;
    const n = Math.max(8, Math.min(maxPuffs, Math.round((width / 85) * (1.4 + strato))));
    const puffs = [];
    // 1) the base: wide, thin puffs sitting on the condensation level (the flat, darker bottom)
    const nBase = Math.max(3, Math.round(n * 0.22));
    for (let k = 0; k < nBase; k++) {
      const a = (k / nBase) * Math.PI * 2 + r() * 0.8;
      const d = R * (0.05 + 0.38 * Math.sqrt(r()));
      const radius = width * (0.1 + 0.05 * r()) + 50;
      puffs.push({ x: Math.cos(a) * d, y: slot.base + radius * 0.4, z: Math.sin(a) * d * (1 - 0.2 * strato), radius, hf: 0.04 * r(), stretch: 1.3, squash: 0.65, outer: 0 });
    }
    // 2) the body: a dome of cauliflower puffs, tallest in the middle
    for (let k = nBase; k < n; k++) {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * R * 0.85;
      const prof = Math.pow(Math.max(0, 1 - (d / R) ** 2), 0.7);
      const hf = Math.min(1, (0.15 + 0.85 * Math.pow(r(), 0.8)) * prof);
      const big = r() < 0.3;
      const radius = width * (big ? 0.12 + 0.06 * r() : 0.055 + 0.05 * r()) * (1 - 0.1 * hf) + 45;
      puffs.push({ x: Math.cos(a) * d, y: slot.base + radius * 0.6 + hf * height, z: Math.sin(a) * d * (1 - 0.2 * strato), radius, hf, stretch: 1, squash: 1, outer: 0 });
    }
    // outer-ness (for the silver lining): distance from the cloud's centre of mass, normalised
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (const p of puffs) {
      cx += p.x;
      cy += p.y;
      cz += p.z;
    }
    cx /= puffs.length;
    cy /= puffs.length;
    cz /= puffs.length;
    let maxD = 1;
    for (const p of puffs) maxD = Math.max(maxD, Math.hypot(p.x - cx, (p.y - cy) * 1.4, p.z - cz) + p.radius);
    for (const p of puffs) p.outer = Math.min(1, (Math.hypot(p.x - cx, (p.y - cy) * 1.4, p.z - cz) + p.radius) / maxD) ** 2;
    // lighting proxy ellipsoid: centre low in the cloud so the flat base sits well inside it
    let rMax = 1;
    let yTop = slot.base;
    for (const p of puffs) {
      rMax = Math.max(rMax, Math.hypot(p.x - cx, p.z - cz) + p.radius * 0.7 * p.stretch);
      yTop = Math.max(yTop, p.y + p.radius * 0.7 * p.squash);
    }
    const halfH = (yTop - slot.base) * 0.62;
    puffs.proxy = { x: cx, y: yTop - halfH * 1.05, z: cz, r: rMax * 0.95, h: halfH };
    return puffs;
  }

  function shadePuffs(puffs) {
    // self-shadowing toward the sun: overlap of other puffs along the sun ray
    const sx = sunDir.x;
    const sy = sunDir.y;
    const sz = sunDir.z;
    let top = -Infinity;
    let bot = Infinity;
    for (const p of puffs) {
      top = Math.max(top, p.y + p.radius);
      bot = Math.min(bot, p.y - p.radius);
    }
    for (const p of puffs) {
      let od = 0;
      for (const q of puffs) {
        if (q === p) continue;
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const dz = q.z - p.z;
        const t = dx * sx + dy * sy + dz * sz;
        if (t <= 0) continue;
        const d2 = dx * dx + dy * dy + dz * dz - t * t;
        const r2 = q.radius * q.radius;
        if (d2 < r2) od += (1 - d2 / r2) * q.radius * 2;
      }
      p.od = od;
      const hrel = (p.y - bot) / Math.max(top - bot, 1);
      p.ao = 0.55 + 0.45 * Math.min(1, hrel * 1.3);
    }
    // smooth the discrete overlap estimate with a whole-cloud gradient toward the sun, so
    // neighbouring puffs don't flip between lit and shadowed
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (const p of puffs) {
      cx += p.x;
      cy += p.y;
      cz += p.z;
    }
    cx /= puffs.length;
    cy /= puffs.length;
    cz /= puffs.length;
    const ext = Math.max(top - bot, 300);
    for (const p of puffs) {
      const toward = ((p.x - cx) * sx + (p.y - cy) * sy + (p.z - cz) * sz) / ext; // −0.5 … 0.5
      const byPos = Math.min(1, Math.max(0, 0.55 + toward * 1.2));
      const byOverlap = Math.exp(-p.od * 0.001);
      p.vis = 0.1 + 0.9 * (0.35 * byOverlap + 0.65 * byPos);
    }
  }

  /** Paints cloud footprints into the ALPHA channel of the shared noise texture. */
  function paintCoverage() {
    const S = noise.size;
    const data = noise.data;
    for (let i = 3; i < data.length; i += 4) data[i] = 0;
    const cellM = CLOUD_TILE / S;
    for (const slot of slots) {
      if (slot.presence <= 0.01 || !slot.puffs) continue;
      for (const p of slot.puffs) {
        const cx = (slot.x + p.x + CLOUD_TILE / 2) / cellM;
        const cz = (slot.z + p.z + CLOUD_TILE / 2) / cellM;
        const rr = (p.radius * 0.9 * p.stretch) / cellM;
        const val = slot.presence * (0.45 + 0.55 * Math.min(1, p.radius / 400));
        const r0 = Math.ceil(rr);
        for (let dj = -r0; dj <= r0; dj++) {
          for (let di = -r0; di <= r0; di++) {
            const d = Math.hypot(di, dj) / rr;
            if (d >= 1) continue;
            const ii = (((Math.round(cx) + di) % S) + S) % S;
            const jj = (((Math.round(cz) + dj) % S) + S) % S;
            const o = (jj * S + ii) * 4 + 3;
            data[o] = Math.min(255, data[o] + (1 - d * d) * val * 170);
          }
        }
      }
    }
    noise.texture.needsUpdate = true;
  }

  let genCoverage = -1;
  function refreshClouds(cov) {
    // shapes only change with the coverage band; presence (fade in/out) follows continuously
    const regen = Math.abs(cov - genCoverage) > 0.05 || genCoverage < 0;
    let nActive = 0;
    for (const s of slots) if (s.threshold < cov + 0.03) nActive++;
    const per = Math.max(7, Math.floor(budget / Math.max(nActive, 1)));
    for (const s of slots) {
      const target = cov <= 0.005 ? 0 : smooth(s.threshold - 0.04, s.threshold + 0.02, cov);
      s.presence = target;
      if (target > 0.001) {
        if (regen || !s.puffs) {
          s.puffs = buildPuffs(s, cov, Math.min(per, 56));
          shadePuffs(s.puffs);
        }
      } else {
        s.puffs = null;
      }
    }
    if (regen) genCoverage = cov;
    lastSun.copy(sunDir);
    coverageDirty = true;
  }

  const wrap = (v, c) => v - Math.round((v - c) / CLOUD_TILE) * CLOUD_TILE;
  // per-instance scratch (no allocations while flying)
  const iPx = new Float32Array(maxInstances);
  const iPy = new Float32Array(maxInstances);
  const iPz = new Float32Array(maxInstances);
  const iSlot = new Uint16Array(maxInstances);
  const iPuff = new Uint16Array(maxInstances);
  const byKey = (a, b) => keys[a] - keys[b];

  function rebuildInstances(camera) {
    const cx = camera.position.x;
    const cy = camera.position.y;
    const cz = camera.position.z;
    let n = 0;
    for (let si = 0; si < slots.length && n < budget; si++) {
      const s = slots[si];
      if (!s.puffs || s.presence <= 0.001) continue;
      // nearest periodic image of this cloud (clouds drift with the wind)
      const wx = wrap(s.x + drift.x, cx);
      const wz = wrap(s.z + drift.z, cz);
      if (Math.hypot(wx - cx, wz - cz) > 36000) continue;
      for (let pi = 0; pi < s.puffs.length && n < budget; pi++) {
        const p = s.puffs[pi];
        const px = wx + p.x;
        const pz = wz + p.z;
        const dx = px - cx;
        const dy = p.y - cy;
        const dz = pz - cz;
        keys[n] = -(dx * dx + dy * dy + dz * dz); // far first
        order[n] = n;
        iPx[n] = px;
        iPy[n] = p.y;
        iPz[n] = pz;
        iSlot[n] = si;
        iPuff[n] = pi;
        n++;
      }
    }
    const idx = order.subarray(0, n).sort(byKey);
    const P = aPos.array;
    const Sh = aShade.array;
    const E = aExtra.array;
    const Sp = aShape.array;
    const Cl = aCloud.array;
    for (let k = 0; k < n; k++) {
      const i = idx[k];
      const sl = slots[iSlot[i]];
      const p = sl.puffs[iPuff[i]];
      P[k * 3] = iPx[i];
      P[k * 3 + 1] = iPy[i];
      P[k * 3 + 2] = iPz[i];
      Sh[k * 4] = p.vis;
      Sh[k * 4 + 1] = p.ao;
      Sh[k * 4 + 2] = p.hf;
      Sh[k * 4 + 3] = sl.presence;
      E[k * 4] = sl.base;
      // sprites stay roughly upright so the cauliflower tops point up
      E[k * 4 + 1] = p.stretch > 1 ? 0 : (((sl.seed >>> 3) + iPuff[i] * 7) % 100) / 100 - 0.5;
      E[k * 4 + 2] = (sl.seed + iPuff[i]) % 4;
      E[k * 4 + 3] = p.radius;
      Sp[k * 4] = p.stretch;
      Sp[k * 4 + 1] = p.squash;
      Sp[k * 4 + 2] = p.outer;
      const px = sl.puffs.proxy;
      Sp[k * 4 + 3] = px.h;
      // proxy centre in world space: same periodic image offset as the puff
      Cl[k * 4] = iPx[i] - p.x + px.x;
      Cl[k * 4 + 1] = px.y;
      Cl[k * 4 + 2] = iPz[i] - p.z + px.z;
      Cl[k * 4 + 3] = px.r;
    }
    geo.instanceCount = n;
    for (const [a, w] of [
      [aPos, 3],
      [aShade, 4],
      [aExtra, 4],
      [aShape, 4],
      [aCloud, 4],
    ]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, Math.max(n * w, 1));
      a.needsUpdate = true;
    }
    lastCam.copy(camera.position);
    lastDriftX = drift.x;
    lastDriftZ = drift.z;
    sinceSort = 0;
  }

  return {
    mesh,
    uniforms,
    drift,
    get coverage() {
      return coverage;
    },
    get instanceCount() {
      return geo.instanceCount;
    },
    /** Debug: the cloud slots (with their puffs) of the current coverage. */
    get slots() {
      return slots;
    },
    setQuality(q) {
      budget = BUDGET[q] ?? 1800;
      genCoverage = -1;
      coverage = -1;
    },
    /** Key-light direction for lighting (re-shades puffs when it moved more than ~2°). */
    setSun(dir) {
      sunDir.set(dir.x, Math.max(dir.y, -0.2), dir.z).normalize();
      uniforms.uCloudSunDir.value.copy(sunDir);
      if (sunDir.dot(lastSun) < 0.9994) {
        for (const s of slots) if (s.puffs) shadePuffs(s.puffs);
        lastSun.copy(sunDir);
        drawnCoverage = -1; // force instance rewrite
      }
    },
    /**
     * @param {number} dt
     * @param {THREE.Camera} camera
     * @param {number} cov  coverage 0..1 (already smoothed)
     * @param {{x:number,z:number}} wind  m/s at cloud height (toward)
     */
    update(dt, camera, cov, wind) {
      drift.x = (drift.x + wind.x * dt) % CLOUD_TILE;
      drift.z = (drift.z + wind.z * dt) % CLOUD_TILE;
      sinceSort += dt;
      if (Math.abs(cov - coverage) > 0.004 || coverage < 0) {
        coverage = cov;
        refreshClouds(cov);
      }
      mapTimer -= dt;
      if (coverageDirty && (mapTimer <= 0 || dt === 0)) {
        paintCoverage();
        coverageDirty = false;
        mapTimer = 0.25;
      }
      const moved = camera.position.distanceToSquared(lastCam) > 150 * 150;
      const drifted = Math.hypot(drift.x - lastDriftX, drift.z - lastDriftZ) > 60;
      if (drawnCoverage !== coverage || moved || drifted || (sinceSort > 1 && camera.position.distanceToSquared(lastCam) > 1)) {
        rebuildInstances(camera);
        drawnCoverage = coverage;
      }
      mesh.visible = geo.instanceCount > 0;
    },
    /**
     * Cloud extinction coefficient (1/m) at a world point (CPU; 0 outside clouds). Uses each
     * cloud's lighting-proxy ellipsoid, so flying between puffs of one cloud is still "in cloud"
     * (visibility inside a cumulus ≈ 100 m).
     */
    densityAt(x, y, z) {
      if (y < 900 || y > 4500) return 0;
      let sigma = 0;
      for (const s of slots) {
        if (!s.puffs || s.presence <= 0.01 || y < s.base - 5) continue;
        const px = s.puffs.proxy;
        const wx = wrap(s.x + drift.x + px.x, x);
        const wz = wrap(s.z + drift.z + px.z, z);
        const qx = (x - wx) / px.r;
        const qy = (y - px.y) / px.h;
        const qz = (z - wz) / px.r;
        const q = Math.sqrt(qx * qx + qy * qy + qz * qz);
        if (q < 1) sigma += 0.04 * s.presence * smooth(1, 0.55, q);
      }
      return Math.min(sigma, 0.06);
    },
    dispose() {
      geo.dispose();
      base.dispose();
      material.dispose();
      puffTex.dispose();
    },
  };
}
