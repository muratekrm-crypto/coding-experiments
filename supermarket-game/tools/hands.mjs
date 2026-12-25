/**
 * Plays the first day in the page like a person, with a real mouse and real keys: walks, looks, clicks, holds, turns the
 * wheel. Not one command: those of window.__sc are taken away before it begins.
 *
 *   node tools/hands.mjs                       twice at once: with the pointer lock, and with the free cursor
 *   node tools/hands.mjs --lock refused        only one of them: acted or refused
 *   node tools/hands.mjs --cartons 5 --log     more cartons unpacked; every step with its time
 *   node tools/hands.mjs --seed 9              another first day
 *   node tools/hands.mjs --size 750x800        in a window of this size
 *
 * New game on the title; cartons from the pavement to the shelf, a price, the sign, the till until cash and card have
 * been had or the evening comes, a refill, the sign again; the day sheet, printed, read and torn off; tomorrow's order
 * on the clipboard; the light switches, the stairs, the night. Then the page is loaded again: Continue, light, and a
 * carton that was ordered.
 * With the lock the sheet comes into the hand of whoever stands at the till; with the cursor somebody fetches it there.
 *
 * It reads the state of the game only to know where things are, as eyes would. Then it points at them, and what the
 * game says it is aimed at has to be the thing that is meant.
 *
 * Without a picture (?blind=1), so it says nothing about looks, and nothing about how it feels.
 * Ends with 1 if a hand could not do what it wanted.
 */
import { parseArgs } from 'node:util';
import { sitDown } from '../tests/game/driver.mjs';
import { createCashier } from '../tests/till/cashier.mjs';
import { importGame } from './lib/sim.mjs';

const { values } = parseArgs({ options: { lock: { type: 'string', default: 'both' }, cartons: { type: 'string', default: '3' }, seed: { type: 'string', default: '10' }, log: { type: 'boolean', default: false }, size: { type: 'string', default: '1280x720' } } });
const [WIDTH, HEIGHT] = values.size.split('x').map(Number);
const CARTONS = Number(values.cartons);
/** The first customer of all pays exactly, the second needs change. With seed 10 the third one pays by card. */
const SEED = Number(values.seed);
/** The counter is served until so many have paid, and at least one of each way. */
const SERVED = 3;
/** Nobody stands at the till for longer than this without a customer to come: hours on the clock. */
const LATEST = 18.6;
const SIGN = { x: 6.5, y: 1.74, z: 0.2 };
/** So many seconds at the till are more than a day has. */
const LONGEST = 900;
/** Seconds until something that was begun has to have happened. */
const PATIENCE = 20;
const STAIRS = { x: -0.25, y: 1.1, z: -8 };

const game = await importGame('src/sim/kernel.ts', 'tools/bots/body.ts', 'src/data/index.ts', 'src/sim/state/shop.ts', 'src/sim/state/tills.ts', 'src/sim/systems/cartons.ts', 'src/sim/look/shelves.ts', 'tools/bots/places.ts', 'src/render/building/fittings.ts');

const names = { acted: 'pointer lock', refused: 'free cursor' };
const locks = values.lock === 'both' ? ['acted', 'refused'] : [values.lock];
if (locks.some((lock) => !(lock in names))) throw new Error('--lock is acted, refused or both');

