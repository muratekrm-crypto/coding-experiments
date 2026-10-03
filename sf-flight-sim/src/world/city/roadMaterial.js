// Road ribbon material: asphalt by class, subtle freeway/arterial markings (anti-aliased and faded
// with distance), warm light pools at night, log-depth bias so draped ribbons win over the terrain.
import * as THREE from 'three';
import { applyDepthBias } from '../../core/depth.js';

export function createRoadMaterial() {
  const uniforms = { uNight: { value: 0 } };
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93, metalness: 0 });
  mat.name = 'city-road';
  mat.userData.uniforms = uniforms;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec4 aRoad;
varying vec2 vRUv;
varying vec4 vRoad;
varying vec2 vRW;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vRUv = uv;
vRoad = aRoad;
vRW = (modelMatrix * vec4(transformed, 1.0)).xz;`,
      )
      // draped ribbons: the flat normal is up (cheaper than storing normals)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uNight;
varying vec2 vRUv;
varying vec4 vRoad;
varying vec2 vRW;
float roadHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float roadNoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(roadHash(i), roadHash(i + vec2(1, 0)), f.x), mix(roadHash(i + vec2(0, 1)), roadHash(i + vec2(1, 1)), f.x), f.y);
}
// anti-aliased line of half-width hw at lateral offset c (u in metres)
float roadLine(float u, float c, float hw, float fu) {
  return 1.0 - smoothstep(hw - fu, hw + fu, abs(u - c));
}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  float rCls = floor(vRoad.x + 0.5);
  float rLanes = floor(vRoad.y + 0.5);
  float rFlags = floor(vRoad.z + 0.5);
  float rW = vRoad.w / 4.0;
  float u = vRUv.x;
  float v = vRUv.y;
  float fu = max(fwidth(u), 1e-3);
  vec3 asphalt = rCls < 1.5 ? vec3(0.052, 0.054, 0.058) : rCls < 4.5 ? vec3(0.066, 0.067, 0.07) : vec3(0.082, 0.082, 0.082);
  float grime = 0.85 + 0.3 * roadNoise(vRW * 0.12) * roadNoise(vRW * 0.9 + 7.0);
  vec3 rc = asphalt * grime;
  // soft darker tyre tracks / lighter shoulders
  float edgeT = smoothstep(rW * 0.5 - 0.9, rW * 0.5, abs(u));
  rc *= mix(1.0, 1.25, edgeT);
  // markings fade out once they get thinner than ~a pixel (no shimmering far away)
  float markFade = 1.0 - smoothstep(0.08, 0.3, fu);
  float mark = 0.0;
  vec3 markCol = vec3(0.62, 0.62, 0.6);
  bool oneway = mod(rFlags, 8.0) >= 4.0;
  if (rCls < 1.5 || rCls > 7.5 && rCls < 8.5) {
    // freeways / ramps: solid edge lines + dashed lane dividers
    float e = rW * 0.5 - 0.7;
    mark = max(roadLine(u, e, 0.09, fu), roadLine(u, -e, 0.09, fu));
    float nl = max(rLanes, oneway ? 3.0 : 4.0);
    float lw = (rW - 1.4) / nl;
    float dash = step(fract(v / 12.0), 0.28);
    for (int k = 1; k < 6; k++) {
      if (float(k) >= nl) break;
      float c = -rW * 0.5 + 0.7 + lw * float(k);
      if (!oneway && abs(c) < 0.5) {
        mark = max(mark, roadLine(u, c, 0.12, fu) * 0.9); // solid median line
      } else {
        mark = max(mark, roadLine(u, c, 0.075, fu) * dash);
      }
    }
  } else if (rCls < 3.5) {
    // arterials: double yellow centre on two-way roads, dashed lanes
    if (!oneway) {
      float y = max(roadLine(u, 0.16, 0.06, fu), roadLine(u, -0.16, 0.06, fu));
      rc = mix(rc, vec3(0.5, 0.36, 0.06), y * markFade);
    }
    float dash = step(fract(v / 9.0), 0.33);
    float e = rW * 0.25;
    mark = max(roadLine(u, e, 0.06, fu), roadLine(u, -e, 0.06, fu)) * dash * (oneway ? 0.0 : 1.0);
  }
  rc = mix(rc, markCol, mark * markFade * 0.85);
  diffuseColor.rgb = rc;
  // night: lit roads glow in pools under the poles (sodium orange, whiter on freeways)
  float lit = rCls < 1.5 ? 1.0 : rCls < 3.5 ? 0.75 : rCls < 5.5 ? 0.45 : rCls > 7.5 && rCls < 8.5 ? 0.9 : 0.12;
  float spacing = rCls < 1.5 ? 42.0 : 40.0;
  float pool = 0.55 + 0.45 * pow(0.5 + 0.5 * cos(6.2832 * v / spacing), 2.0);
  vec3 glowCol = rCls < 1.5 ? vec3(1.0, 0.62, 0.3) : vec3(1.0, 0.5, 0.17);
  vec3 rEmis = glowCol * lit * pool * uNight * 0.16;
`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
  totalEmissiveRadiance += rEmis;`,
      );
  };
  mat.customProgramCacheKey = () => 'city-road-v1';
  applyDepthBias(mat, 0.0015);
  return mat;
}
