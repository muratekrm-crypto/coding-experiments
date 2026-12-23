// Opens the built game in a headless browser, and takes pictures of it.
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const root = resolve(import.meta.dirname, '../..');

/** Playwright belongs to the machine, not to the project. Undefined where it is missing. */
export function playwright() {
  for (const from of [import.meta.url, join(dirname(process.execPath), '../lib/node_modules/')]) {
    try {
      return createRequire(from)('playwright');
    } catch (e) {
      if (/** @type {any} */ (e).code !== 'MODULE_NOT_FOUND') throw e;
    }
  }
}

// Today's headless Chromium picks SwiftShader for WebGL2 by itself where there is no graphics card. Asking for it by name
// gives the same pixels on every machine, and keeps newer versions from refusing it.
const SOFTWARE_WEBGL = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

/**
 * A page in a fresh browser. `errors` fills with everything that goes wrong in it, `requests` with every address it asks for.
 * @param {{ file?: string, url?: string, width?: number, height?: number, scale?: number, args?: string[] }} [options]
 */
export async function openPage({ file = join(root, 'dist/index.html'), url, width = 1280, height = 720, scale = 1, args = [] } = {}) {
  const pw = playwright();
  if (!pw) throw new Error('Playwright is not installed on this machine');
  const browser = await pw.chromium.launch({ args: [...SOFTWARE_WEBGL, ...args] });
  try {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
    /** @type {string[]} */
    const errors = [];
    /** @type {string[]} */
    const requests = [];
    page.on('pageerror', (/** @type {Error} */ e) => errors.push(e.stack || String(e)));
    page.on('console', (/** @type {any} */ m) => m.type() === 'error' && errors.push(m.text()));
    page.on('request', (/** @type {any} */ r) => requests.push(r.url()));
    await page.goto(url ?? pathToFileURL(resolve(file)).href);
    return { browser, page, close: () => browser.close(), errors, requests };
  } catch (e) {
    await browser.close();
    throw e;
  }
}

/**
 * The same, and waits until the game is there.
 * @param {Parameters<typeof openPage>[0]} [options]
 */
export async function openGame(options) {
  const opened = await openPage(options);
  try {
    await opened.page.waitForFunction(() => 'game' in window, null, { timeout: 20_000 });
  } catch (e) {
    await opened.close();
    throw new Error(['window.game did not appear', ...opened.errors].join('\n'), { cause: e });
  }
  return opened;
}

/**
 * @param {any} page
 * @param {string} path
 * @param {{ x: number, y: number, width: number, height: number }} [crop] in CSS pixels
 */
export async function shot(page, path, crop) {
  await mkdir(dirname(resolve(path)), { recursive: true });
  await page.screenshot({ path, clip: crop });
  return path;
}

/**
 * Takes `frames` pictures, `ms` apart, and lays them out on one sheet, each with its time.
 * Uses the game's own stopped clock when it has one (and leaves it stopped); otherwise real time, labelled as measured.
 * `before` starts the thing to watch: it runs once the clock stands still, and the first picture comes right after it.
 * @param {any} page
 * @param {{ frames?: number, ms?: number, out: string, crop?: { x: number, y: number, width: number, height: number },
 *   before?: string | ((page: any) => unknown), columns?: number, thumb?: number }} options `thumb`: widest a picture may be
 */
export async function strip(page, { frames = 8, ms = 100, out, crop, before, columns = Math.min(frames, 4), thumb = 640 }) {
  const dir = await mkdtemp(join(tmpdir(), 'strip-'));
  try {
    const stepped = await page.evaluate(async () => {
      const game = /** @type {any} */ (window).game;
      if (!game?.freeze || !game.step) return false;
      await game.freeze();
      return true;
    });
    if (typeof before === 'string') await page.evaluate(before);
    else await before?.(page);

    const start = performance.now();
    const pictures = [];
    for (let i = 0; i < frames; i++) {
      if (i > 0 && stepped) await page.evaluate((/** @type {number} */ t) => /** @type {any} */ (window).game.step(t), ms);
      if (i > 0 && !stepped) await page.waitForTimeout(Math.max(0, start + i * ms - performance.now()));
      const time = stepped ? i * ms : Math.round(performance.now() - start);
      const path = await shot(page, join(dir, `${i}.png`), crop);
      pictures.push('-label', `${time} ms`, path);
    }
    await mkdir(dirname(resolve(out)), { recursive: true });
    await run('montage', [
      '-background', '#ffffff', '-fill', '#222222', '-pointsize', '16',
      ...pictures,
      '-tile', `${columns}x`, '-geometry', `${thumb}x>+6+6`, resolve(out),
    ]);
    return out;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** @type {Record<string, string>} */
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
};

/**
 * Serves a folder to this machine only, on a free port.
 * @param {string} dir
 * @returns {Promise<{ url: string, close: () => Promise<void> }>}
 */
export async function serve(dir) {
  const base = resolve(dir);
  const server = createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
      const file = join(base, path.endsWith('/') ? `${path}index.html` : path);
      if (!file.startsWith(base + sep)) throw new Error('outside');
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((done, fail) => server.once('error', fail).listen(0, '127.0.0.1', () => done(undefined)));
  const { port } = /** @type {import('node:net').AddressInfo} */ (server.address());
  return {
    url: `http://127.0.0.1:${port}/`,
    close: () => new Promise((done) => {
      server.close(() => done());
      server.closeAllConnections();
    }),
  };
}
