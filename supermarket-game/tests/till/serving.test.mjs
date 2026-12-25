/** Serving, with keys and a mouse: how long it takes, what every press does, and mornings in which things go wrong. */
import { expect, it } from 'vitest';
import { products } from '../../src/data/index.ts';
import { picturesWith } from '../../src/game/till/pictures.ts';
import { PIECES, smallestChange } from '../../src/shared/coins.ts';
import { missingChange } from '../../src/sim/state/tills.ts';
import { tillLine, tillWords } from '../../src/ui/till/till.ts';
import { describeOnce } from '../lib/once.mjs';
import { FASTEST, NEEDS, openTill, PRACTISED, SEVEN } from './shop.mjs';

/** Nothing in the shop is loose yet: these two are here. */
const [SUGAR, BEANS] = ['millrace_sugar', 'vob_butter_beans'];
for (const id of [SUGAR, BEANS]) products.get(id).loose = true;

const keyFor = (product) => `Digit${picturesWith(product).indexOf(product) + 1}`;

/** A day behind the counter, one press after the other, each by what stands there at that moment. */
async function atWork() {
  const shop = await openTill();
  const { press } = shop;
  /** Presses that nothing came of. */
  const silent = [];
  shop.press = (code, wait) => {
    const before = [shop.events.length, shop.heard.length, shop.cues.length];
    shop.down(code);
    shop.frame();
    if (shop.events.length === before[0] && shop.heard.length === before[1] && shop.cues.length === before[2]) silent.push(`${code} at ${shop.stage()} ${tillLine.value?.about} after ${shop.types().slice(-3).join(" ")}`);
    press(code, wait);
  };
  return Object.assign(shop, { silent });
}

