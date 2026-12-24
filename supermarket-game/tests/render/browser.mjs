/**
 * The renderer in a real browser. Not part of `npm run check`, because it has to wait for a slot and takes minutes:
 *
 *     node tests/render/browser.mjs                       everything
 *     node tests/render/browser.mjs variants costs        only these parts
 *     node tests/render/browser.mjs rounds --rounds 200    60 unless given: what is left behind once shows in those too
 *
 * variants   every way to draw a thing, in both looks and on all levels: no message, and within the budgets
 * rounds     furniture, rooms, looks and exhibits come and go, the context is lost, the window changes: nothing stays behind
 * costs      texture fetches per pixel, and what a picture takes here: whole, without sun shadows, without the finishing pass
 */
import { parseArgs } from 'node:util';
import { openGame } from '../../tools/lib/browser.mjs';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { rounds: { type: 'string', default: '60' } } });
const PARTS = { variants, rounds, costs };
const BUDGET = { calls: 250, triangles: 900_000, textureMB: 260 };
/**
 * Draw calls of 300 solids with the house around them, and of the street behind them: all passes of one picture, and the
 * eye's alone. In some pictures all three shadow maps of the sun are due at once.
 */
const SOLIDS = 25;
const STREET = { high: 20, medium: 20, low: 12, eye: 12 };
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

async function variants() {
  await play({ query: { test: 1, stage: 'furniture' }, width: 640, height: 360 }, async (page) => {
    for (const look of ['enamel', 'review_lines']) {
      for (const level of ['high', 'medium', 'low']) {
        const seen = await page.evaluate(async ([id, quality]) => {
          await __sc.look(id);
          await __sc.quality(quality);
          const all = {};
          const { world, casters, eye } = __sc.view;
          // Whatever is drawn says so itself. A mesh of the street without its name would count among the solids.
          const street = { all: 0, eye: 0 };
          const count = (_renderer, _scene, camera) => {
            street.all++;
            if (camera === eye) street.eye++;
          };
          for (const scene of [world, casters]) scene.traverse((thing) => void (thing.name.startsWith('street ') && (thing.onBeforeRender = count)));
          for (const what of ['crowd', 'labels', 'materials', 'variants', 'shop']) {
            await __sc.furniture.show(what);
            // The first picture also makes programs and takes in the whole room for reflections.
            await __sc.advance(0.2, { fps: 5 });
            Object.assign(street, { all: 0, eye: 0 });
            await __sc.advance(0.2, { fps: 5 });
            all[what] = { ...__sc.perf(), street: street.all, streetForEye: street.eye };
          }
          return all;
        }, [look, level]);
        const most = (key) => Math.max(...Object.values(seen).map((perf) => perf[key]));
        const solids = seen.crowd.calls - seen.crowd.street;
        check(
          Object.entries(BUDGET).every(([key, limit]) => most(key) <= limit) && solids <= SOLIDS && seen.crowd.level === level,
          `${look}, ${level}: 300 solids in ${solids} calls without the street; at most ${most('calls')} calls, ${most('triangles')} triangles, ${most('textureMB')} MB, ${most('programs')} programs, ${most('script')} ms of script`,
        );
        check(
          most('streetForEye') > 0 && most('street') <= STREET[level] && most('streetForEye') <= STREET.eye,
          `${look}, ${level}: the street in at most ${most('street')} calls, ${most('streetForEye')} of them for the eye`,
        );
      }
    }
  });
}

