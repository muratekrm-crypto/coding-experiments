// City materials: procedural building facades (MeshStandardMaterial + onBeforeCompile so sun,
// cascaded shadows and IBL keep working) and road surfaces with markings / sidewalks / night
// light pools. Dithered LOD cross-fades use per-mesh material clones (define USE_CITY_FADE).

import * as THREE from 'three';
import { CITY_CONST } from './config.js';

const S = CITY_CONST.S, K = CITY_CONST.K;

const GLSL_COMMON = /* glsl */ `
uint cityHashU(uint x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
float ch1(float a) { return float(cityHashU(uint(int(a) + 1000000))) * 2.3283064e-10; }
float ch3(float a, float b, float c) {
  uint h = cityHashU(uint(int(a) + 1000000) * 747796405u) ^ cityHashU(uint(int(b) + 1000000) * 2891336453u + uint(int(c) + 1000000));
  return float(cityHashU(h)) * 2.3283064e-10;
}
float cvn(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  float a = ch3(i.x, i.y, 7.0), b = ch3(i.x + 1.0, i.y, 7.0), c = ch3(i.x, i.y + 1.0, 7.0), d = ch3(i.x + 1.0, i.y + 1.0, 7.0);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
// integral of the unit-period pulse train that is 1 on [a,b]
float cPInt(float x, float a, float b) { return floor(x) * (b - a) + clamp(fract(x), a, b) - a; }
// box-filtered pulse (filter width w in cell units): band-limited windows, no moire at distance
float cPulse(float x, float w, float a, float b) { w = max(w, 1e-4); return (cPInt(x + 0.5 * w, a, b) - cPInt(x - 0.5 * w, a, b)) / w; }
vec3 cLin(vec3 c) { return pow(c, vec3(2.2)); }
#ifdef USE_CITY_FADE
uniform float uFade;
#endif
void cityFade() {
#ifdef USE_CITY_FADE
  float dn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  if (uFade >= 0.0 ? dn > uFade : dn < -uFade) discard;
#endif
}
`;

// --------------------------------------------------------------------------------------- buildings
const B_VERT_PARS = /* glsl */ `
attribute float aSeed;
attribute vec4 aFac;
attribute vec4 aCol;
#ifndef CITY_FAR
attribute float aKind;
#endif
varying vec4 vFac;
varying vec4 vCol;
varying vec3 vWPos;
varying float vKind;
varying float vSeed;
`;
const B_VERT_MAIN = /* glsl */ `
#include <begin_vertex>
vCol = aCol;
#ifdef CITY_FAR
  vKind = floor(aSeed / 512.0); vSeed = aSeed - vKind * 512.0;
  vFac = vec4(aFac.x, aFac.y * 0.0625, aFac.z, aFac.w);
#else
  vKind = aKind; vSeed = aSeed; vFac = aFac * 0.0625;
#endif
{
  vec4 wp0 = modelMatrix * vec4(transformed, 1.0);
  // Far terrain LODs are smoother than the data: push foundations deeper with distance so
  // buildings on hill crests never float.
  if (vFac.y < -0.05 && vKind < 31.5) transformed.y -= (distance(wp0.xyz, cameraPosition) * 0.004 + 1.0) / modelMatrix[1][1];
  vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
}
`;

