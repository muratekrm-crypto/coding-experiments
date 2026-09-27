// Terrain sun-visibility maps: large-scale hill shadows (Marin Headlands over Sausalito at dusk,
// Twin Peaks, the East Bay hills in the morning) that the camera-centred shadow map of the
// lighting system cannot cover. For every texel a ray is marched toward the sun over the height
// texture (geometric step growth up to ~12 km, soft penumbra). Recomputed only when the sun has
// moved noticeably, one region per frame. Output R8: 1 = sunlit, 0 = in terrain shadow.

import * as THREE from 'three';
import { TERRAIN_COMMON_GLSL } from './glsl.js';

const VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const FRAG = /* glsl */`
precision highp float;
${TERRAIN_COMMON_GLSL}
uniform vec4 uRect;       // region of this map: minX, minZ, W, H
uniform vec3 uSun;        // world sun direction (unit)
uniform float uTexel;     // m per texel of this map
varying vec2 vUv;
float hAt(vec2 xz, float stepLen) {
  float wo = tWOuter(xz), wi = tWInner(xz);
  float h = -60.0;
  if (wo > 0.0) h = mix(h, textureLod(tHsO, (xz - tRectO.xy) * tRectO.zw, log2(max(stepLen / tTexel.y, 1.0))).r, wo);
  if (wi > 0.0) h = mix(h, textureLod(tHsI, (xz - tRectI.xy) * tRectI.zw, log2(max(stepLen / tTexel.x, 1.0))).r, wi);
  return h;
}
void main() {
  vec2 p = uRect.xy + vUv * uRect.zw;
  float h0 = max(hAt(p, uTexel), 0.0) + 2.0;      // sea level for water texels; small bias
  vec2 d2 = uSun.xz;
  float l2 = length(d2);
  if (uSun.y <= -0.02 || l2 < 1e-4) { gl_FragColor = vec4(uSun.y > 0.0 ? 1.0 : 0.0); return; }
  d2 /= l2;
  float tanE = uSun.y / l2;
  float vis = 1.0;
  float d = uTexel * 0.75;
  for (int i = 0; i < 44; i++) {
    float stepLen = d * 0.17;
    vec2 q = p + d2 * d;
    float th = hAt(q, stepLen);
    float rayH = h0 + tanE * d;
    // soft penumbra: ~0.8 deg angular width
    vis = min(vis, clamp((rayH - th) / (d * 0.014) + 0.5, 0.0, 1.0));
    if (vis <= 0.0 || rayH > 1300.0) break;
    d *= 1.17;
  }
  gl_FragColor = vec4(vis);
}`;

export class TerrainShadows {
  constructor(renderer, terrainUniforms, td, { sizeInner = 1024, sizeOuter = 512 } = {}) {
    this.renderer = renderer;
    this.regions = [];
    const mk = (size, g) => {
      const rt = new THREE.WebGLRenderTarget(size, size, {
        type: THREE.UnsignedByteType, format: THREE.RedFormat, depthBuffer: false,
        minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false,
      });
      rt.texture.colorSpace = THREE.NoColorSpace;
      const W = g.maxX - g.minX, H = g.maxZ - g.minZ;
      return { rt, size, rect: new THREE.Vector4(g.minX, g.minZ, W, H), rectInv: new THREE.Vector4(g.minX, g.minZ, 1 / W, 1 / H), texel: W / size };
    };
    this.inner = td.inner ? mk(sizeInner, td.inner) : null;
    this.outer = td.outer ? mk(sizeOuter, td.outer) : null;
    if (this.inner) this.regions.push(this.inner);
    if (this.outer) this.regions.push(this.outer);
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false,
      uniforms: {
        tHsI: terrainUniforms.tHsI, tHsO: terrainUniforms.tHsO, tRectI: terrainUniforms.tRectI, tRectO: terrainUniforms.tRectO,
        tTexel: terrainUniforms.tTexel, tHas: terrainUniforms.tHas,
        uRect: { value: new THREE.Vector4() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uTexel: { value: 10 },
      },
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.mesh);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.lastSun = new THREE.Vector3(0, -2, 0);
    this.pending = [];
    this.pendingSun = new THREE.Vector3();
    this.ready = false;
    // shared uniforms for consumers (terrain / water / others)
    this.uniforms = {
      tSunVisI: { value: this.inner?.rt.texture || null },
      tSunVisO: { value: this.outer?.rt.texture || null },
      tSunVisRectI: { value: this.inner?.rectInv || new THREE.Vector4(1e7, 1e7, 1, 1) },
      tSunVisRectO: { value: this.outer?.rectInv || new THREE.Vector4(1e7, 1e7, 1, 1) },
      tSunVisOn: { value: 0 },
    };
  }

  /** Call every frame; re-renders one region per frame when the sun moved > ~0.3 deg. */
  update(sunDir, force = false) {
    if (!this.regions.length) return;
    if (!this.pending.length) {
      if (!force && sunDir.dot(this.lastSun) > 0.99998) return;
      this.pendingSun.copy(sunDir);
      this.pending = this.regions.slice();
    }
    const reg = this.pending.shift();
    const u = this.material.uniforms;
    u.uRect.value.copy(reg.rect);
    u.uSun.value.copy(this.pendingSun);
    u.uTexel.value = reg.texel;
    const r = this.renderer;
    const prev = r.getRenderTarget();
    const prevAuto = r.autoClear;
    r.autoClear = false;
    r.setRenderTarget(reg.rt);
    r.render(this.scene, this.cam);
    r.setRenderTarget(prev);
    r.autoClear = prevAuto;
    if (!this.pending.length) {
      this.lastSun.copy(this.pendingSun);
      this.ready = true;
      this.uniforms.tSunVisOn.value = 1;
    }
  }

  dispose() { for (const r of this.regions) r.rt.dispose(); this.material.dispose(); this.mesh.geometry.dispose(); }
}

