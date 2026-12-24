// Nothing from elsewhere, nothing sent anywhere, in the browser (job M7-3). docs/SPEC.md, "Out of scope": "Accounts,
// servers, leaderboards, analytics, telemetry, advertising, in-app purchases."; the saves: "Do not register a service
// worker"; TECH-004: the production build runs "with no server and no network requests" (OOS-002 to OOS-008, SAVE-014).
// The production build (dist/, served at PROD_URL) is loaded and played through real input as a new player meets it:
// the title, Settings and Credits, a new shift with its cold open skipped, the Supply Locker, the map, the Employee
// Handbook, the order tickets, the Time Clock, a few minutes of the job (plucking, trips to the chute to pour and be
// paid, autosaves on the way, and a purchase in the Supply Locker), the break card, an export of the shift, and
// clocking out to the title. Every request the browser makes for the page and its workers is recorded, and so are
// sockets, service workers, workers and downloads; a wrapper put in before the game's code runs notes each call the
// page makes of a way to the network. Then: every request was a GET, without a body, for one of the build's own files
// at the page's own address, all of them while the page loaded; after load nothing was asked for and nothing was sent
// (no beacon, no post, no socket, no service worker, and no worker but the build's own music-kit worker, which asks for
// nothing); the export was a download made in the page, from a blob: address of the page's own origin.
//
// The menus' photographs (ui/photos.ts) are pictures the page makes itself and shows from blob: addresses of its own
// origin. The browser reports each as a request, but it is the page's own memory that answers: they are told apart
// here by that address, and are not among the requests above.
//
// Not tagged @check: it takes about three minutes. The static half of the rule, for the source and the production
// bundle, is tests/content/offline.test.ts, which runs in every check.

import { readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Page } from '@playwright/test';
import { SPAWN, passProp } from '../../src/content/pass.ts';
import { PROD_URL, expect, test } from './fixtures.ts';

/** How long the shift is played, in seconds of real time. */
const PLAY_SECS = 150;
const TOTAL = 31_415_926;

interface Seen {
  /** Whether the page was still loading (until the title's New shift button is enabled). */
  at: 'load' | 'after';
  method: string;
  type: string;
  url: string;
  body: boolean;
}

/** Every file of the production build, as the path the page asks for it by. */
function buildPaths(): Set<string> {
  const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
  return new Set(['/', ...walk('dist').map((f) => '/' + relative('dist', f).split(sep).join('/'))]);
}

/** Put in before the game's code: notes each call of a way to the network, by name and address. Runs in the page. */
function noteNetCalls(): void {
  const calls: string[] = [];
  (window as unknown as { __netCalls: string[] }).__netCalls = calls;
  const addr = (x: unknown): string => (x instanceof Request ? x.url : String(x));
  const wrap = (obj: object, key: string, name: string, at: number): void => {
    const o = obj as Record<string, unknown>;
    const orig = o[key];
    if (typeof orig !== 'function') return;
    o[key] = function (this: unknown, ...args: unknown[]): unknown {
      calls.push(`${name} ${addr(args[at])}`);
      return (orig as (...a: unknown[]) => unknown).apply(this, args);
    };
  };
  wrap(window, 'fetch', 'fetch', 0);
  wrap(XMLHttpRequest.prototype, 'open', 'XMLHttpRequest', 1);
  wrap(Navigator.prototype, 'sendBeacon', 'sendBeacon', 0);
  wrap(window, 'open', 'window.open', 0);
  if (typeof ServiceWorkerContainer !== 'undefined') wrap(ServiceWorkerContainer.prototype, 'register', 'serviceWorker.register', 0);
  const w = window as unknown as Record<string, unknown>;
  for (const name of ['WebSocket', 'EventSource', 'RTCPeerConnection', 'WebTransport', 'SharedWorker', 'Worker', 'PaymentRequest']) {
    const C = w[name];
    if (typeof C !== 'function') continue;
    w[name] = new Proxy(C as new (...a: unknown[]) => object, {
      construct(target, args, newTarget) {
        calls.push(`new ${name} ${addr(args[0])}`);
        return Reflect.construct(target, args, newTarget) as object;
      },
    });
  }
}

/** The prompt the heads-up display shows, or '' when it shows none. */
const promptText = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const p = document.querySelector('.hud-prompt');
    return p && p.classList.contains('show') ? (p.textContent ?? '') : '';
  });

