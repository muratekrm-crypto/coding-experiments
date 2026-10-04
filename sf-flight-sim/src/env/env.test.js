// Pure-JS parts of the env system: noise tiles, cloud puff generation, fog chunk plumbing.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { fbmTile, createEnvNoise, createBillowTile, createWaterNormals, sampleTile } from './noise.js';
import { generatePuffs, CLOUD_BASE, CLOUD_TOP } from './clouds.js';
import { createFogStruct, installFogChunks, FOG_LIB_GLSL } from './fogShader.js';

describe('noise tiles', () => {
  it('fBm tiles wrap seamlessly and fill 0..1', () => {
    const n = 64;
    const t = fbmTile(n, { base: 4, octaves: 4, seed: 3 });
    let lo = Infinity;
    let hi = -Infinity;
    for (const v of t) {
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    expect(lo).toBeCloseTo(0, 6);
    expect(hi).toBeCloseTo(1, 6);
    // the jump across the seam is no larger than a typical neighbour step
    let seam = 0;
    let inner = 0;
    for (let j = 0; j < n; j++) {
      seam = Math.max(seam, Math.abs(t[j * n + n - 1] - t[j * n]));
      inner = Math.max(inner, Math.abs(t[j * n + 10] - t[j * n + 11]));
    }
    expect(seam).toBeLessThan(inner * 2 + 0.02);
  });

  it('is deterministic', () => {
    expect(createEnvNoise(32).data).toEqual(createEnvNoise(32).data);
  });

  it('billow tile: gradient channels match finite differences of the height channel', () => {
    const tile = createBillowTile(64);
    const h = (i, j) => tile.data[4 * (((j + 64) % 64) * 64 + ((i + 64) % 64))] / 255;
    let err = 0;
    for (let j = 0; j < 64; j += 5) {
      for (let i = 0; i < 64; i += 5) {
        const fd = ((h(i + 1, j) - h(i - 1, j)) * 64) / 2;
        const enc = ((tile.data[4 * (j * 64 + i) + 1] / 255 - 0.5) * 2) * tile.gradScale;
        err = Math.max(err, Math.abs(fd - enc) / tile.gradScale);
      }
    }
    expect(err).toBeLessThan(0.05);
  });

  it('sampleTile interpolates and wraps like the GPU (texel centres at +0.5)', () => {
    const tile = createBillowTile(16);
    const i = 3;
    const j = 7;
    const v = sampleTile(tile, (i + 0.5) / 16, (j + 0.5) / 16, 0);
    expect(v).toBeCloseTo(tile.data[4 * (j * 16 + i)] / 255, 6);
    expect(sampleTile(tile, 0.3, 0.6, 0)).toBeCloseTo(sampleTile(tile, 1.3, -0.4, 0), 6);
  });

  it('water normal map encodes slopes around 0.5 with a usable range', () => {
    const w = createWaterNormals(64);
    let mean = 0;
    for (let k = 0; k < 64 * 64; k++) mean += w.data[4 * k];
    mean /= 64 * 64 * 255;
    expect(mean).toBeGreaterThan(0.4);
    expect(mean).toBeLessThan(0.6);
  });
});

describe('cloud puffs', () => {
  it('are deterministic, inside the 1200–2500 m layer and scale with coverage', () => {
    const a = generatePuffs(-5000, -15000, 20000, 0.35);
    const b = generatePuffs(-5000, -15000, 20000, 0.35);
    expect(a.count).toBe(b.count);
    expect(Array.from(a.pos.subarray(0, a.count * 3))).toEqual(Array.from(b.pos.subarray(0, b.count * 3)));
    for (let i = 0; i < a.count; i++) {
      const y = a.pos[3 * i + 1];
      const r = a.data[4 * i];
      expect(y).toBeGreaterThan(CLOUD_BASE);
      expect(y + r * 0.6).toBeLessThan(CLOUD_TOP + 200);
      expect(a.data[4 * i + 3]).toBeLessThanOrEqual(0.35);
      const n = Math.hypot(a.norm[4 * i], a.norm[4 * i + 1], a.norm[4 * i + 2]);
      expect(n).toBeCloseTo(1, 5);
    }
    const few = generatePuffs(0, 0, 20000, 0.1).count;
    const many = generatePuffs(0, 0, 20000, 0.8).count;
    expect(many).toBeGreaterThan(few * 3);
    expect(generatePuffs(0, 0, 20000, -1).count).toBe(0);
  });

  it('a cloud keeps its identity when the generation centre moves (air-mass cells)', () => {
    const a = generatePuffs(0, 0, 12000, 0.5);
    const b = generatePuffs(1500, 0, 12000, 0.5);
    const key = (r, i) => `${r.pos[3 * i].toFixed(2)},${r.pos[3 * i + 1].toFixed(2)},${r.pos[3 * i + 2].toFixed(2)}`;
    const setB = new Set(Array.from({ length: b.count }, (_, i) => key(b, i)));
    let shared = 0;
    for (let i = 0; i < a.count; i++) if (setB.has(key(a, i))) shared++;
    expect(shared / a.count).toBeGreaterThan(0.6);
  });
});

describe('fog chunk plumbing', () => {
  it('every fogged built-in material and cloned UniformsLib.fog share ONE live struct', () => {
    const struct = createFogStruct(THREE);
    const fogUniforms = installFogChunks(THREE, struct);
    expect(THREE.ShaderChunk.fog_pars_fragment).toContain('envFogMain');
    expect(THREE.ShaderChunk.fog_pars_vertex).toContain('envFogTransmittance');
    expect(THREE.ShaderChunk.tonemapping_fragment).toContain('envFogMain');
    // built-in material path: ShaderLib uniforms are cloned per material
    const std = THREE.UniformsUtils.clone(THREE.ShaderLib.standard.uniforms);
    const basic = THREE.UniformsUtils.clone(THREE.ShaderLib.basic.uniforms);
    expect(std.envFog.value).toBe(struct);
    expect(basic.envFog.value).toBe(struct);
    // custom ShaderMaterial recipe from CONTRACTS.md
    const custom = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...fogUniforms };
    expect(custom.envFog.value).toBe(struct);
    // render-target textures survive (cloneUniforms would null them if they were direct uniforms)
    const rt = new THREE.WebGLRenderTarget(4, 4);
    struct.lut = rt.texture;
    expect(THREE.UniformsUtils.clone(THREE.UniformsLib.fog).envFog.value.lut).toBe(rt.texture);
    rt.dispose();
  });

  it('GLSL library declares every struct member the JS struct carries', () => {
    const struct = createFogStruct(THREE);
    for (const key of Object.keys(struct)) expect(FOG_LIB_GLSL, key).toMatch(new RegExp(`\\b${key};`));
  });
});
