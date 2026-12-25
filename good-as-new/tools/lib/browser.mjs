/** The preinstalled Chromium with software WebGL, and an ear for everything that goes wrong in it. */
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const GRAPHICS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

/** Software WebGL says this whenever pixels are read back. Nothing else is ever ignored. */
const HARMLESS = /^\[\.WebGL-0x[0-9a-f]+\]\s?GL Driver Message \(OpenGL, Performance, GL_CLOSE_PATH_NV, High\): GPU stall due to ReadPixels( \(this message will no longer repeat\))?$/;

const PLAIN = new Set(['log', 'info', 'debug', 'dir', 'table', 'time', 'timeEnd', 'count',
  'startGroup', 'startGroupCollapsed', 'endGroup', 'clear', 'trace']);

/** Playwright is installed for the whole machine, not in the project. */
function playwright() {
  const near = [join(process.execPath, '../../lib/node_modules/x')];
  for (const from of near) {
    try {
      return createRequire(from)('playwright');
    } catch (error) {
      if (error.code !== 'MODULE_NOT_FOUND') throw error;
    }
  }
  return createRequire(join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'x'))('playwright');
}

/** Answers like a page that isn't allowed to lock the pointer, for example in a sandboxed frame. */
function refusePointerLock() {
  Element.prototype.requestPointerLock = function () {
    const page = this.ownerDocument;
    return new Promise((_, reject) => {
      setTimeout(() => {
        page.dispatchEvent(new Event('pointerlockerror', { bubbles: true }));
        reject(new DOMException('Pointer lock is refused by the test tools', 'SecurityError'));
      });
    });
  };
}

/**
 * What sounds, sounds into nothing: a sound card costs as much of the processor as the whole game beside it, and
 * nobody listens to a play. The page notices nothing, except that the clock of its sound stands still.
 */
function deafen() {
  const { AudioContext: Real } = window;
  window.AudioContext = class AudioContext extends Real {
    #runs = false;

    constructor(options) {
      super(options);
      super.suspend().catch(() => {});
    }

    get state() {
      return this.#runs && super.state !== 'closed' ? 'running' : super.state;
    }

    resume() {
      this.#runs = true;
      return Promise.resolve();
    }

    suspend() {
      this.#runs = false;
      return Promise.resolve();
    }
  };
}

/**
 * @param {object} options
 * @param {[number, number]} [options.size] page size in CSS pixels
 * @param {number} [options.scale] device pixels per CSS pixel
 * @param {boolean} [options.full] full Chromium in the new headless mode instead of the small shell
 * @param {'refuse' | 'grant'} [options.lock] pointer lock. Granting needs full Chromium: the shell
 *   says yes but then reports movements that never happened.
 * @param {boolean} [options.sound] whether the page has a sound card. Only for whoever measures what comes out of it
 * @param {{ url: string, locate(message: string): string }} options.server the only place the page may load from
 */
export async function openBrowser({ size = [1280, 720], scale = 1, full = false, lock = 'refuse', sound = false, server }) {
  const { chromium } = playwright();
  const browser = await chromium.launch({
    ...(full || lock === 'grant' ? { channel: 'chromium' } : {}),
    args: [...GRAPHICS, '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', '--autoplay-policy=user-gesture-required'],
  });
  const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: scale });
  if (lock === 'refuse') await context.addInitScript(refusePointerLock);
  if (!sound) await context.addInitScript(deafen);
  const page = await context.newPage();

  const problems = [];
  let leaving = false;
  const report = (what) => {
    const problem = server.locate(what);
    problems.push(problem);
    console.error(`PAGE  ${problem}`);
  };
  page.on('console', (message) => {
    const text = message.text();
    const { url, lineNumber, columnNumber } = message.location();
    const where = url ? ` (${url}:${lineNumber + 1}:${columnNumber + 1})` : '';
    if (HARMLESS.test(text)) return;
    // The response below tells the same with the address in it.
    if (text.startsWith('Failed to load resource')) return;
    if (PLAIN.has(message.type())) {
      if (message.type() !== 'debug') console.error(`page  ${text}`);
    } else report(`console.${message.type()}: ${text}${where}`);
  });
  page.on('pageerror', (error) => report(`uncaught ${error.stack ?? error}`));
  page.on('crash', () => report('the page crashed'));
  page.on('dialog', (dialog) => {
    report(`${dialog.type()} dialog: "${dialog.message()}". The place we publish to blocks these`);
    void dialog.dismiss();
  });
  page.on('request', (request) => {
    const url = request.url();
    if (!url.startsWith(server.url) && !/^(data|blob|about):/.test(url)) report(`request to the outside: ${url}`);
  });
  page.on('requestfailed', (request) => {
    // Leaving a page cuts off what it was loading, which is nobody's mistake.
    if (leaving && request.failure()?.errorText === 'net::ERR_ABORTED') return;
    report(`request failed: ${request.url()} ${request.failure()?.errorText ?? ''}`);
  });
  page.on('response', (response) => {
    if (response.status() >= 400) report(`missing file: ${response.url()} (${response.status()})`);
  });

  return {
    page,
    problems,
    /** Runs something that leaves the page on purpose. */
    async leave(action) {
      leaving = true;
      try {
        return await action();
      } finally {
        leaving = false;
      }
    },
    close: () => browser.close(),
  };
}
