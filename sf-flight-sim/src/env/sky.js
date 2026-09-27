// Sky dome (samples the atmosphere LUT, draws sun disc + moon with phase), star field.
// The dome is rendered first (renderOrder -1e6, no depth test/write) and is centred on the camera in
// the vertex shader (view rotation only), so it never clips and never lags behind the camera.
import * as THREE from 'three';
import { fogUniforms } from './fog.js';
import { rng } from './noise.js';

export const SKY_LOOKUP_GLSL = /* glsl */ `
uniform sampler2D skyLut;
uniform vec2 skySunH;
vec3 skyLookup( vec3 d ) {
	float el = asin( clamp( d.y, 0.0, 1.0 ) );
	float hl = length( d.xz );
	float c = hl > 1e-4 ? dot( d.xz / hl, skySunH ) : 1.0;
	float phi = acos( clamp( c, -1.0, 1.0 ) );
	return textureLod( skyLut, vec2( sqrt( phi * 0.31830989 ), sqrt( el * 0.63661977 ) ), 0.0 ).rgb;
}
`;

const DOME_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vDir;
void main() {
	vDir = position;
	vec3 v = mat3( viewMatrix ) * position * 1000.0;
	gl_Position = projectionMatrix * vec4( v, 1.0 );
	#include <logdepthbuf_vertex>
}
`;

const DOME_FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
#include <fog_pars_fragment>
${SKY_LOOKUP_GLSL}
uniform vec3 sunDir;
uniform vec3 sunDisc;      // HDR radiance of the solar disc
uniform vec3 sunHalo;      // HDR colour of the aureole
uniform vec3 moonDir;
uniform vec3 moonColor;    // HDR radiance of the lit lunar surface
uniform vec3 moonGlow;
uniform vec3 overcast;     // grey the sky tends to with full cloud cover
uniform float overcastAmt;
varying vec3 vDir;

float hash12( vec2 p ) {
	vec3 p3 = fract( vec3( p.xyx ) * 0.1031 );
	p3 += dot( p3, p3.yzx + 33.33 );
	return fract( ( p3.x + p3.y ) * p3.z );
}
float vnoise( vec2 p ) {
	vec2 i = floor( p );
	vec2 f = fract( p );
	f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( hash12( i ), hash12( i + vec2( 1, 0 ) ), f.x ), mix( hash12( i + vec2( 0, 1 ) ), hash12( i + vec2( 1, 1 ) ), f.x ), f.y );
}

void main() {
	vec3 d = normalize( vDir );
	vec3 col = skyLookup( d );
	// overcast: flatten & grey the sky with heavy cloud cover
	col = mix( col, overcast * ( 0.75 + 0.35 * clamp( d.y, 0.0, 1.0 ) ), overcastAmt );
	// below the horizon: the LUT returns the horizon colour of this azimuth (= the fog colour)
	float below = smoothstep( 0.0, -0.08, d.y );
	col *= 1.0 - 0.06 * below;

	// --- sun disc + aureole
	float cosT = dot( d, sunDir );
	float ang = sqrt( max( 0.0, 2.0 * ( 1.0 - cosT ) ) ); // ~ angle (rad)
	float sunR = 0.0052;
	float r = ang / sunR;
	float limb = sqrt( max( 0.0, 1.0 - r * r ) );
	float disc = smoothstep( 1.0, 0.85, r ) * ( 0.45 + 0.55 * limb );
	float vis = ( 1.0 - below ) * ( 1.0 - overcastAmt * 0.9 );
	col += sunDisc * disc * vis;
	col += sunHalo * ( exp( -ang * 38.0 ) * 0.9 + exp( -ang * 7.0 ) * 0.25 ) * vis;

	// --- moon (phase from the sun direction)
	float cosM = dot( d, moonDir );
	float angM = sqrt( max( 0.0, 2.0 * ( 1.0 - cosM ) ) );
	float moonR = 0.0105; // ~2x real size: reads better on screen
	if ( angM < moonR * 1.2 ) {
		vec3 mr = normalize( cross( moonDir, vec3( 0.0, 1.0, 0.0 ) ) );
		vec3 mu = cross( mr, moonDir );
		vec2 q = vec2( dot( d, mr ), dot( d, mu ) ) / moonR;
		float rq = length( q );
		float z = sqrt( max( 0.0, 1.0 - rq * rq ) );
		vec3 n = mr * q.x + mu * q.y - moonDir * z;
		float lit = smoothstep( -0.04, 0.12, dot( n, sunDir ) );
		float maria = 0.62 + 0.38 * smoothstep( 0.35, 0.7, vnoise( q * 2.3 + 4.0 ) * 0.7 + vnoise( q * 6.0 ) * 0.3 );
		float edge = smoothstep( 1.0, 0.94, rq );
		col = mix( col, col * 0.3 + moonColor * maria * lit, edge * vis );
	}
	col += moonGlow * ( exp( -angM * 60.0 ) * 0.6 + exp( -angM * 9.0 ) * 0.12 ) * vis;

	gl_FragColor = vec4( col, 1.0 );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#ifdef USE_FOG
		if ( envFog.enabled > 0.5 ) {
			vec4 m = envMarine( cameraPosition, d, 150000.0 );
			if ( m.a < 0.999 ) gl_FragColor.rgb = mix( gl_FragColor.rgb, envFogEncode( m.rgb / max( 1.0 - m.a, 1e-4 ) ), 1.0 - m.a );
		}
	#endif
	#include <logdepthbuf_fragment>
}
`;

