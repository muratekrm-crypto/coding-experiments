// Global fog for every material in the scene.
//
// The env system replaces three.js' fog shader chunks (before anything compiles) with:
//   1. Height-exponential haze (thick near the sea, thinner aloft), coloured by the sky LUT in the
//      direction of the fragment, so fogged terrain melts exactly into the sky at the horizon.
//   2. "Karl the Fog": a marine-layer volume (2.5-D height field + density) rolling in from the Pacific,
//      ray-marched in a handful of steps inside the fog chunk itself — no extra passes, no draw calls.
//
// All built-in materials receive the shared uniform struct `envFog` automatically (injected into
// THREE.ShaderLib / UniformsLib.fog). Its value is a plain object shared by reference, so updating it
// once updates every material. Custom ShaderMaterials with `fog: true` should merge
// `ctx.env.fogUniforms` (plus THREE.UniformsLib.fog) into their uniforms; without it they fall back to
// the classic FogExp2 formula with scene.fog.color.
import * as THREE from 'three';

/** Shared uniform value (plain object, NOT a Vector/Texture, so UniformsUtils.clone keeps the reference). */
export const envFogValue = {
  enabled: 0,
  skyLut: null,
  sunH: new THREE.Vector2(1, 0),
  sunDir: new THREE.Vector3(0, 1, 0),
  haze: new THREE.Vector4(1e-4, 1 / 1400, 1, 0), // x ext@sea (1/m), y 1/H, z max opacity
  marineMask: null,
  marineNoise: null,
  marineBox: new THREE.Vector4(-50000, -44000, 8000, 14000), // minX, minZ, maxX, maxZ of the mask
  marineReach: new THREE.Vector4(-1e6, -1e6, 1e6, 1e6), // xz AABB where fog may exist (ray clip)
  marineA: new THREE.Vector4(0, 400, 0.6, 0.035), // x density (1/m), y top (m), z reach (0..1), w edge width
  marineB: new THREE.Vector4(5, 1 / 6000, 0, 0), // x steps, y noise freq (1/m), zw drift (m)
  marineLit: new THREE.Vector3(1, 1, 1),
  marineShade: new THREE.Vector3(0.5, 0.5, 0.5),
};

/** Uniforms to merge into custom ShaderMaterials (`{ ...THREE.UniformsLib.fog, ...fogUniforms }`). */
export const fogUniforms = { envFog: { value: envFogValue } };

const PARS_VERTEX = /* glsl */ `
#ifdef USE_FOG
	varying float vFogDepth;
	varying vec3 vFogWorldOffset;
#endif
`;

const VERTEX = /* glsl */ `
#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
	vFogWorldOffset = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz; // camera -> vertex, world space
#endif
`;

