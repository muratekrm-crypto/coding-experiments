// Car materials: clear-coated livery paint (shader-extended MeshPhysicalMaterial), windshield eyes, shared trim materials.
import * as THREE from 'three';
import { noiseTexture } from './textures.js';

// ------------------------------------------------------------------ shared materials (one instance each)
const shared = new Map();
const S = (k, f) => { if (!shared.has(k)) shared.set(k, f()); return shared.get(k); };
export const sharedMaterials = {
  matteBlack: () => S('matteBlack', () => new THREE.MeshPhysicalMaterial({ name: 'car-matte-black', color: 0x0c0c0d, roughness: 0.62, metalness: 0.0, clearcoat: 0.25, clearcoatRoughness: 0.4 })),
  carbon: () => S('carbon', () => {
    const m = new THREE.MeshStandardMaterial({ name: 'car-underbody', color: 0x111214, roughness: 0.7, metalness: 0.1 });
    return m;
  }),
  rubber: () => S('rubber', () => new THREE.MeshStandardMaterial({ name: 'car-rubber', color: 0x101010, roughness: 0.85, metalness: 0 })),
  chrome: () => S('chrome', () => new THREE.MeshStandardMaterial({ name: 'car-chrome', color: 0xf2f2f2, roughness: 0.08, metalness: 1.0 })),
  alu: () => S('alu', () => new THREE.MeshStandardMaterial({ name: 'car-alu', color: 0xc8cacd, roughness: 0.32, metalness: 1.0 })),
  steelDark: () => S('steelDark', () => new THREE.MeshStandardMaterial({ name: 'car-steel', color: 0x4a4c50, roughness: 0.45, metalness: 1.0 })),
  rotor: () => S('rotor', () => new THREE.MeshStandardMaterial({ name: 'car-rotor', color: 0x6d6a66, roughness: 0.42, metalness: 1.0 })),
  exhaust: () => S('exhaust', () => new THREE.MeshStandardMaterial({ name: 'car-exhaust', color: 0x8a7a68, roughness: 0.35, metalness: 1.0 })),
  lexan: () => S('lexan', () => new THREE.MeshPhysicalMaterial({ name: 'car-lexan', color: 0x0a0c10, roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03 })),
};
const rimCache = new Map();
export function rimMaterial(color) {
  if (!rimCache.has(color)) rimCache.set(color, new THREE.MeshPhysicalMaterial({ name: 'car-rim-' + color, color: new THREE.Color(color), roughness: 0.3, metalness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.08 }));
  return rimCache.get(color);
}
const caliperCache = new Map();
export function caliperMaterial(color) {
  if (!caliperCache.has(color)) caliperCache.set(color, new THREE.MeshPhysicalMaterial({ name: 'car-caliper', color: new THREE.Color(color), roughness: 0.35, metalness: 0.1, clearcoat: 0.6 }));
  return caliperCache.get(color);
}

