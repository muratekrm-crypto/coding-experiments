// Global fog for EVERY material: replaces three's fog_* ShaderChunks (and appends to opaque_fragment)
// with altitude-dependent aerial perspective + Karl the Fog (terrain-shaped marine layer, analytic
// soft-slab integration over a few segments) + in-cloud whiteout + surface shading under the fog
// deck / cumulus shadows.
//
// Built-in materials get the fog in LINEAR HDR space (inside opaque_fragment, before tone mapping),
// so fogged terrain meets the sky dome exactly at the horizon. Custom ShaderMaterials that only
// include fog_fragment get an equivalent display-space version.
//
// Uniform plumbing: the uniform VALUES are shared objects whose clone() returns themselves, and they
// are injected into every THREE.ShaderLib entry — three clones ShaderLib uniforms per material, and
// self-cloning values keep one live object for the whole scene (no per-material updates needed).
// Custom ShaderMaterials spread ctx.env.fogUniforms (see CONTRACTS.md).

import * as THREE from 'three';

/** A Vector4 that survives UniformsUtils.clone() as the SAME object (live shared uniform). */
export function sharedVec4(x = 0, y = 0, z = 0, w = 0) {
  const v = new THREE.Vector4(x, y, z, w);
  v.clone = () => v;
  return v;
}

/** Makes a texture survive UniformsUtils.clone() as the same object. */
export function shareTexture(tex) {
  tex.clone = () => tex;
  return tex;
}

export const ENV_KARL_SOFT = 35;

/** Creates the shared fog uniform objects (values updated in place by the env system). */
export function createFogUniforms(karlMap, noiseTex) {
  const u = (x, y, z, w) => ({ value: sharedVec4(x, y, z, w) });
  return {
    uEnvFog: u(0, 0.0012, 0, 4), // x on, y pixel angle (rad), z Karl sigma (1/m, 0 = off), w Karl segments
    uEnvSunDir: u(0, 1, 0, 1), // xyz sun direction, w day factor (surface shading)
    uEnvHaze: u(2.5e-5, 1 / 900, 1, 0), // x aerosol sigma @ sea level, y 1/scale height, z rayleigh scale
    uEnvHazeA: u(0.2, 0.25, 0.3, 0.78), // rgb isotropic horizon term, w mie g
    uEnvHazeB: u(0, 0, 0, 0), // rgb rayleigh-phase term
    uEnvHazeC: u(0, 0, 0, 0), // rgb mie-phase term
    uEnvMoon: u(0, -1, 0, 0), // xyz moon direction
    uEnvMoonGlow: u(0, 0, 0, 0), // rgb moon halo in the haze
    uEnvKarlLit: u(1, 1, 1, 0), // rgb fog colour near the top (isotropic part)
    uEnvKarlSun: u(0, 0, 0, 8), // rgb forward-scattered sun colour, w lobe exponent
    uEnvKarlDim: u(0.5, 0.5, 0.5, 0), // rgb colour deep in the layer, w max top (m, early out)
    uEnvKarlXf: u(0, 0, 1, 1), // xy map min corner, zw 1/extent
    uEnvKarlSel: u(0, 0, 0, 0), // xyz level weights × top scale (m), w billow amplitude (m)
    uEnvWind: u(0, 0, 1 / 2000, 0), // xy billow noise offset (m), z 1/billow tile (m)
    uEnvCloud: u(0, 1800, 1 / 48000, 0), // x cloud-shadow strength, y layer y, z 1/cloud tile, w in-cloud sigma
    uEnvCloudXf: u(0, 0, 0, 0), // xy cloud drift offset (m)
    uEnvCloudFog: u(1, 1, 1, 0), // rgb in-cloud colour
    uEnvGlow: u(0, 0, 0, 0), // rgb city glow under the fog at night, w night factor
    uEnvKarlMap: { value: shareTexture(karlMap) },
    uEnvNoise: { value: shareTexture(noiseTex) },
  };
}

