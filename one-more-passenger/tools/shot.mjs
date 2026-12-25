// Opens a built page in Chromium, steps its clock and takes pictures. A module and a command; see tools/README.md.
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** The page that is played when nobody names one: GAME=/tmp/mine.html leaves dist/ to somebody who builds meanwhile. */
export const GAME = resolve(process.env.GAME ?? join(ROOT, 'dist/index.html'));

/** What a strict host allows. `openGame({ csp: true })` puts this on the page. */
export const STRICT_CSP =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; " +
  'media-src data: blob:; worker-src blob:';

// Chromium's own remarks on slow software rendering; they say nothing about the page.
const NOISE = /GPU stall due to ReadPixels|Automatic fallback to software WebGL|GroupMarkerNotSet/;

export function launch() {
  return chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio',
      '--autoplay-policy=no-user-gesture-required', '--force-color-profile=srgb'],
  });
}

/**
 * Open a page and wait until the game is ready.
 *   file      built HTML, default dist/index.html, or what GAME says
 *   size      [width, height] of the window, default [1920, 1080]
 *   dpr       device scale factor, default 1
 *   query     extra address parameters, 'seed=2' or { seed: 2 }
 *   manual    start with the clock standing still, default true
 *   csp       true = STRICT_CSP, or your own policy text
 *   sandbox   run inside <iframe sandbox="allow-scripts">, as the real host does
 *   browser   a browser from launch(), to share one between several pages
 *   during    async (page) => {}: something that happens while it loads
 *   outDir    where helpers write pictures, default shots/
 *   allowErrors   do not throw on console errors; read them from `game.errors`
 * Returns the helpers described in tools/README.md. Every helper throws if the page has reported an error.
 */
export async function openGame(opts = {}) {
  const {
    file = GAME, size = [1920, 1080], dpr = 1, query = {}, manual = true, csp = false,
    sandbox = false, outDir = join(ROOT, 'shots'), allowErrors = false, timeout = 30000, during = null,
  } = opts;
  const browser = opts.browser ?? (await launch());
  const temps = [];
  const errors = [];
  const warnings = [];
  let page;

  const close = async () => {
    await page?.context().close();
    if (!opts.browser) await browser.close();
    for (const t of temps) rmSync(t, { recursive: true, force: true });
  };
  const check = () => {
    if (errors.length && !allowErrors) throw new Error(`The page reported errors:\n  ${errors.join('\n  ')}`);
  };

  try {
    page = await (await browser.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: dpr })).newPage();
    page.on('console', (m) => {
      if (NOISE.test(m.text())) return;
      if (m.type() === 'error') errors.push(`console: ${m.text()}`);
      else if (m.type() === 'warning') warnings.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(`exception: ${e.stack ?? e.message}`));
    page.on('crash', () => errors.push('the page crashed'));
    page.on('request', (r) => {
      if (!/^(file|data|blob|about):/.test(r.url())) errors.push(`outside request: ${r.url()}`);
    });

    // Headless Chromium sends every new page a pointer move to (0, 0) at some random moment. Keep it from the game.
    await page.addInitScript(() => {
      window.__ompDeaf = true;
      for (const type of ['pointermove', 'pointerover', 'pointerenter', 'mousemove', 'mouseover', 'mouseenter']) {
        window.addEventListener(type, (e) => window.__ompDeaf && e.stopImmediatePropagation(), true);
      }
    });

    const params = new URLSearchParams(query);
    if (manual) params.set('test', '1');
    let path = resolve(file);
    if (csp || sandbox) {
      const dir = mkdtempSync(join(tmpdir(), 'omp-'));
      temps.push(dir);
      let html = readFileSync(path, 'utf8');
      if (csp) html = html.replace(/<head>/i, (h) => `${h}<meta http-equiv="Content-Security-Policy" content="${csp === true ? STRICT_CSP : csp}">`);
      path = join(dir, 'game.html');
      writeFileSync(path, html);
      if (sandbox) {
        const src = `game.html?${params}`.replace(/&/g, '&amp;');
        writeFileSync(join(dir, 'host.html'), '<!DOCTYPE html><style>html,body{margin:0;height:100%;overflow:hidden}' +
          `iframe{border:0;width:100%;height:100%;display:block}</style><iframe sandbox="allow-scripts" src="${src}"></iframe>`);
        path = join(dir, 'host.html');
      }
    }
    await page.goto(`${pathToFileURL(path)}?${params}`, { waitUntil: 'load' });
    const game = sandbox ? await (await page.waitForSelector('iframe')).contentFrame() : page;
    const meanwhile = during?.(page);
    await game.waitForFunction(() => window.__omp?.ready === true, null, { timeout, polling: 30 }).catch((e) => {
      check();
      throw e;
    });
    await meanwhile;
    check();
    await game.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => {
      window.__ompDeaf = false;
      done();
    }))));
    // The mouse rests in the middle, which is also where Input believes it is.
    await page.mouse.move(size[0] / 2, size[1] / 2);
    const h = helpers({ page, game, outDir, check });
    return Object.assign(h, { page, frame: game, browser, errors, warnings, close });
  } catch (e) {
    await close();
    throw e;
  }
}

