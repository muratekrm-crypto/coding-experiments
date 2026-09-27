// GLSL for the physically based sky. The atmosphere constants are injected from the same JS
// parameters the CPU model (atmosphere.js) uses, so GPU sky and CPU light colours agree.

import { EARTH, TRANSMITTANCE_W, TRANSMITTANCE_H, MS_SIZE } from './atmosphere.js';

const f = (v) => {
  const s = Number(v).toExponential(8);
  return s.includes('e') ? s.replace('e+', 'e') : s;
};
const v3 = (a) => `vec3( ${f(a[0])}, ${f(a[1])}, ${f(a[2])} )`;

export function atmosphereGLSL(A = EARTH) {
  const H = Math.sqrt(A.Rt * A.Rt - A.Rg * A.Rg);
  return /* glsl */ `
#define ATM_PI 3.141592653589793
const float ATM_RG = ${f(A.Rg)};
const float ATM_RT = ${f(A.Rt)};
const float ATM_H = ${f(H)};
const vec3 ATM_RAY = ${v3(A.rayleighScattering)};
const float ATM_RAY_INVH = ${f(1 / A.rayleighH)};
const float ATM_MIE_SCA = ${f(A.mieScattering)};
const float ATM_MIE_EXT = ${f(A.mieExtinction)};
const float ATM_MIE_INVH = ${f(1 / A.mieH)};
const float ATM_MIE_G = ${f(A.mieG)};
const vec3 ATM_OZ = ${v3(A.ozoneAbsorption)};
const float ATM_OZ_C = ${f(A.ozoneCenter)};
const float ATM_OZ_HW = ${f(A.ozoneHalfWidth)};
const vec2 ATM_TR_SIZE = vec2( ${f(TRANSMITTANCE_W)}, ${f(TRANSMITTANCE_H)} );

float atmRayleighPhase( float c ) { return 0.0596831 * ( 1.0 + c * c ); }
float atmMiePhase( float c ) {
	float g = ATM_MIE_G; float g2 = g * g;
	return 0.1193662 * ( 1.0 - g2 ) * ( 1.0 + c * c ) / ( ( 2.0 + g2 ) * pow( max( 1.0 + g2 - 2.0 * g * c, 1e-4 ), 1.5 ) );
}

vec3 atmExtinction( float h, out vec3 rayS, out float mieS ) {
	h = max( h, 0.0 );
	float dR = exp( -h * ATM_RAY_INVH );
	float dM = exp( -h * ATM_MIE_INVH );
	float dO = max( 0.0, 1.0 - abs( h - ATM_OZ_C ) / ATM_OZ_HW );
	rayS = ATM_RAY * dR;
	mieS = ATM_MIE_SCA * dM;
	return rayS + vec3( ATM_MIE_EXT * dM ) + ATM_OZ * dO;
}

// transmittance from radius r along direction cosine mu to space (0 when the planet is in the way)
vec3 atmTransmittance( sampler2D lut, float r, float mu ) {
	float rho2 = max( 0.0, ( r - ATM_RG ) * ( r + ATM_RG ) );
	if ( mu < 0.0 && r * r * mu * mu - rho2 >= 0.0 ) return vec3( 0.0 );
	float rho = sqrt( rho2 );
	float d = max( 0.0, -r * mu + sqrt( max( ( ATM_RT - r ) * ( ATM_RT + r ) + r * r * mu * mu, 0.0 ) ) );
	float dMin = ATM_RT - r;
	float dMax = rho + ATM_H;
	float xMu = ( d - dMin ) / max( dMax - dMin, 1.0 );
	float xR = rho / ATM_H;
	vec2 uv = vec2( 0.5 / ATM_TR_SIZE.x + xMu * ( 1.0 - 1.0 / ATM_TR_SIZE.x ), 0.5 / ATM_TR_SIZE.y + xR * ( 1.0 - 1.0 / ATM_TR_SIZE.y ) );
	return texture2D( lut, uv ).rgb;
}

vec3 atmMultiScattering( sampler2D lut, float r, float mus ) {
	vec2 uv = vec2( clamp( mus * 0.5 + 0.5, 0.0, 1.0 ), clamp( ( r - ATM_RG ) / ( ATM_RT - ATM_RG ), 0.0, 1.0 ) );
	return texture2D( lut, uv ).rgb;
}

// sky-view LUT parameterisation (Hillaire 2020): u = azimuth from the sun (sqrt-warped),
// v = zenith angle, warped to put resolution at the horizon; camera altitude h.
vec2 atmSkyLutUv( vec3 dir, vec3 sunDir, float h, vec2 size ) {
	float r = ATM_RG + h;
	float vHorizon = sqrt( h * ( 2.0 * ATM_RG + h ) );
	float beta = acos( clamp( vHorizon / r, -1.0, 1.0 ) );
	float zha = ATM_PI - beta;
	float vza = acos( clamp( dir.y, -1.0, 1.0 ) );
	float v;
	if ( vza < zha ) {
		float c = 1.0 - vza / zha;
		v = ( 1.0 - sqrt( max( c, 0.0 ) ) ) * 0.5;
	} else {
		float c = ( vza - zha ) / beta;
		v = sqrt( max( c, 0.0 ) ) * 0.5 + 0.5;
	}
	vec2 dh = dir.xz;
	vec2 sh = sunDir.xz;
	float l = dot( dh, dh ) * dot( sh, sh );
	float cosPhi = l > 1e-12 ? dot( dh, sh ) * inversesqrt( l ) : 1.0;
	float u = sqrt( max( 0.0, -cosPhi * 0.5 + 0.5 ) );
	return vec2( 0.5 / size.x + u * ( 1.0 - 1.0 / size.x ), 0.5 / size.y + v * ( 1.0 - 1.0 / size.y ) );
}
`;
}

