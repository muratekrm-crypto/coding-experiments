/** The flat pieces that take light away under things and between them, drawn as the look wants them. */
import type { RawShaderMaterial } from 'three';
import type { Look } from './look/look';

/** Stands in their fragment shaders where the look puts its own function. */
export const CONTACT = '/* contact */';
const PLAIN = 'vec3 contact(vec3 left) { return left; }';

export function dressContact(material: RawShaderMaterial, shader: string, { contact = PLAIN, silhouettes }: Partial<Look> = {}): void {
  material.dispose();
  material.fragmentShader = shader.replace(CONTACT, contact);
  material.defines = silhouettes ? { SHAPES: 1 } : {};
  material.needsUpdate = true;
}