const B_FRAG_PARS = /* glsl */ `
varying vec4 vFac;
varying vec4 vCol;
varying vec3 vWPos;
varying float vKind;
varying float vSeed;
uniform float uNight;
uniform float uWinBright;
uniform vec2 uLit;   // lit-window fraction multipliers (offices, homes) by hour
${GLSL_COMMON}

// Facade / roof evaluation. Returns albedo (linear), roughness, metalness, emissive, AO, and a
// per-window normal jitter amount.
void cityFacade(float isRoof, out vec3 alb, out float rough, out float metal, out vec3 emis, out float ao, out float jit) {
  float kind = floor(vKind + 0.5);
  float seed = floor(vSeed + 0.5);
  float fh = max(2.5, vCol.a * 8.0);
  float u = vFac.x, v = vFac.y, L = vFac.z, H = vFac.w;
#ifdef CITY_FAR
  vec3 wallC = cLin(vCol.rgb);
  vec3 roofC = cLin(vec3(vFac.x, vFac.z, vFac.w) / 255.0);
  u = 0.0; L = 0.0; H = 0.0;
#else
  vec3 wallC = cLin(vCol.rgb);
  vec3 roofC = wallC;
#endif
  emis = vec3(0.0); metal = 0.0; rough = 0.88; ao = 1.0; jit = 0.0;
  vec2 wxz = vWPos.xz;
  float r0 = ch1(seed * 3.0 + 1.0), r1 = ch1(seed * 5.0 + 2.0), r2 = ch1(seed * 7.0 + 3.0);

  // ------------------------------------------------------------------ roofs & rooftop objects
  if (isRoof > 0.5 || kind == ${K.ROOF_FLAT}.0 || kind == ${K.ROOF_PITCH}.0 || kind == ${K.ROOF_TILE}.0) {
    float n1 = cvn(wxz * 0.35), n2 = cvn(wxz * 1.7 + 13.0);
    if (kind == ${K.ROOF_PITCH}.0 || kind == ${K.ROOF_TILE}.0) {
      float rowF = kind == ${K.ROOF_TILE}.0 ? 3.0 : 4.0;
      float y = vWPos.y * rowF;
      float dy = fwidth(y);
      float st = mix(cPulse(y, dy, 0.0, 0.18), 0.18, smoothstep(0.4, 1.0, dy));
      alb = roofC * (0.9 + 0.22 * n1) * (1.0 - 0.35 * st) * (0.93 + 0.14 * n2);
      rough = 0.8;
    } else {
      // flat roof: membrane / gravel with patches, seams and drains
      float seam = cPulse(wxz.x * 0.33 + r0, fwidth(wxz.x * 0.33), 0.0, 0.03) + cPulse(wxz.y * 0.5, fwidth(wxz.y * 0.5), 0.0, 0.03);
      // per-building membrane tone (white TPO / grey gravel / black tar) around the data colour,
      // weathering blotches and darker drain spots
      float tone = r1 < 0.18 ? 1.25 : r1 < 0.35 ? 0.7 : 1.0;
      float blot = smoothstep(0.55, 0.8, cvn(wxz * 0.12 + seed));
      alb = roofC * tone * (0.78 + 0.36 * n1) * (0.93 + 0.14 * n2) * (1.0 - 0.14 * clamp(seam, 0.0, 1.0)) * (1.0 - 0.22 * blot);
      rough = 0.93;
    }
    ao = 0.95;
    return;
  }
  if (kind >= 35.0) {
    if (kind == ${K.HVAC}.0) {
      float vents = cPulse(v * 6.0, fwidth(v * 6.0), 0.0, 0.3);
      alb = wallC * (1.0 - 0.3 * vents * step(0.2, v)); metal = 0.35; rough = 0.45;
    } else if (kind == ${K.TANK}.0) {
      float plank = cPulse(u * 3.0, fwidth(u * 3.0), 0.0, 0.12), hoop = cPulse(v * 0.7, fwidth(v * 0.7), 0.0, 0.08);
      alb = wallC * (1.0 - 0.25 * plank) * (1.0 - 0.45 * hoop); rough = 0.8;
    } else if (kind == ${K.DECK}.0) {
      float pl = cPulse(wxz.x * 3.0, fwidth(wxz.x * 3.0), 0.0, 0.1);
      alb = vec3(0.16, 0.13, 0.1) * (0.85 + 0.3 * cvn(wxz * 0.8)) * (1.0 - 0.3 * pl); rough = 0.85;
    } else if (kind == ${K.BRIDGE_SIDE}.0) {
      float joint = cPulse(u / 6.0, fwidth(u / 6.0), 0.0, 0.02);
      alb = wallC * (0.82 + 0.22 * cvn(vWPos.xz * 0.2 + vWPos.y * 0.3)) * (1.0 - 0.25 * joint); rough = 0.9;
      ao = mix(0.7, 1.0, smoothstep(0.0, 3.0, v));
    } else { // CAP, BULKHEAD
      alb = wallC * 0.86 * (0.9 + 0.2 * cvn(vWPos.xz * 0.9 + vWPos.y)); rough = 0.85;
    }
    return;
  }

  // ------------------------------------------------------------------ walls (styles)
  float colW = 2.0, winW = 0.5, sill = 0.3, winH = 0.52, topBand = 0.7, frameW = 0.0;
  float ground = 0.0;          // 0 same as upper, 1 garage, 2 shopfront, 3 lobby glass, 4 industrial doors
  float curtain = 0.0, ribbon = 0.0, blank = 0.0, corrug = 0.0;
  vec3 glassT = vec3(0.035, 0.04, 0.045);
  float gMetal = 0.0, gRough = 0.1;
  float litP = 0.35;
  vec3 litC = vec3(1.0, 0.62, 0.3);
  vec3 frameC = vec3(0.8);
  float resi = 0.0;
  if (kind == ${S.HOUSE}.0) {
    colW = mix(1.6, 2.3, r0); winW = 0.52; sill = 0.27; winH = 0.55; frameW = 0.11; frameC = mix(vec3(0.86, 0.85, 0.82), wallC * 0.6, step(0.75, r2));
    ground = r1 < 0.6 ? 1.0 : 0.0; litP = 0.52; resi = 1.0; topBand = 0.55;
  } else if (kind == ${S.HOUSE_SUB}.0) {
    colW = 3.2; winW = 0.36; sill = 0.3; winH = 0.45; frameW = 0.07; litP = 0.48; resi = 1.0; topBand = 0.25;
  } else if (kind == ${S.APT}.0) {
    colW = mix(2.3, 3.1, r0); winW = mix(0.42, 0.58, r1); sill = 0.28; winH = 0.5; frameW = 0.05; frameC = wallC * 0.72;
    ground = r2 < 0.38 ? 2.0 : 0.0; litP = 0.55; resi = 1.0;
  } else if (kind == ${S.OFFICE_GLASS}.0 || kind == ${S.TRANSPORT}.0) {
    curtain = 1.0; colW = kind == ${S.TRANSPORT}.0 ? 3.5 : mix(1.4, 3.0, r0); ground = 3.0; topBand = 0.0;
    float t = r1;
    // coated curtain-wall glass: base colour acts as the specular (F0) tint via high metalness
    glassT = t < 0.2 ? vec3(0.2, 0.3, 0.33) : t < 0.4 ? vec3(0.2, 0.25, 0.33) : t < 0.6 ? vec3(0.28, 0.29, 0.3) : t < 0.72 ? vec3(0.31, 0.25, 0.19) : t < 0.9 ? vec3(0.46, 0.48, 0.5) : vec3(0.16, 0.22, 0.2);
    gMetal = mix(0.78, 0.95, r2); gRough = mix(0.035, 0.1, r0);
    litP = 0.42; litC = mix(vec3(1.0, 0.9, 0.74), vec3(0.85, 0.92, 1.0), step(0.65, r0));
  } else if (kind == ${S.OFFICE_STONE}.0) {
    colW = mix(1.5, 2.6, r0); winW = mix(0.45, 0.72, r1); sill = 0.24; winH = mix(0.5, 0.62, r2); ground = 3.0; frameW = 0.04; frameC = wallC * 0.7;
    litP = 0.38; litC = mix(vec3(1.0, 0.88, 0.7), vec3(1.0, 0.8, 0.58), step(0.5, r2)); glassT = vec3(0.04, 0.05, 0.06); gMetal = 0.15;
  } else if (kind == ${S.RETAIL}.0) {
    colW = 3.0; winW = 0.5; sill = 0.3; winH = 0.45; ground = 2.0; litP = 0.3;
  } else if (kind == ${S.INDUSTRIAL}.0) {
    colW = 6.0; winW = 0.62; sill = 0.64; winH = 0.2; ground = 4.0; litP = 0.12; corrug = step(0.35, r0); litC = vec3(0.9, 0.95, 1.0);
  } else if (kind == ${S.CIVIC}.0) {
    colW = mix(2.8, 4.0, r0); winW = 0.38; sill = 0.18; winH = 0.62; frameW = 0.08; frameC = wallC * 0.8; litP = 0.25; topBand = 1.1;
  } else if (kind == ${S.PARKING}.0) {
    ribbon = 1.0; colW = 7.5; sill = 0.34; winH = 0.46; litP = 1.0; litC = vec3(0.8, 0.9, 1.0); glassT = vec3(0.012); topBand = 0.9;
  } else if (kind == ${S.PLAIN}.0 || kind == ${S.CONCRETE}.0) {
    blank = 1.0; corrug = kind == ${S.PLAIN}.0 ? step(0.5, r0) : 0.0;
  } else if (kind == ${S.TOWER_RES}.0) {
    colW = mix(2.6, 3.4, r0); winW = 0.64; sill = 0.1; winH = 0.74; frameW = 0.05; frameC = wallC * 0.8; ground = 3.0; litP = 0.55; resi = 1.0;
  } else if (kind == ${S.BRICK}.0) {
    colW = 2.1; winW = 0.46; sill = 0.22; winH = 0.58; frameW = 0.08; frameC = vec3(0.75, 0.72, 0.66); ground = r2 < 0.45 ? 2.0 : 0.0; litP = 0.4; topBand = 1.0;
  } else if (kind == ${S.RIBBON}.0) {
    ribbon = 1.0; colW = 1.6; sill = 0.33; winH = 0.42; litP = 0.35; litC = vec3(0.9, 0.95, 1.0); glassT = vec3(0.05, 0.06, 0.07); gMetal = 0.2;
  }
  litP *= resi > 0.5 ? uLit.y : uLit.x;
  float gh = ground > 0.5 ? (ground == 1.0 ? 2.9 : max(fh * 1.25, 4.2)) : fh;
  if (ground == 3.0) gh = max(fh * 1.3, 5.0);

  // vertical coordinate in floors
  float fy = (v - gh) / fh;
  float dfy = fwidth(fy);
  float fl = floor(fy);
  // horizontal coordinate in window cells (centred grid per wall run)
  float nC = max(1.0, floor(L / colW + 0.5));
  float cw = L / nC;
  float cx = L > 0.5 ? u / cw : 0.0;
  float dcx = L > 0.5 ? fwidth(cx) : 1.0;
  float col = floor(cx);
  float lodF = smoothstep(0.3, 1.1, max(dcx, dfy));
  float above = step(gh, v) * (1.0 - step(H - topBand, v) * step(0.5, H));

  float win = 0.0, frame = 0.0;
  if (blank < 0.5) {
    if (curtain > 0.5) {
      float mull = cPulse(cx, dcx, 0.0, clamp(0.07 / max(cw, 0.1), 0.01, 0.2));
      float span = cPulse(fy, dfy, 0.0, 0.24);
      win = (1.0 - mull) * (1.0 - span);
      frame = 1.0 - win;
      frameC = mix(vec3(0.55, 0.56, 0.57), cLin(vCol.rgb) * 0.6, step(0.5, r0));
    } else if (ribbon > 0.5) {
      float mull = L > 0.5 ? cPulse(cx, dcx, 0.0, 0.05) : 0.05;
      win = cPulse(fy, dfy, sill, sill + winH) * (1.0 - mull);
    } else {
      float mx = L > 0.5 ? cPulse(cx, dcx, 0.5 - winW * 0.5, 0.5 + winW * 0.5) : winW;
      float my = cPulse(fy, dfy, sill, sill + winH);
      win = mx * my;
      if (frameW > 0.0) {
        float fx = frameW / max(cw, 0.5), fyy = frameW / fh;
        float mxF = L > 0.5 ? cPulse(cx, dcx, 0.5 - winW * 0.5 - fx, 0.5 + winW * 0.5 + fx) : winW + 2.0 * fx;
        float myF = cPulse(fy, dfy, sill - fyy, sill + winH + fyy * 2.5);
        frame = max(mxF * myF - win, 0.0);
      }
    }
    win *= above; frame *= above;
  }

  // per-window variation
  float wr = ch3(seed + L * 13.0, col, fl);
  vec3 glass = glassT * (curtain > 0.5 ? mix(0.85, 1.15, wr) : mix(0.55, 1.45, wr));
  if (resi > 0.5) glass = mix(glass, vec3(0.42, 0.4, 0.36), step(0.7, wr) * 0.55);
  vec3 glassMean = glassT * (resi > 0.5 ? 1.9 : 1.0);
  glass = mix(glass, glassMean, lodF);

  // wall material
  vec3 w = wallC;
  float wn = cvn(vWPos.xz * 0.12 + vWPos.y * 0.07);
  w *= 0.9 + 0.16 * wn;
  if (corrug > 0.5) { float cr = cos(u * 31.4); w *= 1.0 - 0.12 * cr * (1.0 - smoothstep(0.1, 0.6, fwidth(u * 5.0))); }
  // belt courses / floor lines on masonry
  if (curtain < 0.5 && blank < 0.5) w *= 1.0 - 0.07 * cPulse(fy + 1.0, dfy, 0.0, 0.05) * above;
  // cornice + shadow line under it
  if (H > 0.5 && topBand > 0.0) {
    float corn = smoothstep(H - topBand - 0.02, H - topBand + 0.02, v);
    w = mix(w, mix(w, vec3(0.8, 0.78, 0.74), resi * 0.45) * 1.08, corn);
    w *= 1.0 - 0.4 * (smoothstep(H - topBand - 0.2, H - topBand - 0.05, v) - corn * 1.0) * step(v, H - topBand);
  }
  alb = mix(w, frameC, frame);
  alb = mix(alb, glass, win);
  rough = mix(mix(0.86, 0.6, frame * curtain), gRough, win);
  metal = mix(0.0, gMetal, win) + frame * curtain * 0.6;
  jit = win * (1.0 - lodF);

  // ground floor
  if (ground > 0.5 && v < gh && v > -0.2 && blank < 0.5) {
    float gx = L > 0.5 ? u : 0.0;
    if (ground == 1.0) {
      // SF garage doors: one per ~7.6 m lot width
      float nL = max(1.0, floor(L / 7.6 + 0.5));
      float lw = L > 0.5 ? L / nL : 7.6;
      float gx2 = L > 0.5 ? gx / lw : 0.5;
      float dx2 = L > 0.5 ? fwidth(gx2) : 1.0;
      float door = cPulse(gx2, dx2, 0.5 - 1.25 / lw, 0.5 + 1.25 / lw) * cPulse(v / gh, fwidth(v / gh), 0.0, 0.8);
      vec3 doorC = ch1(seed + 91.0) < 0.5 ? vec3(0.7, 0.7, 0.68) : vec3(0.28, 0.2, 0.14);
      alb = mix(w * 0.95, doorC * (0.85 + 0.15 * cPulse(v * 3.0, fwidth(v * 3.0), 0.0, 0.1)), door);
      rough = 0.7; metal = 0.0; win = 0.0;
    } else if (ground == 2.0 || ground == 3.0) {
      float top = ground == 2.0 ? gh - 1.0 : gh - 0.5;
      float gy = cPulse(v / gh, fwidth(v / gh), 0.12 / gh, top / gh);
      float mcell = L > 0.5 ? cPulse(gx / 3.0, fwidth(gx / 3.0), 0.0, 0.05) : 0.05;
      float shop = gy * (1.0 - mcell);
      vec3 sign = cLin(vec3(ch1(seed + 5.0), ch1(seed + 6.0), ch1(seed + 8.0))) * 0.6 + 0.05;
      float band = ground == 2.0 ? cPulse(v / gh, fwidth(v / gh), (gh - 0.95) / gh, (gh - 0.25) / gh) : 0.0;
      alb = mix(mix(w, sign, band * 0.8), glassT * 1.3, shop);
      rough = mix(0.8, 0.06, shop); metal = shop * 0.25;
      win = shop;
      // lit shops at night
      float litS = step(ch3(seed, floor(gx / 6.0), 3.0), ground == 2.0 ? 0.8 : 0.9);
      emis += (vec3(1.0, 0.78, 0.5) * litS * shop * 1.4 + sign * band * 2.5 * step(0.55, ch1(seed + 44.0))) * uNight * uWinBright * uLit.x;
    } else if (ground == 4.0) {
      float nd = max(1.0, floor(L / 14.0 + 0.5));
      float gx2 = L > 0.5 ? gx / (L / nd) : 0.5;
      float door = cPulse(gx2, L > 0.5 ? fwidth(gx2) : 1.0, 0.3, 0.7) * cPulse(v / gh, fwidth(v / gh), 0.0, min(0.9, 4.2 / gh));
      alb = mix(w, w * 0.55 * (0.8 + 0.2 * cPulse(v * 2.0, fwidth(v * 2.0), 0.0, 0.2)), door);
      win = 0.0;
    }
  }

  // night: lit windows. No averaging at distance: sub-pixel lit cells alias into the warm
  // sparkle a city has from the air (far LOD has no u -> pseudo columns from world position).
  float colN = L > 0.5 ? col : floor((vWPos.x + vWPos.z) / 2.7);
  float lit, li;
  if (curtain > 0.5) { lit = step(ch3(seed * 2.0 + 1.0, floor(colN / 3.0), fl), litP); li = mix(0.3, 0.8, ch3(seed, fl, 3.0)); }
  else { lit = step(ch3(seed * 2.0 + 1.0, colN + L * 5.0, fl), litP); li = mix(0.35, 1.2, ch3(seed + 3.0, colN, fl * 3.0)); }
  vec3 lc = litC * li;
  float wtint = ch3(seed + 9.0, colN, fl);
  if (resi > 0.5) lc = mix(lc, vec3(1.0, 0.76, 0.48) * li, step(0.8, wtint));
  else lc *= wtint < 0.1 ? vec3(0.8, 0.88, 1.08) : vec3(1.0);
  emis += lc * lit * win * uNight * uWinBright * (ribbon > 0.5 && kind == ${S.PARKING}.0 ? 0.5 : 1.0);
  // warm street-light spill on the lower facade
  emis += vec3(1.0, 0.7, 0.42) * w * uNight * 0.1 * (1.0 - smoothstep(1.5, 12.0, v)) * step(-0.5, v);
  // crown lighting on towers
  if (H > 80.0 && r1 < 0.45) {
    float crown = smoothstep(H - 7.0, H - 5.5, v);
    vec3 cc = r2 < 0.55 ? vec3(1.0, 0.9, 0.75) : r2 < 0.8 ? vec3(0.8, 0.9, 1.0) : r2 < 0.9 ? vec3(0.4, 0.7, 1.0) : vec3(1.0, 0.5, 0.3);
    emis += cc * crown * 0.9 * uNight;
  }
  // ground contact AO + subtle vertical gradient
  ao = mix(0.45, 1.0, smoothstep(-0.8, 7.0, v));
  alb *= mix(0.92, 1.03, smoothstep(0.0, max(H, 8.0), v));
}
`;