// ------------------------------------------------------------------ livery paint
const PAINT_VERT_PARS = /* glsl */`
varying vec3 vObj;
varying vec3 vObjN;
`;
const PAINT_FRAG_PARS = /* glsl */`
uniform sampler2D uMask;
uniform sampler2D uNoise;
uniform vec4 uDamage;   // front, rear, left, right (0..1)
uniform vec4 uGrime;    // dirt, rubber streaks, flake strength, sparkle
uniform vec4 uLamp;     // brake, headlights, tail base glow, head base glow
uniform vec4 uMouthA;   // open, style (0 smile, 1 moustache grille, 2 small chin), half width, centre y
uniform vec4 uMouthB;   // half height, smile curvature, z of front face, smirk
uniform vec4 uBody;     // zF, zR, half width, unused
varying vec3 vObj;
varying vec3 vObjN;
vec4 pcTri(float sc) {
  vec3 an = abs(vObjN);
  vec2 p = (an.x >= an.y && an.x >= an.z) ? vObj.zy : ((an.y >= an.z) ? vObj.zx : vObj.xy);
  return texture2D(uNoise, p * sc);
}
`;
const PAINT_MAIN = /* glsl */`
  vec4 pcMask = texture2D(uMask, vMapUv);
  if (vMapUv.y < 0.0036) pcMask = vec4(0.0, 1.0, 0.0, 0.0);
  float pcGloss = sampledDiffuseColor.a;
  vec3 pcCol = diffuseColor.rgb;
  float pcRough = roughness, pcMetal = metalness, pcCC = 1.0, pcFlake = uGrime.z, pcAO = 1.0, pcDent = 0.0;
  vec3 pcEmis = vec3(0.0);
  vec3 pcBump = vec3(0.0);
  // matte vinyl areas (livery alpha < 1)
  float pcMatte = 1.0 - pcGloss;
  pcRough = mix(pcRough, 0.62, pcMatte); pcCC *= 1.0 - 0.9 * pcMatte; pcFlake *= 1.0 - pcMatte; pcMetal *= 1.0 - pcMatte;
  // panel gaps (cavity stored in normal map alpha)
  float pcCav = texture2D(normalMap, vNormalMapUv).a;
  pcCol *= mix(0.2, 1.0, pcCav); pcAO *= mix(0.3, 1.0, pcCav);
  // glass
  pcCol = mix(pcCol, vec3(0.005, 0.0055, 0.007), pcMask.r);
  pcRough = mix(pcRough, 0.03, pcMask.r); pcMetal *= 1.0 - pcMask.r; pcFlake *= 1.0 - pcMask.r;
  // matte black openings (window cavity, ducts, cowl)
  pcCol = mix(pcCol, vec3(0.008), pcMask.g); pcRough = mix(pcRough, 0.75, pcMask.g); pcCC *= 1.0 - pcMask.g;
  pcMetal *= 1.0 - pcMask.g; pcFlake *= 1.0 - pcMask.g; pcAO *= 1.0 - 0.7 * pcMask.g;
  // window net strands
  float pcEndN = smoothstep(0.35, 0.6, abs(vObjN.z));
  float pcLampM = pcMask.b * pcEndN;
  float pcNet = pcMask.b * (1.0 - pcEndN) * (1.0 - pcMask.r);
  pcCol = mix(pcCol, vec3(0.045, 0.045, 0.05), pcNet); pcRough = mix(pcRough, 0.9, pcNet); pcCC *= 1.0 - pcNet;
  // ---- mouth on the front fascia
  float pcFace = smoothstep(0.12, 0.42, vObjN.z) * step(uMouthB.z - 0.6, vObj.z);
  if (pcFace > 0.0) {
    vec2 mp = vec2(vObj.x, vObj.y - uMouthA.w);
    float hw = uMouthA.z, hh = uMouthB.x, open = uMouthA.x;
    float xn = mp.x / hw;
    float lens = sqrt(max(0.0, 1.0 - xn * xn));
    float cl = uMouthB.y * xn * xn + uMouthB.w * xn * 0.5 * hw;
    float up = cl + hh * (0.38 + 0.45 * open) * pow(lens, 0.7);
    float lo = cl - hh * (0.62 + 1.3 * open) * pow(lens, 0.8);
    float dIn = min(mp.y - lo, up - mp.y);
    float aa = max(fwidth(mp.y), fwidth(mp.x)) * 1.2 + 0.0008;
    float inside = smoothstep(-aa, aa, dIn) * step(abs(xn), 0.999) * pcFace;
    float lipBand = (1.0 - smoothstep(0.0, 0.016, abs(dIn))) * step(abs(xn), 1.0) * pcFace;
    // grille mesh inside the mouth
    vec2 g = mp * vec2(55.0, 55.0);
    float mesh = smoothstep(0.32, 0.48, abs(fract(g.x + g.y * 0.5) - 0.5)) * smoothstep(0.32, 0.48, abs(fract(g.x - g.y * 0.5) - 0.5));
    vec3 inCol = mix(vec3(0.004), vec3(0.04, 0.04, 0.045), (1.0 - mesh) * (1.0 - open * 0.6));
    pcCol = mix(pcCol, pcCol * 0.55, lipBand * (1.0 - inside));
    pcCol = mix(pcCol, inCol, inside);
    pcRough = mix(pcRough, 0.55, inside); pcCC *= 1.0 - inside; pcMetal *= 1.0 - inside; pcFlake *= 1.0 - inside;
    pcAO *= 1.0 - 0.8 * inside;
    pcBump.y += lipBand * sign(dIn) * 0.35 * (1.0 - inside);
    if (uMouthA.y > 0.5 && uMouthA.y < 1.5) {
      // Chick Hicks: big chrome moustache grille above the mouth (two drooping lobes, notch in the middle)
      vec2 q = vec2(mp.x, mp.y - 0.2);
      float ax = abs(q.x) / 0.56;
      float cy = 0.035 - 0.11 * ax * ax - 0.018 * exp(-q.x * q.x / 0.0015);
      float th = 0.075 * pow(max(0.0, 1.0 - ax), 0.55) * (0.45 + 1.1 * ax);
      float din2 = th - abs(q.y - cy);
      float must = smoothstep(-aa, aa, din2) * step(ax, 1.0) * pcFace;
      float bars = smoothstep(0.16, 0.3, abs(fract(q.x * 28.0) - 0.5));
      vec3 chrome = mix(vec3(0.015), vec3(0.95), bars);
      float edge = 1.0 - smoothstep(0.0, 0.014, din2);
      pcCol = mix(pcCol, mix(chrome, vec3(0.85), edge), must);
      pcMetal = mix(pcMetal, max(bars, edge), must);
      pcRough = mix(pcRough, mix(0.6, 0.1, max(bars, edge)), must);
      pcCC *= 1.0 - must * 0.5; pcFlake *= 1.0 - must; pcAO *= 1.0 - 0.5 * must * (1.0 - bars);
      float mUp = cy + th, mLo = cy - th;
      pcBump.y += must * edge * sign(q.y - cy) * 0.5;
    }
  }
  // ---- lamps (decal area marked in mask alpha)
  float pcRear = 1.0 - step(0.0, vObj.z);
  pcEmis += pcLampM * pcRear * vec3(1.0, 0.03, 0.015) * (uLamp.z + uLamp.x * 9.0);
  pcEmis += pcLampM * (1.0 - pcRear) * vec3(1.0, 0.92, 0.78) * (uLamp.w + uLamp.y * 5.0);
  // ---- road grime, rubber pick-up
  vec4 pcN1 = pcTri(0.45);
  float pcLow = 1.0 - smoothstep(0.05, 0.55, vObj.y);
  float pcDirt = uGrime.x * pcLow * pcLow * smoothstep(0.45, 0.85, pcN1.b * 0.7 + 0.45 * pcLow);
  pcCol = mix(pcCol, vec3(0.15, 0.135, 0.12), pcDirt * 0.75);
  pcRough = mix(pcRough, 0.8, pcDirt); pcCC *= 1.0 - 0.75 * pcDirt; pcFlake *= 1.0 - pcDirt;
  float pcSideW = smoothstep(0.55, 0.9, abs(vObj.x));
  float pcStreak = texture2D(uNoise, vec2(vObj.z * 0.31, vObj.y * 2.6)).a;
  float pcRub = uGrime.y * pcSideW * (1.0 - smoothstep(0.12, 0.62, vObj.y)) * smoothstep(0.58, 0.86, pcStreak);
  pcCol = mix(pcCol, vec3(0.018), pcRub * 0.85); pcRough = mix(pcRough, 0.7, pcRub); pcCC *= 1.0 - 0.6 * pcRub;
  // ---- damage: scrapes, rubber donuts, dents
  float pcWF = smoothstep(uBody.x - 0.85, uBody.x - 0.05, vObj.z) * uDamage.x;
  float pcWR = (1.0 - smoothstep(uBody.y + 0.05, uBody.y + 0.85, vObj.z)) * uDamage.y;
  float pcWL = smoothstep(0.5, 0.95, vObj.x) * uDamage.z;
  float pcWRt = smoothstep(0.5, 0.95, -vObj.x) * uDamage.w;
  pcDent = clamp(max(max(pcWF, pcWR), max(pcWL, pcWRt)), 0.0, 1.0);
  if (pcDent > 0.001) {
    vec4 dn = pcTri(1.6);
    float streak = texture2D(uNoise, vec2(vObj.z * 2.2 + vObj.x, vObj.y * 0.22)).a;
    float scr = smoothstep(1.0 - pcDent * 0.6, 1.02, dn.g * 0.45 + streak * 0.7) * pcDent;
    pcCol = mix(pcCol, vec3(0.5, 0.5, 0.48), scr * 0.85 * (1.0 - pcMask.r));
    pcRough = mix(pcRough, 0.65, scr); pcCC *= 1.0 - scr; pcFlake *= 1.0 - scr;
    float smear = pcDent * smoothstep(0.66, 0.82, dn.b) * 0.9;
    pcCol = mix(pcCol, vec3(0.02), smear * (1.0 - pcMask.r)); pcRough = mix(pcRough, 0.75, smear);
    pcAO *= 1.0 - 0.35 * pcDent * dn.g;
  }
  diffuseColor.rgb = pcCol;
`;

