// The ONE shared building material: MeshStandardMaterial + onBeforeCompile with procedural
// facades (punched windows on pastel houses, glass curtain walls on towers, industrial bands),
// per-window night lighting driven by ctx.env.nightFactor, and a distance "sink" LOD for minor
// buildings (they slide into the ground over the last few hundred metres instead of popping).
import * as THREE from 'three';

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
 * Creates the shared facade material.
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
    flatShading: true,
  });
  mat.name = 'city-facade';
  mat.userData.uniforms = uniforms;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec3 aCol;
attribute vec4 aBld;
uniform float uFadeStart;
uniform float uFadeEnd;
varying vec2 vFac;
varying vec3 vCol;
varying vec4 vInfo;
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
  transformed.y -= uv.y * sink;
  vFac = uv;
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
varying vec3 vCol;
varying vec4 vInfo;
varying vec3 vWPos;
${GLSL_COMMON}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  vec3 fBase = citySrgbToLinear(vCol);
  float fStyle = floor(vInfo.x + 0.5);
  float fSeed = vInfo.z;
  float fHeight = floor(vInfo.w);
  float fVar = fract(vInfo.w);
  float fRough = 0.88;
  float fMetal = 0.0;
  vec3 fEmis = vec3(0.0);
  if (vInfo.y > 0.5) {
    // ---- roof: data colour + grime noise + slightly darker edges is not available; keep it matte
    float n = cityNoise(vWPos.xz * 0.35) * 0.5 + cityNoise(vWPos.xz * 1.7) * 0.5;
    diffuseColor.rgb = fBase * (0.82 + 0.3 * n);
    fRough = 0.92;
    // rooftop gear on tall buildings reads as a darker crown
  } else {
    // ---- walls: per-style window grid
    float floorH = 3.1; float bayW = 2.7; vec2 winS = vec2(0.42, 0.52); float litFrac = 0.36;
    vec3 glassCol = vec3(0.035, 0.045, 0.055); float glassMetal = 0.55; float glassRough = 0.12;
    vec3 litCol = vec3(1.0, 0.68, 0.36);
    float wallRough = 0.85;
    vec3 wall = fBase;
    if (fStyle < 0.5) {            // residential: pastel stucco, punched windows
      floorH = 3.2; bayW = 2.6 + fVar * 0.9; winS = vec2(0.42, 0.55); litFrac = 0.34;
    } else if (fStyle < 1.5) {     // office: stone/concrete, regular windows
      floorH = 3.9; bayW = 2.4 + fVar * 1.2; winS = vec2(0.62, 0.58); litFrac = 0.42;
      litCol = vec3(1.0, 0.86, 0.66); glassMetal = 0.7; glassRough = 0.1;
      glassCol = vec3(0.04, 0.05, 0.06);
    } else if (fStyle < 2.5) {     // glass curtain wall
      floorH = 3.9; bayW = 1.5; winS = vec2(0.93, 0.78); litFrac = 0.5;
      litCol = vec3(0.92, 0.94, 0.9);
      glassCol = fBase * 0.32; glassMetal = 0.92; glassRough = 0.06;
      wall = fBase * 0.6 + 0.08; wallRough = 0.4;
    } else if (fStyle < 3.5) {     // industrial: high bands, few windows
      floorH = 6.0; bayW = 6.5; winS = vec2(0.55, 0.22); litFrac = 0.12;
      litCol = vec3(0.85, 0.92, 1.0);
    } else if (fStyle < 4.5) {     // civic: tall floors, vertical windows
      floorH = 4.6; bayW = 3.3; winS = vec2(0.42, 0.62); litFrac = 0.3;
      litCol = vec3(1.0, 0.8, 0.55);
    } else {                       // residential high-rise
      floorH = 3.0; bayW = 3.3 + fVar * 0.8; winS = vec2(0.58, 0.5); litFrac = 0.42;
      litCol = vec3(1.0, 0.76, 0.5);
    }
    vec2 g = vec2(vFac.x / bayW, vFac.y / floorH);
    vec2 cell = floor(g);
    vec2 f = fract(g);
    vec2 fw = max(fwidth(g), vec2(1e-4));
    vec2 hw = winS * 0.5;
    vec2 c = abs(f - vec2(0.5, 0.56));
    vec2 m2 = 1.0 - smoothstep(hw - fw, hw + fw, c);
    float win = m2.x * m2.y;
    float lod = smoothstep(0.3, 0.75, max(fw.x, fw.y));
    float cov = winS.x * winS.y;
    // no windows in the parapet or below ground level band
    float valid = step(1.2, vFac.y) * (1.0 - step(fHeight - 1.0, vFac.y));
    // residential ground floor: garages/doors (wider, darker), offices: tall storefront glass
    float ground = 1.0 - step(1.0, cell.y);
    float rw = cityHash12(cell + fSeed * 7.13);
    win = mix(win, cov, lod) * valid;
    // per-window variation (blinds/curtains)
    float blind = step(0.72, rw) * (1.0 - lod);
    vec3 gcol = glassCol * (1.0 + 0.6 * rw) + blind * vec3(0.12, 0.11, 0.09);
    if (fStyle < 0.5 && ground > 0.5) gcol = mix(gcol, wall * 0.45, 0.5);
    // spandrel/floor bands on glass towers
    float band = 0.0;
    if (fStyle > 1.5 && fStyle < 2.5) band = (1.0 - smoothstep(0.0, 0.08 + fw.y, abs(f.y - 0.02))) * (1.0 - lod) * 0.6;
    float wallShade = 0.78 + 0.22 * smoothstep(0.0, 7.0, vFac.y);   // grime / ambient occlusion near the ground
    wallShade *= 0.94 + 0.12 * cityNoise(vec2(vFac.x * 0.05 + fSeed, vFac.y * 0.08));
    diffuseColor.rgb = mix(wall * wallShade, gcol, win);
    diffuseColor.rgb = mix(diffuseColor.rgb, wall * 0.7, band);
    fRough = mix(wallRough, glassRough + blind * 0.5, win);
    fMetal = mix(0.0, glassMetal * (1.0 - blind * 0.7), win);
    // ---- night: per-window lit pattern (whole floors on offices)
    float rowSeed = cityHash12(vec2(cell.y, fSeed * 3.1));
    float pick = (fStyle > 0.5 && fStyle < 2.5) ? mix(rw, rowSeed, 0.75) : rw;
    float lit = step(pick, litFrac);
    float tint = cityHash12(cell.yx + fSeed);
    vec3 lc = litCol * (0.65 + 0.7 * tint);
    float far = lod;
    float litAmount = mix(lit * win, cov * litFrac * valid, far);
    fEmis = lc * litAmount * uNight * 2.2;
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
  mat.customProgramCacheKey = () => 'city-facade-v1';
  return mat;
}
