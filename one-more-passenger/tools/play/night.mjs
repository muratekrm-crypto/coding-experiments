// Night Shift by mouse and keys: out of the last picture ("ONE MORE?") into a night, stops by hand, the three cards at a junction, dawn, the certificate, another
// night, home in the middle of it, on with it from the visor, the page loaded again in the dark, and home to the story, whose save is still the same, byte for byte.
// Then five nights by bot, one after the other, with the stamps that they win. PARTS=hand,bot,sizes picks some; NIGHTS how many by bot; SIZES as in album.mjs.
import { core } from './core.mjs';
import { work } from './act4.mjs';
import { expect, reload } from './lib.mjs';
import { ROOT, withGame } from '../shot.mjs';

const PARTS = (process.env.PARTS ?? 'hand,bot,sizes').split(',');
const SIZES = (process.env.SIZES ?? '1280x720,1920x1080,1024x768,2560x1080').split(',').map((s) => s.split('x').map(Number));
const NIGHTS = Number(process.env.NIGHTS ?? 5);
const OUT = `${ROOT}/shots/t58/night`;
/** Another build than dist/index.html, for whoever works beside others. */
const file = process.env.GAME;

/** A story that is over: everybody is in the bus, and nobody is left outside. `stamps` = all of them won already, so that a night has nothing to bring home. */
function over(stamps) {
  const game = core.cityScene({ at: 'high-rise', aboard: 189700 });
  game.tamper((s) => {
    s.stats.trips = 300;
    s.money = 12345;
    if (stamps) for (const { id } of core.STAMPS) s.album.won[id] ??= 100;
  });
  core.play(game, new core.SteadyHand(3), { until: (g) => g.city?.stage === 'over', most: 3000 });
  expect(game.city?.stage === 'over', 'the story is over');
  for (let i = 0; i < 120 * 200; i++) game.step(1 / 120);
  return game.save();
}
const drawer = (h, key = 'omp.save') => h.eval((k) => window.localStorage.getItem(k), key);
const night = async (h) => (await h.state()).night;
/** The shutter comes down, somebody changes the picture behind it, and it goes up. */
const shutter = async (h) => {
  await h.until('(s) => s.night.curtain.on', { max: 2000 });
  await h.until('(s) => !s.night.curtain.on', { max: 60000, every: 33 });
};