/** openGame, run `fn(game)`, check for errors, always close. */
export async function withGame(opts, fn) {
  const game = await openGame(opts);
  try {
    const result = await fn(game);
    game.check();
    return result;
  } finally {
    await game.close();
  }
}

function helpers({ page, game, outDir, check }) {
  const FRAME = 1000 / 60;
  // Every call into the page also reports what went wrong there, at the moment it goes wrong.
  const ev = async (fn, arg) => {
    const r = await game.evaluate(fn, arg);
    check();
    return r;
  };
  const save = (name, data) => {
    const path = resolve(outDir, extname(name) ? name : `${name}.jpg`);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, data);
    return path;
  };
  const decode = (uri) => Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64');
  const mime = (name) => (/\.png$/i.test(name) ? 'image/png' : 'image/jpeg');
  const client = (x, y) => game.evaluate(([a, b]) => window.__omp.toClient(a, b), [x, y]);
  let at = { x: 960, y: 540 };

  const h = {
    check,
    /** Run a function inside the page. */
    eval: ev,
    /** Advance game time by `ms`, in frames of `dt` ms. Does not draw: the picture functions do, and drawing is slow here. */
    step: (ms, dt = FRAME) => ev(([a, b]) => window.__omp.step(a, b, false), [ms, dt]),
    state: () => ev(() => window.__omp.state()),
    do: (name, ...args) => ev(([n, a]) => window.__omp.do(n, ...a), [name, args]),
    /** Step until `test(state)` (a function of __omp.state(), run in the page) is true. Returns the ms it took. */
    until: async (test, { max = 60000, every = FRAME } = {}) => {
      // As one expression, because a page with a strict CSP may not eval the test's source itself.
      const ms = await ev(`(() => {
        const ok = (${test});
        for (let t = 0; ; t += ${every}) {
          if (ok(window.__omp.state())) return t;
          if (t >= ${max}) return -1;
          window.__omp.step(${every}, undefined, false);
        }
      })()`);
      if (ms < 0) throw new Error(`until(${test}): not reached in ${max} ms`);
      return ms;
    },

    /** Picture of the canvas now. Returns the file's path; `name` without ending gets .jpg. */
    shot: async (name = 'shot', { quality = 0.9 } = {}) =>
      save(name, decode(await ev(([t, q]) => window.__omp.snap(t, q), [mime(name), quality]))),
    /** Slower: the browser's own screenshot, which also shows DOM elements on top of the canvas. */
    pageShot: async (name = 'page') => {
      await ev(() => void window.__omp.frame());
      return save(name, await page.screenshot(/\.png$/i.test(name) ? {} : { type: 'jpeg', quality: 90 }));
    },

    /**
     * `frames` pictures, `every` ms of game time apart, tiled in one image with time labels. The first is taken now.
     *   cols    default: as square as fits      width   of one tile in pixels, default 640
     *   crop    [x, y, w, h] in design units     dt      frame length for stepping, default 1000/60
     *   during  async (i) => {} called before each step after picture i, to move the mouse meanwhile
     */
    strip: async (name = 'strip', o = {}) => {
      const s = await h.startStrip(o);
      for (let i = 0; i < s.frames; i++) {
        await s.add();
        if (i < s.frames - 1) {
          await o.during?.(i);
          await h.step(s.every, o.dt);
        }
      }
      return s.save(name);
    },
    /** The same by hand: `const s = await startStrip({frames: 4}); await s.add('label'); …; await s.save('name')`. */
    startStrip: async ({ frames = 6, every = 100, cols, width = 640, crop = null, quality = 0.88 } = {}) => {
      cols ??= frames <= 3 ? frames : Math.ceil(Math.sqrt(frames));
      await ev((a) => {
        const { x, y, width: w, height: hh } = window.__omp.state().view.visible;
        const crop = a.crop ?? [x, y, w, hh];
        const tileH = Math.round((a.width * crop[3]) / crop[2]);
        const c = document.createElement('canvas');
        c.width = a.cols * (a.width + 4) + 4;
        c.height = Math.ceil(a.frames / a.cols) * (tileH + 4) + 4;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.fillStyle = '#2B1638';
        g.fillRect(0, 0, c.width, c.height);
        g.imageSmoothingQuality = 'high';
        window.__strip = { c, g, crop, tileH, cols: a.cols, tileW: a.width, i: 0, t0: window.__omp.state().clock.time };
      }, { frames, cols, width, crop });
      return {
        frames,
        every,
        add: (label = null) => ev((label) => {
          const s = window.__strip;
          const { clock } = window.__omp.state();
          const src = window.__omp.frame();
          const a = window.__omp.toClient(s.crop[0], s.crop[1]);
          const b = window.__omp.toClient(s.crop[0] + s.crop[2], s.crop[1] + s.crop[3]);
          const box = src.getBoundingClientRect();
          const k = src.width / box.width;
          const x = 4 + (s.i % s.cols) * (s.tileW + 4);
          const y = 4 + Math.floor(s.i / s.cols) * (s.tileH + 4);
          s.g.drawImage(src, (a.x - box.left) * k, (a.y - box.top) * k, (b.x - a.x) * k, (b.y - a.y) * k, x, y, s.tileW, s.tileH);
          const text = `${Math.round((clock.time - s.t0) * 1000)} ms${label ? `  ${label}` : ''}`;
          s.g.font = 'bold 15px monospace';
          s.g.fillStyle = '#2B1638';
          s.g.fillRect(x, y, s.g.measureText(text).width + 12, 22);
          s.g.fillStyle = '#FFF3DC';
          s.g.fillText(text, x + 6, y + 16);
          s.i++;
        }, label),
        save: async (name) => save(name, decode(await ev(([t, q]) => window.__strip.c.toDataURL(t, q), [mime(name), quality]))),
      };
    },

    /** Real mouse, in design units (0..1920, 0..1080). Nothing here advances the clock, except `ms` where given. */
    mouse: {
      /** With `ms`, glide there in that much game time. */
      move: async (x, y, { ms = 0, dt = FRAME } = {}) => {
        const from = at;
        const n = ms > 0 ? Math.max(1, Math.round(ms / dt)) : 1;
        for (let i = 1; i <= n; i++) {
          const p = await client(from.x + ((x - from.x) * i) / n, from.y + ((y - from.y) * i) / n);
          await page.mouse.move(p.x, p.y);
          if (ms > 0) await h.step(ms / n, dt);
        }
        at = { x, y };
        check();
      },
      down: async (button = 'left') => (await page.mouse.down({ button }), check()),
      up: async (button = 'left') => (await page.mouse.up({ button }), check()),
      wheel: async (delta) => {
        await page.mouse.wheel(0, delta);
        // The browser sends wheel events a moment later than it says.
        await game.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        check();
      },
      /** Go there, press, hold for `ms` of game time, release. */
      hold: async (x, y, ms = 0) => {
        await h.mouse.move(x, y);
        await h.mouse.down();
        if (ms > 0) await h.step(ms);
        await h.mouse.up();
      },
      click: (x, y) => h.mouse.hold(x, y, 0),
      drag: async (x0, y0, x1, y1, ms = 300) => {
        await h.mouse.move(x0, y0);
        await h.mouse.down();
        await h.mouse.move(x1, y1, { ms });
        await h.mouse.up();
      },
    },
    /** Real keyboard. Names are KeyboardEvent.code: 'Space', 'Enter', 'ArrowLeft', 'Digit1', 'KeyM'. */
    key: {
      down: async (code) => (await page.keyboard.down(code), check()),
      up: async (code) => (await page.keyboard.up(code), check()),
      /** Press, hold for `ms` of game time, release. */
      press: async (code, ms = 0) => {
        await h.key.down(code);
        if (ms > 0) await h.step(ms);
        await h.key.up(code);
      },
    },
  };
  return h;
}

