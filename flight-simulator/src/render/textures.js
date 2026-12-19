// Procedural textures: canvas helpers for drawn content (liveries, markings, facades) and a GPU baker that renders
// tileable noise-based materials (albedo + normal/roughness) straight into mipmapped textures / texture arrays.
import * as THREE from 'three';
import { renderer, MAX_ANISO } from '../core/engine.js';

export function canvasTex(w, h, draw, { srgb = true, repeat = true, aniso = true, flipY = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (aniso) t.anisotropy = MAX_ANISO;
  t.flipY = flipY;
  t.userData.canvas = c;
  return t;
}
/** tangent-space normal map (as a canvas) from a greyscale height canvas; wraps at the edges */
export function normalCanvas(hc, strength = 2) {
  const w = hc.width, h = hc.height, d = hc.getContext('2d').getImageData(0, 0, w, h).data;
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const og = out.getContext('2d'), id = og.createImageData(w, h), o = id.data;
  const H = (x, y) => d[((((y + h) % h) * w) + ((x + w) % w)) * 4];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) / 255 * strength, dy = (H(x, y + 1) - H(x, y - 1)) / 255 * strength;
    const l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    o[i] = (-dx / l * 0.5 + 0.5) * 255; o[i + 1] = (dy / l * 0.5 + 0.5) * 255; o[i + 2] = (1 / l * 0.5 + 0.5) * 255; o[i + 3] = 255;
  }
  og.putImageData(id, 0, 0); return out;
}
export function texFromCanvas(c, { srgb = false, repeat = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = MAX_ANISO; return t;
}

/* ---------------- GPU baking ---------------- */
/** GLSL noise library: periodic (tileable) value / gradient / cellular noise. `per` is the period in lattice cells. */
export const NOISE_GLSL = /* glsl */`
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vnoiseP(vec2 p, float per){ vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  float a = h21(mod(i, per)), b = h21(mod(i + vec2(1, 0), per)), c = h21(mod(i + vec2(0, 1), per)), d = h21(mod(i + vec2(1, 1), per));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y); }
float gnoiseP(vec2 p, float per){ vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6. - 15.) + 10.);
  #define G(o) (dot(h22(mod(i + o, per)) * 2. - 1., f - o))
  float n = mix(mix(G(vec2(0,0)), G(vec2(1,0)), u.x), mix(G(vec2(0,1)), G(vec2(1,1)), u.x), u.y);
  #undef G
  return n * .5 + .5; }
float fbmP(vec2 p, float per, int oct){ float a = 0., w = .5, t = 0.; for (int i = 0; i < 8; i++){ if (i >= oct) break; a += w * gnoiseP(p, per); t += w; p *= 2.; per *= 2.; w *= .5; } return a / t; }
float worleyP(vec2 p, float per){ vec2 i = floor(p), f = fract(p); float d = 8.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 o = vec2(x, y); vec2 r = o + h22(mod(i + o, per)) - f; d = min(d, dot(r, r)); }
  return sqrt(d); }
vec2 worley2P(vec2 p, float per){ vec2 i = floor(p), f = fract(p); float d1 = 8., d2 = 8.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 o = vec2(x, y); vec2 r = o + h22(mod(i + o, per)) - f; float d = dot(r, r);
    if (d < d1){ d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return sqrt(vec2(d1, d2)); }
`;
const quadScene = new THREE.Scene(), quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quadScene.add(quad);
quad.frustumCulled = false;
function bakeMaterial(body, uniforms = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uLayer: { value: 0 }, ...uniforms },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `precision highp float; varying vec2 vUv; uniform float uLayer;\n${NOISE_GLSL}\n${body}\nvoid main(){ gl_FragColor = bake(vUv); }`,
    depthTest: false, depthWrite: false,
  });
}
function withTarget(rt, fn) {
  const prev = renderer.getRenderTarget(), prevAuto = renderer.autoClear;
  renderer.autoClear = false; fn(); renderer.setRenderTarget(prev); renderer.autoClear = prevAuto;
}
/** bake one 2D texture; body defines `vec4 bake(vec2 uv)` */
export function bake2D(size, body, { srgb = false, uniforms = {}, type = THREE.UnsignedByteType, readback = false } = {}) {
  const rt = new THREE.WebGLRenderTarget(size, size, { type, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  rt.texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; rt.texture.anisotropy = MAX_ANISO;
  const mat = bakeMaterial(body, uniforms); quad.material = mat;
  withTarget(rt, () => { renderer.setRenderTarget(rt); renderer.render(quadScene, quadCam);
    if (readback) { const px = new Uint8Array(size * size * 4); renderer.readRenderTargetPixels(rt, 0, 0, size, size, px); rt.texture.userData.pixels = px; rt.texture.userData.size = size; } });
  mat.dispose();
  return rt.texture;
}
/** bake a texture array: one shader, `uLayer` selects the layer (0..layers-1) */
export function bakeArray(size, layers, body, { srgb = false, uniforms = {} } = {}) {
  // full mip storage is allocated up front; three regenerates the chain after each layer is rendered
  const rt = new THREE.WebGLArrayRenderTarget(size, size, layers, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const tex = rt.texture; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; tex.anisotropy = MAX_ANISO;
  const mat = bakeMaterial(body, uniforms); quad.material = mat;
  tex.generateMipmaps = false;            // no per-layer regeneration while other layers are still empty
  withTarget(rt, () => {
    for (let l = 0; l < layers; l++) { mat.uniforms.uLayer.value = l; renderer.setRenderTarget(rt, l); renderer.render(quadScene, quadCam); }
  });
  renderer.setRenderTarget(null);
  { const gl = renderer.getContext(), st = renderer.state; st.bindTexture(gl.TEXTURE_2D_ARRAY, renderer.properties.get(tex).__webglTexture); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); st.unbindTexture(); }
  tex.generateMipmaps = true;
  mat.dispose();
  return tex;
}
