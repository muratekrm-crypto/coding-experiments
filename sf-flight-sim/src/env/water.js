// Sea surface: one huge plane at y = 0 that follows the camera (snapped to a 2 km grid; the waves are
// computed from world coordinates so they never swim). Procedural, tiling wave slopes (sum of
// integer-wavenumber sinusoids -> seamless), several octaves scrolled along the wind, Fresnel
// reflection of the shared sky LUT, GGX sun/moon glitter, depth-tinted body colour (deep blue Pacific,
// greener/greyer shallow Bay) from the terrain height texture, shoreline surf and whitecaps.
import * as THREE from 'three';
import { fogUniforms } from './fog.js';
import { SKY_LOOKUP_GLSL } from './sky.js';
import { rng } from './noise.js';

const WAVE_SIZE = 256;

/** Tileable wave texture: RG = surface slope (normalised, 0.5 = flat), B = height 0..1, A = 1. */
export function buildWaveTexture(size = WAVE_SIZE, seed = 11) {
  const r = rng(seed);
  const waves = [];
  for (let i = 0; i < 72; i++) {
    const k = Math.exp(Math.log(2) + r() * (Math.log(46) - Math.log(2))); // cycles per tile
    const ang = (r() + r() + r() - 1.5) * 1.05; // mostly travelling along +u
    let kx = Math.round(k * Math.cos(ang));
    const ky = Math.round(k * Math.sin(ang));
    if (kx === 0 && ky === 0) kx = 1;
    const kk = Math.hypot(kx, ky);
    waves.push({ kx, ky, a: Math.pow(kk, -1.45) * (0.6 + 0.8 * r()), ph: r() * Math.PI * 2 });
  }
  const n = size * size;
  const sx = new Float32Array(n);
  const sy = new Float32Array(n);
  const h = new Float32Array(n);
  const TAU = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      let hh = 0;
      let gx = 0;
      let gy = 0;
      for (let w = 0; w < waves.length; w++) {
        const wv = waves[w];
        const th = TAU * (wv.kx * u + wv.ky * v) + wv.ph;
        const s = Math.sin(th);
        const c = Math.cos(th);
        hh += wv.a * s;
        gx += wv.a * TAU * wv.kx * c;
        gy += wv.a * TAU * wv.ky * c;
      }
      const i = y * size + x;
      h[i] = hh;
      sx[i] = gx;
      sy[i] = gy;
    }
  }
  let smax = 0;
  let hmin = Infinity;
  let hmax = -Infinity;
  for (let i = 0; i < n; i++) {
    smax = Math.max(smax, Math.abs(sx[i]), Math.abs(sy[i]));
    hmin = Math.min(hmin, h[i]);
    hmax = Math.max(hmax, h[i]);
  }
  const data = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    data[i * 4] = Math.round((0.5 + (0.5 * sx[i]) / smax) * 255);
    data[i * 4 + 1] = Math.round((0.5 + (0.5 * sy[i]) / smax) * 255);
    data[i * 4 + 2] = Math.round(((h[i] - hmin) / (hmax - hmin)) * 255);
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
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
varying vec3 vWorld;
void main() {
	vec4 wp = modelMatrix * vec4( position, 1.0 );
	vWorld = wp.xyz;
	vec4 mvPosition = viewMatrix * wp;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <fog_vertex>
}
`;

const FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
#include <fog_pars_fragment>
${SKY_LOOKUP_GLSL}
uniform sampler2D uWave;
uniform float uTime;
uniform vec2 uWindDir;     // unit xz direction the wind blows toward
uniform float uWind;       // 0 calm .. 1 strong
uniform vec3 uLightDir;    // glitter light (sun, or moon at night)
uniform vec3 uLightIrr;    // its irradiance (linear)
uniform vec3 uSunDir;
uniform vec3 uSunIrr;
uniform vec3 uAmbient;     // average sky radiance
uniform sampler2D uDepthTex;
uniform vec4 uDepthXform;  // u = x*a + b ; v = z*c + d
uniform float uHasDepth;
uniform vec3 uCloudTint;
uniform float uCloudCover;
uniform vec3 uCityGlow;    // night: warm light from the shore reflected on the water
varying vec3 vWorld;

vec2 octave( vec2 q, float scale, float ang, float speed ) {
	float c = cos( ang );
	float s = sin( ang );
	vec2 r = vec2( c * q.x - s * q.y, s * q.x + c * q.y );
	vec2 sl = texture( uWave, r / scale + vec2( uTime * speed / scale, 0.0 ) ).rg * 2.0 - 1.0;
	return vec2( c * sl.x + s * sl.y, -s * sl.x + c * sl.y );
}

float bayMask( vec2 p ) {
	float a = smoothstep( -10500.0, -7800.0, p.x ) * ( 1.0 - smoothstep( 3000.0, 6000.0, p.y ) );
	float b = smoothstep( 1500.0, 4500.0, p.x );
	return clamp( max( a, b ), 0.0, 1.0 );
}

void main() {
	vec3 toCam = cameraPosition - vWorld;
	float dist = length( toCam );
	vec3 V = toCam / dist;
	vec2 p = vWorld.xz;
	vec2 wd = uWindDir;
	vec2 wp = vec2( -wd.y, wd.x );
	vec2 q = vec2( dot( p, wd ), dot( p, wp ) );

	// --- wave slopes (wind frame)
	vec2 g = octave( q, 310.0, 0.35, 5.5 ) * 1.0;
	g += octave( q, 97.0, -0.3, 3.4 ) * 0.85;
	g += octave( q, 29.0, 0.55, 2.0 ) * 0.7;
	#if WATER_Q > 0
		g += octave( q, 8.3, -0.65, 1.05 ) * 0.55 * ( 1.0 - smoothstep( 400.0, 2500.0, dist ) );
	#endif
	#if WATER_Q > 1
		g += octave( q, 2.3, 0.15, 0.55 ) * 0.4 * ( 1.0 - smoothstep( 60.0, 400.0, dist ) );
	#endif
	// large-scale modulation: gusty patches, breaks tiling
	float m1 = texture( uWave, p / 4300.0 + vec2( 0.37, 0.11 ) ).b;
	float m2 = texture( uWave, p / 1730.0 + vec2( uTime * 0.0012, 0.61 ) ).b;
	float amp = ( 0.55 + 0.9 * m1 ) * ( 0.75 + 0.5 * m2 ) * mix( 0.05, 0.16, uWind );
	g *= amp;
	vec2 gw = g.x * wd + g.y * wp; // world-space gradient (dh/dx, dh/dz)
	vec3 N = normalize( vec3( -gw.x, 1.0, -gw.y ) );

	float NdotV = max( dot( N, V ), 1e-3 );
	float fp = length( fwidth( p ) ); // metres per pixel
	float alpha = clamp( 0.03 + 0.055 * log2( 1.0 + fp ) + 0.03 * uWind, 0.03, 0.5 );

	// --- reflection
	vec3 R = reflect( -V, N );
	R.y = abs( R.y );
	vec3 refl = skyLookup( R );
	float cloudAmt = smoothstep( 0.35, 1.0, uCloudCover ) * 0.75 * smoothstep( 0.0, 0.25, R.y );
	refl = mix( refl, uCloudTint, cloudAmt );
	float F = 0.02 + 0.98 * pow( 1.0 - NdotV, 5.0 );

	// --- glitter (GGX)
	vec3 L = uLightDir;
	vec3 H = normalize( L + V );
	float NdotL = max( dot( N, L ), 0.0 );
	float NdotH = max( dot( N, H ), 0.0 );
	float VdotH = max( dot( V, H ), 0.0 );
	float a2 = alpha * alpha;
	float dd = NdotH * NdotH * ( a2 - 1.0 ) + 1.0;
	float D = a2 / ( PI * dd * dd );
	float vis = 0.5 / ( NdotL * sqrt( NdotV * NdotV * ( 1.0 - a2 ) + a2 ) + NdotV * sqrt( NdotL * NdotL * ( 1.0 - a2 ) + a2 ) + 1e-5 );
	float Fs = 0.02 + 0.98 * pow( 1.0 - VdotH, 5.0 );
	vec3 spec = min( D * vis * Fs, 400.0 ) * NdotL * uLightIrr * ( 1.0 - cloudAmt * 0.8 );

	// --- water body (upwelling light)
	float depth = 40.0;
	if ( uHasDepth > 0.5 ) {
		vec2 uvd = vec2( p.x * uDepthXform.x + uDepthXform.y, p.y * uDepthXform.z + uDepthXform.w );
		if ( all( greaterThan( uvd, vec2( 0.0 ) ) ) && all( lessThan( uvd, vec2( 1.0 ) ) ) ) {
			depth = max( -texture( uDepthTex, uvd ).r, 0.0 );
		}
	}
	float bay = bayMask( p );
	vec3 deepC = mix( vec3( 0.0045, 0.020, 0.042 ), vec3( 0.014, 0.034, 0.034 ), bay );
	vec3 shallowC = mix( vec3( 0.020, 0.060, 0.066 ), vec3( 0.040, 0.058, 0.046 ), bay );
	vec3 albedo = mix( shallowC, deepC, smoothstep( 0.5, 16.0, depth ) );
	vec3 Ein = uSunIrr * max( uSunDir.y, 0.0 ) + PI * uAmbient;
	vec3 body = albedo * Ein / PI * 2.2;
	// wave translucency toward a low sun
	float sss = pow( max( dot( -V.xz, uSunDir.xz ), 0.0 ), 3.0 ) * max( gw.x * uSunDir.x + gw.y * uSunDir.z, 0.0 ) * 2.0;
	body += vec3( 0.02, 0.07, 0.06 ) * sss * uSunIrr;

	// --- foam: shoreline surf + wind whitecaps
	float foam = 0.0;
	#if WATER_Q > 0
		if ( uHasDepth > 0.5 ) {
			float surfDepth = mix( 5.0, 1.8, bay );
			float shore = smoothstep( surfDepth, 0.15, depth ) * smoothstep( 0.0, 0.25, depth );
			float nz = texture( uWave, p / 41.0 ).b;
			float bands = smoothstep( 0.55, 0.95, 0.5 + 0.5 * sin( depth * mix( 2.2, 3.5, bay ) - uTime * 0.9 + nz * 6.0 ) );
			foam = shore * mix( 0.35, 1.0, bands ) * ( 1.0 - smoothstep( 300.0, 5000.0, dist ) * 0.6 );
		}
		float crest = texture( uWave, q / 29.0 + vec2( uTime * 2.0 / 29.0, 0.0 ) ).b;
		foam = max( foam, smoothstep( 0.86, 0.97, crest ) * smoothstep( 0.45, 1.0, uWind ) * ( 0.7 + 0.3 * m2 ) * 0.8 );
	#endif
	vec3 foamCol = vec3( 0.75 ) * Ein / PI;

	vec3 col = body * ( 1.0 - F ) + refl * F + spec;
	col += uCityGlow * F * ( 1.0 - smoothstep( 0.0, 0.2, R.y ) );
	col = mix( col, foamCol, clamp( foam, 0.0, 1.0 ) );

	gl_FragColor = vec4( col, 1.0 );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <logdepthbuf_fragment>
}
`;