// ---------------------------------------------------------------------------------------------
// GLSL

export const ENV_FOG_PARS = /* glsl */ `
#ifndef ENV_FOG_PARS
#define ENV_FOG_PARS
uniform vec4 uEnvFog;
uniform vec4 uEnvSunDir;
uniform vec4 uEnvHaze;
uniform vec4 uEnvHazeA;
uniform vec4 uEnvHazeB;
uniform vec4 uEnvHazeC;
uniform vec4 uEnvMoon;
uniform vec4 uEnvMoonGlow;
uniform vec4 uEnvKarlLit;
uniform vec4 uEnvKarlSun;
uniform vec4 uEnvKarlDim;
uniform vec4 uEnvKarlXf;
uniform vec4 uEnvKarlSel;
uniform vec4 uEnvWind;
uniform vec4 uEnvCloud;
uniform vec4 uEnvCloudXf;
uniform vec4 uEnvCloudFog;
uniform vec4 uEnvGlow;
uniform sampler2D uEnvKarlMap;
uniform sampler2D uEnvNoise;

#define ENV_KARL_SOFT ${ENV_KARL_SOFT.toFixed(1)}
const vec3 ENV_RAYLEIGH = vec3( 5.802e-6, 13.558e-6, 33.1e-6 );

// ∫0^len exp(-(y0 + dy t) invH) dt  (optical-depth factor of an exponential atmosphere)
float envExpInt( float y0, float dy, float len, float invH ) {
	float a = exp( -max( y0, 0.0 ) * invH );
	float k = max( dy * invH * len, -60.0 );
	if ( abs( k ) < 1e-3 ) return a * len * ( 1.0 - 0.5 * k );
	return a * len * ( 1.0 - exp( -k ) ) / k;
}

// Aerial-perspective colour: horizon sky ring fitted on the CPU (isotropic + Rayleigh + Mie lobes).
vec3 envHazeColor( vec3 dir ) {
	float mu = dot( dir, uEnvSunDir.xyz );
	float g = uEnvHazeA.w;
	float g2 = g * g;
	float pr = 0.0596831 * ( 1.0 + mu * mu );
	float pm = 0.1193662 * ( 1.0 - g2 ) * ( 1.0 + mu * mu ) / ( ( 2.0 + g2 ) * pow( max( 1.0 + g2 - 2.0 * g * mu, 1e-4 ), 1.5 ) );
	vec3 c = uEnvHazeA.rgb + uEnvHazeB.rgb * pr + uEnvHazeC.rgb * pm;
	float mm = max( dot( dir, uEnvMoon.xyz ), 0.0 );
	float mm2 = mm * mm;
	c += uEnvMoonGlow.rgb * ( mm2 * mm2 * 0.25 + pow( mm, 48.0 ) );
	return max( c, vec3( 0.0 ) );
}

// mip level for the billow noise seen at distance t (explicit LOD: these lookups sit in loops and
// branches where implicit derivatives are undefined)
float envNoiseLod( float t ) {
	float texel = 1.0 / ( uEnvWind.z * 256.0 );
	return log2( max( t * uEnvFog.y / texel, 1.0 ) );
}

vec2 envBillowUv( vec2 xz ) {
	vec2 q = xz + uEnvWind.xy;
	float cw = cos( uEnvWind.w );
	float sw = sin( uEnvWind.w );
	return vec2( cw * q.x + sw * q.y, ( -sw * q.x + cw * q.y ) * 1.8 ) * uEnvWind.z;
}

// billow noise (0..1) at a ground position, streaked along the wind (uEnvWind.w = wind angle)
float envKarlNoise( vec2 xz, float lod ) {
	vec4 nz = textureLod( uEnvNoise, envBillowUv( xz ), lod );
	return nz.r * 0.7 + nz.g * 0.3;
}

// Karl fog top (m), urban glow factor and billow value (0..1) at a ground position.
vec3 envKarlTop( vec2 xz, float lod ) {
	vec4 m = textureLod( uEnvKarlMap, ( xz - uEnvKarlXf.xy ) * uEnvKarlXf.zw, 0.0 );
	float top = dot( m.rgb, uEnvKarlSel.xyz );
	float n = envKarlNoise( xz, lod );
	top += ( n - 0.5 ) * uEnvKarlSel.w * smoothstep( 0.0, 30.0, top );
	return vec3( top, m.a, n );
}

// antiderivative of the soft-top density profile clamp((top - y)/soft, 0, 1), zero at the top
float envRampInt( float y, float top ) {
	float u = top - y;
	if ( u <= 0.0 ) return 0.0;
	if ( u < ENV_KARL_SOFT ) return -u * u / ( 2.0 * ENV_KARL_SOFT );
	return -( u - 0.5 * ENV_KARL_SOFT );
}

// mean density fraction along a straight segment from height ya to yb
float envSlab( float ya, float yb, float top ) {
	float dy = yb - ya;
	if ( abs( dy ) < 0.05 ) return clamp( ( top - 0.5 * ( ya + yb ) ) / ENV_KARL_SOFT, 0.0, 1.0 );
	return ( envRampInt( yb, top ) - envRampInt( ya, top ) ) / dy;
}

// Marine layer along the ray [0, dist] in n segments (n ≤ 8): accumulates transmittance T and
// in-scattered light L; tC returns the optical-depth-weighted distance of the fog along the ray
// (where to split the haze so near/far haze composite in the right order).
void envKarlC( vec3 cam, vec3 dir, float dist, float n, inout vec3 T, inout vec3 L, out float tC ) {
	tC = dist;
	float sigma = uEnvFog.z;
	if ( sigma <= 0.0 ) return;
	float yMax = uEnvKarlDim.w;
	float tA = 0.0;
	float tB = dist;
	if ( cam.y > yMax ) {
		if ( dir.y > -1e-4 ) return;
		tA = ( yMax - cam.y ) / dir.y;
	}
	if ( dir.y > 1e-4 ) tB = min( tB, ( yMax - cam.y ) / dir.y );
	tB = min( tB, tA + 30000.0 );
	if ( tB <= tA ) return;
	// cheap early out: a short ray whose both ends are fog-free (fog regions are kilometres wide)
	if ( tB - tA < 6000.0 ) {
		vec2 pa = cam.xz + dir.xz * tA;
		vec2 pb = cam.xz + dir.xz * tB;
		float ta0 = dot( textureLod( uEnvKarlMap, ( pa - uEnvKarlXf.xy ) * uEnvKarlXf.zw, 0.0 ).rgb, uEnvKarlSel.xyz );
		float tb0 = dot( textureLod( uEnvKarlMap, ( pb - uEnvKarlXf.xy ) * uEnvKarlXf.zw, 0.0 ).rgb, uEnvKarlSel.xyz );
		if ( max( ta0, tb0 ) < 0.5 ) return;
	}
	float seg = ( tB - tA ) / n;
	// droplet forward scattering: a narrow bright glow around the sun plus a faint broad halo
	float cosS = max( dot( dir, uEnvSunDir.xyz ), 0.0 );
	float cs2 = cosS * cosS;
	float cs4 = cs2 * cs2;
	vec3 lobe = uEnvKarlSun.rgb * ( 0.06 * cs4 * cs4 + pow( cosS, uEnvKarlSun.w ) );
	// light comes from the top of the deck: looking up inside the fog is brighter than looking down
	float upLight = 0.8 + 0.4 * clamp( dir.y * 0.5 + 0.5, 0.0, 1.0 );
	float pen = 0.5 * min( seg, 1.0 / sigma );
	// sun direction across the fog top, for billow relief lighting
	vec2 sh = uEnvSunDir.xz;
	float shl = length( sh );
	vec2 sStep = shl > 1e-3 ? sh / shl * 220.0 : vec2( 0.0 );
	float reliefGain = shl / max( uEnvSunDir.y, 0.22 ) * uEnvSunDir.w / 220.0 * 2.2;
	float tauSum = 0.0;
	float tauT = 0.0;
	for ( int i = 0; i < 8; i ++ ) {
		if ( float( i ) >= n ) break;
		float ta = tA + seg * float( i );
		vec2 pm = cam.xz + dir.xz * ( ta + 0.5 * seg );
		float lod = envNoiseLod( ta + 0.5 * seg );
		vec3 k = envKarlTop( pm, lod );
		float ya = cam.y + dir.y * ta;
		float frac = envSlab( ya, ya + dir.y * seg, k.x );
		if ( frac <= 0.0 ) continue;
		float tau = sigma * seg * frac;
		float ext = exp( -tau );
		// colour of the part of the segment we actually see: ~half an optical depth past its near end
		float yNear = dir.y < 0.0 ? min( ya, k.x ) : ya;
		float yEff = yNear + dir.y * pen;
		float depth = max( k.x - yEff, 0.0 );
		float nearTop = exp( -depth * ( 1.0 / 90.0 ) );
		// billow relief: slopes facing the sun are brighter, lee sides darker (strong at low sun)
		float relief = 1.0;
		if ( nearTop > 0.2 && reliefGain > 0.0 && n > 3.5 ) {
			// coarse octave only: broad swells, not wool
			float lodC = lod + 0.7;
			vec4 q0 = textureLod( uEnvNoise, envBillowUv( pm ), lodC );
			vec4 q1 = textureLod( uEnvNoise, envBillowUv( pm + sStep ), lodC );
			float d = ( q1.r - q0.r ) * 0.7 + ( q1.g - q0.g ) * 0.3;
			relief = clamp( 1.0 - d * uEnvKarlSel.w * reliefGain, 0.62, 1.38 );
		}
		vec3 c = mix( uEnvKarlDim.rgb * upLight, uEnvKarlLit.rgb * relief, nearTop ) + lobe * mix( 0.25, 1.0, nearTop ) * relief;
		// city light scattered up through the deck (strongest low down, a warm hint on the tops)
		c += uEnvGlow.rgb * k.y * ( 0.3 + 0.7 * exp( -max( yEff, 0.0 ) * ( 1.0 / 170.0 ) ) );
		// centroid weight: share of the light this segment removes, as seen from the camera, placed
		// at the mean extinction distance inside the segment (≈ one mean free path in thick fog)
		float w = T.g * ( 1.0 - ext );
		float kx = sigma * frac;
		float tIn = tau > 1e-3 ? 1.0 / kx - seg * ext / max( 1.0 - ext, 1e-6 ) : 0.5 * seg;
		L += T * c * ( 1.0 - ext );
		T *= ext;
		tauSum += w;
		tauT += w * ( ta + clamp( tIn, 0.0, seg ) );
	}
	if ( tauSum > 0.0 ) tC = tauT / tauSum;
}

void envKarlN( vec3 cam, vec3 dir, float dist, float n, inout vec3 T, inout vec3 L ) {
	float tC;
	envKarlC( cam, dir, dist, n, T, L, tC );
}

void envKarl( vec3 cam, vec3 dir, float dist, inout vec3 T, inout vec3 L ) {
	envKarlN( cam, dir, dist, uEnvFog.w, T, L );
}

// Haze (aerosols + air) over the ray segment [t0, t1]: transmittance and in-scattered light.
void envHazeSeg( vec3 cam, vec3 dir, float t0, float t1, out vec3 T, out vec3 L ) {
	float y0 = cam.y + dir.y * t0;
	float len = max( t1 - t0, 0.0 );
	float od = envExpInt( y0, dir.y, len, uEnvHaze.y );
	float odR = envExpInt( y0, dir.y, len, 1.0 / 8000.0 );
	T = exp( -( ENV_RAYLEIGH * ( odR * uEnvHaze.z ) + vec3( uEnvHaze.x * od ) ) );
	L = envHazeColor( dir ) * ( 1.0 - T );
}

// Haze along the whole ray, treated as the outer medium (kept for custom shaders).
void envHaze( vec3 cam, vec3 dir, float dist, inout vec3 T, inout vec3 L ) {
	vec3 t;
	vec3 l;
	envHazeSeg( cam, dir, 0.0, dist, t, l );
	L = l + t * L;
	T *= t;
}

// Karl + haze composited in the order they sit along the ray: near haze ∘ Karl ∘ far haze.
void envMedia( vec3 cam, vec3 dir, float dist, out vec3 T, out vec3 L ) {
	vec3 Tk = vec3( 1.0 );
	vec3 Lk = vec3( 0.0 );
	float tC;
	envKarlC( cam, dir, dist, uEnvFog.w, Tk, Lk, tC );
	vec3 T0;
	vec3 L0;
	envHazeSeg( cam, dir, 0.0, tC, T0, L0 );
	if ( tC < dist - 1.0 ) {
		vec3 T1;
		vec3 L1;
		envHazeSeg( cam, dir, tC, dist, T1, L1 );
		T = T0 * Tk * T1;
		L = L0 + T0 * ( Lk + Tk * L1 );
	} else {
		T = T0 * Tk;
		L = L0 + T0 * Lk;
	}
}

// Whiteout when the camera is inside a cloud (nearest medium).
void envCloudFog( float dist, inout vec3 T, inout vec3 L ) {
	float s = uEnvCloud.w;
	if ( s <= 0.0 ) return;
	float t = exp( -s * min( dist, 900.0 ) );
	L = uEnvCloudFog.rgb * ( 1.0 - t ) + t * L;
	T *= t;
}

// Light lost on a surface below the fog deck / under a cumulus shadow (daytime only).
float envSurfaceShade( vec3 p ) {
	float day = uEnvSunDir.w;
	if ( day <= 0.001 ) return 1.0;
	vec3 s = uEnvSunDir.xyz;
	float shade = 1.0;
	float sigma = uEnvFog.z;
	if ( sigma > 0.0 && p.y < uEnvKarlDim.w ) {
		float thick = max( envKarlTop( p.xz, envNoiseLod( distance( p, cameraPosition ) ) ).x - p.y, 0.0 );
		shade *= mix( 1.0, 0.42, 1.0 - exp( -sigma * thick / max( s.y, 0.2 ) ) );
	}
	if ( uEnvCloud.x > 0.0 && s.y > 0.03 ) {
		vec2 q = p.xz + s.xz * ( ( uEnvCloud.y - p.y ) / s.y );
		float cov = textureLod( uEnvNoise, ( q + uEnvCloudXf.xy ) * uEnvCloud.z, 0.0 ).a;
		shade *= 1.0 - uEnvCloud.x * cov;
	}
	return mix( 1.0, shade, day );
}

// Full fog for a surface point at world offset from the camera (linear HDR in, linear HDR out).
vec3 envFogApply( vec3 color, vec3 offset, float surface ) {
	float dist = length( offset );
	vec3 dir = offset / max( dist, 1e-4 );
	vec3 cam = cameraPosition;
	vec3 T = vec3( 1.0 );
	vec3 L = vec3( 0.0 );
	// surface: 0 = no shading, 1 = full light loss under the fog deck / cloud shadows
	if ( surface > 0.0 ) color *= mix( 1.0, envSurfaceShade( cam + offset ), surface );
	envMedia( cam, dir, dist, T, L );
	envCloudFog( dist, T, L );
	return color * T + L;
}

#endif
`;

