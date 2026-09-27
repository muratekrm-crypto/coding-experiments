// Terrain-scale sun shadows ("horizon shadows"): a GPU pass ray-marches the height textures toward
// the key light (the env's sun, which is the moon at night) and stores the visibility of the light
// in R8 textures — near: the whole map at ~25 m, far: the ±120 km ring at ~280 m. The terrain
// material multiplies its key light by it, so ridges cast long shadows at golden hour everywhere,
// not just inside the env's 600 m shadow-map box (which still adds crisp contact shadows).
// Recomputed only when the light moves by more than ~0.3°, in strips spread over a few frames.
import * as THREE from 'three';

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const FRAG = /* glsl */ `
precision highp float;
uniform highp sampler2D tHi;
uniform highp sampler2D tBase;
uniform highp sampler2D tFar;
uniform vec4 uHiB;    // texel-edge bounds minX, minZ, maxX, maxZ of each height texture
uniform vec4 uBaseB;
uniform vec4 uFarB;
uniform vec4 uRect;   // area covered by this visibility texture
uniform vec3 uDir;    // unit vector toward the light
uniform float uStep0; // first march step (m); steps grow as step0 * i^1.6
uniform float uBias;  // start height offset (m)
uniform float uSteps;
varying vec2 vUv;

bool inB(vec2 p, vec4 b, float m) { return p.x > b.x + m && p.y > b.y + m && p.x < b.z - m && p.y < b.w - m; }
float hAt(vec2 p) {
  if (inB(p, uHiB, 20.0)) return texture(tHi, (p - uHiB.xy) / (uHiB.zw - uHiB.xy)).r;
  if (inB(p, uBaseB, 40.0)) return texture(tBase, (p - uBaseB.xy) / (uBaseB.zw - uBaseB.xy)).r;
  return texture(tFar, clamp((p - uFarB.xy) / (uFarB.zw - uFarB.xy), 0.0, 1.0)).r;
}

void main() {
  vec2 p0 = mix(uRect.xy, uRect.zw, vUv);
  float h0 = max(hAt(p0), 0.0) + uBias;   // water surface for the sea
  float horiz = length(uDir.xz);
  if (uDir.y <= -0.05) { gl_FragColor = vec4(0.0); return; }
  if (horiz < 1e-4) { gl_FragColor = vec4(1.0); return; }
  vec2 d = uDir.xz / horiz;
  float tanE = uDir.y / horiz;
  float worst = -1e3;
  for (int i = 1; i <= 64; i++) {
    if (float(i) > uSteps) break;
    float dist = uStep0 * pow(float(i), 1.6);
    float h = hAt(p0 + d * dist);
    worst = max(worst, (h - h0) / dist);
  }
  // soft edge: ~0.8 deg (sun disc + penumbra blur of a 25 m texel)
  float vis = smoothstep(-0.014, 0.014, tanE - worst);
  gl_FragColor = vec4(vis, vis, vis, 1.0);
}
`;

/**
 * @param {THREE.WebGLRenderer} renderer
 * @param {{hi:THREE.Texture, base:THREE.Texture, far:THREE.Texture}} heights R16F height textures
 *   with userData min/max bounds (texel edges)
 * @param {{near:object, far:object}} rects areas {minX, minZ, maxX, maxZ}
 */
export function createSunShadow(renderer, heights, rects, { nearSize = 2048, farSize = 1024, steps = 56 } = {}) {
  const bounds = (t) => new THREE.Vector4(t.userData.minX, t.userData.minZ, t.userData.maxX, t.userData.maxZ);
  const makeTarget = (size, name) => {
    const rt = new THREE.WebGLRenderTarget(size, size, {
      format: THREE.RedFormat,
      type: THREE.UnsignedByteType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      generateMipmaps: false,
    });
    rt.texture.name = name;
    rt.texture.colorSpace = THREE.NoColorSpace;
    return rt;
  };
  const targets = {
    near: makeTarget(nearSize, 'terrain-sunvis-near'),
    far: makeTarget(farSize, 'terrain-sunvis-far'),
  };
  const material = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      tHi: { value: heights.hi },
      tBase: { value: heights.base },
      tFar: { value: heights.far },
      uHiB: { value: bounds(heights.hi) },
      uBaseB: { value: bounds(heights.base) },
      uFarB: { value: bounds(heights.far) },
      uRect: { value: new THREE.Vector4() },
      uDir: { value: new THREE.Vector3(0, 1, 0) },
      uStep0: { value: 20 },
      uBias: { value: 2 },
      uSteps: { value: steps },
    },
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(quad);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  // jobs: [target, rect, step0, bias, strip, strips]
  const NEAR_STRIPS = 4;
  const FAR_STRIPS = 2;
  const jobs = [];
  const lastDir = new THREE.Vector3(0, -1, 0);
  const pendingDir = new THREE.Vector3();
  let ready = false;

  const run = (job) => {
    const [key, strip, strips] = job;
    const rt = targets[key];
    const r = rects[key];
    const u = material.uniforms;
    u.uRect.value.set(r.minX, r.minZ, r.maxX, r.maxZ);
    // steps grow as step0 * i^1.6: near reaches ~11 km, far ~105 km (whatever the step count)
    const reach = key === 'near' ? 11000 : 105000;
    u.uStep0.value = reach / Math.pow(u.uSteps.value, 1.6);
    u.uBias.value = key === 'near' ? 3 : 25;
    const size = rt.width;
    const y0 = Math.floor((strip * size) / strips);
    const y1 = Math.floor(((strip + 1) * size) / strips);
    rt.scissor.set(0, y0, size, y1 - y0);
    rt.scissorTest = true;
    const prevTarget = renderer.getRenderTarget();
    const prevAutoClear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(rt);
    renderer.render(scene, camera);
    renderer.setRenderTarget(prevTarget);
    renderer.autoClear = prevAutoClear;
  };

  return {
    textures: { near: targets.near.texture, far: targets.far.texture },
    rects,
    get ready() {
      return ready;
    },
    /**
     * Call once per frame with the unit direction toward the key light. Schedules a recompute when
     * the light moved; `immediate` (or a big jump) recomputes everything now.
     */
    update(dir, immediate = false) {
      const moved = 1 - dir.dot(lastDir);
      if (moved > 1.4e-5 /* ~0.3 deg */ && (jobs.length === 0 || moved > 5e-3)) {
        lastDir.copy(dir);
        pendingDir.copy(dir);
        jobs.length = 0;
        for (let s = 0; s < NEAR_STRIPS; s++) jobs.push(['near', s, NEAR_STRIPS]);
        for (let s = 0; s < FAR_STRIPS; s++) jobs.push(['far', s, FAR_STRIPS]);
        if (!ready || moved > 0.02) immediate = true; // first run / time-of-day jump: no half-updated frames
      }
      if (!jobs.length) return;
      material.uniforms.uDir.value.copy(pendingDir);
      if (immediate) {
        while (jobs.length) run(jobs.shift());
      } else {
        run(jobs.shift());
      }
      if (!jobs.length) ready = true;
    },
    dispose() {
      targets.near.dispose();
      targets.far.dispose();
      material.dispose();
      quad.geometry.dispose();
    },
  };
}
