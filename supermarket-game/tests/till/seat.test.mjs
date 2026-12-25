/**
 * What is in the picture of whoever serves, in windows from upright to very wide: at every counter there is, with
 * somebody small and with somebody tall opposite, everything one needs for the work at hand.
 */
import { Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { furniture } from '../../src/data/index.ts';
import { PIECES } from '../../src/shared/coins.ts';
import { seenOfCards } from '../game/cardboard.ts';
import { openTill, SEVEN } from './shop.mjs';

const WINDOWS = [[600, 800], [750, 800], [800, 600], [800, 500], [1024, 600], [1280, 720], [2560, 1080]];
/** The part of the picture's height below which the slip with the sums lies, on the left where the bag and the drawer are. */
const SLIP = 0.8;

describe('the seat at the counter', () => {
  it('is known for every counter there is', () => {
    expect(furniture.all.filter(({ till }) => till).map(({ id }) => id)).toEqual(['dots_counter']);
  });

  it.each(WINDOWS)('shows all one needs in a window of %i × %i', async (width, height) => {
    const shop = await openTill({ fps: 20, size: { width, height } });
    const { counter, eye } = shop;
    const solid = shop.app.ctx.view.furniture.get(counter.id);
    const matrix = new Matrix4();
    const at = new Vector3();
    const point = (name, x = 0, y = 0, z = 0) => {
      expect(solid.socket(name, matrix), name).toBeTruthy();
      return at.setFromMatrixPosition(matrix).add({ x, y, z });
    };
    const isIn = (what, place) => {
      const { x, y } = at.copy(place).project(eye);
      expect(Math.abs(x), `${what}, across`).toBeLessThan(0.98);
      expect(y, `${what}, up`).toBeLessThan(0.98);
      return (1 - y) / 2;
    };
    const isFree = (what, place) => expect(isIn(what, place), what).toBeLessThan(SLIP);
    const isWhole = (eyes) => {
      for (const [x, y] of [[-0.11, 0], [0.11, 0], [0, 0.05], [0, -0.12]]) isFree(`face ${eyes} m`, { x: counter.x - 0.12 + x, y: eyes + y, z: counter.z + 0.7 });
    };
    for (const eyes of [1.4, 1.74]) {
      shop.visitor(SEVEN.slice(0, 6), { way: 'round' }, 'customer', { eye: eyes, height: eyes + 0.12 });
      shop.until('goods', () => shop.till.belt.length === 6);
      shop.run(0.6);
      isWhole(eyes);
      for (const { at: place, product } of shop.units) if (SEVEN.includes(product)) isIn(product, place);
      isFree('scanner', point('scanner'));
      isFree('tray', point('tray'));
      for (const side of [-0.16, 0.16]) isFree('bag', point('bag', side, 0.34));
      for (const side of [-0.14, 0.14]) isFree('scale', point('scale', side));

      shop.sweep();
      shop.until('cash', () => shop.stage() === 'cash');
      shop.run(0.8);
      isWhole(eyes);
      isFree('tray', point('tray'));
      for (const piece of PIECES) isFree(piece, shop.moneyAt(piece));
      // The head has hardly turned for it where there is room, and nobody loses sight of the customer.
      if (width / height > 1.5) expect(Math.abs(shop.player.pose.heading)).toBeLessThan(0.1);
      shop.serve();
      shop.until('gone', () => shop.till.visits.length === 0);
      shop.empty();
    }
  });

  it.each(WINDOWS)('keeps the cardboard under the arm out of the picture in a window of %i × %i', async (width, height) => {
    const shop = await openTill({ fps: 20, size: { width, height } });
    shop.state.player.hands.left = { kind: 'cards', count: 8 };
    shop.visitor(SEVEN.slice(0, 6), { way: 'round' });
    shop.until('goods', () => shop.till.belt.length === 6);
    const seen = () => seenOfCards(shop.player, width / height).length;
    expect(seen()).toBe(0);
    shop.sweep();
    shop.until('cash', () => shop.stage() === 'cash');
    shop.run(0.8);
    expect(seen()).toBe(0);
  });

  it('goes along when the window is pulled narrower, and leaves alone who has turned the head', async () => {
    const shop = await openTill({ fps: 20, size: { width: 1280, height: 720 } });
    shop.visitor(SEVEN.slice(0, 3), { way: 'round' });
    shop.sweep();
    shop.until('cash', () => shop.stage() === 'cash');
    shop.run(0.8);
    const before = shop.player.pose.heading;
    shop.resize(600, 800);
    shop.run(0.6);
    expect(shop.player.pose.heading).toBeGreaterThan(before + 0.05);
    shop.move(200, 0);
    shop.run(0.1);
    const { heading } = shop.player.pose;
    shop.resize(500, 800);
    shop.run(0.6);
    expect(shop.player.pose.heading).toBeCloseTo(heading, 5);
  });
});
