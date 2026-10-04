// Physically-based daylight: Preetham analytic sky (same maths as three/addons Sky, refactored into a reusable
// GLSL function), a procedural cumulus + cirrus cloud layer, sun colour/intensity calibrated against the sky
// irradiance, and fitted aerial-perspective constants shared by the fog chunk and the far-field shaders.
import * as THREE from 'three';

const PI = Math.PI;
const TOTAL_RAYLEIGH = [5.804542996261093e-6, 1.3562911419845635e-5, 3.0265902468824876e-5];
const MIE_CONST = [1.8399918514433978e14, 2.7798023919660528e14, 4.0790479543861094e14];

// Global radiometric scale so that a good tone-mapping exposure is ~1 (keeps emissive values of other modules sane).
export const SKY_SCALE = 0.14;

export const TIME_PRESETS = {
  // late afternoon, sun in the WNW behind turn 3/4 (world -x = west, -z = north)
  afternoon: { elevation: 31, azimuth: -112, turbidity: 5.5, rayleigh: 1.6, mieCoefficient: 0.0045, mieG: 0.8, cloudCover: 0.3, whiten: 0.22 },
  // low golden sun for backlit shots
  sunset: { elevation: 7.5, azimuth: -100, turbidity: 6.5, rayleigh: 2.2, mieCoefficient: 0.006, mieG: 0.82, cloudCover: 0.38, whiten: 0.1 },
  noon: { elevation: 62, azimuth: -170, turbidity: 4.5, rayleigh: 1.4, mieCoefficient: 0.004, mieG: 0.8, cloudCover: 0.25, whiten: 0.2 },
};

export function computeSkyParams(opt) {
  const el = (opt.elevation * PI) / 180, az = (opt.azimuth * PI) / 180;
  // azimuth measured from +z towards +x
  const sunDir = new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).normalize();
  const sunE = 1000 * Math.max(0, 1 - Math.exp(-((1.6110731556870734 - Math.acos(sunDir.y)) / 1.5)));
  const betaR = new THREE.Vector3(...TOTAL_RAYLEIGH.map((v) => v * opt.rayleigh));
  const c = 0.2 * opt.turbidity * 10e-18;
  const betaM = new THREE.Vector3(...MIE_CONST.map((v) => 0.434 * c * v * opt.mieCoefficient));
  const p = { ...opt, sunDir, sunE, betaR, betaM, g: opt.mieG };
  p.sunColor = sunColorFor(opt.elevation);
  // calibrate: horizontal sky irradiance, sun intensity from a clear-sky direct/diffuse ratio
  const E = skyIrradiance(p);
  p.skyIrradiance = E;
  const Ey = 0.2126 * E[0] + 0.7152 * E[1] + 0.0722 * E[2];
  // direct-normal / diffuse-horizontal: ~7 for a hazy clear sky at mid elevations, lower near the horizon
  const ratio = 2.5 + 5.0 * Math.min(1, Math.sin(el) / 0.5);
  p.sunIntensity = ratio * Ey;
  p.aerial = fitAerial(p);
  return p;
}

// Correlated-colour approximation of the direct sun through the atmosphere (linear RGB, max = 1)
function sunColorFor(elevDeg) {
  const m = 1 / (Math.sin((Math.max(elevDeg, 1) * PI) / 180) + 0.15 * Math.pow(Math.max(elevDeg, 1) + 3.885, -1.253)); // air mass
  // simple per-channel optical depth for a moderately hazy atmosphere
  const tau = [0.09, 0.15, 0.26];
  const c = tau.map((t) => Math.exp(-t * m));
  const mx = Math.max(...c);
  return new THREE.Color(c[0] / mx, c[1] / mx, c[2] / mx);
}