export function createPaintMaterial({ map, mask, normal, envMap, paint = {}, body = {} }) {
  const noise = noiseTexture();
  const u = {
    uMask: { value: mask }, uNoise: { value: noise },
    uDamage: { value: new THREE.Vector4() },
    uGrime: { value: new THREE.Vector4(paint.dirt ?? 0.35, paint.rubber ?? 0.4, paint.flake ?? 0.12, 0) },
    uLamp: { value: new THREE.Vector4(0, 0, 0.12, 0.0) },
    uMouthA: { value: new THREE.Vector4(0, body.mouthStyle || 0, body.mouth?.hw || 0.5, body.mouth?.y || 0.3) },
    uMouthB: { value: new THREE.Vector4(body.mouth?.hh || 0.07, body.mouth?.smile || 0.06, body.zF || 2.4, body.mouth?.smirk || 0) },
    uBody: { value: new THREE.Vector4(body.zF || 2.4, body.zR || -2.4, 0.98, 0) },
  };
  const m = new THREE.MeshPhysicalMaterial({
    name: 'car-paint',
    map, normalMap: normal, normalScale: new THREE.Vector2(1, 1),
    clearcoatNormalMap: normal, clearcoatNormalScale: new THREE.Vector2(0.8, 0.8),
    roughness: paint.roughness ?? 0.34, metalness: paint.metalness ?? 0.25,
    clearcoat: 1.0, clearcoatRoughness: paint.ccRough ?? 0.035,
    envMapIntensity: 1.0,
  });
  if (envMap) m.envMap = envMap;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + PAINT_VERT_PARS)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vObj = position; vObjN = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + PAINT_FRAG_PARS)
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + PAINT_MAIN)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n roughnessFactor = pcRough; metalnessFactor = pcMetal;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 pcFl = vec3(pcTri(6.5).r, pcTri(6.5 * 1.37).r, pcTri(6.5 * 0.71).r) - 0.5;
          normal = normalize(normal + pcFl * pcFlake * 2.0);
          if (pcDent > 0.001) { vec3 d = (pcTri(0.8).gba - 0.5); normal = normalize(normal + d * pcDent * 0.9); }
          normal = normalize(normal + (viewMatrix * vec4(pcBump, 0.0)).xyz);
        }`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat *= pcCC;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += pcEmis;')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        {
          float aoV = pcAO * mix(0.55, 1.0, smoothstep(0.02, 0.45, vObj.y));
          reflectedLight.indirectDiffuse *= aoV;
          #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect *= mix(1.0, aoV, 0.7);
          #endif
          float dNV = saturate(dot(geometryNormal, geometryViewDir));
          reflectedLight.indirectSpecular *= computeSpecularOcclusion(dNV, aoV, material.roughness);
        }`);
  };
  m.customProgramCacheKey = () => 'pc-paint-v3';
  m.userData.u = u;
  return m;
}

