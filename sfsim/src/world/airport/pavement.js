// F — pavement: runways (procedural grooved asphalt + FAA precision markings, analytic box-filtered = crisp
// and alias-free), taxiways/aprons (orthophoto + concrete slabs/joints/stains), apt.dat linear features as
// ribbons, physics surfaces. All meshes follow the terrain heights and are pulled toward the camera in the
// vertex shader (log depth ignores polygonOffset) so there is no z-fighting at any distance.
import * as THREE from 'three';
import { GLSL_NOISE } from '../../core/glsl.js';
import { runwayFrame } from './layout.js';

const LIGHT_FALLBACK = /* glsl */ `
uniform vec3 uSunDir; uniform vec3 uSunColor; uniform vec3 uAmbient;
vec3 sfDiffuseLighting(vec3 p, vec3 n) { return (uSunColor * max(dot(n, uSunDir), 0.0) + uAmbient) * 0.318309886; }
vec3 keyLightIrradiance(vec3 p) { return uSunColor; }
vec3 keyLightDir() { return uSunDir; }`;
const GROUND_FALLBACK = /* glsl */ `
vec3 groundAlbedo(vec2 p) { return vec3(0.11, 0.11, 0.105); }
vec3 groundAlbedoLod(vec2 p, float l) { return vec3(0.11, 0.11, 0.105); }`;

export function shaderEnv(engine) {
  const L = engine.sky?.lighting, G = engine.terrain?.groundTexture, A = engine.sky?.atmosphere;
  const su = engine.sharedUniforms;
  return {
    uniforms: { ...(L ? L.uniforms : { uSunDir: su.uSunDir, uSunColor: su.uSunColor, uAmbient: su.uAmbient }), ...(G ? G.uniforms : {}) },
    lighting: L ? L.glsl : LIGHT_FALLBACK,
    ground: G ? G.glsl : GROUND_FALLBACK,
    hasGround: !!G, atm: A,
  };
}

const VS = /* glsl */ `
attribute vec3 aAux;
uniform float uPull;
varying vec3 vWorld; varying vec3 vAux;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz; vAux = aAux;
  vec4 mv = viewMatrix * wp;
  mv.xyz *= 1.0 - uPull;
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`;

const COMMON_FS = /* glsl */ `
float box1(float x, float a, float b, float w) { return clamp((min(x + 0.5 * w, b) - max(x - 0.5 * w, a)) / w, 0.0, 1.0); }
// periodic "on" intervals [0, duty*P) (+k*P), box-filtered over a footprint w
float dashes(float x, float P, float duty, float w) {
  float a = (x + 0.5 * w) / P, b = (x - 0.5 * w) / P, d = duty;
  return clamp(((floor(a) * d + min(fract(a), d)) - (floor(b) * d + min(fract(b), d))) * P / w, 0.0, 1.0);
}
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`;

