/** Everything that moves at a counter, picture by picture: nothing jumps, nothing is there twice, and nobody opposite twitches. */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { expect, it, onTestFinished } from 'vitest';
import { products } from '../../src/data/index.ts';
import { picturesWith } from '../../src/game/till/pictures.ts';
import { describeOnce } from '../lib/once.mjs';
import { FASTEST, keyOf, NEEDS, openTill, PRACTISED, SEVEN, watchJumps } from './shop.mjs';

const [TINS, JAM, TEA] = SEVEN;

const unpacked = (shop, count) => {
  shop.until('goods', () => shop.till.belt.length === count);
  shop.run(0.5);
};
const comesBack = (shop) => {
  shop.press('KeyE', 0.8);
  shop.app.ctx.player.act({ type: 'till.enter', till: shop.till.id });
  shop.run(0.8);
};
const isAtTheMoney = (shop) => {
  shop.until('cash', () => shop.stage() === 'cash');
  shop.run(0.6);
};

/** What does not go smoothly at a counter. */
const TROUBLES = {
  'too much money, some of it taken back': (shop) => {
    shop.visitor(SEVEN);
    shop.sweep();
    isAtTheMoney(shop);
    for (const code of ['Digit5', 'Digit6', 'MouseRight', 'Digit3']) shop.press(code, 0.35);
    shop.count(0.2);
    shop.press(keyOf(100), 0.3);
    shop.press('Space', 0.1);
    shop.run(4);
  },
  'a torn label, and something nobody wants after all': (shop) => {
    shop.visitor(SEVEN.slice(0, 5));
    unpacked(shop, 5);
    shop.till.belt[0].torn = true;
    shop.press('MouseLeft', 0.6);
    for (const _ of ['asks', 'types']) shop.press('Space', 0.5);
    shop.till.belt[1].doubts = shop.state.tick + 1;
    shop.run(0.5);
    for (let i = 0; i < 6; i++) shop.press('MouseLeft', 0.45);
    shop.run(1);
  },
  'somebody who steps out among the goods and among the money': (shop) => {
    shop.visitor(SEVEN);
    unpacked(shop, 7);
    shop.press('MouseLeft', 0.3);
    comesBack(shop);
    while (shop.stage() === 'goods') shop.press('MouseLeft', 0.4);
    isAtTheMoney(shop);
    shop.press('Digit5', 0.35);
    comesBack(shop);
    shop.count(0.3);
    shop.press('Space', 0.1);
    shop.run(3);
  },
  'the scale': (shop) => {
    for (const id of [JAM, TEA]) products.get(id).loose = true;
    onTestFinished(() => {
      for (const id of [JAM, TEA]) products.get(id).loose = false;
    });
    shop.visitor([JAM, JAM, JAM, TINS]);
    unpacked(shop, 4);
    for (let i = 0; i < 2; i++) {
      shop.press('MouseLeft', 1.2);
      shop.press(`Digit${picturesWith(JAM).indexOf(JAM) + 1}`, 1);
    }
    shop.run(2);
  },
  'nobody who serves': (shop) => {
    shop.visitor(SEVEN.slice(0, 5), { patience: 6 });
    shop.until('gone', () => shop.types().includes('till.abandoned'), 30);
    shop.run(2);
  },
};

/** What people may do from one picture to the next if they did next to nothing before and after it: metres. Coming out of a pocket is the quickest. */
const SUDDEN = { crown: 0.02, grip_r: 0.06, grip_l: 0.045, basket: 0.06 };
/** The same in radians. */
const TURNED = 0.7;

/** Follows somebody from now on. The answer tells what of them has jumped. */
function watchTwitches(shop, id) {
  const { frame } = shop;
  const { people } = shop.app.ctx.view;
  const ways = new Map(Object.keys(SUDDEN).map((name) => [name, []]));
  const twitches = [];
  const matrix = new Matrix4();
  const middle = (steps) => steps[1] / Math.max(1e-6, steps[0], steps[2]);
  shop.frame = (dt) => {
    frame(dt);
    for (const [name, way] of ways) {
      if (!people.socket(id, name, matrix)) {
        way.length = 0;
        continue;
      }
      way.push({ at: new Vector3().setFromMatrixPosition(matrix), turn: new Quaternion().setFromRotationMatrix(matrix) });
      if (way.length > 4) way.shift();
      if (way.length < 4) continue;
      const pairs = [0, 1, 2].map((i) => [way[i], way[i + 1]]);
      const steps = pairs.map(([one, next]) => one.at.distanceTo(next.at));
      const turns = pairs.map(([one, next]) => one.turn.angleTo(next.turn));
      const isSudden = (steps[1] > SUDDEN[name] && middle(steps) > 2.2) || (turns[1] > TURNED && middle(turns) > 2.2);
      if (isSudden) twitches.push(`${name} by ${(steps[1] * 1000).toFixed()} mm and ${turns[1].toFixed(1)} rad after ${shop.types().at(-1)}`);
    }
  };
  return twitches;
}

