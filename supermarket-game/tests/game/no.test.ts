/** What a press is answered with when it is not possible, and which button means what is in the hands. */
import { describe, expect, it } from 'vitest';
import { insideOf } from '../../src/sim/state/shop';
import { carriedBy } from '../../src/sim/systems/cartons';
import { before, hold, PEAS, place, put, rowOf, startStocking, TEA } from '../stock/shelf';
import type { Lab } from './lab';

const SIGN = { x: 6.5, y: 1.74, z: 0.2 };

async function shelf() {
  const lab = await startStocking();
  const row = rowOf(lab, 2) as [string, string, string, string];
  for (const id of row) put(lab, id, null, 0);
  return { lab, row };
}
const close = (lab: Lab) => {
  const carton = carriedBy(lab.state, 0);
  if (!carton) throw new Error('Nothing in the hands');
  carton.open = false;
  return carton;
};

describe('a refused press', () => {
  it('shakes the card once, moves the hands and never the eyes, and is heard', async () => {
    const { lab, row: [a] } = await shelf();
    put(lab, a, TEA, 5);
    hold(lab, PEAS, 12);
    before(lab, a);
    lab.run(0.6);
    const { player } = lab.app.ctx;
    const [eye, held] = [{ ...player.eye }, player.carry.held?.y ?? 0];
    expect(lab.prompt?.refused).toBeUndefined();
    lab.down('MouseLeft');
    lab.frame();
    expect(lab.cues).toEqual(['refuse']);
    const times = lab.prompt?.refused;
    expect(times).toBeGreaterThan(0);
    let lowest = held;
    for (let i = 0; i < 30; i++) {
      lab.frame();
      lowest = Math.min(lowest, player.carry.held?.y ?? held);
      expect(Math.hypot(player.eye.x - eye.x, player.eye.y - eye.y, player.eye.z - eye.z)).toBeLessThan(1e-3);
      expect(lab.prompt?.refused).toBe(times);
    }
    expect(held - lowest).toBeGreaterThan(0.006);
    expect(held - lowest).toBeLessThan(0.025);
    expect(player.carry.held?.y).toBeCloseTo(held, 2);
  });

  it('can be read for a second, though one looks somewhere else by then, and goes as soon as something works', async () => {
    const { lab, row: [a, b] } = await shelf();
    put(lab, a, TEA, 5);
    hold(lab, PEAS, 12);
    before(lab, a);
    lab.run(0.6);
    lab.tap('MouseLeft');
    before(lab, b);
    lab.run(0.7);
    expect(JSON.stringify(lab.prompt)).toContain('This place holds');
    lab.run(0.5);
    expect(JSON.stringify(lab.prompt)).not.toContain('This place holds');
    before(lab, a);
    lab.run(0.2);
    lab.tap('MouseLeft');
    before(lab, b);
    lab.tap('MouseLeft');
    lab.frame();
    expect(JSON.stringify(lab.prompt)).not.toContain('This place holds');
  });

  it('at something that is only too far away says so; at a wall it is nothing', async () => {
    const { lab } = await shelf();
    const { state } = lab;
    state.clock.phase = 'morning';
    lab.place(6.5, -3.3, SIGN);
    lab.run(0.2);
    expect(lab.prompt).toBeNull();
    lab.tap('MouseLeft');
    expect(state.clock.phase).toBe('morning');
    expect(lab.cues).toEqual(['refuse']);
    expect(lab.prompt).toMatchObject({ offers: [], reason: 'Too far away' });
    lab.run(1.8);
    lab.place(6.5, -3.3, { x: 7.8, y: 2.2, z: -1 });
    lab.run(0.2);
    lab.tap('MouseLeft');
    expect(lab.cues).toEqual(['refuse']);
    expect(lab.prompt).toBeNull();
  });

  it('a price that goes no lower says so', async () => {
    const { lab, row: [a] } = await shelf();
    put(lab, a, PEAS, 20);
    lab.app.ctx.do({ type: 'price.set', product: PEAS, price: 5 });
    const { x, y, z } = place(lab, a);
    lab.place(x, z + 0.9, { x, y: y - 0.021, z: z + 0.01 });
    lab.run(0.3);
    lab.turn(-1);
    lab.frame();
    expect(lab.cues).toEqual(['refuse']);
    expect(lab.prompt?.offers.find(({ key }) => key === 'MouseWheel')?.unless).toMatch(/next to nothing/);
  });
});

describe('the left button uses what is in the hands', () => {
  it('opens a closed carton wherever one looks, and the other key does so where nothing else is on it', async () => {
    for (const key of ['MouseLeft', 'KeyE']) {
      const { lab } = await shelf();
      hold(lab, PEAS, 12);
      const carton = close(lab);
      lab.place(4, -1.7, { x: 4, y: 0, z: -2.7 });
      lab.run(0.3);
      expect(lab.offers.map(({ key: at, verb }) => [at, verb])).toEqual([['MouseLeft', 'Open the carton'], ['MouseRight', 'Put down']]);
      lab.tap(key);
      expect(carton.open).toBe(true);
    }
  });

  it('one press, held, goes from a closed carton to an empty one', async () => {
    const { lab, row: [a] } = await shelf();
    hold(lab, PEAS, 12);
    const carton = close(lab);
    before(lab, a);
    lab.run(0.3);
    lab.down('MouseLeft');
    lab.run(2.2);
    expect(carton).toMatchObject({ open: true, count: 0 });
    // And not one step further: to flatten it is a press of its own.
    expect(carriedBy(lab.state, 0)?.id).toBe(carton.id);
  });

  it('with a closed one before a free place the key for what one looks at keeps nothing', async () => {
    const { lab, row: [a] } = await shelf();
    hold(lab, PEAS, 12);
    const carton = close(lab);
    before(lab, a);
    lab.run(0.3);
    lab.tap('KeyE');
    expect(carton.open).toBe(true);
    expect(lab.events.map(({ type }) => type)).not.toContain('slot.reserved');
    lab.run(0.3);
    lab.tap('KeyE');
    expect(lab.events.map(({ type }) => type)).toContain('slot.reserved');
  });
});