// ---------------------------------------------------------------- runway
const RUNWAY_FS = (env) => /* glsl */ `
uniform float uL, uW, uSh, uDA, uDB, uOvA, uOvB, uGlyphN, uNight, uPrecA, uPrecB;
uniform vec3 uGlyA, uGlyB;
uniform sampler2D uGlyphs;
varying vec3 vWorld; varying vec3 vAux;
#include <common>
#include <logdepthbuf_pars_fragment>
${env.lighting}
${env.ground}
${GLSL_NOISE}
${COMMON_FS}
vec2 gDX, gDY;   // derivatives of (s,t) for glyph sampling
float glyph(float s, float t, float idx, float s0, float tc, float h, float wd, float dirSign) {
  vec2 g = vec2((t - tc) / wd + 0.5, (s - s0) / h);
  float inside = box1(g.x, 0.0, 1.0, 1e-4) * box1(g.y, 0.0, 1.0, 1e-4) * step(0.0, idx);
  vec2 uv = vec2((max(idx, 0.0) + 0.1 + 0.8 * clamp(g.x, 0.0, 1.0)) / uGlyphN, clamp(g.y, 0.0, 1.0));
  vec2 dx = vec2(gDX.y / wd * 0.8 / uGlyphN, gDX.x / h) * dirSign, dy = vec2(gDY.y / wd * 0.8 / uGlyphN, gDY.x / h) * dirSign;
  return inside * textureGrad(uGlyphs, uv, dx, dy).r;
}
float arrowHead(float s, float t, float sa, float tc, float len, float hb, vec2 fw) {
  float q = sa - s;
  return clamp(q / fw.x + 0.5, 0.0, 1.0) * clamp((len - q) / fw.x + 0.5, 0.0, 1.0) * clamp((hb * q / len - abs(t - tc)) / fw.y + 0.5, 0.0, 1.0);
}
float tdzBars(float s, float at, float s0, float n, vec2 fw) {
  float b = 0.0;
  for (int k = 0; k < 3; k++) { if (float(k) >= n) break; float t0 = 11.0 + float(k) * 3.35; b = max(b, box1(at, t0, t0 + 1.83, fw.y)); }
  return b * box1(s, s0, s0 + 22.86, fw.x);
}
// markings of one runway end in end-local coordinates (s along the landing direction from the physical end, t right)
float endMarks(float s, float t, vec2 fw, float D, vec3 gly, float ov, float prec, float dirSign, inout float yel) {
  float hw = 0.5 * uW, at = abs(t), m = 0.0;
  if (D > 1.0) {
    m = max(m, box1(s, D - 3.05, D, fw.x) * box1(t, -hw + 1.0, hw - 1.0, fw.y));
    // arrowheads across the runway before the bar
    for (int k = 0; k < 4; k++) { float tc = 5.0 + float(k) * 7.0; m = max(m, arrowHead(s, t, D - 4.6, tc, 13.7, 1.6, fw)); m = max(m, arrowHead(s, t, D - 4.6, -tc, 13.7, 1.6, fw)); }
    // centreline arrows: shaft + head, 61 m period
    float sp = mod(s - 8.0, 60.96);
    float inArea = box1(s, 8.0, D - 22.0, fw.x);
    m = max(m, inArea * box1(sp, 0.0, 30.0, fw.x) * box1(t, -0.46, 0.46, fw.y));
    m = max(m, inArea * arrowHead(sp, t, 43.7, 0.0, 13.7, 1.6, fw));
  }
  // threshold stripes (16 for 200 ft), 20 ft past the threshold, 150 ft long
  float s0 = D + 6.1, s1 = s0 + 45.72;
  float nS = floor((hw - 2.4) / 3.5);
  m = max(m, box1(s, s0, s1, fw.x) * dashes(at - 1.75, 3.5, 0.5, fw.y) * box1(at, 1.75, 1.75 + nS * 3.5 - 1.75, fw.y));
  // designator: letter (nearer) then number
  float ls = s1 + 12.2, ns = gly.z >= 0.0 ? ls + 18.3 + 6.1 : ls;
  if (gly.z >= 0.0) m = max(m, glyph(s, t, gly.z, ls, 0.0, 18.3, 7.0, dirSign));
  if (gly.x >= 0.0) { m = max(m, glyph(s, t, gly.x, ns, -4.9, 18.3, 7.0, dirSign)); m = max(m, glyph(s, t, gly.y, ns, 4.9, 18.3, 7.0, dirSign)); }
  else m = max(m, glyph(s, t, gly.y, ns, 0.0, 18.3, 7.0, dirSign));
  if (prec > 0.5) {
    // aiming point (1000 ft) and touchdown zone bars
    m = max(m, box1(s, D + 304.8, D + 350.5, fw.x) * box1(at, 11.0, 20.1, fw.y));
    m = max(m, tdzBars(s, at, D + 152.4, 3.0, fw));
    m = max(m, tdzBars(s, at, D + 457.2, 2.0, fw));
    m = max(m, tdzBars(s, at, D + 609.6, 2.0, fw));
    m = max(m, tdzBars(s, at, D + 762.0, 1.0, fw));
    m = max(m, tdzBars(s, at, D + 914.4, 1.0, fw));
  }
  // blast pad chevrons (yellow), before the physical end
  if (ov > 1.0) yel = max(yel, dashes(-s - at * 0.8 + 4.0, 30.48, 0.06, max(fw.x, fw.y) * 1.3) * box1(s, -ov + 2.0, -1.5, fw.x) * box1(at, 0.0, hw - 1.0, fw.y));
  return m;
}
void main() {
  #include <logdepthbuf_fragment>
  float u = vAux.x, v = vAux.y;
  vec2 fw = max(fwidth(vAux.xy), vec2(1e-4));
  float hw = 0.5 * uW;
  // pavement extents + soft blend into the orthophoto
  float alpha = box1(u, -uOvA - 1.0, uL + uOvB + 1.0, 2.0) * box1(abs(v), -1.0, hw + uSh, 2.0);
  if (alpha <= 0.001) discard;
  bool isShoulder = abs(v) > hw + 0.2;
  bool isPad = u < 0.0 || u > uL;
  // --- base: orthophoto colour with painted marks suppressed (luminance clamp to the local median)
  vec3 img = groundAlbedo(vWorld.xz);
  vec3 ref = groundAlbedoLod(vWorld.xz, 5.0);
  float lI = lum(img), lR = lum(ref);
  img *= min(1.0, lR * 1.12 / max(lI, 1e-4));
  vec3 asphalt = mix(vec3(0.095, 0.095, 0.092), img, ${env.hasGround ? '0.75' : '0.0'});
  // procedural detail: paving lanes, patches, aggregate, grooves (fade with footprint)
  float det = clamp(1.0 - max(fw.x, fw.y) / 0.6, 0.0, 1.0);
  float lane = floor((v + 200.0) / 3.81);
  float patchN = hash12(vec2(floor(u / 37.0), lane));
  float tone = 1.0 + (hash12(vec2(lane, 3.7)) - 0.5) * 0.06 + (patchN > 0.93 ? 0.10 : patchN < 0.05 ? -0.08 : 0.0);
  tone += (fbm(vWorld.xz * 0.08) - 0.5) * 0.10;
  float grain = (vnoise(vWorld.xz * 9.0) - 0.5) * 0.18 + (vnoise(vWorld.xz * 31.0) - 0.5) * 0.14;
  tone += grain * det;
  float grooves = isShoulder || isPad ? 0.0 : dashes(u, 0.0381, 0.3, fw.x);
  tone *= 1.0 - 0.10 * grooves;
  tone *= 1.0 - 0.10 * box1(mod(v + 200.0, 3.81), 0.0, 0.05, fw.y) * det;
  vec3 base = asphalt * tone;
  if (isShoulder) base = mix(base, img * 1.05, 0.5);
  // tyre rubber in both touchdown zones
  float sA = u, sB = uL - u;
  float rz = smoothstep(uDA + 120.0, uDA + 330.0, sA) * (1.0 - smoothstep(uDA + 700.0, uDA + 1200.0, sA))
           + smoothstep(uDB + 120.0, uDB + 330.0, sB) * (1.0 - smoothstep(uDB + 700.0, uDB + 1200.0, sB));
  float streak = vnoise(vec2(u * 0.015, v * 0.9)) * 0.7 + vnoise(vec2(u * 0.05, v * 2.7)) * 0.5;
  float rubber = clamp(rz * (1.0 - smoothstep(4.0, 13.0, abs(v))) * (0.35 + 0.65 * streak), 0.0, 1.0);
  // --- markings
  float yel = 0.0, m = 0.0;
  gDX = dFdx(vAux.xy); gDY = dFdy(vAux.xy);
  if (u < 0.5 * uL) m = endMarks(u, v, fw, uDA, uGlyA, uOvA, uPrecA, 1.0, yel);
  else m = endMarks(uL - u, -v, fw, uDB, uGlyB, uOvB, uPrecB, -1.0, yel);
  // centreline 120 ft stripes / 80 ft gaps between the designators
  float c0 = uDA + 125.0, c1 = uL - uDB - 125.0;
  m = max(m, box1(u, c0, c1, fw.x) * dashes(u - c0, 60.96, 0.6, fw.x) * box1(v, -0.46, 0.46, fw.y));
  // side stripes
  m = max(m, box1(abs(v), hw - 0.91, hw, fw.y) * box1(u, 0.0, uL, fw.x));
  float wear = 0.82 + 0.18 * vnoise(vWorld.xz * 1.7);
  vec3 paint = vec3(0.78) * wear;
  vec3 alb = mix(base, paint, m * 0.95);
  alb = mix(alb, vec3(0.62, 0.42, 0.04) * wear, yel);
  alb *= 1.0 - 0.55 * rubber;
  vec3 n = vec3(0.0, 1.0, 0.0);
  vec3 rad = alb * sfDiffuseLighting(vWorld, n);
  // faint sheen (grazing specular of the sun on asphalt)
  vec3 V = normalize(cameraPosition - vWorld), Lk = keyLightDir(), H = normalize(V + Lk);
  float spec = pow(max(dot(n, H), 0.0), 40.0) * 0.04 * (1.0 - m);
  rad += keyLightIrradiance(vWorld) * spec * max(Lk.y, 0.0);
  gl_FragColor = vec4(rad, alpha);
}`;

