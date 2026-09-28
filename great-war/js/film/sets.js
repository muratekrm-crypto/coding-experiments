// Environments ("sets"). Each returns { group, update?, background?, fog?, groundY?,
// anchors?, grade?, rimDir?, rimColor?, rimAmt?, shadowCut?, raysAt?, fx? }.
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { lathe, tube, box, ellipsoid, merge, cached } from "./figures.js";
import { PROPS, M, MAT, mesh } from "./props.js";
import { clamp, lerp, smoothstep, DEG, rng, fbm2, noise2 } from "./util.js";

export const SETS = {};

// ---------------------------------------------------------------- helpers
function skyMaterial(top, mid, bottom, opts = {}) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(top) }, uMid: { value: new THREE.Color(mid) }, uBot: { value: new THREE.Color(bottom) },
      uSun: { value: new THREE.Vector3(...(opts.sunDir || [0.3, 0.2, -1])).normalize() }, uSunCol: { value: new THREE.Color(opts.sunColor ?? 0xffe0b0) },
      uSunAmt: { value: opts.sun ?? 0 }, uMoon: { value: opts.moon ?? 0 }, uStars: { value: opts.stars ?? 0 }, uCloud: { value: opts.clouds ?? 0.5 },
      uCloudCol: { value: new THREE.Color(opts.cloudColor ?? 0x2a3040) }, uTime: { value: 0 }, uGain: { value: opts.gain ?? 1 },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec3 vDir; uniform vec3 uTop, uMid, uBot, uSun, uSunCol, uCloudCol; uniform float uSunAmt, uMoon, uStars, uCloud, uTime, uGain;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<5;i++){ v+=a*n(p); p*=2.1; a*=0.5; } return v; }
      void main(){
        vec3 d = normalize(vDir);
        float y = d.y;
        vec3 col = y > 0.0 ? mix(uMid, uTop, pow(clamp(y,0.0,1.0), 0.6)) : mix(uMid, uBot, clamp(-y*4.0,0.0,1.0));
        float sd = max(dot(d, uSun), 0.0);
        col += uSunCol * (pow(sd, 700.0) * 6.0 * uSunAmt + pow(sd, 12.0) * 0.35 * uSunAmt + pow(sd, 3.0) * 0.12 * uSunAmt);
        col += vec3(0.8,0.85,1.0) * (smoothstep(0.9993, 0.9995, sd) * 3.0 + pow(sd, 60.0) * 0.25) * uMoon;
        if (uStars > 0.0 && y > 0.0) { vec2 sp = d.xz / (y + 0.2) * 220.0; float s = step(0.9985, h(floor(sp))); col += s * uStars * 0.8 * smoothstep(0.0, 0.3, y); }
        if (uCloud > 0.0) {
          vec2 cp = d.xz / max(y + 0.08, 0.02) * 1.3 + vec2(uTime * 0.01, 0.0);
          float c = smoothstep(0.45, 0.8, fbm(cp)) * smoothstep(-0.02, 0.18, y);
          vec3 cc = mix(uCloudCol, uSunCol * 0.9, pow(sd, 4.0) * uSunAmt * 0.7 + pow(sd, 4.0) * uMoon * 0.3);
          col = mix(col, cc, c * uCloud);
        }
        gl_FragColor = vec4(col * uGain, 1.0);
      }`,
  });
}
export function sky(opts) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), skyMaterial(opts.top, opts.mid, opts.bottom, opts));
  m.layers.set(1);
  m.castShadow = false; m.receiveShadow = false;
  m.frustumCulled = false;
  m.renderOrder = -10;
  return m;
}
const SKIES = {
  night: { top: 0x04060c, mid: 0x0f1826, bottom: 0x06080c, moon: 1, stars: 1, clouds: 0.55, cloudColor: 0x151c2a, sunDir: [-0.4, 0.35, -1] },
  dusk: { top: 0x121a2c, mid: 0x6a5048, bottom: 0x1a1616, sun: 1, sunColor: 0xffae70, sunDir: [0.6, 0.04, -1], clouds: 0.7, cloudColor: 0x2e2a30 },
  dawn: { top: 0x1c2a40, mid: 0x8a7a72, bottom: 0x2a2826, sun: 0.8, sunColor: 0xffcfa6, sunDir: [-0.8, 0.06, -1], clouds: 0.6, cloudColor: 0x55525a },
  day: { top: 0x3a5a86, mid: 0xb8bcb8, bottom: 0x6a6258, sun: 0.6, sunColor: 0xfff0d0, sunDir: [0.4, 0.6, -1], clouds: 0.55, cloudColor: 0xd8d4cc },
  overcast: { top: 0x5a6068, mid: 0x9a9c9a, bottom: 0x5a5854, clouds: 0.9, cloudColor: 0x7a7e84 },
  storm: { top: 0x10141a, mid: 0x3a4048, bottom: 0x1a1c1e, clouds: 1, cloudColor: 0x22262c },
};
export function skyFor(time, weather, extra = {}) {
  let k = time === "night" ? "night" : time === "dusk" ? "dusk" : time === "dawn" ? "dawn" : "day";
  if (weather === "overcast" || weather === "rain" || weather === "snow" || weather === "fog") k = time === "night" ? "night" : "overcast";
  if (weather === "storm") k = "storm";
  return sky({ ...SKIES[k], ...extra });
}

// ---------------------------------------------------------------- void (black stage)
SETS.void = (s) => {
  const group = new THREE.Group();
  group.add(new THREE.HemisphereLight(0x303848, 0x0a0a0a, s.fill ?? 0.3));
  if (s.key) { const key = new THREE.DirectionalLight(0xffe0c0, s.key); key.position.set(3, 5, 4); group.add(key); }
  // a dim backdrop so silhouettes read
  const bd = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), inkMaterial({ color: s.backdrop ?? 0x6a6c78, roughness: 1, pattern: "plaster" }));
  bd.position.set(0, 5, -6); bd.receiveShadow = true; group.add(bd);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), inkMaterial({ color: 0x4a4440 }));
  fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; group.add(fl);
  const glow = new THREE.PointLight(s.backGlow ?? 0x6a7aa0, s.glowPower ?? 22, 14, 1.4); glow.position.set(0, 2.2, -4.2); group.add(glow);
  return { group, background: new THREE.Color(s.bg ?? 0x050507), grade: s.grade || "night" };
};

// ---------------------------------------------------------------- studio (look development)
SETS.studio = (s) => {
  const group = new THREE.Group();
  group.add(new THREE.HemisphereLight(0x8a94a8, 0x2a2622, s.fill ?? 0.9));
  const key = new THREE.DirectionalLight(0xfff0dc, s.key ?? 3.2);
  key.position.set(3.5, 5.5, 5); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.camera.left = -5; key.shadow.camera.right = 5; key.shadow.camera.top = 5; key.shadow.camera.bottom = -2;
  key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02;
  group.add(key);
  const rim = new THREE.DirectionalLight(0xb8c8ff, s.rim ?? 1.6); rim.position.set(-3, 4, -5); group.add(rim);
  const cyc = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 12, 48, 1, true, Math.PI * 0.55, Math.PI * 0.9), inkMaterial({ color: s.backdrop ?? 0x8a8a86, roughness: 1, side: THREE.BackSide, hatch: 0.3 }));
  cyc.position.set(0, 6, 4); cyc.receiveShadow = true; group.add(cyc);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), inkMaterial({ color: s.floor ?? 0x6a6660, hatch: 0.3 }));
  fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; group.add(fl);
  return { group, background: new THREE.Color(s.bg ?? 0x5a5a58), grade: s.grade || "day", shadowCut: 0.1, rimAmt: 0.5 };
};
