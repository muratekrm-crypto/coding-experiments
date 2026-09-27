// Exterior lights: one instanced billboard mesh for every glow (nav, strobe, beacon, landing,
// taxi, logo) = 1 draw call, plus exactly two real SpotLights (landing + taxi) whose count never
// changes (switching lights only changes intensity -> no shader recompiles).
//
// Glow intensities follow ARCHITECTURE §5 (linear HDR; strobes/beacons 20-60, bloom does the rest).
// Directional lights (nav sectors, landing lights) fade by viewing angle in the shader.

import * as THREE from 'three';

const VS = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 iPos;
attribute vec4 iCol;   // rgb * intensity, a = size (m)
attribute vec4 iDir;   // xyz dir (body), w = cos(half coverage) or -2 omni
uniform vec2 uRes;
uniform float uMinPx;
uniform float uPull;
varying vec2 vUv;
varying vec3 vCol;
void main() {
  vec4 wp = modelMatrix * vec4(iPos, 1.0);
  float k = 1.0;
  if (iDir.w > -1.5) {
    vec3 wd = normalize(mat3(modelMatrix) * iDir.xyz);
    float c = dot(normalize(cameraPosition - wp.xyz), wd);
    k = smoothstep(iDir.w - 0.12, iDir.w + 0.12, c);
  }
  vec4 mv = viewMatrix * wp;
  float dist = max(0.3, -mv.z);
  mv.xyz += normalize(-mv.xyz) * min(uPull, dist * 0.35);
  float size = iCol.a;
  float pxPerM = uRes.y * projectionMatrix[1][1] * 0.5 / dist;
  float sc = max(1.0, uMinPx / max(size * pxPerM, 1e-4));
  size *= sc;
  vCol = iCol.rgb * k / sqrt(sc);
  vUv = position.xy;
  mv.xy += position.xy * size;
  gl_Position = projectionMatrix * mv;
  if (k < 0.002 || dot(iCol.rgb, vec3(1.0)) < 1e-4) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
  #include <logdepthbuf_vertex>
}`;

const FS = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec2 vUv;
varying vec3 vCol;
void main() {
  #include <logdepthbuf_fragment>
  float r2 = dot(vUv, vUv);
  if (r2 > 1.0) discard;
  float f = (exp(-r2 * 38.0) + exp(-r2 * 7.0) * 0.16 + exp(-r2 * 2.2) * 0.035) * (1.0 - r2);
  gl_FragColor = vec4(vCol * f, 1.0);
}`;

// [intensity factor by day, size factor by day] (x -> full value at night)
const DAY = { nav: [0.5, 0.55], strobe: [0.65, 0.5], beacon: [0.6, 0.55], landing: [0.25, 0.5], taxi: [0.25, 0.5], logo: [0, 0.5] };

const COLORS = {
  red: [1.0, 0.07, 0.03], green: [0.08, 1.0, 0.3], white: [1.0, 0.93, 0.85], strobe: [0.92, 0.95, 1.0],
  beacon: [1.0, 0.09, 0.03], landing: [1.0, 0.94, 0.84], logo: [1.0, 0.95, 0.9],
};

/**
 * @param {object} engine
 * @param {Array<object>} specs [{kind, pos:[x,y,z], color:'red'|..., size, intensity, dir?:[x,y,z], cos?:number,
 *                        pattern?: {period, pulses:[[t0,w],...], phase}, bone?:THREE.Bone}]
 * @param {{spots?: Array<{kind, pos, dir, intensity, angle, penumbra, bone?}>}} opts
 */
