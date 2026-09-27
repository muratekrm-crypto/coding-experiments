// Thin wires (suspender ropes, main cables at distance, antenna guys, crane stays).
//
// Each wire is a camera-facing ribbon expanded in the vertex shader to at least ~0.7 px; when the
// real radius is below that, the ribbon alpha is scaled by the coverage ratio ("phone-wire AA").
// Result: ropes stay visible, stable and correctly faint at any distance instead of aliasing.
// The fragment shader reconstructs a cylindrical normal so close-ups look round and lit (built on
// MeshStandardMaterial -> sun, IBL, fog-free linear output like everything else).
//
// Optional LED mode (The Bay Lights): emissive dots along the wire (aWire.x = distance along
// the rope in meters, aWire.y = rope index), animated in the shader.
import * as THREE from 'three';
import { enhance } from './materials.js';

/** Shared per-frame uniform: world size of one pixel at 1 m distance (2 tan(fov/2) / heightPx). */
export const wireUniforms = { uPixelAngle: { value: 0.001 }, uMinPx: { value: 1.0 } };

export class WireSet {
  constructor() { this.P = []; this.T = []; this.S = []; this.R = []; this.W = []; this.I = []; this.n = 0; }

  /** Polyline wire through points (Vector3[]), radius r (m). along0 = start distance, id = rope id. */
  addPolyline(pts, r, id = 0, along0 = 0) {
    const base = this.n; let along = along0;
    const t = new THREE.Vector3();
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      t.subVectors(b, a).normalize();
      if (i > 0) along += pts[i].distanceTo(pts[i - 1]);
      for (const side of [-1, 1]) {
        this.P.push(pts[i].x, pts[i].y, pts[i].z); this.T.push(t.x, t.y, t.z); this.S.push(side); this.R.push(r); this.W.push(along, id);
      }
      this.n += 2;
      if (i > 0) { const k = base + (i - 1) * 2; this.I.push(k, k + 1, k + 3, k, k + 3, k + 2); }
    }
  }

  /** Straight wire A->B (optionally subdivided so long ropes keep good per-vertex pixel sizing). */
  addSegment(A, B, r, id = 0, maxSeg = 60) {
    const L = A.distanceTo(B), n = Math.max(1, Math.ceil(L / maxSeg));
    const pts = []; for (let i = 0; i <= n; i++) pts.push(new THREE.Vector3().lerpVectors(A, B, i / n));
    this.addPolyline(pts, r, id, 0);
  }

  build() {
    if (!this.n) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.P), 3));
    g.setAttribute('aTangent', new THREE.BufferAttribute(new Float32Array(this.T), 3));
    g.setAttribute('aSide', new THREE.BufferAttribute(new Float32Array(this.S), 1));
    g.setAttribute('aRadius', new THREE.BufferAttribute(new Float32Array(this.R), 1));
    g.setAttribute('aWire', new THREE.BufferAttribute(new Float32Array(this.W), 2));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.P.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setIndex(this.n > 65535 ? new THREE.Uint32BufferAttribute(this.I, 1) : new THREE.Uint16BufferAttribute(this.I, 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    // ribbons expand in the vertex shader: pad the bounds a little
    g.boundingSphere.radius += 5; g.boundingBox.expandByScalar(5);
    return g;
  }
}

/**
 * Wire material. opts: { color (sRGB hex), rough, metal, led: {color:[r,g,b], intensity, facing:[x,z] | null}, glow: [r,g,b] night emissive }
 */