/** Fullscreen-triangle vertex shader for LUT passes. */
export const LUT_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
	vUv = uv;
	gl_Position = vec4( position.xy, 0.0, 1.0 );
}
`;

export function skyLutFragment(steps = 30) {
  return /* glsl */ `
uniform sampler2D uTransLUT;
uniform sampler2D uMsLUT;
uniform float uCamH;
uniform float uSunY;
uniform vec2 uSize;
varying vec2 vUv;
${atmosphereGLSL()}
void main() {
	vec2 uv = clamp( ( vUv - 0.5 / uSize ) / ( 1.0 - 1.0 / uSize ), 0.0, 1.0 );
	float h = max( uCamH, 0.5 );
	float r = ATM_RG + h;
	float vHorizon = sqrt( h * ( 2.0 * ATM_RG + h ) );
	float beta = acos( clamp( vHorizon / r, -1.0, 1.0 ) );
	float zha = ATM_PI - beta;
	float vza;
	if ( uv.y < 0.5 ) {
		float c = 1.0 - 2.0 * uv.y;
		vza = zha * ( 1.0 - c * c );
	} else {
		float c = uv.y * 2.0 - 1.0;
		vza = zha + beta * c * c;
	}
	float cu = uv.x * uv.x;
	float cosPhi = -( cu * 2.0 - 1.0 );
	float sinPhi = sqrt( max( 0.0, 1.0 - cosPhi * cosPhi ) );
	vec3 v = vec3( sin( vza ) * sinPhi, cos( vza ), sin( vza ) * cosPhi );
	vec3 s = vec3( 0.0, uSunY, sqrt( max( 0.0, 1.0 - uSunY * uSunY ) ) );

	float disc = r * r * v.y * v.y - h * ( 2.0 * ATM_RG + h );
	float tG = ( v.y < 0.0 && disc >= 0.0 ) ? max( 0.0, -r * v.y - sqrt( disc ) ) : -1.0;
	float tTop = max( 0.0, -r * v.y + sqrt( max( ( ATM_RT - r ) * ( ATM_RT + r ) + r * r * v.y * v.y, 0.0 ) ) );
	float tMax = tG >= 0.0 ? tG : tTop;
	float nu = dot( v, s );
	float pR = atmRayleighPhase( nu );
	float pM = atmMiePhase( nu );
	vec3 L = vec3( 0.0 );
	vec3 T = vec3( 1.0 );
	float tPrev = 0.0;
	for ( int i = 0; i < ${steps}; i ++ ) {
		float a = float( i + 1 ) / ${steps}.0;
		float t1 = tMax * a * a;
		float dt = t1 - tPrev;
		float t = tPrev + 0.3 * dt;
		tPrev = t1;
		vec3 p = vec3( 0.0, r, 0.0 ) + v * t;
		float pr = length( p );
		float pmus = dot( p, s ) / pr;
		vec3 rayS;
		float mieS;
		vec3 ext = atmExtinction( pr - ATM_RG, rayS, mieS );
		vec3 Ts = atmTransmittance( uTransLUT, pr, pmus );
		vec3 ms = atmMultiScattering( uMsLUT, pr, pmus );
		vec3 S = Ts * ( rayS * pR + mieS * pM ) + ms * ( rayS + mieS );
		vec3 e = exp( -ext * dt );
		L += T * S * ( 1.0 - e ) / ext;
		T *= e;
	}
	gl_FragColor = vec4( L, dot( T, vec3( 1.0 / 3.0 ) ) );
}
`;
}

/** Sky dome around the camera: LUT sky + sun disc + moon + night sky + Karl seen from inside. */
export const DOME_VERTEX = /* glsl */ `
varying vec3 vDir;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
	vDir = position;
	vec4 mvPosition = viewMatrix * vec4( cameraPosition + position * 5000.0, 1.0 );
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
}
`;

export function domeFragment() {
  return /* glsl */ `
