// Glowing 3D checkpoint rings for missions: two InstancedMeshes (2 draw calls for all rings) — a
// solid core tube and a soft additive halo — with per-instance colour and alpha. Custom shader with
// the logarithmic-depth chunks (CONTRACTS.md); fog-free so the rings read as game markers even in
// Karl the Fog.
import * as THREE from 'three';
import { dirFromHeading } from '../core/geo.js';

const MAX = 16;

const VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute float aAlpha;
uniform float uGrow;
varying vec3 vColor;
varying float vAlpha;
varying vec3 vN;
varying vec3 vV;
void main() {
  vec3 p = position;
  // the halo tube is fattened in VIEW space so it stays visible from far away (>= ~2.5 px)
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
  vec3 n = normalize(normalMatrix * mat3(instanceMatrix) * normal);
  float minWorld = -mv.z * uGrow;
  mv.xyz += n * minWorld;
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
  vN = n;
  vV = normalize(-mv.xyz);
  #ifdef USE_INSTANCING_COLOR
    vColor = instanceColor;
  #else
    vColor = vec3(1.0);
  #endif
  vAlpha = aAlpha;
}`;

const FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uHalo;
varying vec3 vColor;
varying float vAlpha;
varying vec3 vN;
varying vec3 vV;
void main() {
  #include <logdepthbuf_fragment>
  float f = clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
  if (uHalo > 0.5) {
    float a = pow(f, 2.2) * 0.62 * vAlpha;
    gl_FragColor = vec4(vColor * 1.5, a);
  } else {
    // bright core with a hot centre line and darker silhouette edges (reads as a lit tube)
    vec3 c = mix(vColor * 0.55, vColor * 1.25 + 0.18, smoothstep(0.15, 0.95, f));
    gl_FragColor = vec4(c, vAlpha);
  }
  #include <colorspace_fragment>
}`;

function makeMaterial(halo) {
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: { uHalo: { value: halo ? 1 : 0 }, uGrow: { value: halo ? 0.0011 : 0.0004 } },
    transparent: true,
    depthWrite: !halo,
    blending: halo ? THREE.AdditiveBlending : THREE.NormalBlending,
    toneMapped: false,
    fog: false,
    side: THREE.FrontSide,
  });
}

export const RING_COLORS = Object.freeze({
  next: 0xff7438,
  upcoming: 0xbfe9ff,
  finish: 0xffc94d,
  hit: 0x43e08b,
  miss: 0xff4636,
});

/**
 * @param {THREE.Scene} scene
 * @returns {{group, set(rings, states), setStates(states), update(dt, t), clear(), dispose(), stats()}}
 */