describeOnce('what moves at a counter', [...NEEDS, 'src/render/people'], () => {
  it.each([['unhurried', 0.6], ['practised', 0.3], ['fast', 0.12]])('goes into the bag once, and there it stays (%s)', async (_, every) => {
    const shop = await openTill();
    shop.visitor(SEVEN);
    unpacked(shop, 7);
    /** How deep each of them has been, once it is over the edge: metres above the floor. */
    const deepest = new Map();
    let [most, high] = [0, 0];
    const { frame } = shop;
    shop.frame = (dt) => {
      frame(dt);
      if (shop.stage() !== 'goods') return;
      for (const unit of shop.units) {
        const isInside = Math.hypot(unit.at.x - shop.counter.x - 0.49, unit.at.z - shop.counter.z + 0.2) < 0.14;
        if (!deepest.has(unit) && (!isInside || unit.at.y > 0.94)) continue;
        const before = deepest.get(unit) ?? unit.at.y;
        if (unit.at.y - before > most) [most, high] = [unit.at.y - before, unit.at.y];
        deepest.set(unit, Math.min(before, unit.at.y));
      }
    };
    while (shop.stage() === 'goods') shop.press('MouseLeft', every);
    expect(deepest.size).toBeGreaterThan(4);
    expect(most, `up to ${high} m`).toBeLessThan(0.002);
  });

  it.each([['practised', PRACTISED], ['fast', FASTEST]])('never jumps from one place to another (%s)', async (_, how) => {
    for (const way of ['round', 'card', 'small']) {
      const shop = await openTill();
      const jumps = watchJumps(shop);
      shop.visitor(SEVEN, { way, generous: 1 });
      shop.visitor(SEVEN.slice(2, 5), {}, 'queue');
      shop.serve(how);
      shop.run(3);
      expect(jumps, way).toEqual([]);
    }
  });

  it.each(Object.keys(TROUBLES))('never jumps with %s', async (name) => {
    const shop = await openTill();
    const jumps = watchJumps(shop);
    TROUBLES[name](shop);
    expect(jumps).toEqual([]);
  });

  it.each([
    ['notes', 'round', PRACTISED], ['coins', 'small', FASTEST], ['a card', 'card', PRACTISED],
    // Hardly taller than the counter.
    ['the smallest child', 'small', FASTEST, { look: 'child_plaits', eye: 0.95, height: 1.11 }],
  ])('comes out of real hands without a jump, and whoever they belong to moves smoothly (%s)', async (_, way, how, body = {}) => {
    const shop = await openTill({ people: true });
    const jumps = watchJumps(shop);
    // More than there is room for on the top of a basket.
    const names = [...SEVEN, ...SEVEN.slice(0, 3)];
    const twitches = watchTwitches(shop, shop.visitor(names, { way, generous: 1 }, 'customer', body));
    shop.visitor(SEVEN.slice(2, 5), {}, 'queue');
    shop.serve(how);
    shop.run(3);
    expect(jumps).toEqual([]);
    expect(twitches).toEqual([]);
  });

  it('lets people say what they do not want, and that is a movement as well', async () => {
    const shop = await openTill({ people: true });
    const jumps = watchJumps(shop);
    const twitches = watchTwitches(shop, shop.visitor(SEVEN.slice(0, 4)));
    unpacked(shop, 4);
    shop.till.belt[1].doubts = shop.state.tick + 1;
    shop.run(2);
    expect(shop.types()).toContain('till.declined');
    expect(jumps).toEqual([]);
    expect(twitches).toEqual([]);
  });

  it.each(['round', 'card'])('is a bag that comes into an open hand, which goes for it when it is time (%s)', async (way) => {
    const shop = await openTill({ people: true });
    const customer = shop.visitor(SEVEN, { way });
    const matrix = new Matrix4();
    /** The left hand: where it is, and how much its palm looks up. The first axis of that socket goes out of its back. */
    const pictures = [];
    const { frame } = shop;
    shop.frame = (dt) => {
      frame(dt);
      if (!shop.types().includes('till.paid') || !shop.app.ctx.view.people.socket(customer, 'grip_l', matrix)) return;
      pictures.push({ at: new Vector3().setFromMatrixPosition(matrix), up: -matrix.elements[1], isTaken: shop.types().includes('till.bagTaken') });
    };
    shop.serve(PRACTISED);
    shop.until('the bag', () => shop.types().includes('till.bagTaken'));
    const taken = pictures.findIndex(({ isTaken }) => isTaken);
    // Half a second before that it still hangs beside the leg: one thing after the other.
    expect(pictures[taken - 30].at.y).toBeLessThan(0.8);
    const { at, up } = pictures[taken - 1];
    expect(up).toBeGreaterThan(0.85);
    expect([at.x - shop.counter.x, at.z - shop.counter.z].map((one) => Number(one.toFixed(2)))).toEqual([0.17, 0.43]);
  });

  it.each([['child_plaits', 1.11], ['lind', 1.55], ['commuter_case', 1.86]])('is a bag that goes over the counter and not through it (%s)', async (look, height) => {
    const shop = await openTill({ people: true });
    shop.visitor(SEVEN.slice(0, 3), { way: 'round' }, 'customer', { look, height, eye: height - 0.12 });
    const { frame } = shop;
    const way = [];
    shop.frame = (dt) => {
      frame(dt);
      if (!shop.types().includes('till.paid') || shop.types().includes('till.bagTaken')) return;
      for (const { name, at } of shop.things) if (name.startsWith('shopping_bag')) way.push({ x: at.x - shop.counter.x, y: at.y, z: at.z - shop.counter.z });
    };
    shop.serve(PRACTISED);
    shop.until('the bag', () => shop.types().includes('till.bagTaken'));
    // Out of its well, and not behind the front edge yet.
    const over = way.filter(({ x, y, z }) => (x < 0.4 || z > -0.1) && z < 0.44 && y > 0.3);
    expect(over.length).toBeGreaterThan(3);
    expect(Math.min(...over.map(({ y }) => y))).toBeGreaterThan(0.9);
  });

  it('lies on the belt where the hand has left it, and is there once', async () => {
    const shop = await openTill({ people: true });
    const names = [...SEVEN, ...SEVEN.slice(0, 3)];
    shop.visitor(names);
    const { frame } = shop;
    let before = new Map();
    let laid = 0;
    shop.frame = (dt) => {
      frame(dt);
      const now = new Map([...shop.units].filter(({ size }) => size === 1).map((unit) => [unit, unit.at.clone()]));
      const isNew = [...now.keys()].filter((unit) => unit.kind === 'till' && !before.has(unit));
      for (const unit of isNew) {
        laid++;
        const from = [...before].filter(([{ product }]) => product === unit.product).map(([one, at]) => ({ one, far: at.distanceTo(unit.at) })).toSorted((a, b) => a.far - b.far)[0];
        expect(from.far, `${unit.product} at ${shop.types().length}`).toBeLessThan(0.03);
        expect(now.has(from.one), `${unit.product} twice`).toBe(false);
      }
      before = now;
    };
    while (shop.types().filter((type) => type === 'till.laid').length < names.length) {
      if (shop.till.belt.length > 3) shop.press('MouseLeft', 0.3);
      else shop.run(0.1);
    }
    expect(laid).toBe(names.length);
  });

  it('goes with the hand that has torn it off, and never hangs in the air behind it', async () => {
    const shop = await openTill();
    shop.visitor(SEVEN);
    shop.sweep();
    shop.until('tearing', () => shop.hands.doing('left') === 'tear');
    const palm = new Vector3();
    const matrix = new Matrix4();
    /** The middle of the strip, and how far it is from the palm. */
    const paper = () => {
      const rows = [...shop.things].filter(({ name }) => name === 'receipt_line').toSorted((a, b) => a.at.y - b.at.y);
      return rows[Math.floor(rows.length / 2)].at.clone();
    };
    const before = paper();
    shop.until('torn off', () => paper().distanceTo(before) > 0.01, 1);
    for (let i = 0; i < 40; i++) {
      shop.run(1 / 60);
      palm.setFromMatrixPosition(shop.hands.placeOf('left', 'palm', matrix));
      expect(paper().distanceTo(palm), `after ${i} pictures`).toBeLessThan(0.09);
    }
  });

  it('lies on the tray as it was in the hand, and a fast hand that comes with the change gets it all at once', async () => {
    const shop = await openTill({ people: true });
    const turned = new Matrix4();
    const [held, lies] = [new Quaternion(), new Quaternion()];
    for (const [way, name] of [['round', /^(note|coin)_/], ['card', /^pay_card$/]]) {
      const customer = shop.visitor(SEVEN.slice(0, 3), { way });
      shop.sweep();
      const theirs = () => [...shop.things].find((one) => name.test(one.name) && one.isShown && one.at.z > shop.counter.z);
      shop.until('money', () => shop.types().at(-1) === 'till.tendered' && theirs());
      shop.app.ctx.view.people.socket(customer, 'grip_r', turned);
      held.copy(theirs().turn);
      shop.run(0.12);
      lies.copy(theirs().turn);
      expect(held.angleTo(lies), way).toBeLessThan(0.4);
      shop.serve(FASTEST);
      shop.run(2.4);
      shop.empty();
    }

    shop.visitor(SEVEN, { way: 'small' });
    shop.sweep();
    shop.until('coins', () => shop.types().at(-1) === 'till.tendered');
    const count = shop.visit.tendered.length;
    expect(count).toBeGreaterThan(12);
    const onTray = () => [...shop.things].filter(({ name, at }) => /^(coin|note)_/.test(name) && at.y < 0.945 && Math.hypot(at.x - shop.counter.x - 0.2, at.z - shop.counter.z - 0.27) < 0.17).length;
    shop.press('Space', 0.1);
    expect(onTray()).toBeLessThan(count);
    shop.run(0.4);
    expect(onTray()).toBe(count);
  });
});
