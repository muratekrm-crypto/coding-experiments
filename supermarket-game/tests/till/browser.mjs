/**
 * A counter in a real browser, served with a real mouse and keyboard by somebody who reads what is written on the screen.
 * Not part of `npm run check`, because it has to wait for a slot and takes minutes:
 *
 *     node tests/till/browser.mjs                 everything
 *     node tests/till/browser.mjs twenty          only this part
 *     node tests/till/browser.mjs --size 750x800  in a window of this size
 *
 * twenty    twenty customers in a row, in cash and by card, with torn labels, a scale, second thoughts and mistakes: how
 *           long each of them takes, and what is heard at every step
 * cursor    five customers with nothing but a free cursor: every coin is clicked where it lies in the drawer
 * hundred   a hundred customers in a hurry: what a picture costs, what stays in memory, and that neither grows
 */
import { parseArgs } from 'node:util';
import { importGame } from '../../tools/lib/sim.mjs';
import { sitDown } from '../game/driver.mjs';
import { createCashier } from './cashier.mjs';

const { positionals, values } = parseArgs({ allowPositionals: true, options: { size: { type: 'string', default: '1280x720' } } });
const [WIDTH, HEIGHT] = values.size.split('x').map(Number);
const PARTS = { twenty, cursor, hundred };
const SEVEN = [
  'vob_garden_peas', 'bramble_end_plum_jam', 'fennimore_breakfast_tea', 'ridolina_spaghetti', 'dunkerby_butter_biscuits', 'vob_chopped_tomatoes',
  'tidewell_sardines_in_oil',
];
/** Nothing in the shop is loose yet: these two are here. */
const [SUGAR, BEANS] = ['millrace_sugar', 'vob_butter_beans'];
const { picturesWith, products } = await importGame('src/game/till/pictures.ts', 'src/data/index.ts');
for (const id of [SUGAR, BEANS]) products.get(id).loose = true;
/** What happens without a sound of its own, and why that is right: the same list as in src/audio/map/till.ts. */
const SILENT = new Set(['till.joined', 'till.done', 'till.called']);
let failures = 0;

function check(isFine, what) {
  if (!isFine) failures++;
  console.log(`${isFine ? '  ok   ' : '  WRONG'} ${what}`);
}

for (const part of positionals.length > 0 ? positionals : Object.keys(PARTS)) {
  if (!PARTS[part]) throw new Error(`There is no part "${part}". There are: ${Object.keys(PARTS).join(', ')}`);
  console.log(part);
  await PARTS[part]();
}
if (failures > 0) process.exitCode = 1;

/** Behind the counter of the slice, with a script that knows customers and nothing about how they are served. */
async function atWork(script, lock = 'acted') {
  const hand = await sitDown({ preset: 'slice', blind: false, width: WIDTH, height: HEIGHT, sharpness: 0.5, lock });
  try {
    await hand.page.evaluate(prepare);
    await hand.page.evaluate(() => {
      const { x, z } = till.piece();
      __sc.player.place(x, z - 1.1, 0, -0.5);
    });
    await hand.step(2);
    await hand.key('KeyE');
    await hand.step(26);
    await script(hand);
    const problems = new Set([...hand.problems, ...(await hand.errors())]);
    check(problems.size === 0, `no message${[...problems].map((problem) => `\n         ${problem}`).join('')}`);
  } finally {
    await hand.close();
  }
}

/** Runs in the page: what a customer brings. */
function prepare() {
  const now = () => Object.values(__sc.state().tills)[0];
  window.till = {
    piece: () => __sc.state().shop.furniture[now().id],
    comes(goods, way) {
      const { x, z } = window.till.piece();
      const basket = { kind: 'basket', goods: goods.map((product) => ({ product, best: null, sticker: null, slot: null })) };
      const { id } = __sc.do({ type: 'body.place', body: { look: 'halloran', x: x - 0.12, z: z + 0.78, heading: Math.PI, hands: { left: basket, right: null } } });
      __sc.do({ type: 'till.join', till: now().id, by: id, payer: { patience: 90, generous: 0, honest: true, way } });
      return id;
    },
    goes: (id) => void __sc.do({ type: 'body.remove', id }),
    tear: () => void (now().belt[0].torn = true),
    doubts: () => void (now().belt[1].doubts = __sc.state().tick + 1),
  };
}