/** The sprinkles left, as the counter reads them out. */
const counter = async (page: Page): Promise<number> => Number(((await page.locator('.hud-counter .sr-only').textContent()) ?? '').replace(/\D/g, ''));

/** One more frame of the game drawn (its own callback for the frame was asked for before this one, and runs first). */
const drawn = (page: Page): Promise<void> => page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => r())));

/**
 * Hold keys together for a moment, as one short step: for `ms`, and until the game has drawn a frame with them down.
 * (A machine with other work draws two or three frames a second here, and a press that begins and ends between two of
 * them is no step: the way out to the sprinkles was then walked in one stride of three.)
 */
async function step(page: Page, keys: string[], ms: number): Promise<void> {
  for (const k of keys) await page.keyboard.down(k);
  await Promise.all([page.waitForTimeout(ms), drawn(page)]);
  for (const k of [...keys].reverse()) await page.keyboard.up(k);
  await page.waitForTimeout(200);
}

/** Drag the view with the middle button (the headless shell refuses pointer lock, so the game looks by dragging). */
async function look(page: Page, fromX: number, fromY: number, dx: number, dy: number): Promise<void> {
  await page.mouse.move(fromX, fromY);
  await page.mouse.down({ button: 'middle' });
  await page.mouse.move(fromX + dx, fromY + dy, { steps: 20 });
  await page.mouse.up({ button: 'middle' });
  await page.waitForTimeout(300);
}

/** The drag that turns the view by a quarter, pixels. */
const QUARTER_PX = 982;
/** How far to the left of where a new shift looks the Time Clock stands, degrees. */
const CLOCK_TURN = (() => {
  const clock = passProp('clock');
  return ((Math.atan2(clock.y - SPAWN.y, clock.x - SPAWN.x) - SPAWN.yaw) * 180) / Math.PI;
})();

/** What the reticle says, as a player reads it: out of reach, on sprinkles, or on bare glaze. */
const reticle = async (page: Page): Promise<'far' | 'target' | 'bare'> => {
  const c = (await page.locator('.reticle').getAttribute('class')) ?? '';
  return /\bfar\b/.test(c) ? 'far' : /\btarget\b/.test(c) ? 'target' : 'bare';
};

/** What the pouch holds, from its count ("6 / 20"). */
const pouch = async (page: Page): Promise<number> => Number(((await page.locator('.hud-pouch .pouch-count').textContent()) ?? '').split('/')[0].replace(/\D/g, ''));

/** The wages on the heads-up display, in cents. */
const money = async (page: Page): Promise<number> => Number(((await page.locator('.hud-money .money-value').textContent()) ?? '').replace(/\D/g, ''));

/**
 * Escape gives the pointer back, so after a screen is closed with it the game asks for a click to get back to
 * work (the click-to-resume card); click it, as a player does.
 */
async function backToWork(page: Page): Promise<void> {
  const card = page.locator('.overlay.prompt');
  if (await card.isVisible()) await card.locator('.btn').click();
  await expect(card).toBeHidden();
}

/**
 * Where the player has gone since a trip out from the chute began: how far the view was turned (in pixels of
 * drag, which turn it by exactly that much) and how many strides were taken straight ahead, so that the way back
 * can be retraced.
 */
interface Way {
  turned: number;
  strides: number;
}

/** Turn the view back to the heading the trip began with. */
async function faceAhead(page: Page, way: Way): Promise<void> {
  while (way.turned !== 0) {
    const dx = Math.max(-900, Math.min(900, -way.turned));
    await look(page, 640 - dx / 2, 300, dx, 0);
    way.turned += dx;
  }
}

/**
 * Pluck as a player does by the reticle: on sprinkles, hold the button and sweep a little (and back, so that the
 * heading is kept); out of reach, look further down; on bare glaze, look about; and when a few looks find nothing,
 * take a stride straight ahead to where the sprinkles still are. Until `secs` have passed or the pouch holds `upTo`.
 */