async function byHand(page, h) {
  const story = over(true);
  await h.do('load', story);
  await h.until("(s) => s.city.last?.part === 'last'", { max: 240000, every: 100 });
  await h.step(2500);
  await h.shot('1-one-more');

  // One more.
  await h.key.press('Space', 40);
  await h.step(500);
  await h.shot('2-shutter');
  await shutter(h);
  const before = await drawer(h);
  let s = await h.state();
  expect(before?.length > 1000, 'the story lies in its drawer');
  expect(s.night.on && s.night.number === 1 && s.night.hud.ready, `the first night: ${JSON.stringify(s.night.hud)}`);
  expect((await h.do('story')) === before, 'and stands still');
  await h.step(2600);
  await h.shot('3-night');

  // Two stops by hand. Between them three cards: the first time by mouse, then by a number.
  const chosen = [];
  const cards = async (now) => {
    const { hud, glance } = now.night;
    expect(hud.cards.length === glance.offers.length, `as many cards as districts are offered: ${hud.cards.length}`);
    const i = chosen.length % hud.cards.length;
    if (chosen.length === 0) {
      await h.step(500);
      await h.mouse.move(hud.cards[i].x, hud.cards[i].y, { ms: 200 });
      await h.step(300);
      await h.shot('4-cards');
      await h.mouse.click(hud.cards[i].x, hud.cards[i].y);
    } else {
      await h.step(700);
      await h.key.press(`Digit${i + 1}`, 40);
    }
    await h.step(60);
    const { next, district } = (await h.state()).city.glance;
    expect((next ?? district) === glance.offers[i], `the card decides where it goes: ${next ?? district} for ${glance.offers[i]}`);
    chosen.push(glance.offers[i]);
  };
  const hand = (enough) => work(h, enough, { nerve: 0.7, meet: { cards } });
  let done = await hand((t) => chosen.length >= 2 && t.game.phase === 'board' && t.game.people > 600);
  s = done.s;
  expect(chosen.length >= 1, 'somebody has chosen');
  expect(s.night.glance.home > 0 && s.night.glance.score > 0, `people are brought home: ${JSON.stringify(s.night.glance)}`);
  console.log(`by hand: ${done.shoves} shoves, ${done.trips} times the cord, ${s.night.glance.home} home, score ${Math.round(s.night.glance.score)}, by way of ${chosen.join(', ')}`);
  await h.shot('5-later');

  // Six o'clock.
  await h.do('dawn', 4);
  done = await work(h, (t) => t.night.glance.last !== null, { nerve: 0.7, meet: { cards } });
  await h.step(1500);
  await h.shot('6-dawn');
  await work(h, (t) => t.night.glance.result !== null, { nerve: 0.5, meet: { cards } });
  await h.until('(s) => s.night.certificate.ready', { max: 9000, every: 33 });
  await h.pageShot('7-certificate');
  s = await h.state();
  const { certificate, glance } = s.night;
  expect(certificate.share.includes('Night 1') && certificate.share.includes(Math.round(glance.result.score).toLocaleString('en-US')), `what it says: ${certificate.share}`);
  expect((await page.locator('textarea').inputValue()) === certificate.share, 'the text lies there to be marked');
  await h.mouse.click(certificate.places.copy.x, certificate.places.copy.y);
  await h.step(150);
  expect((await night(h)).certificate.said === 'copied', 'and to be copied');
  expect(s.night.book.nights === 1 && s.night.book.best === Math.round(glance.result.score), `it is in the book: ${JSON.stringify(s.night.book)}`);
  expect((await drawer(h)) === before && (await h.do('story')) === before, 'the story does not know of it');
  const seed = await h.do('save');

  // Another one.
  await h.mouse.click(certificate.places.again.x, certificate.places.again.y);
  await shutter(h);
  s = await h.state();
  expect(s.night.on && s.night.number === 2 && !s.night.certificate.open && s.night.glance.result === null && s.night.glance.score === 0, 'the second night');
  expect((await page.locator('textarea').count()) === 0, 'nothing of the paper is left');
  expect((await h.do('save')) !== seed, 'which is another one');
  await work(h, (t) => t.game.people > 1500, { nerve: 0.7, meet: { cards } });

  // Closed in the dark, and there it is again.
  await h.until('(s) => s.game.phase === "board" && !s.game.hand', { max: 20000 });
  s = await h.state();
  await reload(page, h);
  let now = await h.state();
  expect(now.night.on && now.night.number === 2 && now.game.people === s.game.people && now.night.glance.score === s.night.glance.score, `loaded again in the middle of a night: ${now.night.on}, ${now.game.people} for ${s.game.people}`);
  expect(now.night.hud.ready && !now.night.covers, 'with its signs');
  expect((await h.do('story')) === before, 'and the story is behind it');
  await h.step(1500);
  await h.shot('8-loaded');

  // Home by the visor, and on with it.
  await h.key.press('Escape', 40);
  await h.step(900);
  s = await h.state();
  await h.shot('9-visor');
  expect(s.menu.open && s.menu.night === 'home', `the visor knows the way home: ${s.menu.night}`);
  await h.mouse.click(s.menu.places.night.x, s.menu.places.night.y);
  await shutter(h);
  s = await h.state();
  expect(!s.night.on && s.city.last?.active, 'home: the last picture of the story');
  expect((await drawer(h)) === before, 'whose save is still the same, byte for byte');
  await h.step(600);
  await h.shot('10-home');
  await h.key.press('Escape', 40);
  await h.step(900);
  s = await h.state();
  expect(s.menu.open && s.menu.night === 'on', `the visor knows of the night that waits: ${s.menu.night}`);
  await h.shot('11-visor');
  await h.mouse.click(s.menu.places.night.x, s.menu.places.night.y);
  await shutter(h);
  s = await h.state();
  expect(s.night.on && s.night.number === 2 && s.game.people === now.game.people, 'and on it goes, with everybody who was aboard');
  // The story has stood in its last picture for a while meanwhile: it is kept again as somebody leaves it.
  const later = await drawer(h);

  // To its end by bot, home from the paper, and the page once more: the story.
  await h.do('dawn', 3);
  await h.do('play', 5);
  await h.until('(s) => s.night.certificate.ready', { max: 200000, every: 33 });
  await h.do('play');
  await h.key.press('Escape', 40);
  await shutter(h);
  s = await h.state();
  expect(!s.night.on && s.night.book.nights === 2 && s.city.last?.active, `home after two nights: ${JSON.stringify(s.night.book)}`);
  expect((await drawer(h)) === later, 'the save of the story: byte for byte');
  await reload(page, h);
  s = await h.state();
  expect(!s.night.on && s.night.offer === 'start' && s.night.book.nights === 2 && s.night.number === 3, `the story again, and the third night: ${JSON.stringify([s.night.on, s.night.offer, s.night.number])}`);
  console.log(`by hand: fine, the save of the story is the same (${before.length} characters)`);
}

