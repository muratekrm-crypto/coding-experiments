import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createClouds, CLOUD_TILE } from './clouds.js';

function setup(quality = 'high') {
  const noise = { data: new Uint8Array(256 * 256 * 4), size: 256, texture: { needsUpdate: false } };
  const clouds = createClouds({}, noise, { quality });
  clouds.setSun({ x: -0.3, y: 0.7, z: 0.6 });
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 1000, 0);
  return { clouds, camera, noise };
}

describe('clouds', () => {
  it('no coverage → nothing drawn, no cloud anywhere', () => {
    const { clouds, camera } = setup();
    clouds.update(0.016, camera, 0, { x: 0, z: 0 });
    expect(clouds.instanceCount).toBe(0);
    expect(clouds.mesh.visible).toBe(false);
    expect(clouds.densityAt(0, 1800, 0)).toBe(0);
  });

  it('coverage adds clouds within the puff budget of each quality level', () => {
    for (const [q, budget] of [
      ['low', 1200],
      ['high', 4500],
    ]) {
      const { clouds, camera } = setup(q);
      clouds.update(0.016, camera, 0.35, { x: 0, z: 0 });
      const n35 = clouds.instanceCount;
      expect(n35).toBeGreaterThan(50);
      expect(n35).toBeLessThanOrEqual(budget);
      clouds.update(0.016, camera, 0.9, { x: 0, z: 0 });
      expect(clouds.instanceCount).toBeGreaterThan(n35 * 0.9);
      expect(clouds.instanceCount).toBeLessThanOrEqual(budget);
    }
  });

  it('clouds sit between ~1.2 and ~3 km with flat bases', () => {
    const { clouds, camera } = setup();
    clouds.update(0.016, camera, 0.5, { x: 0, z: 0 });
    for (const s of clouds.slots) {
      if (!s.puffs) continue;
      expect(s.base).toBeGreaterThan(1200);
      expect(s.base).toBeLessThan(1600);
      for (const p of s.puffs) {
        expect(p.y).toBeGreaterThan(s.base);
        expect(p.y).toBeLessThan(3200);
      }
    }
  });

  it('densityAt: whiteout inside a cloud body, clear air between clouds', () => {
    const { clouds, camera } = setup();
    clouds.update(0.016, camera, 0.5, { x: 0, z: 0 });
    const s = clouds.slots.find((sl) => sl.puffs && sl.presence > 0.99 && sl.puffs.length > 10);
    const px = s.puffs.proxy;
    const inside = clouds.densityAt(s.x + clouds.drift.x + px.x, px.y, s.z + clouds.drift.z + px.z);
    expect(3.912 / inside).toBeLessThan(250); // visibility inside a cumulus: tens to a couple of hundred metres
    expect(clouds.densityAt(s.x + px.x, 600, s.z + px.z)).toBe(0); // below the base
  });

  it('the field tiles: a cloud reappears one tile away, and wind drifts it', () => {
    const { clouds, camera } = setup();
    clouds.update(0.016, camera, 0.5, { x: 0, z: 0 });
    const s = clouds.slots.find((sl) => sl.puffs && sl.presence > 0.99);
    const px = s.puffs.proxy;
    const a = clouds.densityAt(s.x + px.x, px.y, s.z + px.z);
    const b = clouds.densityAt(s.x + px.x + CLOUD_TILE, px.y, s.z + px.z);
    expect(a).toBeGreaterThan(0);
    expect(b).toBeCloseTo(a, 6);
    clouds.update(10, camera, 0.5, { x: 12, z: 0 });
    expect(clouds.drift.x).toBeCloseTo(120, 6);
  });

  it('paints a coverage map for cloud shadows / reflections', () => {
    const { clouds, camera, noise } = setup();
    clouds.update(0, camera, 0.5, { x: 0, z: 0 });
    let covered = 0;
    for (let i = 3; i < noise.data.length; i += 4) if (noise.data[i] > 40) covered++;
    const frac = covered / (256 * 256);
    expect(frac).toBeGreaterThan(0.05);
    expect(frac).toBeLessThan(0.9);
    expect(noise.texture.needsUpdate).toBe(true);
  });
});