async function pluck(page: Page, secs: number, upTo: number, way: Way): Promise<void> {
  const t0 = Date.now();
  let misses = 0;
  for (let k = 0; Date.now() - t0 < secs * 1000 && (await pouch(page)) < upTo; k++) {
    await backToWork(page);
    const r = await reticle(page);
    if (r === 'target') {
      misses = 0;
      await page.mouse.move(640, 400);
      await page.mouse.down();
      for (let s = 1; s <= 6; s++) {
        await page.mouse.move(640 + Math.round(50 * Math.sin((Math.PI * s) / 6) * (k % 2 ? 1 : -1)), 400 + Math.round(15 * Math.sin((Math.PI * s) / 3)), { steps: 2 });
        await page.waitForTimeout(250);
      }
      await page.mouse.up();
    } else if (++misses % 5 === 0) {
      await faceAhead(page, way);
      await step(page, ['KeyW'], 150);
      way.strides++;
    } else if (r === 'far') {
      await look(page, 640, 300, 0, 40);
    } else {
      const dx = misses % 2 ? 70 : -110;
      await look(page, 640, 300, dx, 0);
      way.turned += dx;
    }
  }
}

/** Retrace the strides of a trip, then walk back and to the left until the chute at the Pass empties the pouch. */
async function toTheChute(page: Page, way: Way): Promise<number> {
  await faceAhead(page, way);
  for (; way.strides > 0; way.strides--) await step(page, ['KeyS'], 150);
  let pulses = 0;
  for (; pulses < 40 && (await pouch(page)) > 0; pulses++) await step(page, ['KeyS', 'KeyA'], 90);
  return pulses;
}

