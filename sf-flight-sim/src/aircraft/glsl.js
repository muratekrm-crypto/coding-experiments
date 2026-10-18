// Shared GLSL snippets of the aircraft's custom shaders.

/**
 * Fog for ADDITIVE glows (light sprites, afterburner plume, fire): the fog only ATTENUATES them,
 * it never adds its own colour. With the env's fog chunks installed (they define ENV_FOG_PARS) the
 * env does exactly that for materials defining ENV_FOG_ADDITIVE. Without env (sandboxes, env
 * missing) three's stock fog_fragment would mix the glow TOWARD the fog colour — every additive
 * shape turns into a solid fog-coloured cone / disc — so the classic fog factor dims it instead.
 * Use in place of `#include <fog_fragment>` (needs <fog_pars_fragment>).
 */
export const ADDITIVE_FOG_FRAGMENT = /* glsl */ `
#ifdef ENV_FOG_PARS
  #include <fog_fragment>
#elif defined( USE_FOG )
  #ifdef FOG_EXP2
    gl_FragColor.rgb *= exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    gl_FragColor.rgb *= 1.0 - smoothstep( fogNear, fogFar, vFogDepth );
  #endif
#endif
`;
