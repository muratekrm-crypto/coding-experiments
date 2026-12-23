/**
 * One running game in a real browser, driven by mouse and keys. All positions are stage px (1920×1080).
 * The game clock stands still between two calls; every call moves it on until nothing moves any more, then takes a picture.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { launch } from './browser.mjs';
import { serve } from './static.mjs';
import { crop, decode, encode, enlarge } from './png.mjs';
import { Problem } from './args.mjs';

const KEYS = { esc: 'Escape', escape: 'Escape', enter: 'Enter', return: 'Enter', space: 'Space', tab: 'Tab', left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', del: 'Delete', delete: 'Delete', backspace: 'Backspace', home: 'Home', end: 'End', pageup: 'PageUp', pagedown: 'PageDown', shift: 'Shift', ctrl: 'Control', control: 'Control', alt: 'Alt' };
const keyName = k => k.length === 1 ? k : k.split(/(?<=.)\+/).map(p => p.length === 1 ? p : KEYS[p.toLowerCase()] ?? p).join('+');
const SEAL = 'sealed:';
const seal = json => SEAL + zlib.deflateSync(json).toString('base64');
const unseal = text => text.startsWith(SEAL) ? zlib.inflateSync(Buffer.from(text.slice(SEAL.length), 'base64')).toString() : text;

/** Runs in the page: moves the clock until the game is at rest, without drawing in between (step's second argument); then ready() draws everything. */
async function settleInPage({ first, max, wall }) {
  const h = window.__huc, breathe = () => new Promise(r => setTimeout(r, 0)), end = performance.now() + wall;
  const drawn = () => Promise.race([h?.ready?.(), new Promise(r => setTimeout(r, Math.max(500, end - performance.now()), 'late'))]);
  if (!h?.step) { await new Promise(r => setTimeout(r, 150 + first)); return { moving: false, late: await drawn() === 'late', free: true }; }
  let spent = 0;
  if (first) { await h.step(first, false); await breathe(); }
  for (let round = 0; round < 3; round++) {
    while (h.idle && !h.idle() && spent < max && performance.now() < end) { await h.step(50, false); spent += 50; await breathe(); }
    if (await drawn() === 'late') return { moving: false, late: true };
    if (!h.idle || h.idle()) return { moving: false };
  }
  return { moving: true };
}

export class Game {
  /**
   * @param {{ site: string, pictures: string, size?: [number, number], blind?: boolean, framed?: boolean }} o
   * site: folder with index.html · framed: inside a sandboxed frame without storage, as strict as a publishing place can be
   */
  static async open(o) {
    const g = new Game(); Object.assign(g, { blind: !!o.blind, pictures: o.pictures, size: o.size ?? [1920, 1080], count: 0, problems: [], at: [960, 540], held: false });
    fs.mkdirSync(g.pictures, { recursive: true });
    try {
      g.server = await serve({ dirs: [o.site] }); g.browser = await launch();
      const context = await g.browser.newContext({ viewport: { width: g.size[0], height: g.size[1] }, acceptDownloads: false });
      const page = g.page = await context.newPage(); page.setDefaultTimeout(30000); g.listen(page);
      g.framed = !!o.framed; await page.goto(g.server.url + (g.framed ? '__frame' : 'index.html#test')); await g.boot();
      return g;
    } catch (e) { await g.close(); throw e; }
  }

  listen(page) {
    const note = t => { if (!/GL Driver Message|GPU stall/.test(t)) this.problems.push(t); }, home = new URL(this.server.url).origin;
    page.on('console', m => { if (m.type() === 'error') note(`console: ${m.text()}`); });
    page.on('pageerror', e => note(`error: ${e.message}`));
    page.on('crash', () => { this.crashed = true; note('the page crashed'); });
    page.on('dialog', d => { note(`a browser dialog opened (${d.type()}): forbidden`); d.dismiss().catch(() => {}); });
    page.on('download', () => note('a download started: forbidden'));
    page.on('request', r => { if (/^https?:|^wss?:/.test(r.url()) && new URL(r.url()).origin !== home) note(`request to another host: ${r.url()}`); });
    page.on('response', r => { if (r.status() >= 400) note(`missing file: ${r.url().slice(this.server.url.length)}`); });
  }

