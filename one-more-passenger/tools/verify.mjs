// Smoke test of a built page, whatever the game on it is: npm run verify [-- proto]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, ROOT, withGame } from './shot.mjs';

const file = join(ROOT, 'dist', `${process.argv[2] ?? 'index'}.html`);
let failed = 0;
const check = async (name, fn) => {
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
  const before = await g.eval(() => window.__omp.snap('image/png'));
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

console.log(failed ? `${failed} FAILED` : 'All good');
process.exitCode = failed ? 1 : 0;
