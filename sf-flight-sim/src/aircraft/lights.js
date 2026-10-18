// Aircraft exterior lights: nav (red/green/white), strobes (double flash), red beacons, logo /
// landing light lens glows — all ONE Points draw call in the aircraft holder (body frame) — plus
// ONE shared, always-present SpotLight for the landing light (intensity 0 when off; adding or
// removing lights at runtime would recompile every material in the scene).
//
// Sprites are sized in screen pixels with a hard clamp, so they never become blobs up close, and
// are faint in daylight (strobes still pop).
import * as THREE from 'three';
import { ADDITIVE_FOG_FRAGMENT } from './glsl.js';

const TYPE = { nav: 0, strobe: 1, beacon: 2, landing: 3, logo: 4, formation: 5, taxi: 3 };

const VERT = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
attribute vec3 color;
attribute vec4 aInfo;   // type, phase, world size, directional (0/1)
attribute vec3 aDir;    // body-frame emission direction (directional lights)
uniform float uTime;
uniform float uOn;
uniform float uNight;
uniform float uScale;   // pixels per metre at 1 m distance
uniform float uMaxPx;
varying vec3 vColor;
varying float vI;
float strobe(float t, float phase) {
  float c = mod(t + phase, 1.2);
  return step(c, 0.05) + step(0.14, c) * step(c, 0.19);
}
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  float type = aInfo.x;
  float I = 1.0;
  float day = 1.0 - uNight;
  float sizeM = aInfo.z * mix(1.0, 1.7, uNight);
  if (type < 0.5) { I = mix(1.0, 0.32, day); }                       // nav: steady
  else if (type < 1.5) { I = strobe(uTime, aInfo.y) * 1.6; sizeM *= mix(1.15, 1.6, uNight); } // strobe: double flash
  else if (type < 2.5) { float b = 0.5 + 0.5 * sin((uTime + aInfo.y) * 6.2832 * 0.95); I = pow(b, 6.0) * mix(1.3, 0.75, day); }
  else if (type < 3.5) { I = mix(1.4, 0.55, day); }                     // landing / taxi lens
  else if (type < 4.5) { I = mix(0.8, 0.0, day); }                      // logo
  else { I = mix(0.7, 0.12, day); }                                     // formation strips
  // directional lights only glow towards the viewer when he is in their beam
  if (aInfo.w > 0.5) {
    vec3 dirV = normalize((modelViewMatrix * vec4(aDir, 0.0)).xyz);
    vec3 toEye = normalize(-mvPosition.xyz);
    float c = dot(dirV, toEye);
    I *= type > 2.5 && type < 3.5 ? pow(max(c, 0.0), 6.0) : smoothstep(-0.25, 0.2, c);
  }
  I *= uOn;
  float dist = max(-mvPosition.z, 0.1);
  float px = sizeM * uScale / dist;
  // a minimum size keeps distant lights visible; the max keeps close-ups from turning into blobs
  float minPx = mix(1.4, 2.4, uNight);
  vI = I * clamp(px / minPx, 0.25, 1.0);
  gl_PointSize = clamp(px, minPx, uMaxPx * (type > 0.5 && type < 1.5 ? mix(1.1, 1.5, uNight) : 1.0));
  gl_Position = projectionMatrix * mvPosition;
  if (I < 0.003) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
  vColor = color;
}
`;

const FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
uniform float uNight;
varying vec3 vColor;
varying float vI;
void main() {
  #include <logdepthbuf_fragment>
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  float core = exp(-r2 * 9.0);
  float halo = exp(-r2 * 2.6) * mix(0.18, 0.45, uNight); // a soft glow only in the dark
  vec3 col = vColor * (halo + core * 2.0) + vec3(core * 0.7);
  gl_FragColor = vec4(col * vI, 1.0);
  ${ADDITIVE_FOG_FRAGMENT}
}
`;

/**
 * Creates the light rig.
 * @param {object} ctx engine context (scene, env)
 */
