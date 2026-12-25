/** The shop door on a morning with a delivery, and the sign on its leaf: src/game/door.ts */
import { beforeEach, describe, expect, it } from 'vitest';
import type { Module } from '../../src/app';
import { startLab, type Lab } from './lab';

const WIDE_OPEN = 1.4;
let heard: string[] = [];
let isOpenToEars = false;

const ears: Module = {
  id: 'ears',
  init(ctx) {
    ctx.audio = { play: (sound: string) => void heard.push(sound), door: (_: string, isOpen: boolean) => void (isOpenToEars = isOpen), listenFrom: () => undefined } as unknown as typeof ctx.audio;
  },
};
const open = async () => {
  heard = [];
  const lab = await startLab('slice', [ears]);
  // The van has been here.
  Object.values(lab.state.shop.cartons).slice(0, 2).forEach((carton, i) => (carton.at = { where: 'pavement', x: 4 + i, y: 0, z: 2.6, heading: 0 }));
  const angle = () => [...(lab.player.things.of('sign')?.boxes(lab.app.ctx, 1) ?? [])][0]?.heading ?? 0;
  const outside = () => Object.values(lab.state.shop.cartons).filter(({ at }) => at.where === 'pavement');
  return { lab, angle, outside };
};
/** On foot, straight ahead or back. */
function walk(lab: Lab, z: number): void {
  const isOut = z > lab.player.pose.z;
  lab.lookAt(6.5, 1.3, z + (isOut ? 3 : -3));
  lab.down('KeyW');
  for (let i = 0; i < 400 && (isOut ? lab.player.pose.z < z : lab.player.pose.z > z); i++) lab.frame();
  lab.up('KeyW');
  lab.run(0.3);
}
const rings = () => heard.filter((sound) => sound.startsWith('bell')).length;

describe('while the delivery comes in', () => {
  let shop: Awaited<ReturnType<typeof open>>;
  beforeEach(async () => {
    shop = await open();
    shop.lab.place(6.5, -2.6);
    walk(shop.lab, 1.4);
  });

  it('the door stays open behind whoever has gone out, and the bell has rung once', () => {
    const { lab, angle } = shop;
    for (const z of [2.4, -3.4, 2.4, -3.4]) {
      walk(lab, z);
      lab.run(2, () => expect(angle()).toBeGreaterThan(WIDE_OPEN));
    }
    expect(rings()).toBe(1);
    expect(heard).not.toContain('door_close');
    expect(isOpenToEars).toBe(true);
  });

  it('it falls shut once the last carton is in and one is inside', () => {
    const { lab, angle, outside } = shop;
    for (const { id } of outside()) delete lab.state.shop.cartons[id];
    lab.run(2);
    expect(angle()).toBeGreaterThan(WIDE_OPEN);
    walk(lab, -3);
    lab.run(1.5);
    expect(angle()).toBe(0);
    expect(heard).toContain('door_close');
    expect(isOpenToEars).toBe(false);
  });

  it('it falls shut in the evening, wherever one is', () => {
    const { lab, angle } = shop;
    walk(lab, 3);
    lab.app.ctx.do({ type: 'clock.set', phase: 'evening' });
    lab.run(2);
    expect(angle()).toBe(0);
  });

  it('another game begins with the door shut', () => {
    const { lab, angle } = shop;
    lab.app.ctx.newGame({ seed: 2 });
    lab.frame();
    expect(angle()).toBe(0);
  });
});

it('without a delivery it falls shut behind whoever goes out', async () => {
  const { lab, angle, outside } = await open();
  for (const { id } of outside()) delete lab.state.shop.cartons[id];
  lab.place(6.5, -2.6);
  walk(lab, 2.4);
  lab.run(2);
  expect(angle()).toBe(0);
});

describe('the sign on an open leaf', () => {
  it.each([['inside', -1.6], ['outside', 1.6], ['in the doorway', 0.1]])('one press from %s shuts the leaf first and then turns it', async (_, z) => {
    const { lab, angle } = await open();
    lab.place(6.5, -2.6);
    walk(lab, 1.4);
    lab.place(6.5, z);
    lab.run(0.3);
    expect(angle()).toBeGreaterThan(WIDE_OPEN);
    // Where the sign usually hangs, or on the leaf: what one points at when one means it.
    lab.lookAt(6.5, 1.74, 0.2);
    if (lab.player.aim?.target.kind !== 'sign') lab.lookAt(5.99, 1.74, -0.32);
    lab.run(0.1);
    expect(lab.player.aim?.target.kind).toBe('sign');
    let turnedAt = -1;
    lab.tap('MouseLeft');
    lab.run(1.2, () => {
      if (turnedAt < 0 && lab.state.clock.phase === 'open') turnedAt = angle();
    });
    expect(lab.state.clock.phase).toBe('open');
    // The leaf is on the last bit of its way when the hand is on its way to the sign.
    expect(turnedAt).toBeLessThan(0.6);
    expect(angle()).toBe(0);
    // It is not opened again by somebody who only stands there.
    lab.run(1);
    expect(angle()).toBe(0);
    expect(heard.filter((sound) => sound === 'door_close')).toHaveLength(1);
  });

  it('goes on being turned while a customer opens the door', async () => {
    const { lab } = await open();
    const { state } = lab;
    state.clock.phase = 'open';
    lab.place(6.5, -1.1, { x: 6.5, y: 1.74, z: 0.2 });
    lab.run(0.2);
    lab.down('MouseLeft');
    lab.run(0.1);
    lab.run(0.7, () => void (state.walking.doors.shop_door = { open: 1, users: [], heldBy: null, until: Infinity, row: 0 }));
    lab.up('MouseLeft');
    expect(state.clock.phase).not.toBe('open');
  });

  it('a shut door is no reason to wait', async () => {
    const { lab } = await open();
    lab.place(6.5, -1.6, { x: 6.5, y: 1.74, z: 0.2 });
    lab.run(0.2);
    lab.tap('MouseLeft', 0.02);
    expect(lab.state.clock.phase).toBe('open');
  });
});