// ------------------------------------------------------------------ windshield with the character's eyes
const EYE_PARS = /* glsl */`
uniform vec3 uIris;
uniform vec3 uLid;
uniform vec4 uEyeA;   // lookX, lookY, blink(0..1), squint(0..1)
uniform vec4 uEyeB;   // aspect (half width / height), lid tilt, base lid, widen
uniform vec4 uEyeC;   // eye gap, eye size, iris size, lower lid
`;
const EYE_MAIN = /* glsl */`
  {
    vec2 q = vUv;                      // x: -1..1 across (+ = car's left), y: 0 (cowl) .. 1 (header)
    float asp = uEyeB.x;
    float side = q.x >= 0.0 ? 1.0 : -1.0;
    vec2 pm = vec2(q.x * asp, q.y);   // metric-ish (units of windshield height)
    float esz = uEyeC.y;
    vec2 c = vec2(side * (0.5 * asp + uEyeC.x * 0.0) , 0.5);
    c.x = side * max(0.5 * asp - 0.02, 0.0);
    vec2 rad = vec2(0.5 * asp - uEyeC.x, 0.47) * esz;
    vec2 e = (pm - c) / rad;
    float d = length(e);
    float aa = fwidth(d) * 1.2 + 0.002;
    float inEye = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, d);
    // lids
    float blink = uEyeA.z, squint = uEyeA.w, widen = uEyeB.w;
    float inner = -e.x * side;         // >0 toward the nose
    float lidUp = 1.0 - 2.0 * clamp(uEyeB.z + squint * 0.32 - widen * 0.25, 0.0, 0.9) - uEyeB.y * inner * 0.45;
    lidUp = mix(lidUp, -0.25, blink);
    lidUp += 0.08 * (1.0 - e.x * e.x);  // curved lid edge
    float lidLo = -1.0 + 2.0 * clamp(uEyeC.w + squint * 0.16 - widen * 0.1, 0.0, 0.6);
    lidLo = mix(lidLo, -0.25, blink);
    lidLo -= 0.05 * (1.0 - e.x * e.x);
    float aaY = fwidth(e.y) * 1.2 + 0.004;
    float upMask = smoothstep(lidUp - aaY, lidUp + aaY, e.y);
    float loMask = 1.0 - smoothstep(lidLo - aaY, lidLo + aaY, e.y);
    // sclera with soft occlusion near the lids and rim
    vec3 scl = vec3(0.86, 0.86, 0.84);
    scl *= mix(0.62, 1.0, smoothstep(1.0, 0.55, d));
    scl *= mix(0.55, 1.0, smoothstep(0.0, 0.35, lidUp - e.y));
    // iris & pupil (circular in metric space)
    vec2 look = vec2(uEyeA.x, uEyeA.y);
    vec2 ic = c + vec2(look.x * rad.x * 0.42, look.y * rad.y * 0.28 - rad.y * 0.04);
    float ir = rad.y * uEyeC.z;
    float di = length(pm - ic) / ir;
    float aaI = fwidth(di) * 1.2 + 0.003;
    float inIris = 1.0 - smoothstep(1.0 - aaI, 1.0 + aaI, di);
    float ang = atan(pm.y - ic.y, pm.x - ic.x);
    float fib = 0.82 + 0.18 * sin(ang * 23.0 + sin(ang * 7.0) * 2.0) * smoothstep(0.35, 0.8, di);
    vec3 irisC = uIris * fib * mix(1.35, 0.7, smoothstep(0.35, 1.0, di));
    irisC = mix(irisC, uIris * 1.5 + 0.06, smoothstep(0.3, -0.9, pm.y - ic.y) * 0.25 * smoothstep(0.4, 0.9, di));
    irisC *= 1.0 - 0.55 * smoothstep(0.82, 1.0, di);      // limbal ring
    float inPup = 1.0 - smoothstep(0.43 - aaI, 0.43 + aaI, di);
    vec3 eyeCol = mix(scl, irisC, inIris);
    eyeCol = mix(eyeCol, vec3(0.006), inPup);
    // painted catch lights
    vec2 hl = (pm - ic - vec2(-0.32, 0.36) * ir) / (ir * vec2(0.22, 0.17));
    float hlA = 1.0 - smoothstep(0.75, 1.0, length(hl));
    vec2 hl2 = (pm - ic - vec2(0.36, -0.34) * ir) / (ir * 0.09);
    hlA = max(hlA, (1.0 - smoothstep(0.7, 1.0, length(hl2))) * 0.7);
    eyeCol = mix(eyeCol, vec3(1.0), hlA * inIris * 0.9);
    // lids: body colour with a darker crease line at the edge
    float lidEdgeU = 1.0 - smoothstep(0.0, 0.07, e.y - lidUp);
    vec3 lidC = uLid * mix(1.0, 0.55, lidEdgeU);
    lidC *= mix(1.0, 0.8, smoothstep(0.4, 1.0, d));
    float lidEdgeL = 1.0 - smoothstep(0.0, 0.06, lidLo - e.y);
    vec3 lidCL = uLid * mix(0.95, 0.6, lidEdgeL);
    float eyeFrame = smoothstep(1.0 + aa, 1.0 + 0.05, d) ;
    vec3 col = eyeCol;
    col = mix(col, lidC, upMask);
    col = mix(col, lidCL, loMask * (1.0 - upMask));
    // outside the eyes: tinted glass over a dark cabin, lids continue up to the header
    vec3 glassC = vec3(0.012, 0.014, 0.018) * (0.7 + 0.3 * q.y);
    float topBand = smoothstep(0.86, 0.9, q.y);
    vec3 outside = mix(glassC, uLid * 0.92, max(topBand, upMask * smoothstep(1.35, 1.0, d) * step(0.0, e.y)));
    col = mix(outside, col, inEye);
    // thin dark rim around the eye
    float rim = smoothstep(0.93, 0.985, d) * (1.0 - smoothstep(1.0, 1.04, d));
    col *= 1.0 - 0.6 * rim * (1.0 - upMask);
    // black glass frame at the windshield border
    float frame = smoothstep(0.93, 0.975, abs(q.x)) + (1.0 - smoothstep(0.015, 0.045, q.y));
    col = mix(col, vec3(0.01), clamp(frame, 0.0, 1.0));
    diffuseColor.rgb = col;
    eyeRough = mix(0.22, 0.45, upMask + loMask);
  }
`;
export function createEyeMaterial({ iris, lid, envMap, aspect = 1.2, character = {} }) {
  const u = {
    uIris: { value: new THREE.Color(iris) },
    uLid: { value: new THREE.Color(lid) },
    uEyeA: { value: new THREE.Vector4(0, 0, 0, 0) },
    uEyeB: { value: new THREE.Vector4(aspect, character.tilt ?? 0.3, character.lid ?? 0.12, 0) },
    uEyeC: { value: new THREE.Vector4(character.gap ?? 0.035, character.size ?? 1.0, character.iris ?? 0.56, character.lower ?? 0.06) },
  };
  const m = new THREE.MeshPhysicalMaterial({
    name: 'car-windshield-eyes', color: 0xffffff, roughness: 0.3, metalness: 0,
    clearcoat: 1.0, clearcoatRoughness: 0.02, envMapIntensity: 1.0,
  });
  m.defines = { ...(m.defines || {}), USE_UV: '' };
  if (envMap) m.envMap = envMap;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + EYE_PARS)
      .replace('#include <map_fragment>', 'float eyeRough = 0.3;\n#include <map_fragment>\n' + EYE_MAIN)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = eyeRough;');
  };
  m.customProgramCacheKey = () => 'pc-eyes-v2';
  m.userData.u = u;
  return m;
}