export function createLights(ctx) {
  const spot = new THREE.SpotLight(0xfff2dd, 0, 0, THREE.MathUtils.degToRad(13), 0.55, 2);
  spot.name = 'aircraft-landing-light';
  spot.castShadow = false;
  const target = new THREE.Object3D();
  target.name = 'aircraft-landing-light-target';
  spot.target = target;
  ctx.scene.add(spot, target);

  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    ...(ctx.env?.fogUniforms ?? {}),
    uTime: { value: 0 },
    uOn: { value: 1 },
    uNight: { value: 0 },
    uScale: { value: 500 },
    uMaxPx: { value: 22 },
  };
  const material = new THREE.ShaderMaterial({
    name: 'aircraft-lights',
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: true,
    defines: { ENV_FOG_ADDITIVE: '' },
  });
  let points = null;
  let landing = null; // { pos: Vector3, dir: Vector3 } body frame
  let time = 0;
  const _p = new THREE.Vector3();
  const _d = new THREE.Vector3();

  return {
    spot,
    material,
    get points() {
      return points;
    },
    /** Rebuilds the sprite set for a model (lights in BODY frame), parented to the holder. */
    setModel(model, holder) {
      if (points) {
        points.removeFromParent();
        points.geometry.dispose();
        points = null;
      }
      const defs = model?.lights ?? [];
      const pos = [];
      const col = [];
      const info = [];
      const dir = [];
      const c = new THREE.Color();
      landing = null;
      const r = model?.info?.radius ?? 8;
      defs.forEach((l, i) => {
        if (l.type === 'landing' && !landing) landing = { pos: new THREE.Vector3(...l.pos), dir: new THREE.Vector3(...(l.dir ?? [0, -0.05, -1])).normalize() };
        c.set(l.color ?? 0xffffff);
        pos.push(...l.pos);
        col.push(c.r, c.g, c.b);
        const size = l.size ?? (l.type === 'strobe' ? 0.5 : l.type === 'landing' ? 0.7 : l.type === 'formation' ? 0.35 : 0.32) * Math.min(1.6, Math.max(0.8, r / 8));
        info.push(TYPE[l.type] ?? 0, l.phase ?? (l.type === 'beacon' ? i * 0.37 : l.type === 'strobe' ? (l.pos[0] < 0 ? 0 : 0.02) : 0), size, l.dir ? 1 : 0);
        dir.push(...(l.dir ?? [0, 0, -1]));
      });
      if (!pos.length) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute('aInfo', new THREE.Float32BufferAttribute(info, 4));
      g.setAttribute('aDir', new THREE.Float32BufferAttribute(dir, 3));
      g.computeBoundingSphere();
      g.boundingSphere.radius += 2;
      points = new THREE.Points(g, material);
      points.name = 'aircraft-light-sprites';
      points.renderOrder = 12;
      holder.add(points);
    },
    /**
     * @param {number} dt visual dt
     * @param {object} vs visual state (lightsOn, gearPosition, onGround)
     * @param {THREE.Object3D} holder aircraft holder (world transform up to date)
     * @param {boolean} visible false hides everything (e.g. destroyed aircraft)
     */
    update(dt, vs, holder, visible = true) {
      time += dt;
      const env = ctx.env;
      const night = env?.nightFactor ?? 0;
      const on = visible && vs?.lightsOn !== false;
      uniforms.uTime.value = time;
      uniforms.uOn.value = visible ? 1 : 0;
      uniforms.uNight.value = night;
      const cam = ctx.camera;
      const h = ctx.renderer?.domElement?.height || 540;
      uniforms.uScale.value = h / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
      uniforms.uMaxPx.value = Math.max(10, h / 40);
      if (points) points.visible = visible;
      // the landing light: on with the lights switch while the gear is down (or on the ground)
      if (landing && on && (vs.gearPosition ?? 1) > 0.9) {
        holder.updateMatrixWorld();
        _p.copy(landing.pos).applyMatrix4(holder.matrixWorld);
        _d.copy(landing.dir).transformDirection(holder.matrixWorld);
        spot.position.copy(_p);
        spot.target.position.copy(_p).addScaledVector(_d, 60);
        spot.target.updateMatrixWorld();
        spot.intensity = (60 + 9000 * night * night) * Math.min(1.6, Math.max(0.6, (ctx.aircraftVisual?.info?.radius ?? 8) / 10));
      } else {
        spot.intensity = 0;
      }
      // the lights switch also drives the steady lights; strobes/beacon follow it too
      uniforms.uOn.value = on ? 1 : 0;
    },
    dispose() {
      points?.removeFromParent();
      points?.geometry.dispose();
      material.dispose();
      spot.removeFromParent();
      target.removeFromParent();
    },
  };
}
