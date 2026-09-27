// Depth bias that works with the LOGARITHMIC depth buffer. material.polygonOffset does NOTHING
// here (log depth writes gl_FragDepth), so decals / draped geometry (runway markings, roads, foam)
// must use this instead.
//
// relBias pulls fragments toward the camera by a fraction of their view distance:
// 0.0005 ≈ 5 cm at 100 m, 0.5 m at 1 km. Typical: 0.0002 – 0.002.

export const DEPTH_BIAS_GLSL = /* glsl */ `
#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
  gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( max( vFragDepth * ( 1.0 - uDepthBias ), 1.0 ) ) * logDepthBufFC * 0.5;
#endif
`;

/**
 * Patches a built-in material (MeshStandardMaterial, MeshBasicMaterial, …) with a log-depth bias.
 * Chains any existing onBeforeCompile. For ShaderMaterials: declare `uniform float uDepthBias;`
 * and append DEPTH_BIAS_GLSL right after `#include <logdepthbuf_fragment>` yourself.
 * @returns the material; material.userData.depthBias = { value } can be changed at runtime.
 */
export function applyDepthBias(material, relBias = 0.0005) {
  const uniform = { value: relBias };
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    prev?.call(material, shader, renderer);
    shader.uniforms.uDepthBias = uniform;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <logdepthbuf_pars_fragment>', '#include <logdepthbuf_pars_fragment>\nuniform float uDepthBias;')
      .replace('#include <logdepthbuf_fragment>', `#include <logdepthbuf_fragment>\n${DEPTH_BIAS_GLSL}`);
  };
  const prevKey = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => `${prevKey ? prevKey() : ''}|depthBias`;
  material.userData.depthBias = uniform;
  material.needsUpdate = true;
  return material;
}
