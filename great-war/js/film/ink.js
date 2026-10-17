// Ink materials: physically lit surfaces turned into a heavily inked,
// graphic-novel look — posterised light, solid black shadow shapes,
// cross-hatching in the half-tones, hard rim light and glinting highlights.
import * as THREE from "../vendor/three.module.min.js";

// Shared by every ink material; the director sets these per shot.
export const inkUniforms = {
  uHatchScale: { value: 2.9 },    // hatch texture tiles per metre
  uTAM: { value: null },
  uHatchAmt: { value: 0.8 },
  uShadowCut: { value: 0.16 },    // light level under which a surface becomes solid ink
  uShadowSoft: { value: 0.03 },
  uPosterize: { value: 0.7 },
  uRimColor: { value: new THREE.Color(0.62, 0.68, 0.8) },
  uRimAmt: { value: 0.6 },
  uInkColor: { value: new THREE.Color(0.012, 0.011, 0.014) },
  uSpecBoost: { value: 1.0 },
  uRimDir: { value: new THREE.Vector3(-0.6, 0.4, -0.5).normalize() },
  uLightScale: { value: 1.0 },
  uDebugL: { value: 0.0 },
};

const VERT_PARS = /* glsl */ `
varying vec3 vInkObj;
varying vec3 vInkObjN;
varying vec3 vInkWorld;
`;
const VERT_MAIN = /* glsl */ `
{
  vec3 inkScale = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
  #ifdef USE_INSTANCING
    inkScale *= vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  #endif
  vInkObj = position * inkScale;
  vInkObjN = normal;
  vec4 inkW = vec4(position, 1.0);
  #ifdef USE_INSTANCING
    inkW = instanceMatrix * inkW;
  #endif
  vInkWorld = (modelMatrix * inkW).xyz;
  #ifdef USE_INSTANCING
    vInkObj += instanceMatrix[3].xyz * 0.37;
  #endif
}
`;

