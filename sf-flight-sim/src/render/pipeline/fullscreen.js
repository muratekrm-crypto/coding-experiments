// Full-screen triangle helper shared by the pipeline and the sky LUT passes.
import * as THREE from 'three';

let _geo = null;
function triangle() {
  if (_geo) return _geo;
  _geo = new THREE.BufferGeometry();
  _geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  _geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
  return _geo;
}

export const FS_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

/** Full-screen triangle geometry (clip-space positions). */
export function fullScreenTriangle() { return triangle(); }

/** A ShaderMaterial pass drawn as one full-screen triangle. */
export class FullScreenPass {
  constructor(material) {
    this.material = material;
    this.mesh = new THREE.Mesh(triangle(), material);
    this.mesh.frustumCulled = false;
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  /** Renders into `target` (null = canvas). */
  render(renderer, target) {
    renderer.setRenderTarget(target);
    renderer.render(this.mesh, this.camera);
  }

  dispose() { this.material.dispose(); }
}

/** ShaderMaterial preset for post/LUT passes (no depth, no blending). */
export function passMaterial({ fragmentShader, uniforms = {}, defines = {}, glsl3 = false, blending = THREE.NoBlending }) {
  return new THREE.ShaderMaterial({
    uniforms,
    defines,
    vertexShader: FS_VERTEX,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    blending,
    glslVersion: glsl3 ? THREE.GLSL3 : null,
    toneMapped: false,
  });
}
