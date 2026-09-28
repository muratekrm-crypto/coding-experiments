// D — city materials: procedural facade/roof shader (MeshStandardMaterial + onBeforeCompile, so R's sun, cascaded
// shadows, cloud shadows, sky light and scene.environment reflections apply automatically), street/obstruction light
// sprites and instanced trees.
import * as THREE from 'three';

// Facade styles (A2 enum facadeStyle). A: bay target m, window width frac, window height frac, sill frac
// B: glassiness (curtain wall), ground floor (0 none, 1 storefront, 2 garage/door, 3 lobby), wall pattern
//    (0 plain/stucco, 1 siding, 2 brick, 3 panels, 4 corrugated, 5 stone), trim (white window frames)
// C: lit-window scale, wall roughness, cornice strength, default floor height (worker mirrors it)
const STYLES = [
  /* 0 generic         */ [[3.2, 0.50, 0.50, 0.30], [0.0, 0, 0, 0], [1.0, 0.85, 0.3, 3.2]],
  /* 1 victorian       */ [[2.3, 0.44, 0.60, 0.22], [0.0, 2, 1, 1], [1.0, 0.80, 1.0, 3.6]],
  /* 2 stucco          */ [[3.0, 0.56, 0.46, 0.34], [0.0, 2, 0, 1], [1.0, 0.90, 0.4, 3.0]],
  /* 3 glass_tower     */ [[1.5, 0.94, 0.84, 0.12], [1.0, 3, 3, 0], [0.7, 0.35, 0.0, 3.9]],
  /* 4 masonry_office  */ [[2.6, 0.54, 0.56, 0.26], [0.15, 1, 5, 0], [0.6, 0.75, 0.6, 3.8]],
  /* 5 modern_midrise  */ [[2.2, 0.72, 0.62, 0.20], [0.5, 1, 3, 0], [0.8, 0.55, 0.2, 3.4]],
  /* 6 brick_warehouse */ [[3.6, 0.52, 0.55, 0.26], [0.1, 1, 2, 0], [0.5, 0.90, 0.5, 4.2]],
  /* 7 industrial_shed */ [[6.0, 0.26, 0.22, 0.62], [0.0, 2, 4, 0], [0.25, 0.65, 0.1, 5.0]],
  /* 8 civic_classical */ [[3.2, 0.44, 0.62, 0.20], [0.0, 3, 5, 1], [0.4, 0.80, 1.0, 5.0]],
  /* 9 suburban_house  */ [[3.2, 0.46, 0.45, 0.36], [0.0, 2, 1, 1], [1.0, 0.85, 0.3, 3.0]],
  /* 10 apartment      */ [[3.0, 0.50, 0.52, 0.30], [0.05, 0, 0, 0], [1.1, 0.85, 0.3, 3.0]],
  /* 11 mixed_use      */ [[3.0, 0.50, 0.56, 0.27], [0.1, 1, 0, 1], [1.0, 0.85, 0.5, 3.3]],
  /* 12 airport        */ [[4.0, 0.90, 0.70, 0.12], [0.8, 3, 3, 0], [0.8, 0.40, 0.1, 5.0]],
  /* 13 church         */ [[4.0, 0.34, 0.70, 0.20], [0.0, 0, 5, 0], [0.1, 0.80, 0.8, 7.0]],
  /* 14 institutional  */ [[3.0, 0.60, 0.50, 0.30], [0.1, 3, 3, 0], [0.6, 0.80, 0.3, 3.8]],
  /* 15 parking_garage */ [[6.0, 0.96, 0.42, 0.34], [0.0, 0, 3, 0], [0.0, 0.90, 0.0, 3.0]],
  /* 16 houseboat      */ [[2.5, 0.50, 0.45, 0.35], [0.0, 0, 1, 1], [1.0, 0.80, 0.2, 2.8]],
  /* 17 military_hist. */ [[3.0, 0.40, 0.55, 0.30], [0.0, 0, 1, 1], [0.4, 0.85, 0.4, 3.4]],
];

export const CITY_GLSL_COMMON = /* glsl */ `
float ctHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float ctHash3(vec3 p3) { p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
float ctNoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(ctHash(i), ctHash(i + vec2(1, 0)), u.x), mix(ctHash(i + vec2(0, 1)), ctHash(i + vec2(1, 1)), u.x), u.y); }
`;