const FRAG_PARS = /* glsl */ `
varying vec3 vInkObj;
varying vec3 vInkObjN;
varying vec3 vInkWorld;

uniform float uHatchScale, uHatchAmt, uShadowCut, uShadowSoft, uPosterize, uRimAmt, uSpecBoost;
uniform vec3 uRimColor, uInkColor, uRimDir;
uniform float uLightScale, uDebugL;
uniform float uMatHatch, uMatHatchAmt, uMatInk, uMatRim, uMatPoster;
uniform sampler2D uTAM;
uniform sampler2D uFaceMap;
float inkCatch = 0.0;
#if INK_FACE == 1
varying vec3 vFacePos; varying vec3 vFaceN;
#endif
float tamSample(vec3 p, vec3 bw, float d) {
  vec4 t = texture2D(uTAM, p.zy) * bw.x + texture2D(uTAM, p.xz + 0.31) * bw.y + texture2D(uTAM, p.xy + 0.67) * bw.z;
  float lv = clamp(d, 0.0, 1.0) * 4.0;
  return lv < 1.0 ? t.r * lv : lv < 2.0 ? mix(t.r, t.g, lv - 1.0) : lv < 3.0 ? mix(t.g, t.b, lv - 2.0) : mix(t.b, t.a, lv - 3.0);
}

float inkHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float inkNoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(inkHash(i), inkHash(i + vec3(1,0,0)), f.x), mix(inkHash(i + vec3(0,1,0)), inkHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(inkHash(i + vec3(0,0,1)), inkHash(i + vec3(1,0,1)), f.x), mix(inkHash(i + vec3(0,1,1)), inkHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float inkLine(vec2 uv, float ang, float dark) {
  float c = cos(ang), s = sin(ang);
  float v = uv.x * c + uv.y * s;
  v += 0.11 * sin((uv.x * s - uv.y * c) * 0.85);
  float w = fwidth(v);
  float halfW = mix(0.07, 0.27, dark);
  float d = abs(fract(v) - 0.5);
  float line = 1.0 - smoothstep(halfW - w, halfW + w, d);
  return mix(line, halfW * 1.6, smoothstep(0.22, 0.55, w));
}
float inkTri(vec3 p, vec3 bw, float ang, float dark) {
  return inkLine(p.zy, ang, dark) * bw.x + inkLine(p.xz, ang, dark) * bw.y + inkLine(p.xy, ang, dark) * bw.z;
}
uniform float uPatScale, uPaint, uGrime;
float pHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float lineAA(float d, float w) { float fw = fwidth(d); return 1.0 - smoothstep(w - fw, w + fw, abs(d)); }
// returns vec2(line mask, tone multiplier)
vec2 inkPattern(vec2 uv) {
  vec2 r = vec2(0.0, 1.0);
#if INK_PATTERN == 1
  // planks along u
  float bw = 0.19; float row = floor(uv.y / bw);
  float off = pHash(vec2(row, 3.1)) * 3.0;
  float seg = 2.4; float col = floor((uv.x + off) / seg);
  float ly = lineAA(fract(uv.y / bw + 0.5) - 0.5, 0.012) ;
  float lx = lineAA(fract((uv.x + off) / seg + 0.5) - 0.5, 0.0025);
  r.x = max(ly, lx);
  r.y = 0.86 + 0.28 * pHash(vec2(row, col));
  // grain streaks
  r.y *= 0.92 + 0.08 * sin(uv.x * 22.0 + pHash(vec2(row, 1.0)) * 40.0 + sin(uv.x * 3.0) * 2.0);
#elif INK_PATTERN == 2
  // bricks
  vec2 b = vec2(0.24, 0.075); float row = floor(uv.y / b.y);
  float x = uv.x / b.x + (mod(row, 2.0) * 0.5);
  r.x = max(lineAA(fract(uv.y / b.y + 0.5) - 0.5, 0.07), lineAA(fract(x + 0.5) - 0.5, 0.025));
  r.y = 0.82 + 0.3 * pHash(vec2(floor(x), row));
#elif INK_PATTERN == 3
  // ashlar stone blocks
  vec2 b = vec2(0.62, 0.34); float row = floor(uv.y / b.y);
  float x = uv.x / b.x + pHash(vec2(row, 7.0)) * 0.7;
  r.x = max(lineAA(fract(uv.y / b.y + 0.5) - 0.5, 0.025), lineAA(fract(x + 0.5) - 0.5, 0.012));
  r.y = 0.8 + 0.34 * pHash(vec2(floor(x), row));
#elif INK_PATTERN == 4
  // wall panelling (wainscot)
  vec2 b = vec2(0.9, 1.1); vec2 f = fract(uv / b);
  float frameL = max(lineAA(f.x - 0.08, 0.004), lineAA(f.x - 0.92, 0.004));
  float frameB = max(lineAA(f.y - 0.1, 0.004), lineAA(f.y - 0.9, 0.004));
  float inside = step(0.08, f.x) * step(f.x, 0.92) * step(0.1, f.y) * step(f.y, 0.9);
  r.x = max(max(frameL, frameB) * 0.9, max(lineAA(f.x, 0.006), lineAA(f.y, 0.006)));
  r.y = mix(0.9, 1.05, inside);
#elif INK_PATTERN == 5
  // wallpaper: stripes and a lozenge motif
  float s = sin(uv.x * 3.14159 / 0.06);
  vec2 g = fract(uv / vec2(0.12, 0.16)) - 0.5;
  float motif = 1.0 - smoothstep(0.1, 0.13, abs(g.x) + abs(g.y) * 0.75);
  r.x = motif * 0.35 + lineAA(fract(uv.x / 0.12 + 0.5) - 0.5, 0.01) * 0.5;
  r.y = 0.95 + 0.05 * s;
#elif INK_PATTERN == 6
  // square tiles
  vec2 f = fract(uv / 0.3 + 0.5) - 0.5;
  r.x = max(lineAA(f.x, 0.012), lineAA(f.y, 0.012));
  r.y = 0.9 + 0.2 * pHash(floor(uv / 0.3));
#elif INK_PATTERN == 7
  // rough plaster / earth: tone only
  r.y = 0.85 + 0.3 * inkNoise(vec3(uv * 3.0, 1.0));
#elif INK_PATTERN == 8
  // hair: strands combed back over the skull (lines of equal angle round the front-back axis)
  float ha = atan(vInkObj.x, vInkObj.y + 0.03);
  float v = ha * 34.0 + sin(vInkObj.z * 38.0 + ha * 3.0) * 0.45 + inkNoise(vInkObj * 40.0) * 1.1;
  r.x = lineAA(fract(v) - 0.5, 0.08) * (0.22 + 0.3 * inkNoise(vInkObj * 70.0));
  r.y = 0.82 + 0.3 * inkNoise(vec3(ha * 9.0, vInkObj.z * 30.0, 3.0));
#elif INK_PATTERN == 9
  // astrakhan fur: tight curls
  vec2 cp = uv * 70.0;
  vec2 ci = floor(cp);
  float best = 1e3;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 o = vec2(float(i), float(j));
    vec2 c = o + vec2(pHash(ci + o), pHash(ci + o + 7.3)) * 0.8 + 0.1;
    float d = abs(length(cp - ci - c) - 0.32 - 0.08 * pHash(ci + o + 3.1));
    best = min(best, d);
  }
  r.x = (1.0 - smoothstep(0.05, 0.15, best)) * 0.5;
  r.y = 0.86 + 0.24 * inkNoise(vec3(uv * 40.0, 2.0));
#elif INK_PATTERN == 11
  // woven cloth: soft vertical fold streaks and a faint diagonal twill, so a tunic never reads
  // as bare skin (the twill fades out with distance; the folds stay)
  float fold = inkNoise(vec3(vInkObj.x * 22.0, vInkObj.y * 3.2, vInkObj.z * 22.0));
  float fold2 = inkNoise(vec3(vInkObj.x * 55.0 + 3.0, vInkObj.y * 7.0, vInkObj.z * 55.0));
  float tw = (vInkObj.x + vInkObj.z) * 260.0 + vInkObj.y * 260.0;
  r.x = lineAA(fract(tw) - 0.5, 0.12) * 0.22;
  r.y = 0.8 + 0.26 * fold + 0.12 * fold2;
#elif INK_PATTERN == 10
  // beard and moustache: strands falling downward (lines of equal angle round the vertical)
  float ba = atan(vInkObj.x, vInkObj.z + 0.02);
  float v = ba * 46.0 + sin(vInkObj.y * 60.0) * 0.35 + inkNoise(vInkObj * 50.0) * 1.0;
  r.x = lineAA(fract(v) - 0.5, 0.09) * (0.25 + 0.3 * inkNoise(vInkObj * 80.0));
  r.y = 0.84 + 0.28 * inkNoise(vec3(ba * 12.0, vInkObj.y * 40.0, 5.0));
#endif
  return r;
}
`;