/** GLSL functions shared by the fog chunk and the env's own shaders (needs the envFog struct). */
export const ENV_FOG_FUNCTIONS = /* glsl */ `
struct EnvFogParams {
	float enabled;
	sampler2D skyLut;
	vec2 sunH;
	vec3 sunDir;
	vec4 haze;
	sampler2D marineMask;
	sampler2D marineNoise;
	vec4 marineBox;
	vec4 marineReach;
	vec4 marineA;
	vec4 marineB;
	vec3 marineLit;
	vec3 marineShade;
};
uniform EnvFogParams envFog;

vec3 envFogEncode( vec3 c ) {
	#ifdef TONE_MAPPING
		c = toneMapping( c );
	#endif
	return linearToOutputTexel( vec4( c, 1.0 ) ).rgb;
}

// Sky radiance (linear HDR) toward d, from the shared sky LUT. Below the horizon: horizon colour.
vec3 envFogSky( vec3 d ) {
	float el = asin( clamp( d.y, 0.0, 1.0 ) );
	float hl = length( d.xz );
	float c = hl > 1e-4 ? dot( d.xz / hl, envFog.sunH ) : 1.0;
	float phi = acos( clamp( c, -1.0, 1.0 ) );
	return textureLod( envFog.skyLut, vec2( sqrt( phi * 0.31830989 ), sqrt( el * 0.63661977 ) ), 0.0 ).rgb;
}

// Height-exponential haze optical depth from the camera along unit dir for a distance dist.
float envHazeTau( vec3 dir, float dist ) {
	float k = envFog.haze.y;
	float t = dir.y * dist * k;
	float f = abs( t ) > 1e-3 ? ( 1.0 - exp( -t ) ) / t : 1.0 - 0.5 * t;
	return envFog.haze.x * exp( -max( cameraPosition.y, 0.0 ) * k ) * dist * f;
}

// Marine layer: local top height (m) and coverage at xz.
float envMarineTop( vec2 xz, float lod, out float cov ) {
	vec2 uv = ( xz - envFog.marineBox.xy ) / ( envFog.marineBox.zw - envFog.marineBox.xy );
	float pen = textureLod( envFog.marineMask, uv, 0.0 ).r;
	vec2 n = textureLod( envFog.marineNoise, ( xz + envFog.marineB.zw ) * envFog.marineB.y, lod ).rg;
	float w = envFog.marineA.w;
	float edge = envFog.marineA.z + ( n.r - 0.5 ) * w * 2.2;
	cov = smoothstep( edge, edge - w, pen );
	float top = envFog.marineA.y * ( 0.8 + 0.3 * n.r + 0.26 * ( n.g - 0.5 ) );
	return top * mix( 0.5, 1.0, cov );
}

// Ray-march the marine layer from ro along unit rd up to tMax.
// Returns vec4( in-scattered radiance (linear HDR), transmittance ); tEntry = where the fog starts.
vec4 envMarineE( vec3 ro, vec3 rd, float tMax, out float tEntry ) {
	tEntry = tMax;
	if ( envFog.marineA.x <= 0.0 ) return vec4( 0.0, 0.0, 0.0, 1.0 );
	float topMax = envFog.marineA.y * 1.32;
	float t0 = 0.0;
	float t1 = tMax;
	// vertical slab [0, topMax]
	if ( abs( rd.y ) > 1e-6 ) {
		float ta = ( topMax - ro.y ) / rd.y;
		float tb = ( -5.0 - ro.y ) / rd.y;
		t0 = max( t0, min( ta, tb ) );
		t1 = min( t1, max( ta, tb ) );
	} else if ( ro.y > topMax ) {
		return vec4( 0.0, 0.0, 0.0, 1.0 );
	}
	// horizontal reach box
	vec4 rb = envFog.marineReach;
	if ( abs( rd.x ) > 1e-6 ) {
		float ta = ( rb.x - ro.x ) / rd.x;
		float tb = ( rb.z - ro.x ) / rd.x;
		t0 = max( t0, min( ta, tb ) );
		t1 = min( t1, max( ta, tb ) );
	} else if ( ro.x < rb.x || ro.x > rb.z ) {
		return vec4( 0.0, 0.0, 0.0, 1.0 );
	}
	if ( abs( rd.z ) > 1e-6 ) {
		float ta = ( rb.y - ro.z ) / rd.z;
		float tb = ( rb.w - ro.z ) / rd.z;
		t0 = max( t0, min( ta, tb ) );
		t1 = min( t1, max( ta, tb ) );
	} else if ( ro.z < rb.y || ro.z > rb.w ) {
		return vec4( 0.0, 0.0, 0.0, 1.0 );
	}
	if ( t1 <= t0 ) return vec4( 0.0, 0.0, 0.0, 1.0 );

	int steps = int( envFog.marineB.x );
	float dt = ( t1 - t0 ) / float( steps );
	// noise texel ~ 23 m: pick a LOD from the pixel footprint and the step length (anti-sparkle)
	float lodK = envFog.marineB.y * 256.0; // 1 / noise texel size (m)
	float lodStep = max( dt * 0.12, 0.0 );
	vec3 p = ro + rd * t0;
	float cov0;
	float top0 = envMarineTop( p.xz, log2( max( 1.0, max( t0 * 0.0016, lodStep ) * lodK ) ), cov0 );
	float s0 = top0 - p.y;
	float T = 1.0;
	vec3 L = vec3( 0.0 );
	float shade = 1.0;
	bool entered = false;
	vec3 sd = envFog.sunDir;
	float sunHl = length( sd.xz );
	float rho0 = envFog.marineA.x;
	for ( int i = 1; i <= 12; i ++ ) {
		if ( i > steps ) break;
		float ti = t0 + dt * float( i );
		p = ro + rd * ti;
		float lod = log2( max( 1.0, max( ti * 0.0016, lodStep ) * lodK ) );
		float cov1;
		float top1 = envMarineTop( p.xz, lod, cov1 );
		float s1 = top1 - p.y;
		if ( s0 > 0.0 || s1 > 0.0 ) {
			// inside portion [fa, fb] of this segment (signed depth below the top varies linearly)
			float fa = s0 < 0.0 ? s0 / ( s0 - s1 ) : 0.0;
			float fb = s1 < 0.0 ? s0 / ( s0 - s1 ) : 1.0;
			float len = ( fb - fa ) * dt;
			float cm = mix( cov0, cov1, 0.5 * ( fa + fb ) );
			float rho = rho0 * cm * cm;
			if ( rho * len > 1e-4 ) {
				float dStart = max( mix( s0, s1, fa ), 0.0 );
				if ( ! entered ) {
					// relief shading of the fog top at the (continuous) entry point
					entered = true;
					tEntry = ti - dt + fa * dt;
					vec2 pe = ro.xz + rd.xz * tEntry;
					float cx;
					float ce;
					float topE = envMarineTop( pe, lod, ce );
					float off = max( 90.0, exp2( lod ) / lodK * 1.5 );
					float topS = envMarineTop( pe + envFog.sunH * off, lod, cx );
					float g = 2.5 * ( topS - topE ) / off; // exaggerated: stands in for self-shadowing
					float ndl = ( sd.y - g * sunHl ) * inversesqrt( 1.0 + g * g );
					// billow peaks catch more light than the troughs between them
					float hRel = clamp( ( topE / ( envFog.marineA.y * mix( 0.5, 1.0, ce ) ) - 0.68 ) / 0.45, 0.0, 1.0 );
					shade = clamp( ( 1.0 + ( ndl - sd.y ) / max( sd.y, 0.35 ) * 0.9 ) * ( 0.78 + 0.36 * hRel ), 0.45, 1.45 );
				}
				// light is scattered about one mean free path into the medium
				float mfp = min( len, 1.0 / rho );
				float dEff = dStart + 0.5 * mfp * max( ( s1 - s0 ) / dt, 0.0 );
				float tau = rho * len * smoothstep( 0.0, 30.0, dEff + 8.0 );
				vec3 lit = mix( envFog.marineShade, envFog.marineLit, shade );
				vec3 col = mix( envFog.marineShade, lit, exp( -dEff / 170.0 ) );
				float a = 1.0 - exp( -tau );
				L += T * a * col;
				T *= 1.0 - a;
				if ( T < 0.01 ) break;
			}
		}
		s0 = s1;
		cov0 = cov1;
	}
	return vec4( L, T );
}
vec4 envMarine( vec3 ro, vec3 rd, float tMax ) {
	float tE;
	return envMarineE( ro, rd, tMax, tE );
}

// Apply haze + marine layer to an already tone-mapped/encoded colour:
// haze beyond the fog entry, then the marine layer, then the haze in front of it.
vec3 envApplyFog( vec3 color, vec3 off ) {
	float dist = length( off );
	vec3 dir = off / max( dist, 1e-4 );
	float tE;
	vec4 m = envMarineE( cameraPosition, dir, dist, tE );
	vec3 hc = envFogEncode( envFogSky( dir ) );
	float tauAll = envHazeTau( dir, dist );
	if ( m.a < 0.999 ) {
		float tauNear = envHazeTau( dir, tE );
		color = mix( color, hc, ( 1.0 - exp( -max( tauAll - tauNear, 0.0 ) ) ) * envFog.haze.z );
		color = mix( color, envFogEncode( m.rgb / max( 1.0 - m.a, 1e-4 ) ), 1.0 - m.a );
		return mix( color, hc, ( 1.0 - exp( -tauNear ) ) * envFog.haze.z );
	}
	return mix( color, hc, ( 1.0 - exp( -tauAll ) ) * envFog.haze.z );
}
`;