// ---------------------------------------------------------------- taxiway / apron
const PAVE_FS = (env) => /* glsl */ `
varying vec3 vWorld; varying vec3 vAux;
#include <common>
#include <logdepthbuf_pars_fragment>
${env.lighting}
${env.ground}
${GLSL_NOISE}
${COMMON_FS}
void main() {
  #include <logdepthbuf_fragment>
  vec3 img = groundAlbedo(vWorld.xz);
  ${env.hasGround ? '' : 'img = vAux.x > 1.5 ? vec3(0.32, 0.31, 0.29) : vec3(0.12);'}
  float c = cos(vAux.y), s = sin(vAux.y);
  vec2 p = vec2(c * vWorld.x - s * vWorld.z, s * vWorld.x + c * vWorld.z);
  vec2 fw = max(fwidth(p), vec2(1e-4));
  float det = clamp(1.0 - max(fw.x, fw.y) / 0.5, 0.0, 1.0);
  bool concrete = vAux.x > 1.5;
  vec2 slab = concrete ? vec2(7.62, 6.1) : vec2(3.81, 60.0);
  vec2 cell = floor(p / slab);
  float h = hash12(cell + 17.0);
  float tone = 1.0 + (h - 0.5) * (concrete ? 0.10 : 0.05);
  float j = max(dashes(p.x, slab.x, 0.004, fw.x), concrete ? dashes(p.y, slab.y, 0.004, fw.y) : 0.0);
  tone *= 1.0 - j * (concrete ? 0.45 : 0.2);
  tone += ((vnoise(vWorld.xz * 7.0) - 0.5) * 0.16 + (vnoise(vWorld.xz * 23.0) - 0.5) * 0.12) * det;
  float stain = smoothstep(0.55, 0.8, fbm(vWorld.xz * 0.12 + 3.1)) * 0.25;
  vec3 alb = img * tone * (1.0 - stain);
  vec3 rad = alb * sfDiffuseLighting(vWorld, vec3(0.0, 1.0, 0.0));
  gl_FragColor = vec4(rad, 1.0);
}`;