const BUILDING_FRAG_PARS = /* glsl */ `
uniform vec4 ctStyleA[18];
uniform vec4 ctStyleB[18];
uniform vec4 ctStyleC[18];
uniform vec2 ctFade;
uniform float ctNight;
uniform float ctLit;
uniform float ctWin;
varying vec4 vWall;
varying vec4 vPrm;
varying vec4 vCol;
varying vec3 vWPos;
${CITY_GLSL_COMMON}
// box-filtered periodic pulse: fraction of [x - w/2, x + w/2] inside [a, b] (mod 1)
float ctPulse(float x, float a, float b, float w) {
  float x0 = x - 0.5 * w, x1 = x + 0.5 * w, d = b - a;
  return ((floor(x1) * d + clamp(fract(x1) - a, 0.0, d)) - (floor(x0) * d + clamp(fract(x0) - a, 0.0, d))) / w;
}
vec3 ctLin(vec3 c) { return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878); }
void ctSurface(out vec3 alb, out float rough, out float metal, out vec3 emis, out vec2 bump) {
  int st = int(vPrm.y + 0.5);
  vec4 A = ctStyleA[st], SB = ctStyleB[st], SC = ctStyleC[st];
  float kind = vPrm.z, seed = vCol.a;
  bump = vec2(0.0); emis = vec3(0.0); metal = 0.0;
  if (kind > 0.5 && kind < 1.5) {
    // ---------------- roof: orthophoto (T's groundAlbedo) + A2 roof colour + micro detail
    vec3 rc = ctLin(vCol.rgb);
    float hTop = vWall.z;
#ifdef CT_GROUND
    vec3 ga = groundAlbedo(vWPos.xz);
    float img = 1.0 - smoothstep(30.0, 80.0, hTop);            // tall towers lean in the imagery
    rc = mix(rc, ga, 0.85 * img);
#endif
    vec2 q = vWPos.xz * 2.5;
    float fwq = length(fwidth(q));
    float gn = mix(ctNoise(q) * 0.6 + ctNoise(q * 3.1) * 0.4, 0.5, smoothstep(0.3, 1.2, fwq));
    rc *= 0.88 + 0.24 * gn;
    // rooftop boxes (HVAC, stair towers) on big flat non-residential roofs
    vec2 cq = vWPos.xz / 7.0;
    vec2 cid = floor(cq), cf = fract(cq);
    float hb = ctHash(cid + seed * 31.0);
    float fwc = length(fwidth(cq));
    if (hb > 0.86 && hTop > 12.0 && fwc < 0.4) {
      vec2 e = abs(cf - 0.5);
      float box = step(e.x, 0.18 + 0.1 * hb) * step(e.y, 0.14);
      float sh = step(e.x, 0.24 + 0.1 * hb) * step(e.y, 0.2) * step(0.5, cf.y) * (1.0 - box);
      rc = mix(rc, vec3(0.42, 0.42, 0.40), box * (1.0 - smoothstep(0.15, 0.4, fwc)));
      rc *= 1.0 - 0.45 * sh * (1.0 - smoothstep(0.15, 0.4, fwc));
    }
    // shingle / tile rows on pitched roofs (world normal from derivatives)
    vec3 wn = normalize(cross(dFdx(vWPos), dFdy(vWPos)));
    if (abs(wn.y) < 0.97 && length(wn.xz) > 0.05) {
      float sc = dot(vWPos.xz, normalize(wn.xz)) / 0.32;
      float fsc = max(fwidth(sc), 1e-3);
      float row = ctPulse(sc, 0.0, 0.18, fsc);
      rc *= 1.0 - 0.22 * (row - 0.18) * (1.0 - smoothstep(0.3, 0.8, fsc));
      bump.y += 0.0;
    }
    alb = clamp(rc, 0.0, 1.0);
    rough = 0.88;
    return;
  }
  // ---------------- walls
  float u = vWall.x, h = vWall.y, hTop = vWall.z, L = max(vWall.w, 0.01);
  float fh = max(vPrm.x / 16.0, 2.0);
  float nb = max(1.0, floor(L / A.x + 0.5));
  float bw = L / nb;
  vec2 cell = vec2(u / bw, h / fh);
  vec2 fw = max(fwidth(cell), vec2(1e-3));
  vec2 id = floor(cell);
  float detail = 1.0 - smoothstep(0.3, 0.8, max(fw.x, fw.y));
  // wall colour: A2 palette (sRGB), moderately desaturated, luminance clamped
  vec3 base = ctLin(vCol.rgb);
  float lum = dot(base, vec3(0.2126, 0.7152, 0.0722));
  base = max(mix(vec3(lum), base, 1.25), 0.0);
  base *= clamp(lum, 0.05, 0.5) / max(lum, 1e-3);
  float pat = SB.z;
  // patterns (filtered)
  if (pat > 0.5 && pat < 1.5) {        // wooden siding
    float ys = h / 0.2, fws = max(fwidth(ys), 1e-3);
    float sd = ctPulse(ys, 0.0, 0.14, fws);
    base *= 1.0 - 0.18 * (sd - 0.14);
    bump.y += (sd - 0.14) * 0.35 * (1.0 - smoothstep(0.2, 0.6, fws));
  } else if (pat > 1.5 && pat < 2.5) { // brick
    vec2 bq = vec2(u / 0.24, h / 0.08); bq.x += 0.5 * mod(floor(bq.y), 2.0);
    vec2 fwb = max(fwidth(bq), vec2(1e-3));
    float mortar = 1.0 - ctPulse(bq.x, 0.0, 0.9, fwb.x) * ctPulse(bq.y, 0.0, 0.85, fwb.y);
    base = mix(base * (0.85 + 0.3 * mix(ctHash(floor(bq)), 0.5, smoothstep(0.2, 0.6, fwb.x))), vec3(0.32, 0.30, 0.27), mortar * 0.5);
  } else if (pat > 2.5 && pat < 3.5) { // panels: joints on the bay/floor grid
    float j = max(1.0 - ctPulse(cell.x, 0.02, 1.0, fw.x), 1.0 - ctPulse(cell.y, 0.02, 1.0, fw.y));
    base *= 1.0 - 0.25 * j;
  } else if (pat > 3.5 && pat < 4.5) { // corrugated metal
    float c = u / 0.16;
    bump.x += sin(c * 6.2832) * 0.35 * (1.0 - smoothstep(0.1, 0.4, fwidth(c)));
  } else if (pat > 4.5) {              // stone blocks
    vec2 sq = vec2(u / 1.2, h / 0.6); sq.x += 0.5 * mod(floor(sq.y), 2.0);
    vec2 fws = max(fwidth(sq), vec2(1e-3));
    float jn = 1.0 - ctPulse(sq.x, 0.0, 0.96, fws.x) * ctPulse(sq.y, 0.0, 0.93, fws.y);
    base *= 1.0 - 0.18 * jn;
  }
  // weathering: vertical streaks, grime near the ground, per-building tone
  float streak = ctNoise(vec2(u * 0.6 + seed * 37.0, h * 0.035 + seed * 11.0));
  base *= 0.86 + 0.22 * streak;
  base *= mix(0.72, 1.0, smoothstep(-0.5, 3.0, h));
  base *= 0.9 + 0.2 * fract(seed * 7.13);
  // alternating bays (Victorian bay windows / Sunset box bays read as light/shade bands)
  if (st == 1 || st == 2) base *= 1.0 - 0.07 * step(0.5, fract(id.x * 0.5)) * detail;
  // ---------------- windows
  float winW = A.y, winH = A.z, sill = A.w;
  float gtype = SB.y;
  bool gfloor = h < fh && gtype > 0.5 && hTop > fh * 1.5;
  if (gfloor) {
    if (gtype < 1.5) { winW = 0.86; winH = 0.70; sill = 0.08; }
    else if (gtype < 2.5) { winW = 0.62; winH = 0.62; sill = 0.0; }
    else { winW = 0.9; winH = 0.8; sill = 0.02; }
  }
  float mx = ctPulse(cell.x, 0.5 - 0.5 * winW, 0.5 + 0.5 * winW, fw.x);
  float my = ctPulse(cell.y, sill, sill + winH, fw.y);
  float m = mx * my;
  float topFloors = floor((hTop - 0.35) / fh);
  m *= 1.0 - smoothstep(topFloors - fw.y, topFloors + fw.y, cell.y);
  m *= smoothstep(-fw.y, fw.y, cell.y);
  if (kind > 1.5 || bw < 1.1) m = 0.0;                    // blank party walls / slivers
  // window frames / trim (white on Victorians)
  float frame = 0.0;
  if (SB.w > 0.5 && m >= 0.0) {
    float fx = ctPulse(cell.x, 0.5 - 0.5 * winW - 0.06, 0.5 + 0.5 * winW + 0.06, fw.x);
    float fy = ctPulse(cell.y, sill - 0.05, sill + winH + 0.07, fw.y);
    frame = clamp(fx * fy - m, 0.0, 1.0) * step(0.5, 1.0 - step(1.5, kind)) * (1.0 - smoothstep(topFloors - fw.y, topFloors + fw.y, cell.y)) * smoothstep(-fw.y, fw.y, cell.y);
  }
  // cornice band at the eave
  float corn = smoothstep(hTop - 1.0, hTop - 0.8, h) * SC.z;
  vec3 trim = vec3(0.78, 0.76, 0.72);
  vec3 wall = mix(base, trim, max(frame * 0.9, corn * 0.7));
  if (corn > 0.0) bump.y += (smoothstep(hTop - 1.05, hTop - 0.95, h) - smoothstep(hTop - 0.95, hTop - 0.85, h)) * 0.8 * SC.z * detail;
  // glass
  float gh = ctHash3(vec3(id, seed * 97.0));
  float glassy = SB.x;
  vec3 tint = fract(seed * 3.7) < 0.35 ? vec3(0.30, 0.42, 0.46) : (fract(seed * 3.7) < 0.6 ? vec3(0.28, 0.30, 0.33) : (fract(seed * 3.7) < 0.8 ? vec3(0.36, 0.31, 0.24) : vec3(0.22, 0.32, 0.45)));
  vec3 glassAlb = mix(vec3(0.03, 0.035, 0.04), tint * 0.55, glassy);
  float blinds = step(0.78, gh) * (1.0 - glassy) * detail;
  glassAlb = mix(glassAlb, vec3(0.32, 0.29, 0.24), blinds * 0.6);
  // lintel shadow at the top of each window
  float lint = smoothstep(sill + winH - 0.18, sill + winH, fract(cell.y)) * detail * (1.0 - glassy);
  glassAlb *= 1.0 - 0.5 * lint;
  bool door = gfloor && gtype > 1.5 && gtype < 2.5;
  vec3 doorAlb = vec3(0.55, 0.53, 0.5) * (0.8 + 0.3 * gh);
  vec3 winAlb = door ? doorAlb : glassAlb;
  alb = mix(wall, winAlb, m);
  bump *= 1.0 - m;
  float gRough = mix(0.12, 0.05 + 0.08 * gh * detail, glassy);
  rough = mix(SC.y, door ? 0.6 : gRough, m);
  metal = door ? 0.0 : m * glassy * 0.6;
  // curtain-wall panels: slightly different orientation per panel -> broken reflections
  if (!door) bump += (vec2(ctHash(id + 3.1), ctHash(id + 7.7)) - 0.5) * 0.05 * glassy * m * detail;
  if (st == 15) { alb = mix(wall, vec3(0.03), m); rough = mix(SC.y, 0.95, m); metal = 0.0; }   // open garage decks
  // ---------------- night: lit windows, storefronts, street-level bounce
  if (ctNight > 0.001) {
    float litP = ctLit * SC.x;
    float lit = step(ctHash3(vec3(id.yx, seed * 53.0 + 1.0)), litP);
    float c = ctHash(id * 1.37 + seed * 17.0);
    vec3 lc = c < 0.55 ? vec3(1.0, 0.70, 0.42) : (c < 0.85 ? vec3(1.0, 0.86, 0.68) : vec3(0.78, 0.88, 1.0));
    float li = 0.45 + 1.1 * ctHash(id.yx * 2.1 + seed);
    vec3 avg = vec3(1.0, 0.78, 0.55) * litP * 0.45;
    vec3 win = mix(avg, lc * li * lit, detail);
    float wl = ctWin;
    if (gfloor && gtype < 1.5) { win = mix(vec3(1.0, 0.85, 0.65) * 0.8, vec3(1.0, 0.86, 0.66) * step(0.25, gh) * (0.7 + gh), detail); wl *= 3.0; }
    if (door) win = vec3(0.0);
    if (st == 15) { win = vec3(0.85, 0.92, 1.0) * 0.6; }
    emis = win * wl * m * ctNight;
    emis += wall * ctNight * 0.02 * (1.0 - smoothstep(2.0, 16.0, h)) * vec3(1.0, 0.8, 0.55);
  }
}
`;

