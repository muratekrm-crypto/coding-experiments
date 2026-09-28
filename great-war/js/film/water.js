// The animated, stylised sea surface: Gerstner swell displaced on the GPU, analytic per-pixel
// wave normals down to ripples, posterised sky reflection, sun/moon glitter, whitecaps from the
// wave Jacobian, ship wakes and bow waves, searchlight pools, lamp reflections and gun-blast rings,
// all inked (hard bands, dark wave backs, hatched troughs) to sit with ink.js surfaces.
//
// sea(o) options (all optional):
//   size        extent of the water (m, default 2400). In follow mode, radius of the far rings.
//   amp         wave height multiplier (0.05 millpond … 0.35 harbour … 0.7 moderate … 1.6 storm)
//   chop        steepness multiplier (sharper crests, more foam), default 1
//   deep        body colour of the water (dark)          shallow  colour of lit crests / subsurface
//   sky         reflection colour at the horizon          skyTop   reflection colour overhead
//   sunDir      [x,y,z] toward the sun or moon            sunColor glitter colour
//   fogColor    fog colour (match the horizon)            fogDensity  FogExp2 density
//   foam        whitecap amount (default 0.6)             wind     [x,z] direction the waves travel
//   glitter     sun/moon glitter strength (default 1)     speed    wave speed factor (default 1)
//   follow      true: a camera-centred radial grid that reaches the true horizon (naval sets)
//   flow        [vx,vz] m/s the water drifts past a ship-fixed frame (deck shots)
//   ink         0..1 strength of the inked wave backs and hatching (default 1)
// Returns { mesh, uniforms, update(t, ctx?), waveAt(x,z,t), normalAt, addWake(), addPool(),
//           addLamp(), addRing(), clipNormalMaterial(lineW), params }.
import * as THREE from "../vendor/three.module.min.js";
import { inkUniforms } from "./ink.js";
import { rng, clamp, lerp, smoothstep } from "./util.js";

// Wave spectrum: [wavelength m, direction offset from the wind (deg), steepness]
const SPEC = [
  [110, 0, 0.02], [66, -34, 0.04], [41, 26, 0.055], [26, -14, 0.07], [17, 46, 0.075], [10.7, -40, 0.08],
  [6.6, 14, 0.075], [4.1, -60, 0.07], [2.6, 64, 0.06], [1.6, -22, 0.05], [1.0, 38, 0.045], [0.62, -68, 0.04],
];
const NW = SPEC.length, NWV = 8;          // all components shade, the first NWV displace vertices
const MAXW = 8, K = 10;                   // wakes, points per wake track
const MAXP = 4, MAXL = 8, MAXR = 12;      // light pools, lamp reflections, rings
export const WAKE_AGES = [0, 1.5, 4, 8, 13, 20, 30, 44, 62, 90];
export const WAKE_K = K;

const WAVES_GLSL = /* glsl */ `
#define NW ${NW}
#define NWV ${NWV}
uniform vec4 uW[NW];      // dir.x, dir.z, k, amplitude
uniform vec4 uWO[NW];     // omega, phase, -, -
uniform float uTime, uHQ;
uniform vec2 uFlow;
uniform float uSeaY;
float seaH(vec2 xz) {
  vec2 q = xz - uFlow * uTime;
  float h = 0.0;
  for (int i = 0; i < NWV; i++) { vec4 w = uW[i]; h += w.w * sin(w.z * dot(w.xy, q) - uWO[i].x * uTime + uWO[i].y); }
  return uSeaY + h;
}
`;

const VERT = /* glsl */ `
${WAVES_GLSL}
attribute float aSpacing;
uniform float uFollow, uHorizonR, uSnap;
varying vec3 vW; varying vec2 vQ; varying float vCrest; varying float vDist;
void main() {
  vec3 p; float sc = 1.0;
  if (uFollow > 0.5) {
    vec2 c = floor(cameraPosition.xz / uSnap + 0.5) * uSnap;
    p = vec3(position.x + c.x, modelMatrix[3].y, position.z + c.y);
  } else {
    p = (modelMatrix * vec4(position, 1.0)).xyz;
    sc = max(length(modelMatrix[0].xyz), length(modelMatrix[2].xyz));
  }
  float spacing = aSpacing * sc;
  vec2 q = p.xz - uFlow * uTime;
  vec3 disp = vec3(0.0);
  for (int i = 0; i < NWV; i++) {
    vec4 w = uW[i];
    float lam = 6.2831853 / w.z;
    float fd = smoothstep(3.0 * spacing, 6.0 * spacing, lam);
    float f = w.z * dot(w.xy, q) - uWO[i].x * uTime + uWO[i].y;
    disp += vec3(w.x * w.w * uHQ * cos(f), w.w * sin(f), w.y * w.w * uHQ * cos(f)) * fd;
  }
  p += disp;
  vW = p; vQ = q; vCrest = disp.y;
  vec3 toP = p - cameraPosition; float d = length(toP);
  vDist = d;
  vec3 pr = d > uHorizonR ? cameraPosition + toP * (uHorizonR / d) : p;
  gl_Position = projectionMatrix * viewMatrix * vec4(pr, 1.0);
}`;