uniform sampler2D uSkyLUT;
uniform vec4 uLut; // x camera altitude of the LUT, yz LUT size
uniform vec3 uSunDirection;
uniform vec3 uMoonDirection;
uniform vec4 uSkyScale; // x sky radiance scale, y sun disc radiance, z moon disc radiance, w moon size factor
uniform vec3 uSunDisc; // sun colour through the atmosphere (transmittance) at the camera
uniform vec3 uNightZenith;
uniform vec3 uNightHorizon;
uniform vec3 uGround; // radiance of the distant sea/land below the horizon
uniform vec4 uMoonShade; // x earthshine, y albedo contrast
varying vec3 vDir;
#include <common>
#include <logdepthbuf_pars_fragment>
${atmosphereGLSL()}
#include <env_fog_pars>

float domeHash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float domeNoise( vec2 p ) {
	vec2 i = floor( p ); vec2 f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( domeHash( i ), domeHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( domeHash( i + vec2( 0.0, 1.0 ) ), domeHash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
}

void main() {
	#include <logdepthbuf_fragment>
	vec3 dir = normalize( vDir );
	vec4 sky = texture2D( uSkyLUT, atmSkyLutUv( dir, uSunDirection, uLut.x, uLut.yz ) );
	vec3 col = sky.rgb * uSkyScale.x;

	// below the planet's horizon: the distant sea seen through the atmosphere
	float h = max( uLut.x, 0.5 );
	float horizonCos = -sqrt( h * ( 2.0 * ATM_RG + h ) ) / ( ATM_RG + h );
	float below = smoothstep( horizonCos + 0.002, horizonCos - 0.004, dir.y );
	col += uGround * sky.a * below;

	// night sky: deep blue, a little lighter (and warmer: city glow) toward the horizon
	float up = max( dir.y, 0.0 );
	col += mix( uNightHorizon, uNightZenith, pow( up, 0.45 ) ) * ( 1.0 - below * 0.7 );

	// sun disc with limb darkening (a touch larger than the real 0.53° so it reads on screen)
	float cs = dot( dir, uSunDirection );
	float sunR = 0.0062;
	float sd = acos( clamp( cs, -1.0, 1.0 ) ) / sunR;
	if ( sd < 1.2 ) {
		float mu = sqrt( max( 0.0, 1.0 - sd * sd ) );
		float limb = 0.4 + 0.6 * mu;
		float edge = 1.0 - smoothstep( 0.92, 1.08, sd );
		col += uSunDisc * uSkyScale.y * limb * edge * ( 1.0 - below );
	}

	// moon: lit sphere impostor (true phase and terminator from the sun direction), with maria
	float moonR = 0.00452 * uSkyScale.w;
	float cm = dot( dir, uMoonDirection );
	if ( cm > cos( moonR * 1.3 ) && uSkyScale.z > 0.0 ) {
		vec3 q = ( dir - uMoonDirection * cm ) / sin( moonR );
		float q2 = dot( q, q );
		float inside = 1.0 - smoothstep( 0.86, 1.0, q2 );
		vec3 n = q - uMoonDirection * sqrt( max( 0.0, 1.0 - q2 ) );
		float lit = smoothstep( -0.04, 0.12, dot( n, uSunDirection ) );
		// maria: stable frame on the disc
		vec3 tx = normalize( cross( uMoonDirection, vec3( 0.0, 1.0, 0.0 ) ) + vec3( 1e-5 ) );
		vec3 ty = cross( tx, uMoonDirection );
		vec2 mp = vec2( dot( q, tx ), dot( q, ty ) );
		float maria = domeNoise( mp * 2.6 + 3.1 ) * 0.6 + domeNoise( mp * 6.0 + 7.3 ) * 0.4;
		float albedo = 1.0 - uMoonShade.y * smoothstep( 0.45, 0.75, maria );
		vec3 moonCol = vec3( 1.0, 0.97, 0.92 ) * albedo * ( lit + uMoonShade.x );
		col = mix( col, col * 0.2 + moonCol * uSkyScale.z, inside );
	}

	// Karl the Fog / cloud whiteout seen from where the camera is
	vec3 cam = cameraPosition;
	float dist = dir.y < -1e-4 ? min( cam.y / -dir.y, 60000.0 ) : 1e6;
	vec3 T = vec3( 1.0 );
	vec3 L = vec3( 0.0 );
	envKarl( cam, dir, dist, T, L );
	envCloudFog( 1e5, T, L );
	col = col * T + L;

	gl_FragColor = vec4( col, 1.0 );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}
`;
}

/** Environment-map source (PMREM): sky without discs, ground below the horizon. */
export function envFragment() {
  return /* glsl */ `
uniform sampler2D uSkyLUT;
uniform vec4 uLut;
uniform vec3 uSunDirection;
uniform vec4 uSkyScale;
uniform vec3 uNightZenith;
uniform vec3 uNightHorizon;
uniform vec3 uGround;
varying vec3 vDir;
${atmosphereGLSL()}
void main() {
	vec3 dir = normalize( vDir );
	vec4 sky = texture2D( uSkyLUT, atmSkyLutUv( dir, uSunDirection, uLut.x, uLut.yz ) );
	vec3 col = sky.rgb * uSkyScale.x;
	float up = max( dir.y, 0.0 );
	col += mix( uNightHorizon, uNightZenith, pow( up, 0.45 ) );
	// the ground seen from the aircraft: sea/land radiance fading into the horizon haze
	float g = smoothstep( 0.0, -0.08, dir.y );
	col = mix( col, uGround + sky.rgb * uSkyScale.x * 0.35, g );
	gl_FragColor = vec4( col, 1.0 );
}
`;
}

export const ENV_VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
	vDir = normalize( ( modelMatrix * vec4( position, 0.0 ) ).xyz );
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}
`;
