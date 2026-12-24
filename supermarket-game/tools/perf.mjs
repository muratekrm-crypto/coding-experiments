/**
 * What pictures cost, against the budgets of docs/style.md 1.8, and whether anything stays behind when one plays on:
 *
 *   node tools/perf.mjs                   the named worst views, then twelve minutes of play: twice the same six
 *   node tools/perf.mjs views --search    besides, looks from everywhere in the full shop for a view that is worse
 *   node tools/perf.mjs growth --minutes 60
 *   node tools/perf.mjs growth --plant leak    puts a leak into the page, to see that it is found
 *
 * views   the full shop with forty people, the shop of the second week, and the street: draw calls,
 *         triangles, texture memory, and script for each picture
 * growth  the bot keeps the shop, again and again through the same days. The first time everything is made that is made once and
 *         kept; what the second time adds, and a third time again, is a leak. The same saved shop is loaded for both counts:
 *         geometries, textures, texture memory, programs, things in the page and listeners have to be as many as before,
 *         the memory of the script about as much. A leak that needs something the bot never does is not found
 *
 * Counts are exact on every machine. Script time is not: it is the fast quarter of many pictures, and if the machine is
 * busier than it has cores, too much of it is told, but is no fault. Without a graphics card nothing here says how fast
 * the game draws. Ends with 1 if a budget is broken or something grows.
 */
import { cpus, loadavg } from 'node:os';
import { parseArgs } from 'node:util';
import { drawSeldom, playFilm } from './lib/film.mjs';
import { growthOf } from './lib/growth.mjs';
import { importGame } from './lib/sim.mjs';
import { showView } from './lib/views.mjs';
import { visit } from './lib/visit.mjs';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { search: { type: 'boolean', default: false }, minutes: { type: 'string', default: '12' }, plant: { type: 'string' } } });
const PARTS = { views, growth };
const BUDGET = { calls: 250, triangles: 900_000, textureMB: 260, script: 6 };
const SIZE = { width: 320, height: 180 };
const VIEWS = {
  'full shop, from the door': { of: 'full', camera: { pos: [6.5, 1.62, -0.35], look: [1, 1.1, -5.7], fov: 70 } },
  'full shop, through all houses': { of: 'full', camera: { pos: [0.6, 1.62, -0.7], look: [20, 1.2, -5.5], fov: 70 } },
  'full shop, from the back': { of: 'full', camera: { pos: [7.4, 1.62, -14.4], look: [2, 1.1, -10.5], fov: 70 } },
  'full shop, from the street': { of: 'full', camera: { pos: [10, 1.65, 7.5], look: [8, 1.3, -3], fov: 70 } },
  'full shop, from under the ceiling': { of: 'full', camera: { pos: [20.6, 2.7, -0.3], look: [4, 0.4, -6], fov: 75 } },
  'second week, from the door': { of: 'week2', camera: { pos: [6.5, 1.62, -0.35], look: [2.6, 1.15, -4.4], fov: 62 } },
  'second week, a shelf': { of: 'week2', camera: { pos: [0.5, 1.5, -4.5], look: [0.5, 1.2, -5.7], fov: 58 } },
  'the street': { of: 'week2', camera: { pos: [9.5, 1.65, 2.2], look: [-6, 1.9, 5], fov: 70 } },
};
const begin = performance.now();
const problems = [];
const seconds = () => `${((performance.now() - begin) / 1000).toFixed(0)} s`;
const isBusy = () => loadavg()[0] > cpus().length;
const { shopAt, film } = await importGame('tools/bots/scenes.ts', 'tools/bots/film.ts');

const parts = positionals.length > 0 ? positionals : Object.keys(PARTS);
for (const part of parts) {
  if (!PARTS[part]) throw new Error(`There is no part ${part}, only ${Object.keys(PARTS).join(' and ')}`);
  await PARTS[part]();
}
console.log(problems.length === 0 ? `Within all budgets (${seconds()}).` : `\n${problems.length} fault${problems.length > 1 ? 's' : ''} (${seconds()}):\n${[...new Set(problems)].map((line) => `- ${line}`).join('\n')}`);
process.exitCode = problems.length > 0 ? 1 : 0;