/**
 * Detect the row order of the terrain height texture by comparing a few texels with getHeight().
 * @returns {{ok:boolean, flipV:boolean}}
 */
export function detectHeightLayout(terrain) {
  const tex = terrain?.heightTexture;
  const img = tex?.image;
  if (!img?.data || !img.width || !img.height || typeof terrain.getHeight !== 'function') return { ok: false, flipV: !!tex?.flipY };
  const { width: w, height: h, data } = img;
  const stride = Math.max(1, Math.round(data.length / (w * h)));
  const half = tex.type === THREE.HalfFloatType;
  const read = (i, j) => {
    const v = data[(j * w + i) * stride];
    return half ? THREE.DataUtils.fromHalfFloat(v) : v;
  };
  const b = terrain.bounds;
  let errA = 0;
  let errB = 0;
  for (let a = 1; a < 8; a++) {
    for (let c = 1; c < 8; c++) {
      const x = b.minX + ((b.maxX - b.minX) * a) / 8;
      const z = b.minZ + ((b.maxZ - b.minZ) * c) / 8;
      const i = Math.round(((x - b.minX) / (b.maxX - b.minX)) * (w - 1));
      const j = Math.round(((z - b.minZ) / (b.maxZ - b.minZ)) * (h - 1));
      const hr = terrain.getHeight(x, z);
      errA += Math.abs(read(i, j) - hr);
      errB += Math.abs(read(i, h - 1 - j) - hr);
    }
  }
  let flipV = errB < errA;
  if (tex.flipY) flipV = !flipV;
  return { ok: true, flipV };
}

