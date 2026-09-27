// Sea surface at y = 0 following the camera (~150 km, grid-snapped; all shading is in world space
// so waves never swim). Procedural tiling wave normals (no image files), Fresnel reflection of the
// physical sky LUT (+ cloud and Karl reflections), sun/moon glitter with distance-aware roughness,
// depth-based colour from the terrain height texture (deep Pacific blue → greener/greyer shallow
// Bay), shoreline foam and wind whitecaps.

import * as THREE from 'three';
import { atmosphereGLSL } from './skyShader.js';
import { rng } from './noise.js';

const SIZE = 300000; // ±150 km: covers the terrain's far ring out to the camera far plane
const SNAP = 1000;

/** Tiling wave texture: RG = surface slope (x, z), B = crest/foam mask, A = height. */
export function createWaveTexture(size = 256, seed = 7) {
  const rand = rng(seed);
  const waves = [];
  const N = 40;
  for (let i = 0; i < N; i++) {
    // integer wave vectors keep the texture periodic; mostly travelling along +x (the wind)
    const kLen = 2 + Math.pow(rand(), 1.6) * 38;
    const ang = (rand() - 0.5) * 2 * 1.1 * (0.4 + 0.6 * rand());
    let kx = Math.round(Math.cos(ang) * kLen);
    const kz = Math.round(Math.sin(ang) * kLen);
    if (kx === 0 && kz === 0) kx = 2;
    const k = Math.hypot(kx, kz);
    // roughly constant steepness across scales, slightly favouring the long waves
    const amp = (0.55 / k) * Math.pow(k / 2, -0.25) * (0.6 + 0.4 * rand());
    waves.push({ kx, kz, amp, ph: rand() * Math.PI * 2 });
  }
  const data = new Uint8Array(size * size * 4);
  const hs = new Float32Array(size * size);
  const sx = new Float32Array(size * size);
  const sz = new Float32Array(size * size);
  let maxS = 1e-6;
  let minH = Infinity;
  let maxH = -Infinity;
  const TWO_PI = Math.PI * 2;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const u = i / size;
      const v = j / size;
      let h = 0;
      let dx = 0;
      let dz = 0;
      for (const w of waves) {
        const a = TWO_PI * (w.kx * u + w.kz * v) + w.ph;
        // sharpened (trochoid-like) profile: crests narrower than troughs
        const s = Math.sin(a);
        const c = Math.cos(a);
        h += w.amp * (s + 0.18 * (1 - c * c));
        dx += w.amp * TWO_PI * w.kx * c * (1 + 0.36 * s);
        dz += w.amp * TWO_PI * w.kz * c * (1 + 0.36 * s);
      }
      const o = j * size + i;
      hs[o] = h;
      sx[o] = dx;
      sz[o] = dz;
      maxS = Math.max(maxS, Math.abs(dx), Math.abs(dz));
      minH = Math.min(minH, h);
      maxH = Math.max(maxH, h);
    }
  }
  const slopeScale = 1 / maxS;
  for (let o = 0; o < size * size; o++) {
    const hn = (hs[o] - minH) / (maxH - minH);
    const steep = Math.hypot(sx[o], sz[o]) * slopeScale;
    data[o * 4] = Math.round((sx[o] * slopeScale * 0.5 + 0.5) * 255);
    data[o * 4 + 1] = Math.round((sz[o] * slopeScale * 0.5 + 0.5) * 255);
    data[o * 4 + 2] = Math.round(Math.min(1, Math.max(0, (hn - 0.62) * 3.2) * (0.5 + steep)) * 255);
    data[o * 4 + 3] = Math.round(hn * 255);
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  tex.userData.slopeRange = maxS; // slope units per texture tile for |value| = 1
  return tex;
}

const VERTEX = /* glsl */ `
varying vec3 vWorldPos;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
	vec4 wp = modelMatrix * vec4( position, 1.0 );
	vWorldPos = wp.xyz;
	vec4 mvPosition = viewMatrix * wp;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
}
`;