const FRAG = /* glsl */ `
${WAVES_GLSL}
#define MAXW ${MAXW}
#define K ${K}
#define MAXP ${MAXP}
#define MAXL ${MAXL}
#define MAXR ${MAXR}
uniform vec3 uDeep, uShallow, uSky, uSkyTop, uSun, uSunCol, uFogColor, uFoamCol;
uniform float uFogDensity, uFoam, uAmpN, uGlitter, uInk, uLightScale, uFoamJ, uStorm, uNight;
uniform sampler2D uTAM;
uniform int uWakeN, uPoolN, uLampN, uRingN;
uniform vec4 uTrack[MAXW * K];   // x, z, arc length from the bow, age
uniform vec4 uWakeA[MAXW];       // bow x, bow z, heading, speed
uniform vec4 uWakeB[MAXW];       // length, beam, strength, type (0 ship, 1 small boat, 2 torpedo track)
uniform vec4 uWakeC[MAXW];       // entry, run (fractions of the length), track life (s, type 2), -
uniform vec4 uPoolP[MAXP];       // light position xyz, cos outer
uniform vec4 uPoolD[MAXP];       // direction xyz, cos inner
uniform vec4 uPoolC[MAXP];       // colour rgb * intensity, range
uniform vec4 uLampP[MAXL];       // position xyz, size
uniform vec4 uLampC[MAXL];       // colour rgb * intensity, -
uniform vec4 uRing[MAXR];        // x, z, t0, radius
uniform vec4 uRingB[MAXR];       // speed, strength, kind (0 splash ring, 1 blast), -
varying vec3 vW; varying vec2 vQ; varying float vCrest; varying float vDist;

float hsh(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hsh(i), hsh(i + vec2(1, 0)), f.x), mix(hsh(i + vec2(0, 1)), hsh(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * vn(p); p = p * 2.03 + 17.1; a *= 0.5; } return v; }
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float tam(vec2 p, float d) {
  vec4 t = texture2D(uTAM, p);
  float lv = clamp(d, 0.0, 1.0) * 4.0;
  return lv < 1.0 ? t.r * lv : lv < 2.0 ? mix(t.r, t.g, lv - 1.0) : lv < 3.0 ? mix(t.g, t.b, lv - 2.0) : mix(t.b, t.a, lv - 3.0);
}

void main() {
  vec3 P = vW;
  vec3 toCam = cameraPosition - P;
  float dist = length(toCam);
  vec3 V = toCam / dist;
  vec2 fw = fwidth(vQ);
  float foot = max(max(fw.x, fw.y), 1e-4);
  // ---- waves: analytic Gerstner tangent frame at the Lagrangian coordinate
  vec3 Tg = vec3(1.0, 0.0, 0.0), Bn = vec3(0.0, 0.0, 1.0);
  for (int i = 0; i < NW; i++) {
    vec4 w = uW[i];
    float lam = 6.2831853 / w.z;
    float fd = smoothstep(1.5 * foot, 5.0 * foot, lam);
    if (fd <= 0.0) continue;
    float f = w.z * dot(w.xy, vQ) - uWO[i].x * uTime + uWO[i].y;
    float s = sin(f), c = cos(f);
    float ka = w.z * w.w * fd, kh = ka * uHQ;
    Tg += vec3(-w.x * w.x * kh * s, w.x * ka * c, -w.x * w.y * kh * s);
    Bn += vec3(-w.x * w.y * kh * s, w.y * ka * c, -w.y * w.y * kh * s);
  }
  float J = Tg.x * Bn.z - Bn.x * Tg.z;
  vec3 N = normalize(cross(Bn, Tg));
  // capillary ripples (flowing with the water)
  float rf = 1.0 - smoothstep(0.08, 0.35, foot);
  if (rf > 0.0) {
    vec2 rp = vQ * 1.7 + vec2(uTime * 0.31, -uTime * 0.23);
    float e = 0.12;
    float r0 = vn(rp), rx = vn(rp + vec2(e, 0.0)), rz = vn(rp + vec2(0.0, e));
    vec2 rp2 = vQ * 4.1 - vec2(uTime * 0.5, uTime * 0.37);
    float s0 = vn(rp2), sx = vn(rp2 + vec2(e, 0.0)), sz = vn(rp2 + vec2(0.0, e));
    vec2 g = vec2(rx - r0, rz - r0) / e * 0.05 + vec2(sx - s0, sz - s0) / e * 0.02;
    N = normalize(N + vec3(-g.x, 0.0, -g.y) * rf * (0.35 + 0.65 * min(uAmpN, 1.0)));
  }
  float crest = vCrest / max(uAmpN, 0.02);

  // ---- ship wakes, bow waves and torpedo tracks
  float wakeFoam = 0.0, slick = 0.0;
  for (int i = 0; i < MAXW; i++) {
    if (i >= uWakeN) break;
    vec4 A = uWakeA[i], B = uWakeB[i];
    float Ls = B.x, Bm = B.y, str = B.z, typ = B.w, spd = A.w;
    vec2 rel = P.xz - A.xy;
    vec2 fwd = vec2(sin(A.z), cos(A.z));
    float along = dot(rel, fwd), cross2 = rel.x * fwd.y - rel.y * fwd.x;
    // bow wave and hull-side foam (ship frame): a crest hugging the entrance, flaring outward aft
    if (typ < 1.5 && along < Bm * 0.6 && along > -Ls * 1.05 && abs(cross2) < Bm * 2.5 + 8.0) {
      float u = clamp(-along / Ls, 0.0, 1.0);
      float en = max(uWakeC[i].x, 0.05), rn = max(uWakeC[i].y, 0.05);
      float hb = Bm * 0.5;
      if (u < en) hb *= pow(max(0.0, 1.0 - pow(1.0 - u / en, 1.7)), 0.85);
      if (u > 1.0 - rn) hb *= sqrt(max(0.0, 1.0 - pow((u - (1.0 - rn)) / rn, 2.2)));
      float off = abs(cross2) - hb;
      float sp = clamp(spd / 9.0, 0.0, 1.6);
      float n1 = vn(vec2(along * 0.6, cross2 * 0.9) + uTime * vec2(0.0, 1.3));
      if (along <= 0.0) {
        float reach = (0.4 + 2.4 * sp) * (1.0 - smoothstep(0.0, 0.5, u)) + max(-along, 0.0) * 0.16 * sp * (1.0 - smoothstep(0.1, 0.5, u));
        float band = smoothstep(reach + 0.3, reach * 0.35, off) * smoothstep(-0.6, 0.1, off);
        wakeFoam = max(wakeFoam, band * sp * str * (0.55 + 0.9 * n1) * (typ > 0.5 ? 0.8 : 1.0));
        // lapping foam along the waterline, broken, also at rest in a seaway
        wakeFoam = max(wakeFoam, smoothstep(0.9, 0.0, abs(off - 0.2)) * smoothstep(0.45, 0.75, n1) * 0.6 * min(uAmpN * 1.5, 1.0) * str);
      } else {
        float cap = 1.0 + 1.8 * sp;
        wakeFoam = max(wakeFoam, smoothstep(cap, cap * 0.3, length(vec2(along, cross2))) * sp * str * (0.6 + 0.8 * n1));
      }
    }
    // along the track: closest segment
    vec4 T0 = uTrack[i * K];
    float bound = distance(P.xz, T0.xy);
    float best = 1e9, sArc = 0.0, sAge = 0.0, sSide = 0.0;
    for (int j = 0; j < K - 1; j++) {
      vec4 a = uTrack[i * K + j], b = uTrack[i * K + j + 1];
      vec2 ab = b.xy - a.xy;
      float l2 = max(dot(ab, ab), 1e-4);
      float h = clamp(dot(P.xz - a.xy, ab) / l2, 0.0, 1.0);
      vec2 cp = a.xy + ab * h;
      float d = distance(P.xz, cp);
      if (d < best) { best = d; sArc = mix(a.z, b.z, h); sAge = mix(a.w, b.w, h); sSide = sign(ab.x * (P.z - a.y) - ab.y * (P.x - a.x)); }
    }
    if (best > 1e8 || spd < 0.05 && typ < 1.5) continue;
    float behind = sArc - Ls;            // metres behind the stern
    if (typ > 1.5) {
      // torpedo / periscope track: a line of bubbles
      float w = 0.3 + sArc * 0.03;
      float bub = smoothstep(w, 0.0, best) * (1.0 - smoothstep(uWakeC[i].z * 0.2, uWakeC[i].z, sAge));
      float dots = step(0.45, vn(vec2(sArc * 1.6, best * 3.0) - vec2(uTime * 2.0, 0.0)));
      wakeFoam = max(wakeFoam, bub * (0.35 + 0.65 * dots) * str);
      slick = max(slick, smoothstep(w * 2.5, 0.0, best) * 0.4 * (1.0 - smoothstep(4.0, 30.0, sAge)));
      continue;
    }
    // turbulent wake behind the stern: a foaming band that widens slowly, then a long smooth slick
    float sp2 = clamp(spd / 8.0, 0.0, 1.5);
    float wk = Bm * (0.5 + 0.0045 * max(behind, 0.0));
    float decay = exp(-max(behind, 0.0) / (Ls * 2.4 + 15.0)) * smoothstep(-Ls * 0.15, Ls * 0.05, behind);
    float n2 = fbm(vec2(sArc * 0.08, best * 0.25) - vec2(uTime * 0.15, 0.0));
    float turb = smoothstep(wk, wk * 0.25, best) * decay;
    wakeFoam = max(wakeFoam, smoothstep(0.35, 0.75, turb * (0.55 + 0.9 * n2)) * sp2 * str);
    slick = max(slick, smoothstep(wk * 1.6, wk * 0.5, best) * exp(-max(behind, 0.0) / (Ls * 9.0 + 60.0)) * smoothstep(-Ls * 0.2, 0.0, behind) * min(sp2 * sp2 * 1.5, 1.0) * (typ > 0.5 ? 0.5 : 0.8));
    // Kelvin arms from the bow (19.5 degrees): lines of short broken crests
    float arm = Bm * 0.5 + sArc * 0.354;
    float aw = 0.5 + sArc * 0.012;
    float ka = smoothstep(aw, 0.0, abs(best - arm)) * exp(-sArc / (Ls * 1.6 + 20.0)) * smoothstep(0.0, Ls * 0.1, sArc);
    float n3 = vn(vec2(sArc * 0.35, best * 0.8 + sSide * 7.0) + uTime * vec2(0.4, 0.0));
    wakeFoam = max(wakeFoam, ka * smoothstep(0.3, 0.8, n3) * sp2 * sp2 * str * 0.8);
    slick = max(slick, ka * 0.25 * min(sp2 * sp2, 1.0));
  }
  // flatter water in the slick
  N = normalize(mix(N, vec3(0.0, 1.0, 0.0), slick * 0.55));

  // ---- expanding rings: mine / boat splashes, gun-blast discs
  float ringFoam = 0.0, blast = 0.0;
  for (int i = 0; i < MAXR; i++) {
    if (i >= uRingN) break;
    vec4 R0 = uRing[i], R1 = uRingB[i];
    float age = uTime - R0.z;
    if (age < 0.0) continue;
    float d = distance(P.xz, R0.xy);
    if (R1.z > 0.5) {
      float rr = min(age * R1.x, R0.w);
      float k = smoothstep(rr, rr * 0.6, d) * (1.0 - smoothstep(0.0, 0.9, age)) * R1.y;
      blast = max(blast, k);
    } else {
      float rr = R0.w * (1.0 - exp(-age * R1.x / max(R0.w, 0.1)));
      float w = 0.25 + rr * 0.12;
      float k = smoothstep(w, 0.0, abs(d - rr)) * exp(-age * 0.35) * R1.y;
      k += smoothstep(rr * 0.6 + 0.3, 0.0, d) * exp(-age * 1.6) * R1.y;
      ringFoam = max(ringFoam, k * (0.6 + 0.4 * vn(P.xz * 2.0 + age)));
    }
  }
  N = normalize(mix(N, vec3(0.0, 1.0, 0.0), blast * 0.8));

  // ---- shading: sky reflection over a dark body, then inked into a few hand-drawn tones
  vec3 L = normalize(uSun);
  vec3 R = reflect(-V, N);
  R.y = abs(R.y) * 0.9 + 0.02;
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fres = 0.08 + 0.92 * pow(1.0 - ndv, 3.4);
  vec3 skyR = mix(uSky, uSkyTop, pow(clamp(R.y, 0.0, 1.0), 0.5));
  float sd = max(dot(R, L), 0.0);
  skyR += uSunCol * pow(sd, 16.0) * 0.3 * (1.0 - uNight * 0.5);
  float ndl = max(dot(N, L), 0.0);
  float lit = (0.6 + 0.4 * ndl) * clamp(uLightScale, 0.4, 2.5);
  vec3 body = uDeep * lit + uShallow * smoothstep(0.0, 1.0, crest) * 0.3 * (0.5 + 0.5 * ndl);
  vec3 col = mix(body, skyR, fres);
  // brighten the blast disc (pressure wave flattens and whitens the water)
  col = mix(col, uSky * 1.1 + 0.05, blast * 0.5);

  // posterise relative to the water's own mid tone: trough / body / sky-lit face / glare
  float near = 1.0 - smoothstep(40.0, 420.0, dist);
  float l = luma(col);
  float lref = max(luma(mix(uDeep * lit, uSky, 0.35)), 1e-3);
  float tq = l / lref;
  float wob = (vn(vQ * vec2(0.08, 0.3) + 3.1) - 0.5) * 0.3 + (vn(vQ * 1.3) - 0.5) * 0.12;
  float tb = tq + wob * 0.6;
  float q = tb < 0.6 ? 0.32 : tb < 1.02 ? 0.8 : tb < 1.6 ? 1.22 : 1.55;
  float e0 = smoothstep(0.56, 0.6, tb) * step(tb, 0.6), e1 = smoothstep(0.98, 1.02, tb) * step(0.6, tb) * step(tb, 1.02), e2 = smoothstep(1.56, 1.6, tb) * step(1.02, tb) * step(tb, 1.6);
  q = mix(q, tb < 0.6 ? 0.8 : tb < 1.02 ? 1.22 : 1.55, max(max(e0, e1), e2) * 0.5);
  // at grazing view angles the bands stretch into streaks: ease the posterisation off there
  float graze = mix(0.3, 1.0, smoothstep(0.004, 0.07, V.y));
  col *= mix(1.0, q / max(tq, 1e-3), mix(0.45, 0.9, near) * graze);

  // inked backs of the steepest waves and hatching in the troughs, near the camera
  float tilt = dot(N, V) - V.y;
  float nearI = 1.0 - smoothstep(25.0, 160.0, dist);
  float back = smoothstep(-0.16, -0.32, tilt) * nearI * uInk;
  float ht = tam(vec2(dot(vQ, uW[1].xy) * 0.25, dot(vQ, vec2(-uW[1].y, uW[1].x)) * 1.1), smoothstep(0.7, 0.3, tq) * 0.8) * (1.0 - smoothstep(0.03, 0.1, foot)) * nearI;
  float grazeI = smoothstep(0.03, 0.14, V.y);
  col = mix(col, vec3(0.012, 0.014, 0.02), clamp(back * 0.6 + ht * 0.35 * uInk, 0.0, 0.8) * grazeI);

  // whitecaps (wave Jacobian) and storm streaks
  vec2 wq = vQ;
  float brk = fbm(wq * 0.35 + vec2(uTime * 0.05, 0.0));
  float cap = smoothstep(uFoamJ, uFoamJ - 0.28, J) * smoothstep(0.35, 0.65, brk + crest * 0.15);
  cap = max(cap, uStorm * smoothstep(0.55, 0.8, crest) * smoothstep(0.45, 0.7, fbm(wq * 0.12 - uTime * 0.03)));
  float streak = 0.0;
  if (uStorm > 0.0) {
    vec2 sp = vec2(dot(wq, normalize(uW[0].xy)) * 0.04, dot(wq, vec2(-uW[0].y, uW[0].x)) * 0.5);
    streak = smoothstep(0.58, 0.78, fbm(sp + vec2(uTime * 0.02, 0.0))) * smoothstep(0.3, 0.7, fbm(wq * 0.05 + 11.0)) * uStorm * (1.0 - smoothstep(200.0, 700.0, dist));
  }
  float foam = clamp(cap * uFoam + streak * 0.6 + wakeFoam + ringFoam, 0.0, 1.0);
  foam *= 1.0 - smoothstep(0.35, 1.6, foot * 0.25);
  vec3 foamCol = uFoamCol * (0.45 + 0.55 * ndl) * clamp(uLightScale, 0.5, 2.0) + uSky * 0.25;
  col = mix(col, foamCol, smoothstep(0.25, 0.55, foam));

  // sun / moon glitter: hard broken strokes
  float sp = pow(sd, 900.0) + pow(sd, 160.0) * 0.06;
  float brokenG = vn(vec2(dot(vQ, vec2(0.7, 0.7)) * 1.3, dot(vQ, vec2(-0.7, 0.7)) * 5.0) + uTime * 0.6) * 0.6 + vn(vQ * 3.3 - uTime * 0.9) * 0.4;
  float gl = smoothstep(0.26, 0.42, sp * (0.55 + 0.8 * brokenG)) * uGlitter;
  col += uSunCol * gl * (1.2 + 1.5 * uNight);

  // searchlight pools on the water
  for (int i = 0; i < MAXP; i++) {
    if (i >= uPoolN) break;
    vec3 lp3 = uPoolP[i].xyz;
    vec3 dir = P - lp3; float dl = length(dir); dir /= dl;
    float cone = smoothstep(uPoolP[i].w, uPoolD[i].w, dot(dir, uPoolD[i].xyz));
    if (cone <= 0.0) continue;
    float fall = 1.0 / (1.0 + pow(dl / max(uPoolC[i].w, 1.0), 2.0));
    vec3 Ld = -dir;
    float spec = pow(max(dot(reflect(-V, N), Ld), 0.0), 60.0);
    float diff = 0.25 + 0.75 * max(dot(N, Ld), 0.0);
    float pool = cone * fall;
    col += uPoolC[i].rgb * pool * (diff * 0.35 + spec * 2.0 + foam * 0.8);
  }
  // quivering reflections of lamps and fires
  for (int i = 0; i < MAXL; i++) {
    if (i >= uLampN) break;
    vec3 lp3 = uLampP[i].xyz;
    vec3 Ld = normalize(lp3 - P);
    float s2 = pow(max(dot(reflect(-V, N), Ld), 0.0), 2600.0 / (1.0 + uLampP[i].w));
    float hz = distance(P.xz, lp3.xz);
    col += uLampC[i].rgb * smoothstep(0.3, 0.6, s2) * step(0.5, vn(vQ * 2.2 + uTime * 1.5)) * 0.8 / (1.0 + hz * 0.006);
  }
  // fog
  float fogF = 1.0 - exp(-uFogDensity * uFogDensity * vDist * vDist);
  col = mix(col, uFogColor, clamp(fogF, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
}`;

