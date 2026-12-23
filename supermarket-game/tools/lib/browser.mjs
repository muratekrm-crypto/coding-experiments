/** Opens the built game in a browser without a window. For every tool that looks at the game or plays it. */
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { buildPage } from './build.mjs';
import { ROOT } from './paths.mjs';
import { serve } from './server.mjs';
import { takeSlot } from './slot.mjs';

/** Installed for the whole machine, next to its browser. */
const { chromium } = createRequire(import.meta.url)('playwright');

/** Asked by the page, in the middle of getContext(), before it draws 3D for the first time. */
const SLOT = '/render-slot';

/** Of a page that has drawn already, and does not draw now. */
const RESTING = Promise.resolve({ release() {} });

/** Milliseconds until window.__sc must exist, or the page must at least have asked for a slot: that wait does not count. */
const START_LIMIT = 60_000;

/** The browser about itself: without a graphics card it has to copy every finished picture. */
const NOT_OURS = /GL Driver Message .*GPU stall due to ReadPixels/;

/**
 * `query` is the address behind the question mark, as an object: { test: 1, preset: 'slice' }.
 * `prepare(page)` runs before the page is loaded, for example to put something wrong into it on purpose.
 * `built`: a folder with a finished page, to look at that one instead of the present source.
 * `problems` collects everything the browser complains about. Close it when done, also after an error.
 * A page keeps its render slot as long as it is open. One that stays open for hours, to try things out, gives it back
 * with `rest()` and draws only inside `drawing(work)`, a few minutes at a time: others are waiting.
 */
export async function openGame({ query = {}, width = 960, height = 540, sharpness = 1, prepare, built } = {}) {
  const folder = built ?? (await buildPage());
  const problems = [];
  let slot = null;
  const take = () => takeSlot(`page ${JSON.stringify(query)}`);
  const server = await serve(built ? [folder] : [folder, join(ROOT, 'public')], {
    [SLOT]: async () => {
      slot ??= take();
      await slot;
    },
  });
  const rest = async () => {
    const held = slot;
    if (held) slot = RESTING;
    (await held)?.release();
  };
  const drawing = async (work) => {
    await rest();
    slot = take();
    await slot;
    try {
      return await work();
    } finally {
      await rest();
    }
  };
  const browser = await chromium.launch();
  const close = async () => {
    await browser.close();
    server.close();
    await rest();
  };
  try {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: sharpness });
    const page = await context.newPage();
    // Waiting for a slot can take long, and a script knows best how long it wants to play.
    page.setDefaultTimeout(0);
    const failed = Promise.withResolvers();
    page.on('console', (message) => {
      const isComplaint = ['error', 'warning'].includes(message.type()) && !NOT_OURS.test(message.text());
      if (isComplaint) problems.push(`Console ${message.type()}: ${message.text()}`);
    });
    page.on('pageerror', (error) => {
      problems.push(`Page error: ${error.stack ?? error}`);
      failed.resolve(false);
    });
    page.on('response', (response) => {
      if (response.status() < 400) return;
      problems.push(`${response.status()}: ${response.url()}`);
      failed.resolve(false);
    });
    await page.addInitScript(askForSlot, SLOT);
    await prepare?.(page);
    await page.goto(`${server.url}?${new URLSearchParams(query)}`);
    if ('test' in query) {
      const started = page.waitForFunction(() => window.__sc, null, { timeout: START_LIMIT }).then(() => true, () => slot !== null);
      if (!(await Promise.race([started, failed.promise]))) throw new Error(`The page did not start.\n${problems.join('\n')}`);
      await page.evaluate(() => window.__sc.ready);
    }
    return { page, problems, url: server.url, close, rest, drawing };
  } catch (error) {
    await close();
    throw error;
  }
}

/** Runs in the page. The request is synchronous: the page stands still until the slot is free. */
function askForSlot(address) {
  let asked = false;
  for (const Canvas of [HTMLCanvasElement, OffscreenCanvas]) {
    const getContext = Canvas.prototype.getContext;
    Canvas.prototype.getContext = function (type, ...options) {
      if (!asked && String(type).startsWith('webgl')) {
        asked = true;
        const request = new XMLHttpRequest();
        request.open('POST', address, false);
        request.send();
      }
      return getContext.call(this, type, ...options);
    };
  }
}