describe('a pile', () => {
  it('means the one on top, wherever one points at it', async () => {
    const { lab } = await shelf();
    const [low, high] = Object.values(lab.state.shop.cartons).filter(({ kind }) => kind === 'carton');
    if (!low || !high) throw new Error('Two cartons are needed');
    Object.assign(low, { product: PEAS, count: 12, at: { where: 'floor', x: 4, y: 0, z: -2.6, heading: 0 } });
    Object.assign(high, { product: PEAS, count: 12, at: { where: 'floor', x: 4, y: insideOf(low).h, z: -2.6, heading: 0 } });
    lab.place(4, -1.6, { x: 4, y: 0.1, z: -2.5 });
    lab.run(0.2);
    const target = lab.app.ctx.player.aim?.target;
    expect(target).toEqual({ kind: 'carton', carton: high.id });
    lab.tap('MouseLeft');
    expect(carriedBy(lab.state, 0)?.id).toBe(high.id);
  });
});

describe('the sign in the door', () => {
  it('opens with one press, and a second one does not close again: that is held', async () => {
    const { lab } = await shelf();
    lab.state.clock.phase = 'morning';
    lab.place(6.5, -0.95, SIGN);
    lab.run(0.2);
    lab.tap('MouseLeft');
    expect(lab.state.clock.phase).toBe('open');
    lab.tap('MouseLeft');
    lab.run(1);
    expect(lab.state.clock.phase).toBe('open');
    expect(lab.offers[0]).toMatchObject({ verb: 'Close the shop', hold: true });
    lab.down('MouseLeft');
    lab.run(0.6);
    expect(lab.state.clock.phase).not.toBe('open');
  });

  it('goes along with the leaf', async () => {
    const { lab } = await shelf();
    const { player } = lab.app.ctx;
    const where = () => [...(player.things.of('sign')?.boxes(lab.app.ctx, 1) ?? [])][0];
    expect(where()).toMatchObject({ x: SIGN.x, z: SIGN.z });
    lab.place(6.5, -0.4, { x: 6.5, y: 1.6, z: 3 });
    lab.run(1.2);
    const open = where();
    // Inwards, and beside whoever stands in the doorway.
    expect(open?.z).toBeLessThan(-0.2);
    expect(open?.x).toBeLessThan(6.1);
  });

  it('does not swing away from whoever walks up to it, lets them out all the same, and can be turned in the open door', async () => {
    const { lab } = await shelf();
    const { state, app: { ctx: { player } } } = lab;
    state.clock.phase = 'morning';
    const angle = () => [...(player.things.of('sign')?.boxes(lab.app.ctx, 1) ?? [])][0]?.heading ?? 0;
    lab.place(6.5, -3.6, SIGN);
    lab.run(0.1);
    lab.down('KeyW');
    while (state.player.z < -2.1) lab.run(1 / 60, () => lab.lookAt(SIGN.x, SIGN.y, SIGN.z));
    expect(angle()).toBe(0);
    lab.up('KeyW');
    lab.run(0.3);
    expect(player.pose.z).toBeGreaterThan(-2.1);
    expect(angle()).toBe(0);
    expect(lab.offers[0]).toMatchObject({ verb: 'Open the shop', unless: null });
    // On and out into the street, without a stop.
    lab.down('KeyW');
    lab.run(0.75);
    expect(angle()).toBeGreaterThan(1.4);
    lab.up('KeyW');
    lab.place(6.5, -0.8, SIGN);
    lab.run(0.3);
    expect(angle()).toBeGreaterThan(1.4);
    // The leaf is shut first, in the same movement.
    lab.tap('MouseLeft');
    lab.run(0.6);
    expect(state.clock.phase).toBe('open');
    expect(angle()).toBeLessThan(0.3);
  });

  describe.each([['closed', false], ['open', true]])('with a full carton in the hands, %s', (_, isOpen) => {
    // Before the shut leaf, and in the open doorway from inside and from outside.
    it.each([[-1.3, 0, true], [-0.8, -0.4, false], [1.5, 0.6, false]])('says why it cannot be turned, from z %d', async (z, by, isShut) => {
      const { lab } = await shelf();
      const { state } = lab;
      state.clock.phase = 'morning';
      hold(lab, PEAS, 12);
      const carton = close(lab);
      carton.open = isOpen;
      if (!isShut) {
        lab.place(6.5, by, SIGN);
        lab.run(1);
      }
      lab.place(6.5, z, SIGN);
      lab.run(0.1);
      expect(lab.player.aim?.target.kind).toBe('sign');
      // In the open doorway nobody asked yet, and it says nothing of itself.
      expect(lab.offers.some(({ unless }) => unless !== null)).toBe(isShut);
      lab.cues.length = 0;
      lab.tap('MouseLeft');
      expect(lab.cues).toEqual(['refuse']);
      expect(JSON.stringify(lab.prompt)).toContain('Put the carton down first');
      lab.run(1);
      expect(state.clock.phase).toBe('morning');
      expect(carton.open).toBe(isOpen);
    });
  });
});
