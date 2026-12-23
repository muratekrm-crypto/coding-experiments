/**
 * Walks through a shop with the mouse and the keyboard of a real browser and measures it:
 *
 *   node tests/game/tour.mjs                     the slice, once with the pointer lock and once with it refused
 *   node tests/game/tour.mjs --preset week2 --lock refused --out /tmp/tour.json
 *
 * In at the shop door, along every edge of the furniture at three angles, crouching, a carton taken and put down
 * again, a price turned with the wheel, the sign in the door. Takes some minutes for each way (--progress tells how far
 * it is), so `npm run check` leaves it out. Ends with 1 if somebody would have got stuck or into something. --out writes
 * where one was in every picture.
 */
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { importGame } from '../../tools/lib/sim.mjs';
import { FPS, sitDown } from './driver.mjs';

const text = { type: 'string' };
const { values: options } = parseArgs({ options: { preset: text, lock: text, out: text, progress: { type: 'boolean' } } });
const { preset = 'slice', lock = 'both', out } = options;

const { RADIUS, SPEED, frontOf, headingOfTurn, isFree, nearestFree, roomAround, startPreset } = await importGame(
  'src/game/move/solids.ts', 'src/game/move/walk.ts', 'src/shared/heading.ts', 'src/sim/state/shop.ts', 'src/test/presets.ts',
);
const sim = startPreset(preset);
const floor = sim.derived.walkFloor;
/** Degrees towards the edge. */
const SLANTS = [12, 35, 60];
const mistakes = [];

/** Shortest way on a grid, for shoulders with a little room to spare. */
function wayTo(from, to) {
  const STEP = 0.1;
  const free = (x, z) => isFree(floor, x, z, RADIUS + 0.03);
  const start = nearestFree(floor, from);
  const goal = [Math.round((to.x - start.x) / STEP), Math.round((to.z - start.z) / STEP)];
  const cameFrom = new Map([['0,0', null]]);
  const queue = [[0, 0]];
  const at = ([i, j]) => ({ x: start.x + i * STEP, z: start.z + j * STEP });
  let end = null;
  for (let head = 0; head < queue.length && !end; head++) {
    const cell = queue[head];
    if (Math.abs(cell[0] - goal[0]) <= 1 && Math.abs(cell[1] - goal[1]) <= 1) end = cell;
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const next = [cell[0] + i, cell[1] + j];
      const { x, z } = at(next);
      if (cameFrom.has(String(next)) || x < -2 || x > 12 || z < -12 || z > 5 || !free(x, z)) continue;
      cameFrom.set(String(next), cell);
      queue.push(next);
    }
  }
  if (!end) return null;
  const cells = [];
  for (let cell = end; cell; cell = cameFrom.get(String(cell))) cells.unshift(at(cell));
  // Straight over everything that does not need a bend.
  const isStraight = (a, b) => {
    const parts = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.05);
    return Array.from({ length: parts + 1 }, (_, i) => i / parts).every((t) => free(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t));
  };
  const way = [cells[0]];
  while (way.at(-1) !== cells.at(-1)) way.push(cells.findLast((cell) => cell === cells[cells.indexOf(way.at(-1)) + 1] || isStraight(way.at(-1), cell)));
  return [...way.slice(1), to];
}

