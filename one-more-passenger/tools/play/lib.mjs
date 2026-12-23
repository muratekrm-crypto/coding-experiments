// What a hand can do in the real game, for scenarios. Coordinates are design units; times are ms of game time.

/** Bar of the breath in ms at tempo 1, and where the exhale begins. */
const BAR = 2600;
const OUT = 6 / 9;

/** Wait until the door is open and the next one may be shoved. */
export async function ready(h, max = 9000) {
  await h.until("(s) => s.game.phase === 'board' && s.game.next <= 0.02 && !s.game.hand", { max, every: 8 });
  return h.state();
}

/**
 * One shove at the door, by mouse: press early enough, let go on the beat. `late` = parts of a bar after it (0 = on the beat).
 * Whatever else happens (the scream, a burst) also ends the wait. Returns the state after it.
 */
export async function shove(h, { late = 0.02, hold = 300, at, by = 'mouse' } = {}) {
  const s = await ready(h);
  const place = at ?? s.scene.door;
  const off = "s.game.phase !== 'board' || s.game.scream !== null";
  if (by === 'mouse') await h.mouse.move(place.x, place.y, { ms: 50 });
  const press = (OUT + late - hold / BAR + 1) % 1;
  await h.until(`(s) => ${off} || (s.game.breath - ${press} + 1) % 1 < 0.03`, { max: 6000, every: 8 });
  if (by === 'mouse') await h.mouse.down();
  else await h.key.down('Space');
  await h.until(`(s) => ${off} || (s.game.breath - ${OUT + late} + 1) % 1 < 0.3`, { max: 6000, every: 8 });
  if (by === 'mouse') await h.mouse.up();
  else await h.key.up('Space');
  await h.step(10);
  return h.state();
}

/** Shove without an ear for the music: hold for `hold` ms and let go, whenever. */
export async function mash(h, { hold = 160, at } = {}) {
  const s = await ready(h);
  const place = at ?? s.scene.door;
  await h.mouse.hold(place.x, place.y, hold);
  await h.step(10);
  return h.state();
}

/** Pull the cord with the mouse: `ms` = how long the hand takes to get there. */
export async function pull(h, { ms = 60 } = {}) {
  const s = await h.state();
  await h.mouse.move(s.hud.cord.x, s.hud.cord.y, { ms });
  await h.mouse.down();
  await h.step(60);
  await h.mouse.up();
}

/** Buy what hangs on a hook (0..3), with the mouse. */
export async function buy(h, hook) {
  const s = await h.state();
  await h.mouse.click(s.hud.tags[hook].x, s.hud.tags[hook].y);
  await h.step(20);
}

// For whole evenings of play

/** Numbers that come out the same every time. */
export function dice(seed = 1) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, range: (a, b) => a + (b - a) * next(), pick: (list) => list[Math.floor(next() * list.length)] };
}

export function expect(ok, what) {
  if (!ok) throw new Error(`Expected: ${what}`);
}

/** The picture shows the people that the rules count; `loose` ends are allowed for a moment. */
export function sameBus(s, when = '') {
  const want = Math.min(150, s.game.people);
  expect(Math.abs(s.crowd.drawn - want) <= (s.game.people > 150 ? 3 : 0), `as many drawn as aboard ${when}: ${s.crowd.drawn} for ${s.game.people} (${s.game.phase})`);
}

/** The page is loaded again, as if the player had come back. The clock stands still afterwards. */
export async function reload(page, h) {
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__omp?.ready === true, null, { timeout: 60000, polling: 50 });
  await h.eval(() => void (window.__ompDeaf = false));
  await h.step(50);
}