export const ENV_FOG_DISPLAY = /* glsl */ `
#ifndef ENV_FOG_DISPLAY
#define ENV_FOG_DISPLAY
// Same for shaders that apply fog after tone mapping (display space).
vec3 envToDisplay( vec3 c ) {
	#ifdef TONE_MAPPING
	c = toneMapping( c );
	#endif
	return linearToOutputTexel( vec4( c, 1.0 ) ).rgb;
}

// Fog transmittance only (rgb) for additive light sprites: fog must dim them, never add light.
// Usage in a custom ShaderMaterial with fog: true and ctx.env.fogUniforms spread in:
//   #ifdef USE_FOG
//     col *= envFogTransmittance( vEnvFogOffset );
//   #endif
vec3 envFogTransmittance( vec3 offset ) {
	if ( uEnvFog.x < 0.5 ) return vec3( 1.0 );
	float dist = length( offset );
	vec3 dir = offset / max( dist, 1e-4 );
	vec3 T;
	vec3 L;
	envMedia( cameraPosition, dir, dist, T, L );
	envCloudFog( dist, T, L );
	return T;
}

vec3 envFogApplyDisplay( vec3 colorDisplay, vec3 offset ) {
	float dist = length( offset );
	vec3 dir = offset / max( dist, 1e-4 );
	vec3 T;
	vec3 L;
	envMedia( cameraPosition, dir, dist, T, L );
	envCloudFog( dist, T, L );
	vec3 k = vec3( 1.0 ) - T;
	return colorDisplay * T + envToDisplay( L / max( k, vec3( 1e-4 ) ) ) * k;
}
#endif
`;