/**
 * Create building materials: detail (per-wall normals, window columns) and far (flat-shaded
 * compact format). Both share uniforms.
 */
export function createBuildingMaterials(engine) {
  const su = engine.sharedUniforms;
  const common = { uNight: su.uNight, uWinBright: { value: 0.6 }, uLit: { value: new THREE.Vector2(0.5, 0.8) } };
  const make = (far) => {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.0, flatShading: far });
    m.defines = far ? { CITY_FAR: '' } : {};
    m.userData.common = common;
    m.onBeforeCompile = function (shader) {
      Object.assign(shader.uniforms, this.userData.common);
      if (this.userData.uFade) shader.uniforms.uFade = this.userData.uFade;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${B_VERT_PARS}`)
        .replace('#include <begin_vertex>', B_VERT_MAIN);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${B_FRAG_PARS}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          cityFade();
          vec3 cAlb; float cRough, cMetal, cAO, cJit; vec3 cEmis;
          #ifdef CITY_FAR
            vec3 cN = normalize(cross(dFdx(vWPos), dFdy(vWPos)));
            float cIsRoof = step(0.7, abs(cN.y));
          #else
            float cIsRoof = 0.0;
          #endif
          cityFacade(cIsRoof, cAlb, cRough, cMetal, cEmis, cAO, cJit);
          diffuseColor.rgb = cAlb;`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = cRough;')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = cMetal;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          #ifndef CITY_FAR
          if (cJit > 0.01) {
            vec3 upV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
            vec3 tV = normalize(cross(upV, normal) + 1e-5);
            float wj = ch3(floor(vSeed + 0.5), floor(vFac.x / 1.7), floor(vFac.y / 3.2));
            normal = normalize(normal + (tV * (wj - 0.5) * 0.09 + upV * (fract(wj * 7.13) - 0.5) * 0.05) * cJit);
          }
          #endif`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += cEmis;')
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>
          reflectedLight.indirectDiffuse *= cAO;
          reflectedLight.indirectSpecular *= mix(1.0, cAO, 0.7);
          reflectedLight.directDiffuse *= mix(1.0, cAO, 0.35);`);
    };
    m.customProgramCacheKey = () => `city-bld-${far ? 'far' : 'det'}-${m.defines.USE_CITY_FADE !== undefined ? 'f' : ''}`;
    return m;
  };
  return { detail: make(false), far: make(true), common };
}

// --------------------------------------------------------------------------------------- roads
const R_VERT_PARS = /* glsl */ `
attribute float aAlong;
attribute float aPrio;
attribute vec4 aRd;
attribute vec4 aInfo;
varying float vAlong;
varying vec4 vRd;
varying vec4 vInfo;
varying vec3 vRWPos;
`;
const R_FRAG_PARS = /* glsl */ `
varying float vAlong;
varying vec4 vRd;
varying vec4 vInfo;
varying vec3 vRWPos;
uniform float uNight;
uniform float uPool;
${GLSL_COMMON}
vec3 cityLampColor(float h, float fw, float cls) {
  if (cls == 6.0 || cls == 13.0) return vec3(1.0, 0.62, 0.34) * 0.6;
  vec3 warm = vec3(1.0, 0.64, 0.33), sodium = vec3(1.0, 0.44, 0.11), cool = vec3(0.86, 0.9, 1.0);
  return fw > 0.5 ? (h < 0.35 ? warm : h < 0.95 ? sodium : cool) : (h < 0.6 ? warm : h < 0.95 ? sodium : cool);
}
float cLine(float x, float c, float w, float dx) { return cPulse((x - c) / max(w, 1e-3) + 0.5, dx / max(w, 1e-3), 0.0, 1.0); }
`;

export function createRoadMaterial(engine) {
  const su = engine.sharedUniforms;
  const common = { uNight: su.uNight, uPool: { value: 0.55 } };
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 });
  m.userData.common = common;
  m.defines = {};
  m.onBeforeCompile = function (shader) {
    Object.assign(shader.uniforms, this.userData.common);
    if (this.userData.uFade) shader.uniforms.uFade = this.userData.uFade;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${R_VERT_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vAlong = aAlong * 0.125; vRd = vec4(aRd.xyz * (1.0 / 64.0), aRd.w); vInfo = aInfo;
        vRWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        {
          // pull toward the camera (no polygon offset with log depth): hides terrain LOD
          // mismatch, orders asphalt over sidewalks and higher classes over lower ones
          float dd = max(length(mvPosition.xyz), 1.0);
          float pull = (0.09 + 0.012 * aPrio) * (1.0 + dd * 0.012) + dd * 0.001;
          mvPosition.xyz *= max(0.02, 1.0 - pull / dd);
          gl_Position = projectionMatrix * mvPosition;
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${R_FRAG_PARS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        cityFade();
        float cls = floor(vInfo.x + 0.5), lanes = vInfo.y, flags = vInfo.z, mark = vInfo.w;
        float t = vRd.x, hwR = vRd.y, hwT = vRd.z, seedR = vRd.w;
        float at = abs(t), s = vAlong;
        float dt = fwidth(t), ds = fwidth(s);
        vec2 wp = vRWPos.xz;
        float n1 = cvn(wp * 0.25), n2 = cvn(wp * 1.3 + 7.0);
        vec3 col;
        float rgh = 0.92;
        vec3 poolC = vec3(0.0);
        if (at > hwR + 0.02) {
          // sidewalk: concrete slabs + curb + gutter
          float slab = cPulse(s / 1.5, ds / 1.5, 0.0, 0.04);
          col = vec3(0.3, 0.295, 0.28) * (0.85 + 0.25 * n1) * (1.0 - 0.25 * slab);
          float curb = 1.0 - smoothstep(0.18, 0.3, at - hwR);
          col = mix(col, vec3(0.4, 0.39, 0.37), curb);
        } else if (cls == 10.0) {
          float slp = cPulse(s / 0.6, ds / 0.6, 0.0, 0.35) * step(at, 1.3);
          col = vec3(0.16, 0.145, 0.13) * (0.8 + 0.4 * n2);
          col = mix(col, vec3(0.2, 0.16, 0.12), slp * 0.8);
          float rail = cLine(at, 0.72, 0.08, dt);
          col = mix(col, vec3(0.3, 0.3, 0.31), rail); rgh = mix(0.9, 0.35, rail);
        } else if (cls == 8.0) {
          col = vec3(0.3, 0.28, 0.25) * (0.85 + 0.3 * n1);
        } else if (cls == 9.0) {
          col = vec3(0.24, 0.2, 0.15) * (0.8 + 0.4 * n1);
        } else if (cls == 12.0) {
          col = vec3(0.17, 0.14, 0.11) * (1.0 - 0.3 * cPulse(s / 0.25, ds / 0.25, 0.0, 0.12));
        } else {
          // asphalt / concrete by class
          float conc = (cls <= 1.0 && ch1(seedR) < 0.4) ? 1.0 : 0.0;
          vec3 asph = mix(vec3(0.075, 0.075, 0.078), vec3(0.11, 0.108, 0.105), ch1(seedR + 3.0));
          col = mix(asph, vec3(0.23, 0.225, 0.21), conc);
          col *= 0.82 + 0.3 * n1;
          col *= 1.0 + 0.3 * smoothstep(0.62, 0.8, n2) * (1.0 - conc);   // patches
          // tyre tracks (darker) on lanes
          float nl = max(2.0, lanes > 0.5 ? lanes : 2.0);
          float lw = 2.0 * hwR / nl;
          float lanePos = fract((t + hwR) / lw);
          col *= 1.0 - 0.1 * (cPulse(lanePos, dt / lw, 0.22, 0.34) + cPulse(lanePos, dt / lw, 0.66, 0.78)) * step(cls, 5.0);
          // markings
          float white = 0.0, yellow = 0.0;
          if (mark >= 4.0) { white += cLine(at, hwR - 0.35, 0.15, dt); mark -= 4.0; }
          if (mark >= 2.0) {
            float dash = cPulse(s / 12.0, ds / 12.0, 0.0, 0.25);
            for (float k = 1.0; k < 8.0; k += 1.0) {
              if (k >= nl) break;
              float c = -hwR + k * lw;
              if (abs(c) < 0.5 && mark >= 3.0) continue;
              white += cLine(t, c, 0.12, dt) * dash;
            }
            mark -= 2.0;
          }
          if (mark >= 1.0) yellow += cLine(at, 0.17, 0.11, dt);
          float fade = 1.0 - smoothstep(0.08, 0.25, dt);
          col = mix(col, vec3(0.62, 0.62, 0.6), clamp(white, 0.0, 1.0) * fade * 0.9);
          col = mix(col, vec3(0.6, 0.42, 0.06), clamp(yellow, 0.0, 1.0) * fade * 0.9);
          if (cls == 11.0) col = mix(col, vec3(0.3), cLine(at, 0.72, 0.07, dt));
          rgh = mix(0.94, 0.8, conc);
        }
        // night: pools of light under each street lamp (same placement as lights.js sprites)
        if (cls <= 7.0 || cls == 13.0) {
          float link = mod(floor(flags / 8.0), 2.0);
          float fw = (cls <= 1.0 || link > 0.5) ? 1.0 : 0.0;
          float both = (fw < 0.5 && (cls == 2.0 || cls == 3.0)) ? 1.0 : 0.0;
          float sp = fw > 0.5 ? 48.0 : both > 0.5 ? 32.0 : (cls == 6.0 || cls == 13.0) ? 51.2 : 38.4;
          float nW = floor(1536.0 / sp + 0.5);
          float ph = ch1(seedR + 11.0) * sp;
          float ss = step(0.5, ch1(seedR + 13.0));
          float R2 = fw > 0.5 ? 190.0 : 62.0;
          float tl = hwR + 0.6;
          float q = (s - ph) / sp;
          float k = floor(q + 0.5);
          float d1 = (q - k) * sp;
          float sideA = both > 0.5 ? (ss > 0.5 ? -1.0 : 1.0) : (mod(k + ss, 2.0) < 0.5 ? 1.0 : -1.0);
          float pA = exp(-(d1 * d1 + (t - sideA * tl) * (t - sideA * tl)) / R2);
          vec3 lit = cityLampColor(ch3(seedR, mod(k, nW), 5.0), fw, cls) * pA;
          if (both > 0.5) {
            float qb = q - 0.5, kb = floor(qb + 0.5), d2 = (qb - kb) * sp;
            float pB = exp(-(d2 * d2 + (t + sideA * tl) * (t + sideA * tl)) / R2);
            lit += cityLampColor(ch3(seedR, mod(kb, nW) + 97.0, 5.0), fw, cls) * pB;
          }
          poolC = lit * uPool * uNight * (col * 1.3 + 0.004) * (at > hwR + 0.02 ? 0.7 : 1.0);
        }
        diffuseColor.rgb = col;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rgh;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += poolC;');
  };
  m.customProgramCacheKey = () => `city-road-${m.defines.USE_CITY_FADE !== undefined ? 'f' : ''}`;
  return { material: m, common };
}

/** Pool of dithered-fade clones of a base material (each with its own uFade uniform). */
export class FadePool {
  constructor(base) { this.base = base; this.free = []; }
  get(value) {
    let m = this.free.pop();
    if (!m) {
      m = this.base.clone();
      m.onBeforeCompile = this.base.onBeforeCompile;
      m.userData = { common: this.base.userData.common, uFade: { value: 0 } };
      m.defines = { ...this.base.defines, USE_CITY_FADE: '' };
      const far = this.base.defines.CITY_FAR !== undefined;
      m.customProgramCacheKey = this.base.customProgramCacheKey;
      m.flatShading = far || this.base.flatShading;
    }
    m.userData.uFade.value = value;
    return m;
  }
  release(m) { if (m && m !== this.base) this.free.push(m); }
  dispose() { for (const m of this.free) m.dispose(); this.free = []; }
}
