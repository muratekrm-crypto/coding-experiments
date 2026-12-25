/**
 * Goods in a real browser. Not part of `npm run check`, because it has to wait for a slot and takes minutes:
 *
 *     node tests/goods/browser.mjs               everything
 *     node tests/goods/browser.mjs costs life    only these parts
 *
 * costs    the whole house stocked, 7,000 units in the picture at once: draw calls, triangles, and what is written anew
 *          for a picture. The milliseconds are told and not judged: they say more about who else uses this machine.
 * switch   from how far the light version of every package can no longer be told from the good one
 * life     trade in front of the camera, a lost context, another shop: no message, and the state is what one sees
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { openGame } from '../../tools/lib/browser.mjs';
import { ROOT } from '../../tools/lib/paths.mjs';

const { positionals } = parseArgs({ allowPositionals: true });
const PARTS = { costs, switch: versions, life };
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

async function play(options, script) {
  const game = await openGame(options);
  try {
    await script(game.page);
    const problems = new Set([...game.problems, ...(await game.page.evaluate(() => __sc.errors()))]);
    check(problems.size === 0, `no message${[...problems].map((problem) => `\n         ${problem}`).join('')}`);
  } finally {
    await game.close();
  }
}

async function costs() {
  await play({ query: { test: 1, stage: 'goods', show: 'aisle' }, width: 960, height: 540 }, async (page) => {
    const { perf, stats } = await page.evaluate(async () => {
      await __sc.settled();
      return { perf: __sc.perf(), stats: __sc.goods.stats };
    });
    check(perf.calls <= 120 && perf.triangles <= 500_000, `an aisle with ${stats.drawn} units in the picture takes ${perf.calls} calls and ${perf.triangles} triangles, all in all`);
  });
  await play({ query: { test: 1, stage: 'goods', show: 'house' }, width: 960, height: 540 }, async (page) => {
    const seen = await page.evaluate(async () => {
      /** A new shop is taken in by what mirrors it, one side per picture, and by the shadows of the sun. That is not what a picture costs. */
      const rest = async () => {
        await __sc.settled();
        for (let i = 0; i < 12; i++) await __sc.advance(0);
      };
      await rest();
      const all = __sc.perf();
      const { drawn } = __sc.goods.stats;
      const { world } = __sc.view;
      const mine = world.children.filter(({ name }) => / (near|far) (solid|glass|mark)$|^(cartons|tags) |^shades of goods$/.test(name));
      /** Lists of units that the picture before did not have like this, and how many units are in them. */
      const last = new Map();
      const writtenAnew = () => {
        let units = 0;
        for (const { geometry } of mine) {
          const version = Object.values(geometry.attributes).reduce((sum, list) => sum + (list.version ?? list.data?.version ?? 0), 0);
          if (last.has(geometry) && last.get(geometry) !== version) units += geometry.instanceCount ?? 0;
          last.set(geometry, version);
        }
        return units;
      };
      writtenAnew();
      // Nothing changes from here on.
      const scripts = [];
      let idle = 0;
      for (let i = 0; i < 40; i++) {
        await __sc.advance(0);
        scripts.push(__sc.goods.script);
        idle += writtenAnew();
      }
      scripts.sort((a, b) => a - b);
      // Somebody walks through the shop: other slots come into view, and others change their version.
      const walking = [];
      const written = [];
      for (let i = 0; i < 40; i++) {
        __sc.camera({ pos: [2 + i * 0.05, 1.62, -1], look: [3 + i * 0.05, 1.2, -6], fov: 70 });
        await __sc.advance(0);
        walking.push(__sc.goods.script);
        written.push(writtenAnew());
      }
      walking.sort((a, b) => a - b);
      // The first of these pictures is one from another place. All lists together hold 10,200 units, and of these 4,900 are usual.
      const perPicture = written.slice(1).reduce((sum, units) => sum + units, 0) / (written.length - 1);
      __sc.camera(null);
      await __sc.show('house');
      await rest();
      // The same picture without goods.
      for (const mesh of mine) mesh.layers.disableAll();
      await __sc.advance(0);
      const without = __sc.perf();
      return { all, without, drawn, meshes: mine.length, idle, perPicture, script: scripts[0], usual: scripts[20], walking: walking[20], slowest: walking.at(-1), counts: __sc.goods.counts(), missing: __sc.goods.missing() };
    });
    const { all, without, drawn, meshes } = seen;
    const [calls, triangles] = [all.calls - without.calls, all.triangles - without.triangles];
    check(meshes > 10 && drawn >= 7000 && calls <= 80 && triangles <= 500_000, `${drawn} units in the picture take ${calls} calls and ${triangles} triangles`);
    check(all.calls <= 250 && all.triangles <= 900_000 && all.textureMB <= 260, `the whole picture: ${all.calls} calls, ${all.triangles} triangles, ${all.textureMB} MB of textures`);
    check(seen.idle === 0, `when nothing changes ${seen.idle} units are written anew in 40 pictures`);
    check(seen.perPicture < 6000, `while somebody walks ${Math.round(seen.perPicture)} units are written anew for a picture`);
    console.log(`         script of the goods: ${seen.script} ms at best, ${seen.usual} usually; while somebody walks ${seen.walking} usually, ${seen.slowest} at worst`);
    check(JSON.stringify(seen.counts.state) === JSON.stringify(seen.counts.picture), `the state and the picture have the same: ${JSON.stringify(seen.counts.picture)}`);
    console.log(`         without shape: ${seen.missing.shapes.length} packages, without label: ${seen.missing.labels.length} products`);
  });
}

