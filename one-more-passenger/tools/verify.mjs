// Smoke test of a built page, whatever the game on it is: npm run verify [-- proto]
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { GAME, launch, ROOT, withGame } from './shot.mjs';

const file = process.argv[2] ? join(ROOT, 'dist', `${process.argv[2]}.html`) : GAME;
let failed = 0;
const only = process.env.ONLY;
const check = async (name, fn) => {
  if (only && !name.includes(only)) return;
  const t = performance.now();
  try {
    const note = await fn();
    console.log(`ok    ${name}${note ? `  (${note})` : ''}  ${Math.round(performance.now() - t)} ms`);
  } catch (e) {
    failed++;
    console.log(`FAIL  ${name}\n${e.message}`);
  }
};

/** A strip of 6 frames with real input in it. Returns the bytes. */
const play = async (opts, name) => {
  const browser = await launch(); // A new browser each time: nothing may carry over.
  try {
    return await withGame({ file, browser, outDir: join(ROOT, 'shots/verify'), ...opts }, async (g) => {
      await g.mouse.move(700, 600);
      const path = await g.strip(name, {
        frames: 6, every: 100, during: async (i) => {
          if (i === 1) await g.mouse.down();
          if (i === 3) await g.mouse.up();
          if (i === 4) await g.key.press('Space');
        },
      });
      return readFileSync(path);
    });
  } finally {
    await browser.close();
  }
};

let first;
await check('opens from disk, no errors', async () => void (first = await play({}, 'a')));
if (!process.argv[2]) await check('the licences of the libraries go with it', () => {
  const html = readFileSync(file, 'utf8');
  for (const name of ['pixi.js', 'colord', 'earcut', 'eventemitter3', 'ismobilejs', 'parse-svg-path']) assert.ok(html.includes(`== ${name} ==`), `no notice of ${name}: see docs/credits.md`);
});
await check('second run is byte-identical', async () => {
  assert.ok(first?.equals(await play({}, 'b')), 'shots/verify/a.jpg and b.jpg differ');
});
await check('strict CSP: same bytes', async () => assert.ok(first?.equals(await play({ csp: true }, 'csp')), 'csp.jpg differs from a.jpg'));
await check('strict CSP in a sandboxed iframe: same bytes', async () => {
  assert.ok(first?.equals(await play({ csp: true, sandbox: true }, 'sandbox')), 'sandbox.jpg differs from a.jpg');
});
await check('real time runs; manual stands still', () => withGame({ file, manual: false, size: [640, 360] }, async (g) => {
  const time = async () => (await g.state()).clock.time;
  const a = await time();
  await g.page.waitForTimeout(500);
  const b = await time();
  assert.ok(b > a, 'time does not pass');
  await g.eval(() => window.__omp.manual(true));
  const c = await time();
  await g.page.waitForTimeout(200);
  assert.equal(await time(), c);
  return `${(b - a).toFixed(2)} s of game in 0.5 s`;
}));
await check('a hold ends when the mouse is released outside or the window loses focus', () => withGame({ file, size: [960, 540] }, async (g) => {
  const down = async () => (await g.state()).input.pointer.down;
  await g.mouse.move(900, 500);
  await g.mouse.down();
  assert.equal(await down(), true);
  await g.page.mouse.move(-50, -50);
  await g.page.mouse.up();
  assert.equal(await down(), false);
  await g.mouse.move(900, 500);
  await g.mouse.down();
  await g.eval(() => void window.dispatchEvent(new Event('blur')));
  assert.equal(await down(), false);
}));
await check('window sizes: the design space is always inside the view', () => withGame({ file }, async (g) => {
  for (const [width, height] of [[2560, 1080], [1280, 720], [600, 900], [1920, 1080]]) {
    await g.page.setViewportSize({ width, height });
    await g.page.waitForFunction(([w, h]) => {
      const v = window.__omp.state().view;
      return Math.abs(v.visible.width * v.scale - w) < 1 && Math.abs(v.visible.height * v.scale - h) < 1;
    }, [width, height], { timeout: 3000 });
    const { visible: v } = (await g.state()).view;
    assert.ok(v.x <= 0.01 && v.y <= 0.01 && v.x + v.width >= 1919.99 && v.y + v.height >= 1079.99, JSON.stringify(v));
  }
}));
await check('comes back after the GPU context is lost', () => withGame({ file, size: [960, 540] }, async (g) => {
  // One frame without time first, for some of the picture only knows in the next frame what has changed in this one (the light on the lips).
  const before = await g.eval(() => {
    window.__omp.step(0);
    return window.__omp.snap('image/png');
  });
  const after = await g.eval(async () => {
    const canvas = document.querySelector('#game canvas');
    const ext = canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
    const once = (type) => new Promise((r) => canvas.addEventListener(type, r, { once: true }));
    const lost = once('webglcontextlost');
    ext.loseContext();
    await lost;
    window.__omp.step(0);
    const back = once('webglcontextrestored');
    await new Promise((r) => setTimeout(r, 50));
    ext.restoreContext();
    await back;
    await new Promise((r) => setTimeout(r, 50));
    return window.__omp.snap('image/png');
  });
  assert.ok(before === after, 'the picture is different afterwards');
}));