// radial, camera-centred grid (exponential rings) or a square grid denser at the centre
function radialGrid(radius, rings = 200, segs = 256) {
  const b = 0.0415, a = radius / (Math.exp(b * rings) - 1);
  const R = [];
  for (let i = 0; i <= rings; i++) R.push(a * (Math.exp(b * i) - 1));
  const pos = new Float32Array((rings + 1) * segs * 3), sp = new Float32Array((rings + 1) * segs);
  let k = 0;
  for (let i = 0; i <= rings; i++) {
    const dr = (R[Math.min(i + 1, rings)] - R[Math.max(i - 1, 0)]) / 2;
    for (let j = 0; j < segs; j++) {
      const th = (j / segs) * Math.PI * 2;
      pos[k * 3] = Math.cos(th) * R[i]; pos[k * 3 + 1] = 0; pos[k * 3 + 2] = Math.sin(th) * R[i];
      sp[k] = Math.max(dr, (2 * Math.PI * R[i]) / segs, 0.05);
      k++;
    }
  }
  const idx = [];
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
    const a0 = i * segs + j, a1 = i * segs + ((j + 1) % segs), b0 = a0 + segs, b1 = a1 + segs;
    idx.push(a0, b1, b0, a0, a1, b1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aSpacing", new THREE.BufferAttribute(sp, 1));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), radius);
  return { g, snap: Math.max(0.25, R[1]) };
}
function squareGrid(size, seg = 240, pw = 1.7) {
  const n = seg + 1;
  const pos = new Float32Array(n * n * 3), sp = new Float32Array(n * n);
  const map = (u) => Math.sign(u) * Math.pow(Math.abs(u), pw) * size / 2;
  const dmap = (u) => pw * Math.pow(Math.max(Math.abs(u), 1e-3), pw - 1) * size / 2 * (2 / seg);
  let k = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const u = -1 + (2 * j) / seg, v = -1 + (2 * i) / seg;
    pos[k * 3] = map(u); pos[k * 3 + 1] = 0; pos[k * 3 + 2] = map(v);
    sp[k] = Math.max(dmap(u), dmap(v), 0.05);
    k++;
  }
  const idx = [];
  for (let i = 0; i < seg; i++) for (let j = 0; j < seg; j++) { const a = i * n + j, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aSpacing", new THREE.BufferAttribute(sp, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}
const gridCache = new Map();
function cachedGrid(key, fn) { if (!gridCache.has(key)) { const v = fn(); gridCache.set(key, v); } return gridCache.get(key); }

export function sea(o = {}) {
  const size = o.size ?? 2400;
  const follow = !!o.follow;
  let geo, snap = 0.5;
  if (follow) { const rg = cachedGrid("radial" + size, () => radialGrid(Math.max(size, 4000))); geo = rg.g; snap = rg.snap; }
  else geo = cachedGrid("square" + size, () => squareGrid(size));
  geo.userData.cached = true;
  const amp = o.amp ?? 0.6, chop = o.chop ?? 1, spd = o.speed ?? 1;
  const wind = new THREE.Vector2(...(o.wind || [1, 0.6])).normalize();
  const baseAng = Math.atan2(wind.y, wind.x);
  const r = rng(o.seed ?? 7);
  const W = [], WO = [];
  let sumS = 0, sumA = 0;
  for (const [lam, dAng, st] of SPEC) {
    const k = (2 * Math.PI) / lam, ang = baseAng + (dAng * Math.PI) / 180;
    const a = (amp * chop * st) / k * 0.75;
    W.push(new THREE.Vector4(Math.cos(ang), Math.sin(ang), k, a));
    WO.push(new THREE.Vector4(Math.sqrt(9.81 * k) * spd, r() * Math.PI * 2, 0, 0));
    sumS += st; sumA += a;
  }
  const hq = Math.min(1, 0.85 / Math.max(1e-3, amp * chop * sumS * 0.75));
  const col = (c, d) => new THREE.Color(c ?? d);
  const deep = col(o.deep, 0x0a1420), sky = col(o.sky, 0x6a7a8a);
  const uniforms = {
    uTime: { value: 0 }, uHQ: { value: hq }, uFlow: { value: new THREE.Vector2(...(o.flow || [0, 0])) }, uSeaY: { value: 0 },
    uW: { value: W }, uWO: { value: WO },
    uFollow: { value: follow ? 1 : 0 }, uHorizonR: { value: 860 }, uSnap: { value: snap },
    uDeep: { value: deep }, uShallow: { value: col(o.shallow, 0x2a3a48) }, uSky: { value: sky },
    uSkyTop: { value: o.skyTop != null ? col(o.skyTop) : sky.clone().multiplyScalar(0.5).lerp(deep, 0.3) },
    uSun: { value: new THREE.Vector3(...(o.sunDir || [0.3, 0.25, -1])).normalize() }, uSunCol: { value: col(o.sunColor, 0xffe0b0) },
    uFogColor: { value: col(o.fogColor, 0x20262c) }, uFogDensity: { value: o.fogDensity ?? 0.0015 },
    uFoam: { value: o.foam ?? 0.6 }, uFoamCol: { value: col(o.foamColor, 0xc8ccc8) }, uFoamJ: { value: o.foamJ ?? 0.5 },
    uAmpN: { value: Math.max(0.05, sumA * 0.5) }, uGlitter: { value: o.glitter ?? 1 }, uInk: { value: o.ink ?? 1 },
    uStorm: { value: o.storm ?? clamp((amp * chop - 1.0) / 0.8) }, uNight: { value: o.night ? 1 : 0 },
    uLightScale: inkUniforms.uLightScale, uTAM: inkUniforms.uTAM,
    uWakeN: { value: 0 }, uTrack: { value: Array.from({ length: MAXW * K }, () => new THREE.Vector4()) },
    uWakeA: { value: Array.from({ length: MAXW }, () => new THREE.Vector4()) }, uWakeB: { value: Array.from({ length: MAXW }, () => new THREE.Vector4()) }, uWakeC: { value: Array.from({ length: MAXW }, () => new THREE.Vector4(0.35, 0.3, 0, 0)) },
    uPoolN: { value: 0 }, uPoolP: { value: Array.from({ length: MAXP }, () => new THREE.Vector4()) }, uPoolD: { value: Array.from({ length: MAXP }, () => new THREE.Vector4()) }, uPoolC: { value: Array.from({ length: MAXP }, () => new THREE.Vector4()) },
    uLampN: { value: 0 }, uLampP: { value: Array.from({ length: MAXL }, () => new THREE.Vector4()) }, uLampC: { value: Array.from({ length: MAXL }, () => new THREE.Vector4()) },
    uRingN: { value: 0 }, uRing: { value: Array.from({ length: MAXR }, () => new THREE.Vector4()) }, uRingB: { value: Array.from({ length: MAXR }, () => new THREE.Vector4()) },
  };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  // follow mode: pull far vertices inside the far plane so the sea reaches the true horizon
  // (square grids of other sets keep the plain far-plane clip: their coarse edge cells would smear)
  mesh.onBeforeRender = (renderer, scene, camera) => { uniforms.uHorizonR.value = follow ? (camera.far || 900) * 0.95 : 1e7; };
  const flow = uniforms.uFlow.value;
  // CPU copy of the wave height (for floating ships), same components as the vertex stage
  function waveAt(x, z, t) {
    let y = 0;
    const qx = x - flow.x * t, qz = z - flow.y * t;
    for (let i = 0; i < NWV; i++) { const w = W[i]; y += w.w * Math.sin(w.z * (w.x * qx + w.y * qz) - WO[i].x * t + WO[i].y); }
    return y;
  }
  // surface normal from the height field (cheap, for pitch/roll)
  function normalAt(x, z, t, e = 3) {
    const hx = waveAt(x + e, z, t) - waveAt(x - e, z, t), hz = waveAt(x, z + e, t) - waveAt(x, z - e, t);
    return new THREE.Vector3(-hx / (2 * e), 1, -hz / (2 * e)).normalize();
  }
  let nWake = 0, nPool = 0, nLamp = 0, nRing = 0;
  const api = {
    mesh, uniforms, waveAt, normalAt,
    params: { amp, chop, wind: [wind.x, wind.y], hq, flow },
    update(t) {
      uniforms.uTime.value = t;
      mesh.updateWorldMatrix(true, false);
      uniforms.uSeaY.value = mesh.matrixWorld.elements[13];
    },
    // wake slot: set(track[K][x,z,arc,age], bow[x,z], heading, speed, length, beam, strength, type, entry, run)
    addWake() {
      if (nWake >= MAXW) return null;
      const i = nWake++;
      uniforms.uWakeN.value = nWake;
      return {
        set(track, bx, bz, heading, speed, length, beam, strength = 1, type = 0, entry = 0.35, run = 0.3, life = 30) {
          uniforms.uWakeC.value[i].set(entry, run, life, 0);
          for (let j = 0; j < K; j++) { const p = track[j]; uniforms.uTrack.value[i * K + j].set(p[0], p[1], p[2], p[3]); }
          uniforms.uWakeA.value[i].set(bx, bz, heading, speed);
          uniforms.uWakeB.value[i].set(length, beam, strength, type);
        },
      };
    },
    // light pool from a searchlight: set(pos, dir, cosOuter, cosInner, color, intensity, range)
    addPool() {
      if (nPool >= MAXP) return null;
      const i = nPool++;
      uniforms.uPoolN.value = nPool;
      const c = new THREE.Color();
      return {
        set(p, d, co, ci, color, I, range = 400) {
          uniforms.uPoolP.value[i].set(p.x, p.y, p.z, co); uniforms.uPoolD.value[i].set(d.x, d.y, d.z, ci);
          c.set(color); uniforms.uPoolC.value[i].set(c.r * I, c.g * I, c.b * I, range);
        },
      };
    },
    // reflection of a lamp or fire: set(pos, color, intensity, size)
    addLamp(p, color = 0xffc080, I = 1, size = 1) {
      if (nLamp >= MAXL) return null;
      const i = nLamp++;
      uniforms.uLampN.value = nLamp;
      const c = new THREE.Color(color);
      const h = { set(pp, I2 = I) { uniforms.uLampP.value[i].set(pp[0], pp[1], pp[2], size); uniforms.uLampC.value[i].set(c.r * I2, c.g * I2, c.b * I2, 0); } };
      if (p) h.set(p, I);
      return h;
    },
    // expanding ring: kind "splash" (foam ring) or "blast" (gun-blast disc)
    addRing(x, z, t0, radius = 4, kind = "splash", strength = 1, speed = 6) {
      if (nRing >= MAXR) return null;
      const i = nRing++;
      uniforms.uRingN.value = nRing;
      uniforms.uRing.value[i].set(x, z, t0, radius);
      uniforms.uRingB.value[i].set(speed, strength, kind === "blast" ? 1 : 0, 0);
      return i;
    },
    // MeshNormalMaterial that drops fragments under the water (for the depth / outline pass)
    clipNormalMaterial(lineW = 1) {
      const k = Math.round(lineW * 20) / 20;
      api._clip = api._clip || new Map();
      if (api._clip.has(k)) return api._clip.get(k);
      const m = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, { uW: uniforms.uW, uWO: uniforms.uWO, uTime: uniforms.uTime, uHQ: uniforms.uHQ, uFlow: uniforms.uFlow, uSeaY: uniforms.uSeaY });
        sh.vertexShader = sh.vertexShader
          .replace("#include <common>", "#include <common>\nvarying vec3 vSeaW;")
          .replace("#include <project_vertex>", "#include <project_vertex>\n{ vec4 sw = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n sw = instanceMatrix * sw;\n#endif\n vSeaW = (modelMatrix * sw).xyz; }");
        sh.fragmentShader = sh.fragmentShader
          .replace("#include <packing>", "#include <packing>\nvarying vec3 vSeaW;\n" + WAVES_GLSL)
          .replace("void main() {", "void main() {\n if (vSeaW.y < seaH(vSeaW.xz) - 0.05) discard;")
          .replace(/#ifdef OPAQUE\s*gl_FragColor\.a = 1\.0;\s*#endif/, `gl_FragColor.a = ${Math.max(0.02, k).toFixed(3)};`);
      };
      m.customProgramCacheKey = () => "seaclip" + k;
      api._clip.set(k, m);
      return m;
    },
  };
  mesh.userData.sea = api;
  return api;
}