const PARS_FRAGMENT = /* glsl */ `
#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	varying vec3 vFogWorldOffset;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
	${ENV_FOG_FUNCTIONS}
#endif
`;

const FRAGMENT = /* glsl */ `
#ifdef USE_FOG
	if ( envFog.enabled > 0.5 ) {
		gl_FragColor.rgb = envApplyFog( gl_FragColor.rgb, vFogWorldOffset );
	} else {
		#ifdef FOG_EXP2
			float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
		#else
			float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
		#endif
		gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
	}
#endif
`;

let installed = false;

/** Patch three.js fog chunks + inject the shared uniform. Idempotent; call before any material compiles. */
export function installFogChunks() {
  if (installed) return;
  installed = true;
  THREE.ShaderChunk.fog_pars_vertex = PARS_VERTEX;
  THREE.ShaderChunk.fog_vertex = VERTEX;
  THREE.ShaderChunk.fog_pars_fragment = PARS_FRAGMENT;
  THREE.ShaderChunk.fog_fragment = FRAGMENT;
  THREE.UniformsLib.fog.envFog = fogUniforms.envFog;
  for (const key of Object.keys(THREE.ShaderLib)) {
    const u = THREE.ShaderLib[key].uniforms;
    if (u && 'fogColor' in u) u.envFog = fogUniforms.envFog;
  }
}