export function createRings3D(scene) {
  const group = new THREE.Group();
  group.name = 'mission-rings';
  const coreGeo = new THREE.TorusGeometry(1, 0.055, 10, 96);
  const haloGeo = new THREE.TorusGeometry(1, 0.15, 12, 96);
  const alphaCore = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1);
  const alphaHalo = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1);
  alphaCore.setUsage(THREE.DynamicDrawUsage);
  alphaHalo.setUsage(THREE.DynamicDrawUsage);
  coreGeo.setAttribute('aAlpha', alphaCore);
  haloGeo.setAttribute('aAlpha', alphaHalo);
  const core = new THREE.InstancedMesh(coreGeo, makeMaterial(false), MAX);
  const halo = new THREE.InstancedMesh(haloGeo, makeMaterial(true), MAX);
  for (const m of [core, halo]) {
    m.count = 0;
    m.frustumCulled = false; // instances span kilometres; 2 cheap draw calls
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.renderOrder = 5;
  }
  halo.renderOrder = 6;
  core.setColorAt(0, new THREE.Color(1, 1, 1));
  halo.setColorAt(0, new THREE.Color(1, 1, 1));
  group.add(core, halo);
  group.visible = false;
  scene.add(group);

  let rings = [];
  let states = [];
  const anim = []; // per ring: { t: seconds since state change }
  const rots = []; // per ring: cached orientation (torus axis along the direction of travel)
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s3 = new THREE.Vector3();
  const p3 = new THREE.Vector3();
  const col = new THREE.Color();
  const yAxis = new THREE.Vector3(0, 1, 0);
  let time = 0;

  function write() {
    const n = Math.min(rings.length, MAX);
    core.count = n;
    halo.count = n;
    const nextIdx = states.indexOf('next');
    for (let i = 0; i < n; i++) {
      const r = rings[i];
      const st = states[i] ?? 'todo';
      const a = anim[i] ?? { t: 0 };
      let alpha = 1;
      let scale = r.radius;
      let hex = RING_COLORS.upcoming;
      if (st === 'next') {
        hex = i === rings.length - 1 ? RING_COLORS.finish : RING_COLORS.next;
        scale *= 1 + 0.035 * Math.sin(time * 4.2);
        alpha = 1;
      } else if (st === 'todo') {
        // the ring after the next one is clearer than the rest
        alpha = nextIdx >= 0 && i === nextIdx + 1 ? 0.75 : 0.42;
        if (i === rings.length - 1) hex = RING_COLORS.finish;
      } else if (st === 'hit' || st === 'miss') {
        const k = Math.min(1, a.t / 1.1);
        hex = st === 'hit' ? RING_COLORS.hit : RING_COLORS.miss;
        alpha = 1 - k;
        scale *= 1 + 0.35 * k;
      }
      p3.set(r.x, r.y, r.z);
      s3.set(scale, scale, scale);
      m4.compose(p3, rots[i] ?? q, s3);
      core.setMatrixAt(i, m4);
      halo.setMatrixAt(i, m4);
      col.setHex(hex);
      core.setColorAt(i, col);
      halo.setColorAt(i, col);
      alphaCore.array[i] = alpha;
      alphaHalo.array[i] = alpha * (st === 'next' ? 1 : 0.6);
    }
    core.instanceMatrix.needsUpdate = true;
    halo.instanceMatrix.needsUpdate = true;
    if (core.instanceColor) core.instanceColor.needsUpdate = true;
    if (halo.instanceColor) halo.instanceColor.needsUpdate = true;
    alphaCore.needsUpdate = true;
    alphaHalo.needsUpdate = true;
  }

  return {
    group,
    /** rings: [{x,y,z,radius,heading}], states: 'todo'|'next'|'hit'|'miss' per ring */
    set(newRings, newStates) {
      rings = newRings.slice(0, MAX);
      states = [...newStates];
      anim.length = 0;
      rots.length = 0;
      for (let i = 0; i < rings.length; i++) {
        anim.push({ t: 0 });
        const d = dirFromHeading(rings[i].heading ?? 0);
        // torus axis (local +Z) along the direction of travel
        rots.push(new THREE.Quaternion().setFromAxisAngle(yAxis, Math.atan2(d.x, d.z)));
      }
      group.visible = rings.length > 0;
      write();
    },
    setStates(newStates) {
      for (let i = 0; i < newStates.length; i++) {
        if (newStates[i] === states[i]) continue;
        if (anim[i]) anim[i].t = 0;
        else anim[i] = { t: 0 };
      }
      states = [...newStates];
      write();
    },
    update(dt) {
      if (!group.visible) return;
      time += dt;
      for (const a of anim) a.t += dt;
      write();
    },
    clear() {
      rings = [];
      states = [];
      group.visible = false;
      core.count = 0;
      halo.count = 0;
    },
    dispose() {
      scene.remove(group);
      coreGeo.dispose();
      haloGeo.dispose();
      core.material.dispose();
      halo.material.dispose();
      core.dispose?.();
      halo.dispose?.();
    },
    stats: () => ({ rings: rings.length, drawCalls: group.visible ? 2 : 0 }),
  };
}