async function rounds() {
  const count = Number(values.rounds);
  const counts = `(() => ({ ...__sc.view.renderer.info.memory, programs: __sc.view.renderer.info.programs.length, solids: __sc.view.solids.count, textureMB: __sc.perf().textureMB }))()`;
  const same = (what, before, after) => check(JSON.stringify(before) === JSON.stringify(after), `${what}: before ${JSON.stringify(before)}, after ${JSON.stringify(after)}`);

  await play({ query: { test: 1, preset: 'week2' }, width: 320, height: 180 }, async (page) => {
    const { before, after, usual, slowest, refused } = await page.evaluate(async ([total, read]) => {
      const now = () => new Function(`return ${read}`)();
      __sc.camera({ pos: [7, 1.62, -1], look: [2, 1, -5] });
      const { shop, money } = __sc.state();
      money.cash = 10_000_000;
      const floors = ['old_boards', 'terrazzo_grey', 'blue_lino', 'brick'];
      // Two carry an aisle on, one stands in the back room.
      const spots = [{ x: 4, z: -2.5, rot: 1 }, { x: 4, z: -3.5, rot: 1 }, { x: 2, z: -8, rot: 0 }];
      // The first round makes what stays: programs, and room for more things.
      const result = { refused: 0 };
      const scripts = [];
      for (let round = 0; round <= total; round++) {
        const bought = spots.map((spot) => __sc.do({ type: 'furniture.buy', kind: 'low_aisle_shelf', ...spot }));
        result.refused += bought.filter(({ ok }) => !ok).length;
        if (round % 2) shop.rooms.tailor = { use: 'sales', floor: floors[round % 4], wall: shop.rooms.shop.wall };
        else delete shop.rooms.tailor;
        await __sc.advance(0);
        if (round > 0) scripts.push(__sc.perf().script);
        for (const { ok, piece } of bought) if (ok) __sc.do({ type: 'furniture.sell', piece });
        delete shop.rooms.tailor;
        await __sc.advance(0.1, { fps: 10 });
        if (round === 0) result.before = now();
      }
      scripts.sort((a, b) => a - b);
      return { ...result, after: now(), usual: scripts[scripts.length >> 1], slowest: scripts.at(-1) };
    }, [count, counts]);
    same(`${count} rounds of furniture and rooms`, before, after);
    // Others use this machine too, so the slowest picture says little.
    check(refused === 0 && usual < 50, `everything was built; a picture with the house built anew usually takes ${usual} ms of script here, at worst ${slowest} ms`);

    /** The colours of every pixel. No time passes, so film grain stays. */
    const picture = () => page.evaluate(async () => {
      await __sc.advance(0);
      return [...__sc.pixels()];
    });
    /** Polished things mirror each other, so taking the room in once more may change a pixel by a shade nobody sees. */
    const isSame = (one, other) => one.length === other.length && one.every((value, i) => Math.abs(value - other[i]) <= 3);
    await page.evaluate(() => __sc.advance(1.5, { fps: 10 }));
    const first = await picture();
    check(new Set(first).size > 100, 'there is something to see');
    await page.evaluate(async () => {
      const { domElement: canvas } = __sc.view.renderer;
      const lose = __sc.view.renderer.getContext().getExtension('WEBGL_lose_context');
      const wait = (name) => new Promise((resolve) => canvas.addEventListener(name, resolve, { once: true }));
      const gone = wait('webglcontextlost');
      lose.loseContext();
      await gone;
      await __sc.advance(0);
      const back = wait('webglcontextrestored');
      setTimeout(() => lose.restoreContext());
      await back;
      await __sc.settled();
    });
    check(isSame(await picture(), first), 'a lost context comes back with the same picture');

    const resize = async (width, height) => {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      return page.evaluate(async () => (await __sc.advance(0), [__sc.perf().width, __sc.perf().height]));
    };
    check(String(await resize(500, 200)) === '500,200', 'the picture follows the window');
    await resize(320, 180);
    check(isSame(await picture(), first), 'and is the same again afterwards');
  });

  await play({ query: { test: 1, stage: 'furniture' }, width: 320, height: 180 }, async (page) => {
    const turns = Math.ceil(count / 40);
    const { before, after } = await page.evaluate(async ([total, read]) => {
      const now = () => new Function(`return ${read}`)();
      const result = {};
      for (let round = 0; round <= total; round++) {
        for (const what of ['crowd', 'labels', 'materials', 'variants', 'shop']) {
          await __sc.furniture.show(what);
          await __sc.advance(0);
        }
        for (const look of ['review_lines', 'enamel']) await __sc.look(look);
        for (const level of ['low', 'high']) await __sc.quality(level);
        if (round === 0) result.before = now();
      }
      return { ...result, after: now() };
    }, [turns, counts]);
    same(`${turns} rounds of exhibits, looks and levels`, before, after);
  });
}

async function costs() {
  await play({ query: { test: 1, stage: 'furniture' }, width: 960, height: 540 }, async (page) => {
    const views = [
      ['shop', { pos: [6.5, 1.62, -0.6], look: [2.5, 1.2, -5.5] }],
      ['labels', { pos: [4, 1.5, -1.9], look: [3.9, 1.1, -3.2] }],
      ['variants', { pos: [4.1, 1.35, 6.5], look: [4.1, 0.75, 1.75], fov: 52 }],
    ];
    for (const level of ['high', 'low']) {
      const { fetches, times } = await page.evaluate(measure, [views, level]);
      const list = Object.entries(fetches).map(([variant, { most, mean }]) => `${variant} ${most} (${mean})`);
      check(Object.values(fetches).every(({ most }) => most <= 8), `${level}: texture fetches per pixel at most (and on average): ${list.join(', ')}`);
      console.log(`         milliseconds for a shelf of labels at 960 × 540, drawn here by the processor: ${Object.entries(times).map((pair) => pair.join(' ')).join(', ')}`);
    }
  });
}