/**
 * Building material factory. Every node gets its own material instance (own ctFade), all sharing one program.
 */
export function createBuildingMaterials(engine) {
  const gt = engine.terrain?.groundTexture || null;
  const shared = {
    ctStyleA: { value: STYLES.map((s) => new THREE.Vector4(...s[0])) },
    ctStyleB: { value: STYLES.map((s) => new THREE.Vector4(...s[1])) },
    ctStyleC: { value: STYLES.map((s) => new THREE.Vector4(...s[2])) },
    ctNight: { value: 0 },
    ctLit: { value: 0.5 },
    ctWin: { value: 0.09 },
  };
  const key = 'sfcity-bldg-v1' + (gt ? '-g' : '');
  function onBeforeCompile(shader) {
    const fade = this.userData.ctFade;
    Object.assign(shader.uniforms, shared, { ctFade: fade });
    if (gt) Object.assign(shader.uniforms, gt.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aWall;\nattribute vec4 aPrm;\nattribute vec4 aCol;\nvarying vec4 vWall;\nvarying vec4 vPrm;\nvarying vec4 vCol;\nvarying vec3 vWPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = aWall; vPrm = aPrm; vCol = aCol;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + (gt ? '#define CT_GROUND\n' + gt.glsl + '\n' : '') + BUILDING_FRAG_PARS)
      .replace('#include <color_fragment>', `#include <color_fragment>
      if (ctFade.x < 0.999 || ctFade.y > 0.5) {
        float dn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        if (ctFade.y < 0.5 ? dn >= ctFade.x : dn < ctFade.x) discard;
      }
      vec3 ctAlb; float ctRough; float ctMetal; vec3 ctEmis; vec2 ctBump;
      ctSurface(ctAlb, ctRough, ctMetal, ctEmis, ctBump);
      diffuseColor.rgb = ctAlb;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = ctRough;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = ctMetal;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (abs(ctBump.x) + abs(ctBump.y) > 0.0) {
        vec3 upV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        vec3 tV = cross(upV, normal);
        float tl = length(tV);
        if (tl > 0.3) { tV /= tl; vec3 bV = cross(normal, tV); normal = normalize(normal + tV * ctBump.x + bV * ctBump.y); }
      }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = ctEmis;');
  }
  function make() {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.0 });
    m.userData.ctFade = { value: new THREE.Vector2(1, 0) };
    m.onBeforeCompile = onBeforeCompile;
    m.customProgramCacheKey = () => key;
    return m;
  }
  return { shared, make };
}

// ------------------------------------------------------------------------------------------------ lights
const LIGHT_VS = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 aInfo;
uniform float uNight;
uniform float uTime;
uniform float uPx;
uniform float uStreet;
uniform float uObst;
uniform vec2 ctFade;
varying vec3 vCol;
varying float vA;
void main() {
  float t = floor(aInfo.w), ph = fract(aInfo.w);
  vec4 mv = modelViewMatrix * vec4(aInfo.xyz, 1.0);
  float d = max(-mv.z, 1.0);
  float sz, I; vec3 col;
  if (t > 9.5) {
    sz = 3.0; col = vec3(1.0, 0.05, 0.02);
    I = uObst * step(fract(uTime * 0.5 + ph), 0.42);
  } else {
    sz = (t > 1.5 && t < 2.5) ? 1.8 : (t > 2.5 && t < 3.5 ? 0.9 : 1.3);
    col = ph < 0.3 ? vec3(1.0, 0.52, 0.16) : (ph < 0.86 ? vec3(1.0, 0.80, 0.56) : vec3(0.84, 0.90, 1.0));
    I = uStreet * (0.75 + 0.5 * fract(ph * 7.0));
  }
  float px = sz * uPx / d;
  float pc = clamp(px, 2.0, 40.0);
  float e = px * px / (pc * pc);
  e = max(e, 0.06 / (1.0 + d / 2500.0));   // keep the far grid glittering (less than energy-exact)
  vA = I * min(e, 1.0) * uNight * (ctFade.y < 0.5 ? ctFade.x : 1.0 - ctFade.x);
  vCol = col;
  gl_PointSize = pc;
  gl_Position = projectionMatrix * mv;
  if (vA < 2e-4) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  #include <logdepthbuf_vertex>
}`;
const LIGHT_FS = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vCol;
varying float vA;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  float g = exp(-r2 * 6.0) * (1.0 - r2 * 0.6) + 0.6 * exp(-r2 * 40.0);
  gl_FragColor = vec4(vCol * vA * g, 1.0);
  #include <logdepthbuf_fragment>
}`;

const POOL_VS = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 iPool;
attribute vec2 iSlope;
uniform float uNight;
uniform float uPoolR;
uniform float uPoolI;
uniform vec3 uCam;
uniform vec2 ctFade;
varying vec2 vUv;
varying vec3 vCol;
varying float vA;
void main() {
  float t = floor(iPool.w), ph = fract(iPool.w);
  float r = (t > 1.5 && t < 2.5) ? 17.0 : ((t > 2.5 && t < 3.5) ? 6.0 : 11.0);
  vec3 wc = (modelMatrix * vec4(iPool.xyz, 1.0)).xyz;
  float d = distance(wc, uCam);
  vUv = position.xy;
  vCol = ph < 0.3 ? vec3(1.0, 0.55, 0.2) : (ph < 0.86 ? vec3(1.0, 0.82, 0.6) : vec3(0.85, 0.9, 1.0));
  vA = uPoolI * uNight * (1.0 - smoothstep(uPoolR * 0.55, uPoolR, d)) * (ctFade.y < 0.5 ? ctFade.x : 1.0 - ctFade.x);
  vec3 p = iPool.xyz + vec3(position.x * r, 0.3 + (position.x * iSlope.x + position.y * iSlope.y) * r, position.y * r);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  if (vA < 1e-4) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  #include <logdepthbuf_vertex>
}`;
const POOL_FS = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec2 vUv;
varying vec3 vCol;
varying float vA;
void main() {
  float r2 = dot(vUv, vUv);
  if (r2 > 1.0) discard;
  float g = (1.0 - r2) * (1.0 - r2);
  gl_FragColor = vec4(vCol * vA * g, 1.0);
  #include <logdepthbuf_fragment>
}`;

export function createLightMaterials(engine) {
  const su = engine.sharedUniforms;
  const shared = { uNight: { value: 0 }, uTime: su.uTime, uPx: { value: 500 }, uStreet: { value: 2.6 }, uObst: { value: 45 }, uPoolR: { value: 600 }, uPoolI: { value: 0.05 }, uCam: su.uCamPos };
  function make() {
    const m = new THREE.ShaderMaterial({ uniforms: { ...shared, ctFade: { value: new THREE.Vector2(1, 0) } }, vertexShader: LIGHT_VS, fragmentShader: LIGHT_FS,
      transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending });
    m.userData.ctFade = m.uniforms.ctFade;
    return m;
  }
  function makePool() {
    const m = new THREE.ShaderMaterial({ uniforms: { ...shared, ctFade: { value: new THREE.Vector2(1, 0) } }, vertexShader: POOL_VS, fragmentShader: POOL_FS,
      transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    m.userData.ctFade = m.uniforms.ctFade;
    return m;
  }
  const quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  quad.setIndex([0, 2, 1, 0, 3, 2]);
  return { shared, make, makePool, quad };
}

// ------------------------------------------------------------------------------------------------ trees
// Instanced trees: template geometry (crown sphere at origin r=1 with aPart=1, trunk cylinder y 0..1 with aPart=0),
// per-instance iPos (world x, ground y, z, height), iPrm (crown radius, type, seed, -). The vertex shader shapes
// the crown by type (broadleaf round, conifer cone, cypress flat-wide, palm, eucalyptus tall) and applies wind sway.
// ctLod: 1 = near set (drawn inside ctNearR), 0 = far set (drawn outside).
const TREE_VS_PARS = /* glsl */ `
attribute vec4 iPos;
attribute vec4 iPrm;
attribute float aPart;
uniform vec3 ctCam;
uniform float ctNearR;
uniform float ctLod;
uniform float ctFarR;
uniform float ctShadowR;
uniform vec3 ctThin;
uniform float ctTime;
uniform vec3 ctWind;
varying vec3 vTreeCol;
varying float vTreeAO;
varying vec3 vTreeLocal;
`;
const TREE_VS_BODY = /* glsl */ `
  float tType = iPrm.y, tSeed = iPrm.z, tR = iPrm.x, tH = iPos.w;
  float dCam = distance(iPos.xz, ctCam.xz);
  float thin = ctLod > 0.5 ? 1.0 : clamp(1.0 - (dCam - ctThin.x) / ctThin.y, ctThin.z, 1.0);
  tR *= min(inversesqrt(thin), 1.6);
  float crownH = tType < 0.5 ? tR * 0.85 : (tType < 1.5 ? tH * 0.36 : (tType < 2.5 ? tR * 0.5 : (tType < 3.5 ? tR * 0.32 : tH * 0.32)));
  crownH = min(crownH, tH * 0.48);
  float crownY = tH - crownH;
  vec3 p = position;
  vTreeLocal = p;
  if (aPart > 0.5) {
    if (tType > 0.5 && tType < 1.5) p.xz *= mix(1.0, 0.12, clamp((p.y + 1.0) * 0.5, 0.0, 1.0));   // conifer cone
    if (tType > 1.5 && tType < 2.5) p.xz *= 1.0 + 0.25 * sin(atan(p.z, p.x) * 3.0 + tSeed * 20.0);  // cypress irregular
    p *= vec3(tR, crownH, tR);
    p.y += crownY;
    vTreeAO = 0.55 + 0.45 * clamp(position.y * 0.5 + 0.5, 0.0, 1.0);
  } else {
    float tr = tType > 2.5 && tType < 3.5 ? 0.22 : clamp(tH * 0.018, 0.12, 0.45);
    p.xz *= tr;
    p.y *= crownY + crownH * 0.3;
    vTreeAO = -0.6;
  }
  float ang = tSeed * 6.2832;
  float ca = cos(ang), sa = sin(ang);
  p.xz = vec2(ca * p.x - sa * p.z, sa * p.x + ca * p.z);
  float sway = pow(clamp(p.y / max(tH, 1.0), 0.0, 1.0), 2.0);
  vec2 wv = ctWind.xz;
  p.xz += (wv * 0.012 + wv * 0.01 * sin(ctTime * 1.3 + tSeed * 40.0) + vec2(0.05) * sin(ctTime * 2.1 + tSeed * 13.0)) * sway * tH * 0.1;
  float thr = ctNearR * (0.85 + 0.3 * fract(tSeed * 13.7));
  bool show = ctLod > 0.5 ? dCam < thr : (dCam >= thr && dCam < ctFarR && tSeed < thin);
#ifdef CT_TREE_DEPTH
  show = show && dCam < ctShadowR;
#endif
  vec3 transformed = show ? p + iPos.xyz : vec3(0.0, -1.0e5, 0.0);
`;

export function createTreeMaterials(engine) {
  const su = engine.sharedUniforms;
  const gt = engine.terrain?.groundTexture || null;
  const shared = { ctCam: { value: new THREE.Vector3() }, ctNearR: { value: 500 }, ctFarR: { value: 4000 }, ctThin: { value: new THREE.Vector3(900, 4000, 0.3) }, ctShadowR: { value: 260 }, ctTime: su.uTime, ctWind: su.uWind };
  const COLORS = /* glsl */ `
  vec3 treeTypeColor(float t, float s) {
    vec3 c = t < 0.5 ? vec3(0.11, 0.16, 0.055) : (t < 1.5 ? vec3(0.05, 0.085, 0.04) : (t < 2.5 ? vec3(0.045, 0.075, 0.035) : (t < 3.5 ? vec3(0.13, 0.17, 0.07) : (t < 4.5 ? vec3(0.10, 0.12, 0.08) : vec3(0.09, 0.13, 0.05)))));
    return c * 1.15 * (0.75 + 0.5 * fract(s * 7.31));
  }`;
  function patch(shader, lodVal, depth) {
    Object.assign(shader.uniforms, shared, { ctLod: { value: lodVal }, ctLeafy: { value: lodVal } });
    if (gt && !depth) Object.assign(shader.uniforms, gt.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + (depth ? '#define CT_TREE_DEPTH\n' : '') + TREE_VS_PARS + ((gt && !depth) ? '#define CT_GROUND\n' + gt.glslLod : '') + COLORS)
      .replace('#include <begin_vertex>', TREE_VS_BODY + (depth ? '' : `
        vTreeCol = treeTypeColor(iPrm.y, iPrm.z);
        #ifdef CT_GROUND
        vec3 ga = groundAlbedoLod(iPos.xz, 1.5);
        vTreeCol = mix(vTreeCol, clamp(ga * vec3(0.9, 1.1, 0.8), vTreeCol * 0.7, vTreeCol * 1.6), 0.3);
        #endif
      `));
    if (!depth) {
      shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        { float tT = iPrm.y; float tR = iPrm.x; float tH = iPos.w;
          float cH = tT < 0.5 ? tR * 0.85 : (tT < 1.5 ? tH * 0.36 : (tT < 2.5 ? tR * 0.5 : (tT < 3.5 ? tR * 0.32 : tH * 0.32)));
          cH = min(cH, tH * 0.48);
          if (aPart > 0.5) objectNormal = normalize(objectNormal / vec3(tR, cH, tR) + vec3(0.0, 0.35 / max(cH, 0.5), 0.0));
          float a = iPrm.z * 6.2832; float c = cos(a), s = sin(a);
          objectNormal.xz = vec2(c * objectNormal.x - s * objectNormal.z, s * objectNormal.x + c * objectNormal.z); }`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vTreeCol;\nvarying float vTreeAO;\nvarying vec3 vTreeLocal;\nuniform float ctLeafy;\n' + CITY_GLSL_COMMON)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float lf = ctNoise(vTreeLocal.xz * 4.0 + vTreeLocal.y * 3.0) * 0.6 + ctNoise(vTreeLocal.xy * 9.0) * 0.4;
          if (ctLeafy > 0.5 && vTreeAO > 0.0) {
            float camD = length(vViewPosition);
            float lv = ctNoise(vTreeLocal.xz * 7.0 + vTreeLocal.y * 5.3) * 0.55 + ctNoise(vTreeLocal.zy * 13.0 + 3.1) * 0.45;
            float edge = smoothstep(0.35, 1.0, length(vTreeLocal));
            if (camD < 220.0 && lv < 0.18 + 0.32 * edge * (1.0 - smoothstep(120.0, 220.0, camD))) discard;
            lf = mix(lf, lv, 0.6);
          }
          diffuseColor.rgb = (vTreeAO < 0.0 ? vec3(0.07, 0.055, 0.04) : vTreeCol * vTreeAO) * (0.55 + 0.8 * lf);`);
    }
  }
  function make(lod) {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.0, side: lod ? THREE.DoubleSide : THREE.FrontSide });
    m.onBeforeCompile = (shader) => patch(shader, lod, false);
    m.customProgramCacheKey = () => 'sfcity-tree-v1-' + lod + (gt ? 'g' : '');
    return m;
  }
  function makeDepth(lod) {
    const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    m.onBeforeCompile = (shader) => patch(shader, lod, true);
    m.customProgramCacheKey = () => 'sfcity-treedepth-v1-' + lod;
    return m;
  }
  return { shared, make, makeDepth };
}

/** Template tree geometry: crown ('octa' 8 tris | 'ico0' 20 | 'ico1' 80; smooth normals, aPart 1) + trunk (open cylinder, aPart 0). */
export function makeTreeTemplate(kind, trunk) {
  const crown = kind === 'octa' ? new THREE.OctahedronGeometry(1, 0) : new THREE.IcosahedronGeometry(1, kind === 'ico1' ? 1 : 0);
  const parts = [crown];
  if (trunk) { const c = new THREE.CylinderGeometry(1, 1.3, 1, 6, 1, true); c.translate(0, 0.5, 0); parts.push(c); }
  const pos = [], nrm = [], part = [];
  parts.forEach((g, k) => {
    const gi = g.index ? g.toNonIndexed() : g;
    const P = gi.attributes.position, N = gi.attributes.normal;
    for (let v = 0; v < P.count; v++) {
      let x = P.getX(v), y = P.getY(v), z = P.getZ(v);
      if (k === 0) {
        const l = Math.hypot(x, y, z) || 1; nrm.push(x / l, y / l, z / l);
        const n = kind === 'octa' ? 1 : 1 + 0.12 * Math.sin(x * 5.1 + z * 3.3) * Math.cos(y * 4.2 + x * 2.7); x *= n; y *= n; z *= n;
      } else nrm.push(N.getX(v), N.getY(v), N.getZ(v));
      pos.push(x, y, z); part.push(k === 0 ? 1 : 0);
    }
  });
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  return geo;
}