async function open(query, work, prepare) {
  return visit({ query: { test: 1, ...query }, ...SIZE, prepare }, problems, work);
}

/** Costs of the present picture, with the script of a dozen like it: the third fastest. */
function measure(page) {
  return page.evaluate(async () => {
    const scripts = [];
    for (let i = 0; i < 12; i++) {
      await window.__sc.advance(1 / 30, { fps: 30 });
      scripts.push(window.__sc.perf().script);
    }
    return { ...window.__sc.perf(), script: scripts.toSorted((a, b) => a - b)[2] };
  });
}

async function views() {
  const shops = {
    full: shopAt({ preset: 'full_shop', hour: 11, crowd: 40 }),
    week2: shopAt({ preset: 'week2', hour: 11, suits: 'busy' }),
  };
  await open({ preset: 'week2' }, async (page) => {
    const triangles = {};
    console.log(`${'view'.padEnd(36)}${['people', 'calls', 'triangles', 'MB', 'programs', 'script ms'].map((word) => word.padStart(11)).join('')}`);
    for (const [name, { of, camera }] of Object.entries(VIEWS)) {
      const shop = shops[of];
      if (!shop) throw new Error(`The shop for "${name}" does not come about`);
      await showView(page, { state: shop.state, camera }, 0.2);
      const cost = await measure(page);
      triangles[name] = cost.triangles;
      console.log(`${name.padEnd(36)}${[shop.people, cost.calls, cost.triangles, cost.textureMB, cost.programs, cost.script].map((value) => String(value).padStart(11)).join('')}`);
      judge(name, cost);
    }
    const [name, { of, camera }] = Object.entries(VIEWS).toSorted(([a], [b]) => triangles[b] - triangles[a])[0];
    if (triangles[name] > BUDGET.triangles) {
      await showView(page, { state: shops[of].state, camera }, 0.2);
      console.log(`Most of the triangles in "${name}" (shadows by themselves): ${(await heaviest(page)).map(([what, count]) => `${what} ${count}`).join(', ')}`);
    }
    if (values.search) await search(page, shops.full);
  });
}

/** What the picture gets cheaper by if one mesh is left out: the eight dearest, with their names. */
function heaviest(page) {
  return page.evaluate(async () => {
    const api = window.__sc;
    const count = async () => {
      await api.advance(0);
      return api.perf().triangles;
    };
    let root = api.view.world;
    while (root.parent) root = root.parent;
    const meshes = [];
    root.traverse((thing) => void (thing.isMesh && thing.visible && meshes.push(thing)));
    // Shadows of what stands still are drawn when it has changed, a few pictures later: not part of the comparison.
    let all = 0;
    for (let same = 0, i = 0; same < 4 && i < 30; i++) {
      const now = await count();
      same = now === all ? same + 1 : 0;
      all = now;
    }
    const found = {};
    for (const mesh of meshes) {
      const { mask } = mesh.layers;
      mesh.layers.mask = 0;
      const less = all - (await count());
      mesh.layers.mask = mask;
      const name = mesh.name || mesh.parent?.name || 'something without a name';
      found[name] = (found[name] ?? 0) + less;
    }
    return Object.entries(found).toSorted(([, a], [, b]) => b - a).slice(0, 8);
  });
}

function judge(name, cost) {
  for (const key of ['calls', 'triangles', 'textureMB']) if (cost[key] > BUDGET[key]) problems.push(`${name}: ${cost[key]} ${key}, more than ${BUDGET[key]}`);
  if (cost.script <= BUDGET.script) return;
  const words = `${name}: ${cost.script} ms of script for a picture, more than ${BUDGET.script}`;
  if (isBusy()) console.log(`  ${words}; not counted, the machine is busy (load ${loadavg()[0].toFixed(0)} on ${cpus().length} cores)`);
  else problems.push(words);
}

