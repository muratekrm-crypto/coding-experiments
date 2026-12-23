/**
 * Plays the first day in the page like a person: walks, looks, clicks, holds, turns the wheel. Not one command.
 *
 *   node tools/hands.mjs                       twice at once: with the pointer lock, and with the free cursor
 *   node tools/hands.mjs --lock refused        only one of them: acted or refused
 *   node tools/hands.mjs --cartons 5 --log     more cartons unpacked; every step with its time
 *
 * It reads the state of the game only to know where things are, as eyes would. Then it points at them, and what the
 * game says it is aimed at has to be the thing that is meant. Cartons from the pavement to the shelf, a price, the
 * sign, the till until cash and card have been had, a refill, the sign again, the stairs.
 *
 * Without a picture (?blind=1), so it says nothing about looks, and nothing about how it feels.
 * There is no page for ordering yet: the order for the second day is a command, the only one, and the last line says so.
 * Ends with 1 if a hand could not do what it wanted.
 */
import { parseArgs } from 'node:util';
import { sitDown } from '../tests/game/driver.mjs';
import { importGame } from './lib/sim.mjs';

const { values } = parseArgs({ options: { lock: { type: 'string', default: 'both' }, cartons: { type: 'string', default: '3' }, seed: { type: 'string', default: '3' }, log: { type: 'boolean', default: false } } });
const CARTONS = Number(values.cartons);
/** The counter is served until so many have paid, and at least one of each way. */
const SERVED = 3;
/** Nobody stands at the till for longer than this without a customer to come: hours on the clock. */
const LATEST = 17;
const SIGN = { x: 6.5, y: 1.74, z: 0.2 };
const STAIRS = { x: -0.25, y: 1.1, z: -8 };

const game = await importGame('src/sim/kernel.ts', 'tools/bots/body.ts', 'src/data/index.ts', 'src/sim/state/shop.ts', 'src/sim/state/tills.ts', 'src/sim/systems/cartons.ts', 'src/sim/look/shelves.ts', 'tools/bots/places.ts');

const names = { acted: 'pointer lock', refused: 'free cursor' };
const locks = values.lock === 'both' ? ['acted', 'refused'] : [values.lock];
if (locks.some((lock) => !(lock in names))) throw new Error('--lock is acted, refused or both');

/** One day. Returns what went wrong. */
async function play(lock) {
  const begin = performance.now();
  const wrong = [];
  const hand = await sitDown({ preset: 'day1', lock, seed: Number(values.seed) });
  const { page } = hand;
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
    await hand.key('KeyE');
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
    offers(await pointAt('the sign', (target) => target.kind === 'door' && target.part === 'sign', [SIGN]), verb);
    await hand.press('left');
    await expect(verb, ({ clock }) => after.includes(clock.phase));
    say(verb);
  };

  const paid = () => page.evaluate(() => __sc.events().filter(({ type }) => type === 'till.paid').map(({ way }) => way));

  const hasBoth = (ways) => ways.length >= SERVED && ways.includes('card') && ways.some((way) => way !== 'card');

  /** Stands at the till until `isEnough`, pressing whenever the prompt has something to do. */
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
    await pointAt('the counter', isCounter, places);
    while (!(await isEnough())) {
      const { clock } = await state();
      if (clock.phase !== 'open' && clock.phase !== 'closing') return;
      const aim = await hand.aim();
      const move = aim?.offers.find(({ key, verb, unless }) => key === 'MouseLeft' && verb !== 'Serve' && !unless);
      if (!move) {
        await wait(1);
        continue;
      }
      await page.mouse.down();
      await wait(1.6);
      await page.mouse.up();
      await hand.step();
    }
    await hand.key('KeyE');
    await hand.record(0.3);
    await expect('stepping away from the till', ({ tills }) => tills[till.id].operator !== 0);
  };

  try {
    for (let i = 0; i < CARTONS; i++) {
      const carton = await nextCarton('pavement');
      if (!carton) break;
      await stock(carton);
    }
    await price();
    await sign('Open the shop', ['open']);
    await serve(async () => (await paid()).length > 0);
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
    for (let i = 0; i < 90 && (await state()).clock.phase !== 'evening'; i++) await wait(2);
    await expect('the evening', ({ clock }) => clock.phase === 'evening');
    const ordered = await page.evaluate(() => {
      const { type: product } = { type: Object.values(__sc.state().shop.furniture).flatMap(({ slots = [] }) => slots.flat()).find(({ product: is }) => is).product };
      return [__sc.do({ type: 'order.write', product, cartons: 1 }), __sc.do({ type: 'order.send' })];
    });
    if (ordered.some(({ ok }) => !ok)) wrong.push(`the order was refused: ${JSON.stringify(ordered)}`);
    await go({ x: 0.7, z: -8 });
    offers(await pointAt('the stairs', (target) => target.kind === 'door' && target.door === 'stairs_door', [STAIRS, { ...STAIRS, y: 1.4 }]), 'Go up to bed');
    await hand.key('KeyE', 1);
    await expect('going to bed', ({ clock }) => clock.phase === 'morning');
    if (!Object.values((await state()).shop.cartons).some(({ at }) => at.where === 'pavement')) wrong.push('what was ordered has not come');
    say('the next morning');
  } catch (error) {
    wrong.push(error.message);
  }
  const buyers = await paid().catch(() => []);
  wrong.push(...hand.problems, ...(await hand.errors().catch(() => [])));
  await hand.close();
  console.log(`${names[lock]}: ${wrong.length === 0 ? 'a whole day' : 'not a whole day'}, ${buyers.length} customers served${hasBoth(buyers) ? '' : ', not both ways of paying'} (${((performance.now() - begin) / 1000).toFixed(0)} s)`);
  for (const line of new Set(wrong)) console.log(`- ${line}`);
  return wrong;
}

const results = await Promise.all(locks.map(play));
console.log('By command, not by hand: the order (there is no page for it yet).');
process.exitCode = results.flat().length > 0 ? 1 : 0;