export class LightRig {
  constructor(engine, specs, opts = {}) {
    this.engine = engine;
    this.specs = specs;
    const n = specs.length;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.aDir = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.aPos.setUsage(THREE.DynamicDrawUsage); this.aCol.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', this.aPos); g.setAttribute('iCol', this.aCol); g.setAttribute('iDir', this.aDir);
    g.instanceCount = n;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), opts.radius || 30);
    specs.forEach((s, i) => {
      this.aPos.setXYZ(i, s.pos[0], s.pos[1], s.pos[2]);
      if (s.dir) { const d = new THREE.Vector3(...s.dir).normalize(); this.aDir.setXYZW(i, d.x, d.y, d.z, s.cos ?? 0); }
      else this.aDir.setXYZW(i, 0, 0, 0, -2);
      s._local = new THREE.Vector3(...s.pos);
    });
    const res = engine?.sharedUniforms?.uResolution || { value: new THREE.Vector2(1280, 720) };
    this.material = new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: FS,
      uniforms: { uRes: res, uMinPx: { value: 3.0 }, uPull: { value: opts.pull ?? 0.35 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.name = 'light-glows';
    this.mesh.renderOrder = 10;
    this.mesh.frustumCulled = true;

    // real spot lights (always 2 -> stable light count)
    this.spots = [];
    const spotSpecs = opts.spots || [];
    for (let i = 0; i < 2; i++) {
      const s = spotSpecs[i] || { kind: 'none', pos: [0, 0, 0], dir: [0, 0, -1], intensity: 0 };
      const L = new THREE.SpotLight(0xfff1dd, 0, s.distance ?? 2500, (s.angle ?? 14) * Math.PI / 180, s.penumbra ?? 0.45, 2);
      L.castShadow = false;
      L.position.set(...s.pos);
      L.target.position.set(s.pos[0] + s.dir[0] * 10, s.pos[1] + s.dir[1] * 10, s.pos[2] + s.dir[2] * 10);
      const parent = s.bone || null;
      this.spots.push({ light: L, spec: s, parent });
    }
    this._tmp = new THREE.Vector3();
    this._m = new THREE.Matrix4();
  }

  /** Add glows + spots to `root` (the aircraft group). Spots parented to bones follow them. */
  attach(root) {
    root.add(this.mesh);
    for (const s of this.spots) {
      const p = s.parent || root;
      p.add(s.light); p.add(s.light.target);
      if (s.parent) {
        // convert body-space placement into the bone's rest-local space
        s.parent.updateWorldMatrix(true, false);
        root.updateWorldMatrix(true, false);
        this._m.copy(s.parent.matrixWorld).invert().multiply(root.matrixWorld);
        s.light.position.applyMatrix4(this._m);
        s.light.target.position.applyMatrix4(this._m);
      }
    }
  }

  /**
   * @param {object} state aircraft state (lights, gearPos)
   * @param {number} t seconds
   * @param {THREE.Object3D} root aircraft group (for bone-attached glows)
   */
  update(state, t, root) {
    const L = state?.lights || {};
    const night = this.engine?.env?.nightFactor ?? 0;
    const gear = state?.controls?.gearPos ?? 1;
    for (let i = 0; i < this.specs.length; i++) {
      const s = this.specs[i];
      let on = 0;
      switch (s.kind) {
        case 'nav': on = L.nav ? 1 : 0; break;
        case 'strobe': on = L.strobe ? pulse(t, s.pattern) : 0; break;
        case 'beacon': on = L.beacon ? pulse(t, s.pattern) : 0; break;
        case 'landing': on = L.landing ? (s.gearLight ? (gear > 0.98 ? 1 : 0) : 1) : 0; break;
        case 'taxi': on = L.taxi ? (s.gearLight ? (gear > 0.98 ? 1 : 0) : 1) : 0; break;
        case 'logo': on = L.nav && night > 0.2 ? 1 : 0; break;
        default: on = 0;
      }
      const c = COLORS[s.color] || COLORS.white;
      // daylight scaling (eye adaptation): lights read as small points by day, full glow at night
      const k = DAY[s.kind] || DAY.nav;
      const I = s.intensity * on * (k[0] + (1 - k[0]) * night);
      const size = s.size * (k[1] + (1 - k[1]) * night);
      this.aCol.setXYZW(i, c[0] * I, c[1] * I, c[2] * I, size);
      if (s.bone && root) {
        s.bone.updateWorldMatrix(true, false);
        this._m.copy(root.matrixWorld).invert().multiply(s.bone.matrixWorld);
        this._tmp.copy(s.boneLocal).applyMatrix4(this._m);
        this.aPos.setXYZ(i, this._tmp.x, this._tmp.y, this._tmp.z);
      }
    }
    this.aCol.needsUpdate = true;
    if (this.specs.some((s) => s.bone)) this.aPos.needsUpdate = true;
    for (const s of this.spots) {
      const k = s.spec.kind;
      let on = k === 'landing' ? L.landing : k === 'taxi' ? L.taxi : 0;
      if (s.spec.gearLight && gear < 0.98) on = 0;
      // Real landing lights barely register on a sunlit runway: fade the actual illumination in
      // only as the scene darkens (smoothstep on nightFactor), with a tiny daylight floor.
      const dusk = Math.min(1, Math.max(0, (night - 0.12) / 0.7));
      s.light.intensity = on ? s.spec.intensity * (0.004 + 0.996 * dusk * dusk * (3 - 2 * dusk)) : 0;
    }
  }

  /** Bind a glow to a bone (position given in body space at rest). */
  bindToBone(i, bone) {
    const s = this.specs[i];
    bone.updateWorldMatrix(true, false);
    s.bone = bone;
    s.boneLocal = new THREE.Vector3(...s.pos).applyMatrix4(new THREE.Matrix4().copy(bone.matrixWorld).invert());
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
    for (const s of this.spots) { s.light.removeFromParent(); s.light.target.removeFromParent(); s.light.dispose?.(); }
    this.mesh.removeFromParent();
  }
}

/** Flash envelope 0..1 for pattern {period, pulses:[[t0, width],...], phase}. */
export function pulse(t, p) {
  if (!p) return 1;
  const tt = ((t + (p.phase || 0)) % p.period + p.period) % p.period;
  let v = 0;
  for (const [t0, w] of p.pulses) {
    const d = tt - t0;
    if (d >= 0 && d < w * 3) v = Math.max(v, d < w ? 1 : Math.exp(-(d - w) / (w * 0.35)));
  }
  return v;
}