/** Serves whoever is there until they have paid. `slips`: the first try at change and at a picture is wrong. Returns whether any keys were named on the screen. */
async function serve(hand, { slips = false, pause = 14, hasKeys = true } = {}) {
  const cashier = await createCashier(hand, { pause, hasKeys, picture: (isWrong) => picturesWith(SUGAR).indexOf(isWrong ? BEANS : SUGAR) + 1 });
  let isWrong = slips;
  let namedKeys = false;
  for (let i = 0; i < 400; i++) {
    const seen = await cashier.seen();
    if (!seen) return namedKeys;
    namedKeys ||= seen.namesKeys;
    const done = await cashier.move({ slips: isWrong });
    if (done === 'slip') isWrong = false;
    if (!done) await hand.step(6);
  }
  throw new Error(`Never finished: ${JSON.stringify(await cashier.seen())}`);
}

async function twenty() {
  await atWork(async (hand) => {
    const { page } = hand;
    await page.evaluate((loose) => __sc.sellLoose(loose), [SUGAR, BEANS]);
    const began = await page.evaluate(() => __sc.state().tick);
    const times = [];
    /** Customers for whom keys were named, though everything that they need has been done often enough. */
    const taught = [];
    for (let n = 0; n < 20; n++) {
      const isLoose = n % 9 === 4;
      const isTorn = n % 6 === 3;
      const id = await page.evaluate((what) => till.comes(...what), [[...SEVEN.slice(n % 4), ...(isLoose ? [SUGAR, SUGAR] : [])], ['round', 'card', 'small', 'exact', 'card'][n % 5]]);
      const joined = await page.evaluate(() => __sc.state().tick);
      if (isTorn || n % 7 === 5) {
        await hand.step(200);
        await page.evaluate((has) => (has ? till.tear() : till.doubts()), isTorn);
      }
      await hand.step(40);
      if ((await serve(hand, { slips: n % 5 === 0 || isLoose })) && n >= 10 && !isTorn && !isLoose) taught.push(n + 1);
      const when = (type) => page.evaluate((what) => __sc.events().find((event) => event.type === what.type && event.customer === what.id)?.tick, { type, id });
      for (let i = 0; i < 40 && !(await when('till.done')); i++) await hand.step(6);
      times.push(((await when('till.bagTaken')) - joined) / 10);
      await page.evaluate((who) => till.goes(who), id);
      await hand.step(20);
    }
    const { heard, events } = await page.evaluate((since) => ({
      heard: __sc.sounds().filter(({ not }) => !not).map(({ why, id }) => [why, id]),
      events: __sc.events(since).filter(({ type }) => type.startsWith('till.')),
    }), began);
    const count = (type) => events.filter((event) => event.type === type).length;
    check(count('till.paid') === 20 && count('till.abandoned') === 0, `twenty have paid, ${events.filter(({ type, way }) => type === 'till.paid' && way === 'card').length} of them by card, and nobody has left without`);
    const mistakes = events.filter(({ type }) => type === 'till.mistaken').map(({ mistake }) => mistake);
    check(['short', 'wrong_key'].every((one) => mistakes.includes(one)), `mistakes on the way: ${mistakes.join(', ')}`);
    check(count('till.asked') > 0 && count('till.setAside') > 0, `${count('till.asked')} times somebody is asked for a price, ${count('till.setAside')} times something is put aside`);
    check(taught.length === 0, `from the eleventh on no keys are named any more${taught.map((n) => ` ${n}`).join('')}`);
    console.log(`         seconds from the first thing on the belt until they have their bag: ${times.join(' ')}`);
    for (const type of new Set(events.map((event) => event.type))) {
      const sounds = new Map();
      for (const [why, id] of heard) if (why === type) sounds.set(id, (sounds.get(id) ?? 0) + 1);
      const list = [...sounds].map(([id, often]) => `${id} ${often}`).join(', ');
      check(list !== '' || SILENT.has(type), `${type} (${count(type)}): ${list || 'nothing of its own'}`);
    }
  });
}