// --- CPU port of the sky radiance (identical to SKY_GLSL without clouds), scaled by SKY_SCALE
export function skyRadiance(p, d, out = [0, 0, 0]) {
  const dy = Math.max(0, d.y);
  const zen = Math.acos(dy);
  const inv = 1 / (Math.cos(zen) + 0.15 * Math.pow(93.885 - (zen * 180) / PI, -1.253));
  const sR = 8400 * inv, sM = 1250 * inv;
  const cosT = d.x * p.sunDir.x + d.y * p.sunDir.y + d.z * p.sunDir.z;
  const rP = (3 / (16 * PI)) * (1 + Math.pow(cosT * 0.5 + 0.5, 2));
  const g2 = p.g * p.g;
  const mP = (1 / (4 * PI)) * (1 - g2) / Math.pow(1 - 2 * p.g * cosT + g2, 1.5);
  const bR = [p.betaR.x, p.betaR.y, p.betaR.z], bM = [p.betaM.x, p.betaM.y, p.betaM.z];
  const fade = Math.min(1, Math.max(0, Math.pow(1 - p.sunDir.y, 5)));
  for (let i = 0; i < 3; i++) {
    const Fex = Math.exp(-(bR[i] * sR + bM[i] * sM));
    const r = (bR[i] * rP + bM[i] * mP) / (bR[i] + bM[i]);
    let Lin = Math.pow(p.sunE * r * (1 - Fex), 1.5);
    Lin *= 1 + (Math.pow(p.sunE * r * Fex, 0.5) - 1) * fade;
    out[i] = ((Lin + 0.1 * Fex) * 0.04 + [0, 0.0003, 0.00075][i]) * SKY_SCALE;
  }
  // whitening (multiple scattering / smog the single-scattering model lacks)
  const y = 0.2126 * out[0] + 0.7152 * out[1] + 0.0722 * out[2];
  const w = p.whiten * (0.6 + 0.4 * (1 - dy));
  for (let i = 0; i < 3; i++) out[i] = out[i] * (1 - w) + y * w * 1.02;
  return out;
}

function skyIrradiance(p) {
  const E = [0, 0, 0], n = 48, d = new THREE.Vector3(), L = [0, 0, 0];
  for (let a = 0; a < n; a++) for (let b = 0; b < n / 2; b++) {
    const th = ((b + 0.5) / (n / 2)) * (PI / 2), ph = ((a + 0.5) / n) * 2 * PI;
    d.set(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph));
    skyRadiance(p, d, L);
    const dw = Math.sin(th) * (PI / 2 / (n / 2)) * ((2 * PI) / n);
    for (let i = 0; i < 3; i++) E[i] += L[i] * Math.cos(th) * dw;
  }
  return E;
}

// Fit the horizon radiance as base + sunLobe * hgN(mu) so the fog colour matches the sky at the horizon.
function fitAerial(p) {
  const g = 0.72;
  const hg = (mu) => (1 - g * g) / Math.pow(1 + g * g - 2 * g * mu, 1.5) / ((1 - g * g) / Math.pow(1 + g * g - 2 * g, 1.5)); // 1 at mu=1
  const rows = [];
  const d = new THREE.Vector3(), L = [0, 0, 0];
  for (let a = 0; a < 72; a++) {
    const ph = (a / 72) * 2 * PI;
    d.set(Math.cos(ph), 0.035, Math.sin(ph)).normalize();
    skyRadiance(p, d, L);
    const mu = d.dot(p.sunDir);
    rows.push([hg(mu), L[0], L[1], L[2]]);
  }
  const base = [0, 0, 0], sun = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    let s1 = 0, sx = 0, sxx = 0, sy = 0, sxy = 0;
    for (const r of rows) { s1++; sx += r[0]; sxx += r[0] * r[0]; sy += r[c + 1]; sxy += r[0] * r[c + 1]; }
    const det = s1 * sxx - sx * sx;
    sun[c] = Math.max(0, (s1 * sxy - sx * sy) / det);
    base[c] = Math.max(0, (sy - sun[c] * sx) / s1);
  }
  return {
    color: new THREE.Vector3(...base), sunColor: new THREE.Vector3(...sun), g,
    // LA basin haze: extinction at ground level (1/m) and scale height (m)
    sigma: p.hazeSigma ?? 7.5e-5, height: p.hazeHeight ?? 1200,
  };
}

