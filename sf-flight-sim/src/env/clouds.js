// Scattered cumulus / stratocumulus at ~1200–2100 m: soft lit billboard puffs in ONE instanced draw.
// Clusters live on a 60 km toroidal tile that wraps around the camera and drifts with the wind.
// Instances are re-sorted back-to-front a few times per second (cheap, ~2k puffs).
import * as THREE from 'three';
import { fogUniforms } from './fog.js';
import { rng, tileableFbm, normalize01 } from './noise.js';

const TILE = 60000;
const N_CLUSTERS = 190;

function buildPuffAtlas() {
  const S = 128; // per variant
  const A = S * 2;
  const data = new Uint8Array(A * A * 4);
  const big = normalize01(tileableFbm(A, { baseCells: 6, octaves: 5, gain: 0.55, seed: 21, warp: 0.25 }));
  const fine = normalize01(tileableFbm(A, { baseCells: 16, octaves: 3, gain: 0.5, seed: 29 }));
  for (let v = 0; v < 4; v++) {
    const ox = (v % 2) * S;
    const oy = Math.floor(v / 2) * S;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const u = (x + 0.5) / S - 0.5;
        const w = (y + 0.5) / S - 0.5;
        const r = Math.hypot(u, w) * 2; // 0 centre .. 1 edge
        const gi = (oy + y) * A + ox + x;
        const n = big[gi] * 0.8 + fine[gi] * 0.2;
        // soft dome, eroded more toward the rim (wispy edges, dense core)
        let d = 1 - r * r - (1 - n) * 0.62 * (0.25 + r);
        d *= Math.min(1, Math.max(0, (0.97 - r) / 0.25)); // guarantee zero at the quad edge
        const t = Math.min(1, Math.max(0, d / 0.5));
        const a = t * t * (3 - 2 * t);
        const i = gi * 4;
        data[i] = Math.round(a * 255);
        data[i + 1] = Math.round(Math.min(1, Math.max(0, d * 1.4)) * 255);
        data[i + 2] = 0;
        data[i + 3] = 255;
      }
    }
  }
  const tex = new THREE.DataTexture(data, A, A, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

const VERT = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
attribute vec4 iA; // x, base, z, dy
attribute vec4 iB; // size, heightFrac, rank, rot(fract) + variant(int)
attribute vec4 iC; // offset direction from cluster centre (xyz), unused
uniform vec2 uDrift;
uniform float uFlatten;
uniform float uCoverage;
varying vec2 vUv;
varying float vAlpha;
varying float vHF;
varying vec3 vOff;
varying vec3 vWorld;
varying float vVariant;
varying vec2 vRot;
varying float vWorldY;
varying float vBase;
void main() {
	float dy = iA.w * ( 1.0 - 0.6 * uFlatten );
	vec3 center = vec3( iA.x + uDrift.x, iA.y + dy, iA.z + uDrift.y );
	float size = iB.x * ( 1.0 + 0.45 * uFlatten );
	float rot = fract( iB.w ) * 6.2831853;
	vRot = vec2( cos( rot ), sin( rot ) );
	vec2 c = position.xy;
	vec2 cr = vec2( vRot.x * c.x - vRot.y * c.y, vRot.y * c.x + vRot.x * c.y );
	vec4 mvPosition = viewMatrix * vec4( center, 1.0 );
	float d = length( mvPosition.xyz );
	mvPosition.xy += cr * size;
	gl_Position = projectionMatrix * mvPosition;
	vWorld = center;
	// world height of this corner (camera right/up axes are the view-matrix rows)
	vec3 camRight = vec3( viewMatrix[ 0 ][ 0 ], viewMatrix[ 1 ][ 0 ], viewMatrix[ 2 ][ 0 ] );
	vec3 camUp = vec3( viewMatrix[ 0 ][ 1 ], viewMatrix[ 1 ][ 1 ], viewMatrix[ 2 ][ 1 ] );
	vWorldY = center.y + ( camRight.y * cr.x + camUp.y * cr.y ) * size;
	vBase = iA.y;
	float nearFade = smoothstep( size * 0.18, size * 0.85, d );
	float farFade = 1.0 - smoothstep( 0.36 * ${TILE.toFixed(1)}, 0.47 * ${TILE.toFixed(1)}, length( center.xz - cameraPosition.xz ) );
	float covFade = clamp( ( uCoverage - iB.z ) / 0.04, 0.0, 1.0 );
	vAlpha = nearFade * farFade * covFade;
	vUv = position.xy + 0.5;
	vHF = iB.y;
	vOff = iC.xyz;
	vVariant = floor( iB.w );
	#include <logdepthbuf_vertex>
	#include <fog_vertex>
}
`;

const FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
#include <fog_pars_fragment>
uniform sampler2D uPuff;
uniform vec3 uSunDir;
uniform vec3 uSunIrr;
uniform vec3 uAmb;
uniform vec3 uGround;
uniform vec3 uCityGlow;
uniform float uOpacity;
varying vec2 vUv;
varying float vAlpha;
varying float vHF;
varying vec3 vOff;
varying vec3 vWorld;
varying float vVariant;
varying vec2 vRot;
varying float vWorldY;
varying float vBase;
void main() {
	vec2 cell = vec2( mod( vVariant, 2.0 ), floor( vVariant * 0.5 ) );
	vec4 tx = texture( uPuff, ( vUv + cell ) * 0.5 );
	// flat cumulus bases
	float baseCut = smoothstep( vBase - 25.0, vBase + 70.0, vWorldY );
	float a = tx.r * vAlpha * uOpacity * baseCut;
	if ( a < 0.008 ) discard;
	// rounded pseudo-normal (billboard sphere) in world space, blended with the puff's place in the cloud
	vec2 c = vUv * 2.0 - 1.0;
	vec2 cr = vec2( vRot.x * c.x - vRot.y * c.y, vRot.y * c.x + vRot.x * c.y );
	vec3 nV = normalize( vec3( cr, sqrt( max( 0.0, 1.0 - dot( c, c ) ) ) + 0.25 ) );
	vec3 nW = ( vec4( nV, 0.0 ) * viewMatrix ).xyz;
	vec3 n = normalize( nW * 0.7 + vOff * 0.9 + vec3( 0.0, 0.25, 0.0 ) );
	float ndl = dot( n, uSunDir );
	float wrap = clamp( ( ndl + 0.5 ) / 1.5, 0.0, 1.0 );
	vec3 V = normalize( cameraPosition - vWorld );
	float cosVS = max( dot( -V, uSunDir ), 0.0 );
	float thin = 1.0 - tx.g;
	float silver = pow( cosVS, 14.0 ) * thin * thin * 2.2 + pow( cosVS, 4.0 ) * 0.35;
	float thick = mix( 0.55, 1.0, vHF ) * mix( 0.75, 1.05, tx.g );
	float shadowSide = 1.0 - wrap;
	vec3 col = uSunIrr * ( 0.06 + 0.3 * wrap * thick + 0.04 * thin + silver * 0.2 )
		+ uAmb * ( 1.0 + 0.8 * vHF ) * ( 1.0 - 0.25 * shadowSide * ( 1.0 - vHF ) )
		+ uGround * ( 1.0 - vHF ) * 0.35
		+ uCityGlow * ( 1.0 - vHF ) * ( 1.0 - wrap * 0.5 );
	gl_FragColor = vec4( col, a );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <logdepthbuf_fragment>
}
`;

export function createClouds() {
  const r = rng(90210);
  // --- cluster/puff generation (static)
  const puffs = [];
  for (let c = 0; c < N_CLUSTERS; c++) {
    const cx = r() * TILE;
    const cz = r() * TILE;
    const base = 1250 + r() * 380;
    const W = 380 + Math.pow(r(), 1.6) * 1500;
    const Hc = W * (0.3 + 0.35 * r());
    const rank = r();
    const count = Math.max(5, Math.min(18, Math.round(W / 105)));
    for (let k = 0; k < count; k++) {
      const hf = Math.pow(r(), 1.5);
      const ang = r() * Math.PI * 2;
      const rad = Math.sqrt(r()) * (W / 2) * (1 - 0.55 * hf);
      const ox = Math.cos(ang) * rad;
      const oz = Math.sin(ang) * rad * 0.8;
      const oy = hf * Hc;
      const size = W * (0.34 + 0.22 * r()) * (1 - 0.35 * hf) + 90;
      const len = Math.hypot(ox, oy - Hc * 0.35, oz) || 1;
      puffs.push({
        x: cx + ox,
        z: cz + oz,
        base,
        dy: oy,
        size,
        hf: Math.min(1, oy / Math.max(Hc, 1) * 0.8 + 0.2 * r()),
        rank,
        rot: r() * 0.999 + Math.floor(r() * 4),
        dx: ox / len,
        dyn: (oy - Hc * 0.35) / len,
        dz: oz / len,
      });
    }
  }
  const P = puffs.length;

  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const aA = new THREE.InstancedBufferAttribute(new Float32Array(P * 4), 4);
  const aB = new THREE.InstancedBufferAttribute(new Float32Array(P * 4), 4);
  const aC = new THREE.InstancedBufferAttribute(new Float32Array(P * 4), 4);
  aA.setUsage(THREE.DynamicDrawUsage);
  aB.setUsage(THREE.DynamicDrawUsage);
  aC.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('iA', aA);
  geo.setAttribute('iB', aB);
  geo.setAttribute('iC', aC);
  geo.instanceCount = 0;

  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    ...fogUniforms,
    uPuff: { value: buildPuffAtlas() },
    uDrift: { value: new THREE.Vector2() },
    uFlatten: { value: 0 },
    uCoverage: { value: 0 },
    uOpacity: { value: 1 },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunIrr: { value: new THREE.Color(1, 1, 1) },
    uAmb: { value: new THREE.Color(0.1, 0.1, 0.1) },
    uGround: { value: new THREE.Color(0.05, 0.05, 0.05) },
    uCityGlow: { value: new THREE.Color(0, 0, 0) },
  };
  const material = new THREE.ShaderMaterial({
    name: 'env:clouds',
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    fog: true,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'env:clouds';
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;

  // --- sorting
  const drift = new THREE.Vector2(); // accumulated wind drift (m)
  const driftAtSort = new THREE.Vector2();
  const order = new Uint32Array(P);
  const keys = new Float32Array(P);
  const wx = new Float32Array(P);
  const wz = new Float32Array(P);
  let lastSortPos = new THREE.Vector3(1e9, 0, 0);
  let sortTimer = 0;
  let lastCoverage = -1;

  function resort(cam, coverage) {
    let count = 0;
    const lim = coverage + 0.001;
    for (let i = 0; i < P; i++) {
      const p = puffs[i];
      if (p.rank > lim) continue;
      // wrap into [-TILE/2, TILE/2) around the camera
      let x = p.x + drift.x - cam.x;
      let z = p.z + drift.y - cam.z;
      x = x - Math.floor(x / TILE + 0.5) * TILE;
      z = z - Math.floor(z / TILE + 0.5) * TILE;
      const y = p.base + p.dy - cam.y;
      wx[i] = x + cam.x - drift.x;
      wz[i] = z + cam.z - drift.y;
      keys[i] = -(x * x + y * y + z * z);
      order[count++] = i;
    }
    const idx = Array.from(order.subarray(0, count));
    idx.sort((a, b) => keys[a] - keys[b]);
    const A = aA.array;
    const B = aB.array;
    const C = aC.array;
    for (let k = 0; k < count; k++) {
      const i = idx[k];
      const p = puffs[i];
      const o = k * 4;
      A[o] = wx[i] + drift.x;
      A[o + 1] = p.base;
      A[o + 2] = wz[i] + drift.y;
      A[o + 3] = p.dy;
      B[o] = p.size;
      B[o + 1] = p.hf;
      B[o + 2] = p.rank;
      B[o + 3] = p.rot;
      C[o] = p.dx;
      C[o + 1] = p.dyn;
      C[o + 2] = p.dz;
      C[o + 3] = 0;
    }
    aA.needsUpdate = true;
    aB.needsUpdate = true;
    aC.needsUpdate = true;
    geo.instanceCount = count;
    driftAtSort.copy(drift);
    lastSortPos.copy(cam);
    lastCoverage = coverage;
  }

  return {
    mesh,
    material,
    uniforms,
    puffCount: P,
    /**
     * @param {number} dt
     * @param {THREE.Vector3} cam camera world position
     * @param {{coverage:number, windX:number, windZ:number}} p wind in m/s (direction the air moves)
     */
    update(dt, cam, { coverage, windX, windZ }) {
      drift.x += windX * dt;
      drift.y += windZ * dt;
      uniforms.uCoverage.value = coverage;
      uniforms.uFlatten.value = Math.min(1, Math.max(0, (coverage - 0.55) / 0.4));
      mesh.visible = coverage > 0.005;
      sortTimer -= dt;
      const moved = cam.distanceToSquared(lastSortPos) > 120 * 120;
      if (moved || sortTimer <= 0 || Math.abs(coverage - lastCoverage) > 0.01) {
        resort(cam, Math.min(1, coverage + 0.04));
        sortTimer = 0.4;
      }
      uniforms.uDrift.value.set(drift.x - driftAtSort.x, drift.y - driftAtSort.y);
    },
    dispose() {
      geo.dispose();
      material.dispose();
      uniforms.uPuff.value.dispose();
    },
  };
}