// ---------------------------------------------------------------- linear features (ribbons)
// aux: x = along (m), y = lateral (m, signed), z = pattern id. Patterns: see lineStyle()
const LINE_VS = /* glsl */ `
attribute vec3 aAux; attribute vec2 aSide;
uniform float uPull, uPixelAngle;
varying vec3 vWorld; varying vec3 vAux;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float d = length(cameraPosition - wp.xyz);
  float halfW = abs(aAux.y);
  float grow = max(halfW, 1.2 * d * uPixelAngle) / max(halfW, 1e-3);
  wp.xz += aSide * halfW * (grow - 1.0) * sign(aAux.y);
  vWorld = wp.xyz; vAux = vec3(aAux.x, aAux.y * grow, aAux.z);
  vec4 mv = viewMatrix * wp;
  mv.xyz *= 1.0 - uPull;
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`;
const LINE_FS = (env) => /* glsl */ `
varying vec3 vWorld; varying vec3 vAux;
#include <common>
#include <logdepthbuf_pars_fragment>
${env.lighting}
${GLSL_NOISE}
${COMMON_FS}
void main() {
  #include <logdepthbuf_fragment>
  float a = vAux.x, t = vAux.y; int id = int(vAux.z + 0.5);
  vec2 fw = max(fwidth(vAux.xy), vec2(1e-4));
  vec3 Y = vec3(0.80, 0.40, 0.015), K = vec3(0.025), Wt = vec3(0.75), R = vec3(0.55, 0.04, 0.03);
  vec3 col = Y; float cov = 0.0, blk = 0.0;
  if (id == 1) { cov = box1(t, -0.076, 0.076, fw.y); }                                                  // solid yellow CL
  else if (id == 51) { cov = box1(t, -0.076, 0.076, fw.y); blk = box1(t, -0.23, 0.23, fw.y); }            // CL + black border
  else if (id == 2) { cov = box1(t, -0.076, 0.076, fw.y) * dashes(a, 3.0, 0.5, fw.x); }
  else if (id == 3 || id == 53) { cov = max(box1(t, -0.23, -0.076, fw.y), box1(t, 0.076, 0.23, fw.y)); if (id == 53) blk = box1(t, -0.38, 0.38, fw.y); }
  else if (id == 4 || id == 54) {                                                                        // runway hold: 2 solid + 2 dashed
    float solid = max(box1(t, -0.53, -0.38, fw.y), box1(t, -0.23, -0.076, fw.y));
    float dsh = max(box1(t, 0.076, 0.23, fw.y), box1(t, 0.38, 0.53, fw.y)) * dashes(a, 1.83, 0.5, fw.x);
    cov = max(solid, dsh); if (id == 54) blk = box1(t, -0.7, 0.7, fw.y);
  }
  else if (id == 5 || id == 55) { cov = max(box1(t, -0.23, -0.076, fw.y), box1(t, 0.076, 0.23, fw.y) * dashes(a, 1.83, 0.5, fw.x)); if (id == 55) blk = box1(t, -0.38, 0.38, fw.y); }
  else if (id == 6 || id == 56) {                                                                        // ILS hold ladder
    float rails = max(box1(t, -0.6, -0.45, fw.y), box1(t, 0.45, 0.6, fw.y));
    float rungs = box1(t, -0.6, 0.6, fw.y) * dashes(a, 1.2, 0.25, fw.x);
    cov = max(rails, rungs); if (id == 56) blk = box1(t, -0.75, 0.75, fw.y);
  }
  else if (id == 7 || id == 57) { cov = max(box1(t, -0.076, 0.076, fw.y), max(box1(t, -0.38, -0.23, fw.y), box1(t, 0.23, 0.38, fw.y)) * dashes(a, 0.9, 0.5, fw.x)); if (id == 57) blk = box1(t, -0.5, 0.5, fw.y); }
  else if (id == 8 || id == 58) { cov = box1(t, -0.076, 0.076, fw.y) * dashes(a, 6.0, 0.35, fw.x); if (id == 58) blk = box1(t, -0.23, 0.23, fw.y) * dashes(a + 0.3, 6.0, 0.45, fw.x); }
  else if (id == 9 || id == 59) { cov = max(box1(t, -0.23, -0.076, fw.y), box1(t, 0.076, 0.23, fw.y)) * dashes(a, 6.0, 0.35, fw.x); }
  else if (id == 20 || id == 10) { col = Wt; cov = box1(t, -0.076, 0.076, fw.y); }
  else if (id == 21 || id == 11) { col = Wt; cov = box1(t, -0.3, 0.3, fw.y) * dashes(a, 0.6, 0.5, fw.x); }
  else if (id == 22 || id == 12) { col = Wt; cov = box1(t, -0.076, 0.076, fw.y) * dashes(a, 3.0, 0.5, fw.x); }
  else if (id == 30 || id == 14) { col = R; cov = box1(t, -0.076, 0.076, fw.y); }
  else if (id == 31 || id == 15) { col = R; cov = box1(t, -0.076, 0.076, fw.y) * dashes(a, 3.0, 0.5, fw.x); }
  else { cov = box1(t, -0.076, 0.076, fw.y); }
  float wear = 0.8 + 0.2 * vnoise(vWorld.xz * 2.3);
  vec3 alb = mix(K, col * wear, cov / max(max(cov, blk), 1e-4));
  float alpha = max(cov * wear, blk * 0.85);
  if (alpha < 0.002) discard;
  vec3 rad = alb * sfDiffuseLighting(vWorld, vec3(0.0, 1.0, 0.0));
  gl_FragColor = vec4(rad, alpha);
}`;
const LINE_HALF = { 1: 0.3, 51: 0.35, 2: 0.3, 3: 0.4, 53: 0.5, 4: 0.75, 54: 0.8, 5: 0.4, 55: 0.5, 6: 0.8, 56: 0.9, 7: 0.5, 57: 0.6, 8: 0.3, 58: 0.35, 9: 0.4, 59: 0.4, 20: 0.3, 21: 0.4, 22: 0.3, 10: 0.3, 11: 0.4, 12: 0.3 };