const FRAG_MAIN = /* glsl */ `
{
  // clamp: with MSAA, vertex colours are sampled at the pixel centre and can be extrapolated
  // outside 0..1 on triangle edges, which made white specks
  vec3 inkAlb = clamp(diffuseColor.rgb, vec3(0.012), vec3(1.0));
  vec3 inkLight = max(totalDiffuse, vec3(0.0)) / max(diffuseColor.rgb, vec3(0.012));
  float patLine = 0.0;
#if INK_PATTERN > 0
  {
    vec3 an = abs(vInkObjN);
    vec2 puv = an.y > max(an.x, an.z) ? vInkObj.xz : (an.x > an.z ? vInkObj.zy : vInkObj.xy);
    vec2 pr = inkPattern(puv * uPatScale);
    patLine = pr.x;
    inkAlb *= pr.y;
  }
#endif
  // painterly variation and grime toward the floor
  inkAlb *= 1.0 + (inkNoise(vInkObj * 1.7) - 0.5) * uPaint + (inkNoise(vInkObj * 9.0) - 0.5) * uPaint * 0.5;
  inkAlb *= 1.0 - uGrime * (1.0 - smoothstep(0.0, 1.2, vInkWorld.y));
  float Lr = dot(inkLight, vec3(0.2126, 0.7152, 0.0722));
  vec3 inkTint = min(inkLight / max(Lr, 1e-3), vec3(4.0));
  inkTint = mix(vec3(dot(inkTint, vec3(0.333))), inkTint, 0.85);
  float L = Lr * uLightScale;
  L = L / (L + 0.9) * 1.9;
  float nz = (inkNoise(vInkObj * 14.0) - 0.5) * 0.7 + (inkNoise(vInkObj * 3.0) - 0.5) * 0.3;
  float Ln = L * (1.0 + nz * 0.12);
  float c0 = uShadowCut, c1 = uShadowCut * 2.8;
  // banded tone: posterised into three steps with slightly soft, hand-inked edges
  float lv = Ln * 3.0;
  float fl = floor(lv);
  float qs = (fl + smoothstep(0.42, 0.58, lv - fl)) / 3.0;
  float tone = mix(Ln, qs, clamp(uPosterize * 0.6 * uMatPoster, 0.0, 1.0));
  tone = max(tone, 0.16) * 0.95 + max(L - 1.4, 0.0) * 0.5;
  vec3 col = inkAlb * inkTint * tone;
  // hand-drawn hatching strokes (tonal art map) in the shadow tones
  vec3 wn = inverseTransformDirection(normal, viewMatrix);
  vec3 bw = pow(abs(wn), vec3(4.0)); bw /= (bw.x + bw.y + bw.z + 1e-5);
  float dark = 1.0 - smoothstep(c0 * 0.95, c1, Ln);
  float hatch = tamSample(vInkObj * uHatchScale * uMatHatch, bw, dark * 1.05);
  col *= 1.0 - hatch * uHatchAmt * uMatHatchAmt;
  // solid black shadow shapes with a brushed edge
  float ink = 1.0 - smoothstep(c0 * 0.85, c0 * 1.05, L * (1.0 + nz * 0.25));
  col = mix(col, uInkColor, ink * uMatInk);
  col = mix(col, uInkColor, patLine * 0.78 * (1.0 - smoothstep(0.35, 1.0, fwidth(vInkObj.x + vInkObj.y + vInkObj.z) * 20.0)));
  // specular glints, posterised
  float sp = dot(totalSpecular, vec3(0.2126, 0.7152, 0.0722));
  float gloss = (1.0 - roughnessFactor) * (1.0 - roughnessFactor);
  col += (totalSpecular / max(sp, 1e-4)) * smoothstep(0.3, 0.45, sp) * min(sp, 0.7) * uSpecBoost * gloss * 1.6;
  // rim light from the back-light direction (view space)
  float ndv = saturate(dot(normal, normalize(vViewPosition)));
  float rimMask = saturate(dot(normal, uRimDir) * 1.6 + 0.1);
  float rim = smoothstep(0.62, 0.7, 1.0 - ndv) * rimMask;
  col += uRimColor * rim * uRimAmt * uMatRim;
  col += totalEmissiveRadiance;
  col += vec3(0.9, 0.9, 0.95) * inkCatch * (0.35 + 0.65 * smoothstep(0.1, 0.5, L));
  if (uDebugL > 0.5) col = vec3(L * 0.5, Lr * uLightScale * 0.25, 0.0);
  outgoingLight = col;
}
`;

