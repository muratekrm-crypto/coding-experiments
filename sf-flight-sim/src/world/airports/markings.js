// Taxiway / apron paint as ribbons (one draw per airfield): yellow taxiway centrelines, double edge
// lines, runway holding-position markings (2 solid + 2 dashed bars), gate lead-in lines and stop
// bars. The ribbons widen in the vertex shader to at least ~1.5 px and the fragment shader box-filters
// the stripe pattern across that width, so thin 15 cm lines keep their average brightness far away
// instead of shimmering or vanishing, and stay crisp up close.
import * as THREE from 'three';
import { applyDepthBias } from '../../core/depth.js';

/** Paint patterns (attribute aPat.x). */
const PAT = { solid: 0, double: 1, hold: 2, dashed: 3 };
const COLORS = { yellow: 0, white: 1, red: 2 };

class RibbonBuilder {
  constructor(y) {
    this.y = y;
    this.pos = [];
    this.nrm = [];
    this.att = []; // side, along, halfWidth(visual), pattern
    this.col = [];
    this.idx = [];
  }

  /** Polyline ribbon (flat [x,z,…]); normal = miter of the segment normals. */
  polyline(pts, halfWidth, pattern, color) {
    const n = pts.length / 2;
    if (n < 2) return;
    const base = this.pos.length / 3;
    let along = 0;
    for (let i = 0; i < n; i++) {
      const x = pts[2 * i];
      const z = pts[2 * i + 1];
      if (i > 0) along += Math.hypot(x - pts[2 * i - 2], z - pts[2 * i - 1]);
      // segment directions around the vertex
      const pi = Math.max(i - 1, 0);
      const ni = Math.min(i + 1, n - 1);
      let d0x = x - pts[2 * pi];
      let d0z = z - pts[2 * pi + 1];
      let d1x = pts[2 * ni] - x;
      let d1z = pts[2 * ni + 1] - z;
      const l0 = Math.hypot(d0x, d0z) || 1;
      const l1 = Math.hypot(d1x, d1z) || 1;
      d0x /= l0;
      d0z /= l0;
      d1x /= l1;
      d1z /= l1;
      if (i === 0) {
        d0x = d1x;
        d0z = d1z;
      }
      if (i === n - 1) {
        d1x = d0x;
        d1z = d0z;
      }
      // left normals (x east, z south): left of (dx, dz) is (dz, -dx)
      let mx = d0z + d1z;
      let mz = -d0x - d1x;
      const ml = Math.hypot(mx, mz) || 1;
      mx /= ml;
      mz /= ml;
      const cosHalf = Math.max(mx * d1z + mz * -d1x, 0.35);
      for (const side of [-1, 1]) {
        this.pos.push(x, this.y, z);
        this.nrm.push(mx / cosHalf, 0, mz / cosHalf);
        this.att.push(side, along, halfWidth, pattern);
        this.col.push(color);
      }
      if (i > 0) {
        const a = base + (i - 1) * 2;
        this.idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
  }

  /** Straight bar from (ax, az) to (bx, bz). */
  bar(ax, az, bx, bz, halfWidth, pattern, color) {
    this.polyline([ax, az, bx, bz], halfWidth, pattern, color);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('aOff', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('aRib', new THREE.Float32BufferAttribute(this.att, 4));
    g.setAttribute('aCol', new THREE.Float32BufferAttribute(this.col, 1));
    const n = new Float32Array(this.pos.length);
    for (let i = 1; i < n.length; i += 3) n[i] = 1;
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    g.setIndex(this.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    return g;
  }
}

/** Ribbon geometry of all taxi / apron paint of one airfield. */
export function buildMarkingsGeometry(field) {
  const d = field.data;
  const rb = new RibbonBuilder(field.elevation + 0.012);
  for (const t of d.taxiPaint ?? []) rb.polyline(t.pts, 0.08, PAT.solid, COLORS.yellow);
  for (const e of d.edgeLines ?? []) rb.polyline(e, 0.23, PAT.double, COLORS.yellow);
  for (const l of d.leadIn ?? []) rb.polyline(l, 0.08, PAT.solid, COLORS.yellow);
  // holding positions: bars across the taxiway, solid side toward the taxiway, dashed toward the runway
  for (const h of d.holds ?? []) {
    const px = -h.dz;
    const pz = h.dx;
    const half = h.w / 2 + 0.5;
    rb.polyline([h.x - px * half, h.z - pz * half, h.x + px * half, h.z + pz * half], 1.05, PAT.hold, COLORS.yellow);
  }
  // stand stop bars at the nose position (yellow) for every stand
  for (const s of field.stands) {
    const lx = s.left.x;
    const lz = s.left.z;
    rb.bar(s.nose.x - lx * 2.4, s.nose.z - lz * 2.4, s.nose.x + lx * 2.4, s.nose.z + lz * 2.4, 0.15, PAT.solid, COLORS.yellow);
    // red equipment-restraint line across the bridge zone, white service-road style dash beyond
    const ex = s.facade.x + s.normal.x * 4.5;
    const ez = s.facade.z + s.normal.z * 4.5;
    rb.bar(ex - lx * 14, ez - lz * 14, ex + lx * 14, ez + lz * 14, 0.1, PAT.solid, COLORS.red);
  }
  return rb.geometry();
}

const VERT_PARS = /* glsl */ `
attribute vec3 aOff;
attribute vec4 aRib;
attribute float aCol;
uniform float uPxWorld; // metres per pixel at 1 m distance
varying vec2 vRib;      // across (m), along (m)
flat varying vec2 vInfo; // halfWidth, pattern
flat varying float vCol;
`;
const VERT_MAIN = /* glsl */ `
{
  float hw = aRib.z;
  float dist = length((modelViewMatrix * vec4(transformed, 1.0)).xyz);
  float ext = max(hw + 0.06, hw + 1.6 * uPxWorld * dist);
  transformed += aOff * aRib.x * ext;
  vRib = vec2(aRib.x * ext, aRib.y);
  vInfo = vec2(hw, aRib.w);
  vCol = aCol;
}
`;
const FRAG_PARS = /* glsl */ `
varying vec2 vRib;
flat varying vec2 vInfo;
flat varying float vCol;
uniform float uNight;
float rcov(float x, float a, float b, float w) { w = max(w, 1e-4); return clamp((min(x + 0.5 * w, b) - max(x - 0.5 * w, a)) / w, 0.0, 1.0); }
float rdashI(float x, float p, float on) { return floor(x / p) * on + min(mod(x, p), on); }
float rdash(float x, float p, float on, float w) { w = max(w, 1e-4); return clamp((rdashI(x + 0.5 * w, p, on) - rdashI(x - 0.5 * w, p, on)) / w, 0.0, 1.0); }
float rh(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
`;
const FRAG_MAIN = /* glsl */ `
{
  float a = vRib.x;
  float s = vRib.y;
  float fa = fwidth(a) * 1.1;
  float fs = fwidth(s) * 1.1;
  float hw = vInfo.x;
  float pat = vInfo.y;
  float cov;
  if (pat < 0.5) {
    cov = rcov(a, -hw, hw, fa);
  } else if (pat < 1.5) {
    cov = rcov(a, -hw, -hw + 0.15, fa) + rcov(a, hw - 0.15, hw, fa);
  } else if (pat < 2.5) {
    // 4 bars 0.3 m wide, 0.3 m apart: taxiway side (a < 0) solid, runway side dashed 0.91/0.91
    float solid = rcov(a, -1.05, -0.75, fa) + rcov(a, -0.45, -0.15, fa);
    float dashed = (rcov(a, 0.15, 0.45, fa) + rcov(a, 0.75, 1.05, fa)) * rdash(s + 0.3, 1.83, 0.91, fs);
    cov = solid + dashed;
  } else {
    cov = rcov(a, -hw, hw, fa) * rdash(s, 3.0, 1.5, fs);
  }
  float wear = 0.8 + 0.2 * rh(floor(vec2(s * 2.0, a * 3.0)));
  vec3 paint = vCol < 0.5 ? vec3(0.78, 0.52, 0.06) : (vCol < 1.5 ? vec3(0.85, 0.85, 0.82) : vec3(0.62, 0.05, 0.04));
  diffuseColor.rgb = paint * wear;
  diffuseColor.a = clamp(cov, 0.0, 1.0);
  if (diffuseColor.a < 0.004) discard;
}
`;

export function createMarkingsMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, metalness: 0, transparent: true, depthWrite: false });
  const uniforms = { uPxWorld: { value: 0.002 }, uNight: { value: 0 } };
  m.userData.uniforms = uniforms;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_MAIN}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${FRAG_MAIN}`);
  };
  m.customProgramCacheKey = () => 'airport-markings-v1';
  applyDepthBias(m, 0.00025);
  return m;
}
