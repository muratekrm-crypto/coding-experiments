// Star field: the ~150 brightest real stars (J2000 RA hours, Dec degrees, V mag, B-V) so the
// constellations are right, plus a few thousand procedural faint stars concentrated toward the
// galactic plane. Rendered as GL points at the far plane, after the sky dome, additive.
import * as THREE from 'three';
import { ATMO_COMMON } from './atmosphereGLSL.js';

// prettier-ignore
const BRIGHT = [
  [6.752,-16.72,-1.46,0.00],[14.262,19.18,-0.05,1.23],[18.615,38.78,0.03,0.00],[5.278,46.00,0.08,0.80],[5.242,-8.20,0.13,-0.03],
  [7.655,5.23,0.34,0.42],[5.919,7.41,0.50,1.85],[19.846,8.87,0.77,0.22],[4.599,16.51,0.85,1.54],[16.490,-26.43,0.96,1.83],
  [13.420,-11.16,0.97,-0.23],[7.755,28.03,1.14,1.00],[22.961,-29.62,1.16,0.09],[20.690,45.28,1.25,0.09],[10.140,11.97,1.35,-0.11],
  [6.977,-28.97,1.50,-0.21],[7.577,31.89,1.58,0.03],[17.560,-37.10,1.62,-0.22],[5.419,6.35,1.64,-0.22],[5.438,28.61,1.65,-0.13],
  [5.604,-1.20,1.69,-0.18],[22.137,-46.96,1.73,-0.13],[5.679,-1.94,1.77,-0.21],[12.900,55.96,1.77,-0.02],[11.062,61.75,1.79,1.07],
  [3.405,49.86,1.79,0.48],[7.140,-26.39,1.84,0.68],[17.622,-43.00,1.86,0.40],[18.403,-34.38,1.85,-0.03],[13.792,49.31,1.86,-0.19],
  [5.992,44.95,1.90,0.03],[6.629,16.40,1.93,0.00],[6.378,-17.96,1.98,-0.23],[9.460,-8.66,1.98,1.44],[2.530,89.26,1.98,0.60],
  [2.120,23.46,2.00,1.15],[10.333,19.84,2.08,1.15],[0.727,-17.99,2.04,1.02],[18.921,-26.30,2.05,-0.22],[14.111,-36.37,2.06,1.01],
  [1.162,35.62,2.05,1.58],[0.140,29.09,2.06,-0.11],[17.582,12.56,2.07,0.15],[14.845,74.16,2.08,1.47],[5.796,-9.67,2.06,-0.17],
  [11.818,14.57,2.14,0.09],[3.136,40.96,2.10,-0.05],[2.065,42.33,2.10,1.37],[13.399,54.93,2.23,0.02],[13.420,54.99,4.01,0.16],
  [0.675,56.54,2.24,1.17],[17.943,51.49,2.23,1.52],[5.533,-0.30,2.23,-0.22],[0.153,59.15,2.28,0.34],[16.006,-22.62,2.29,-0.12],
  [11.031,56.38,2.37,-0.02],[14.750,27.07,2.37,0.97],[21.736,9.88,2.39,1.52],[23.063,28.08,2.42,1.67],[17.173,-15.72,2.43,0.06],
  [11.897,53.69,2.44,0.00],[7.402,-29.30,2.45,-0.08],[23.079,15.21,2.49,-0.04],[3.038,4.09,2.53,1.64],[11.235,20.52,2.56,0.12],
  [5.546,-17.82,2.58,0.21],[12.263,-17.54,2.59,-0.11],[15.283,-9.38,2.61,-0.07],[15.738,6.43,2.63,1.17],[1.911,20.81,2.64,0.13],
  [1.430,60.24,2.68,0.13],[13.911,18.40,2.68,0.58],[0.945,60.72,2.47,-0.15],[20.370,40.26,2.23,0.67],[20.770,33.97,2.48,1.03],
  [19.512,27.96,3.05,1.13],[19.750,45.13,2.87,-0.03],[21.310,62.59,2.45,0.22],[0.220,15.18,2.83,-0.23],[13.037,10.96,2.83,0.94],
  [14.848,-16.04,2.75,0.15],[16.503,21.49,2.77,0.94],[17.244,14.39,3.10,1.16],[18.835,33.36,3.50,0.00],[18.983,32.69,3.25,-0.05],
  [19.771,10.61,2.72,1.52],[19.922,6.41,3.71,0.86],[21.784,-16.13,2.87,0.29],[21.526,-5.57,2.90,0.83],[22.097,-0.32,2.95,0.98],
  [3.791,24.11,2.87,-0.09],[3.819,24.05,3.62,-0.08],[3.749,24.11,3.70,-0.11],[3.763,24.37,3.87,-0.07],[3.772,23.95,4.18,-0.06],
  [3.753,24.47,4.30,-0.11],[15.345,71.83,3.00,0.05],[14.073,64.38,3.65,-0.05],[21.478,70.56,3.23,-0.22],[1.907,63.67,3.37,-0.15],
  [12.257,57.03,3.31,0.08],[12.934,38.32,2.90,-0.12],[15.578,26.71,2.23,-0.02],[15.032,40.39,3.50,0.96],[14.535,38.31,3.03,0.19],
  [16.688,31.60,2.81,0.65],[17.251,36.81,3.16,1.44],[16.715,38.92,3.48,0.92],[17.005,30.93,3.92,-0.01],[16.619,-10.57,2.56,0.02],
  [16.836,-34.29,2.29,1.15],[16.091,-19.81,2.62,-0.07],[15.981,-26.11,2.89,-0.19],[16.598,-28.22,2.82,-0.25],[18.350,-29.83,2.70,1.38],
  [18.466,-25.42,2.81,1.04],[19.044,-29.88,2.60,0.08],[18.761,-26.99,3.17,-0.11],[18.097,-30.42,2.99,1.00],[19.115,-27.67,3.32,1.19],
  [22.691,10.83,3.40,-0.09],[22.717,30.22,2.94,0.86],[6.383,22.51,2.88,1.64],[9.764,23.77,2.98,0.81],[11.237,15.43,3.33,0.00],
  [10.278,23.42,3.43,0.31],[12.573,-23.40,2.65,0.89],[12.498,-16.52,2.95,-0.05],[12.169,-22.62,3.00,1.33],[17.725,4.57,2.77,1.16],
  [17.507,52.30,2.79,0.98],[16.400,61.51,2.74,0.91],[0.655,30.86,3.27,1.28],[3.902,31.88,2.85,0.12],[3.964,40.01,2.89,-0.18],
  [3.080,53.51,2.93,0.70],[3.715,47.79,3.01,-0.13],[5.995,37.21,2.62,-0.08],[4.950,33.17,2.69,1.53],[5.585,9.93,3.39,-0.16],
  [8.060,-40.00,2.21,-0.27],[5.471,-20.76,2.84,0.82],[5.661,-34.07,2.65,-0.12],[22.711,-46.88,2.10,1.60],[19.090,13.86,2.99,0.01],
  [19.425,3.11,3.36,0.32],[19.104,-4.88,3.43,-0.09],[20.350,-14.78,3.05,0.79],[22.911,-15.82,3.27,0.05],[21.216,30.23,3.21,0.99],
  [23.656,77.63,3.21,1.03],[22.181,58.20,3.35,1.57],[1.885,29.58,3.41,0.49],[2.159,34.99,3.00,0.14],[17.537,86.59,4.36,0.02],
  [16.766,82.04,4.21,0.89],[15.734,77.79,4.29,0.04],[16.292,75.76,4.95,0.37],
];

