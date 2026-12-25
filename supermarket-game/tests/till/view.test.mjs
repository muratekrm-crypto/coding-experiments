/** What one sees at a counter, by numbers: nothing stays behind, nothing is lost, and one can go away at any time. */
import { Matrix4, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { usualClerk } from '../../src/data/tills.ts';
import { standAt } from '../../src/sim/state/tills.ts';
import { createMeter } from '../lib/effort.ts';
import { describeOnce } from '../lib/once.mjs';
import { FASTEST, NEEDS, openTill, PRACTISED, SEVEN } from './shop.mjs';

/** Money on its way or at rest, besides what is in the drawer. */
const moneyIn = (shop) => [...shop.things].filter(({ name }) => /^(coin|note)_/.test(name)).length;
const isPaying = ({ visit }) => visit?.stage === 'cash' || visit?.stage === 'purse';

/** Pictures in a second where only one of them matters. */
const FEW = 30;

/** Serves somebody from the first unit to the goodbye, and does something else in between. */
async function interrupted(way, at, what) {
  const shop = await openTill({ fps: FEW });
  const empty = shop.counts();
  const { frame } = shop;
  let time = 0;
  shop.frame = (dt = 1 / FEW) => {
    frame(dt);
    time += dt;
    if (time < at || time - dt >= at) return;
    for (const code of ['MouseLeft', 'Space']) shop.up(code);
    what(shop, frame);
  };
  shop.visitor(SEVEN.slice(0, 5), { way });
  for (let i = 0; i < 100 && !shop.types().includes('till.done'); i++) {
    if (shop.visit) shop.serve();
    else shop.run(0.1);
  }
  shop.run(1.5);
  expect(shop.types()).toContain('till.done');
  expect(shop.counts()).toEqual(empty);
  expect([shop.hands.doing('left'), shop.hands.doing('right')]).toEqual([null, null]);
}

const MOMENTS = Array.from({ length: 24 }, (_, i) => 0.4 + i * 0.37);
/** Milliseconds. These take three seconds, but not on a machine that is busy with something else. */
const PATIENCE = 90_000;

describeOnce('a counter with a customer', NEEDS, () => {
  it('has nothing left over after one more, paid in cash or by card', async () => {
    const shop = await openTill({ fps: FEW });
    const empty = shop.counts();
    for (let n = 0; n < 12; n++) {
      shop.visitor(SEVEN.slice(n % 3, 7), { way: ['round', 'card', 'small'][n % 3] });
      shop.serve(n % 2 ? FASTEST : PRACTISED);
      shop.run(2.4);
      expect(shop.counts(), `after ${n + 1}`).toEqual(empty);
      shop.empty();
    }
  }, PATIENCE);

  it('is the same with somebody else behind it, whose mistakes included', async () => {
    const shop = await openTill({ stands: false, fps: FEW });
    const { counter } = shop;
    const { ctx } = shop.app;
    shop.place(counter.x - 1.6, counter.z + 1.6, { x: counter.x, y: 1.2, z: counter.z });
    shop.run(0.2);
    const empty = shop.counts();
    const { id } = ctx.do({ type: 'body.place', body: { look: 'fenwick', ...standAt(counter, 'operator'), heading: 0 } });
    expect(ctx.do({ type: 'till.enter', till: counter.id, by: id, clerk: { ...usualClerk, mistakes: 0.6 } }).ok).toBe(true);
    for (let n = 0; n < 9; n++) {
      const customer = shop.visitor(SEVEN.slice(n % 3, 7), { way: ['round', 'card', 'small'][n % 3] });
      if (n % 4 === 2) shop.until('something torn', () => (shop.till.belt.length > 1 ? (shop.till.belt[1].torn = true) : false));
      shop.until('the bag', () => shop.events.some(({ type, customer: who }) => type === 'till.done' && who === customer), 60);
      expect([shop.hands.doing('left'), shop.hands.doing('right')]).toEqual([null, null]);
      shop.run(2.4);
      expect(shop.counts(), `after ${n + 1}`).toEqual(empty);
      ctx.do({ type: 'body.remove', id: customer });
    }
    expect(shop.types()).toContain('till.mistaken');
  }, PATIENCE);

  it('costs a picture next to nothing, and no more with the twentieth customer than with the first', async () => {
    let meter = null;
    const shop = await openTill({
      fps: FEW,
      around(checkout) {
        const { frame } = checkout;
        checkout.frame = (...all) => (meter ? meter.run(() => frame(...all)) : frame(...all));
        return checkout;
      },
    });
    const serve = (count) => {
      for (let n = 0; n < count; n++) {
        shop.visitor(SEVEN, { way: n % 2 ? 'card' : 'round' });
        shop.serve(FASTEST);
        shop.run(2.4);
        shop.empty();
      }
    };
    const costs = [0, 18].map((before) => {
      serve(before);
      meter = createMeter();
      serve(2);
      const cost = meter.usual();
      meter = null;
      return cost;
    });
    // Of the six milliseconds there are for everything.
    expect(costs[0]).toBeLessThan(0.3);
    expect(costs[1]).toBeLessThan(costs[0] * 1.5 + 0.02);
  }, PATIENCE);

  it('has one outline around all that stands on it, and none for whoever stands behind it', async () => {
    const shop = await openTill({ stands: false });
    const marked = () => [...shop.things].filter(({ isMarked }) => isMarked).length;
    const { x, z } = shop.counter;
    shop.place(x, z - 1.2, { x, y: 0.9, z: z - 0.3 });
    shop.run(0.2);
    expect(shop.offers.map(({ verb }) => verb)).toEqual(['Serve here']);
    expect(marked()).toBeGreaterThan(5);
    shop.tap('KeyE');
    shop.run(0.5);
    expect(marked()).toBe(0);
  });

  it('is taken over by whoever steps behind it and looks at the one who waits, but not from before it', async () => {
    const shop = await openTill({ stands: false });
    const id = shop.visitor(SEVEN);
    shop.run(0.3);
    const [{ x, z }, them] = [shop.counter, shop.state.bodies[id]];
    const face = { x: them.x, y: 1.4, z: them.z };
    shop.place(them.x, them.z + 1.2, face);
    shop.run(0.2);
    expect(shop.offers.map(({ verb }) => verb)).not.toContain('Serve here');
    shop.place(x, z - 1.1, face);
    shop.run(0.2);
    expect(shop.offers.map(({ verb }) => verb)).toEqual(['Serve here']);
    shop.tap('KeyE');
    shop.run(0.1);
    expect(shop.till.operator).toBe(0);
  });

  it('can be left at any moment, and one goes on where one was', async () => {
    for (const [i, at] of MOMENTS.entries()) {
      await interrupted(i % 2 ? 'card' : 'round', at, ({ app: { ctx }, till }, frame) => {
        ctx.player.act({ type: 'till.leave' });
        for (let n = 0; n < 50; n++) frame();
        ctx.player.act({ type: 'till.enter', till: till.id });
        for (let n = 0; n < 30; n++) frame();
      });
    }
  }, PATIENCE);

  it('is the same after a load at any moment', async () => {
    for (const [i, at] of MOMENTS.entries()) {
      await interrupted(i % 2 ? 'card' : 'round', at, (shop, frame) => {
        shop.app.ctx.load(JSON.parse(JSON.stringify(shop.state)));
        frame();
        expect(moneyIn(shop)).toBe(isPaying(shop) && shop.visit.payer.way !== 'card' ? shop.visit.tendered.length + shop.visit.given.length : 0);
      });
    }
  }, PATIENCE);

  it('rings up one thing for one press, also if a picture without time comes in between', async () => {
    const shop = await openTill();
    shop.visitor(SEVEN);
    shop.until('goods', () => shop.till.belt.length > 3);
    shop.down('MouseLeft');
    for (const dt of [0, 1 / 60, 0, 0, 1 / 60]) shop.frame(dt);
    shop.up('MouseLeft');
    shop.run(0.5);
    expect(shop.visit.rung).toHaveLength(1);
  });

  it('hands over with one tap and leaves the goods of the next one alone, unless Space stays down', async () => {
    for (const [code, seconds, isHeld] of [['MouseLeft', 0.06], ['Space', 0.06], ['Space', 0.25], ['Space', 1.2, true]]) {
      const shop = await openTill();
      const first = shop.visitor(SEVEN.slice(0, 2), { way: 'exact' });
      shop.visitor(SEVEN.slice(2, 6), {}, 'queue');
      shop.sweep();
      shop.until('the goods of the next one', () => shop.stage() === 'cash' && shop.till.belt.length === 4);
      shop.run(0.4);
      shop.down(code);
      shop.run(seconds);
      shop.up(code);
      shop.run(0.4);
      expect(shop.visit.customer, `${code} ${seconds} s`).not.toBe(first);
      if (isHeld) expect(shop.visit.rung.length).toBeGreaterThan(1);
      else expect(shop.visit.rung, `${code} ${seconds} s`).toEqual([]);
    }
  });

  it('lets nothing fly ahead of the hand that comes for it', async () => {
    const shop = await openTill();
    shop.visitor(SEVEN);
    shop.until('all of it on the belt', () => shop.till.belt.length === SEVEN.length);
    shop.run(1);
    const pads = new Vector3();
    const matrix = new Matrix4();
    for (let i = 0; i < 4; i++) {
      const { product } = shop.till.belt[0].unit;
      const unit = [...shop.units].find((one) => one.product === product && one.kind === 'till');
      const from = unit.at.clone();
      shop.down('MouseLeft');
      shop.run(0.08);
      // The belt may still have moved it a little.
      expect(unit.at.distanceTo(from), `${product} lies still`).toBeLessThan(0.008);
      shop.up('MouseLeft');
      shop.run(0.05);
      pads.setFromMatrixPosition(shop.hands.placeOf('right', 'pads', matrix));
      expect(unit.at.distanceTo(from), `${product} is on its way`).toBeGreaterThan(0.01);
      expect(pads.distanceTo(unit.at), `${product} goes with the hand`).toBeLessThan(0.24);
      shop.run(0.4);
    }
  });

  it('has the receipt torn off by the left hand, and in its palm before the first coin', async () => {
    for (const way of ['round', 'card']) {
      const shop = await openTill();
      const paper = () => [...shop.things].filter(({ name }) => name === 'receipt_line').map(({ at }) => at);
      const palm = () => new Vector3().setFromMatrixPosition(shop.hands.placeOf('left', 'palm', new Matrix4()));
      shop.visitor(SEVEN.slice(0, 4), { way });
      shop.sweep();
      if (way === 'card') {
        shop.until('the card', () => shop.stage() === 'card');
        shop.press('Space', 0.1);
      }
      shop.until('the receipt', () => shop.hands.doing('left') === 'tear');
      const before = paper().length;
      shop.run(0.42);
      // The strip in the palm, and the stub in the slot.
      expect(paper().filter((at) => at.distanceTo(palm()) < 0.12).length, way).toBeGreaterThan(8);
      expect(paper().length).toBe(before);
    }
  });

  it('has somebody opposite who says good morning with the eyes, and looks at the clock when it takes too long', async () => {
    const shop = await openTill({ fps: FEW });
    const customer = shop.visitor(SEVEN.slice(0, 2), { patience: 25 });
    shop.run(0.5);
    expect(shop.looks.get(customer).distanceTo(shop.eye.position)).toBeLessThan(0.05);
    const clock = Object.values(shop.state.shop.furniture).find(({ kind }) => kind === 'wall_clock');
    shop.until('impatience', () => shop.types().includes('till.waited'), 30);
    shop.run(0.6);
    const { x, y, z } = shop.looks.get(customer);
    expect([x, z]).toEqual([clock.x, clock.z]);
    expect(y).toBeGreaterThan(2);
    shop.run(1.2);
    expect(shop.looks.get(customer).distanceTo(shop.eye.position)).toBeLessThan(0.05);

    // Somebody behind them: now and then over the shoulder.
    const next = shop.state.bodies[shop.visitor(SEVEN.slice(3, 5), { patience: 90 }, 'queue')];
    let glances = 0;
    shop.until('gone', () => {
      const at = shop.looks.get(customer);
      if (at && Math.hypot(at.x - next.x, at.z - next.z) < 0.05) glances++;
      return shop.types().includes('till.abandoned');
    }, 30);
    expect(glances).toBeGreaterThan(5);
    expect(glances / FEW).toBeLessThan(6);
  });

  it('has their whole face in the picture, however tall they are, and all money while change is counted', async () => {
    const shop = await openTill({ fps: FEW });
    const { x, z } = shop.counter;
    /** 0 is the upper edge of the picture, 1 the lower one. */
    const heightOf = (place) => (1 - new Vector3().copy(place).project(shop.eye).y) / 2;
    for (const eye of [1.4, 1.52, 1.65, 1.74]) {
      shop.visitor(SEVEN.slice(0, 3), { way: 'round' }, 'customer', { eye, height: eye + 0.12 });
      const eyes = () => heightOf({ x: x - 0.12, y: eye, z: z + 0.72 });
      shop.until('goods', () => shop.till.belt.length === 3);
      expect(eyes(), `${eye} m, goods`).toBeGreaterThan(0.085);
      shop.sweep();
      shop.until('cash', () => shop.stage() === 'cash');
      shop.run(0.7);
      expect(eyes(), `${eye} m, money`).toBeGreaterThan(0.085);
      expect(eyes(), `${eye} m, money`).toBeLessThan(0.3);
      for (const piece of [5, 5000]) expect(heightOf(shop.moneyAt(piece)), `${eye} m, ${piece}`).toBeLessThan(0.78);
      shop.serve();
      shop.until('gone', () => shop.till.visits.length === 0);
      shop.empty();
    }
  });

  it('takes a price that is typed, or that the customer remembers', async () => {
    const shop = await openTill();
    shop.visitor(SEVEN.slice(0, 2));
    shop.until('goods', () => shop.till.belt.length === 2);
    shop.till.belt[0].torn = true;
    shop.press('MouseLeft', 0.4);
    expect(shop.visit.rung).toHaveLength(0);
    // Without a price they are asked, and with it the thing is rung up.
    shop.press('Space', 0.4);
    expect(shop.visit.rung).toHaveLength(0);
    shop.press('Space', 0.4);
    expect(shop.visit.rung).toHaveLength(1);
    expect(shop.visit.record.mistakes).toEqual([]);
  });

  it('has a basket for what nobody wanted, and the player takes it along and back', async () => {
    const shop = await openTill();
    const { ctx } = shop.app;
    const empty = shop.counts();
    const customer = shop.visitor(SEVEN.slice(0, 4), { patience: 60 });
    shop.until('goods', () => shop.till.belt.length === 4);
    shop.press('MouseLeft', 0.5);
    ctx.do({ type: 'till.quit', by: customer });
    shop.run(1);
    expect(shop.till.returns).toHaveLength(4);
    expect(shop.counts().basket).toBe(1);
    const inBasket = () => [...shop.units].filter(({ kind, product }) => (kind === 'till' || kind === 'basket') && SEVEN.includes(product));
    expect(inBasket()).toHaveLength(4);
    // On the floor, not in it, though the basket was on its way when they came: 2 cm of the lowest are its bottom.
    for (const { at } of inBasket()) expect(at.y).toBeGreaterThan(0);

    ctx.player.act({ type: 'till.leave' });
    expect(ctx.player.act({ type: 'till.collect', till: shop.till.id }).ok).toBe(true);
    shop.run(0.6);
    const hand = shop.eye.position;
    for (const { kind, at } of inBasket()) {
      expect(kind).toBe('basket');
      expect(Math.hypot(at.x - hand.x, at.z - hand.z)).toBeLessThan(0.75);
      expect(hand.y - at.y).toBeGreaterThan(0.4);
    }
    // It is there after a load as well.
    ctx.load(JSON.parse(JSON.stringify(shop.state)));
    shop.run(0.2);
    expect(inBasket()).toHaveLength(4);
    // One on the arm, and one below the shelf.
    expect(shop.counts().basket).toBe(2);

    expect(ctx.player.act({ type: 'till.deposit', till: shop.till.id }).ok).toBe(true);
    shop.run(0.6);
    expect(inBasket().map(({ kind }) => kind)).toEqual(['till', 'till', 'till', 'till']);
    expect(shop.state.player.hands.left).toBeNull();
    expect(shop.counts()).toEqual(empty);
  });

  it('keeps the basket below its shelf as long as nothing is in it', async () => {
    const shop = await openTill();
    const { counter } = shop;
    const basket = () => {
      const { at } = [...shop.things].find(({ name }) => name === 'basket');
      return { x: at.x - counter.x, y: at.y, z: at.z - counter.z };
    };
    const isUnder = ({ x, y, z }) => Math.abs(x) < 0.15 && y > 0.1 && y < 0.3 && z > -0.3;
    shop.run(0.1);
    expect(isUnder(basket())).toBe(true);
    shop.visitor(SEVEN.slice(0, 2), { patience: 60 });
    shop.until('goods', () => shop.till.belt.length === 2);
    shop.till.belt[0].unwanted = true;
    shop.app.ctx.player.act({ type: 'till.putAside', unit: shop.till.belt[0].id });
    shop.run(1.5);
    expect(shop.till.returns).toHaveLength(1);
    const stands = basket();
    expect(stands.y).toBeCloseTo(0, 2);
    const lies = [...shop.units].find(({ kind, at }) => kind === 'till' && Math.hypot(at.x - counter.x - stands.x, at.z - counter.z - stands.z) < 0.2);
    expect(lies.at.y).toBeGreaterThan(0);
    // Somebody else brings the things back.
    const { x, z } = standAt(counter, 'operator');
    const { id } = shop.app.ctx.do({ type: 'body.place', body: { look: 'fenwick', x: x + 0.6, z, heading: 0 } });
    expect(shop.app.ctx.do({ type: 'till.collect', by: id, till: shop.till.id }).ok).toBe(true);
    shop.run(1);
    expect(isUnder(basket())).toBe(true);
  });
});
