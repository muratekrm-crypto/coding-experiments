// Procedural asphalt (runways + taxiways) and concrete (aprons) pavement — Agent F.
// One merged mesh + one MeshStandardMaterial per surface family (2 draw calls total). Detail
// (aggregate speckle, expansion joints, grooves, touchdown tire rubber, centerline oil stains)
// is entirely procedural (world-space noise), aligned to the nearest runway centerline where
// relevant, and fades out with camera distance to avoid tiling/moiré.

import * as THREE from 'three';
import { GLSL_NOISE } from '../../core/glsl.js';
import { sharedUniforms } from '../../core/env.js';
import { Mesh2, addRect, addPolygon, rectPoly2D } from './util.js';

const RUNWAY_COLOR = [0.040, 0.040, 0.044];
const TAXIWAY_COLOR = [0.058, 0.055, 0.049];
const APRON_COLOR = new THREE.Color(0.30, 0.29, 0.27);

const ASPHALT_FRAG = /* glsl */ `
{
  vec2 wp = vWorldPos.xz;
  float bestD = 1.0e9, along = 0.0, across = 0.0; bool onRw = false;
  float wearNear = 0.0, centerStain = 0.0;
  for (int i = 0; i < 4; i++) {
    if (i >= uRwCount) break;
    vec2 a = uRwA[i].xz, b = uRwB[i].xz;
    vec2 ab = b - a; float L = max(length(ab), 1.0); vec2 f = ab / L;
    float t = clamp(dot(wp - a, f), 0.0, L);
    vec2 proj = a + f * t; float d = distance(wp, proj);
    if (d < bestD) { bestD = d; along = t; across = dot(wp - proj, vec2(-f.y, f.x)); onRw = d < 40.0; }
    float distToEnd = min(t, L - t);
    wearNear = max(wearNear, smoothstep(420.0, 0.0, distToEnd) * smoothstep(14.0, 0.0, d));
    centerStain = max(centerStain, smoothstep(2.6, 0.2, d));
  }
  float distFade = smoothstep(4500.0, 800.0, distance(uCamPos, vWorldPos));
  float micro = fbm(wp * 1.3) * 0.5 + fbm(wp * 7.0) * 0.5;
  float macro = fbm(wp * 0.015);
  float speckle = mix(0.5, micro, distFade);
  float jc = onRw ? along : wp.x;
  float jr = onRw ? across : wp.y;
  float joint = 1.0;
  joint *= 1.0 - 0.22 * distFade * (1.0 - smoothstep(0.0, 0.10, abs(fract(jc / 22.0 + 0.5) - 0.5)));
  joint *= 1.0 - 0.15 * distFade * (1.0 - smoothstep(0.0, 0.06, abs(fract(jr / 6.0 + 0.5) - 0.5)));
  float grooves = onRw ? (0.94 + 0.06 * sin(across * 14.0)) : 1.0;
  float base = mix(0.72, 1.12, speckle) * joint * grooves * mix(0.92, 1.22, macro);
  vec3 col = diffuseColor.rgb * base;
  col = mix(col, col * 0.45, clamp(centerStain, 0.0, 1.0) * 0.8);
  col = mix(col, col * 0.55 + 0.015, clamp(wearNear, 0.0, 1.0) * 0.8);
  diffuseColor.rgb = col;
}
`;

const CONCRETE_FRAG = /* glsl */ `
{
  vec2 wp = vWorldPos.xz;
  float distFade = smoothstep(3000.0, 500.0, distance(uCamPos, vWorldPos));
  float micro = fbm(wp * 0.9) * 0.5 + fbm(wp * 5.0) * 0.5;
  float speckle = mix(0.5, micro, distFade);
  float jx = abs(fract(wp.x / 6.0 + 0.5) - 0.5);
  float jz = abs(fract(wp.y / 6.0 + 0.5) - 0.5);
  float joint = 1.0 - 0.18 * distFade * (1.0 - smoothstep(0.0, 0.05, min(jx, jz)));
  float stain = fbm(wp * 0.05) * 0.12;
  vec3 col = diffuseColor.rgb * mix(0.86, 1.06, speckle) * joint - stain * 0.05;
  diffuseColor.rgb = col;
}
`;

function injectWorldPos(shader) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
}

