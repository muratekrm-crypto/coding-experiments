// What a hand can do in the real game, for scenarios. Coordinates are design units; times are ms of game time.

/** Where the exhale begins, in parts of a bar of the breath. */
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
  const press = (OUT + late - hold / (1000 * s.game.period) + 1) % 1;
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

// For the dough of Act II

/** The largest pocket of air. */
export const pocket = (s) => [...(s.air?.pockets ?? [])].sort((a, b) => b.share - a.share)[0];

/**
 * One stroke in the dough: waits for the breath in, presses behind the largest pocket and pushes it towards the way out, until it is out
 * or they breathe out. By mouse, or with the arrow keys. Returns the state after it.
 */
export async function knead(h, { by = 'mouse', film } = {}) {
  await h.until("(s) => s.game.phase === 'board' && !s.game.hand && s.air.gives > 0.9 && s.game.breath < 0.2", { max: 9000, every: 8 });
  let s = await h.state();
  const p = pocket(s);
  if (!p) return s;
  const held = new Set();
  const arrows = async (want) => {
    for (const k of [...held]) if (!want.includes(k)) (held.delete(k), await h.key.up(k));
    for (const k of want) if (!held.has(k)) (held.add(k), await h.key.down(k));
  };
  if (by === 'mouse') {
    await h.mouse.move(p.back.x, p.back.y, { ms: 40 });
    await h.mouse.down();
  }
  for (let t = 0; t < 1900; t += 50) {
    s = await h.state();
    const q = s.air.pockets.find((x) => x.id === p.id);
    if (!q || s.game.phase !== 'board' || s.air.gives < 0.5) break;
    if (by === 'mouse') await h.mouse.move(q.back.x + (q.out.x - q.back.x) * 0.12, q.back.y + (q.out.y - q.back.y) * 0.12);
    else {
      const [dx, dy] = [q.out.x - q.x, q.out.y - q.y];
      await arrows([...(Math.abs(dx) > 0.4 * Math.abs(dy) ? [dx < 0 ? 'ArrowLeft' : 'ArrowRight'] : []), ...(Math.abs(dy) > 0.4 * Math.abs(dx) ? [dy < 0 ? 'ArrowUp' : 'ArrowDown'] : [])]);
    }
    if (film) await film(t);
    await h.step(50);
  }
  if (by === 'mouse') await h.mouse.up();
  else await arrows([]);
  await h.step(30);
  return h.state();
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

/** The picture shows the people that the rules count; `loose` ends are allowed for a moment. In Act III: those who stand about in the bus under the hand. */
export function sameBus(s, when = '', { soon = true } = {}) {
  const depth = s.below?.depth ?? 0;
  const around = s.below?.buses[depth] ?? null;
  if (depth > 0) {
    // Behind each place of a small bus stand many; who has been folded further in lies there as a parcel.
    const { size, people } = s.below.buses[depth - 1];
    const { crowd } = s.below.floors[depth];
    const loose = around ? around.loose : people;
    return expect(s.game.phase !== 'board' || Math.abs(crowd.drawn - loose) <= size, `as many drawn as stand about on level ${depth} ${when}: ${crowd.drawn} for ${loose} (${people} people, ${size} to a place)`);
  }
  // In the dough they come up between the others, some at a time: whoever is on the way there counts as drawn, but the way is short.
  const way = s.dough.on ? s.dough.aboard - s.dough.cells : 0;
  const people = around ? around.loose : s.game.people;
  expect(Math.abs(s.crowd.drawn + way - people) <= 1, `as many drawn as aboard ${when}: ${s.crowd.drawn} + ${way} for ${people} (${s.game.phase})`);
  if (soon && s.game.phase === 'board' && s.game.since > 1.2) expect(way <= 12 + 0.06 * people, `they are seen soon after they get in ${when}: ${way} of ${people} are not`);
}

/** The page is loaded again, as if the player had come back. The clock stands still afterwards. */
export async function reload(page, h) {
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__omp?.ready === true, null, { timeout: 60000, polling: 50 });
  await h.eval(() => void (window.__ompDeaf = false));
  await h.step(50);
}