function fragmentShader() {
  return /* glsl */ `
uniform sampler2D uSkyLUT;
uniform vec4 uLut;
uniform vec3 uSunDirection;
uniform vec4 uSkyScale;
uniform vec3 uNightZenith;
uniform vec3 uNightHorizon;
uniform sampler2D uWaves;
uniform vec4 uWaveParams; // x time, y unused, z wind speed m/s, w quality (0 low, 1 high)
uniform vec4 uWindDir; // xy wind (toward) unit direction in world xz, z swell strength
uniform sampler2D uHeightTex;
uniform vec4 uHeightXf; // xy min (x, z), zw 1/extent
uniform sampler2D uHeightTexHi; // optional finer DEM (SF core) for crisp shoreline foam
uniform vec4 uHeightXfHi;
uniform sampler2D uHeightTexFar; // optional coarse DEM far beyond the map (open ocean depth)
uniform vec4 uHeightXfFar;
uniform vec4 uHeightInfo; // x has texture, y default depth, z has hi texture, w has far texture
uniform vec3 uKeyDir;
uniform vec3 uKeyColor; // colour × intensity
uniform vec3 uAmbient; // sky irradiance (display scale)
uniform vec3 uDeepColor;
uniform vec3 uBayColor;
uniform vec3 uShallowColor;
uniform vec3 uCloudColor; // cloud underside colour for reflections
uniform float uCloudAlt;
varying vec3 vWorldPos;
#include <common>
#include <logdepthbuf_pars_fragment>
${atmosphereGLSL()}
#include <env_fog_pars>

vec2 waveSlope( vec2 p, float scale, vec2 drift, float amp ) {
	vec2 uv = p / scale + drift;
	vec2 s = texture2D( uWaves, uv ).xy * 2.0 - 1.0;
	return s * amp;
}

void main() {
	#include <logdepthbuf_fragment>
	vec3 toCam = cameraPosition - vWorldPos;
	float dist = length( toCam );
	vec3 V = toCam / dist;
	float t = uWaveParams.x;
	float wind = uWaveParams.z;

	// --- waves in wind-aligned coordinates (texture +x = downwind)
	vec2 wd = uWindDir.xy;
	mat2 toWind = mat2( wd.x, -wd.y, wd.y, wd.x );
	vec2 p = toWind * vWorldPos.xz;
	float calm = clamp( wind / 9.0, 0.25, 1.4 );
	// three octaves; scroll speeds from the deep-water dispersion relation c = sqrt(g λ / 2π)
	vec2 s1 = waveSlope( p, 61.0, vec2( t * 9.75 / 61.0, 0.0 ), 0.2 );
	vec2 s2 = waveSlope( p * mat2( 0.96, 0.28, -0.28, 0.96 ), 17.3, vec2( t * 5.2 / 17.3, 0.13 ), 0.15 );
	vec2 s3 = uWaveParams.w > 0.5 ? waveSlope( p * mat2( 0.87, -0.5, 0.5, 0.87 ), 4.3, vec2( t * 2.6 / 4.3, 0.41 ), 0.11 ) : vec2( 0.0 );
	float fade2 = 1.0 - smoothstep( 600.0, 6000.0, dist );
	float fade3 = 1.0 - smoothstep( 60.0, 900.0, dist );
	vec2 slope = ( s1 + s2 * fade2 + s3 * fade3 ) * calm * 0.9;
	// long Pacific swell from the WNW (open ocean only)
	float ocean = 1.0 - smoothstep( -13000.0, -8000.0, vWorldPos.x );
	if ( ocean > 0.0 ) {
		// three crossing swell trains from the WNW, their strength drifting in broad patches
		float mod1 = textureLod( uWaves, vWorldPos.xz / 5200.0, 0.0 ).a;
		float mod2 = textureLod( uWaves, vWorldPos.zx / 4100.0 + 0.37, 0.0 ).a;
		vec2 d1 = vec2( 0.94, 0.34 );
		vec2 d2 = vec2( 0.87, 0.49 );
		vec2 d3 = vec2( 0.97, 0.12 );
		float p1 = dot( vWorldPos.xz, d1 );
		float p2 = dot( vWorldPos.xz, d2 );
		float p3 = dot( vWorldPos.xz, d3 );
		vec2 sws = d1 * cos( p1 * 0.0524 - t * 0.64 ) * 0.02 * mod1
			+ d2 * cos( p2 * 0.0347 - t * 0.52 ) * 0.016 * mod2
			+ d3 * cos( p3 * 0.0781 - t * 0.78 ) * 0.01;
		slope += sws * ocean * uWindDir.z;
	}
	// back to world space
	vec2 slopeW = vec2( wd.x * slope.x - wd.y * slope.y, wd.y * slope.x + wd.x * slope.y );
	vec3 N = normalize( vec3( -slopeW.x, 1.0, -slopeW.y ) );

	// unresolved wave slopes → rougher (Cox-Munk σ² = 0.003 + 0.00512 U)
	float sigma2 = 0.003 + 0.00512 * max( wind, 0.5 );
	float resolved = mix( 0.85, 0.15, smoothstep( 20.0, 3000.0, dist ) );
	float rough = sqrt( max( sigma2 * ( 1.0 - resolved ), 0.0006 ) );

	// --- depth / water body
	float depth = uHeightInfo.y;
	float shoreDist = 1e4; // metres to the waterline (surf zone / foam), from depth ÷ bottom slope
	if ( uHeightInfo.x > 0.5 ) {
		vec2 huv = ( vWorldPos.xz - uHeightXf.xy ) * uHeightXf.zw;
		vec2 huvHi = ( vWorldPos.xz - uHeightXfHi.xy ) * uHeightXfHi.zw;
		bool useHi = uHeightInfo.z > 0.5 && dist < 12000.0 && huvHi.x > 0.0 && huvHi.x < 1.0 && huvHi.y > 0.0 && huvHi.y < 1.0;
		bool useBase = huv.x > 0.0 && huv.x < 1.0 && huv.y > 0.0 && huv.y < 1.0;
		vec2 huvFar = ( vWorldPos.xz - uHeightXfFar.xy ) * uHeightXfFar.zw;
		bool useFar = uHeightInfo.w > 0.5 && huvFar.x > 0.0 && huvFar.x < 1.0 && huvFar.y > 0.0 && huvFar.y < 1.0;
		if ( useHi ) depth = -textureLod( uHeightTexHi, huvHi, 0.0 ).r;
		else if ( useBase ) depth = -textureLod( uHeightTex, huv, 0.0 ).r;
		else if ( useFar ) depth = -textureLod( uHeightTexFar, huvFar, 0.0 ).r;
		else if ( vWorldPos.x < uHeightXf.x ) depth = 60.0;
		if ( depth < 3.0 && dist < 6000.0 && ( useHi || useBase ) ) {
			// bottom slope from two nearby samples (surf only where the bottom rises steeply enough)
			float e = 12.0;
			float hx;
			float hz;
			if ( useHi ) {
				hx = textureLod( uHeightTexHi, huvHi + vec2( e * uHeightXfHi.z, 0.0 ), 0.0 ).r;
				hz = textureLod( uHeightTexHi, huvHi + vec2( 0.0, e * uHeightXfHi.w ), 0.0 ).r;
			} else {
				hx = textureLod( uHeightTex, huv + vec2( e * uHeightXf.z, 0.0 ), 0.0 ).r;
				hz = textureLod( uHeightTex, huv + vec2( 0.0, e * uHeightXf.w ), 0.0 ).r;
			}
			float slope = length( vec2( hx + depth, hz + depth ) ) / e;
			shoreDist = max( depth, 0.0 ) / max( slope, 0.004 );
		}
	}
	// turbid Bay water hides its bottom beyond a few metres; the open Pacific deepens to navy
	float bay = smoothstep( -11000.0, -6000.0, vWorldPos.x ) * ( 1.0 - smoothstep( -32000.0, -27000.0, vWorldPos.z ) * 0.3 );
	vec3 open = mix( uBayColor, uDeepColor, smoothstep( 8.0, 45.0, depth ) );
	vec3 body = mix( uShallowColor, mix( open, uBayColor, bay ), smoothstep( 0.4, 3.5, depth ) );
	float NdotL = max( dot( N, uKeyDir ), 0.0 );
	vec3 bodyLight = uAmbient + uKeyColor * max( uKeyDir.y, 0.0 ) * 0.8;
	// subsurface glow on the wave faces lit from behind (sunset through the waves)
	float sss = pow( max( dot( V, -uKeyDir ), 0.0 ), 3.0 ) * max( dot( N, V ) - 0.4, 0.0 ) * 0.6;
	vec3 water = body * bodyLight + body * uKeyColor * sss;

	// --- reflection
	vec3 R = reflect( -V, N );
	R.y = abs( R.y ) + 0.001;
	R = normalize( R );
	vec3 sky = texture2D( uSkyLUT, atmSkyLutUv( R, uSunDirection, uLut.x, uLut.yz ) ).rgb * uSkyScale.x;
	sky += mix( uNightHorizon, uNightZenith, pow( R.y, 0.45 ) );
	// clouds overhead in the reflection
	if ( uEnvCloud.x > 0.0 ) {
		vec2 cq = vWorldPos.xz + R.xz * ( uCloudAlt / max( R.y, 0.05 ) );
		float cov = textureLod( uEnvNoise, ( cq + uEnvCloudXf.xy ) * uEnvCloud.z, 0.0 ).a;
		sky = mix( sky, uCloudColor, cov * smoothstep( 0.02, 0.2, R.y ) * 0.85 );
	}
	// Karl reflected (fog banks over the water)
	vec3 kT = vec3( 1.0 );
	vec3 kL = vec3( 0.0 );
	if ( uWaveParams.w > 0.5 ) {
		envKarlN( vWorldPos + vec3( 0.0, 1.0, 0.0 ), R, 4000.0, 3.0, kT, kL );
		sky = sky * kT + kL;
	}
	float NdotV = max( dot( N, V ), 0.0 );
	float F = 0.02 + 0.98 * pow( 1.0 - NdotV, 5.0 );
	F = mix( F, 0.02 + 0.98 * pow( 1.0 - max( V.y, 0.0 ), 5.0 ), 0.25 ); // tame grazing flicker

	vec3 col = mix( water, sky, F );

	// --- sun / moon glitter (GGX), dimmed under the fog deck
	vec3 H = normalize( V + uKeyDir );
	float NdotH = max( dot( N, H ), 0.0 );
	float a2 = rough * rough;
	float dd = NdotH * NdotH * ( a2 - 1.0 ) + 1.0;
	float D = a2 / ( 3.14159 * dd * dd );
	float VdotH = max( dot( V, H ), 0.0 );
	float Fh = 0.02 + 0.98 * pow( 1.0 - VdotH, 5.0 );
	float spec = D * Fh * NdotL / max( 4.0 * NdotV * max( NdotL, 0.05 ), 0.02 );
	float fogOver = 1.0;
	if ( uEnvFog.z > 0.0 ) {
		float thick = max( envKarlTop( vWorldPos.xz, envNoiseLod( dist ) ).x, 0.0 );
		fogOver = exp( -uEnvFog.z * thick / max( uKeyDir.y, 0.15 ) );
	}
	col += uKeyColor * min( spec, 400.0 ) * fogOver * kT.g;

	// --- foam: shoreline band and wind whitecaps
	vec4 w0 = texture2D( uWaves, p / 23.0 + vec2( t * 0.05, 0.0 ) );
	float shore = ( 1.0 - smoothstep( 6.0, 32.0, shoreDist ) ) * smoothstep( -0.3, 0.05, depth ) * ( 1.0 - smoothstep( 1500.0, 5000.0, dist ) );
	float surf = shore * smoothstep( 0.35, 0.75, w0.b + 0.35 * sin( t * 1.3 + depth * 3.0 + w0.a * 4.0 ) );
	float caps = smoothstep( 7.0, 13.0, wind ) * smoothstep( 0.55, 0.95, w0.b ) * ( 1.0 - smoothstep( 1500.0, 9000.0, dist ) ) * 0.7;
	float foam = clamp( surf + caps, 0.0, 1.0 );
	col = mix( col, ( uAmbient + uKeyColor * max( uKeyDir.y, 0.0 ) ) * 0.33, foam * 0.75 );

	// --- fog (under-deck dimming, Karl, haze)
	// shadows mostly dim the body colour and glitter, not the reflected sky: half strength
	col = envFogApply( col, vWorldPos - cameraPosition, 0.5 );
	gl_FragColor = vec4( col, 1.0 );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}
`;
}

