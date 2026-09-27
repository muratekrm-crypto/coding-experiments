import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createFogUniforms, installFogChunks, sharedVec4 } from './fogShader.js';

function fogUniforms() {
  const karl = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  const noise = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  return createFogUniforms(karl, noise);
}

describe('fog plumbing', () => {
  it('shared values survive UniformsUtils.clone() by reference', () => {
    const u = fogUniforms();
    const c = THREE.UniformsUtils.clone(u);
    expect(c.uEnvFog).not.toBe(u.uEnvFog); // wrapper is new …
    expect(c.uEnvFog.value).toBe(u.uEnvFog.value); // … the live value is shared
    expect(c.uEnvKarlMap.value).toBe(u.uEnvKarlMap.value);
    const v = sharedVec4(1, 2, 3, 4);
    expect(v.clone()).toBe(v);
  });

  it('every built-in material receives the live env uniforms', () => {
    const u = fogUniforms();
    installFogChunks(u);
    for (const lib of ['standard', 'physical', 'lambert', 'phong', 'basic', 'points', 'sprite']) {
      const perMaterial = THREE.UniformsUtils.clone(THREE.ShaderLib[lib].uniforms);
      expect(perMaterial.uEnvFog.value).toBe(u.uEnvFog.value);
      expect(perMaterial.uEnvNoise.value).toBe(u.uEnvNoise.value);
    }
    // custom ShaderMaterials following the contract
    const custom = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...u };
    expect(custom.uEnvSunDir.value).toBe(u.uEnvSunDir.value);
    u.uEnvSunDir.value.set(0, 0, 1, 0.5);
    expect(THREE.UniformsUtils.clone(THREE.ShaderLib.standard.uniforms).uEnvSunDir.value.w).toBe(0.5);
  });

  it('replaces the fog chunks: linear fog in opaque_fragment, display fallback in fog_fragment', () => {
    installFogChunks(fogUniforms());
    const SC = THREE.ShaderChunk;
    expect(SC.fog_vertex).toContain('vEnvFogOffset');
    expect(SC.fog_pars_fragment).toContain('#include <env_fog_pars>');
    expect(SC.opaque_fragment).toContain('envFogApply');
    expect(SC.opaque_fragment).toContain('#define ENV_FOG_DONE');
    expect(SC.fog_fragment).toContain('#ifndef ENV_FOG_DONE');
    expect(SC.fog_fragment).toContain('fogFactor'); // plain-fog fallback when uniforms are missing
    // display helpers must stay out of vertex shaders (linearToOutputTexel is fragment-only)
    expect(SC.env_fog_pars).not.toContain('linearToOutputTexel');
    expect(SC.env_fog_display).toContain('linearToOutputTexel');
    // idempotent
    const before = SC.opaque_fragment;
    installFogChunks(fogUniforms());
    expect(SC.opaque_fragment).toBe(before);
  });
});