  async boot() {
    if (this.framed) this.view = await (await this.page.waitForSelector('iframe')).contentFrame(); else this.view = this.page;
    await this.view.waitForLoadState('load');
    await this.view.waitForFunction(() => window.__huc, null, { timeout: 3000 }).catch(() => {});
    this.hooks = await this.view.evaluate(() => Object.keys(window.__huc ?? {}));
    if (this.hooks.length) await this.view.evaluate(() => Promise.race([window.__huc.ready?.(), new Promise(r => setTimeout(r, 25000))]));
  }

  hook(name, ...args) {
    if (!this.hooks.includes(name)) throw new Problem(`This page has no __huc.${name}().`);
    return this.view.evaluate(([n, a]) => window.__huc[n](...a), [name, args]);
  }

  // ── coordinates: the stage is always shown whole, in the middle of the window
  get scale() { return Math.min(this.size[0] / 1920, this.size[1] / 1080); }
  toPage(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Problem('A position needs two numbers: x y.');
    const s = this.scale, px = (this.size[0] - 1920 * s) / 2 + x * s, py = (this.size[1] - 1080 * s) / 2 + y * s;
    if (px < 0 || py < 0 || px >= this.size[0] || py >= this.size[1]) throw new Problem(`(${x}, ${y}) lies outside the window. The stage goes from 0 0 to 1919 1079.`);
    return [px, py];
  }

  async tick(ms) { if (this.hooks.includes('step')) await this.view.evaluate(async m => { await window.__huc.step(m, false); await new Promise(r => setTimeout(r, 0)); }, ms); else await this.page.waitForTimeout(Math.min(ms, 30)); }
  async settle(first = 16) { this.last = await this.view.evaluate(settleInPage, { first, max: 8000, wall: 6000 }); return this.last; }
  async go(x, y, n = 1) {
    const [x0, y0] = this.at, to = this.toPage(x, y);
    for (let i = 1; i < n; i++) { await this.page.mouse.move(...this.toPage(x0 + (x - x0) * i / n, y0 + (y - y0) * i / n)); await this.tick(16); }
    await this.page.mouse.move(...to); this.at = [x, y]; await this.tick(16);
  }

  // ── what a player can do
  async move(x, y) { await this.go(x, y, this.held ? 8 : 2); return this.after('move'); }
  async click(x, y, { button = 'left', twice = false } = {}) {
    if (this.held) throw new Problem('The mouse button is still held. Use release first.');
    await this.go(x, y, 2);
    for (let i = 1; i <= (twice ? 2 : 1); i++) { await this.page.mouse.down({ button, clickCount: i }); await this.tick(50); await this.page.mouse.up({ button, clickCount: i }); await this.tick(16); }
    return this.after('click');
  }
  dbl(x, y) { return this.click(x, y, { twice: true }); }
  right(x, y) { return this.click(x, y, { button: 'right' }); }
  async hold(x, y) {
    if (this.held) throw new Problem('The mouse button is already held.');
    if (x !== undefined) await this.go(x, y, 2);
    await this.page.mouse.down(); this.held = true; return this.after('hold');
  }
  async release(x, y) {
    if (!this.held) throw new Problem('No mouse button is held.');
    if (x !== undefined) await this.go(x, y, 8);
    await this.tick(80); await this.page.mouse.up(); this.held = false; return this.after('release');
  }
  async drag(...points) {
    if (points.length < 4 || points.length % 2) throw new Problem('drag needs at least two positions: x1 y1 x2 y2 …');
    if (this.held) throw new Problem('The mouse button is still held. Use release first.');
    for (let i = 0; i < points.length; i += 2) this.toPage(points[i], points[i + 1]);
    await this.go(points[0], points[1], 2); await this.page.mouse.down(); this.held = true; await this.tick(50);
    try { for (let i = 2; i < points.length; i += 2) await this.go(points[i], points[i + 1], 8); await this.tick(80); } finally { await this.page.mouse.up(); this.held = false; }
    return this.after('drag');
  }
  async wheel(x, y, dy) { await this.go(x, y, 2); await this.page.mouse.wheel(0, dy); return this.after('wheel'); }
  async key(name, ms = 50) {
    const k = keyName(name);
    try { await this.page.keyboard.down(k.includes('+') && k.length > 1 ? k.split('+')[0] : k); } catch { throw new Problem(`"${name}" is not a key. Examples: a, enter, esc, space, tab, left, shift+tab, f1.`); }
    if (k.includes('+') && k.length > 1) { const [mod, ...rest] = k.split('+'); await this.page.keyboard.press(rest.join('+') || '+').finally(() => this.page.keyboard.up(mod)); } else { await this.tick(ms); await this.page.keyboard.up(k); }
    return this.after('key');
  }
  async type(text) { for (const c of text) { await this.page.keyboard.type(c); await this.tick(16); } return this.after('type'); }
  async wait(ms) {
    if (!(ms > 0 && ms <= 10000)) throw new Problem('wait takes 1 to 10000 milliseconds.');
    if (this.hooks.includes('step')) for (let t = 0; t < ms; t += 200) await this.tick(Math.min(200, ms - t)); else await this.page.waitForTimeout(ms);
    return this.after('wait');
  }
  /** Everything readable on the screen, as the game's own transcript key shows it. */
  async text() { const t = this.hooks.includes('text') ? await this.hook('text') : await this.view.evaluate(() => document.body.innerText); return Array.isArray(t) ? t.join('\n') : String(t ?? ''); }
  /** Closes the game and opens it again in the same browser, as a player who comes back. */
  async reload() { await this.page.reload(); this.held = false; await this.boot(); return this.after('reload'); }
  async look({ zoom } = {}) { await this.settle(0); return this.report('look', zoom); }