// ---------------------------------------------------------------- glyph atlas (runway designators)
const GLYPHS = '0123456789LRC';
function glyphAtlas(engine) {
  const cw = 128, ch = 336, n = GLYPHS.length;
  const cv = document.createElement('canvas'); cv.width = cw * n; cv.height = ch;
  const g = cv.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  for (let i = 0; i < n; i++) {
    g.save();
    g.translate(i * cw + cw / 2, ch - 10);
    g.scale(0.62, 1.0);
    g.font = 'bold 440px "DejaVu Sans Condensed", "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
    g.fillText(GLYPHS[i], 0, 0, 180);
    g.restore();
  }
  // the texture is sampled with v = distance from the glyph baseline toward the far end: flip vertically
  const tex = new THREE.CanvasTexture(cv);
  tex.flipY = true; tex.colorSpace = THREE.NoColorSpace;
  tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(8, engine.renderer.capabilities.getMaxAnisotropy());
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return { tex, n };
}
function identGlyphs(ident) {
  const m = /^0?(\d{1,2})([LRC]?)$/.exec(ident || '');
  if (!m) return new THREE.Vector3(-1, -1, -1);
  const num = m[1], L = m[2] ? GLYPHS.indexOf(m[2]) : -1;
  if (num.length === 1) return new THREE.Vector3(-1, Number(num), L);
  return new THREE.Vector3(Number(num[0]), Number(num[1]), L);
}