/** From every second metre of the house in eight directions: the most calls and the most triangles. */
async function search(page, { state }) {
  const worst = await page.evaluate(async (json) => {
    const api = window.__sc;
    api.load(json);
    await api.settled();
    const found = {};
    let count = 0;
    for (let x = 1; x < 21; x += 2) {
      for (let z = -1; z > -21; z -= 2) {
        for (let turn = 0; turn < 8; turn++) {
          const heading = (turn * Math.PI) / 4;
          api.camera({ pos: [x, 1.62, z], look: [x + Math.sin(heading), 1.5, z + Math.cos(heading)], fov: 75 });
          await api.advance(0);
          count++;
          const cost = api.perf();
          for (const key of ['calls', 'triangles']) if (cost[key] > (found[key]?.[key] ?? 0)) found[key] = { ...cost, x, z, turn: turn * 45 };
        }
      }
    }
    return { found, count };
  }, state);
  for (const [key, cost] of Object.entries(worst.found)) {
    const name = `of ${worst.count} views the one with most ${key}, from ${cost.x}, ${cost.z}, ${cost.turn}°`;
    console.log(`${name}: ${cost.calls} calls, ${cost.triangles} triangles`);
    judge(name, { ...cost, script: 0 });
  }
}

async function growth() {
  const minutes = Number(values.minutes) / 2;
  // Days of play until there are enough minutes, from the second week on.
  const movie = film({ who: 'average', preset: 'week2', days: Math.ceil(minutes / 12) });
  const end = Math.min(movie.end.tick, movie.start + minutes * 600);
  await open(movie.game, async (page) => {
    const session = await page.context().newCDPSession(page);
    const saved = await page.evaluate(() => window.__sc.save());
    /** Back to the same shop and the same place, then everything is counted. */
    const count = async () => {
      await showView(page, { state: saved, camera: VIEWS['second week, from the door'].camera }, 0.2);
      await session.send('HeapProfiler.collectGarbage');
      const { usedSize } = await session.send('Runtime.getHeapUsage');
      const { nodes, jsEventListeners } = await session.send('Memory.getDOMCounters');
      const gpu = await page.evaluate(() => {
        const { geometries, textures, textureMB, programs } = window.__sc.perf();
        return { geometries, textures, textureMB, programs };
      });
      return { ...gpu, nodes, listeners: jsEventListeners, heapMB: Math.round(usedSize / 1e5) / 10 };
    };
    const play = () => playFilm(page, movie, { end, draw: 30 });
    await play();
    let before = await count();
    if (values.plant === 'leak') await page.evaluate(plantLeak);
    // What comes for a moment only can be drawn for the first time in the second round. A leak grows in the third as well.
    for (const round of ['second', 'third']) {
      const { answers, apart } = await play();
      problems.push(...answers.slice(0, 3).map((line) => `Another answer than in Node: ${line}`));
      if (apart) problems.push(`The page and Node live through different days: ${apart}`);
      const after = await count();
      const grown = growthOf(before, after);
      console.log(`growth over ${Math.round((end - movie.start) / 600)} minutes of play, the ${round} time: ${Object.entries(after).map(([key, value]) => `${key} ${before[key]}${value === before[key] ? '' : ` → ${value}`}`).join(', ')}`);
      if (grown.length === 0) return;
      if (round === 'third') problems.push(...grown);
      before = after;
    }
  }, drawSeldom);
}

/** Runs in the page: with every poured shelf a mesh with a geometry of its own that nobody takes away. */
function plantLeak() {
  const { world } = window.__sc.view;
  const act = window.__sc.do;
  let model = null;
  world.traverse((thing) => (model ??= thing.isMesh && thing.geometry.attributes.position?.count < 5000 ? thing : null));
  window.__sc.do = (command) => {
    if (command.type === 'slot.pour') {
      const copy = new model.constructor(model.geometry.clone(), model.material);
      copy.frustumCulled = false;
      world.add(copy);
    }
    return act(command);
  };
}
