import type { RawShaderMaterial } from 'three';
import type { Look } from './look';

/** Takes one look out of a material, with its programs, and puts the uniforms of the next one in. Its shaders are for the caller to set. */
export function swapLook(material: RawShaderMaterial, gone: Look | null, next: Look): void {
  // Three.js would keep the old programs for as long as the material lives. A material can be used again after this.
  material.dispose();
  for (const name of Object.keys(gone?.uniforms ?? {})) delete material.uniforms[name];
  Object.assign(material.uniforms, next.uniforms);
  material.needsUpdate = true;
}