async function cursor() {
  await atWork(async (hand) => {
    const { page } = hand;
    const began = await page.evaluate(() => __sc.state().tick);
    for (let n = 0; n < 5; n++) {
      const id = await page.evaluate((what) => till.comes(...what), [SEVEN.slice(n), ['round', 'card', 'small', 'round', 'exact'][n]]);
      await hand.step(40);
      await serve(hand, { hasKeys: false, slips: n === 0 });
      for (let i = 0; i < 40 && !(await page.evaluate((who) => __sc.events().some(({ type, customer }) => type === 'till.done' && customer === who), id)); i++) await hand.step(6);
      await page.evaluate((who) => till.goes(who), id);
      await hand.step(20);
    }
    const events = await page.evaluate((since) => __sc.events(since).filter(({ type }) => type.startsWith('till.')), began);
    const paid = events.filter(({ type }) => type === 'till.paid');
    check(paid.length === 5, `five have paid (${paid.map(({ way }) => way).join(', ')}), and no key was touched`);
    const mistakes = events.filter(({ type }) => type === 'till.mistaken').map(({ mistake }) => mistake);
    check(mistakes.length === 0, `a click beside the money hands nothing over while there is too little in the hand${mistakes.map((mistake) => `, but ${mistake}`).join('')}`);
  }, 'refused');
}

async function hundred() {
  await atWork(async (hand) => {
    const { page } = hand;
    const session = await page.context().newCDPSession(page);
    const measure = async () => {
      await hand.shot();
      await session.send('HeapProfiler.collectGarbage');
      const { usedSize } = await session.send('Runtime.getHeapUsage');
      const { calls, triangles, textures, textureMB, geometries, programs } = await page.evaluate(() => __sc.perf());
      return { calls, triangles, textures, textureMB: Math.round(textureMB), geometries, programs, heapMB: Math.round(usedSize / 1e5) / 10 };
    };
    const [at, busy] = [[], []];
    /** Customers for whom keys were still named on the screen. */
    let taught = 0;
    for (let n = 1; n <= 100; n++) {
      const id = await page.evaluate((what) => till.comes(...what), [n % 2 ? SEVEN : SEVEN.slice(2), n % 3 ? 'round' : 'card']);
      // What is named while nobody is there goes with the next picture.
      await hand.step(2);
      if (n % 30 === 10) {
        await hand.step(200);
        busy.push(await measure());
        console.log(`         customer ${n}, seven things on the belt: ${JSON.stringify(busy.at(-1))}`);
      }
      if (await serve(hand, { pause: 4 })) taught = n;
      await hand.step(100);
      await page.evaluate((who) => till.goes(who), id);
      await hand.step(30);
      if (n % 30 !== 10) continue;
      at.push(await measure());
      console.log(`         after ${n}, nobody at the counter: ${JSON.stringify(at.at(-1))}`);
    }
    check(taught < 10, `keys are named until customer ${taught}, and not any more after that`);
    const [first, last] = [at[0], at.at(-1)];
    check(['textures', 'textureMB', 'geometries', 'programs', 'calls'].every((key) => last[key] <= first[key] + (key === 'calls' ? 2 : 0)), 'after a hundred nothing is left on the graphics card that was not there after ten');
    check(last.heapMB < first.heapMB + 4, `memory of the page: ${first.heapMB} MB after ten, ${last.heapMB} MB after a hundred`);
    check(Math.max(...busy.map(({ calls }) => calls)) <= 250 && Math.max(...busy.map(({ triangles }) => triangles)) <= 900_000, 'a full counter stays within the limits of 7.11');
  });
}
