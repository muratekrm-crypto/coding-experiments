import * as THREE from '../../vendor/three.min.js';
import { HEAD, FS_VERT } from './glsl.js';

const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const mesh = new THREE.Mesh(geo); mesh.frustumCulled = false;
const scene = new THREE.Scene(); scene.add(mesh); scene.matrixWorldAutoUpdate = false;
const cam = new THREE.Camera(); cam.updateProjectionMatrix = () => { };

export function fsMaterial(frag, uniforms = {}, opts = {}) {
  return new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: 'precision highp float;' + FS_VERT, fragmentShader: HEAD + frag,
    uniforms: { uFarZ: { value: 0 }, ...uniforms }, depthTest: false, depthWrite: false, ...opts,
  });
}
export function runPass(renderer, material, target = null, layer = 0) {
  mesh.material = material; renderer.setRenderTarget(target, layer); renderer.render(scene, cam);
}
export const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, {
  type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
  depthBuffer: false, stencilBuffer: false, generateMipmaps: false, ...o,
});
// three forgets the reversed-depth mode when its state cache is reset after raw GL work
export function resetGL(renderer) {
  const d = renderer.state.buffers.depth; renderer.resetState(); if (renderer.reversed) d.setReversed(true); d.setClear(1);
}