/** One day. Returns what went wrong. */
async function play(lock) {
  const begin = performance.now();
  const wrong = [];
  const hand = await sitDown({ title: true, seed: SEED, lock, click: false, width: WIDTH, height: HEIGHT });
  const { page } = hand;
  /** From here on nobody can help from outside. */
  const lockOut = () => page.evaluate(() => {
    for (const name of ['do', 'load', 'newGame', 'hour']) {
      window.__sc[name] = () => {
        throw new Error(`A person has no __sc.${name}()`);
      };
    }
    for (const name of ['place', 'lookAt']) delete window.__sc.player[name];
  });
  const say = (words) => values.log && console.log(`${names[lock]} ${((performance.now() - begin) / 1000).toFixed(0).padStart(4)} s  ${words}`);
  const state = () => page.evaluate(() => __sc.state());
  /** Time passes at ten pictures a second while nothing has to be aimed at. */
  const wait = (seconds) => page.evaluate((s) => __sc.advance(s, { fps: 10 }), seconds);

  const go = async (place, near = 0.2) => {
    for (let round = 0; round < 4; round++) {
      const world = game.loadSim(await state());
      const way = game.routeTo(world, await hand.now(), place);
      if (!way) break;
      for (const [i, { x, z }] of way.entries()) await hand.walkTo(x, z, { near: i === way.length - 1 ? near : 0.2, seconds: 5 });
      const now = await hand.now();
      if (Math.hypot(now.x - way.at(-1).x, now.z - way.at(-1).z) < near + 0.15) return;
      await wait(0.6);
    }
    const now = await hand.now();
    throw new Error(`did not get from ${now.x.toFixed(1)}, ${now.z.toFixed(1)} to ${place.x.toFixed(1)}, ${place.z.toFixed(1)}`);
  };

  /** Points at one of these places until the game says it is what is meant. */
  const pointAt = async (what, isIt, places) => {
    for (const isLow of [false, true]) {
      if (isLow) {
        await hand.down('KeyC');
        await hand.record(0.4);
      }
      try {
        for (const { x, y, z } of places) {
          await hand.pointAt(x, y, z);
          await hand.step(2);
          const aim = await hand.aim();
          if (aim && isIt(aim.target)) return aim;
        }
      } finally {
        if (isLow) await hand.up('KeyC');
      }
    }
    const { eye } = await hand.now();
    const far = Math.hypot(places[0].x - eye.x, places[0].y - eye.y, places[0].z - eye.z);
    throw new Error(`cannot point at ${what}, ${far.toFixed(1)} m from the eye: the aim is on ${JSON.stringify((await hand.aim())?.target ?? null)}`);
  };

  /** The prompt has to offer it, or nobody would know. */
  const offers = (aim, ...verbs) => {
    if (!aim.offers.some((offer) => verbs.includes(offer.verb) && !offer.unless)) wrong.push(`the prompt does not offer "${verbs.join('" or "')}" but ${JSON.stringify(aim.offers)}`);
  };
  const expect = async (what, isTrue) => {
    if (!isTrue(await state())) throw new Error(`${what} did not happen; the aim is on ${JSON.stringify(await hand.aim())}`);
  };

  const before = async (thing, out, far = 0.75) => go({ x: thing.x + out.x * far, z: thing.z + out.z * far });

  const shelves = (now) => {
    const world = game.loadSim(now);
    return game.shelvesOf(world).all.map((shelf) => ({
      shelf, id: shelf.place.id, slot: game.contentOf(world, shelf), out: { x: shelf.outX, z: shelf.outZ },
      front: game.frontOf(now.shop.furniture[shelf.place.piece], shelf.place.level, shelf.place.index),
      high: game.furniture.get(shelf.kind).levels[shelf.place.level].h,
    }));
  };
  /** A place on a shelf where this product goes: with it already, or empty, and rather at the height of the hands. */
  const slotFor = (now, product) => shelves(now)
    .filter(({ shelf, slot }) => slot && (!slot.product || slot.product === product) && game.capacityOf(shelf, product) - slot.count > 2)
    .toSorted((a, b) => Number(b.slot.product === product) - Number(a.slot.product === product) || Math.abs(a.front.y - 1) - Math.abs(b.front.y - 1))[0];

  const stock = async (carton) => {
    await go(carton.at, 0.3);
    const { at: { x, z, y = 0 } } = carton;
    const taken = await pointAt(`carton ${carton.id}`, (target) => target.kind === 'carton' && target.carton === carton.id, [{ x, y: y + 0.15, z }, { x, y: y + 0.28, z }]);
    offers(taken, 'Take');
    await hand.press('left');
    await expect('taking a carton', ({ player }) => player.hands.right?.carton === carton.id);
    // It comes into the hands first.
    await hand.record(0.3);
    await hand.press('left');
    await expect('opening the carton in the hands', ({ shop }) => shop.cartons[carton.id].open);
    await hand.record(0.4);
    for (let i = 0; i < 4; i++) {
      const now = await state();
      const left = now.shop.cartons[carton.id]?.count ?? 0;
      const found = left > 0 && slotFor(now, carton.product);
      if (!found) break;
      const { id, front, high, out } = found;
      await before(front, out);
      const inside = (deep, part) => ({ x: front.x - out.x * deep, y: front.y + high * part, z: front.z - out.z * deep });
      const aim = await pointAt(`slot ${id}`, (target) => target.kind === 'slot' && target.slot === id, [inside(0.02, 0.5), inside(0.1, 0.3), inside(0.02, 0.75)]);
      if (i === 0) offers(aim, 'Pour');
      await hand.press('left', 1.6);
      await expect('pouring', ({ shop }) => shop.cartons[carton.id]?.count !== left);
    }
    const rest = (await state()).shop.cartons[carton.id];
    if (rest?.count === 0) {
      // A new press is for the box itself.
      await hand.press('left', 0.1);
      await hand.record(0.8);
      await expect('flattening the empty box', ({ shop }) => !(carton.id in shop.cartons));
    } else if (rest) {
      await go({ x: 3, z: -6.6 }, 0.4);
      await hand.lookAt(3, 0, -7.6);
      await hand.key('KeyQ');
      await expect('putting the box down', ({ player }) => player.hands.right === null);
    }
    say(`${carton.product} is on the shelf`);
  };
  /** The next one with nothing on top of it that there is a place for. */
  const nextCarton = async (where) => {
    const now = await state();
    return Object.values(now.shop.cartons).find((carton) => carton.count > 0 && carton.at.where === where && !game.onTopOf(now.shop, carton) && slotFor(now, carton.product));
  };

  const price = async () => {
    const now = await state();
    const { id, front, out, slot: { product } } = shelves(now).filter(({ slot }) => slot?.count > 0).toSorted((a, b) => Math.abs(a.front.y - 1.2) - Math.abs(b.front.y - 1.2))[0];
    await before(front, out, 0.9);
    const aim = await pointAt(`the tag of ${id}`, (target) => target.kind === 'tag' && target.slot === id, [{ ...front, y: front.y - 0.02 }, { ...front, y: front.y - 0.01 }]);
    // With a free cursor two buttons do it as well, and the prompt has room for two things.
    offers(aim, 'Price', 'Dearer');
    const set = () => page.evaluate(() => __sc.events().filter(({ type }) => type === 'price.changed').length);
    const count = await set();
    await hand.wheel(2);
    if ((await set()) === count) throw new Error(`the wheel does not change the price of ${product}`);
    say(`a new price for ${product}`);
  };

  const sign = async (verb, after) => {
    await go({ x: 6.5, z: -1 });
    offers(await pointAt('the sign', (target) => target.kind === 'sign', [SIGN]), verb);
    // Closing is held.
    await hand.press('left', verb === 'Close the shop' ? 0.7 : undefined);
    // With a delivery outside the leaf stands open, and the hand shuts it before it turns the sign.
    await hand.record(0.6);
    await expect(verb, ({ clock }) => after.includes(clock.phase));
    say(verb);
  };

  const paid = () => page.evaluate(() => __sc.events().filter(({ type }) => type === 'till.paid').map(({ way }) => way));

  const hasBoth = (ways) => ways.length >= SERVED && ways.includes('card') && ways.some((way) => way !== 'card');

  /** Stands at the till until `isEnough`, and serves whoever comes. Money comes by keys: without a picture there is no drawer to click into (tests/till/browser.mjs cursor does that). */
  const serve = async (isEnough) => {
    const now = await state();
    const [till] = Object.values(now.tills);
    const piece = now.shop.furniture[till.id];
    const isCounter = (target) => target.kind === 'furniture' && target.piece === till.id;
    const places = [{ x: piece.x, y: 0.9, z: piece.z }, { x: piece.x, y: 0.8, z: piece.z + 0.3 }, { x: piece.x + 0.4, y: 0.85, z: piece.z }];
    await go(game.standAt(piece, 'operator'), 0.25);
    offers(await pointAt('the counter', isCounter, places), 'Serve here');
    await hand.key('KeyE');
    await hand.record(0.5);
    await expect('stepping behind the till', ({ tills }) => tills[till.id].operator === 0);
    const cashier = await createCashier(hand);
    for (let idle = 0; !(await isEnough());) {
      if (idle > LONGEST) throw new Error('standing at the till, nothing happens any more');
      const { clock } = await state();
      if (clock.phase !== 'open' && clock.phase !== 'closing') break;
      if (await cashier.move()) idle = 0;
      else {
        const isWaiting = (await cashier.seen()) === null;
        await wait(isWaiting ? 1 : 0.2);
        idle += isWaiting ? 1 : 0.2;
      }
    }
    // Whoever has paid still gets their bag.
    for (let i = 0; i < PATIENCE && (await state()).tills[till.id].visits.length > 0; i++) await wait(0.5);
    await hand.key('KeyE');
    await hand.record(0.3);
    await expect('stepping away from the till', ({ tills }) => tills[till.id].operator !== 0);
  };

  /* ---------------------------------------------------------------- pages */

  const screens = () => page.evaluate(() => [...document.querySelectorAll('.screen:not([data-leaving])')].map((screen) => screen.getAttribute('aria-label')));
  const onPage = (selector, options) => page.locator('.screen:not([data-leaving])').locator(selector, options).first();
  const button = (words) => onPage('button', { hasText: words });
  const until = async (what, isTrue, patience = PATIENCE) => {
    for (let i = 0; i < patience * 2; i++) {
      if (await isTrue()) return;
      await wait(0.5);
      // Pages go on with the pictures of the browser, and without a picture of the game a minute is over before ten of those.
      await hand.arrive();
    }
    const buttons = await page.locator('.screen:not([data-leaving]) button').allInnerTexts();
    throw new Error(`${what} did not happen within ${patience} seconds; open: ${(await screens()).join(', ') || 'no page'}${buttons.length > 0 ? `, with ${buttons.slice(0, 6).map((words) => words.replace(/\s+/g, ' ').trim()).join(' / ')}` : ''}`);
  };

  /** Brings the cursor there, turns the wheel until it is in sight, and presses the left button. */
  const click = async (thing, what) => {
    // The title looks first which shops there are.
    await until(`the ${what}`, async () => (await thing.count()) > 0);
    for (let i = 0; i < 40; i++) {
      const box = await thing.boundingBox();
      const at = box && { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      if (at && at.y > 0 && at.y < hand.height) {
        await hand.moveTo(at.x, at.y);
        const isOnTop = await thing.evaluate((element, { x, y }) => element.contains(document.elementFromPoint(x, y)), at);
        if (isOnTop) {
          await page.mouse.down();
          await page.mouse.up();
          await hand.step(6);
          return;
        }
      } else if (i === 0) await hand.moveTo(hand.width / 2, hand.height / 2);
      await hand.wheel(at && at.y < hand.height / 2 ? 1 : -1);
      await hand.step(6);
    }
    throw new Error(`cannot get at the ${what} with the mouse`);
  };

  /** Without a page the mouse belongs to the view again: by itself, or, after the title, with a click. */
  const backInShop = async (isFirst) => {
    await until('getting back into the shop', async () => (await screens()).length === 0);
    await hand.step(20);
    if ((await hand.now()).mode === 'waiting') {
      if (!isFirst) wrong.push('after a page the mouse does not come back by itself');
      await hand.press('left');
    }
    const mode = lock === 'refused' ? 'free' : 'locked';
    await until(`the mouse for the view (${mode})`, async () => (await hand.now()).mode === mode);
  };

  const beginNew = async () => {
    await lockOut();
    if (await button('Continue').count()) wrong.push('there is something to continue before anybody has played');
    await click(button('New game'), 'button for a new game');
    await until('the first morning', async () => (await screens()).length === 0);
    await expect('the first morning', ({ clock }) => clock.day === 1 && clock.phase === 'morning');
    await backInShop(true);
    say('a new game');
  };

  const goOn = async (left) => {
    wrong.push(...(await hand.errors()));
    await hand.reload();
    await lockOut();
    await click(button('Continue'), 'button to continue');
    await until('waking up', async () => (await screens()).length === 0);
    const now = await state();
    for (const part of ['shop', 'money', 'orders', 'stats', 'prices', 'changes']) {
      if (JSON.stringify(now[part]) !== JSON.stringify(left[part])) wrong.push(`after loading the page again "${part}" is not what it was`);
    }
    await expect('going on where one was', ({ clock }) => clock.day === left.clock.day && clock.phase === left.clock.phase);
    await backInShop(true);
    say('the page was loaded again, and goes on');
  };

  const readSheet = async () => {
    const now = await state();
    const [till] = Object.values(now.tills);
    const piece = now.shop.furniture[till.id];
    const behind = game.standAt(piece, 'operator');
    if (lock === 'acted') await go(behind, 0.25);
    else {
      // Nobody is there: it hangs in the till until somebody takes it.
      await until('the printing', () => page.evaluate(() => __sc.day.sheet === 'ready'));
      if ((await screens()).length > 0) wrong.push('the day sheet comes into the hand of somebody who is not at the till');
      await go(behind, 0.25);
      offers(await pointAt('the till', (target) => target.kind === 'furniture' && target.piece === till.id, [{ x: piece.x, y: 0.9, z: piece.z }, { x: piece.x, y: 0.8, z: piece.z + 0.3 }, { x: piece.x + 0.4, y: 0.85, z: piece.z }]), 'Take the day sheet');
      await hand.key('KeyE');
    }
    await until('the day sheet', async () => (await screens()).includes('Day sheet'));
    const lines = () => page.evaluate(() => document.querySelector('.daysheet-paper')?.querySelectorAll('p, h3').length ?? 0);
    const first = await lines();
    await wait(1.2);
    const then = await lines();
    if (then <= first) wrong.push('the till does not print line by line');
    await click(button('Print faster'), 'button to print faster');
    // At ten pictures a second it cannot print faster than ten lines.
    await until('the end of the printing', async () => (await button('Tear it off').count()) > 0, PATIENCE * 3);
    const text = (await onPage('.daysheet-paper').textContent()) ?? '';
    for (const words of ['Sales', 'In the till tonight', 'People', 'Small Changes']) if (!text.includes(words)) wrong.push(`the day sheet says nothing about "${words}"`);
    // Back to its beginning, as whoever reads it would.
    const area = onPage('.daysheet .scroll-area');
    const scrolled = () => area.evaluate((element) => element.scrollTop);
    const end = await scrolled();
    if (end > 0) {
      const { x, y, width, height } = await area.boundingBox();
      await hand.moveTo(x + width / 2, Math.min(hand.height - 40, y + height / 2));
      await hand.wheel(6);
      await wait(0.5);
      if ((await scrolled()) >= end) wrong.push('the day sheet cannot be scrolled with the wheel');
    }
    await click(button('Tear it off'), 'button to tear it off');
    await wait(1);
    if ((await page.evaluate(() => __sc.day.sheet)) !== 'torn') throw new Error('the day sheet was not torn off');
    say(`the day sheet: ${await lines()} lines, ${then - first} of them in the first second`);
  };

  /** Two cartons of the first thing on the list, one of the last. Returns what was ordered. */
  const order = async () => {
    await click(button('Order for tomorrow'), 'button to the order');
    await until('the clipboard', async () => (await screens()).join() === 'Order');
    const steppers = onPage('.clipboard').locator('[role=spinbutton]');
    const many = await steppers.count();
    if (many < 2) throw new Error(`only ${many} things can be ordered`);
    for (const [line, presses] of [[0, 2], [many - 1, 1]]) {
      const stepper = steppers.nth(line);
      const what = await stepper.getAttribute('aria-label');
      for (let i = 0; i < presses; i++) await click(stepper.locator('.stepper-sign').last(), `sign for more, ${what}`);
      if (Number(await stepper.getAttribute('aria-valuenow')) < presses) throw new Error(`${presses} clicks do not order ${presses}: ${what}`);
    }
    const { orders: { form }, money: { cash } } = await state();
    await click(button('Order for'), 'button to send the order');
    await expect('sending the order', ({ orders, money }) => orders.underway.length === 1 && money.cash < cash);
    await backInShop(false);
    const products = Object.keys(form).filter((product) => form[product] > 0);
    say(`ordered: ${products.join(', ')}`);
    return products;
  };

  /** All the switches on the walls. */
  const lights = async (on) => {
    const { shop } = await state();
    const pieces = Object.values(shop.furniture);
    let pressed = 0;
    for (const id of Object.keys(shop.rooms)) {
      const spec = game.rooms.get(id);
      const lamps = spec.use === 'outside' ? [] : game.lampsIn(spec, pieces);
      const place = lamps.some((lamp) => lamp.on !== on) && game.switchOf(spec, pieces);
      if (!place) continue;
      const { side: { axis, sign: into, at }, along, y } = place;
      const [spot, out] = axis === 2 ? [{ x: along, z: at }, { x: 0, z: into }] : [{ x: at, z: along }, { x: into, z: 0 }];
      await before(spot, out, 0.7);
      const isIt = (target) => target.kind === 'switch' && target.room === id;
      offers(await pointAt(`the light switch, ${id}`, isIt, [{ ...spot, y }, { ...spot, y: y + 0.04 }]), on ? 'Switch on' : 'Switch off');
      await hand.key('KeyE');
      await expect(`the light, ${id}`, (now) => lamps.every((lamp) => now.shop.furniture[lamp.id].on === on));
      pressed++;
    }
    if (pressed === 0) wrong.push(`no light switch to switch ${on ? 'on' : 'off'}`);
    say(`the lamps are ${on ? 'on' : 'out'}, ${pressed} switches`);
  };

  let buyers = [];
  try {
    await beginNew();
    for (let i = 0; i < CARTONS; i++) {
      const carton = await nextCarton('pavement');
      if (!carton) break;
      await stock(carton);
    }
    await price();
    await sign('Open the shop', ['open']);
    await serve(async () => (await paid()).length > 0);
    if ((await paid()).length === 0) throw new Error('the day went by, and nobody has paid');
    say('the first customer has paid');
    const more = await nextCarton('floor');
    if (more) await stock(more);
    else wrong.push('there was no carton in the back room to refill from');
    await serve(async () => {
      const { clock } = await state();
      return clock.time / 3600 > LATEST || hasBoth(await paid());
    });
    const ways = await paid();
    say(`${ways.length} customers have paid: ${ways.join(', ')}`);
    if ((await state()).clock.phase === 'open') await sign('Close the shop', ['closing', 'evening']);
    // Whoever is still in the shop wants to pay, and nobody may stand in the door. With the cursor one waits far from the till.
    const isDone = async () => Object.values((await state()).shoppers).every(({ doing }) => doing === 'leaves' || doing === 'away');
    if (!(await isDone())) await serve(isDone);
    if (lock === 'refused') await go({ x: 3.7, z: -0.8 });
    await until('the evening', async () => (await state()).clock.phase === 'evening');
    buyers = await paid();
    await readSheet();
    const products = await order();
    await lights(false);
    await go({ x: 0.7, z: -8 });
    offers(await pointAt('the stairs', (target) => target.kind === 'door' && target.door === 'stairs_door', [STAIRS, { ...STAIRS, y: 1.4 }]), 'Go up to bed');
    await hand.key('KeyE');
    await until('waking up on the next day', async () => (await state()).clock.day === 2 && (await screens()).length === 0);
    say('the next morning');
    await goOn(await state());
    await lights(true);
    const came = await nextCarton('pavement');
    if (!came || !products.includes(came.product)) throw new Error(`what was ordered has not come: ${products.join(', ')}`);
    await stock(came);
  } catch (error) {
    wrong.push(error.message);
  }
  wrong.push(...hand.problems, ...(await hand.errors().catch(() => [])));
  await hand.close();
  console.log(`${names[lock]}: ${wrong.length === 0 ? 'from the title to the second morning' : 'did not get through'}, ${buyers.length} customers served${hasBoth(buyers) ? '' : ', not both ways of paying'} (${((performance.now() - begin) / 1000).toFixed(0)} s)`);
  for (const line of new Set(wrong)) console.log(`- ${line}`);
  return wrong;
}

const results = await Promise.all(locks.map(play));
process.exitCode = results.flat().length > 0 ? 1 : 0;