  // ── saves
  async save(file) { const s = JSON.stringify(await this.hook('state'), null, 1); fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true }); fs.writeFileSync(file, this.blind ? seal(s) : s); return { file: path.resolve(file) }; }
  async load(file) {
    if (!fs.existsSync(file)) throw new Problem(`There is no file ${file}`);
    let json; try { json = JSON.parse(unseal(fs.readFileSync(file, 'utf8'))); } catch { throw new Problem(`${file} is not a save.`); }
    await this.hook('load', json); return this.after('load');
  }
  /** Starts at a day or a case. For whoever prepares a test, not for the tester. */
  async jump(to) { await this.hook('jump', to); return this.after('jump'); }

  // ── pictures
  // After a press more time passes than between the two halves of a double click, so that two calls never become one.
  async after(what) { await this.settle(/click|drag|release/.test(what) ? 400 : 16); return this.report(what); }
  async report(what, zoom) {
    const file = path.join(this.pictures, `${String(++this.count).padStart(4, '0')}.png`); fs.writeFileSync(file, await this.shot(zoom));
    const notes = [], cursor = await this.view.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? getComputedStyle(e).cursor : ''; }, this.toPage(...this.at));
    if (cursor && !/^(auto|default|none|url)/.test(cursor)) notes.push(`mouse pointer: ${cursor}`);
    if (this.held) notes.push('mouse button: held');
    if (this.last?.moving) notes.push('something is still moving: `wait 1000` lets more time pass');
    if (this.last?.late) notes.push('the picture was not finished yet: `look` again');
    return { what, picture: file, notes };
  }
  /** The window as PNG; with zoom [x, y, w, h] that part of the stage at double size. */
  async shot(zoom) {
    if (this.crashed) throw new Problem('The game has crashed. Stop this session and start a new one.');
    const png = await this.page.screenshot({ type: 'png' }); if (!zoom) return png;
    const [x, y, w, h] = zoom, s = this.scale; if (!(w >= 4 && h >= 4)) throw new Problem('The area for --zoom is too small: x y width height.');
    return encode(enlarge(crop(decode(png), (this.size[0] - 1920 * s) / 2 + x * s, (this.size[1] - 1080 * s) / 2 + y * s, w * s, h * s), 2));
  }

  /** Everything that went wrong so far, in the browser and in the game's own list. */
  async errors() { const own = this.crashed ? [] : await this.view.evaluate(() => (window.__huc?.errors ?? []).map(e => `game: ${e?.message ?? e}`)).catch(() => []); return [...this.problems, ...own.filter(e => !this.problems.some(p => p.includes(e.slice(6))))]; }
  async close() { await this.browser?.close().catch(() => {}); this.server?.close(); }
}