export function createWater(ctx) {
  const wave = buildWaveTexture();
  const maxAniso = ctx.renderer?.capabilities?.getMaxAnisotropy?.() ?? 1;
  wave.anisotropy = Math.min(8, maxAniso);
  const quality = () => ({ low: 0, medium: 1, high: 2 })[ctx.settings.quality] ?? 2;

  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    ...fogUniforms,
    skyLut: { value: null },
    skySunH: { value: new THREE.Vector2(1, 0) },
    uWave: { value: wave },
    uTime: { value: 0 },
    uWindDir: { value: new THREE.Vector2(1, 0) },
    uWind: { value: 0.4 },
    uLightDir: { value: new THREE.Vector3(0, 1, 0) },
    uLightIrr: { value: new THREE.Color(0, 0, 0) },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunIrr: { value: new THREE.Color(0, 0, 0) },
    uAmbient: { value: new THREE.Color(0.1, 0.1, 0.1) },
    uDepthTex: { value: null },
    uDepthXform: { value: new THREE.Vector4(0, 0, 0, 0) },
    uHasDepth: { value: 0 },
    uCloudTint: { value: new THREE.Color(0.5, 0.5, 0.5) },
    uCloudCover: { value: 0 },
    uCityGlow: { value: new THREE.Color(0, 0, 0) },
  };
  const material = new THREE.ShaderMaterial({
    name: 'env:water',
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    defines: { WATER_Q: quality() },
    fog: true,
  });
  const R = 120000;
  const geo = new THREE.PlaneGeometry(R * 2, R * 2, 48, 48);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'env:water';
  mesh.frustumCulled = false;
  mesh.receiveShadow = false;
  mesh.castShadow = false;
  mesh.renderOrder = -10;
  const SNAP = 2000;
  mesh.onBeforeRender = (renderer, scene, camera) => {
    const e = camera.matrixWorld.elements;
    mesh.position.set(Math.round(e[12] / SNAP) * SNAP, 0, Math.round(e[14] / SNAP) * SNAP);
    mesh.updateMatrixWorld();
  };

  let depthLinked = null;
  const api = {
    mesh,
    material,
    uniforms,
    /** Hook up the terrain height texture (call again whenever ctx.world.terrain changes). */
    linkTerrain(terrain) {
      if (!terrain?.heightTexture || !terrain.bounds) return false;
      if (depthLinked === terrain.heightTexture) return true;
      const b = terrain.bounds;
      const { flipV } = detectHeightLayout(terrain);
      const ud = terrain.heightTexture.userData;
      if (ud && ud.dx > 0 && ud.dz > 0 && ud.width > 0 && ud.height > 0 && Number.isFinite(ud.minX)) {
        // node-centred grid: uv = ((x - minX) / dx + 0.5) / width
        const a = 1 / (ud.dx * ud.width);
        const c = 1 / (ud.dz * ud.height);
        const bu = (0.5 - ud.minX / ud.dx) / ud.width;
        const bv = (0.5 - ud.minZ / ud.dz) / ud.height;
        uniforms.uDepthXform.value.set(a, bu, flipV ? -c : c, flipV ? 1 - bv : bv);
      } else {
        const a = 1 / (b.maxX - b.minX);
        const c = 1 / (b.maxZ - b.minZ);
        uniforms.uDepthXform.value.set(a, -b.minX * a, flipV ? -c : c, flipV ? 1 + b.minZ * c : -b.minZ * c);
      }
      uniforms.uDepthTex.value = terrain.heightTexture;
      uniforms.uHasDepth.value = 1;
      depthLinked = terrain.heightTexture;
      api.depthFlipV = flipV;
      return true;
    },
    depthFlipV: false,
    setQuality() {
      material.defines.WATER_Q = quality();
      material.needsUpdate = true;
    },
    dispose() {
      geo.dispose();
      material.dispose();
      wave.dispose();
    },
  };
  return api;
}
