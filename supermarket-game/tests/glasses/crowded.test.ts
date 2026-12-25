/** Forty people in the largest shop, seen through the glasses: what it takes to say where they all look. */
import { PerspectiveCamera, Scene, type Mesh, type InstancedBufferGeometry } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Module } from '../../src/app';
import { createGlasses } from '../../src/game/glasses/module';
import { overlay } from '../../src/render/overlay/module';
import { hireClerks } from '../sim/minds-lab';
import { startLab, type Lab } from '../game/lab';

const world = new Scene();
const passes = new Set<(camera: unknown, pass: string) => void>();
const unseen = new Set<number>();
/** Whose head is out of the picture. */
let lent: number | null = null;
const people = {
  place: () => null, highlight: () => undefined, socket: () => false,
  show: (id: number, isShown: boolean) => void (isShown ? unseen.delete(id) : unseen.add(id)),
  lend: (id: number | null) => void (lent = id),
};
/** As much of the picture as the overlay writes into. */
const view: Module = {
  id: 'view',
  init(ctx) {
    ctx.view = {
      world, passes, materials: { uniforms: { uEye: { value: null }, uKept: { value: 0 } } }, solids: { has: () => false }, furniture: { get: () => undefined }, doors: { get: () => undefined }, camera: { use: () => undefined }, eye: new PerspectiveCamera(), people,
    } as unknown as typeof ctx.view;
  },
};
const createdGlasses = createGlasses();
const KINDS = ['commuter', 'pensioner', 'parent', 'schoolchild'] as const;
const draw = (pass: string) => {
  for (const hook of passes) hook(null, pass);
  return world.children.filter(({ visible }) => visible) as Mesh<InstancedBufferGeometry>[];
};
const median = (times: number[]) => times.toSorted((a, b) => a - b)[times.length >> 1] ?? 0;

describe('a full shop', () => {
  let lab: Lab;
  let many = 0;

  beforeAll(async () => {
    lab = await startLab('full_shop', [view, createdGlasses, overlay]);
    const { ctx } = lab.app;
    ctx.do({ type: 'shop.open' });
    hireClerks(ctx.sim);
    draw('eye');
    for (let i = 0; i < 4000 && many < 40; i++) {
      const sent = i / 6;
      if (Number.isInteger(sent) && Object.keys(lab.state.shoppers).length < 70) ctx.do({ type: 'shopper.send', kind: KINDS[sent % 4] ?? 'parent', luck: sent * 7919 + 13 });
      lab.app.tick();
      many = Object.values(lab.state.bodies).filter(({ role }) => role === 'shopper').length;
    }
  }, 60_000);

  it('takes less than a millisecond, and four draw calls', () => {
    expect(many).toBeGreaterThanOrEqual(40);
    expect(draw('eye')).toHaveLength(0);
    lab.tap('KeyV');
    lab.run(1);
    expect(lab.app.ctx.log.errors()).toEqual([]);
    expect(draw('eye')).toHaveLength(4);
    expect(draw('mirror')).toHaveLength(0);
    const { ctx } = lab.app;
    const took: number[] = [];
    for (let i = 0; i < 300; i++) {
      const start = performance.now();
      overlay.frame?.(ctx, 1 / 60, 0.5);
      took.push(performance.now() - start);
    }
    expect(median(took)).toBeLessThan(1);
  });

  it('has a beam for everybody who looks at something', () => {
    const looking = Object.values(lab.state.shoppers).filter(({ gaze }) => gaze !== null).length;
    const gaze = draw('eye').find(({ name }) => name === 'gaze');
    const kinds = Array.from({ length: gaze?.geometry.instanceCount ?? 0 }, (_, i) => gaze?.geometry.getAttribute('iFrom').getW(i));
    expect(looking).toBeGreaterThan(8);
    expect(kinds.filter((kind) => kind === 0).length).toBeGreaterThanOrEqual(looking * 0.8);
  });

  it('takes the head of borrowed eyes and whoever stands too near out of their view, and puts them back', () => {
    const { ctx } = lab.app;
    const { bodies } = lab.state;
    const inside = Object.values(bodies).filter(({ role }) => role === 'shopper');
    const near = (a: number) => Object.values(bodies).filter(({ id, x, z }) => id !== a && Math.hypot(x - (bodies[a]?.x ?? 0), z - (bodies[a]?.z ?? 0)) < 0.84);
    const lender = inside.toSorted((a, b) => near(b.id).length - near(a.id).length)[0];
    expect(lender && near(lender.id).length).toBeGreaterThan(0);
    expect(ctx.glasses.borrow(lender?.id ?? 0)).toBe(true);
    const frame = () => {
      for (const module of [createdGlasses, overlay]) module.frame?.(ctx, 1 / 30, 0.5);
    };
    for (let i = 0; i < 30; i++) frame();
    expect([unseen.has(lender?.id ?? 0), lent]).toEqual([false, lender?.id]);
    for (const { id } of near(lender?.id ?? 0)) expect(unseen.has(id), `${id}`).toBe(true);
    expect(unseen.size).toBeLessThan(inside.length);
    ctx.glasses.giveBack();
    for (let i = 0; i < 30; i++) frame();
    expect([unseen.size, lent]).toEqual([0, null]);
  });
});