test('the production build asks only for its own files, all while it loads, and sends nothing as it is played', async ({ page, context }) => {
  test.setTimeout(900_000);
  const files = buildPaths();
  const origin = new URL(PROD_URL).origin;
  let at: Seen['at'] = 'load';
  const seen: Seen[] = [];
  const sockets: string[] = [];
  const serviceWorkers: string[] = [];
  const workers: string[] = [];
  const failed: string[] = [];
  const downloads: string[] = [];
  context.on('request', (r) => seen.push({ at, method: r.method(), type: r.resourceType(), url: r.url(), body: r.postDataBuffer() !== null }));
  context.on('requestfailed', (r) => failed.push(`${r.url()}: ${r.failure()?.errorText ?? ''}`));
  context.on('serviceworker', (sw) => serviceWorkers.push(sw.url()));
  page.on('websocket', (ws) => sockets.push(ws.url()));
  page.on('worker', (wk) => workers.push(wk.url()));
  page.on('download', (d) => downloads.push(d.url()));
  await context.addInitScript(noteNetCalls);
  // a low render scale, as a player on a slow machine would choose in Settings, so that software rendering keeps up
  await context.addInitScript(() => {
    if (!localStorage.getItem('hts.settings.v1')) localStorage.setItem('hts.settings.v1', JSON.stringify({ renderScale: 10 }));
  });
  const screen = (name: string) => page.locator(`.screen.${name}`);
  /**
   * Open a screen with its key (a press the game was not ready for is pressed again), do what is to be done there,
   * then close it the same way.
   */
  const toggle = async (key: string, name: string, there?: () => Promise<void>): Promise<void> => {
    for (let i = 0; i < 3 && !(await screen(name).isVisible()); i++) {
      await page.keyboard.press(key);
      await screen(name).waitFor({ state: 'visible', timeout: 5_000 }).catch(() => undefined);
    }
    await expect(screen(name), `${key} opens the ${name}`).toBeVisible();
    if (there) await there();
    await page.keyboard.press(key);
    await screen(name).waitFor({ state: 'hidden', timeout: 5_000 }).catch(() => undefined);
    if (await screen(name).isVisible()) await page.keyboard.press('Escape');
    await expect(screen(name)).toBeHidden();
    await backToWork(page);
  };

  /** The prices on the Supply Locker's buy buttons that can be pressed, in cents, in the order of the buttons. */
  const buyButtons = page.locator('.screen.catalog .cat-buy:not([disabled])');
  const prices = (): Promise<number[]> =>
    buyButtons.evaluateAll((bs) =>
      bs.map((b) => ((b as HTMLElement).offsetParent === null ? 0 : Number((b.querySelector('.cat-price')?.textContent ?? '').replace(/\D/g, '')))),
    );

  // load: the page, its code, its styles, every face of the type and the music kit's worker; the title waits for them
  await page.goto(PROD_URL);
  await expect(page.locator('.title-btn.new')).toBeEnabled({ timeout: 90_000 });
  at = 'after';

  // the title: Settings and Credits
  await page.locator('.title-btn.settings').click();
  await expect(screen('settings')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(screen('settings')).toBeHidden();
  await page.locator('.title-btn.credits').click();
  await expect(screen('credits')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(screen('credits')).toBeHidden();

  // a new shift: the cold open plays, and a key skips it
  await page.locator('.title-btn.new').click();
  await expect(page.locator('.title-screen')).toBeHidden();
  await page.waitForTimeout(1_000);
  await page.keyboard.press('KeyQ');
  await expect(page.locator('.hud-prompt.show')).toBeVisible({ timeout: 30_000 });
  expect(await counter(page)).toBe(TOTAL);

  // the Supply Locker (in reach from where a shift starts), the map, the Employee Handbook, the order tickets
  let cheapest = 0;
  await toggle('Tab', 'catalog', async () => {
    cheapest = Math.min(...(await prices()).filter((c) => c > 0));
  });
  expect(Number.isFinite(cheapest) && cheapest > 0, 'something in the Supply Locker has a price').toBe(true);
  await toggle('KeyM', 'map');
  await toggle('KeyH', 'handbook');
  await toggle('KeyT', 'tickets');

  // the Time Clock stands at the Pass, forward and to the left of where a shift starts: turn to it and walk up to it
  // (the tutorial's line stands there until a prop is looked at: D540)
  const toClock = Math.round((CLOCK_TURN / 90) * QUARTER_PX);
  await look(page, 900, 300, -toClock, 0);
  let steps = 0;
  for (; steps < 30 && !(await promptText(page)).includes('Time Clock'); steps++) await step(page, ['KeyW'], 90);
  expect(await promptText(page)).toContain('Time Clock');
  for (let i = 0; i < 3 && !(await screen('timeclock').isVisible()); i++) {
    await page.keyboard.press('KeyE');
    await screen('timeclock').waitFor({ state: 'visible', timeout: 5_000 }).catch(() => undefined);
  }
  await expect(screen('timeclock')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(screen('timeclock')).toBeHidden();
  await backToWork(page);

  // back to where the shift started, turn round to the sprinkles (half a turn from there) and look down at the glaze
  for (let i = 0; i < steps; i++) await step(page, ['KeyS'], 90);
  await look(page, 300, 300, toClock, 0);
  await look(page, 150, 400, QUARTER_PX, 0);
  await look(page, 150, 400, QUARTER_PX, 0);
  await look(page, 640, 200, 0, 280);

  // a few minutes of the job: pluck into the pouch, walk back to the chute at the Pass (the pouch empties itself
  // and the wages are paid), go back out and pluck again; then, from the chute, buy something in the Supply Locker
  const t0 = Date.now();
  const way: Way = { turned: 0, strides: 0 };
  let poured = 0;
  let pours = 0;
  for (;;) {
    await pluck(page, Math.max(20, PLAY_SECS - (Date.now() - t0) / 1000), 12, way);
    // (a busy machine draws two or three frames a second here, and a look about takes seconds of it: one short stride
    // each few seconds then, so it is given the time to come to where the sprinkles still are; job M7-8)
    if ((await pouch(page)) === 0) await pluck(page, 300, 1, way);
    const carried = await pouch(page);
    expect(carried, 'sprinkles plucked into the pouch').toBeGreaterThan(0);
    const pulses = await toTheChute(page, way);
    expect(await pouch(page), 'the pouch emptied at the chute').toBe(0);
    poured += carried;
    pours++;
    const secs = (Date.now() - t0) / 1000;
    if ((secs >= PLAY_SECS && (await money(page)) >= cheapest) || secs >= PLAY_SECS + 180) break;
    for (let i = 0; i < pulses; i++) await step(page, ['KeyW', 'KeyD'], 90);
  }
  const played = Math.round((Date.now() - t0) / 1000);
  const left = await counter(page);
  expect(left, 'the shift was played: sprinkles were plucked').toBeLessThan(TOTAL);
  const wages = await money(page);
  expect(wages, 'wages paid for what was poured').toBeGreaterThan(0);
  for (let i = 0; i < 3 && !(await screen('catalog').isVisible()); i++) {
    await page.keyboard.press('Tab');
    await screen('catalog').waitFor({ state: 'visible', timeout: 5_000 }).catch(() => undefined);
  }
  await expect(screen('catalog')).toBeVisible();
  const now = await prices();
  const affordable = now.map((c, i) => [c, i]).filter(([c]) => c > 0 && c <= wages).sort((a, b) => a[0] - b[0]);
  expect(affordable.length, `something the wages (${wages} cents) cover, among ${now.join(', ')}`).toBeGreaterThan(0);
  await buyButtons.nth(affordable[0][1]).click();
  await expect.poll(() => money(page), { message: 'the purchase was paid from the wages' }).toBeLessThan(wages);
  await page.keyboard.press('Tab');
  await screen('catalog').waitFor({ state: 'hidden', timeout: 5_000 }).catch(() => undefined);
  if (await screen('catalog').isVisible()) await page.keyboard.press('Escape');
  await expect(screen('catalog')).toBeHidden();
  await backToWork(page);

  // the break card, and the shift exported from it: a download made in the page
  await page.keyboard.press('Escape');
  const exportButton = page.locator('.overlay-action[data-pause="export"]');
  await expect(exportButton).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 90_000 }), exportButton.click()]);
  expect(download.suggestedFilename()).toMatch(/^hold-the-sprinkles-slot-\d-\d+h\d\dm\.json$/);
  // and clocked out: the shift is saved and the title shows it
  await page.locator('.overlay-action[data-pause="leave"]').click();
  await expect(page.locator('.title-btn.continue')).toBeVisible({ timeout: 60_000 });

  // what the page asked for, from load to the title again; the photographs it made itself are no requests
  const madeHere = (s: Seen): boolean => s.url.startsWith(`blob:${origin}/`) && s.type === 'image' && s.method === 'GET' && !s.body;
  const asked = seen.filter((s) => !madeHere(s));
  const strange = asked.filter((s) => {
    const u = new URL(s.url);
    return s.method !== 'GET' || s.body || u.origin !== origin || u.search !== '' || u.hash !== '' || !files.has(u.pathname);
  });
  expect(strange.map((s) => `${s.method} ${s.type} ${s.url}${s.body ? ' (with a body)' : ''}`), 'requests for anything but a file of the build').toEqual([]);
  expect(asked.filter((s) => s.at === 'after').map((s) => `${s.method} ${s.type} ${s.url}`), 'requests after load').toEqual([]);
  expect(seen.filter((s) => s.type === 'document').length, 'one page, loaded once').toBe(1);
  expect(failed).toEqual([]);
  expect(sockets).toEqual([]);
  expect(serviceWorkers).toEqual([]);
  expect(await page.evaluate(async () => [(await navigator.serviceWorker.getRegistrations()).length, navigator.serviceWorker.controller === null])).toEqual([0, true]);
  // the only worker is the build's own music kit (src/audio/kitWorker.ts), and it asked for nothing but its script
  const kit = (u: string): boolean => new URL(u).origin === origin && /^\/assets\/kitWorker-[A-Za-z0-9_-]+\.js$/.test(new URL(u).pathname) && files.has(new URL(u).pathname);
  expect(workers.filter((u) => !kit(u))).toEqual([]);
  const calls = await page.evaluate(() => (window as unknown as { __netCalls: string[] }).__netCalls);
  expect(calls.filter((c) => !(c.startsWith('new Worker ') && kit(c.slice('new Worker '.length)))), 'calls of a way to the network').toEqual([]);
  for (const d of downloads) expect(d.startsWith(`blob:${origin}/`), d).toBe(true);
  expect(downloads.length).toBe(1);

  const byType = new Map<string, number>();
  for (const s of asked) byType.set(s.type, (byType.get(s.type) ?? 0) + 1);
  console.log(
    `offline: ${asked.length} requests, all GETs of the build's own files while it loaded (${[...byType].map(([t, n]) => `${t} ${n}`).join(', ')}); ` +
      `none after load; ${seen.length - asked.length} pictures of the page's own; workers ${workers.length} (the music kit); download ${downloads[0].slice(0, 48)}…; ${TOTAL - left} sprinkles plucked, ${poured} poured in ${pours} trips to the chute and one purchase in ${played} s of play`,
  );
});