/** One night after the other, by a steady hand. The story gets their stamps and nothing else. */
async function byBot(page, h) {
  const story = over(false);
  await h.do('load', story);
  await h.until("(s) => s.city.last?.part === 'last'", { max: 240000, every: 100 });
  await h.step(2500);
  await h.key.press('Enter', 40);
  await shutter(h);
  // What lies in the drawer of the story: written as somebody leaves it, and then only when a night has won a stamp.
  const kept = async () => {
    const got = core.Game.load(await drawer(h));
    expect(got.ok, 'the story can be read');
    return JSON.parse(JSON.stringify(got.game.state));
  };
  const before = await kept();
  for (let n = 1; n <= NIGHTS; n++) {
    const from = performance.now();
    expect((await night(h)).number === n, `night ${n}`);
    await h.do('play', n);
    const ms = await h.until('(s) => s.night.certificate.ready', { max: 1200000, every: 33 });
    await h.do('play');
    const { night: s } = await h.state();
    const { result } = s.glance;
    console.log(`night ${n}: ${(ms / 1000).toFixed(0)} s, score ${Math.round(result.score)}, ${result.home} home, ${result.trips} stops, ${result.bursts} bursts, ${result.wishes.filter(Boolean).length} wishes, ${result.met.length} strange ones, "${result.title}" (${((performance.now() - from) / 1000).toFixed(0)} s)`);
    if (n === 1 || n === NIGHTS) await h.pageShot(`bot-${n}`);
    await h.key.press(n < NIGHTS ? 'Enter' : 'Escape', 40);
    await shutter(h);
  }
  const s = await h.state();
  expect(!s.night.on && s.night.book.nights === NIGHTS, 'home after all of them');
  const after = await kept();
  const won = Object.keys(after.album.won).filter((id) => !(id in before.album.won));
  console.log(`stamps from the nights: ${won.join(', ') || 'none'}`);
  const other = Object.keys(before).filter((k) => k !== 'album' && JSON.stringify(after[k]) !== JSON.stringify(before[k]));
  expect(other.length === 0, `nothing but stamps has changed in the story: ${other.join(', ')}`);
}

export default async (_, { browser }) => {
  const size = [1280, 720];
  if (PARTS.includes('hand')) await withGame({ browser, file, size, outDir: OUT }, (h) => byHand(h.page, h));
  if (PARTS.includes('bot')) await withGame({ browser, file, size, outDir: OUT }, (h) => byBot(h.page, h));
};