function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** B-V colour index -> linear RGB (normalised to max 1), via Ballesteros temperature + Planck-ish fit. */
function bvToRgb(bv, out) {
  const T = 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62));
  // Approximate CIE-based blackbody -> sRGB (Tanner Helland fit, then to linear)
  const t = T / 100;
  let r, g, b;
  if (t <= 66) { r = 255; g = 99.4708025861 * Math.log(t) - 161.1195681661; b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307; }
  else { r = 329.698727446 * Math.pow(t - 60, -0.1332047592); g = 288.1221695283 * Math.pow(t - 60, -0.0755148492); b = 255; }
  const lin = (v) => { v = Math.min(255, Math.max(0, v)) / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  out[0] = lin(r); out[1] = lin(g); out[2] = lin(b);
  const m = Math.max(out[0], out[1], out[2]);
  // stars look far less saturated to the eye than their Planck colour; keep a hint of it
  for (let i = 0; i < 3; i++) out[i] = 0.55 + 0.45 * (out[i] / m);
  return out;
}

function eqVec(raH, decD, out, o) {
  const ra = (raH * 15 * Math.PI) / 180, dec = (decD * Math.PI) / 180;
  out[o] = Math.cos(dec) * Math.cos(ra); out[o + 1] = Math.cos(dec) * Math.sin(ra); out[o + 2] = Math.sin(dec);
}