/** Runs in the page. Counts by letting every pixel show which material drew it and how many texture fetches that took. */
async function measure([views, level]) {
  const { view: { renderer, world, eye, materials } } = __sc;
  await __sc.quality(level);
  __sc.hour(9);

  /** What the scene is drawn into: three.js tells its hooks. */
  let target;
  const hook = world.onBeforeRender;
  world.onBeforeRender = (...all) => {
    target = all[3];
    hook(...all);
  };
  await __sc.advance(0);
  world.onBeforeRender = hook;
  const { width, height, samples, constructor: Target } = target;

  const samplers = { sampler2D: 2, sampler2DArray: 3, sampler3D: 3, samplerCube: 3, sampler2DShadow: 3 };
  const counters = Object.entries(samplers).map(([kind, size]) => {
    const type = kind === 'sampler2DShadow' ? 'float' : 'vec4';
    return `${type} counted(highp ${kind} s, vec${size} at) { fetches++; return texture(s, at); }
${type} countedLod(highp ${kind} s, vec${size} at, float lod) { fetches++; return textureLod(s, at, lod); }`;
  });
  /** Changes all shaders of the world until the result is called. */
  const rewrite = (change) => {
    const before = [...materials.all].filter(({ fragmentShader }) => fragmentShader.includes('void main')).map((material) => [material, material.fragmentShader]);
    const set = (material, fragmentShader) => Object.assign(material, { fragmentShader, needsUpdate: true });
    for (const [i, [material, shader]] of before.entries()) set(material, change(shader, i));
    return () => before.forEach(([material, shader]) => set(material, shader));
  };
  const scene = new Target(width, height, { type: 1016, samples });
  const plain = new Target(width, height, { type: 1016, samples: 0 });
  const draw = (into) => {
    renderer.setRenderTarget(into);
    renderer.clear();
    renderer.render(world, eye);
    return into;
  };

  const fetches = {};
  const pixels = new Uint16Array(width * height * 4);
  // Halves, exact for the small numbers here.
  const numberOf = (half) => (half === 0 ? 0 : (1 + (half & 1023) / 1024) * 2 ** ((half >> 10) - 15));
  for (const [what, camera] of views) {
    await __sc.furniture.show(what);
    __sc.camera(camera);
    await __sc.advance(0);
    const names = [];
    const back = rewrite((shader, i) => {
      names[i] = [...materials.all][i].name;
      if (!shader.includes('uVolumeRed')) return shader;
      const [head, ...rest] = shader.split('struct Surface');
      const body = `struct Surface${rest.join('struct Surface')}`.replace(/\btexture\(/g, 'counted(').replace(/\btextureLod\(/g, 'countedLod(');
      return `${head}\nint fetches = 0;\n${counters.join('\n')}\n${body.replace(/\}\s*$/, `  oLight = vec4(float(fetches), ${i + 1}.0, 0.0, 1.0);\n}\n`)}`;
    });
    const others = world.children.filter(({ visible, material }) => visible && !material?.userData.variant);
    for (const mesh of others) mesh.visible = false;
    renderer.readRenderTargetPixels(draw(plain), 0, 0, width, height, pixels);
    for (const mesh of others) mesh.visible = true;
    back();
    for (let i = 0; i < pixels.length; i += 4) {
      const name = names[numberOf(pixels[i + 1]) - 1];
      if (!name) continue;
      const count = numberOf(pixels[i]);
      const one = (fetches[name] ??= { most: 0, sum: 0, pixels: 0 });
      one.most = Math.max(one.most, count);
      one.sum += count;
      one.pixels++;
    }
  }
  for (const one of Object.values(fetches)) one.mean = Math.round((10 * one.sum) / one.pixels) / 10;

  // Reading one pixel waits until all of them are there.
  await __sc.furniture.show('labels');
  __sc.camera(views[1][1]);
  const gl = renderer.getContext();
  const one = new Uint8Array(4);
  const half = new Uint16Array(4);
  const times = {};
  /** Takes turns, and keeps the fastest of each kind, because others use this machine too. */
  const time = (kinds) => {
    for (let turn = 0; turn < 12; turn++) {
      for (const [what, picture] of Object.entries(kinds)) {
        const start = performance.now();
        picture();
        if (turn > 0) times[what] = Math.round(Math.min(times[what] ?? Infinity, performance.now() - start));
      }
    }
  };
  const whole = () => {
    void __sc.advance(0);
    renderer.setRenderTarget(null);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one);
  };
  const withoutFinish = () => renderer.readRenderTargetPixels(draw(scene), 0, 0, 1, 1, half);
  const withNewShadows = () => {
    __sc.view.touch();
    whole();
  };
  time({ whole, 'with all shadows drawn anew': withNewShadows, 'without the finishing pass': withoutFinish });
  const back = rewrite((shader) => shader.replace('dot(s.face, uSun) > 0.0 ? sunAt(s.position, s.face) : 0.0', '1.0'));
  time({ 'without shadows of the sun': whole });
  back();
  await __sc.advance(0);
  scene.dispose();
  plain.dispose();
  return { fetches, times };
}