/**
 * What is on the graphics card, against what has been painted: the picture as it is, and again after the card has lost everything and got it back from the
 * finished paintings. Whatever went there half painted differs. The clock stands meanwhile. Returns [now, afresh], as data: URIs.
 */
const afresh = (g) => g.eval(async () => {
  const canvas = document.querySelector('#game canvas');
  const o = window.__omp;
  // Under the hand of a test the picture would be made with all care; here it has to stay what the player has seen.
  o.manual(true);
  o.step(0);
  const now = o.snap('image/png');
  const ext = canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
  const once = (type) => new Promise((r) => canvas.addEventListener(type, r, { once: true }));
  const lost = once('webglcontextlost');
  ext.loseContext();
  await lost;
  const back = once('webglcontextrestored');
  await new Promise((r) => setTimeout(r, 50));
  ext.restoreContext();
  await back;
  await new Promise((r) => setTimeout(r, 50));
  // The thousands behind the glass are printed anew by the next frame, as in the game; no time passes in it.
  o.step(0);
  return [now, o.snap('image/png')];
});
/** Share of the picture that is not the same, down to this part of its height, and where: rectangles of a grid, in design units. Runs in the page, which can read pictures. */
const differs = (g, a, b, { least = 24, down = 1 } = {}) => g.eval(async ([a, b, least, down]) => {
  const load = (src) => new Promise((done, no) => Object.assign(new Image(), { onload() { done(this); }, onerror: no, src }));
  const [p, q] = [await load(a), await load(b)];
  const [w, h] = [480, Math.round((480 * p.height) / p.width)];
  const read = (img) => {
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, 0, 0, w, h);
    return x.getImageData(0, 0, w, h).data;
  };
  const [d, e] = [read(p), read(q)];
  const cells = new Map();
  let n = 0;
  for (let i = 0; i < w * Math.round(h * down); i++) {
    const far = Math.max(...[0, 1, 2].map((k) => Math.abs(d[i * 4 + k] - e[i * 4 + k])));
    if (far < least) continue;
    n++;
    const key = `${Math.floor(((i % w) / w) * 16) * 120},${Math.floor((Math.floor(i / w) / h) * 9) * 120}`;
    cells.set(key, (cells.get(key) ?? 0) + 1);
  }
  return { share: n / (w * h), at: [...cells].sort((x, y) => y[1] - x[1]).slice(0, 6).map(([k, v]) => `${k} (${v})`) };
}, [a, b, least, down]);
const keepPicture = (name, uri) => {
  mkdirSync(join(ROOT, 'shots/verify'), { recursive: true });
  writeFileSync(join(ROOT, 'shots/verify', `${name}.png`), Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64'));
};

// By a clock that stands, everything is painted before anybody looks. A player has a clock that runs, and a window that changes.
const RETINA = { file, manual: false, dpr: 2, size: [1000, 600], timeout: 240000 };
for (const [name, during] of [
  ['a window that changes while the page loads', async (page) => {
    await page.waitForSelector('#game canvas', { state: 'attached' });
    for (const [width, height] of [[1100, 640], [900, 620], [1200, 700]]) {
      await page.waitForTimeout(700);
      await page.setViewportSize({ width, height });
    }
  }],
  ['full screen and back in the middle of play, and another screen', null],
]) {
  await check(`real time, fine screen: ${name}: nothing is half painted`, () => withGame({ ...RETINA, during }, async (g) => {
    // The paper has gone, and the menu behind the scenes is being painted.
    await g.page.waitForFunction(() => window.__omp.state().clock.frames > 12 && document.querySelectorAll('#game canvas').length === 1, null, { timeout: 240000 });
    if (!during) {
      const cdp = await g.page.context().newCDPSession(g.page);
      const size = (width, height, deviceScaleFactor) => cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false });
      for (const [w, h, d] of [[1280, 800, 2], [1000, 600, 2], [1000, 600, 1], [1100, 640, 2]]) {
        await g.key.down('Space');
        await size(w, h, d);
        await g.page.waitForTimeout(900);
        await g.key.up('Space');
      }
      await g.page.waitForTimeout(1500);
    }
    const [now, again] = await afresh(g);
    keepPicture(during ? 'load-now' : 'play-now', now);
    keepPicture(during ? 'load-afresh' : 'play-afresh', again);
    const { share, at } = await differs(g, now, again);
    const { view, quality } = await g.state();
    assert.ok(share < 0.0005, `${(share * 100).toFixed(2)} % of the picture is another one after everything has gone to the graphics card anew, at ${at.join(', ')}`);
    return `${(share * 100).toFixed(3)} % differs, ${view.resolution} pixels for one, step ${quality.step}`;
  }));
}