/**
 * Creates the star Points object. `uniforms` must provide the atmosphere uniforms (uTransLUT...).
 * Returns { points, uniforms } — update uniforms.uEqToWorld (Matrix3), uStarBrightness, uTime.
 */
export function createStars(atmoUniforms, count = 4500) {
  const rnd = mulberry32(20260927);
  const n = BRIGHT.length + count;
  const pos = new Float32Array(n * 3), mag = new Float32Array(n), col = new Float32Array(n * 3);
  const c = [0, 0, 0];
  let k = 0;
  for (const [ra, dec, m, bv] of BRIGHT) {
    eqVec(ra, dec, pos, k * 3); mag[k] = m; bvToRgb(bv, c); col.set(c, k * 3); k++;
  }
  // North galactic pole (J2000): RA 12h51.4m, Dec +27.13
  const ngp = [0, 0, 0]; eqVec(12.857, 27.13, ngp, 0);
  while (k < n) {
    const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - z * z);
    const x = s * Math.cos(a), y = s * Math.sin(a);
    const sb = x * ngp[0] + y * ngp[1] + z * ngp[2];
    const b = Math.asin(sb) * 57.3;
    if (rnd() > 0.3 + 0.7 * Math.exp(-(b * b) / (2 * 14 * 14))) continue;
    pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
    // cumulative counts grow ~ x3 per magnitude: sample m in [3.9, 6.6]
    const u = rnd();
    mag[k] = 3.9 + Math.log(1 + u * (Math.pow(3, 2.7) - 1)) / Math.log(3);
    bvToRgb(-0.2 + Math.pow(rnd(), 1.4) * 1.8, c); col.set(c, k * 3);
    k++;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aMag', new THREE.BufferAttribute(mag, 1));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);

  const uniforms = {
    ...atmoUniforms,
    uEqToWorld: { value: new THREE.Matrix3() },
    uStarBrightness: { value: 0 },
    uPixelRatio: { value: 1 },
    uTime: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      ${ATMO_COMMON}
      uniform mat3 uEqToWorld;
      uniform float uStarBrightness, uPixelRatio, uTime, uCamR, uMuHorizon;
      attribute float aMag;
      attribute vec3 aColor;
      varying vec3 vColor;
      void main() {
        vec3 d = uEqToWorld * position;
        float vis = smoothstep(uMuHorizon, uMuHorizon + 0.02, d.y);
        vec3 T = transmittanceLUT(uCamR, max(d.y, uMuHorizon)) * vis;
        float flux = pow(10.0, -0.4 * (aMag - 1.0));
        // scintillation, stronger through more air mass
        float h = fract(sin(dot(position, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        float air = 1.0 - smoothstep(0.0, 0.6, d.y);
        float tw = 1.0 + (0.12 + 0.45 * air) * sin(uTime * (7.0 + 9.0 * h) + h * 60.0) * sin(uTime * (3.1 + 4.0 * h) + h * 17.0);
        float size = clamp(1.6 + 1.1 * log(1.0 + 2.0 * flux), 1.6, 5.5);
        vColor = aColor * flux * tw * T * uStarBrightness * (3.0 / (size * size));
        vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * d, 0.0);
        gl_Position = vec4(clip.xy, clip.w, clip.w);
        gl_PointSize = size * uPixelRatio;
        if (dot(vColor, vec3(1.0)) < 2e-5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(p, p);
        if (r2 > 1.0) discard;
        gl_FragColor = vec4(vColor * exp(-r2 * 3.5), 1.0);
      }`,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    transparent: false,
  });
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  points.renderOrder = 1e9 + 1;
  points.name = 'stars';
  return { points, uniforms };
}
