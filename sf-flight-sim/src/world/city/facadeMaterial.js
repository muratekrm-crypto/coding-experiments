// The ONE shared building material: MeshStandardMaterial + onBeforeCompile with procedural
// facades (punched windows on pastel houses, glass curtain walls on towers, industrial bands,
// storefront glass on commercial ground floors), per-window night lighting driven by
// ctx.env.nightFactor, and a distance "sink" LOD for minor buildings (they slide into the ground
// over the last few hundred metres instead of popping).
//
// Window LOD is per axis: when window columns get thinner than a pixel they average out but the
// floors stay visible as ribbons; at night lit windows aggregate into 2^n × 2^n window blocks
// (one hash per block) so a far facade still sparkles like a real night skyline instead of
// glowing as a uniform wash.
import * as THREE from 'three';
import { POS_SCALE, FAC_SCALE } from './buildingGeometry.js';

const GLSL_COMMON = /* glsl */ `
float cityHash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float cityNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = cityHash12(i);
  float b = cityHash12(i + vec2(1.0, 0.0));
  float c = cityHash12(i + vec2(0.0, 1.0));
  float d = cityHash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
vec3 citySrgbToLinear(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
}
`;

/**
 * Creates the shared facade material. Uniforms (material.userData.uniforms):
 *   uNight 0..1 (ctx.env.nightFactor), uFadeStart/uFadeEnd (minor-building sink LOD, m),
 *   uTime (s).
 * @returns {THREE.MeshStandardMaterial & {userData:{uniforms:object}}}
 */
export function createFacadeMaterial() {
  const uniforms = {
    uNight: { value: 0 },
    uFadeStart: { value: 3400 },
    uFadeEnd: { value: 4200 },
    uTime: { value: 0 },
  };
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0,
  });
  mat.name = 'city-facade';
  mat.userData.uniforms = uniforms;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