// Whatever is painted while somebody plays goes to the card in strips (src/engine/strips.ts): a bus inside, a giant, the districts on the last way home.
if (!process.argv[2]) await check('what is painted on the way is not half painted either', () => withGame({ file, size: [1280, 720] }, async (g) => {
  const { citySave, core } = await import('./play/core.mjs');
  const shares = [];
  const same = async (what, down = 1) => {
    const [now, again] = await afresh(g);
    keepPicture(`way-${what}-now`, now);
    keepPicture(`way-${what}-afresh`, again);
    const { share, at } = await differs(g, now, again, { down });
    assert.ok(share < 0.0005, `${what}: ${(share * 100).toFixed(2)} % of the picture is another one, at ${at.join(', ')}`);
    shares.push(`${what} ${(share * 100).toFixed(3)} %`);
  };
  const game = core.Game.start(5);
  core.play(game, new core.SteadyHand(5), { until: (x) => x.state.best >= 9500 && x.bus.phase === 'board' && !x.bus.hand && x.inside?.buses.length > 0, most: 6 * 3600 });
  await g.do('load', game.save());
  await g.until('(s) => s.dive.ready[0] && s.below.floors[1]', { max: 60000, every: 100 });
  await g.mouse.move((await g.state()).below.at.x, (await g.state()).below.at.y, { ms: 200 });
  const { below } = await g.state();
  await g.mouse.click(below.at.x, below.at.y);
  await g.until('(s) => s.below.depth === 1 && !s.dive.flying', { max: 20000, every: 50 });
  await g.step(1500);
  await same('inside');
  await g.do('load', citySave({ at: 'bazaar', aboard: 0 }));
  await g.step(2500);
  await same('giant');
  await g.do('load', citySave({ at: 'high-rise', aboard: 189700 }));
  await g.step(1500);
  await g.do('ending', 'credits', 0);
  await g.step(26000);
  // The million below are printed anew by the card itself, in the middle of another step.
  await same('credits', 0.6);
  return shares.join(', ');
}));

console.log(failed ? `${failed} FAILED` : 'All good');
process.exitCode = failed ? 1 : 0;