const STAR_VERT = /* glsl */ `
#include <common>
attribute float aMag;
attribute vec3 aColor;
uniform mat3 uEq;
uniform float uNight;
uniform float uPixelRatio;
uniform float uTime;
varying vec3 vColor;
varying float vAlpha;
varying vec3 vDir;
void main() {
	vec3 d = uEq * position;
	vDir = d;
	vec3 v = mat3( viewMatrix ) * d * 900.0;
	gl_Position = projectionMatrix * vec4( v, 1.0 );
	float ext = smoothstep( -0.01, 0.3, d.y );
	float tw = 0.75 + 0.25 * sin( uTime * ( 2.0 + aMag * 9.0 ) + position.x * 431.0 + position.z * 173.0 );
	vAlpha = uNight * ext * mix( 1.0, tw, smoothstep( 0.5, 0.0, d.y ) * 0.6 + 0.4 );
	gl_PointSize = ( 1.0 + 2.4 * aMag ) * uPixelRatio;
	vColor = aColor * ( 0.35 + 2.6 * aMag * aMag );
}
`;

const STAR_FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
varying vec3 vColor;
varying float vAlpha;
varying vec3 vDir;
void main() {
	vec2 c = gl_PointCoord - 0.5;
	float a = smoothstep( 0.5, 0.1, length( c ) ) * vAlpha;
	if ( a < 0.004 ) discard;
	#ifdef USE_FOG
		if ( envFog.enabled > 0.5 ) a *= envMarine( cameraPosition, normalize( vDir ), 150000.0 ).a;
	#endif
	gl_FragColor = vec4( vColor * a, 1.0 );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	gl_FragDepth = 1.0; // at the far plane: every opaque object occludes the stars
}
`;

/**
 * @param {THREE.Texture} lutTexture
 */
export function createSky(lutTexture) {
  const group = new THREE.Group();
  group.name = 'env:sky';

  const domeUniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    ...fogUniforms,
    skyLut: { value: lutTexture },
    skySunH: { value: new THREE.Vector2(1, 0) },
    sunDir: { value: new THREE.Vector3(0, 1, 0) },
    sunDisc: { value: new THREE.Color(0, 0, 0) },
    sunHalo: { value: new THREE.Color(0, 0, 0) },
    moonDir: { value: new THREE.Vector3(0, -1, 0) },
    moonColor: { value: new THREE.Color(0, 0, 0) },
    moonGlow: { value: new THREE.Color(0, 0, 0) },
    overcast: { value: new THREE.Color(0.5, 0.5, 0.5) },
    overcastAmt: { value: 0 },
  };
  const domeMat = new THREE.ShaderMaterial({
    name: 'env:skyDome',
    uniforms: domeUniforms,
    vertexShader: DOME_VERT,
    fragmentShader: DOME_FRAG,
    side: THREE.BackSide,
    depthTest: false,
    depthWrite: false,
    fog: true,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), domeMat);
  dome.name = 'env:skyDome';
  dome.frustumCulled = false;
  dome.renderOrder = -1e6;
  dome.matrixAutoUpdate = false;
  group.add(dome);

  // --- stars: random sky with a realistic-ish magnitude distribution (city-washed)
  const N = 2600;
  const pos = new Float32Array(N * 3);
  const mag = new Float32Array(N);
  const colr = new Float32Array(N * 3);
  const r = rng(4242);
  for (let i = 0; i < N; i++) {
    const zz = r() * 2 - 1;
    const t = r() * Math.PI * 2;
    const s = Math.sqrt(1 - zz * zz);
    pos[i * 3] = s * Math.cos(t);
    pos[i * 3 + 1] = zz;
    pos[i * 3 + 2] = s * Math.sin(t);
    mag[i] = Math.pow(r(), 7.5); // few bright, many faint
    const temp = r();
    const c =
      temp < 0.15 ? [0.75, 0.85, 1.0] : temp < 0.7 ? [1.0, 0.98, 0.95] : temp < 0.9 ? [1.0, 0.9, 0.75] : [1.0, 0.78, 0.6];
    colr.set(c, i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  starGeo.setAttribute('aMag', new THREE.BufferAttribute(mag, 1));
  starGeo.setAttribute('aColor', new THREE.BufferAttribute(colr, 3));
  const starUniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    ...fogUniforms,
    uEq: { value: new THREE.Matrix3() },
    uNight: { value: 0 },
    uPixelRatio: { value: 1 },
    uTime: { value: 0 },
  };
  const starMat = new THREE.ShaderMaterial({
    name: 'env:stars',
    uniforms: starUniforms,
    vertexShader: STAR_VERT,
    fragmentShader: STAR_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    fog: true,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.name = 'env:stars';
  stars.frustumCulled = false;
  stars.renderOrder = -1e6;
  stars.matrixAutoUpdate = false;
  group.add(stars);

  return {
    group,
    dome,
    stars,
    uniforms: domeUniforms,
    starUniforms,
    dispose() {
      dome.geometry.dispose();
      domeMat.dispose();
      starGeo.dispose();
      starMat.dispose();
    },
  };
}