/** Runway centerline segments (world xz) used to align procedural detail. Max 4 (SFO has 4). */
function makeAsphaltMaterial(runwaySegs) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0.0, vertexColors: true });
  mat.onBeforeCompile = (shader) => {
    injectWorldPos(shader);
    shader.uniforms.uCamPos = sharedUniforms.uCamPos;
    shader.uniforms.uRwCount = { value: Math.min(4, runwaySegs.length) };
    shader.uniforms.uRwA = { value: [0, 1, 2, 3].map((i) => runwaySegs[i] ? new THREE.Vector3(runwaySegs[i].ax, 0, runwaySegs[i].az) : new THREE.Vector3()) };
    shader.uniforms.uRwB = { value: [0, 1, 2, 3].map((i) => runwaySegs[i] ? new THREE.Vector3(runwaySegs[i].bx, 0, runwaySegs[i].bz) : new THREE.Vector3()) };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorldPos;\nuniform vec3 uCamPos;\nuniform vec3 uRwA[4];\nuniform vec3 uRwB[4];\nuniform int uRwCount;\n${GLSL_NOISE}`)
      .replace('#include <map_fragment>', ASPHALT_FRAG);
    mat.userData.shader = shader;
  };
  mat.customProgramCacheKey = () => 'sfAirportAsphalt';
  return mat;
}

function makeConcreteMaterial() {
  const mat = new THREE.MeshStandardMaterial({ color: APRON_COLOR, roughness: 0.88, metalness: 0.0 });
  mat.onBeforeCompile = (shader) => {
    injectWorldPos(shader);
    shader.uniforms.uCamPos = sharedUniforms.uCamPos;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorldPos;\nuniform vec3 uCamPos;\n${GLSL_NOISE}`)
      .replace('#include <map_fragment>', CONCRETE_FRAG);
  };
  mat.customProgramCacheKey = () => 'sfAirportConcrete';
  return mat;
}

const OFFSET = 0.07; // m above the flattened terrain — avoids z-fighting, polygonOffset handles the rest

/**
 * runways: [{A:{x,y,z}, B:{x,y,z}, width, elev}]
 * twSegs:  [{ax,az,bx,bz,y,width}]
 * aprons:  data.airport.aprons [{poly:[[x,z],...], y}]
 */
export function buildPavement(engine, runways, twSegs, aprons) {
  const asphalt = new Mesh2();
  for (const rw of runways) {
    addRect(asphalt, (rw.A.x + rw.B.x) / 2, (rw.A.z + rw.B.z) / 2, rw.dir.x, rw.dir.z, rw.length, rw.width, rw.elev + OFFSET, RUNWAY_COLOR);
  }
  for (const s of twSegs) {
    const dx = s.bx - s.ax, dz = s.bz - s.az, L = Math.hypot(dx, dz) || 1;
    const fx = dx / L, fz = dz / L, hw = s.width / 2;
    const cx = (s.ax + s.bx) / 2, cz = (s.az + s.bz) / 2;
    addRect(asphalt, cx, cz, fx, fz, L + s.width, s.width, s.y + OFFSET, TAXIWAY_COLOR); // + width: overlaps joints/bends
  }
  const runwaySegs = runways.map((rw) => ({ ax: rw.A.x, az: rw.A.z, bx: rw.B.x, bz: rw.B.z }));
  const asphaltMesh = new THREE.Mesh(asphalt.build(), makeAsphaltMaterial(runwaySegs));
  asphaltMesh.name = 'airport-asphalt';
  asphaltMesh.receiveShadow = true;
  asphaltMesh.material.polygonOffset = true;
  asphaltMesh.material.polygonOffsetFactor = -1;
  asphaltMesh.material.polygonOffsetUnits = -1;

  let apronMesh = null;
  if (aprons?.length) {
    const concrete = new Mesh2();
    for (const ap of aprons) addPolygon(concrete, ap.poly, (ap.y ?? runways[0]?.elev ?? 3.0) + OFFSET, [1, 1, 1]);
    if (!concrete.isEmpty()) {
      apronMesh = new THREE.Mesh(concrete.build(), makeConcreteMaterial());
      apronMesh.name = 'airport-apron';
      apronMesh.receiveShadow = true;
      apronMesh.material.polygonOffset = true;
      apronMesh.material.polygonOffsetFactor = -1;
      apronMesh.material.polygonOffsetUnits = -1;
    }
  }
  return { asphaltMesh, apronMesh, offset: OFFSET };
}

export { rectPoly2D };