// ---------------------------------------------------------------- builders
function runwayGeometry(rw, ground) {
  const fr = runwayFrame(rw), { L, W } = fr, hw = W / 2;
  const ovA = rw.ends[0].overrun || 0, ovB = rw.ends[1].overrun || 0, sh = rw.shoulder ? 7.6 : 1.5;
  const us = []; for (let u = -ovA - 4; u < L + ovB + 4; u += 12) us.push(u); us.push(L + ovB + 4);
  const vs = [-(hw + sh + 2.5), -(hw + sh), -(hw + 0.5), -hw + 0.5, -20, -11, -4, 0, 4, 11, 20, hw - 0.5, hw + 0.5, hw + sh, hw + sh + 2.5];
  const pos = [], aux = [], idx = [];
  for (const u of us) for (const v of vs) {
    const x = fr.A.x + fr.fx * u + fr.rx * v, z = fr.A.z + fr.fz * u + fr.rz * v;
    pos.push(x, ground(x, z) + 0.05, z); aux.push(u, v, 0);
  }
  const nv = vs.length;
  for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < nv - 1; j++) {
    const a = i * nv + j, b = a + 1, c = a + nv, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aAux', new THREE.Float32BufferAttribute(aux, 3));
  g.setIndex(idx); g.computeBoundingSphere(); g.computeBoundingBox();
  return { g, fr, ovA, ovB, sh };
}

function subdividedPolygon(poly, holes, ground, maxEdge, aux, pos, idx) {
  const contour = poly.map(([x, z]) => new THREE.Vector2(x, z));
  const hs = (holes || []).map((h) => h.map(([x, z]) => new THREE.Vector2(x, z)));
  let tris;
  try { tris = THREE.ShapeUtils.triangulateShape(contour, hs); } catch { return; }
  const pts = [...contour, ...hs.flat()].map((p) => [p.x, p.y]);
  const mid = new Map();
  const midpoint = (a, b) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a; let m = mid.get(k); if (m === undefined) { m = pts.length; pts.push([(pts[a][0] + pts[b][0]) / 2, (pts[a][1] + pts[b][1]) / 2]); mid.set(k, m); } return m; };
  const out = [];
  const len2 = (a, b) => (pts[a][0] - pts[b][0]) ** 2 + (pts[a][1] - pts[b][1]) ** 2;
  const stack = tris.map((t) => [t[0], t[1], t[2]]);
  const lim = maxEdge * maxEdge;
  let guard = 0;
  while (stack.length && guard++ < 400000) {
    const [a, b, c] = stack.pop();
    const ab = len2(a, b), bc = len2(b, c), ca = len2(c, a), mx = Math.max(ab, bc, ca);
    if (mx <= lim) { out.push(a, b, c); continue; }
    if (mx === ab) { const m = midpoint(a, b); stack.push([a, m, c], [m, b, c]); }
    else if (mx === bc) { const m = midpoint(b, c); stack.push([a, b, m], [a, m, c]); }
    else { const m = midpoint(c, a); stack.push([a, b, m], [m, b, c]); }
  }
  const base = pos.length / 3;
  for (const [x, z] of pts) { pos.push(x, ground(x, z) + 0.04, z); aux.push(...aux.tmp); }
  for (const i of out) idx.push(base + i);
}