#define POS_SCALE ${POS_SCALE.toFixed(1)}
#define FAC_SCALE ${FAC_SCALE.toFixed(1)}
attribute vec3 aCol;
attribute vec4 aBld;
uniform float uFadeStart;
uniform float uFadeEnd;
varying vec2 vFac;
flat varying vec3 vCol;
flat varying vec4 vInfo;
varying vec3 vWPos;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
{
  float bflag = aBld.x;
  float isMajor = step(31.5, bflag);
  float isRoof = step(15.5, mod(bflag, 32.0));
  float style = mod(bflag, 16.0);
  vec4 wp0 = modelMatrix * vec4(transformed, 1.0);
  float camD = distance(wp0.xz, cameraPosition.xz);
  float sink = (1.0 - isMajor) * smoothstep(uFadeStart, uFadeEnd, camD);
  vec2 fac = uv * (1.0 / FAC_SCALE);                     // packed Uint16 facade coords → metres
  transformed.y -= fac.y * sink * POS_SCALE;             // object units are 1/POS_SCALE m
  vFac = fac;
  vCol = aCol;
  vInfo = vec4(style, isRoof, aBld.y, aBld.z * 2.0 + aBld.w / 256.0);
  vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uNight;
uniform float uTime;
varying vec2 vFac;
flat varying vec3 vCol;
flat varying vec4 vInfo;
varying vec3 vWPos;
${GLSL_COMMON}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  vec3 fBase = citySrgbToLinear(vCol);
  float fStyleRaw = floor(vInfo.x + 0.5);
  float fPier = step(7.5, fStyleRaw);              // over-water building on a pier deck
  float fStyle = fStyleRaw - 8.0 * fPier;
  float fSeed = vInfo.z;
  float fHeight = floor(vInfo.w);
  float fVar = fract(vInfo.w);
  float fRough = 0.88;
  float fMetal = 0.0;
  vec3 fEmis = vec3(0.0);
  // derivatives in uniform control flow (the roof/wall branch below is per primitive)
  vec2 dFac = fwidth(vFac);
  vec2 dW = fwidth(vWPos.xz);
  if (vInfo.y > 0.5) {
    // ---- roof: data colour + membrane/gravel noise + rooftop units on larger roofs
    vec2 rp = vWPos.xz;
    float n = cityNoise(rp * 0.31) * 0.55 + cityNoise(rp * 1.9 + fSeed) * 0.45;
    float detail = 1.0 - smoothstep(0.4, 1.4, max(dW.x, dW.y));
    vec2 uc = floor(rp / 3.5);
    float unitH = cityHash12(uc + fSeed * 1.37);
    vec2 uf = abs(fract(rp / 3.5) - 0.5);
    float unit = step(0.9, unitH) * step(max(uf.x, uf.y), 0.36) * detail;
    vec3 rc = fBase * (0.84 + 0.3 * n);
    rc = mix(rc, mix(vec3(0.42, 0.42, 0.41), vec3(0.62, 0.6, 0.57), cityHash12(uc + 3.1)), unit * 0.85);
    // night: the env's moonlight is a key light tuned for open terrain; bright roof membranes
    // would read as a moonlit grey model next to the dark ground, so their response drops
    diffuseColor.rgb = rc * mix(1.0, 0.45, uNight);
    fRough = 0.94;
  } else {
    // ---- walls: per-style window grid
    float floorH = 3.1; float bayW = 2.7; vec2 winS = vec2(0.42, 0.52); float litFrac = 0.32;
    vec3 glassCol = vec3(0.15, 0.17, 0.19); float glassMetal = 0.88; float glassRough = 0.12;
    vec3 litCol = vec3(1.0, 0.66, 0.34);
    float wallRough = 0.86;
    float shop = 0.0;          // storefront ground floor
    float lit0 = 1.0;          // night intensity scale
    float solid = 0.0;         // slender free-standing structure: no windows at all
    vec3 wall = fBase;
    if (fStyle < 0.5) {            // residential: pastel stucco, punched windows
      floorH = 3.15; bayW = 2.5 + fVar * 1.0; winS = vec2(0.44, 0.56); litFrac = 0.3;
      shop = step(0.82, fVar);
    } else if (fStyle < 1.5) {     // office: stone/concrete, regular windows
      floorH = 3.9; bayW = 2.2 + fVar * 1.3; winS = vec2(0.62, 0.6); litFrac = 0.26;
      litCol = vec3(1.0, 0.82, 0.6); glassMetal = 0.9; glassRough = 0.08;
      glassCol = vec3(0.13, 0.15, 0.17); shop = 1.0;
    } else if (fStyle < 2.5) {     // glass curtain wall
      floorH = 3.9; bayW = 1.55; winS = vec2(0.94, 0.8); litFrac = 0.24;
      litCol = vec3(1.0, 0.86, 0.66);
      glassCol = fBase * 0.5; glassMetal = 0.94; glassRough = 0.05;
      wall = fBase * 0.55 + 0.05; wallRough = 0.35; shop = 1.0; lit0 = 0.65;
    } else if (fStyle < 3.5) {     // industrial: tall bays, high strip windows
      floorH = 6.0; bayW = 6.5; winS = vec2(0.6, 0.2); litFrac = 0.1;
      litCol = vec3(0.85, 0.92, 1.0); glassCol = vec3(0.2, 0.21, 0.22); glassMetal = 0.6; glassRough = 0.35;
    } else if (fStyle < 4.5) {     // civic: tall floors, vertical windows
      floorH = 4.6; bayW = 3.3; winS = vec2(0.42, 0.62); litFrac = 0.22;
      litCol = vec3(1.0, 0.82, 0.58); shop = 0.5;
    } else if (fStyle < 5.5) {     // residential high-rise
      floorH = 3.0; bayW = 3.2 + fVar * 0.8; winS = vec2(0.58, 0.52); litFrac = 0.34;
      litCol = vec3(1.0, 0.76, 0.5); shop = step(0.5, fVar);
    } else {                       // solid: smokestack, campanile, spire — masonry, concrete lifts
      floorH = 1.5; bayW = 4.0; winS = vec2(0.0); litFrac = 0.0; solid = 1.0; wallRough = 0.93;
    }
    float shopH = shop > 0.5 ? 4.4 : 0.0;
    // pier sheds: the walls reach down to the water; the facade starts on the deck (≈ 3.3 m up)
    float deckH = fPier * 3.3;
    float yb = vFac.y - deckH;                     // height above the ground / pier deck
    vec2 g = vec2(vFac.x / bayW, (yb - shopH) / floorH);
    vec2 cell = floor(g);
    vec2 f = fract(g);
    vec2 fw = max(dFac / vec2(bayW, floorH), vec2(1e-4));
    vec2 hw = winS * 0.5;
    vec2 c = abs(f - vec2(0.5, 0.56));
    vec2 m2 = 1.0 - smoothstep(hw - fw, hw + fw, c);
    // per-axis LOD: sub-pixel columns average out, floors stay visible as ribbons
    vec2 lodA = smoothstep(vec2(0.22), vec2(0.6), fw);
    vec2 mm = mix(m2, winS, lodA);
    // first floor above the storefront / the 1 m plinth, nothing in the parapet
    float valid = step(shopH > 0.0 ? 0.0 : 1.0 / floorH, g.y) * (1.0 - step(fHeight - 1.1, vFac.y));
    // tall buildings: louvred mechanical floors at the top (no windows, darker)
    float crown = step(45.0, fHeight) * step(fHeight - 6.5, vFac.y) * (1.0 - solid);
    valid *= (1.0 - crown) * (1.0 - solid);
    float win = mm.x * mm.y * valid;
    // storefront: tall glass band with mullions on the ground floor
    float shopMask = 0.0;
    if (shopH > 0.0) {
      float fy = dFac.y;
      float band = smoothstep(0.35 - fy, 0.35 + fy, yb) * (1.0 - smoothstep(3.5 - fy, 3.5 + fy, yb));
      float mx = fract(vFac.x / 3.1);
      float fx = dFac.x / 3.1;
      float mull = mix(smoothstep(0.03, 0.03 + fx, mx) * (1.0 - smoothstep(0.97 - fx, 0.97, mx)), 0.92, smoothstep(0.2, 0.5, fx));
      shopMask = band * mull * step(yb, shopH);
    }
    float rw = cityHash12(cell + vec2(fSeed * 7.13, fVar * 41.0));
    float blind = step(0.7, rw) * (1.0 - lodA.x);
    float rw2 = cityHash12(cell.yx * 1.31 + fSeed);
    // curtain walls read as coherent glass (small panel-to-panel variation, no blinds)
    float isCurtain = (fStyle > 1.5 && fStyle < 2.5) ? 1.0 : 0.0;
    blind *= 1.0 - isCurtain;
    float varAmp = mix(0.7, 0.16, isCurtain);
    rw2 = mix(rw2, 0.45, isCurtain * 0.85);
    vec3 gcol = glassCol * (1.0 - 0.5 * varAmp + varAmp * rw) * (1.0 - blind) + blind * vec3(0.16, 0.145, 0.12);
    // spandrel bands on glass towers
    float band = 0.0;
    if (fStyle > 1.5 && fStyle < 2.5) band = (1.0 - smoothstep(0.0, 0.07 + fw.y, abs(f.y - 0.02))) * (1.0 - lodA.y) * 0.5;
    float wallShade = 0.8 + 0.2 * smoothstep(0.0, 6.0, yb);   // grime near the ground
    wallShade *= 0.93 + 0.14 * cityNoise(vec2(vFac.x * 0.06 + fSeed, vFac.y * 0.09));
    // floor slab lines (cornices) give scale on plain walls
    float slab = (1.0 - smoothstep(0.0, 0.05 + fw.y, abs(f.y - 0.98))) * (1.0 - lodA.y) * max(valid * 0.12, solid * 0.07);
    float louvre = crown * (0.7 + 0.15 * step(0.5, fract(vFac.y * 2.5)));
    vec3 wc = wall * wallShade * (1.0 - slab) * mix(1.0, louvre, crown);
    float glassAmt = max(win, shopMask);
    diffuseColor.rgb = mix(wc, gcol, glassAmt);
    diffuseColor.rgb = mix(diffuseColor.rgb, wall * 0.62, band);
    diffuseColor.rgb *= mix(1.0, 0.65, uNight);   // night: darker masses, lit windows carry the facade
    fRough = mix(wallRough, glassRough * (0.6 + 1.6 * rw2) + blind * 0.6, glassAmt);
    fMetal = mix(0.0, glassMetal * (1.0 - blind * 0.8), glassAmt);
    // ---- night: lit windows. Aggregation level per axis: when a window is sub-pixel, one hash
    // decides a whole 2^n block (energy preserved, the facade keeps sparkling).
    if (uNight > 0.004) {
      float occ = cityHash12(vec2(fSeed * 0.731, fVar * 97.0 + fHeight));      // per building
      // occupancy per building (some nearly dark); towers keep more floors lit in the evening
      float lf = litFrac * mix(0.15, 1.55, occ * occ * (3.0 - 2.0 * occ)) * (1.0 + 0.25 * step(80.0, fHeight));
      // block edge ≈ 0.8–1.6 px (fwidth over-estimates the footprint by up to √2): a lit block
      // reads as a ~1 px speck. (Blocks of 1.6–3.2× the footprint made 3–5 px tiles — a QR-code
      // mosaic; per-block lit FRACTIONS instead turned the towers into a uniform beige wash.)
      vec2 lv = clamp(ceil(log2(fw * 0.8)), 0.0, 7.0);
      vec2 sc = exp2(lv);
      vec2 cl = floor(g / sc);
      float rr = cityHash12(cl * vec2(1.0, 1.731) + vec2(fSeed * 3.17 + lv.x * 11.0, fVar * 57.0 + lv.y * 5.0));
      float row = cityHash12(vec2(cl.y * 1.37 + lv.y * 7.0, fSeed * 3.1));
      float officeRows = (fStyle > 0.5 && fStyle < 2.5 && lv.y < 0.5) ? 0.65 : 0.0;
      // single windows: on / off. Aggregated blocks of N = sc.x·sc.y windows: a binary speck
      // (probability lf) carrying 75 % of the energy over a faint 25 % wash of the mean, so far
      // facades sparkle in fine specks on dark walls; the expected brightness is unchanged
      float nWin = sc.x * sc.y;
      float bin = step(mix(rr, row, officeRows), lf);
      float lit = nWin < 1.5 ? bin : mix(lf, bin, 0.75);
      float tint = cityHash12(cl.yx + fSeed + lv * 3.0);
      // blocks average many windows' colours: less tint variation the bigger the block
      float tintAmp = 1.0 / sqrt(nWin);
      vec3 lc = litCol * (0.45 + 0.75 * mix(0.6, tint, tintAmp)) * mix(vec3(1.0), vec3(1.0, 0.82, 0.6), step(0.5, fract(tint * 7.31)) * tintAmp + 0.35 * (1.0 - tintAmp));
      // TV-blue / cool LED windows here and there
      lc = mix(lc, vec3(0.55, 0.68, 1.0), step(0.86, tint) * 0.6 * tintAmp);
      float emitWin = lit * mm.x * mm.y * valid * (1.0 + 0.35 * max(lodA.x, lodA.y));
      // shops: mostly lit, warm
      float shopLit = shopMask * step(0.35, cityHash12(vec2(floor(vFac.x / 6.0), fSeed)));
      fEmis = (lc * emitWin * 0.55 * lit0 + vec3(1.0, 0.68, 0.38) * shopLit * 0.5) * uNight;
      // faint light-pollution bounce so dark masses still read against the sky
      fEmis += wall * 0.01 * uNight;
      // floodlit crowns on about half of the high-rises (warm or cool white)
      float crownLit = crown * step(100.0, fHeight) * step(0.5, fract(occ * 13.7));
      fEmis += mix(vec3(1.0, 0.8, 0.55), vec3(0.75, 0.85, 1.0), step(0.5, fract(occ * 7.3))) * crownLit * 0.35 * uNight;
      // sodium street light bounce on the lowest storeys
      fEmis += wall * vec3(1.0, 0.55, 0.22) * 0.04 * (1.0 - smoothstep(2.0, 12.0, yb)) * uNight;
    }
    // pier substructure below the deck: dark wet piles + the deck's concrete edge, never lit
    if (fPier > 0.5 && yb < 0.0) {
      float pile = step(0.6, fract(vFac.x / 2.4));
      vec3 sub = mix(vec3(0.05, 0.048, 0.045), vec3(0.11, 0.1, 0.09), pile * (1.0 - smoothstep(0.3, 0.8, dFac.x / 2.4)));
      sub = mix(sub, vec3(0.34, 0.33, 0.31), smoothstep(-0.75 - dFac.y, -0.75 + dFac.y, yb));
      diffuseColor.rgb = sub * mix(1.0, 0.65, uNight);
      fRough = 0.92;
      fMetal = 0.0;
      fEmis = vec3(0.0);
    }
  }
`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
  roughnessFactor = fRough;
  metalnessFactor = fMetal;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
  totalEmissiveRadiance += fEmis;`,
      );
  };
  mat.customProgramCacheKey = () => 'city-facade-v7';
  return mat;
}
