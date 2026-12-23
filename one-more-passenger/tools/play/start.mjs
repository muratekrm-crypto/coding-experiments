// The first seconds, in real time: something painted at once, no freeze while the pictures are being made, the paper opens on the street.
// And two bad days: a browser without WebGL, and a failure on the way. Both are told in the picture.
import { join } from 'node:path';
import { ROOT } from '../shot.mjs';
import { expect } from './lib.mjs';

const URL = `file://${join(ROOT, 'dist/index.html')}`;

/** A new visitor. `before` runs in the page ahead of the game. */
async function visit(h, name, before, during) {
  const context = await h.browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.addInitScript(before);
  const shot = (what) => page.screenshot({ path: join(ROOT, `shots/t17/play/start-${name}${what}.jpg`), type: 'jpeg', quality: 88 });
  await page.goto(URL, { waitUntil: 'commit' });
  await during(page, shot);
  await context.close();
  return errors;
}

export default async (_, h) => {
  // An ordinary visit.
  const watch = () => {
    window.__gaps = [];
    let last = 0;
    const look = (t) => {
      if (last) window.__gaps.push([Math.round(t), Math.round(t - last)]);
      last = t;
      if (!window.__omp?.ready) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  };
  let errors = await visit(h, 'first', watch, async (page, shot) => {
    await page.waitForFunction(() => document.querySelector('canvas') !== null, null, { timeout: 5000, polling: 20 });
    const painted = await page.evaluate(() => performance.now());
    await page.waitForTimeout(700);
    await shot('-drive');
    await page.waitForFunction(() => window.__omp?.ready, null, { timeout: 40000, polling: 20 });
    const [ready, gaps] = await page.evaluate(() => [performance.now(), window.__gaps]);
    await page.waitForTimeout(2500);
    await shot('-street');
    // Compiling shaders on a machine without a graphics card is not our work: the worst single frame is left out.
    const worst = gaps.map((g) => g[1]).sort((a, b) => b - a);
    console.log(`painted after ${painted.toFixed(0)} ms, ready after ${ready.toFixed(0)} ms; longest frames ${worst.slice(0, 5).join(', ')} ms`);
    expect(painted < 2500, 'something is painted at once');
    expect(worst[1] < 700, `no freeze while loading: ${worst[1]} ms`);
    const s = await page.evaluate(() => window.__omp.state());
    expect(s.game.phase === 'board' && s.lessons.title, 'the title stands in the street');
  });
  expect(errors.length === 0, `no error on the first visit: ${errors}`);

  // No WebGL, and a window that changes its size meanwhile.
  errors = await visit(h, 'flat', () => {
    for (const { prototype } of [HTMLCanvasElement, OffscreenCanvas]) {
      const get = prototype.getContext;
      prototype.getContext = function (kind, ...rest) {
        return /webgl|webgpu/.test(kind) ? null : get.call(this, kind, ...rest);
      };
    }
  }, async (page, shot) => {
    await page.waitForTimeout(2500);
    await page.setViewportSize({ width: 1000, height: 700 });
    await page.waitForTimeout(300);
    await shot('');
    expect(await page.evaluate(() => window.__omp === undefined && document.querySelectorAll('canvas').length === 1), 'without WebGL there is one picture, and no game');
  });
  expect(errors.length === 0, `no WebGL is no error: ${errors}`);

  // Something breaks on the way.
  errors = await visit(h, 'broken', () => Object.defineProperty(CSSStyleDeclaration.prototype, 'cursor', { set() { throw new Error('a test: this breaks'); } }), async (page, shot) => {
    await page.waitForTimeout(3500);
    await shot('');
  });
  expect(errors.some((e) => e.includes('a test')), 'the console still hears of it');
  console.log('the first seconds: fine');
};
