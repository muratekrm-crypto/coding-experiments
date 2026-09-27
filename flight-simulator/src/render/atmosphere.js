// Sky (Preetham analytic daylight + moon + stars), sun/moon light with cascaded shadows, image-based lighting,
// aerial-perspective haze matched to the sky's horizon, and the time of day.
import * as THREE from 'three';
import { CSM } from 'three/addons/csm/CSM.js';
import { renderer, scene, camera, quality } from '../core/engine.js';
import { GU, attachCSM } from '../core/materials.js';
import { updateCloudLighting } from './clouds.js';
import { clamp, smoothstep, DEG, lerp } from '../core/util.js';

export const env = { time: 15.5, day: 1, night: 0, dusk: 0, sunEl: 0, sunDir: new THREE.Vector3(0, 1, 0), moonDir: new THREE.Vector3(), turbidity: 2.6, envStamp: -1 };
const SKY = { rayleigh: 1.35, mie: 0.0042, g: 0.8, scale: 0.045 };   // scale brings Preetham radiance into the sunlight's units

/* ---------- Preetham model, shared by the sky shader and the CPU (haze colour, sunlight colour) ---------- */
const TOTAL_R = [5.804542996261093e-6, 1.3562911419845635e-5, 3.0265902468824876e-5];
const MIE_K = [1.8399918514433978e14, 2.7798023919660528e14, 4.0790479543861094e14];
function sunIntensity(cosZ) { return 1000 * Math.max(0, 1 - Math.exp(-((1.6580627893946132 - Math.acos(clamp(cosZ, -1, 1))) / 1.5))); }
function betas(turb) {
  const c = 0.2 * turb * 10e-18;
  return { R: TOTAL_R.map(v => v * SKY.rayleigh), M: MIE_K.map(v => 0.434 * c * v * SKY.mie) };
}
/** sky radiance (linear, same scale as the shader) for a view direction */
export function skyRadiance(dir, sun, turb, out = new THREE.Color()) {
  const { R, M } = betas(turb), sunE = sunIntensity(sun.y);
  const zen = Math.acos(Math.max(0, dir.y));
  const inv = 1 / (Math.cos(zen) + 0.15 * Math.pow(93.885 - zen / DEG, -1.253));
  const sR = 8.4e3 * inv, sM = 1.25e3 * inv, cosT = dir.dot(sun);
  const rPh = 0.05968310365946075 * (1 + Math.pow(cosT * 0.5 + 0.5, 2));
  const g = SKY.g, mPh = 0.07957747154594767 * (1 - g * g) / Math.pow(1 - 2 * g * cosT + g * g, 1.5);
  const k = clamp(Math.pow(1 - sun.y, 5), 0, 1), c = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    const Fex = Math.exp(-(R[i] * sR + M[i] * sM));
    const ratio = (R[i] * rPh + M[i] * mPh) / (R[i] + M[i]);
    let Lin = Math.pow(sunE * ratio * (1 - Fex), 1.5);
    Lin *= lerp(1, Math.pow(sunE * ratio * Fex, 0.5), k);
    c[i] = ((Lin + 0.1 * Fex) * 0.04 + [0, 0.0003, 0.00075][i]) * SKY.scale;
  }
  return out.setRGB(c[0], c[1], c[2], THREE.LinearSRGBColorSpace);
}
/** direct sunlight transmittance (colour of the sun disc through the atmosphere) */
function sunTransmittance(sun, turb) {
  const { R, M } = betas(turb), zen = Math.acos(clamp(sun.y, 0.001, 1));
  const inv = 1 / (Math.cos(zen) + 0.15 * Math.pow(Math.max(93.885 - zen / DEG, 0.01), -1.253));
  return [0, 1, 2].map(i => Math.exp(-(R[i] * 8.4e3 * inv + M[i] * 1.25e3 * inv)));
}