/** The straight line nearest to all these points. */
function lineThrough(points) {
  const mean = (k) => points.reduce((sum, point) => sum + point[k], 0) / points.length;
  const [x, y] = [mean(0), mean(1)];
  const slope = points.reduce((sum, point) => sum + (point[0] - x) * (point[1] - y), 0) / points.reduce((sum, point) => sum + (point[0] - x) ** 2, 0);
  return (at) => y + slope * (at - x);
}

/**
 * The cut-out in the middle of a picture of 1920 × 1080, so that a pixel is as large as there. Versions only change while
 * one walks, and then everything moves by more than a pixel from picture to picture. So nobody sees a change that is no
 * larger than that of the good version when the camera has moved by one pixel. Only the package in the middle counts:
 * its neighbours are larger or smaller, and change somewhere else.
 */
async function versions() {
  const [width, height] = [640, 360];
  const fov = (2 * Math.atan((Math.tan((29 * Math.PI) / 180) * height) / 1080) * 180) / Math.PI;
  const packages = JSON.parse(readFileSync(join(ROOT, 'src/data/specs/packages.json'), 'utf8'));
  await play({ query: { test: 1, stage: 'goods', show: 'packages' }, width, height }, async (page) => {
    await page.evaluate(() => __sc.settled());
    const missing = await page.evaluate(() => __sc.goods.missing().shapes);
    const limit = await page.evaluate(() => __sc.goods.limits.near);
    const needed = [];
    for (const [i, id] of Object.keys(packages).entries()) {
      if (missing.includes(id)) continue;
      const { w, h, d } = packages[id];
      const radius = Math.hypot(w, h, d) / 2;
      const at = [2.2 + (i % 9) * 0.2, 1.62 - Math.floor(i / 9) * 0.36 + h / 2, -4.2];
      const far = [1.2, 1.6, 2, 2.4, 2.8, 3.2, 3.6, 4, 4.2]; // then comes the window
      const seen = await page.evaluate(async ([target, size, distances, angle]) => {
        /** From above, but below the beams of the ceiling. */
        const look = async (distance, near, shift) => {
          __sc.goods.limits.near = near;
          __sc.camera({ pos: [target[0] + 0.12 * distance + shift, target[1] + Math.min(0.3 * distance, 1), target[2] + 0.95 * distance], look: [target[0] + shift, target[1], target[2]], fov: angle });
          await __sc.advance(0);
          return __sc.pixels();
        };
        /** The largest difference in brightness over a spot of two by two pixels, but for one spot in a hundred. */
        const differ = (one, other, half) => {
          const line = innerWidth * 4;
          const spots = [];
          const from = (whole) => Math.max(0, Math.floor((whole / 2 - half) / 2) * 2);
          for (let y = from(innerHeight); y < innerHeight - from(innerHeight) - 1; y += 2) {
            for (let x = from(innerWidth) * 4; x < line - from(innerWidth) * 4 - 4; x += 8) {
              let sum = 0;
              for (const spot of [0, 4, line, line + 4]) for (let k = 0; k < 3; k++) sum += one[y * line + x + spot + k] - other[y * line + x + spot + k];
              spots.push(Math.abs(sum) / 12);
            }
          }
          spots.sort((a, b) => b - a);
          return Math.round(spots[Math.round(spots.length / 100)] * 10) / 10;
        };
        const result = [];
        for (const distance of distances) {
          const good = await look(distance, 99, 0);
          const light = await look(distance, 0, 0);
          const pixel = (2 * distance * Math.tan((angle * Math.PI) / 360)) / innerHeight;
          const moved = await look(distance, 99, pixel);
          const half = size / pixel;
          result.push({ distance, versions: differ(good, light, half), moved: differ(good, moved, half) });
        }
        return result;
      }, [at, radius, far, fov]);
      // Nobody tells 63 from 62.
      const first = seen.find((one, k) => seen.slice(k).every((later) => later.versions <= 1.04 * later.moved));
      console.log(`         ${id.padEnd(14)} radius ${radius.toFixed(3)}: ${seen.map((one) => `${one.distance} m ${one.versions}/${one.moved}`).join(', ')}`);
      // Large ones change farther away than there is room for here: what is to be expected there says the straight line through what was seen.
      const change = (limit * radius) / 0.1;
      const isBeyond = !first && change > far.at(-1) && lineThrough(seen.map((one) => [one.distance, one.versions / one.moved]))(change) <= 1.04;
      needed.push({ id, near: first ? (first.distance * 0.1) / radius : isBeyond ? limit : Infinity });
    }
    // The far lid of the small jar has six corners, which one sees a little too soon; with more it would cost more than 60 triangles.
    const allowed = (id) => (id === 'small_jar' ? 5.1 : limit + 0.1);
    check(needed.every(({ id, near }) => near <= allowed(id)), `for a radius of 0.1 m the versions change at ${limit} m, and needed is ${needed.map(({ id, near }) => `${near.toFixed(1)} for ${id}`).join(', ')}`);
  });
}