const HELP = `node tools/shot.mjs [page] [options]      (npm run shot -- [page] [options])
  page               'proto' for dist/proto.html, or a path; default dist/index.html
  --at 0,500,2000    single shots at these game times in ms (default 0)
  --strip 6          a strip of 6 frames instead, from the first --at
  --every 100        ms between strip frames
  --cols 3  --width 640  --crop x,y,w,h     layout of the strip; crop in design units
  --scenario f.mjs   run \`export default async (page, helpers) => {}\` instead of the shots
  --size 1920x1080   window      --dpr 1     device scale factor
  --query a=1&b=2    address parameters
  --out name         file name in shots/, or a path; .jpg (default) or .png
  --csp  --sandbox   with a strict CSP / inside a sandboxed iframe
Fails with exit code 1 on any console error, exception or outside request.`;

async function cli(argv) {
  const o = {};
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) rest.push(a);
    else if (['--csp', '--sandbox', '--help'].includes(a)) o[a.slice(2)] = true;
    else if (['--at', '--strip', '--every', '--cols', '--width', '--crop', '--scenario', '--size', '--dpr', '--query', '--out'].includes(a)) {
      if (argv[i + 1] === undefined) throw new Error(`${a} needs a value`);
      o[a.slice(2)] = argv[++i];
    } else throw new Error(`Unknown option ${a}\n\n${HELP}`);
  }
  if (o.help) return console.log(HELP);
  const nums = (s, sep = ',') => s.split(sep).map(Number);
  const page = rest[0] ?? 'index';
  const at = nums(o.at ?? '0').sort((a, b) => a - b);
  const out = o.out ?? (/[./]/.test(page) ? 'shot' : page);
  const t = performance.now();
  await withGame({
    file: /[./]/.test(page) ? page : page === 'index' ? GAME : join(ROOT, 'dist', `${page}.html`),
    size: o.size ? nums(o.size, 'x') : undefined, dpr: o.dpr ? Number(o.dpr) : undefined,
    query: o.query, csp: o.csp, sandbox: o.sandbox,
  }, async (g) => {
    if (o.scenario) {
      const mod = await import(pathToFileURL(resolve(o.scenario)));
      await mod.default(g.page, g);
    } else if (o.strip) {
      await g.step(at[0]);
      console.log(await g.strip(out, {
        frames: Number(o.strip), every: Number(o.every ?? 100), cols: o.cols && Number(o.cols), width: o.width ? Number(o.width) : undefined,
        crop: o.crop && nums(o.crop),
      }));
    } else {
      let now = 0;
      for (const ms of at) {
        await g.step(ms - now);
        now = ms;
        const ext = extname(out);
        console.log(await g.shot(at.length > 1 ? `${ext ? out.slice(0, -ext.length) : out}-${ms}${ext}` : out));
      }
    }
    for (const w of new Set(g.warnings)) console.log(`warning: ${w}`);
  });
  console.log(`no errors, ${((performance.now() - t) / 1000).toFixed(1)} s`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  cli(process.argv.slice(2)).catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
}