/* ---------- sky dome ---------- */
const skyMat = new THREE.ShaderMaterial({
  name: 'Sky', side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
  uniforms: {
    sunDir: { value: env.sunDir }, moonDir: { value: env.moonDir }, turbidity: { value: env.turbidity },
    rayleigh: { value: SKY.rayleigh }, mieCoefficient: { value: SKY.mie }, mieDirectionalG: { value: SKY.g },
    night: { value: 0 }, time: { value: 0 }, skyScale: { value: SKY.scale },
  },
  vertexShader: /* glsl */`
    uniform vec3 sunDir; uniform float rayleigh, turbidity, mieCoefficient;
    varying vec3 vDir; varying vec3 vBetaR, vBetaM; varying float vSunE;
    const vec3 totalRayleigh = vec3(5.804542996261093E-6, 1.3562911419845635E-5, 3.0265902468824876E-5);
    const vec3 MieConst = vec3(1.8399918514433978E14, 2.7798023919660528E14, 4.0790479543861094E14);
    void main() {
      vDir = normalize((modelMatrix * vec4(position, 1.0)).xyz - cameraPosition);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      gl_Position.z = gl_Position.w * 0.99999;
      float zc = clamp(sunDir.y, -1.0, 1.0);
      vSunE = 1000.0 * max(0.0, 1.0 - exp(-((1.6580627893946132 - acos(zc)) / 1.5)));
      vBetaR = totalRayleigh * rayleigh;
      vBetaM = 0.434 * (0.2 * turbidity * 10E-18) * MieConst * mieCoefficient;
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 sunDir, moonDir; uniform float mieDirectionalG, night, time, skyScale;
    varying vec3 vDir; varying vec3 vBetaR, vBetaM; varying float vSunE;
    const float pi = 3.141592653589793;
    float hash(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
    vec3 stars(vec3 d) {
      vec3 a = abs(d); vec2 uv; float face;
      if (a.x > a.y && a.x > a.z) { uv = d.zy / a.x; face = sign(d.x); } else if (a.y > a.z) { uv = d.xz / a.y; face = 2.0 + sign(d.y); } else { uv = d.xy / a.z; face = 4.0 + sign(d.z); }
      vec2 g = uv * 260.0, c = floor(g), f = fract(g) - 0.5;
      float h = hash(vec3(c, face));
      if (h < 0.965) return vec3(0.0);
      vec2 o = vec2(hash(vec3(c, face + 7.0)), hash(vec3(c, face + 13.0))) - 0.5;
      float r = length(f - o * 0.7), m = pow((h - 0.965) / 0.035, 3.0);
      float tw = 0.75 + 0.25 * sin(time * (2.0 + 9.0 * h) + h * 60.0);
      vec3 tint = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.85, 0.7), hash(vec3(c, face + 3.0)));
      return tint * m * tw * exp(-r * r * 90.0) * 1.6;
    }
    void main() {
      vec3 d = normalize(vDir);
      float zen = acos(max(0.0, d.y));
      float inv = 1.0 / (cos(zen) + 0.15 * pow(93.885 - zen * 180.0 / pi, -1.253));
      vec3 Fex = exp(-(vBetaR * 8.4E3 * inv + vBetaM * 1.25E3 * inv));
      float ct = dot(d, sunDir);
      float rPh = 0.05968310365946075 * (1.0 + pow(ct * 0.5 + 0.5, 2.0));
      float g = mieDirectionalG, g2 = g * g;
      float mPh = 0.07957747154594767 * (1.0 - g2) / pow(1.0 - 2.0 * g * ct + g2, 1.5);
      vec3 ratio = (vBetaR * rPh + vBetaM * mPh) / (vBetaR + vBetaM);
      vec3 Lin = pow(vSunE * ratio * (1.0 - Fex), vec3(1.5));
      Lin *= mix(vec3(1.0), pow(vSunE * ratio * Fex, vec3(0.5)), clamp(pow(1.0 - sunDir.y, 5.0), 0.0, 1.0));
      vec3 col = (Lin + 0.1 * Fex) * 0.04 + vec3(0.0, 0.0003, 0.00075);
      // sun disc (with limb darkening) and a soft corona
      float disc = smoothstep(0.999955, 0.99998, ct);
      col += disc * vSunE * Fex * 0.35 * (0.6 + 0.4 * smoothstep(0.999955, 1.0, ct));
      // night: deep blue sky glow, stars, moon
      float up = max(d.y, 0.0);
      col += night * (vec3(0.009, 0.014, 0.03) * (1.0 - up * 0.6) + stars(d) * smoothstep(0.0, 0.12, d.y) * 0.05) / 0.045 * 0.02;
      float mc = dot(d, moonDir);
      float moon = smoothstep(0.99992, 0.99996, mc);
      col += night * (moon * vec3(0.95, 0.97, 1.0) * 0.9 + vec3(0.02, 0.025, 0.04) * pow(max(mc, 0.0), 180.0)) / 0.045 * 0.06;
      gl_FragColor = vec4(col * skyScale, 1.0);
    }`,
});
export const sky = new THREE.Mesh(new THREE.SphereGeometry(140000, 48, 24), skyMat);
sky.renderOrder = -1000; sky.frustumCulled = false; sky.matrixAutoUpdate = false;
scene.add(sky);