export function wireMaterial(opts = {}) {
  const m = new THREE.MeshStandardMaterial({
    color: new THREE.Color(opts.color ?? '#b24a36'), roughness: opts.rough ?? 0.55, metalness: opts.metal ?? 0.0,
    transparent: true, depthWrite: true, side: THREE.DoubleSide,
  });
  m.forceSinglePass = true;
  const led = opts.led;
  const uniforms = {
    uPixelAngle: wireUniforms.uPixelAngle, uMinPx: wireUniforms.uMinPx,
    uLedColor: { value: new THREE.Vector3(...(led?.color || [1, 1, 1])) },
    uLedI: { value: led?.intensity ?? 0 },
    uLedFacing: { value: new THREE.Vector2(...(led?.facing || [0, 0])) },
  };
  enhance(m, {
    key: 'wire' + (led ? 'L' : ''),
    macro: 0.0,
    emissiveNight: opts.glow || null,
    uniforms,
    vertexPars: `attribute vec3 aTangent; attribute float aSide; attribute float aRadius; attribute vec2 aWire;
uniform float uPixelAngle; uniform float uMinPx;
varying float vCover; varying float vAcross; varying vec3 vWS; varying vec3 vWV; varying vec2 vWire; varying float vPixR;`,
    // replace begin_vertex through a pre-pass on `transformed` (runs before project_vertex)
    vertexMain: '',
    fragPars: `varying float vCover; varying float vAcross; varying vec3 vWS; varying vec3 vWV; varying vec2 vWire; varying float vPixR;
uniform vec3 uLedColor; uniform float uLedI; uniform vec2 uLedFacing;
${led ? LED_GLSL : ''}`,
    // coverage-conserving alpha for pixel-expanded ribbons (mild perceptual boost), edge AA only for thick ones
    fragEnd: `{ float we = clamp((1.0 - abs(vAcross)) / max(fwidth(vAcross), 1e-4), 0.0, 1.0);
  diffuseColor.a *= min(1.0, pow(vCover, 0.7)) * mix(1.0, we, step(0.98, vCover)); }`,
    fragEmissive: led ? `{
  float lm = lmBayLights(vWire.x, vWire.y, uTime, vPixR);
  vec2 fdir = uLedFacing; float face = 1.0;
  if (dot(fdir, fdir) > 0.0) { vec3 vd = normalize(uCamPos - vLmW); face = mix(0.25, 1.0, smoothstep(-0.2, 0.35, dot(vd.xz, fdir))); }
  totalEmissiveRadiance += uLedColor * (uLedI * lm * face * uNight);
}` : '',
  });
  // Insert the ribbon expansion by patching begin_vertex / normal after enhance() set its hook.
  const hook = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    hook(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <begin_vertex>', `
vec3 wP = position;
vec3 wT = normalize(aTangent);
vec3 wV = cameraPosition - wP; float wDist = max(length(wV), 1e-3); wV /= wDist;
vec3 wS = cross(wT, wV); float wSl = length(wS);
wS = wSl > 1e-4 ? wS / wSl : normalize(cross(wT, vec3(0.31, 0.9, 0.3)));
float wPix = wDist * uPixelAngle * uMinPx;
float wR = max(aRadius, wPix);
vCover = aRadius / wR; vAcross = aSide; vWire = aWire; vPixR = wDist * uPixelAngle;
vec3 transformed = wP + wS * (aSide * wR);
vWS = normalize((viewMatrix * vec4(wS, 0.0)).xyz);
vWV = normalize((viewMatrix * vec4(wV, 0.0)).xyz);`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(cameraPosition - position);');
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
{ float wa = clamp(vAcross, -1.0, 1.0); normal = normalize(vWS * wa + vWV * sqrt(max(0.0, 1.0 - wa * wa))); }`);
  };
  return m;
}

// The Bay Lights: ~0.3 m LED pitch on each rope; slow sequences of waves, falling rain and
// twinkles, cross-faded every ~40 s. Coarse at distance (pixR > pitch) -> average brightness.
const LED_GLSL = /* glsl */ `
float lmBayLights(float along, float rope, float t, float pixR) {
  float pitch = 0.3048;
  float led = floor(along / pitch);
  float h = hash12(vec2(rope, led));
  // pattern A: broad waves drifting along the bridge
  float a = 0.5 + 0.5 * sin(rope * 0.21 - t * 0.9 + sin(t * 0.13 + rope * 0.013) * 3.0);
  a = pow(a, 3.0);
  // pattern B: rain - bright heads falling down each rope at random speeds
  float sp = 3.0 + 5.0 * hash12(vec2(rope, 7.0));
  float head = fract((t * sp - along) / 26.0 + hash12(vec2(rope, 3.0)));
  float b = pow(head, 10.0) + 0.04;
  // pattern C: slow twinkle field
  float c = smoothstep(0.82, 1.0, fract(h * 13.1 + t * (0.15 + 0.3 * h))) * 1.3 + 0.06;
  float cyc = t / 40.0; float ph = fract(cyc); float k = floor(mod(cyc, 3.0));
  float w0 = k == 0.0 ? a : (k == 1.0 ? b : c);
  float w1 = k == 0.0 ? b : (k == 1.0 ? c : a);
  float v = mix(w0, w1, smoothstep(0.85, 1.0, ph));
  // discrete dots when resolved, averaged when not
  float dotm = smoothstep(0.35, 0.0, abs(fract(along / pitch) - 0.5) - 0.2);
  float res = clamp(pixR / pitch, 0.0, 1.0);
  return v * mix(dotm * 1.6, 0.55, res);
}
`;
