// Small helpers for custom ShaderMaterials that follow the project's rendering rules:
// logarithmic depth chunks always, env-owned fog chunks when fog: true (uniform objects from
// ctx.env.fogUniforms are kept BY REFERENCE).
import * as THREE from 'three';

/**
 * Builds a ShaderMaterial. vertexShader must define `vec4 mvPosition` before `#include <fog_vertex>`
 * (use the VERT_HEAD / VERT_TAIL snippets); fragment must write gl_FragColor before FRAG_TAIL.
 */
export function fxMaterial({ uniforms = {}, vertexShader, fragmentShader, fog = false, env = null, ...params }) {
  const u = fog ? { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...(env?.fogUniforms ?? {}), ...uniforms } : { ...uniforms };
  return new THREE.ShaderMaterial({ uniforms: u, vertexShader, fragmentShader, fog, ...params });
}

export const VERT_HEAD = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
`;
export const VERT_TAIL = /* glsl */ `
#include <logdepthbuf_vertex>
#include <fog_vertex>
`;
export const FRAG_HEAD = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
`;
export const FRAG_LOGDEPTH = /* glsl */ `
#include <logdepthbuf_fragment>
`;
export const FRAG_TAIL = /* glsl */ `
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
`;