function ribbon(pts, half, id, ground, pos, aux, side, idx) {
  const n = pts.length / 2; if (n < 2) return;
  let along = 0;
  const base = pos.length / 3;
  for (let i = 0; i < n; i++) {
    const x = pts[2 * i], z = pts[2 * i + 1];
    const ip = Math.max(0, i - 1), inx = Math.min(n - 1, i + 1);
    let tx = pts[2 * inx] - pts[2 * ip], tz = pts[2 * inx + 1] - pts[2 * ip + 1];
    const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    if (i > 0) along += Math.hypot(x - pts[2 * i - 2], z - pts[2 * i - 1]);
    const nx = -tz, nz = tx;   // right-hand side of the line direction
    const y = ground(x, z) + 0.07;
    pos.push(x - nx * half, y, z - nz * half, x + nx * half, y, z + nz * half);
    aux.push(along, -half, id, along, half, id);
    side.push(nx, nz, nx, nz);   // the shader multiplies by sign(lateral) to push outward
    if (i < n - 1) { const a = base + 2 * i; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
}

// ---------------------------------------------------------------- physics surfaces
function clipRect(poly, x0, z0, x1, z1) {
  let out = poly;
  const clip = (inside, inter) => { const res = []; for (let i = 0; i < out.length; i++) { const a = out[i], b = out[(i + 1) % out.length]; const ia = inside(a), ib = inside(b); if (ia) res.push(a); if (ia !== ib) res.push(inter(a, b)); } out = res; };
  const ix = (x) => (a, b) => { const t = (x - a[0]) / (b[0] - a[0]); return [x, a[1] + t * (b[1] - a[1])]; };
  const iz = (z) => (a, b) => { const t = (z - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), z]; };
  clip((p) => p[0] >= x0, ix(x0)); if (out.length < 3) return out;
  clip((p) => p[0] <= x1, ix(x1)); if (out.length < 3) return out;
  clip((p) => p[1] >= z0, iz(z0)); if (out.length < 3) return out;
  clip((p) => p[1] <= z1, iz(z1));
  return out;
}

export function registerSurfaces(engine, airport, ground) {
  const world = engine.world; let n = 0;
  for (const rw of airport.runways || []) {
    const fr = runwayFrame(rw), hw = rw.width / 2 + (rw.shoulder ? 7.6 : 1.5);
    const ovA = rw.ends[0].overrun || 0, ovB = rw.ends[1].overrun || 0;
    for (let u = -ovA; u < fr.L + ovB; u += 50) {
      const u1 = Math.min(u + 50, fr.L + ovB);
      const c = (uu, vv) => [fr.A.x + fr.fx * uu + fr.rx * vv, fr.A.z + fr.fz * uu + fr.rz * vv];
      const poly = [c(u, -hw), c(u1, -hw), c(u1, hw), c(u, hw)];
      let h = -Infinity; for (let a = 0; a <= 2; a++) for (let b = -2; b <= 2; b++) { const [x, z] = c(u + ((u1 - u) * a) / 2, (hw * b) / 2); h = Math.max(h, ground(x, z)); }
      world.addSurface({ name: `KSFO runway ${rw.id}`, type: 'runway', polygon: poly, height: h + 0.02, friction: 0.8 }); n++;
    }
  }
  const cell = 50;
  for (const pv of airport.pavements || []) {
    const poly = pv.polygon; if (!poly || poly.length < 3) continue;
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const [x, z] of poly) { a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, z); d = Math.max(d, z); }
    for (let x0 = Math.floor(a / cell) * cell; x0 < c; x0 += cell) for (let z0 = Math.floor(b / cell) * cell; z0 < d; z0 += cell) {
      const q = clipRect(poly, x0, z0, x0 + cell, z0 + cell);
      if (q.length < 3) continue;
      let h = -Infinity;
      for (const [x, z] of q) h = Math.max(h, ground(x, z));
      h = Math.max(h, ground(x0 + cell / 2, z0 + cell / 2));
      world.addSurface({ name: `KSFO ${pv.type}${pv.name ? ' ' + pv.name : ''}`, type: pv.type === 'apron' ? 'apron' : pv.type === 'runway' ? 'runway' : 'taxiway', polygon: q, height: h + 0.02, friction: 0.75 }); n++;
    }
  }
  return n;
}