describeOnce('serving', NEEDS, () => {
  it('takes a practised hand 8 to 12 seconds for seven things, and nobody is ever held up', async () => {
    const times = {};
    for (const [pace, way] of [['PRACTISED', 'round'], ['PRACTISED', 'card'], ['PRACTISED', 'small'], ['FASTEST', 'round'], ['FASTEST', 'card']]) {
      const shop = await openTill();
      const from = shop.state.tick;
      shop.visitor(SEVEN, { way });
      shop.serve(pace === 'FASTEST' ? FASTEST : PRACTISED);
      shop.until('they have their bag', () => shop.types().includes('till.bagTaken'));
      times[`${pace} ${way}`] = (shop.state.tick - from) / 10;
    }
    for (const way of ['round', 'small']) {
      expect(times[`PRACTISED ${way}`]).toBeGreaterThan(8);
      expect(times[`PRACTISED ${way}`]).toBeLessThan(12);
    }
    // The lever saves the counting.
    expect(times['PRACTISED card']).toBeLessThan(times['PRACTISED round']);
    // What is left if somebody only presses: the customer has to find the money.
    expect(times['FASTEST round']).toBeLessThan(5.5);
    expect(times['FASTEST card']).toBeLessThan(5.5);
  });

  it('answers every press in the picture in which it comes', async () => {
    const shop = await atWork();
    const keys = ['MouseLeft', 'Space', 'Digit1', 'Digit5', 'Digit8', 'Digit0', 'MouseRight'];
    let n = 7;
    const next = (most) => (n = (n * 48271) % 2147483647) % most;
    for (let customer = 0; customer < 6; customer++) {
      shop.visitor([SEVEN[customer], SUGAR, SEVEN[customer + 1]], { way: customer % 2 ? 'card' : 'round', patience: 90 });
      for (let i = 0; i < 70 && shop.visit; i++) {
        // There is something to take back only while money goes to and fro.
        shop.press(keys[next(shop.stage() === 'cash' ? 7 : 6)], 0.03 + next(40) / 100);
      }
      shop.empty();
      shop.run(3);
    }
    expect(shop.silent).toEqual([]);
  });

  it('leaves time for the opera glasses, but not for both things at once', async () => {
    const shop = await atWork();
    const { glasses } = shop.app.ctx;
    const rung = () => shop.types().filter((type) => type === 'till.rung').length;
    // Nobody there: one looks around, and no press means the counter.
    shop.tap('KeyV');
    shop.run(0.4);
    shop.tap('MouseLeft');
    shop.tap('Digit3');
    shop.run(0.4);
    expect(glasses.raised).toBe(1);

    shop.visitor(SEVEN.slice(0, 3), { way: 'round', patience: 90 });
    shop.until('goods', () => shop.till.belt.length === 3);
    shop.run(1);
    expect(glasses.raised).toBe(1);
    // Two quick presses: down with them, and two things follow by themselves.
    shop.tap('MouseLeft');
    expect([glasses.isUp, rung()]).toEqual([false, 0]);
    shop.tap('MouseLeft');
    shop.run(0.6);
    expect([glasses.raised, rung()]).toEqual([0, 2]);
    // A price goes on as it began, also after a look at the shop in between.
    const [last] = shop.till.belt;
    last.torn = true;
    const price = `${products.get(last.unit.product).price}`;
    shop.press('MouseLeft', 0.3);
    shop.press(`Digit${price[0]}`, 0.2);
    shop.press('KeyV', 0.4);
    expect(glasses.raised).toBe(1);
    for (const figure of price.slice(1)) shop.tap(`Digit${figure}`);
    shop.tap('Space');
    shop.until('the price', () => rung() === 3);
    expect([glasses.raised, shop.visit.rung.at(-1).price, shop.types().includes('till.asked')]).toEqual([0, Number(price), false]);

    // Whoever looks around while the customer looks for the money hears that it is their turn.
    shop.tap('KeyV');
    shop.run(0.1);
    expect(glasses.isUp).toBe(true);
    shop.until('money', () => shop.stage() === 'cash');
    shop.run(0.4);
    expect(glasses.raised).toBe(0);
    // And from now on there is a receipt in one hand and coins in the other.
    shop.cues.length = 0;
    shop.tap('KeyV');
    expect([glasses.isUp, ...shop.cues]).toEqual([false, 'refuse']);
    shop.count();
    shop.press('Space', 0.1);
    shop.tap('KeyV');
    expect(glasses.isUp).toBe(false);
    shop.until('the bag', () => shop.types().includes('till.bagTaken'));
    shop.empty();
    shop.run(1);
    shop.tap('KeyV');
    expect(glasses.isUp).toBe(true);
  });

  it('twenty customers in a row, in cash and by card, with a scale, torn labels, second thoughts and too little change', async () => {
    const shop = await atWork();
    const empty = shop.counts();
    const said = new Set();
    const from = shop.events.length;
    let paid = 0;
    for (let n = 0; n < 20; n++) {
      const names = [...SEVEN.slice(n % 4, 3 + (n % 4)), ...(n % 5 === 2 ? [SUGAR, SUGAR] : [])];
      const id = shop.visitor(names, { way: ['round', 'card', 'exact', 'small', 'card'][n % 5], honest: true });
      shop.until('all of it on the belt', () => shop.till.belt.length === names.length);
      if (n % 6 === 3) shop.till.belt[0].torn = true;
      if (n % 7 === 4) shop.till.belt[1].doubts = shop.state.tick + 1;
      let isWrong = n % 5 === 2 || n % 5 === 0;
      for (let i = 0; i < 900 && shop.visit?.customer === id; i++) {
        const { visit, till } = shop;
        if (tillWords.value) said.add(tillWords.value.text);
        if (visit.stage === 'goods') {
          const about = tillLine.value?.about;
          // One that serves by the pictures alone, and is wrong the first time.
          if (about === 'weighing') {
            shop.press(keyFor(isWrong ? BEANS : SUGAR), 0.3);
            isWrong = false;
          } else if (till.belt.length > 0 || visit.rung.some(({ unwanted }) => unwanted)) shop.press('MouseLeft', 0.3);
          else shop.frame();
        } else if (visit.stage === 'cash') {
          const missing = missingChange(visit);
          if (isWrong && missing > 5) {
            // The smallest coin is forgotten, and it is noticed.
            shop.count(0.15, smallestChange(missing).slice(0, -1));
            isWrong = false;
          } else shop.count(0.15);
          shop.press('Space', 0.3);
        } else if (visit.stage === 'card') shop.press('Space', 0.3);
        else shop.frame();
      }
      expect(shop.visit?.customer ?? null, `customer ${n + 1}`).not.toBe(id);
      paid++;
      shop.run(2.2);
      shop.empty();
      expect(shop.counts(), `after customer ${n + 1}`).toEqual(empty);
    }
    const types = shop.types(from);
    const count = (type) => types.filter((one) => one === type).length;
    expect(count('till.paid')).toBe(paid);
    expect(count('till.abandoned')).toBe(0);
    const mistakes = shop.events.filter(({ type }) => type === 'till.mistaken').map(({ mistake }) => mistake);
    expect(new Set(mistakes)).toEqual(new Set(['short', 'wrong_key']));
    expect(mistakes.length).toBeGreaterThan(5);
    expect(count('till.setAside')).toBeGreaterThan(1);
    expect(shop.events.filter(({ type, how }) => type === 'till.rung' && how === 'weigh').length).toBe(4);
    expect(shop.events.filter(({ type, how }) => type === 'till.rung' && how === 'type').length).toBeGreaterThan(1);
    expect(shop.silent).toEqual([]);
    for (const words of ['Another picture', / short$/, /after all$|^Not enough/]) expect([...said].join('\n')).toMatch(typeof words === 'string' ? words : new RegExp(words.source, 'm'));
  });

  it('money is taken from the drawer and put back by hand', async () => {
    const shop = await openTill();
    shop.visitor(SEVEN.slice(0, 2), { way: 'round' });
    shop.sweep();
    shop.until('money', () => shop.stage() === 'cash');
    shop.run(0.6);
    for (const [i, piece] of [5, 50, 200, 500, 2000].entries()) {
      shop.lookAtMoney(piece);
      shop.press('MouseLeft', 0.2);
      expect(shop.visit.given).toHaveLength(i + 1);
      expect(shop.visit.given).toContain(piece);
    }
    // Over its own compartment it is this one, everywhere else the last one.
    shop.lookAtMoney(50);
    shop.press('MouseRight', 0.2);
    expect(shop.visit.given).toEqual([5, 200, 500, 2000]);
    const { x, z } = shop.counter;
    shop.lookAt(x - 0.4, 0.95, z);
    shop.press('MouseRight', 0.2);
    expect(shop.visit.given).toEqual([5, 200, 500]);
    // Held, they follow each other. The head comes over to the drawer with the look, so the aim is taken once more.
    shop.lookAtMoney(10);
    shop.run(0.4);
    shop.lookAtMoney(10);
    shop.down('MouseLeft');
    shop.run(1);
    shop.up('MouseLeft');
    expect(shop.visit.given.filter((piece) => piece === 10).length).toBeGreaterThan(3);
  });

  it.each([[750, 800], [1024, 600], [1280, 720]])('nothing slides away from under a free cursor that rests on it, in a window of %i × %i', async (width, height) => {
    const shop = await openTill({ size: { width, height } });
    shop.mode = 'free';
    shop.visitor(SEVEN.slice(0, 6), { way: 'round' });
    shop.until('all of it on the belt', () => shop.till.belt.length === 6);
    shop.run(0.8);
    const rests = (what, find) => {
      shop.pointAt(find());
      const [{ heading, pitch }, target] = [{ ...shop.player.pose }, shop.player.aim?.target];
      shop.run(2);
      expect(shop.player.aim?.target, what).toEqual(target);
      expect(Math.abs(shop.player.pose.heading - heading) + Math.abs(shop.player.pose.pitch - pitch), what).toBeLessThan(0.002);
      return target;
    };
    for (const { unit: { product } } of shop.till.belt) expect(rests(product, () => [...shop.units].find((one) => one.product === product && one.kind === 'till').at)?.kind).toBe('ware');
    for (let i = 0; i < 6; i++) shop.press('MouseLeft', 0.3);
    shop.until('money', () => shop.stage() === 'cash');
    shop.run(1);
    for (const piece of PIECES) expect(rests(`ƒ${piece / 100}`, () => shop.moneyAt(piece))).toMatchObject({ kind: 'money', piece });
    // At the very edge one looks around all the same.
    const { heading } = shop.player.pose;
    shop.cursor(width - 1, height / 2);
    shop.run(1);
    expect(heading - shop.player.pose.heading).toBeGreaterThan(0.5);
  });

  it.each(['free', 'locked'])('one quick stroke takes everything it crosses, and nothing of whoever comes next: %s', async (mode) => {
    const shop = await openTill();
    shop.mode = mode;
    shop.visitor(SEVEN.slice(0, 4), { way: 'round' });
    shop.visitor(SEVEN.slice(4, 7), { way: 'round' }, 'queue');
    shop.until('all of it on the belt', () => shop.till.belt.length === 7);
    shop.run(0.8);
    const stroke = shop.till.belt.map(({ unit: { product } }) => [...shop.units].find((one) => one.product === product && one.kind === 'till').at.clone());
    const rung = () => shop.visit.rung.map(({ unit }) => unit.product);
    const reach = (at) => {
      if (mode === 'free') return shop.pointAt(at);
      return shop.lookAt(at.x, at.y, at.z);
    };
    reach(stroke[0]);
    shop.down('MouseLeft');
    shop.frame();
    // A twentieth of a second for each thing: with a mouse that is a flick of the wrist.
    for (let i = 1; i < stroke.length; i++) {
      for (let k = 1; k <= 3; k++) {
        shop.moveTo(stroke[i - 1].clone().lerp(stroke[i], k / 3));
        shop.frame();
      }
      if (i === 3) expect(rung().length, 'the hand cannot be as quick as that').toBeLessThan(4);
    }
    shop.up('MouseLeft');
    shop.run(1);
    expect(rung().toSorted()).toEqual(SEVEN.slice(0, 4).toSorted());
    expect(shop.till.belt).toHaveLength(3);
    expect(shop.cues).not.toContain('refuse');
  });

  it('a held key takes one thing after the other, wherever the mouse goes meanwhile', async () => {
    const shop = await openTill();
    shop.mode = 'free';
    shop.visitor(SEVEN.slice(0, 5), { way: 'round' });
    shop.until('all of it on the belt', () => shop.till.belt.length === 5);
    shop.run(0.8);
    const inOrder = shop.till.belt.toSorted((a, b) => a.at - b.at).map(({ unit }) => unit.product);
    const last = [...shop.units].find((one) => one.product === inOrder.at(-1) && one.kind === 'till').at.clone();
    shop.pointAt(last);
    shop.down('Space');
    let n = 0;
    shop.run(1.6, () => shop.moveTo({ x: last.x + Math.sin(n++) * 0.02, y: last.y, z: last.z }));
    shop.up('Space');
    expect(shop.visit.rung.map(({ unit }) => unit.product)).toEqual(inOrder);
  });

  it.each([[750, 800], [1024, 600], [1280, 720]])('a price can be clicked on the keys of the till, in a window of %i × %i', async (width, height) => {
    const shop = await openTill({ size: { width, height } });
    const { things } = shop.player;
    shop.mode = 'free';
    shop.visitor(SEVEN.slice(0, 2), { way: 'round' });
    shop.until('both on the belt', () => shop.till.belt.length === 2);
    shop.run(0.5);
    const boxes = () => [...things.of('figure').boxes(shop.app.ctx, 1)];
    expect(boxes()).toEqual([]);
    const [torn] = shop.till.belt.toSorted((a, b) => a.at - b.at);
    torn.torn = true;
    const { price } = products.get(torn.unit.product);
    shop.press('MouseLeft', 0.6);
    // Each of them is the one that is meant where it is seen, and they are large enough to hit.
    const keys = boxes();
    expect(keys).toHaveLength(13);
    for (const { target, ...at } of keys) {
      shop.pointAt(at);
      expect(shop.player.aim?.target, target.key).toEqual(target);
    }
    const click = (key) => {
      shop.pointAt(keys.find(({ target }) => target.key === key));
      shop.press('MouseLeft', 0.2);
      return tillLine.value?.cents;
    };
    expect([click('1'), click('00'), click('back'), click('back'), click('back')]).toEqual([1, 100, 10, 1, 0]);
    let cents = 0;
    for (const figure of `${price}`) expect(click(figure)).toBe(cents = cents * 10 + Number(figure));
    expect(shop.visit.rung).toHaveLength(0);
    click('total');
    expect(shop.visit.rung.map((one) => one.price)).toEqual([price]);
    expect(shop.types()).not.toContain('till.asked');
    expect(boxes()).toEqual([]);
  });

  it('works with a free cursor and nothing else, although the open hand is in front of the drawer', async () => {
    const shop = await openTill();
    shop.mode = 'free';
    shop.visitor(SEVEN.slice(0, 4), { way: 'round' });
    shop.until('all of it on the belt', () => shop.till.belt.length === 4);
    shop.run(0.5);
    // Out of the row, then wherever the cursor is.
    const third = shop.till.belt[2].unit.product;
    shop.pointAt([...shop.units].find(({ product, kind }) => product === third && kind === 'till').at);
    shop.press('MouseLeft', 0.3);
    expect(shop.visit.rung.map(({ unit }) => unit.product)).toEqual([third]);
    for (let i = 0; i < 3; i++) shop.press('MouseLeft', 0.3);
    shop.until('money', () => shop.stage() === 'cash');
    shop.run(1);
    for (const piece of PIECES) {
      shop.pointAt(shop.moneyAt(piece));
      shop.press('MouseLeft', 0.25);
      expect(shop.visit.given, `${piece}`).toEqual([piece]);
      shop.press('MouseRight', 0.25);
      expect(shop.visit.given, `${piece} back`).toEqual([]);
    }
    for (const piece of smallestChange(missingChange(shop.visit))) {
      shop.pointAt(shop.moneyAt(piece));
      shop.press('MouseLeft', 0.25);
    }
    expect(missingChange(shop.visit)).toBe(0);
    // Their open hand is above the tray.
    const { x, z } = shop.counter;
    shop.pointAt({ x: x + 0.335, y: 0.93, z: z + 0.15 });
    shop.press('MouseLeft', 0.25);
    shop.until('they have paid', () => shop.types().includes('till.paid'));
    expect(shop.types()).not.toContain('till.mistaken');
  });
});