const FOG_PARS_VERTEX = /* glsl */ `
#ifdef USE_FOG
	varying float vFogDepth;
	varying vec3 vEnvFogOffset;
#endif
`;

// world-space camera→vertex offset from the view-space position (works with instancing, batching,
// skinning, sprites and custom shaders alike — anything that defines mvPosition)
const FOG_VERTEX = /* glsl */ `
#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
	vEnvFogOffset = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;
#endif
`;

const FOG_PARS_FRAGMENT = /* glsl */ `
#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	varying vec3 vEnvFogOffset;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
	#include <env_fog_pars>
	#include <env_fog_display>
#endif
`;

const FOG_FRAGMENT = /* glsl */ `
#ifdef USE_FOG
#ifndef ENV_FOG_DONE
	if ( uEnvFog.x > 0.5 ) {
		gl_FragColor.rgb = envFogApplyDisplay( gl_FragColor.rgb, vEnvFogOffset );
	} else {
		#ifdef FOG_EXP2
			float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
		#else
			float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
		#endif
		gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
	}
#endif
#endif
`;

const OPAQUE_FRAGMENT_SUFFIX = /* glsl */ `
#if defined( USE_FOG ) && defined( ENV_FOG_PARS )
	if ( uEnvFog.x > 0.5 ) gl_FragColor.rgb = envFogApply( gl_FragColor.rgb, vEnvFogOffset, 1.0 );
	#define ENV_FOG_DONE
#endif
`;

let installed = null;

/**
 * Replaces three's fog chunks (once per page) and wires the shared uniforms into every built-in
 * material. Safe to call again with the same uniforms.
 */
export function installFogChunks(fogUniforms) {
  const SC = THREE.ShaderChunk;
  if (!installed) {
    installed = { opaque: SC.opaque_fragment };
    SC.env_fog_pars = ENV_FOG_PARS;
    SC.env_fog_display = ENV_FOG_DISPLAY;
    SC.fog_pars_vertex = FOG_PARS_VERTEX;
    SC.fog_vertex = FOG_VERTEX;
    SC.fog_pars_fragment = FOG_PARS_FRAGMENT;
    SC.fog_fragment = FOG_FRAGMENT;
    SC.opaque_fragment = installed.opaque + OPAQUE_FRAGMENT_SUFFIX;
  }
  for (const key of Object.keys(THREE.ShaderLib)) {
    const lib = THREE.ShaderLib[key];
    if (lib?.uniforms) Object.assign(lib.uniforms, fogUniforms);
  }
  // custom ShaderMaterials that clone UniformsLib.fog but forget ctx.env.fogUniforms still work
  Object.assign(THREE.UniformsLib.fog, fogUniforms);
}