/** The long and short sides of furniture and walls along which one can walk for a second. */
function edges() {
  const found = [];
  for (const { x, z } of floor.grid.solids) {
    if (x[0] > 11 || x[1] < -1 || z[0] > 3 || z[1] < -11 || Math.min(x[1] - x[0], z[1] - z[0]) < 0.12) continue;
    const sides = [
      { from: [x[1], z[1]], along: [0, -1], out: [1, 0], length: z[1] - z[0] }, { from: [x[0], z[0]], along: [0, 1], out: [-1, 0], length: z[1] - z[0] },
      { from: [x[0], z[1]], along: [1, 0], out: [0, 1], length: x[1] - x[0] }, { from: [x[1], z[0]], along: [-1, 0], out: [0, -1], length: x[1] - x[0] },
    ];
    for (const { from, along, out: away, length } of sides) {
      if (length < 0.9) continue;
      const far = RADIUS + 0.03;
      const place = (t) => ({ x: from[0] + along[0] * t + away[0] * far, z: from[1] + along[1] * t + away[1] * far });
      const way = Math.min(length, 2.4);
      if (!Array.from({ length: 30 }, (_, i) => place((way * i) / 29)).every((at) => isFree(floor, at.x, at.z, RADIUS + 0.005))) continue;
      found.push({ start: place(0.05), heading: Math.atan2(along[0], along[1]), into: [-away[0], -away[1]], length: way });
    }
  }
  return found;
}