async function life() {
  await play({ query: { test: 1, preset: 'week2' }, width: 480, height: 270 }, async (page) => {
    const seen = await page.evaluate(async () => {
      const { state } = { state: __sc.state() };
      state.player.bot = true;
      const f = Object.values(state.shop.furniture).find(({ kind }) => kind === 'wall_shelf');
      __sc.camera({ pos: [f.x + 0.4, 1.6, f.z + 1.6], look: [f.x, 1.1, f.z], fov: 58 });
      await __sc.settled();
      const before = __sc.view.renderer.info.memory.geometries;
      const isSame = [];
      const done = {};
      let dice = 7;
      const random = (n) => (dice = (dice * 48271) % 2147483647) % n;
      for (let i = 0; i < 160; i++) {
        const slots = Object.values(state.shop.furniture).flatMap((piece) => piece.slots.flatMap((level, l) => level.map((slot, k) => ({ id: `${piece.id}:${l}:${k}`, slot }))));
        const full = slots.filter(({ slot }) => slot.count > 0);
        const { id: slot } = full[random(full.length)];
        const held = state.player.hands.right?.kind === 'carton' ? state.shop.cartons[state.player.hands.right.carton] : null;
        const fits = slots.find(({ slot: one }) => held && (one.count === 0 || one.product === held.product));
        const command = [
          { type: 'slot.sweep', slot }, { type: 'slot.pour', slot: fits?.id ?? slot }, { type: 'slot.face', slot }, { type: 'carton.open' }, { type: 'carton.flatten' },
          { type: 'carton.take', carton: Number(Object.keys(state.shop.cartons)[random(8)] ?? 0) }, { type: 'carton.put', x: 1 + random(5), z: -1 - random(4), heading: random(6) },
          { type: 'goods.discard', what: 'all', slot }, { type: 'slot.swap', a: slot, b: slots[random(slots.length)].id }, { type: 'price.set', product: 'vob_garden_peas', price: 50 + 5 * random(20) }, { type: 'cards.drop' },
        ][random(11)];
        if (__sc.do(command).ok) done[command.type] = (done[command.type] ?? 0) + 1;
        await __sc.advance(random(4) / 10, { fps: 10 });
        const { state: there, picture } = __sc.goods.counts();
        isSame.push(['shelf', 'cartons', 'carton', 'cards'].every((kind) => there[kind] === picture[kind]));
      }
      await __sc.advance(3, { fps: 10 });
      await __sc.settled();
      return { done, isSame: isSame.every(Boolean), geometries: __sc.view.renderer.info.memory.geometries - before };
    });
    check(seen.isSame && Object.keys(seen.done).length > 7, `state and picture have the same after each of ${JSON.stringify(seen.done)}`);
    check(seen.geometries < 40, `${seen.geometries} more geometries than before, which all shapes together may need`);

    const picture = () => page.evaluate(async () => {
      await __sc.advance(0);
      return [...__sc.pixels()];
    });
    // While the shop was trading the sun has moved on, and the room that polished things mirror was taken in before.
    await page.evaluate(async () => {
      await __sc.quality('medium');
      await __sc.quality('high');
    });
    const first = await picture();
    await page.evaluate(async () => {
      const { domElement: canvas } = __sc.view.renderer;
      const lose = __sc.view.renderer.getContext().getExtension('WEBGL_lose_context');
      const wait = (name) => new Promise((resolve) => canvas.addEventListener(name, resolve, { once: true }));
      const gone = wait('webglcontextlost');
      lose.loseContext();
      await gone;
      const back = wait('webglcontextrestored');
      setTimeout(() => lose.restoreContext());
      await back;
      await __sc.settled();
    });
    const again = await picture();
    // The room is taken in anew for everything polished, which may change a value by a shade nobody sees.
    const differences = again.map((value, i) => Math.abs(value - first[i])).filter((difference) => difference > 3);
    check(differences.length < again.length / 5000 && Math.max(0, ...differences) <= 8, `a lost context comes back with labels, prices and shine: ${differences.length} of ${again.length} values differ, by ${Math.max(0, ...differences)} of 255 at most`);
  });
}
