// Does the game live in its desktop window? (docs/SPEC.md, "Stretch goals"; job S-2.)
//
//   npm run smoke:desktop [-- --pictures <folder>]
//
// The release build (dist/) in the wrapper (main.mjs) with an empty profile, opened four times:
//   1. a shift is begun, worked at with the mouse under a real pointer lock, poured and paid, exported to a file and
//      imported from it, seen in full screen, and the window closed;
//   2. as a player opens it, with nothing of the test's in the program: the shift is there, goes on, and the window is
//      closed in the middle of the work;
//   3. nothing of that work is lost, and a shift that cannot be saved asks before it goes;
//   4. nothing gets out of the window, however the page tries.
// Each time the browser keeps its own log of the network, and in the end those of the first three have to be empty.
//
// Each step says what it saw. The first that fails ends the run, and the command fails.
//
// Why two ways to open it: Playwright's `_electron` reaches the main process, but it gives the program a dozen switches
// of its own (one stops the browser's work in the background) and tells every page that it is in view, always. The
// second opening has neither: there the page is hidden when its window is.

import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron, chromium, type ElectronApplication, type Locator, type Page } from '@playwright/test';

const HERE = import.meta.dirname;
const TOTAL = 31_415_926;
const ADDRESS = 'hts://game/';

function stop(why: string): never {
  console.error(why);
  process.exit(1);
}

// ---- what has to be there first ----

const shell = join(HERE, 'node_modules/electron');
if (!existsSync(join(shell, 'path.txt'))) stop('Electron is not installed here (a download of about 100 MB). Run this first:\n\n  npm ci --prefix tools/desktop\n');
const electron = join(shell, 'dist', readFileSync(join(shell, 'path.txt'), 'utf8'));
if (!existsSync(join(HERE, '../../dist/index.html'))) stop('There is no release build in dist/. Run this first:\n\n  npm run build\n');
if (process.platform === 'linux' && !process.env.DISPLAY && !process.env.WAYLAND_DISPLAY) {
  // no screen: the same command again, on one that is only memory
  const again = spawnSync('xvfb-run', ['-a', '-s', '-screen 0 1600x1000x24', process.execPath, ...process.argv.slice(1)], { stdio: 'inherit' });
  if (again.error) stop('There is no screen (DISPLAY is not set), and no xvfb-run to make one.');
  process.exit(again.status ?? 1);
}
const at = process.argv.indexOf('--pictures');
const pictures = at > 0 ? process.argv[at + 1] : null;
if (pictures) mkdirSync(pictures, { recursive: true });

// ---- the steps ----

const scratch = mkdtempSync(join(tmpdir(), 'hts-desktop-'));
const profile = join(scratch, 'profile');
/** Chromium will not run as root with its sandbox on; for anybody else it stays on, as for a player. */
const root = process.getuid?.() === 0;
/** Switches for a machine without a graphics card: found out by the first opening. */
let drawing: string[] = [];
/** The program of the opening under way. */
let running: ChildProcess | null = null;
process.on('exit', () => {
  if (running?.exitCode === null) running.kill('SIGKILL');
  rmSync(scratch, { recursive: true, force: true, maxRetries: 5 });
});
for (const end of ['SIGINT', 'SIGTERM'] as const) process.on(end, () => process.exit(1));
let steps = 0;
let app: ElectronApplication;
/** The page in the window of the opening under way. */
let page: Page;
const began = Date.now();