// ---------------------------------------------------------------------------------------------- GLSL
// Shared analytic sky. Uniforms: uSunDir, uBetaR, uBetaM, uSunE, uMieG, uWhiten.
export const SKY_PARS_GLSL = /* glsl */`
uniform vec3 uSunDir;
uniform vec3 uBetaR;
uniform vec3 uBetaM;
uniform float uSunE;
uniform float uMieG;
uniform float uWhiten;
const float SKY_SCALE = ${SKY_SCALE.toFixed(5)};
vec3 skyRadiance( vec3 direction, out vec3 Fex, out float cosTheta ) {
  float dy = max( 0.0, direction.y );
  float zenithAngle = acos( dy );
  float inv = 1.0 / ( cos( zenithAngle ) + 0.15 * pow( 93.885 - ( ( zenithAngle * 180.0 ) / 3.14159265 ), -1.253 ) );
  float sR = 8.4E3 * inv;
  float sM = 1.25E3 * inv;
  Fex = exp( -( uBetaR * sR + uBetaM * sM ) );
  cosTheta = dot( direction, uSunDir );
  float rPhase = 0.05968310365946075 * ( 1.0 + pow( cosTheta * 0.5 + 0.5, 2.0 ) );
  float g2 = uMieG * uMieG;
  float mPhase = 0.07957747154594767 * ( ( 1.0 - g2 ) / pow( 1.0 - 2.0 * uMieG * cosTheta + g2, 1.5 ) );
  vec3 ratio = ( uBetaR * rPhase + uBetaM * mPhase ) / ( uBetaR + uBetaM );
  vec3 Lin = pow( uSunE * ratio * ( 1.0 - Fex ), vec3( 1.5 ) );
  Lin *= mix( vec3( 1.0 ), pow( uSunE * ratio * Fex, vec3( 0.5 ) ), clamp( pow( 1.0 - uSunDir.y, 5.0 ), 0.0, 1.0 ) );
  vec3 c = ( ( Lin + 0.1 * Fex ) * 0.04 + vec3( 0.0, 0.0003, 0.00075 ) ) * SKY_SCALE;
  float y = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  float w = uWhiten * ( 0.6 + 0.4 * ( 1.0 - dy ) );
  return mix( c, vec3( y * 1.02 ), w );
}
`;

// Clouds: a cumulus deck at ~2.2 km with a two-tap light march and a high cirrus veil.
export const CLOUD_GLSL = /* glsl */`
uniform float uTime;
uniform float uCloudCover;
uniform vec3 uSunColor;
float c_hash( vec2 p ) { vec3 p3 = fract( vec3( p.xyx ) * 0.1031 ); p3 += dot( p3, p3.yzx + 33.33 ); return fract( ( p3.x + p3.y ) * p3.z ); }
float c_noise( vec2 p ) {
  vec2 i = floor( p ), f = fract( p );
  vec2 u = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( c_hash( i ), c_hash( i + vec2( 1, 0 ) ), u.x ), mix( c_hash( i + vec2( 0, 1 ) ), c_hash( i + vec2( 1, 1 ) ), u.x ), u.y );
}
float c_fbm( vec2 p ) {
  float s = 0.0, a = 0.5;
  mat2 r = mat2( 1.6, 1.2, -1.2, 1.6 );
  for ( int i = 0; i < 5; i ++ ) { s += a * c_noise( p ); p = r * p; a *= 0.5; }
  return s;
}
vec2 c_hash2( vec2 p ) { vec3 p3 = fract( vec3( p.xyx ) * vec3( 0.1031, 0.1030, 0.0973 ) ); p3 += dot( p3, p3.yzx + 33.33 ); return fract( ( p3.xx + p3.yz ) * p3.zy ); }
float c_worley( vec2 p ) {
  vec2 i = floor( p ), f = fract( p );
  float d = 1.0;
  for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ ) {
    vec2 o = vec2( float( x ), float( y ) );
    vec2 r = o + c_hash2( i + o ) * 0.85 + 0.075 - f;
    d = min( d, dot( r, r ) );
  }
  return sqrt( d );
}
// fair-weather cumulus: billowy cellular blobs modulated by a large-scale coverage field
float cumulusDensity( vec2 p ) {
  vec2 q = p * 0.00032 + vec2( uTime * 0.0021, uTime * 0.0006 );
  float region = c_fbm( q * 0.35 + 7.1 );
  float cov = uCloudCover + ( region - 0.5 ) * 0.7;
  float b1 = 1.0 - c_worley( q * 1.3 );
  float b2 = 1.0 - c_worley( q * 3.1 + 1.7 );
  float b3 = c_noise( q * 9.0 );
  float n = b1 * 0.55 + b2 * 0.3 + b3 * 0.15;
  n = n * ( 0.65 + 0.7 * region );
  n -= 0.06 * c_noise( q * 23.0 );
  return smoothstep( 1.0 - cov, 1.0 - cov + 0.24, n );
}
float cirrus( vec2 p ) {
  // thin fibrous veil: stretched along one wind direction, no domain warping
  vec2 q = p * vec2( 0.00005, 0.00021 ) + vec2( uTime * 0.0009, 0.0 );
  float n = c_fbm( q ) * 0.7 + c_fbm( q * vec2( 1.0, 3.0 ) + 5.0 ) * 0.3;
  float big = c_noise( p * 0.00002 + 2.0 );
  return smoothstep( 0.52, 0.8, n ) * smoothstep( 0.45, 0.75, big ) * 0.22;
}
// returns premultiplied cloud colour (rgb) and coverage (a)
vec4 cloudLayer( vec3 dir, vec3 sky, vec3 Fex, float cosTheta, vec3 camPos ) {
  if ( dir.y <= 0.004 ) return vec4( 0.0 );
  vec3 sunCol = uSunColor;
  vec3 amb = sky * 0.55 + vec3( 0.03, 0.035, 0.045 ) * SKY_SCALE / 0.14;
  float hg = 0.25 + 1.6 * pow( max( cosTheta, 0.0 ), 12.0 );
  // cumulus
  float t = ( 2200.0 - camPos.y ) / dir.y;
  vec2 p = camPos.xz + dir.xz * t;
  float d = cumulusDensity( p );
  vec4 res = vec4( 0.0 );
  if ( d > 0.001 ) {
    vec2 ls = uSunDir.xz / max( uSunDir.y, 0.12 ) * 260.0;
    float l1 = cumulusDensity( p + ls * 0.35 ), l2 = cumulusDensity( p + ls );
    float shade = exp( -( l1 * 1.4 + l2 * 1.1 ) * 1.6 );
    float base = mix( 1.0, 0.55, smoothstep( 0.2, 1.0, d ) );
    vec3 c = sunCol * ( 0.18 + 1.15 * shade ) * hg * base + amb * ( 1.0 - 0.45 * d );
    float a = smoothstep( 0.0, 0.55, d ) * 0.97;
    float haze = 1.0 - exp( -t * 0.000035 );
    c = mix( c, sky, haze );
    a *= smoothstep( 0.03, 0.12, dir.y );
    res = vec4( c * a, a );
  }
  // cirrus veil
  float t2 = ( 9000.0 - camPos.y ) / dir.y;
  float ci = cirrus( camPos.xz + dir.xz * t2 ) * smoothstep( 0.05, 0.3, dir.y );
  vec3 cc = sunCol * 0.9 * ( 0.6 + 0.8 * hg ) + amb;
  res.rgb += ( 1.0 - res.a ) * cc * ci;
  res.a += ( 1.0 - res.a ) * ci;
  return res;
}
`;

