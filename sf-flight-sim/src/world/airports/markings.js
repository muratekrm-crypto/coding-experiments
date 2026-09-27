// Taxiway / apron paint as thin ribbons draped 2 cm above the pavement (one draw call per airport):
// yellow centerlines with black contrast borders, double yellow edge lines, runway holding position
// markings (2 solid + 2 dashed), gate lead-in lines and stop bars. The vertex shader widens each
// ribbon to at least ~1.5 px so thin lines never break up at distance; the fragment shader computes
// the box-filtered paint coverage (alpha). Depth bias via applyDepthBias (log depth buffer).
import * as THREE from 'three';
import { applyDepthBias } from '../../core/depth.js';
import { COVERAGE_GLSL, NOISE_GLSL } from './glsl.js';
import { runwayUV } from './layout.js';

export const STYLE = Object.freeze({ CENTER: 0, EDGE: 1, HOLD: 2, LEADIN: 3, STOPBAR: 4, ENHANCED: 5 });
const HALF = { 0: 0.32, 1: 0.32, 2: 1.25, 3: 0.3, 4: 0.5, 5: 0.45 };

/** Ribbon builder: flat arrays for position / aSide (nx, nz, side, halfWidth) / aLine (along, style, len, 0). */
class Ribbons {
  constructor(y) {
    this.y = y;
    this.pos = [];
    this.side = [];
    this.line = [];
    this.idx = [];
  }
  /** Polyline [x, z, …] with miter normals. */
  polyline(pts, style) {
    const n = pts.length >> 1;
    if (n < 2) return;
    const base = this.pos.length / 3;
    let along = 0;
    let total = 0;
    for (let i = 1; i < n; i++) total += Math.hypot(pts[2 * i] - pts[2 * i - 2], pts[2 * i + 1] - pts[2 * i - 1]);
    for (let i = 0; i < n; i++) {
      const x = pts[2 * i];
      const z = pts[2 * i + 1];
      if (i > 0) along += Math.hypot(x - pts[2 * i - 2], z - pts[2 * i - 1]);
      // average of adjacent segment normals (miter, clamped)
      let nx = 0;
      let nz = 0;
      if (i > 0) {
        const dx = x - pts[2 * i - 2];
        const dz = z - pts[2 * i - 1];
        const l = Math.hypot(dx, dz) || 1;
        nx += -dz / l;
        nz += dx / l;
      }
      if (i < n - 1) {
        const dx = pts[2 * i + 2] - x;
        const dz = pts[2 * i + 3] - z;
        const l = Math.hypot(dx, dz) || 1;
        nx += -dz / l;
        nz += dx / l;
      }
      const nl = Math.hypot(nx, nz) || 1;
      nx /= nl;
      nz /= nl;
      for (const s of [-1, 1]) {
        this.pos.push(x, this.y, z);
        this.side.push(nx, nz, s, HALF[style]);
        this.line.push(along, style, total, 0);
      }
    }
    for (let i = 0; i < n - 1; i++) {
      const a = base + 2 * i;
      this.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  /** Straight bar from (x0,z0) to (x1,z1), expanded along its normal. */
  bar(x0, z0, x1, z1, style) {
    this.polyline([x0, z0, x1, z1], style);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('aSide', new THREE.Float32BufferAttribute(this.side, 4));
    g.setAttribute('aLine', new THREE.Float32BufferAttribute(this.line, 4));
    const normals = new Float32Array(this.pos.length);
    for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
    g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

/** Removes the parts of a polyline that run over runway pavement (runway markings win). */
function splitOffRunways(layout, pts, margin = 1.5) {
  const out = [];
  let cur = [];
  const t = {};
  const onRunway = (x, z) =>
    layout.runways.some((r) => {
      runwayUV(r, x, z, t);
      return t.u > -r.padA - margin && t.u < r.length + r.padB + margin && Math.abs(t.v) < r.width / 2 + margin;
    });
  for (let i = 0; i < pts.length; i += 2) {
    if (onRunway(pts[i], pts[i + 1])) {
      if (cur.length >= 4) out.push(cur);
      cur = [];
    } else cur.push(pts[i], pts[i + 1]);
  }
  if (cur.length >= 4) out.push(cur);
  return out;
}

/** Builds the ribbon geometry of one airport. */
export function buildMarkingsGeometry(layout) {
  const R = new Ribbons(layout.elevation + 0.02);
  for (const c of layout.centerlines) {
    for (const piece of splitOffRunways(layout, c.pts)) R.polyline(piece, STYLE.CENTER);
  }
  for (const e of layout.edges) for (const piece of splitOffRunways(layout, e, 3)) R.polyline(piece, STYLE.EDGE);
  for (const e of layout.apronEdges) for (const piece of splitOffRunways(layout, e, 3)) R.polyline(piece, STYLE.EDGE);
  // runway holding positions: bar across the taxiway, perpendicular to the taxiway centerline.
  // The ribbon's "right" normal points toward the runway -> dashed lines on the runway side.
  for (const h of layout.holds) {
    const hw = h.w / 2 + 0.5;
    // bar direction = right of the runway-ward taxiway direction: (-dz, dx); normal of bar (x0->x1) is
    // (-(z1-z0), x1-x0)/len which for x1-x0 = -dz*.. must equal (dx, dz) -> go from +right to -right
    const rx = -h.dz;
    const rz = h.dx;
    R.bar(h.x + rx * hw, h.z + rz * hw, h.x - rx * hw, h.z - rz * hw, STYLE.HOLD);
    // enhanced taxiway centerline: dashed lines either side for 150 ft before the holding position
    if (h.enh?.length >= 2) R.polyline(h.enh.flat(), STYLE.ENHANCED);
  }
  // gate lead-in lines (stand centerline, clipped to the ramp) and stop bars at the nose position
  for (const l of layout.leadins) R.polyline(l, STYLE.LEADIN);
  for (const s of layout.stands) {
    const hdg = (s.heading * Math.PI) / 180;
    const dx = Math.sin(hdg);
    const dz = -Math.cos(hdg);
    const noseX = s.x + (dx * s.length) / 2;
    const noseZ = s.z + (dz * s.length) / 2;
    R.bar(noseX - dz * 3, noseZ + dx * 3, noseX + dz * 3, noseZ - dx * 3, STYLE.STOPBAR);
  }
  return R.geometry();
}

const RIBBON_VERT_PARS = /* glsl */ `
attribute vec4 aSide;
attribute vec4 aLine;
uniform float uProjScale;
varying vec3 vLine; // along (m), across (m), style
`;

const RIBBON_VERT = /* glsl */ `
{
  vec4 wpos = modelMatrix * vec4(transformed, 1.0);
  float d = length(cameraPosition - wpos.xyz);
  // never thinner than ~1.6 px so lines stay continuous at distance (paint coverage fades instead)
  float hw = max(aSide.w, 1.6 * d / uProjScale);
  transformed.x += aSide.x * aSide.z * hw;
  transformed.z += aSide.y * aSide.z * hw;
  vLine = vec3(aLine.x, aSide.z * hw, aLine.y);
}
`;

const RIBBON_FRAG = /* glsl */ `
varying vec3 vLine;
${COVERAGE_GLSL}
${NOISE_GLSL}
`;

const RIBBON_PAINT = /* glsl */ `
float along = vLine.x;
float a = vLine.y;
int style = int(vLine.z + 0.5);
float fa = max(fwidth(a), 1e-4);
float fl = max(fwidth(along), 1e-4);
float yel = 0.0;
float blk = 0.0;
if (style == 0) {            // centerline 6 in yellow + black borders
  yel = boxCov(a, -0.076, 0.076, fa);
  blk = boxCov(a, -0.23, 0.23, fa) * 0.7;
} else if (style == 1) {     // edge: two 6 in lines 6 in apart
  yel = max(boxCov(a, -0.228, -0.076, fa), boxCov(a, 0.076, 0.228, fa));
  blk = boxCov(a, -0.3, 0.3, fa) * 0.5;
} else if (style == 2) {     // holding position: 2 solid (taxiway side) + 2 dashed (runway side), 12 in
  float solid = max(boxCov(a, -1.05, -0.75, fa), boxCov(a, -0.45, -0.15, fa));
  float dash = max(boxCov(a, 0.15, 0.45, fa), boxCov(a, 0.75, 1.05, fa)) * periodicCov(along, 1.83, 0.91, fl);
  yel = max(solid, dash);
  blk = boxCov(a, -1.2, 1.2, fa) * 0.65;
} else if (style == 5) {     // enhanced centerline dashes (9 ft dashes, 3 ft gaps) beside the centerline
  float dash = periodicCov(along, 3.66, 2.74, fl);
  yel = max(boxCov(a, -0.38, -0.23, fa), boxCov(a, 0.23, 0.38, fa)) * dash;
  blk = max(boxCov(a, -0.45, -0.16, fa), boxCov(a, 0.16, 0.45, fa)) * dash * 0.6;
} else if (style == 3) {     // lead-in line
  yel = boxCov(a, -0.076, 0.076, fa);
  blk = boxCov(a, -0.2, 0.2, fa) * 0.6;
} else {                     // stop bar
  yel = boxCov(a, -0.15, 0.15, fa);
  blk = boxCov(a, -0.3, 0.3, fa) * 0.6;
}
float wear = 0.75 + 0.25 * vnoise(vec2(along * 0.7, a * 3.0));
yel *= wear;
float alpha = max(yel, blk);
if (alpha < 0.003) discard;
vec3 paintCol = mix(vec3(0.018), vec3(0.62, 0.42, 0.035), yel / max(alpha, 1e-4));
diffuseColor = vec4(paintCol, alpha * opacity);
`;

/** Marking ribbons mesh for one airport. */
export function createMarkings(ctx, layout, lightUniforms) {
  const geometry = buildMarkingsGeometry(layout);
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.75,
    metalness: 0,
    transparent: true,
    depthWrite: false,
  });
  material.name = `airport-markings-${layout.code}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uProjScale = lightUniforms.uProjScale; // shared by reference, updated per frame
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${RIBBON_VERT_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${RIBBON_VERT}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${RIBBON_FRAG}`)
      .replace('#include <map_fragment>', RIBBON_PAINT);
  };
  material.customProgramCacheKey = () => 'airport-markings-v1';
  applyDepthBias(material, 0.0006);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = `markings-${layout.code}`;
  mesh.renderOrder = 2;
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  return mesh;
}