/* ---------- lights: cascaded-shadow sun, sky/ground ambient ---------- */
const ORIG_LIGHTS_BEGIN = THREE.ShaderChunk.lights_fragment_begin;
export const csm = new CSM({
  camera, parent: scene, cascades: 3, maxFar: 7000, mode: 'custom',
  customSplitsCallback: (n, near, far, target) => { target.push(140 / far, 1100 / far, 1); },
  shadowMapSize: quality.shadow[0], lightDirection: new THREE.Vector3(-1, -1, -1).normalize(),
  lightIntensity: 3.2, lightNear: 1, lightFar: 16000, lightMargin: 1400, shadowBias: -0.00006,
});
/* The CSM add-on swaps in an older copy of lights_fragment_begin that lacks this three.js version's DFG /
   multi-scattering setup, which silently zeroes all image-based lighting. Put the missing block back. */
{ const a = ORIG_LIGHTS_BEGIN.indexOf('#ifdef STANDARD'), b = ORIG_LIGHTS_BEGIN.indexOf('IncidentLight directLight;'), cur = THREE.ShaderChunk.lights_fragment_begin;
  if (a > 0 && b > a && !cur.includes('material.dfg')) THREE.ShaderChunk.lights_fragment_begin = cur.replace('IncidentLight directLight;', ORIG_LIGHTS_BEGIN.slice(a, b) + 'IncidentLight directLight;'); }
/* cloud shadows: direct sun is dimmed by the cloud above each point (along the sun direction), same noise as the clouds */
{ const pars = `
#ifdef USE_FOG
uniform sampler2D uCloudW; uniform highp sampler3D uCloudN; uniform vec2 uCloudOff; uniform float uCloudCov, uCloudBase, uCloudTop;
float cloudShadow(vec3 p) {
  if (uCloudCov < .01 || uFogSun.y < .02) return 1.;
  float hm = mix(uCloudBase, uCloudTop, .3); if (p.y > hm) return 1.;
  vec3 q = p + uFogSun * ((hm - p.y) / uFogSun.y);
  vec4 w = texture2D(uCloudW, (q.xz + uCloudOff) / 36000.);
  float cov = clamp(uCloudCov + (w.r - .32) * .8, 0., 1.);
  vec4 n = texture(uCloudN, (q + vec3(uCloudOff.x, 0., uCloudOff.y) * .3) / 3800.);
  float s = n.r * .7 + (n.g * .625 + n.b * .25 + n.a * .125) * .3;
  float d = clamp((s * .9 - (1. - cov) * .85) / .16, 0., 1.);
  return 1. - .78 * smoothstep(.0, .6, d);
}
#endif
`;
  THREE.ShaderChunk.lights_pars_begin = THREE.ShaderChunk.lights_pars_begin + pars;
  THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replaceAll('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n#ifdef USE_FOG\ndirectLight.color *= cloudShadow( vFogWorld );\n#endif')
    .replaceAll('getDirectionalLightInfo( directionalLights[0], directLight );', 'getDirectionalLightInfo( directionalLights[0], directLight );\n#ifdef USE_FOG\ndirectLight.color *= cloudShadow( vFogWorld );\n#endif'); }