// Drawn face (face.js): projected from the front in head space, laid over the skin albedo.
const FACE_FRAG = /* glsl */ `
#if INK_FACE == 1
  {
    vec2 fuv = vec2(0.5 + vFacePos.x / 0.24, (vFacePos.y + 0.15) / 0.28);
    float front = smoothstep(0.05, 0.4, normalize(vFaceN).z) * step(0.0, vFacePos.z);
    vec4 fm = texture2D(uFaceMap, fuv);
    float fa = fm.a * front * step(0.0, fuv.x) * step(fuv.x, 1.0) * step(0.0, fuv.y) * step(fuv.y, 1.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, fm.rgb, fa);
    inkCatch = step(2.9, fm.r + fm.g + fm.b) * fa;
  }
#endif
`;

let uid = 0;
// Ink material factory.
// opts: color, roughness, metalness, emissive, emissiveIntensity, map, side,
//       hatch (density multiplier), hatchAmt, ink (0..1 solid-black allowance), rim, flat
export function inkMaterial(opts = {}) {
  const m = new THREE.MeshStandardMaterial({
    color: opts.color ?? 0x808080,
    roughness: opts.roughness ?? 0.85,
    metalness: opts.metalness ?? 0.0,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    map: opts.map ?? null,
    side: opts.side ?? THREE.FrontSide,
    flatShading: opts.flat ?? false,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    vertexColors: opts.vertexColors ?? false,
  });
  const pat = { planks: 1, bricks: 2, stone: 3, panels: 4, wallpaper: 5, tiles: 6, plaster: 7, hair: 8, curl: 9, beard: 10, cloth: 11 }[opts.pattern] ?? 0;
  m.defines = { INK_PATTERN: pat, INK_FACE: opts.faceMap ? 1 : 0 };
  const matU = {
    uPatScale: { value: opts.patScale ?? 1 },
    uPaint: { value: opts.paint ?? 0.12 },
    uGrime: { value: opts.grime ?? 0 },
    uMatHatch: { value: opts.hatch ?? 1 },
    uMatHatchAmt: { value: opts.hatchAmt ?? 1 },
    uMatInk: { value: opts.ink ?? 1 },
    uMatRim: { value: opts.rim ?? 0 },
    uMatPoster: { value: opts.poster ?? 1 },
    uFaceMap: { value: opts.faceMap ?? null },
  };
  m.userData.ink = matU;
  m.userData.lineW = opts.lineW ?? 1;
  const vx = opts.vertex || null;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, inkUniforms, matU, opts.uniforms || {});
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\n" + VERT_PARS + (vx ? vx.pars : ""))
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\n" + VERT_MAIN);
    if (vx) shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n" + vx.begin);
    if (opts.faceMap) shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vFacePos; varying vec3 vFaceN;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFacePos = position; vFaceN = normal;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\n" + FRAG_PARS)
      .replace("#include <color_fragment>", "#include <color_fragment>\n" + FACE_FRAG)
      .replace("#include <opaque_fragment>", FRAG_MAIN + "\n#include <opaque_fragment>");
  };
  m.customProgramCacheKey = () => "ink-v6-" + pat + (opts.faceMap ? "-face" : "") + (vx ? "-" + (vx.key || "vx") : "");
  // three.js writes the name into the shader source (#define SHADER_NAME): keep it to one safe token
  m.name = String(opts.name || `ink${uid++}`).replace(/[^\w.:-]+/g, "_");
  return m;
}