// ------------------------------------------------------------------ multi-part material (wheels, calipers, static parts)
// Part ids (see wheels.js PART): 0 tyre(tex) 1 rim 2 chrome 3 rotor 4 caliper 5 matte black 6 body colour 7 exhaust 8 spoiler 9 nut
const MP_PARS = /* glsl */`
uniform vec3 uPartCol[10];
uniform vec4 uPartPBR[10];   // roughness, metalness, clearcoat, unused
uniform sampler2D uTyre;
uniform float uTyreWear;
varying float vPart;
`;
export function createPartsMaterial({ rim, caliper, body, spoiler, envMap }) {
  const lin = (c) => new THREE.Color(c);
  const cols = [lin('#151515'), lin(rim), lin('#e8e8e8'), lin('#5c5854'), lin(caliper), lin('#0c0c0d'), lin(body), lin('#6e5a48'), lin(spoiler), lin('#c9c9c9')];
  const pbr = [
    new THREE.Vector4(0.82, 0, 0, 0), new THREE.Vector4(0.32, 0.4, 0.9, 0), new THREE.Vector4(0.08, 1, 0, 0), new THREE.Vector4(0.38, 1, 0, 0),
    new THREE.Vector4(0.35, 0.1, 0.7, 0), new THREE.Vector4(0.6, 0, 0.15, 0), new THREE.Vector4(0.32, 0.25, 1, 0), new THREE.Vector4(0.3, 1, 0, 0),
    new THREE.Vector4(0.32, 0.25, 1, 0), new THREE.Vector4(0.2, 1, 0, 0),
  ];
  const u = { uPartCol: { value: cols }, uPartPBR: { value: pbr }, uTyre: { value: null }, uTyreWear: { value: 0 } };
  const m = new THREE.MeshPhysicalMaterial({ name: 'car-parts', color: 0xffffff, roughness: 0.5, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06 });
  m.defines = { ...(m.defines || {}), USE_UV: '' };
  if (envMap) m.envMap = envMap;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aPart;\nvarying float vPart;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart = aPart;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + MP_PARS)
      .replace('#include <map_fragment>', `#include <map_fragment>
        int pid = int(vPart + 0.5);
        vec3 mpCol = uPartCol[pid];
        vec4 mpP = uPartPBR[pid];
        if (pid == 0) {
          vec3 t = texture2D(uTyre, vUv).rgb;
          mpCol = t;
          // scuffed tread: lighter, rougher in the middle of the tread band
          float tread = smoothstep(0.31, 0.36, vUv.y) * (1.0 - smoothstep(0.64, 0.69, vUv.y));
          mpP.x = mix(0.78, 0.62, tread);
        }
        diffuseColor.rgb = mpCol;`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n roughnessFactor = mpP.x; metalnessFactor = mpP.y;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat *= mpP.z;');
  };
  m.customProgramCacheKey = () => 'pc-parts-v1';
  m.userData.u = u;
  return m;
}