async function tour(isRefused) {
  const name = isRefused ? 'free cursor' : 'pointer lock';
  const wrong = (what) => mistakes.push(`${name}: ${what}`);
  const hand = await sitDown({ preset, lock: isRefused ? 'refused' : 'acted' });
  const { page } = hand;
  const track = [];
  const keep = (path) => {
    for (const each of path) {
      track.push(each);
      const room = roomAround(floor, each.x, each.z);
      if (room < RADIUS - 0.003) wrong(`${((RADIUS - room) * 100).toFixed(1)} cm inside something at ${each.x.toFixed(2)}, ${each.z.toFixed(2)}`);
    }
    return path;
  };
  const go = async (to) => {
    const now = await hand.now();
    const way = wayTo(now, to);
    if (!way) return false;
    for (const [i, { x, z }] of way.entries()) keep(await hand.walkTo(x, z, { near: i === way.length - 1 ? 0.06 : 0.15, seconds: 6 }));
    const { x, z } = await hand.now();
    if (Math.hypot(x - to.x, z - to.z) > 0.25) {
      wrong(`did not get to ${to.x.toFixed(2)}, ${to.z.toFixed(2)}, only to ${x.toFixed(2)}, ${z.toFixed(2)}`);
      return false;
    }
    return true;
  };
  const { mode } = await hand.now();
  if (mode !== (isRefused ? 'free' : 'locked')) wrong(`the way of looking is ${mode}`);

  // Out of the shop and in again: the door opens by itself.
  await go({ x: 5.95, z: 1.6 });
  await go({ x: 5.95, z: -1 });
  const heard = await page.evaluate(() => __sc.sounds().map(({ why }) => why));
  if (!heard.includes('the player at the door')) wrong('the shop door has not opened');

  const speeds = [];
  const all = edges();
  for (const [index, { start, heading, into, length }] of all.entries()) {
    if (process.stderr.isTTY || options.progress) console.error(`${name}: edge ${index + 1} of ${all.length}, ${Math.round(performance.now() / 1000)} s`);
    for (const slant of SLANTS) {
      if (!(await go(start))) break;
      const turn = (slant * Math.PI) / 180;
      const [sin, cos] = [Math.sin(heading) * Math.cos(turn) + into[0] * Math.sin(turn), Math.cos(heading) * Math.cos(turn) + into[1] * Math.sin(turn)];
      await hand.face(Math.atan2(sin, cos));
      const straight = Math.cos(turn) * SPEED.walk;
      await hand.down('KeyW');
      const path = keep(await hand.record(Math.min(1.1, (length - 0.25) / straight)));
      await hand.up('KeyW');
      keep(await hand.record(0.25));
      // Backwards to the beginning of the edge, for the next angle.
      const back = Math.hypot(path.at(-1).x - start.x, path.at(-1).z - start.z);
      if (slant !== SLANTS.at(-1)) keep(await hand.key('KeyS', back / SPEED.walk));
      const steady = path.slice(20).map((each, i) => Math.hypot(each.x - path[i + 19].x, each.z - path[i + 19].z) * FPS);
      if (steady.length < 4) continue;
      const least = Math.min(...steady) / straight;
      speeds.push({ slant, least, at: start });
      if (least < 0.95) wrong(`only ${Math.round(least * 100)} % of the speed along the edge at ${start.x.toFixed(2)}, ${start.z.toFixed(2)}, ${slant}°`);
    }
  }

  // Everything one does in the first minute.
  const { shop } = sim.state;
  const carton = Object.values(shop.cartons).find(({ at }) => at.where === 'floor' && at.y === 0 && at.z > -5);
  if (carton && (await go({ x: carton.at.x + 0.5, z: carton.at.z + 0.7 }))) {
    const keys = await hand.key('KeyC', 0.5);
    if (keys.at(-1).eye.y > 1.1) wrong('does not crouch');
    await hand.record(0.4);
    const carried = () => page.evaluate(() => __sc.state().player.hands.right?.carton ?? null);
    await hand.pointAt(carton.at.x, 0.15, carton.at.z);
    await hand.press('left');
    if ((await carried()) !== carton.id) wrong(`the carton was not taken: ${JSON.stringify(await hand.aim())}`);
    await hand.pointAt(carton.at.x + 1.1, 0, carton.at.z - 0.5);
    await hand.press('right', 0.2);
    const at = await page.evaluate((id) => __sc.state().shop.cartons[id].at, carton.id);
    if (at.where !== 'floor' || Math.hypot(at.x - carton.at.x - 1.1, at.z - carton.at.z + 0.5) > 0.2) wrong(`the carton is ${JSON.stringify(at)}`);
  }
  const shelf = Object.values(shop.furniture).find(({ kind, slots }) => kind.includes('shelf') && slots[1]?.[0]?.product);
  if (shelf) {
    const front = frontOf(shelf, 1, 0);
    const heading = headingOfTurn(front.rot);
    if (await go({ x: front.x + Math.sin(heading) * 0.95, z: front.z + Math.cos(heading) * 0.95 })) {
      const price = () => page.evaluate((product) => __sc.state().prices.tags?.[product] ?? JSON.stringify(__sc.state().prices), shelf.slots[1][0].product);
      const before = await price();
      await hand.pointAt(front.x, front.y - 0.02, front.z);
      await hand.wheel(2);
      if ((await price()) === before) wrong(`the wheel does not change the price: ${JSON.stringify(await hand.aim())}`);
    }
  }
  if (await go({ x: 6.5, z: -1.1 })) {
    const phase = () => page.evaluate(() => __sc.state().clock.phase);
    const before = await phase();
    await hand.pointAt(6.5, 1.74, 0.2);
    await hand.press('left');
    if ((await phase()) === before) wrong(`the sign was not turned: ${JSON.stringify(await hand.aim())}`);
  }

  mistakes.push(...hand.problems, ...(await hand.errors()).map((error) => `${name}: ${JSON.stringify(error)}`));
  await hand.close();
  const metres = track.reduce((sum, { x, z }, i) => sum + (i ? Math.hypot(x - track[i - 1].x, z - track[i - 1].z) : 0), 0);
  const rest = Math.min(...track.map(({ x, z }) => roomAround(floor, x, z)));
  console.log(`${name}: ${track.length} pictures, ${metres.toFixed(0)} m, ${speeds.length} times along something`);
  for (const slant of SLANTS) {
    const shares = speeds.filter((each) => each.slant === slant).map(({ least }) => least);
    console.log(`  at ${slant}°: never slower than ${Math.round(Math.min(...shares) * 100)} % of what geometry leaves`);
  }
  console.log(`  nearest to anything solid: ${(rest * 100).toFixed(2)} cm, shoulders are ${RADIUS * 100} cm`);
  return { name, track, speeds };
}

const tours = [];
for (const isRefused of lock === 'both' ? [false, true] : [lock === 'refused']) tours.push(await tour(isRefused));
if (out) writeFileSync(out, JSON.stringify(tours));
for (const mistake of new Set(mistakes)) console.log(`✗ ${mistake}`);
process.exitCode = mistakes.length > 0 ? 1 : 0;