// Emissive, unlit material for lamps, windows, fire, sky glow (HDR values allowed).
export function glowMaterial(color = 0xffcc88, intensity = 3, opts = {}) {
  const c = new THREE.Color(color).multiplyScalar(intensity);
  return new THREE.MeshBasicMaterial({
    color: c, transparent: opts.transparent ?? false, opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide, depthWrite: opts.depthWrite ?? true,
    blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    toneMapped: false, fog: opts.fog ?? true,
  });
}

// Cached palette of common materials so scenes share programs and uniforms.
const cache = new Map();
export function mat(key, opts) {
  if (!cache.has(key)) cache.set(key, inkMaterial({ name: key, ...opts }));
  return cache.get(key);
}

// Tonal art map: four nested densities of hand-drawn hatch strokes packed in RGBA.
export function makeTAM(size = 256, seed = 7) {
  let a = seed >>> 0;
  const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const cv = document.createElement("canvas");
  cv.getContext("2d", { willReadFrequently: true });
  cv.width = cv.height = size;
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  const levels = [];
  const counts = [30, 56, 44, 90];
  const angles = [0.85, 0.9, -0.62, 0.8];
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = "#fff"; ctx.lineCap = "round";
  for (let lv = 0; lv < 4; lv++) {
    for (let i = 0; i < counts[lv]; i++) {
      const x = rnd() * size, y = rnd() * size;
      const len = size * (0.08 + rnd() * 0.1);
      const ang = angles[lv] + (rnd() - 0.5) * 0.28;
      const w = 2.2 + rnd() * 1.4 + lv * 0.3;
      const bend = (rnd() - 0.5) * len * 0.12;
      for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
        const x0 = x + ox, y0 = y + oy;
        const dx = Math.cos(ang) * len * 0.5, dy = Math.sin(ang) * len * 0.5;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(x0 - dx, y0 - dy);
        ctx.quadraticCurveTo(x0 - dy * 0.0 + bend * Math.sin(ang), y0 + bend * Math.cos(ang), x0 + dx, y0 + dy);
        ctx.stroke();
      }
    }
    levels.push(ctx.getImageData(0, 0, size, size).data.slice());
  }
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) for (let c = 0; c < 4; c++) data[i * 4 + c] = levels[c][i * 4];
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  inkUniforms.uTAM.value = tex;
  return tex;
}