for (const l of csm.lights) { l.shadow.normalBias = 0.6; l.shadow.radius = 2; }
csm.lights[0].shadow.normalBias = 0.12;
attachCSM(csm);
export const hemi = new THREE.HemisphereLight(0xbfd6ff, 0x4d5a3a, 0.35);
scene.add(hemi);

/* ---------- image-based lighting from the sky ---------- */
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
const envSky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat);
envSky.renderOrder = -1; envScene.add(envSky);
{ // a dim ground hemisphere so reflections below the horizon are not sky-bright
  const g = new THREE.Mesh(new THREE.SphereGeometry(880, 32, 16, 0, Math.PI * 2, Math.PI / 2 + 0.02, Math.PI / 2 - 0.02),
    new THREE.MeshBasicMaterial({ color: 0x1c2218, side: THREE.BackSide }));
  envScene.add(g); env.groundBall = g;
}
let envRT = null;
export { envScene };
export const debugEnvRT = () => envRT;
export function refreshEnvironment() {
  const rt = pmrem.fromScene(envScene, 0, 1, 2000);
  if (envRT) envRT.dispose();
  envRT = rt; scene.environment = rt.texture;
}

/* ---------- time of day ---------- */
const LAT = 45 * DEG, DECL = 17 * DEG;
const tmpV = new THREE.Vector3(), tmpC = new THREE.Color(), tmpC2 = new THREE.Color();
export function sunDirection(t, out) {
  const H = (t - 12) * 15 * DEG;
  const e = -Math.cos(DECL) * Math.sin(H);
  const n = Math.sin(DECL) * Math.cos(LAT) - Math.cos(DECL) * Math.cos(H) * Math.sin(LAT);
  const u = Math.sin(DECL) * Math.sin(LAT) + Math.cos(DECL) * Math.cos(H) * Math.cos(LAT);
  return out.set(e, u, -n).normalize();
}
export function updateSky(force) {
  const t = ((env.time % 24) + 24) % 24;
  sunDirection(t, env.sunDir);
  sunDirection(t + 12.4, env.moonDir);
  env.moonDir.y = Math.abs(env.moonDir.y) * 0.5 + 0.55; env.moonDir.normalize();     // keep the moon high: low light breaks the shadow cascades
  const el = Math.asin(clamp(env.sunDir.y, -1, 1)); env.sunEl = el;
  env.day = smoothstep(-4 * DEG, 8 * DEG, el);
  env.night = 1 - smoothstep(-12 * DEG, -2 * DEG, el);
  env.dusk = (1 - smoothstep(0, 20 * DEG, el)) * smoothstep(-8 * DEG, 1 * DEG, el);
  env.turbidity = lerp(3.2, 2.4, smoothstep(0, 40 * DEG, el));
  skyMat.uniforms.turbidity.value = env.turbidity;
  skyMat.uniforms.night.value = env.night;
  GU.night.value = env.night;

  // sun or moon drives the shadow-casting light
  const moonUp = env.night > 0.5;
  const lightDir = moonUp ? env.moonDir : env.sunDir;
  csm.lightDirection.copy(lightDir).negate();
  if (!moonUp) {
    const T = sunTransmittance(env.sunDir, env.turbidity), m = Math.max(T[0], T[1], T[2]);
    tmpC.setRGB(T[0] / m, T[1] / m, T[2] / m, THREE.LinearSRGBColorSpace);
    const k = smoothstep(-2 * DEG, 6 * DEG, el);
    for (const l of csm.lights) { l.color.copy(tmpC); l.intensity = 3.4 * k * (0.45 + 0.55 * m); l.shadow.intensity = 1; }
  } else {
    for (const l of csm.lights) { l.color.setRGB(0.55, 0.65, 1.0); l.intensity = 0.085 * smoothstep(0.5, 1, env.night); l.shadow.intensity = 0.6; }
  }
  // haze colours: the sky's own horizon colour away from / towards the sun
  const away = tmpV.set(-env.sunDir.x, 0.02, -env.sunDir.z).normalize();
  skyRadiance(away, env.sunDir, env.turbidity, tmpC);
  const toward = new THREE.Vector3(env.sunDir.x, 0.02, env.sunDir.z).normalize();
  skyRadiance(toward, env.sunDir, env.turbidity, tmpC2);
  const nightHaze = new THREE.Color(0.0016, 0.0024, 0.0042);
  tmpC.lerp(nightHaze, env.night); tmpC2.lerp(nightHaze, env.night);
  if (!scene.fog) scene.fog = new THREE.Fog(0xffffff, 0, 1);
  scene.fog.color.copy(tmpC).multiplyScalar(0.92);
  GU.sunScatter.value.copy(tmpC2);
  GU.sunDir.value.copy(env.sunDir);
  scene.fog.near = lerp(3.4e-5, 4.4e-5, env.dusk);     // sea-level extinction: summer haze, ~40 km visibility
  scene.fog.far = 1500;                                  // haze scale height
  hemi.color.setRGB(0.55, 0.68, 0.95).multiplyScalar(lerp(0.05, 1, env.day));
  hemi.groundColor.setRGB(0.3, 0.33, 0.24).multiplyScalar(lerp(0.03, 1, env.day));
  hemi.intensity = 0.08 + 0.1 * env.night;
  env.groundBall.material.color.setRGB(0.09, 0.1, 0.075).multiplyScalar(lerp(0.02, 1, env.day));
  // eye adaptation: expose for the light actually falling on the landscape (bright noon → dim sunset), night is fixed
  { const L = csm.lights[0], zen = skyRadiance(new THREE.Vector3(0, 1, 0), env.sunDir, env.turbidity, new THREE.Color());
    const key = (moonUp ? 0 : L.intensity * Math.max(env.sunDir.y, 0.03)) + (zen.r + zen.g + zen.b) * 6;
    renderer.toneMappingExposure = lerp(clamp(7.1 / Math.max(key, 1e-3), 2.2, 22), 4.6, env.night); }
  { const zen = skyRadiance(new THREE.Vector3(0, 1, 0), env.sunDir, env.turbidity, new THREE.Color()).multiplyScalar(3.2);
    { const l = (zen.r + zen.g + zen.b) / 3; zen.lerp(new THREE.Color(l, l, l), 0.55); }   // multiple scattering greys the sky light inside clouds
    const nightAmb = new THREE.Color(0.0012, 0.0016, 0.0026); zen.lerp(nightAmb, env.night);
    const bot = new THREE.Color(0.1, 0.1, 0.09).multiplyScalar(lerp(0.004, 0.22, env.day)).add(zen.clone().multiplyScalar(0.35));
    const L = csm.lights[0]; updateCloudLighting(L.color, L.intensity, zen, bot, scene.fog.color, scene.fog.near, scene.fog.far); }
  const stamp = Math.round(t * 6);
  if (force || stamp !== env.envStamp) { env.envStamp = stamp; refreshEnvironment(); }
}

let camKey = '';
export function updateAtmosphere(dt) {
  // the shadow cascades are fitted to the camera frustum: refit whenever the lens or the window changes
  const key = camera.fov.toFixed(3) + ',' + camera.aspect.toFixed(4) + ',' + camera.near.toFixed(3) + ',' + camera.far;
  if (key !== camKey && Number.isFinite(camera.aspect) && camera.aspect > 0) { camKey = key; csm.updateFrustums(); }
  sky.position.copy(camera.position); sky.updateMatrix();
  skyMat.uniforms.time.value += dt;
  GU.time.value += dt;
  csm.update();
}
export function setShadowQuality(level) {
  const size = quality.shadow[level];
  for (const l of csm.lights) {
    if (l.shadow.mapSize.x === size) continue;
    l.shadow.mapSize.set(size, size);
    if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; }
  }
}
