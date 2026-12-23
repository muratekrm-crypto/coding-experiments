/** A triangle that covers the whole picture, for everything that is drawn per pixel instead of per thing. */
import { BufferAttribute, BufferGeometry, GLSL3, Mesh, RawShaderMaterial, Sphere, type IUniform } from 'three';

export function createScreen(name: string, uniforms: Record<string, IUniform>): Mesh<BufferGeometry, RawShaderMaterial> {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 3, -1, -1, 3]), 2));
  // Three.js would look for a third coordinate to work it out.
  geometry.boundingSphere = new Sphere();
  const material = new RawShaderMaterial({ name, glslVersion: GLSL3, uniforms, depthWrite: false, depthTest: false });
  const mesh = new Mesh(geometry, material);
  mesh.name = name;
  mesh.frustumCulled = false;
  return mesh;
}
