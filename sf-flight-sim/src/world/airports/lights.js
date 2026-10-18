// Airfield light renderer: every light of SFO + OAK as ONE instanced draw (camera-facing quads).
//
// Each light is a tiny physical lamp (its projected size, capped) plus a fixed-pixel glare halo —
// so lights read as crisp points far away, never become blobs up close, and are subtle by day
// (ctx.env.nightFactor). Directional fixtures fade outside their beam; PAPI colour is chosen per
// light from the VIEWER's elevation angle; the ALSF-2 "rabbit" flashers fire in sequence toward
// the threshold twice a second; the rotating beacon sweeps white/green; wig-wags and obstacle
// lights blink. Lights fade with the visibility at the camera (fog) — additive, so fog never glows.
import * as THREE from 'three';
import { STRIDE } from './layout.js';

const VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 iA; // pos.xyz, size
attribute vec4 iB; // rgb, intensity
attribute vec4 iC; // dir.xz, cosIn, cosOut
attribute vec4 iD; // type, extra, dayScale, minPx
uniform float uTime;
uniform float uNight;
uniform float uPxScale;   // viewport height / (2 tan(fov/2))
uniform float uVisibility;
uniform float uMaxCorePx;
varying vec3 vColor;
varying vec2 vUv;
varying float vCore;     // core radius / quad radius
void main() {
  vec3 p = iA.xyz;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float dist = length(mv.xyz);
  vec3 toCam = cameraPosition - p;
  float type = iD.x;
  float extra = iD.y;
  float bright = iB.w * mix(iD.z, 1.0, uNight);
  // directional beam (horizontal)
  vec2 hd = toCam.xz;
  float hl = length(hd);
  if (dot(iC.xy, iC.xy) > 0.01 && hl > 0.01) {
    float ca = dot(hd / hl, normalize(iC.xy));
    bright *= smoothstep(iC.w, iC.z, ca);
  }
  vec3 col = iB.rgb;
  if (type > 1.5 && type < 2.5) {
    // PAPI: white above the unit's setting, red below (≈ 3 arc-minute pink transition)
    float elev = degrees(atan(toCam.y, max(hl, 0.01)));
    float w = smoothstep(extra - 0.025, extra + 0.025, elev);
    col = mix(vec3(1.0, 0.03, 0.012) * 0.6, vec3(1.0, 0.93, 0.8), w);
  } else if (type > 0.5 && type < 1.5) {
    // sequenced flashers: whole sequence twice a second, farthest first
    float t = fract(uTime * 2.0);
    float k = t - extra * 0.62;
    bright *= smoothstep(0.0, 0.004, k) * (1.0 - smoothstep(0.03, 0.06, k));
  } else if (type > 2.5 && type < 3.5) {
    // rotating beacon: 12 rpm, two lamps 180° apart
    float az = atan(toCam.x, -toCam.z);
    float beam = uTime * 1.2566 + extra * 6.2832;
    float c = cos(az - beam);
    bright *= pow(max(c, 0.0), 60.0) * 1.6 + 0.04;
  } else if (type > 3.5 && type < 4.5) {
    // blinking (wig-wags, obstacle lights)
    bright *= step(0.5, fract(uTime * 0.9 + extra)) * 0.95 + 0.05;
  }
  // taxiway lights: low-intensity fixtures — beyond ~1.5 km they drop to dim points with no glare,
  // so seen from final the runway edge / approach lights stay dominant (no cyan wash)
  float taxiFar = (type > 5.5 && type < 6.5) ? smoothstep(1500.0, 5500.0, dist) : 0.0;
  bright *= 1.0 - 0.75 * taxiFar;
  // visibility extinction (Koschmieder) and a gentle distance fade for tiny fixtures
  bright *= exp(-3.0 * dist / max(uVisibility, 50.0));
  // sizes in pixels
  float corePx = clamp(iA.w * uPxScale / max(dist, 0.1), 0.0, uMaxCorePx);
  float minPx = iD.w;
  // sub-pixel lamps keep their energy: shrink to minPx but dim by the lost area
  float energy = 1.0;
  if (corePx < minPx * 0.5) energy = sqrt(max(corePx / (minPx * 0.5), 0.0));
  corePx = max(corePx, minPx * 0.5);
  float haloPx = mix(1.3, 3.4, uNight) * clamp(sqrt(bright), 0.5, 1.5) * mix(0.55, 1.0, energy) * (1.0 - 0.8 * taxiFar);
  float R = corePx + haloPx;
  vCore = corePx / R;
  vColor = col * bright * energy;
  vUv = position.xy;
  gl_Position = projectionMatrix * mv;
  if (bright < 0.002) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); return; }
  // pixel offset in clip space
  // pixel radius R -> clip space: NDC offset = 2R / viewport = R * P[i][i] / uPxScale
  gl_Position.xy += position.xy * R * vec2(projectionMatrix[0][0], projectionMatrix[1][1]) / uPxScale * gl_Position.w;
  #include <logdepthbuf_vertex>
}
`;

const FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vColor;
varying vec2 vUv;
varying float vCore;
void main() {
  #include <logdepthbuf_fragment>
  float r = length(vUv);
  if (r > 1.0) discard;
  float core = 1.0 - smoothstep(vCore * 0.75, vCore, r);
  float halo = exp(-6.0 * max(r - vCore, 0.0) / max(1.0 - vCore, 0.05));
  halo *= 1.0 - smoothstep(0.85, 1.0, r);
  vec3 c = vColor * (core * 1.15 + halo * 0.32);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/**
 * @param {Float32Array} packed STRIDE floats per light (layout.js)
 * @returns {{ mesh: THREE.Mesh, update(ctx): void, dispose(): void }}
 */
export function createLightsMesh(packed) {
  const count = packed.length / STRIDE;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const ib = new THREE.InstancedInterleavedBuffer(packed, STRIDE, 1);
  g.setAttribute('iA', new THREE.InterleavedBufferAttribute(ib, 4, 0));
  g.setAttribute('iB', new THREE.InterleavedBufferAttribute(ib, 4, 4));
  g.setAttribute('iC', new THREE.InterleavedBufferAttribute(ib, 4, 8));
  g.setAttribute('iD', new THREE.InterleavedBufferAttribute(ib, 4, 12));
  g.instanceCount = count;
  // bounds: every light (for frustum culling of the whole set)
  const box = new THREE.Box3();
  for (let i = 0; i < count; i++) box.expandByPoint(new THREE.Vector3(packed[i * STRIDE], packed[i * STRIDE + 1], packed[i * STRIDE + 2]));
  g.boundingBox = box;
  g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  const uniforms = {
    uTime: { value: 0 },
    uNight: { value: 0 },
    uPxScale: { value: 500 },
    uVisibility: { value: 60000 },
    uMaxCorePx: { value: 7 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'airport-lights';
  mesh.frustumCulled = true;
  mesh.renderOrder = 5;
  const size = new THREE.Vector2();
  const camPos = new THREE.Vector3();
  return {
    mesh,
    count,
    uniforms,
    update(ctx, night) {
      uniforms.uTime.value = ctx.time?.elapsed ?? performance.now() / 1000;
      uniforms.uNight.value = night;
      const cam = ctx.camera;
      ctx.renderer.getDrawingBufferSize(size);
      uniforms.uPxScale.value = size.y / (2 * Math.tan(((cam.fov ?? 60) * Math.PI) / 360) * (cam.zoom ? 1 / cam.zoom : 1));
      // up close lamps stay small (≤ ~7 px at 1080p), scaled with the resolution
      uniforms.uMaxCorePx.value = Math.max(3, size.y / 150);
      let vis = 60000;
      if (ctx.env?.visibilityAt) {
        cam.getWorldPosition(camPos);
        const v = ctx.env.visibilityAt(camPos.x, camPos.y, camPos.z);
        if (Number.isFinite(v) && v > 0) vis = v;
      }
      uniforms.uVisibility.value = vis;
    },
    dispose() {
      g.dispose();
      mat.dispose();
    },
  };
}