/**
 * @param {object} sky  createSky() result (LUT texture + shared sky uniforms)
 * @param {object} fogUniforms shared env fog uniforms
 */
export function createWater(sky, fogUniforms) {
  const waves = createWaveTexture(256);
  const empty = new THREE.DataTexture(new Float32Array([-30, 0, 0, 1]), 1, 1, THREE.RGBAFormat, THREE.FloatType);
  empty.needsUpdate = true;
  const uniforms = {
    ...fogUniforms,
    uSkyLUT: sky.shared.uSkyLUT,
    uLut: sky.shared.uLut,
    uSunDirection: sky.shared.uSunDirection,
    uSkyScale: sky.shared.uSkyScale,
    uNightZenith: sky.shared.uNightZenith,
    uNightHorizon: sky.shared.uNightHorizon,
    uWaves: { value: waves },
    uWaveParams: { value: new THREE.Vector4(0, waves.userData.slopeRange, 4, 1) },
    uWindDir: { value: new THREE.Vector4(1, 0, 1, 0) },
    uHeightTex: { value: empty },
    uHeightXf: { value: new THREE.Vector4(0, 0, 1, 1) },
    uHeightTexHi: { value: empty },
    uHeightXfHi: { value: new THREE.Vector4(0, 0, 1, 1) },
    uHeightTexFar: { value: empty },
    uHeightXfFar: { value: new THREE.Vector4(0, 0, 1, 1) },
    uHeightInfo: { value: new THREE.Vector4(0, 25, 0, 0) },
    uKeyDir: { value: new THREE.Vector3(0, 1, 0) },
    uKeyColor: { value: new THREE.Color(3, 3, 3) },
    uAmbient: { value: new THREE.Color(0.3, 0.4, 0.5) },
    uDeepColor: { value: new THREE.Color(0.012, 0.034, 0.058) },
    uBayColor: { value: new THREE.Color(0.03, 0.058, 0.056) },
    uShallowColor: { value: new THREE.Color(0.06, 0.085, 0.07) },
    uCloudColor: { value: new THREE.Color(0.6, 0.6, 0.65) },
    uCloudAlt: { value: 1600 },
  };
  const material = new THREE.ShaderMaterial({
    name: 'env.water',
    vertexShader: VERTEX,
    fragmentShader: fragmentShader(),
    uniforms,
    fog: false,
  });
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, 16, 16);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'env.water';
  mesh.frustumCulled = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = -10; // before the terrain: early-z doesn't matter, but keep it first among opaques

  let heightTex = null;

  return {
    mesh,
    material,
    uniforms,
    waves,
    /** Follows the camera on a coarse grid (shading is world-space, so nothing swims). */
    follow(camera) {
      mesh.position.set(Math.round(camera.position.x / SNAP) * SNAP, 0, Math.round(camera.position.z / SNAP) * SNAP);
      mesh.updateMatrixWorld();
    },
    /**
     * Uses ctx.world.terrain.heightTexture (R = height m over bounds; row 0 = north/minZ;
     * userData.bounds = texel-edge extent when present) and optionally a finer core texture.
     */
    setHeightTexture(tex, bounds, hi = null, far = null) {
      if (!tex || !bounds || tex === heightTex) return;
      heightTex = tex;
      const b = tex.userData?.bounds ?? bounds;
      uniforms.uHeightTex.value = tex;
      uniforms.uHeightXf.value.set(b.minX, b.minZ, 1 / (b.maxX - b.minX), 1 / (b.maxZ - b.minZ));
      uniforms.uHeightInfo.value.x = 1;
      const hb = hi?.userData?.bounds;
      if (hi && hb) {
        uniforms.uHeightTexHi.value = hi;
        uniforms.uHeightXfHi.value.set(hb.minX, hb.minZ, 1 / (hb.maxX - hb.minX), 1 / (hb.maxZ - hb.minZ));
        uniforms.uHeightInfo.value.z = 1;
      }
      const fb = far?.userData?.bounds;
      if (far && fb) {
        uniforms.uHeightTexFar.value = far;
        uniforms.uHeightXfFar.value.set(fb.minX, fb.minZ, 1 / (fb.maxX - fb.minX), 1 / (fb.maxZ - fb.minZ));
        uniforms.uHeightInfo.value.w = 1;
      }
    },
    setWind(speedKt, fromDeg) {
      const toRad = ((fromDeg + 180) * Math.PI) / 180;
      uniforms.uWindDir.value.set(Math.sin(toRad), -Math.cos(toRad), 1, 0);
      uniforms.uWaveParams.value.z = Math.max(speedKt, 0) * 0.514444;
    },
    setQuality(q) {
      uniforms.uWaveParams.value.w = q === 'low' ? 0 : 1;
    },
    update(time) {
      uniforms.uWaveParams.value.x = time;
    },
    dispose() {
      geo.dispose();
      material.dispose();
      waves.dispose();
      empty.dispose();
    },
  };
}