async function step(name: string, job: () => Promise<string>): Promise<void> {
  const t0 = Date.now();
  try {
    const saw = await job();
    steps++;
    console.log(`ok    ${name}: ${saw} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  } catch (e) {
    if (pictures) await page?.screenshot({ path: join(pictures, 'failed.jpg'), type: 'jpeg', timeout: 10_000 }).catch(() => undefined);
    console.error(`FAIL  ${name}: ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  }
}
function must(ok: boolean, what: string): asserts ok {
  if (!ok) throw new Error(what);
}
/** Ask until the answer is yes. */
async function until(what: string, ask: () => Promise<boolean>, secs = 30): Promise<void> {
  for (const t0 = Date.now(); !(await ask()); await new Promise((r) => setTimeout(r, 100))) must(Date.now() - t0 < secs * 1000, `not within ${secs} s: ${what}`);
}
/** The program has ended by itself, and well. */
async function ended(program: ChildProcess = running!): Promise<void> {
  await until('the program ends', () => Promise.resolve(program.exitCode !== null || program.signalCode !== null));
  must(program.exitCode === 0, `the program ended with ${program.exitCode ?? program.signalCode}`);
}

// ---- opening it ----

let openings = 0;
const netLog = (n: number): string => join(scratch, `network-${n}.json`);
const switches = [HERE, `--user-data-dir=${profile}`];
/** The switches of the next opening, which writes a log of its own. */
const opening = (): string[] => [...switches, `--log-net-log=${netLog(++openings)}`, ...drawing];

/** What the page wrote to its console that it should not have, and what it asked for. */
const problems: string[] = [];
const asked: string[] = [];
function watch(page: Page): void {
  page.on('console', (m) => {
    // (a notice of the software renderer's, as in tests/e2e/fixtures.ts)
    if (['error', 'warning'].includes(m.type()) && !/GPU stall due to ReadPixels/.test(m.text())) problems.push(`${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('request', (r) => asked.push(r.url()));
  // the browser's question before a page is left is the wrapper's to answer (main.mjs): heard here, Playwright lets it be
  page.on('dialog', () => undefined);
}

/** Opened with a line to the main process. */
async function openWithHands(): Promise<{ app: ElectronApplication; page: Page }> {
  const app = await _electron.launch({ executablePath: electron, args: opening(), chromiumSandbox: !root, timeout: 60_000 });
  running = app.process();
  const page = await app.firstWindow();
  watch(page);
  return { app, page };
}
/** Opened as a player opens it, but for a port to watch it through. */
async function openPlainly(): Promise<Page> {
  const program = spawn(electron, [...opening(), '--remote-debugging-port=0', ...(root ? ['--no-sandbox'] : [])], { stdio: ['ignore', 'ignore', 'pipe'] });
  running = program;
  let said = '';
  program.stderr!.on('data', (d) => (said += String(d)));
  const port = (): string | undefined => /DevTools listening on (ws:\S+)/.exec(said)?.[1];
  await until('the program answers', () => Promise.resolve(port() !== undefined), 60);
  const context = (await chromium.connectOverCDP(port()!, { noDefaults: true })).contexts()[0];
  const page = context.pages()[0] ?? (await context.waitForEvent('page'));
  watch(page);
  return page;
}

// ---- playing, by what is on the screen ----

const digits = (s: string | null): number => Number((s ?? '').replace(/\D/g, ''));
const left = async (page: Page): Promise<number> => digits(await page.locator('.hud-counter .sr-only').textContent());
const pouch = async (page: Page): Promise<number> => digits(((await page.locator('.hud-pouch .pouch-count').textContent()) ?? '').split('/')[0]);
const wages = async (page: Page): Promise<string> => (await page.locator('.hud-money .money-value').textContent()) ?? '';
const locked = (page: Page): Promise<boolean> => page.evaluate(() => document.pointerLockElement !== null);
/** The sprinkles left on a time card of the title, or null for an empty slot. */
async function onCard(page: Page, slot: number): Promise<number | null> {
  const card = page.locator('.title-card-list > *').nth(slot - 1);
  const n = /\d[\d.,]{8,}/.exec(await card.innerText());
  return n ? digits(n[0]) : null;
}
const titleUp = (page: Page): Promise<void> => page.locator('.title-btn.new:enabled').waitFor({ timeout: 90_000 });

/** Where the mouse is: under the pointer lock only how far it moves counts, and a jump would turn the view. */
let mouse = { x: 640, y: 400 };
async function press(page: Page, what: Locator): Promise<void> {
  await what.hover({ timeout: 30_000 }); // (waits until it stands still)
  const b = (await what.boundingBox())!;
  mouse = { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) };
  await page.mouse.click(mouse.x, mouse.y);
}
/** Back to the shift in slot 1: at work once the title is gone, which is a moment after the pointer is locked. */
async function clockIn(page: Page): Promise<void> {
  await press(page, page.locator('button[data-key="1:play"]'));
  await until('the pointer is locked', () => locked(page));
  await until('the title is gone', () => page.locator('.title-screen').isHidden());
  await page.waitForTimeout(500);
  await drawn(page);
}
const drawn = (page: Page): Promise<void> => page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
async function look(page: Page, dx: number, dy: number): Promise<void> {
  const from = mouse;
  mouse = { x: from.x + dx, y: from.y + dy };
  await page.mouse.move(mouse.x, mouse.y, { steps: Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 60) });
  await drawn(page);
}
async function walk(page: Page, keys: string[], ms: number): Promise<void> {
  for (const k of keys) await page.keyboard.down(k);
  await Promise.all([page.waitForTimeout(ms), drawn(page)]);
  for (const k of keys) await page.keyboard.up(k);
  await page.waitForTimeout(200);
}
/** The way out from the chute to the sprinkles, to be walked back: steps to the side, strides ahead, and the turn from there. */
const way = { aside: 0, ahead: 0, turn: 0 };
async function turn(page: Page, dx: number): Promise<void> {
  way.turn += dx;
  await look(page, dx, 0);
}
/**
 * Pluck until so many more are in the pouch, as a player does by the reticle: on sprinkles hold the button and sweep, out
 * of reach look further down, on bare glaze look to both sides and then take a stride ahead.
 */
async function pluck(page: Page, more: number): Promise<number> {
  const before = await pouch(page);
  const seen: string[] = [];
  for (let bare = 0; (await pouch(page)) < before + more; ) {
    must(seen.length < 100, `only ${(await pouch(page)) - before} plucked; the pointer is ${(await locked(page)) ? '' : 'not '}locked; the reticle said ${seen.join(', ')}`);
    const reticle = (await page.locator('.reticle').getAttribute('class')) ?? '';
    seen.push(/\b(target|far)\b/.exec(reticle)?.[0] ?? 'bare');
    if (seen.at(-1) === 'target') {
      await page.mouse.down();
      for (const dx of [25, 25, -25, -25, -25, -25, 25, 25]) {
        await look(page, dx, 0);
        await page.waitForTimeout(120);
      }
      await page.mouse.up();
    } else if (seen.at(-1) === 'far') await look(page, 0, 40);
    else if (++bare % 3 !== 0) await turn(page, bare % 3 === 1 ? 110 : -220);
    else {
      await turn(page, -way.turn);
      await walk(page, ['KeyW'], 150);
      way.ahead++;
    }
  }
  await turn(page, -way.turn);
  return (await pouch(page)) - before;
}

const picture = async (page: Page, name: string): Promise<void> => {
  if (pictures) await page.screenshot({ path: join(pictures, `${name}.jpg`), type: 'jpeg', quality: 80 });
};

// ---- 1: a shift ----

({ app, page } = await openWithHands());
let device = '';

await step('opens with an empty profile', async () => {
  // without a graphics card Chromium keeps WebGL off, and the game says so; the test then asks for it by a switch
  await page.locator('.title-btn.new').waitFor({ state: 'attached', timeout: 60_000 });
  if (!(await page.evaluate(() => document.createElement('canvas').getContext('webgl2') !== null))) {
    console.log('warn  this machine gives the window no WebGL 2 as it is; opened again with --ignore-gpu-blocklist, which lets software draw');
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
    await ended();
    drawing = ['--ignore-gpu-blocklist'];
    problems.length = 0;
    ({ app, page } = await openWithHands());
  }
  await titleUp(page);
  const has = await page.evaluate(() => ({ title: document.title, at: location.href, w: innerWidth, h: innerHeight, node: typeof (window as { process?: unknown }).process + typeof (window as { require?: unknown }).require }));
  must(['Hold the Sprinkles', 'Sade Olsun'].includes(has.title), `the title is "${has.title}"`);
  must(has.at === ADDRESS, `the page is at ${has.at}`);
  must(has.node === 'undefinedundefined', "the page can reach Node's own functions");
  for (const slot of [1, 2, 3]) must((await onCard(page, slot)) === null, `slot ${slot} is not empty`);
  must(problems.length === 0, problems.join('\n'));
  return `"${has.title}" at ${has.at}, ${has.w} x ${has.h}, three empty slots, nothing in the console`;
});

await step('WebGL 2', async () => {
  const [name, vendor] = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const names = gl?.getExtension('WEBGL_debug_renderer_info');
    return gl && names ? [String(gl.getParameter(names.UNMASKED_RENDERER_WEBGL)), String(gl.getParameter(names.UNMASKED_VENDOR_WEBGL))] : ['', ''];
  });
  must(name !== '', 'there is none');
  device = name;
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)) {
    console.log('warn  that is software, not a graphics card: this run says nothing about speed, and the picture is drawn small');
    // what a player on such a machine would choose in Settings; and the page loaded again by itself, as "Save and reload" does
    await page.evaluate(() => {
      localStorage.setItem('hts.settings.v1', JSON.stringify({ preset: 'low', renderScale: 10 }));
      (window as { before?: true }).before = true;
      location.reload();
    });
    await page.waitForFunction(() => !(window as { before?: true }).before);
    await titleUp(page);
  }
  return `${name}, of ${vendor}`;
});

await step('a new shift, with the pointer locked', async () => {
  await press(page, page.locator('.title-btn.new'));
  // the cold open is skipped with a key
  await until('the shift begins', async () => {
    if (await page.locator('.hud-prompt.show').isVisible()) return true;
    await page.keyboard.press('KeyQ');
    await page.waitForTimeout(500);
    return false;
  }, 90);
  await until('the pointer is locked', () => locked(page));
  must((await left(page)) === TOTAL, `the counter shows ${await left(page)}`);
  // the game asks for it when the first shift begins (src/platform/storage.ts): without it a full disk could cost the saves
  await until('the storage is kept for good', () => page.evaluate(() => navigator.storage.persisted()));
  return `${TOTAL} sprinkles left, the page has the pointer, and its storage is never cleared`;
});

await step('plucks with the mouse', async () => {
  // round from the Pass to the sprinkles, and down at the glaze
  await look(page, 982, 0);
  await look(page, 982, 0);
  await look(page, 0, 300);
  const n = await pluck(page, 6);
  must((await left(page)) === TOTAL - n, `${n} in the pouch, and ${await left(page)} left`);
  await picture(page, 'at-work');
  return `${n} in the pouch, ${await left(page)} left`;
});

await step('pours, and is paid', async () => {
  const carried = await pouch(page);
  const before = await wages(page);
  for (; way.ahead > 0; way.ahead--) await walk(page, ['KeyS'], 150);
  for (; way.aside < 40 && (await pouch(page)) > 0; way.aside++) await walk(page, ['KeyS', 'KeyA'], 90);
  must((await pouch(page)) === 0, 'the pouch is not empty after the way to the chute');
  await until('the wages go up', async () => digits(await wages(page)) > digits(before));
  return `${carried} down the chute, wages ${before} before and ${await wages(page)} after`;
});

await step('full screen and back', async () => {
  const both = (on: boolean) => async (): Promise<boolean> =>
    (await page.evaluate(() => document.fullscreenElement !== null)) === on && (await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFullScreen())) === on;
  const size = (): Promise<string> => page.evaluate(() => `${innerWidth} x ${innerHeight}`);
  const small = await size();
  await page.keyboard.press('KeyV');
  await until('the page and the window are in full screen', both(true));
  await page.waitForTimeout(1500);
  const large = await size();
  // making a window as large as the screen is the window manager's part, and a screen made by xvfb-run has none
  if (large === small) console.log(`warn  the window is in full screen and kept its size, ${small}: is there no window manager here?`);
  must(await locked(page), 'the pointer was let go');
  await page.keyboard.press('KeyV');
  await until('both are back', both(false));
  await until('the page has its size back', async () => (await size()) === small);
  return `granted to the page and taken by the window (${large}), and back (${small}), the pointer kept`;
});

let count = 0;
const file = join(scratch, 'shift.json');
await step('a break, and the shift exported', async () => {
  await page.keyboard.press('Escape');
  await page.locator('.overlay-action[data-pause="export"]').waitFor({ timeout: 30_000 });
  must(!(await locked(page)), 'the page still has the pointer');
  count = await left(page);
  // The wrapper leaves the place open, and Electron asks for it in a dialog of the system's, which a test cannot
  // press: it answers in the dialog's stead, and looks at what the dialog would have offered.
  const wait = await app.evaluateHandle(({ session }, path) => {
    const done = new Promise<{ open: boolean; offered: string; state: string }>((r) => {
      session.defaultSession.once('will-download', (_e: unknown, item: { getSavePath(): string; setSavePath(p: string): void; getSaveDialogOptions(): { defaultPath?: string }; once(ev: 'done', f: (e: unknown, state: string) => void): void }) => {
        const open = item.getSavePath() === '';
        const offered = item.getSaveDialogOptions().defaultPath ?? '';
        item.setSavePath(path);
        item.once('done', (_e, state) => r({ open, offered, state }));
      });
    });
    return { done };
  }, file);
  await press(page, page.locator('.overlay-action[data-pause="export"]'));
  const got = await wait.evaluate((w) => w.done);
  must(got.open, 'the file was given a place without asking');
  must(/[\\/]hold-the-sprinkles-slot-1-\d+h\d\dm\.json$/.test(got.offered), `the dialog would offer "${got.offered}"`);
  must(got.state === 'completed', `the file was ${got.state}`);
  const size = readFileSync(file).length;
  return `the player is asked where, ${got.offered} offered; ${size} bytes written`;
});

await step('the file imported into another slot', async () => {
  await press(page, page.locator('.overlay-action[data-pause="leave"]'));
  await titleUp(page);
  const choosing = page.waitForEvent('filechooser');
  await press(page, page.locator('button[data-key="2:import"]'));
  await (await choosing).setFiles(file);
  await until('slot 2 has a shift', async () => (await onCard(page, 2)) !== null);
  const cards = [await onCard(page, 1), await onCard(page, 2)];
  must(cards.every((n) => n === count), `${count} were left in the shift, and the cards say ${cards.join(' and ')}`);
  await page.keyboard.press('Escape');
  await picture(page, 'title');
  return `slots 1 and 2 both have ${count} left`;
});

await step('opened a second time', async () => {
  const second = spawn(electron, [...switches, ...(root ? ['--no-sandbox'] : [])], { stdio: 'ignore' });
  await ended(second);
  const windows = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length);
  must(windows === 1, `${windows} windows`);
  must(await page.locator('.title-btn.continue').isVisible(), 'the first is not there any more');
  return 'the second program ends, the first window stays';
});

await step('the window closed', async () => {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
  await ended();
  must(problems.length === 0, problems.join('\n'));
  return 'the program ends with it; nothing was in the console all along';
});

// ---- 2: as a player opens it ----

page = await openPlainly();
await step('opened again: the shift is in its slot', async () => {
  await titleUp(page);
  const cards = [await onCard(page, 1), await onCard(page, 2), await onCard(page, 3)];
  must(cards[0] === count && cards[1] === count && cards[2] === null, `left on the cards: ${cards.join(', ')}; it was ${count}`);
  await clockIn(page);
  must((await left(page)) === count, `the counter shows ${await left(page)}`);
  return `${count} left on its card and on the counter`;
});

await step('closed in the middle of the work', async () => {
  for (; way.aside > 0; way.aside--) await walk(page, ['KeyW', 'KeyD'], 90);
  const n = await pluck(page, 4);
  const now = await left(page);
  must(now === count - n, `${n} plucked, ${count} before and ${now} now`);
  count = now;
  // from outside, as a desktop closes its programs when the player logs out: the window is asked to close, as its own
  // button asks it (on Windows a signal would only kill)
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(running!.pid)]);
  else running!.kill('SIGTERM');
  await ended();
  must(problems.length === 0, problems.join('\n'));
  return `${n} more plucked, ${count} left, and closed at once`;
});

// ---- 3: nothing lost ----

({ app, page } = await openWithHands());
await step('opened once more: nothing was lost', async () => {
  await titleUp(page);
  const card = await onCard(page, 1);
  must(card === count, `${count} were left when the window closed, and the card says ${card}`);
  must(problems.length === 0, problems.join('\n'));
  return `${card} left`;
});

await step('a shift that cannot be saved', async () => {
  await clockIn(page);
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('no room', 'QuotaExceededError');
    };
  });
  count -= await pluck(page, 1); // something to lose
  await page.keyboard.press('Escape');
  await press(page, page.locator('.overlay-action[data-pause="leave"]'));
  await page.locator('.dialog-btn[data-answer="leave"]').waitFor({ timeout: 30_000 }); // the game's own question: it knows
  // the system's dialog answered in its stead: stay, then close
  const heard = await app.evaluateHandle(({ dialog }) => {
    const said: string[] = [];
    dialog.showMessageBoxSync = (_w: unknown, o: { message: string; buttons: string[] }): number => said.push(`${o.message} [${o.buttons.join('] [')}]`) - 1;
    return said;
  });
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
  await until('the question', async () => (await heard.jsonValue()).length === 1);
  await until('the window is there again', () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible()));
  must((await left(page)) === count, 'the shift is not there any more');
  const [question] = await heard.jsonValue();
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
  await ended();
  return `"${question}": Stay keeps the window and the shift, Close ends it`;
});

// ---- 4: the walls ----

/** A server of the test's own, on this machine: whoever gets out of the window is counted here. */
let calls = 0;
const outside = createServer((_q, answer) => {
  calls++;
  answer.end('outside');
});
await new Promise<void>((r) => outside.listen(0, '127.0.0.1', r));
const outsideUrl = `http://127.0.0.1:${(outside.address() as AddressInfo).port}/`;

({ app, page } = await openWithHands());
await step('nothing gets out of the window', async () => {
  await titleUp(page);
  // the page tries: a request, a picture, a frame, a window, the player's whereabouts, and to leave; the server counts
  const granted = await page.evaluate(async (url) => {
    const frame = document.body.appendChild(document.createElement('iframe'));
    frame.src = url;
    new Image().src = url;
    const got = [];
    if (await fetch(url).then(() => true, () => false)) got.push('a request');
    if (window.open(url)) got.push('a window');
    if ((await navigator.permissions.query({ name: 'geolocation' })).state !== 'denied') got.push('the whereabouts');
    location.href = url;
    await new Promise((r) => setTimeout(r, 1500));
    return got;
  }, outsideUrl);
  must(granted.length === 0, `the page was given ${granted.join(', ')}`);
  must((await page.evaluate(() => location.href)) === ADDRESS, 'the page went away');
  // and past the page's own policy: the session refuses as well, and serves the build and nothing beside it
  const answers = await app.evaluate(
    ({ session }, urls) => Promise.all(urls.map((u) => session.defaultSession.fetch(u).then((r: { status: number }) => r.status, () => 0))) as Promise<number[]>,
    [`${ADDRESS}licences.txt`, `${ADDRESS}..%2fpackage.json`, `${ADDRESS}../package.json`, 'hts://elsewhere/index.html', outsideUrl, new URL('../../package.json', import.meta.url).href],
  );
  must(answers.join() === '200,404,404,0,0,0', `answers: ${answers.join()}`);
  must(calls === 0, `${calls} calls outside`);
  return 'the page tried a request, a picture, a frame, a window and to leave, and none got out; no file beside the build is served';
});

await step('nothing was asked of the network', async () => {
  // what the page asked for, from the first opening on
  const files = new Set(asked.filter((u) => u.startsWith(ADDRESS)));
  const strange = asked.filter((u) => !files.has(u) && !u.startsWith(`blob:${ADDRESS}`) && u !== outsideUrl);
  must(strange.length === 0, `the page asked for ${strange.join(', ')}`);
  // what the program asked for, the browser's own errands with it: its log of each opening. Whatever reaches for an
  // address, a name or a socket has a source of one of these kinds there
  const reaching = (n: number): string[] => {
    const log = JSON.parse(readFileSync(netLog(n), 'utf8')) as { constants: { logSourceType: Record<string, number> }; events: { source: { type: number }; params?: unknown }[] };
    const kinds = new Map(Object.entries(log.constants.logSourceType).map(([name, id]) => [id, name]));
    must(log.events.length > 0, `log ${n} is empty`);
    return log.events.map((e) => `${kinds.get(e.source.type)} ${JSON.stringify(e.params ?? {})}`).filter((e) => /^\w*(URL_REQUEST|RESOLVER|SOCKET|CONNECT|HTTP_STREAM|SESSION )/.test(e));
  };
  // that the log would tell: one call made on purpose, from outside the game, in this last opening
  const status = await app.evaluate(({ session }, url) => session.fromPartition('probe').fetch(url).then((r: { status: number }) => r.status), outsideUrl);
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
  await ended();
  must(status === 200 && calls === 1 && reaching(openings).some((e) => e.includes(outsideUrl)), 'a call made on purpose is not in the log: the log proves nothing');
  for (let n = 1; n < openings; n++) must(reaching(n).length === 0, `opening ${n}: ${reaching(n).slice(0, 5).join('; ')}`);
  return `the page asked for ${files.size} files of the build; the browser's own logs of ${openings - 1} openings have no request, no name looked up and no socket, and the last one's the one call made on purpose`;
});

console.log(`\nThe game lives in its window: ${steps} steps in ${Math.round((Date.now() - began) / 1000)} s, drawn by ${device}.`);
process.exit(0);
