/** Dust and scraps: one draw call, room for so many, and nothing left behind. */
import { PerspectiveCamera, Scene, type Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { createFx, landing } from '../../src/render/fx/fx';
import type { WorldUniforms } from '../../src/render/material/materials';
import type { PassHook } from '../../src/render/passes';

function open() {
  const [world, passes] = [new Scene(), new Set<PassHook>()];
  const fx = createFx({ world, passes, uniforms: { uInks: { value: [] } } as unknown as WorldUniforms });
  const camera = new PerspectiveCamera();
  const mesh = world.children[0] as Mesh;
  /** Is it drawn in this pass? */
  const isDrawnIn = (pass: Parameters<PassHook>[1]) => {
    for (const hook of passes) hook(camera, pass, 1);
    return mesh.visible;
  };
  return { fx, world, passes, isDrawnIn };
}
const SPOT = { x: 1, y: 0.5, z: -2 };

describe('dust and scraps', () => {
  it('cost one draw call while there is something, and none afterwards', () => {
    const { fx, world, isDrawnIn } = open();
    expect(isDrawnIn('eye')).toBe(false);
    fx.puff(SPOT);
    fx.scraps(SPOT, { of: 'card', count: 5, floor: 0 });
    expect(world.children).toHaveLength(1);
    expect(fx.count).toBe(8);
    expect(isDrawnIn('eye')).toBe(true);
    expect(isDrawnIn('mirror')).toBe(false);
    for (let i = 0; i < 150; i++) fx.frame(1 / 60);
    expect(fx.count).toBe(0);
    expect(isDrawnIn('eye')).toBe(false);
  });

  it('take the oldest away when there is no room, however many come', () => {
    const { fx } = open();
    for (let i = 0; i < 100; i++) {
      fx.puff(SPOT, { count: 6, lasts: 5 });
      fx.scraps(SPOT, { of: 'paper', count: 12, lasts: 5 });
      fx.frame(1 / 600);
    }
    expect(fx.count).toBeLessThanOrEqual(96);
    expect(fx.count).toBeGreaterThan(90);
  });

  it('are quiet for who wants less movement: one soft cloud, and no scraps', () => {
    const { fx } = open();
    fx.setCalm(true);
    fx.puff(SPOT, { count: 5 });
    fx.scraps(SPOT, { of: 'card' });
    expect(fx.count).toBe(1);
  });

  it('are gone in another shop', () => {
    const { fx, isDrawnIn, passes } = open();
    fx.puff(SPOT);
    fx.reset();
    expect(fx.count).toBe(0);
    expect(isDrawnIn('eye')).toBe(false);
    fx.dispose();
    expect(passes.size).toBe(0);
  });

  it('come to lie on the floor and not in it', () => {
    for (const [height, up, drag, falls] of [[0.8, 1, 2.4, 2.6], [0.1, 0, 5, 0.7], [1.6, -1, 2.4, 2.6]] as const) {
      const t = landing(height, up, drag, falls);
      const slowed = (1 - Math.exp(-drag * t)) / drag;
      expect(up * slowed - falls * (t - slowed)).toBeCloseTo(-height, 2);
    }
  });
});