export function skyUniforms(p) {
  const sunColLin = p.sunColor.clone().multiplyScalar(p.sunIntensity / PI * 0.85);
  return {
    uSunDir: { value: p.sunDir.clone() },
    uBetaR: { value: p.betaR.clone() },
    uBetaM: { value: p.betaM.clone() },
    uSunE: { value: p.sunE },
    uMieG: { value: p.g },
    uWhiten: { value: p.whiten },
    uTime: { value: 0 },
    uCloudCover: { value: p.cloudCover },
    uSunColor: { value: new THREE.Vector3(sunColLin.r, sunColLin.g, sunColLin.b) },
    uShowSun: { value: 1 },
    uCloudsOn: { value: 1 },
  };
}

export function createSkyDome(p, uniforms) {
  const mat = new THREE.ShaderMaterial({
    name: 'LAIS-Sky',
    uniforms,
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 wp = modelMatrix * vec4( position, 1.0 );
        gl_Position = projectionMatrix * viewMatrix * vec4( cameraPosition + ( wp.xyz - cameraPosition ), 1.0 );
        gl_Position.z = gl_Position.w;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vDir;
      uniform float uShowSun;
      uniform float uCloudsOn;
      ${SKY_PARS_GLSL}
      ${CLOUD_GLSL}
      void main() {
        vec3 dir = normalize( vDir );
        vec3 Fex; float cosT;
        vec3 sky = skyRadiance( dir, Fex, cosT );
        vec3 col = sky;
        // sun disc (limb darkened) + corona; hidden behind clouds
        float sd = smoothstep( 0.999950, 0.999968, cosT );
        vec3 sun = uSunColor * 2600.0 * sd * ( 0.6 + 0.4 * smoothstep( 0.999950, 0.99999, cosT ) );
        if ( uCloudsOn > 0.5 ) {
          vec4 cl = cloudLayer( dir, sky, Fex, cosT, cameraPosition );
          col = col * ( 1.0 - cl.a ) + cl.rgb;
          sun *= ( 1.0 - cl.a );
        }
        col += sun * uShowSun;
        gl_FragColor = vec4( col, 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
  });
  const geo = new THREE.SphereGeometry(1, 48, 24);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.setScalar(5000);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  mesh.name = 'sky';
  // keep the dome centred on the camera
  mesh.onBeforeRender = (r, s, cam) => { mesh.position.copy(cam.position); mesh.updateMatrixWorld(); };
  return mesh;
}