// ---------------------------------------------------------------- public
export function buildPavement(engine, airport, fdata, ground, group) {
  const env = shaderEnv(engine);
  const out = { meshes: [], materials: [] };
  const atlas = glyphAtlas(engine);
  // runways
  for (const rw of airport.runways || []) {
    const { g, fr, ovA, ovB, sh } = runwayGeometry(rw, ground);
    const A = rw.ends[0], B = rw.ends[1];
    const mat = new THREE.ShaderMaterial({
      name: `runway ${rw.id}`, vertexShader: VS, fragmentShader: RUNWAY_FS(env), transparent: true, depthWrite: true,
      uniforms: { ...env.uniforms, uPull: { value: 0.0016 }, uL: { value: fr.L }, uW: { value: rw.width }, uSh: { value: sh },
        uDA: { value: A.displaced || 0 }, uDB: { value: B.displaced || 0 }, uOvA: { value: ovA }, uOvB: { value: ovB },
        uGlyA: { value: identGlyphs(A.ident) }, uGlyB: { value: identGlyphs(B.ident) }, uGlyphs: { value: atlas.tex }, uGlyphN: { value: atlas.n },
        uPrecA: { value: A.marking >= 3 ? 1 : 0 }, uPrecB: { value: B.marking >= 3 ? 1 : 0 }, uNight: { value: 0 } },
    });
    const mesh = new THREE.Mesh(g, mat); mesh.name = `runway ${rw.id}`; mesh.renderOrder = 10; mesh.receiveShadow = true;
    group.add(mesh); out.meshes.push(mesh); out.materials.push(mat);
  }
  // taxiways + aprons (two draw calls: one mesh with per-vertex surface/heading)
  const pos = [], aux = [], idx = [];
  const headings = fdata?.pavementHeadings || {};
  for (const pv of airport.pavements || []) {
    if (!pv.polygon || pv.polygon.length < 3) continue;
    const hdg = ((headings[pv.name] ?? 0) * Math.PI) / 180;
    aux.tmp = [pv.surface === 2 ? 2 : 1, hdg, 0];
    subdividedPolygon(pv.polygon, pv.holes, ground, 30, aux, pos, idx);
  }
  delete aux.tmp;
  if (idx.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aAux', new THREE.Float32BufferAttribute(aux, 3));
    g.setIndex(idx); g.computeBoundingSphere(); g.computeBoundingBox();
    const mat = new THREE.ShaderMaterial({ name: 'taxiway-apron', vertexShader: VS, fragmentShader: PAVE_FS(env), uniforms: { ...env.uniforms, uPull: { value: 0.0011 } } });
    const mesh = new THREE.Mesh(g, mat); mesh.name = 'taxiways+aprons'; mesh.renderOrder = 5; mesh.receiveShadow = true;
    group.add(mesh); out.meshes.push(mesh); out.materials.push(mat);
    out.paveTris = idx.length / 3;
  }
  // linear features
  if (fdata?.lines?.length) {
    const lp = [], la = [], ls = [], li = [];
    for (const l of fdata.lines) {
      const half = LINE_HALF[l.t]; if (!half) continue;
      ribbon(l.pts, half, l.t, ground, lp, la, ls, li);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
    g.setAttribute('aAux', new THREE.Float32BufferAttribute(la, 3));
    g.setAttribute('aSide', new THREE.Float32BufferAttribute(ls, 2));
    g.setIndex(li); g.computeBoundingSphere();
    const mat = new THREE.ShaderMaterial({ name: 'airport-lines', vertexShader: LINE_VS, fragmentShader: LINE_FS(env), transparent: true, depthWrite: false,
      uniforms: { ...env.uniforms, uPull: { value: 0.0022 }, uPixelAngle: { value: 0.002 } } });
    const mesh = new THREE.Mesh(g, mat); mesh.name = 'airport-lines'; mesh.renderOrder = 12;
    group.add(mesh); out.meshes.push(mesh); out.materials.push(mat); out.lineMaterial = mat;
    out.lineTris = li.length / 3;
  }
  return out;
}
