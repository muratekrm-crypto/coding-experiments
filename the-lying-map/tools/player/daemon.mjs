// The background process of one session: owns the browser, takes commands over a local port.
// Started by player.mjs as: node daemon.mjs <session dir> <settings json>
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { stampPng, spriteFor, encodePng, decodePng, contactSheet } from './picture.mjs';
import { story, options, count } from './story.mjs';

const [, , DIR, SETTINGS] = process.argv;
const settings = JSON.parse(SETTINGS);
const LIFE_MS = (Number(process.env.PLAYER_IDLE_MINUTES) || 30) * 60000;
const SLOW_MS = Number(process.env.PLAYER_SLOW_MS) || 20000; // a page that does not answer for this long is reported as stuck
const sleep = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)));
const started = Date.now();
const run = new Date(started).toISOString();
let lastCommand = Date.now();
let stopping = false;

function loadPlaywright() {
  const places = [import.meta.url, '/opt/node-tools/node_modules/', '/opt/node22/lib/node_modules/', '/usr/local/lib/node_modules_global/'];
  for (const place of places) {
    try {
      return createRequire(place)('playwright');
    } catch (e) {
      if (e.code !== 'MODULE_NOT_FOUND') throw e;
    }
  }
  throw new Error('Playwright was not found');
}

// ---------------------------------------------------------------- records

const at = (name) => path.join(DIR, name);
for (const d of ['auto', 'shots', 'strips', 'cursors']) fs.mkdirSync(at(d), { recursive: true });
const log = (text) => fs.appendFileSync(at('session.log'), `${new Date().toISOString()}  ${text}\n`);

const notes = []; // console errors and warnings not asked for yet
function note(kind, text) {
  const line = `[${kind}] ${text}`.slice(0, 2000);
  if (notes.length < 500) notes.push(line);
  if (fs.existsSync(at('console.log')) && fs.statSync(at('console.log')).size > 5e6) return;
  fs.appendFileSync(at('console.log'), `${new Date().toISOString()}  ${line}\n`);
}

let frameNumber = 0;
try {
  frameNumber = JSON.parse(fs.readFileSync(at('frames.jsonl'), 'utf8').trim().split('\n').at(-1)).n;
} catch { /* first run */ }

const pad = (n, size = 4) => String(n).padStart(size, '0');
function freeName(folder, extension) {
  for (let n = fs.readdirSync(at(folder)).length + 1; ; n++) {
    const file = at(`${folder}/${pad(n)}${extension}`);
    if (!fs.existsSync(file)) return file;
  }
}

// ---------------------------------------------------------------- browser

const { chromium } = loadPlaywright();
const context = await chromium.launchPersistentContext(at('profile'), {
  viewport: { width: settings.width, height: settings.height },
  deviceScaleFactor: settings.scale,
  ignoreDefaultArgs: ['--hide-scrollbars'],
  // Software WebGL works without flags here; the watchdog is off so that a nap cannot cost the page its WebGL context.
  args: ['--disable-gpu-watchdog', '--autoplay-policy=user-gesture-required', `--force-device-scale-factor=${settings.scale}`],
});
// A page given as a path is served from disk as http://localhost/<path>, answered right here, without a port.
// From file:// this Chromium now and then gives a page an empty localStorage (about one load in ten), and it cannot load modules.
const TYPES = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8',
  json: 'application/json', map: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif',
  gif: 'image/gif', ico: 'image/x-icon', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf', wasm: 'application/wasm',
  mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav', m4a: 'audio/mp4', webm: 'video/webm', mp4: 'video/mp4', txt: 'text/plain; charset=utf-8', glb: 'model/gltf-binary',
};
if (settings.root) {
  await context.route((url) => url.host === 'localhost' && url.protocol === 'http:', async (route) => {
    const headers = { 'cache-control': 'no-store' };
    try {
      let file = path.resolve(decodeURIComponent(new URL(route.request().url()).pathname));
      const inside = path.relative(settings.root, file);
      if (inside.startsWith('..') || inside.split(path.sep).some((p) => p.startsWith('.'))) throw new Error('not served');
      if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
      const body = await fs.promises.readFile(file);
      await route.fulfill({ status: 200, body, headers: { ...headers, 'content-type': TYPES[path.extname(file).slice(1).toLowerCase()] ?? 'application/octet-stream' } });
    } catch {
      await route.fulfill({ status: 404, body: 'Not found', headers: { ...headers, 'content-type': 'text/plain' } }).catch(() => {});
    }
  });
}

const view = { width: settings.width, height: settings.height };
let page;
let cdp;
let crashed = false;
let opening = false; // true while we open a page of our own

const OURS = /GPU stall due to ReadPixels/; // our own picture taking causes this one
async function adopt(p) {
  p.on('console', (m) => { if (!OURS.test(m.text()) && ['error', 'warning'].includes(m.type())) note(m.type(), `${m.text()}  (${m.location().url}:${m.location().lineNumber + 1})`); });
  p.on('pageerror', (e) => note('page error', e?.stack || String(e)));
  p.on('crash', () => { crashed = true; note('crash', 'the page crashed'); });
  p.on('dialog', (d) => { note('dialog', `${d.type()}: ${d.message()} (answered with OK)`); d.accept().catch(() => {}); });
  p.on('download', (d) => note('download', d.suggestedFilename()));
  const link = await context.newCDPSession(p);
  // The browser hands native drag and drop (draggable elements) to us instead of to a desktop that is not there.
  await link.send('Input.setInterceptDrags', { enabled: true });
  link.on('Input.dragIntercepted', ({ data }) => { mouse.drag = { data, entered: false }; });
  page = p;
  cdp = link;
}
context.on('page', (p) => {
  if (opening) return;
  note('popup', `a new tab was closed: ${p.url()}`);
  p.close().catch(() => {});
});

// Opens the page. One that is stuck or crashed is replaced by a new one; saves are kept.
async function open(url, replace) {
  if (replace) {
    const old = page;
    opening = true;
    const fresh = await context.newPage().finally(() => { opening = false; });
    await adopt(fresh);
    await fresh.setViewportSize({ ...view });
    old.close({ runBeforeUnload: false }).catch(() => {});
  }
  crashed = false;
  await page.goto(url, { waitUntil: 'load', timeout: 30000 }).catch((e) => {
    if (!/Timeout/.test(e.message)) throw new Error(e.message.split('\n')[0].replace('page.goto: ', ''));
    note('slow', 'the page did not finish loading in 30 seconds');
  });
}

function inTime(promise, ms = SLOW_MS) {
  let timer;
  const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('the page does not answer')), ms); });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

// ---------------------------------------------------------------- mouse and keys

const BUTTONS = { left: 1, right: 2, middle: 4 };
const MODIFIERS = { Alt: 1, Control: 2, Meta: 4, Shift: 8 };
const mouse = { x: Math.round(view.width / 2), y: Math.round(view.height / 2), held: 0, drag: null, clicks: 1 };
const keysHeld = new Set();
const modifiers = () => [...keysHeld].reduce((sum, k) => sum | (MODIFIERS[k.replace(/(Left|Right)$/, '')] ?? 0), 0);

await adopt(context.pages()[0] ?? await context.newPage());

function mouseEvent(type, extra = {}) {
  return cdp.send('Input.dispatchMouseEvent', {
    type, x: mouse.x, y: mouse.y, buttons: mouse.held, modifiers: modifiers(), pointerType: 'mouse', ...extra,
  });
}
const dragEvent = (type) => cdp.send('Input.dispatchDragEvent', { type, x: mouse.x, y: mouse.y, data: mouse.drag.data, modifiers: modifiers() });

const trail = []; // [time, x, y] while a strip or a drag is running
function moveNow(x, y) {
  mouse.x = Math.round(x);
  mouse.y = Math.round(y);
  trail.push([Date.now(), mouse.x, mouse.y]);
  if (mouse.drag) {
    const first = !mouse.drag.entered;
    mouse.drag.entered = true;
    return (first ? dragEvent('dragEnter') : Promise.resolve()).then(() => mouse.drag && dragEvent('dragOver'));
  }
  const button = Object.keys(BUTTONS).find((b) => mouse.held & BUTTONS[b]) ?? 'none';
  return mouseEvent('mouseMoved', { button });
}

// Moves along points in the given time. Positions follow the clock, so a slow page changes neither speed nor path;
// events are sent without waiting for each answer, exactly as a real mouse does.
async function glide(points, ms) {
  const lengths = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
  const total = lengths.reduce((a, b) => a + b, 0);
  const waiting = new Set();
  const begin = Date.now();
  const go = (x, y) => {
    if (Math.round(x) === mouse.x && Math.round(y) === mouse.y) return; // a hand that rests sends nothing
    const sent = moveNow(x, y).catch(() => {}).finally(() => waiting.delete(sent));
    waiting.add(sent);
  };
  let corner = 1;
  for (;;) {
    const t = ms > 0 ? Math.min(1, (Date.now() - begin) / ms) : 1;
    const eased = t + (Math.sin(Math.PI * 2 * t) / (Math.PI * 2)) * -0.6; // slow start and end
    let left = (t >= 1 ? 1 : eased) * total;
    let i = 0;
    while (i < lengths.length - 1 && left > lengths[i]) left -= lengths[i++];
    for (; corner <= i; corner++) go(...points[corner]); // never cut a corner
    const share = lengths[i] ? Math.min(1, left / lengths[i]) : 1;
    go(points[i][0] + (points[i + 1][0] - points[i][0]) * share, points[i][1] + (points[i + 1][1] - points[i][1]) * share);
    if (t >= 1) break;
    if (waiting.size > 40) await inTime(Promise.race(waiting)); // the page is far behind: do not flood it
    await sleep(10);
  }
  await inTime(Promise.all(waiting));
}

async function press(button) {
  if (mouse.held & BUTTONS[button]) throw new Error(`the ${button} button is already down`);
  mouse.held |= BUTTONS[button];
  await inTime(mouseEvent('mousePressed', { button, clickCount: mouse.clicks }));
}

async function release(button) {
  if (!(mouse.held & BUTTONS[button])) throw new Error(`the ${button} button is not down`);
  mouse.held &= ~BUTTONS[button];
  if (mouse.drag && button === 'left') {
    const { entered } = mouse.drag;
    if (entered) await inTime(dragEvent('drop'));
    mouse.drag = null;
    if (entered) return; // the drop ends the press
  }
  await inTime(mouseEvent('mouseReleased', { button, clickCount: mouse.clicks }));
}

async function click(x, y, button, times) {
  await inTime(moveNow(x, y));
  await sleep(25); // the page sees the pointer arrive before the press
  for (mouse.clicks = 1; ; mouse.clicks++) {
    await press(button);
    await sleep(40);
    await release(button);
    if (mouse.clicks >= times) break;
    await sleep(60);
  }
  mouse.clicks = 1;
  await sleep(20);
}

const KEY_NAMES = {
  esc: 'Escape', escape: 'Escape', enter: 'Enter', return: 'Enter', space: 'Space', tab: 'Tab', backspace: 'Backspace', delete: 'Delete', del: 'Delete',
  up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', arrowup: 'ArrowUp', arrowdown: 'ArrowDown', arrowleft: 'ArrowLeft', arrowright: 'ArrowRight',
  ctrl: 'Control', control: 'Control', shift: 'Shift', alt: 'Alt', cmd: 'Meta', meta: 'Meta', home: 'Home', end: 'End', pageup: 'PageUp', pagedown: 'PageDown', plus: '+',
};
function keyList(text) {
  if (!text) throw new Error('which key?');
  const keys = (text === '+' ? ['+'] : text.split('+')).map((k) => (k === ' ' ? 'Space' : KEY_NAMES[k.toLowerCase()] ?? k));
  const shift = keys.includes('Shift') || keysHeld.has('Shift');
  return keys.map((k) => (shift && /^[a-z]$/.test(k) ? k.toUpperCase() : k));
}
async function keyDown(key) {
  await inTime(page.keyboard.down(key)).catch((e) => { throw /Unknown key/.test(e.message) ? new Error(`unknown key "${key}"`) : e; });
  keysHeld.add(key);
}
async function keyUp(key) {
  await inTime(page.keyboard.up(key)).catch((e) => { throw /Unknown key/.test(e.message) ? new Error(`unknown key "${key}"`) : e; });
  keysHeld.delete(key);
}

// ---------------------------------------------------------------- the pointer picture

let pointerOn = true;
let sprite = spriteFor('default');
const customCursors = new Map();

// Which cursor the page shows at the mouse position, looking into frames and shadow roots.
async function askCursor() {
  let frame = page.mainFrame();
  let { x, y } = mouse;
  for (let depth = 0; depth < 5; depth++) {
    const found = await frame.evaluateHandle(([px, py]) => {
      if (document.pointerLockElement) return { css: 'none' };
      let element = null;
      for (let root = document; root;) {
        const next = root.elementFromPoint(px, py);
        if (!next || next === element) break;
        element = next;
        root = next.shadowRoot;
      }
      if (!element) return { css: 'default' };
      if (element.tagName !== 'IFRAME') return { css: getComputedStyle(element).cursor };
      const box = element.getBoundingClientRect();
      return { element, x: px - box.left - element.clientLeft, y: py - box.top - element.clientTop };
    }, [x, y]);
    const value = await found.evaluate((f) => ({ css: f.css, x: f.x, y: f.y }));
    if (value.css !== undefined) return cursorSprite(frame, value.css);
    const inner = await (await found.getProperty('element')).asElement()?.contentFrame();
    if (!inner) break;
    frame = inner;
    ({ x, y } = value);
  }
  return spriteFor('default');
}

// A cursor picture given by the page: url("...") x y, fallback
async function cursorSprite(frame, css) {
  const keyword = css.split(',').at(-1).trim();
  const custom = /^url\("((?:[^"\\]|\\.)*)"\)(?:\s+(-?[\d.]+)\s+(-?[\d.]+))?/.exec(css);
  if (!custom) return spriteFor(keyword);
  if (customCursors.has(css)) return customCursors.get(css);
  let picture = null;
  try {
    const url = custom[1];
    const data = await frame.evaluate(async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      canvas.getContext('2d').drawImage(image, 0, 0);
      try { return canvas.toDataURL('image/png'); } catch { return ''; }
    }, url);
    const png = data ? Buffer.from(data.split(',')[1], 'base64') : fs.readFileSync(fileURLToPath(url));
    const name = `page-${crypto.createHash('sha1').update(css).digest('hex').slice(0, 12)}`;
    picture = { ...decodePng(png), name, hotX: Math.round(custom[2] ?? 0), hotY: Math.round(custom[3] ?? 0) };
    if (picture.width > 128 || picture.height > 128) picture = null; // browsers refuse these too
  } catch { /* a picture we cannot read: use the fallback */ }
  picture ??= spriteFor(keyword);
  customCursors.set(css, picture);
  return picture;
}

let asking = null;
// Never holds a command up: a busy page keeps the last known cursor.
function refreshCursor(patience = 250) {
  asking ??= askCursor().then((s) => { sprite = s; }, () => {}).finally(() => { asking = null; });
  return Promise.race([asking, sleep(patience)]);
}

function pointerRecord(x = mouse.x, y = mouse.y, shape = sprite) {
  if (!pointerOn || !shape) return null;
  const file = `cursors/${shape.name}.png`;
  if (!fs.existsSync(at(file))) fs.writeFileSync(at(file), encodePng(shape));
  return { x, y, file, hotX: shape.hotX, hotY: shape.hotY };
}

// ---------------------------------------------------------------- pictures

const capture = async (options) => Buffer.from((await inTime(cdp.send('Page.captureScreenshot', options))).data, 'base64');

function addFrame(command, file, { pointer, path: line, when = Date.now(), n = ++frameNumber } = {}) {
  const entry = { n, run, at: when - started, command, file: path.relative(DIR, file), view: { ...view }, pointer, path: line };
  fs.appendFileSync(at('frames.jsonl'), `${JSON.stringify(entry)}\n`);
}

const autoShots = new Set();
// A small picture after each input, taken without making the player wait.
function autoShot(command, line) {
  const n = ++frameNumber;
  const when = Date.now();
  const spot = { x: mouse.x, y: mouse.y };
  const job = (async () => {
    const [jpeg] = await Promise.all([capture({ format: 'jpeg', quality: 65, optimizeForSpeed: true }), refreshCursor()]);
    const file = at(`auto/${pad(n, 5)}.jpg`);
    fs.writeFileSync(file, jpeg);
    addFrame(command, file, { pointer: pointerRecord(spot.x, spot.y), path: line, when, n });
  })().catch(() => {}).finally(() => autoShots.delete(job));
  autoShots.add(job);
}

async function shot(file) {
  const [png] = await Promise.all([capture({ format: 'png', optimizeForSpeed: true }), pointerOn && refreshCursor()]);
  const scale = png.readUInt32BE(16) / view.width;
  const done = pointerOn && sprite ? stampPng(png, sprite, mouse.x * scale, mouse.y * scale, Math.max(1, Math.round(scale))) : png;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, done);
  const kept = at(`auto/${pad(frameNumber + 1, 5)}.png`);
  fs.writeFileSync(kept, png);
  addFrame('shot', kept, { pointer: pointerRecord() });
}

async function strip(words, cwd) {
  const split = words.indexOf('--');
  if (split < 0) throw new Error('usage: strip out.png [--frames 8] [--every 100] -- <command>');
  const opt = options(words.slice(0, split), ['frames', 'every', 'cols', 'tile', 'crop']);
  const command = words.slice(split + 1);
  const frames = count(opt.frames ?? '8', '--frames', 1, 100);
  const every = count(opt.every ?? '100', '--every', 10, 60000);
  const cols = opt.cols && count(opt.cols, '--cols', 1, 40);
  const tile = opt.tile && count(opt.tile, '--tile', 60, 4000);
  let crop;
  if (opt.crop) {
    const [x, y, width, height] = opt.crop.split(',').map(Number);
    if (![x, y, width, height].every(Number.isInteger) || x < 0 || y < 0 || width < 1 || height < 1 || x + width > view.width || y + height > view.height) {
      throw new Error('--crop must be x,y,width,height inside the picture');
    }
    crop = { x, y, width, height };
  }
  if (opt._.length > 1) throw new Error('only one file name for a strip');
  if (!command.length || ['strip', 'story', 'stop'].includes(command[0])) throw new Error('strip needs a command after --');
  const out = opt._[0] ? path.resolve(cwd, opt._[0]) : freeName('strips', '.png');

  // The browser reports every picture it really puts on the screen, with the moment it did so.
  const seen = [];
  const listen = ({ data, metadata, sessionId }) => {
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    seen.push({ time: metadata.timestamp * 1000, data });
  };
  cdp.on('Page.screencastFrame', listen);
  const cursorLog = [];
  const watch = () => refreshCursor().then(() => cursorLog.push([Date.now(), sprite]));
  let begin;
  let failure;
  let output;
  try {
    await inTime(cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 }));
    await watch();
    for (const limit = Date.now() + 1500; !seen.length && Date.now() < limit;) await sleep(10);
    trail.length = 0;
    trail.push([0, mouse.x, mouse.y]);
    begin = Date.now();
    const work = execute(command, cwd, { quiet: true }).then((o) => { output = o; }, (e) => { failure = e; });
    for (let i = 1; i < frames; i++) {
      await sleep(begin + i * every - Date.now());
      if (pointerOn) watch();
    }
    await sleep(120); // pictures arrive a little after they were shown
    await work;
  } finally {
    cdp.off('Page.screencastFrame', listen);
    await inTime(cdp.send('Page.stopScreencast')).catch(() => {});
  }
  if (failure) throw failure;
  if (!seen.length) seen.push({ time: begin, data: (await capture({ format: 'jpeg', quality: 92 })).toString('base64') });

  // Tile i shows what was on the screen at i * every: the newest picture not younger than that moment (half a screen refresh allowed).
  const folder = out.replace(/(\.\w+)?$/, '-frames');
  fs.rmSync(folder, { recursive: true, force: true });
  fs.mkdirSync(folder, { recursive: true });
  const last = (list, time) => list.findLast((e) => (e.time ?? e[0]) <= time) ?? list[0];
  const times = [];
  let before = null;
  const tiles = [];
  for (let i = 0; i < frames; i++) {
    const moment = i * every;
    const frame = last(seen, begin + moment + 8);
    const shown = Math.round(frame.time - begin);
    const same = frame === before || (i === 0 && shown <= 0);
    before = frame;
    times.push(same ? moment : shown);
    const file = path.join(folder, `${pad(i, 2)}.jpg`);
    fs.writeFileSync(file, Buffer.from(frame.data, 'base64'));
    const time = begin + moment;
    const [, x, y] = last(trail, time);
    tiles.push({
      file, view: { ...view }, crop, pointer: pointerRecord(x, y, last(cursorLog, time)?.[1] ?? null),
      label: `${times[i]} ms${same && i ? '   (same picture)' : ''}`,
    });
  }
  for (const t of tiles) if (t.pointer) t.pointer.file = at(t.pointer.file);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await contactSheet(out, tiles, { cols, tile });
  const { pointer } = tiles.at(-1);
  const kept = at(`auto/${pad(frameNumber + 1, 5)}.jpg`);
  fs.copyFileSync(tiles.at(-1).file, kept);
  addFrame(`strip: ${command.join(' ')}`, kept, { pointer: pointer && { ...pointer, file: path.relative(DIR, pointer.file) }, when: begin });
  return [output === 'ok' ? '' : output, out, `ms ${times.join(' ')}`].filter(Boolean).join('\n');
}

// ---------------------------------------------------------------- commands

function spot(x, y) {
  const p = [Number(x), Number(y)];
  if (x === undefined || y === undefined || x === '' || y === '' || p.some((v) => !Number.isFinite(v))) throw new Error('x and y must be numbers');
  if (p[0] < 0 || p[1] < 0 || p[0] >= view.width || p[1] >= view.height) throw new Error(`${x} ${y} is outside the picture (${view.width}x${view.height})`);
  return p;
}
function buttonName(text = 'left') {
  if (!(text in BUTTONS)) throw new Error('the button is left, right or middle');
  return text;
}
function atMost(words, n) {
  if (words.length > n) throw new Error(`too many words: ${words.slice(n).join(' ')}`);
}

const line = (from) => trail.slice(from).filter((_, i, all) => i % Math.ceil(all.length / 60) === 0 || i === all.length - 1).map(([, x, y]) => [x, y]);

const COMMANDS = {
  async move(words) {
    const opt = options(words, ['ms']);
    atMost(opt._, 2);
    const to = spot(...opt._);
    const ms = count(opt.ms ?? (mouse.held ? '200' : '0'), '--ms', 0, 60000); // with a button held a jump would not be a drag
    const from = trail.length;
    if (ms) await glide([[mouse.x, mouse.y], to], ms);
    else await inTime(moveNow(...to));
    return { path: ms ? line(from) : undefined };
  },
  async click(words) {
    atMost(words, 3);
    await click(...spot(...words), buttonName(words[2]), 1);
  },
  async dbl(words) {
    atMost(words, 3);
    await click(...spot(...words), buttonName(words[2]), 2);
  },
  async down(words) { await press(buttonName(words[0])); },
  async up(words) { await release(buttonName(words[0])); },
  async drag(words) {
    const opt = options(words, ['ms', 'button'], ['hold']);
    if (opt._.length < 4 || opt._.length % 2) throw new Error('usage: drag x1 y1 x2 y2 [x3 y3 ...] [--ms 500] [--button right] [--hold]');
    const button = buttonName(opt.button);
    const ms = count(opt.ms ?? '500', '--ms', 0, 60000);
    const points = [];
    for (let i = 0; i < opt._.length; i += 2) points.push(spot(opt._[i], opt._[i + 1]));
    await inTime(moveNow(...points[0]));
    await sleep(25);
    const from = trail.length - 1;
    await press(button);
    await sleep(30);
    try {
      await glide(points, ms);
      await sleep(30);
    } finally {
      if (!opt.hold) await release(button);
    }
    await sleep(20);
    return { path: line(from) };
  },
  async wheel(words) {
    atMost(words, 1);
    const all = Number(words[0]);
    if (!words[0] || !Number.isFinite(all) || Math.abs(all) > 20000) throw new Error('wheel needs a number, for example 300 or -300');
    for (let left = all; left;) {
      const step = Math.sign(left) * Math.min(100, Math.abs(left));
      left -= step;
      await inTime(mouseEvent('mouseWheel', { deltaX: 0, deltaY: step }));
      await sleep(30);
    }
  },
  async key(words) {
    atMost(words, 1);
    const keys = keyList(words[0]);
    const down = [];
    try {
      for (const k of keys) {
        await keyDown(k);
        down.unshift(k);
      }
      await sleep(50);
    } finally {
      for (const k of down) await keyUp(k);
    }
    await sleep(20);
  },
  async hold(words) {
    atMost(words, 2);
    const keys = keyList(words[0]);
    const end = Date.now() + count(words[1] ?? '', 'the time in ms', 1, 600000);
    const down = [];
    try {
      for (const k of keys) {
        await keyDown(k);
        down.unshift(k);
      }
      await sleep(Math.min(500, end - Date.now()));
      while (Date.now() < end) { // a real keyboard repeats the last key
        await keyDown(keys.at(-1));
        await sleep(Math.min(35, end - Date.now()));
      }
    } finally {
      for (const k of down) await keyUp(k);
    }
    await sleep(20);
  },
  async keydown(words) { for (const k of keyList(words[0])) await keyDown(k); },
  async keyup(words) { for (const k of keyList(words[0])) await keyUp(k); },
  async type(words) {
    if (!words.length) throw new Error('type what?');
    await inTime(page.keyboard.type(words.join(' '), { delay: 25 }), 120000);
    await sleep(20);
  },
  async wait(words) {
    atMost(words, 1);
    await sleep(count(words[0] ?? '', 'the time in ms', 0, 600000));
  },
  async reload() {
    const stuck = crashed || await inTime(page.evaluate(() => 1), 3000).then(() => false, () => true);
    const url = page.url();
    if (!stuck) for (const k of [...keysHeld]) await keyUp(k).catch(() => {});
    keysHeld.clear();
    mouse.held = 0;
    mouse.drag = null;
    asking = null;
    await open(url.startsWith('chrome-error') ? settings.url : url, stuck);
    await settle();
  },
  async resize(words) {
    const size = /^(\d+)x(\d+)$/.exec(words[0] ?? '');
    if (!size || +size[1] < 100 || +size[2] < 100 || +size[1] > 7680 || +size[2] > 4320) throw new Error('resize needs a size like 1600x900');
    Object.assign(view, { width: +size[1], height: +size[2] });
    await inTime(page.setViewportSize({ ...view }));
    if (mouse.x >= view.width || mouse.y >= view.height) await inTime(moveNow(Math.min(mouse.x, view.width - 1), Math.min(mouse.y, view.height - 1)));
    await settle();
  },
};

const settle = () => Promise.race([
  page.evaluate(() => new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(() => r())); })).catch(() => {}),
  sleep(2000),
]).then(() => inTime(moveNow(mouse.x, mouse.y)));

// Splits a line into words like a shell does, and into commands at each ;
export function parseLine(text) {
  const commands = [[]];
  let word = null;
  let quote = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === quote) quote = '';
      else if (ch === '\\' && quote === '"' && i + 1 < text.length) word += text[++i];
      else word += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      word ??= '';
    } else if (ch === ';' || /\s/.test(ch)) {
      if (word !== null) commands.at(-1).push(word);
      word = null;
      if (ch === ';') commands.push([]);
    } else word = (word ?? '') + ch;
  }
  if (quote) throw new Error('a quote is not closed');
  if (word !== null) commands.at(-1).push(word);
  return commands.filter((c) => c.length);
}

async function execute(words, cwd, { quiet = false } = {}) {
  const [name, ...rest] = words;
  const text = words.map((w) => (/^[^\s"';]+$/.test(w) ? w : JSON.stringify(w))).join(' ');
  if (crashed && !['reload', 'console'].includes(name)) throw new Error('the page crashed; use reload');
  if (name === 'do') {
    const list = parseLine(rest.join(' '));
    if (!list.length) throw new Error('do needs commands: do "click 10 10; wait 200; shot"');
    if (list.some((c) => ['do', 'stop'].includes(c[0]))) throw new Error('do and stop cannot be used inside do');
    const said = [];
    for (const c of list) {
      const begin = Date.now();
      const answer = await execute(c, cwd, { quiet });
      log(`  ${c.join(' ')}  ${Date.now() - begin} ms`);
      if (answer !== 'ok') said.push(answer);
    }
    return said.join('\n') || 'ok';
  }
  if (name === 'shot') {
    atMost(rest, 1);
    const file = rest[0] ? path.resolve(cwd, /\.png$/i.test(rest[0]) ? rest[0] : `${rest[0]}.png`) : freeName('shots', '.png');
    await shot(file);
    return file;
  }
  if (name === 'cursor') {
    if (!['on', 'off'].includes(rest[0])) throw new Error('cursor on, or cursor off');
    pointerOn = rest[0] === 'on';
    return 'ok';
  }
  if (name === 'strip') return strip(rest, cwd);
  if (name === 'story') {
    await Promise.all(autoShots);
    return story(DIR, rest, cwd);
  }
  if (name === 'console') return notes.splice(0).join('\n') || 'nothing';
  if (name === 'eval') {
    if (!settings.lead) throw new Error('eval is only for a session started with --lead');
    const opt = options(rest, ['frame']);
    const frame = page.frames()[opt.frame ? count(opt.frame, '--frame', 0, 100) : 0];
    if (!frame) throw new Error(`there are ${page.frames().length} frames`);
    const value = await inTime(frame.evaluate(opt._.join(' '))).catch((e) => { throw new Error(e.message.replace(/^frame\.evaluate: /, '')); });
    return typeof value === 'string' ? value : JSON.stringify(value) ?? 'undefined';
  }
  if (!Object.hasOwn(COMMANDS, name)) throw new Error(`unknown command "${name}"; try: node player.mjs help`);
  const result = await COMMANDS[name](rest);
  if (!quiet) {
    if (autoShots.size > 2) await Promise.race(autoShots);
    autoShot(text, result?.path);
  }
  return 'ok';
}

let queue = Promise.resolve();
function command(words, cwd) {
  const job = queue.then(async () => {
    lastCommand = Date.now();
    wake();
    await Promise.all(autoShots);
    trail.length = 0;
    const begin = Date.now();
    const text = words.join(' ');
    let answer;
    try {
      answer = { out: await execute(words, cwd) };
    } catch (e) {
      answer = { err: String(e.message).split('\n')[0] };
    }
    log(`${text}  ${Date.now() - begin} ms  -> ${(answer.err ? `error: ${answer.err}` : answer.out).split('\n').slice(0, 4).join(' | ').slice(0, 400)}`);
    lastCommand = Date.now();
    return answer;
  });
  queue = job.catch(() => {});
  busy++;
  return job.finally(() => { busy--; });
}
let busy = 0;

// ---------------------------------------------------------------- quiet when idle

// Every process below this one: [pid, start time, processor ticks used]
function family() {
  const all = new Map();
  for (const pid of fs.readdirSync('/proc').filter((n) => /^\d+$/.test(n))) {
    try {
      const stat = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');
      const f = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
      all.set(+pid, { parent: +f[1], start: f[19], ticks: +f[11] + +f[12] });
    } catch { /* gone */ }
  }
  const mine = [];
  for (const [pid, p] of all) {
    for (let up = p.parent; up > 1; up = all.get(up)?.parent ?? 0) {
      if (up === process.pid) {
        mine.push([pid, p.start, p.ticks]);
        break;
      }
    }
  }
  return mine;
}

// Those of the listed processes that still run (a zombie does not, and a reused pid has another start time).
const living = (list) => list.filter(([pid, start]) => {
  try {
    const stat = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');
    const f = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
    return f[19] === start && f[0] !== 'Z';
  } catch {
    return false;
  }
});

let napping = [];
let load = null; // share of one processor core used while nobody plays, in percent
let measured = null;
let told = false;
function signal(list, name) {
  for (const [pid] of list) try { process.kill(pid, name); } catch { /* gone */ }
}
function wake() {
  if (!napping.length) return;
  signal(napping, 'SIGCONT');
  napping = [];
}
const beat = setInterval(() => {
  if (stopping || busy) { measured = null; return; }
  const idle = Date.now() - lastCommand;
  if (idle > LIFE_MS) {
    log(`no command for ${Math.round(idle / 60000)} minutes: the session ends`);
    shutdown();
    return;
  }
  if (napping.length) return;
  const people = family();
  const ticks = people.reduce((sum, p) => sum + p[2], 0);
  if (measured && idle > 2500) {
    load = Math.max(0, Math.round((ticks - measured.ticks) / ((Date.now() - measured.time) / 1000))); // 100 ticks a second
    if (load > 15 && !told) {
      told = true;
      log(`note: the page keeps drawing while nothing happens: ${load}% of a processor core`);
    }
    if (settings.nap && idle > settings.nap * 1000 && load > 15) {
      napping = people;
      saveState();
      signal(napping, 'SIGSTOP');
      log('nap: the browser is paused until the next command');
    }
  }
  measured = { time: Date.now(), ticks };
}, Math.min(2000, LIFE_MS / 4));
beat.unref();

// ---------------------------------------------------------------- life and end

const token = crypto.randomBytes(16).toString('hex');
let port = 0;
function saveState() {
  const text = JSON.stringify({ pid: process.pid, port, token, ready: true, url: settings.url, browser: family().map(([pid, start]) => [pid, start]) });
  fs.writeFileSync(at('state.json.new'), text, { mode: 0o600 });
  fs.renameSync(at('state.json.new'), at('state.json'));
}

async function shutdown() {
  if (stopping) return stopping;
  stopping = (async () => {
    wake();
    const people = family();
    await Promise.race([Promise.all(autoShots), sleep(1500)]);
    await Promise.race([context.close().catch(() => {}), sleep(6000)]);
    for (let i = 0; i < 40 && living(people).length; i++) await sleep(25);
    signal(living(people), 'SIGKILL');
    log('stop');
    fs.rmSync(at('state.json'), { force: true });
    setTimeout(() => process.exit(0), 30);
  })();
  return stopping;
}
for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(s, shutdown);
context.on('close', () => { if (!stopping) { log('the browser ended by itself'); shutdown(); } });
process.on('unhandledRejection', (e) => { if (!stopping) console.error(e); });

log(`start ${settings.url} ${view.width}x${view.height} scale ${settings.scale}${settings.lead ? ' lead' : ''}`);
try {
  await open(settings.url);
} catch (e) {
  console.error(e.message);
  await shutdown();
  await sleep(1000);
}
await settle();
autoShot('start');
await Promise.all(autoShots);
lastCommand = Date.now();

const server = http.createServer((request, response) => {
  let body = '';
  request.setEncoding('utf8');
  request.on('data', (d) => { body += d; });
  request.on('end', async () => {
    const reply = (value) => response.end(JSON.stringify(value));
    if (request.headers['x-token'] !== token) {
      response.statusCode = 403;
      return reply({ err: 'no' });
    }
    const { words, cwd } = JSON.parse(body);
    if (words[0] === 'stop') return shutdown().then(() => reply({ out: 'ok' }));
    if (words[0] === 'about') {
      const idle = Math.round((Date.now() - lastCommand) / 1000);
      return reply({ out: `idle ${idle} s  ${napping.length ? 'napping' : 'awake'}${load === null ? '' : `  idle load ${load}%`}` });
    }
    if (stopping) return reply({ err: 'the session is ending' });
    return reply(await command(words, cwd));
  });
});
server.listen(0, '127.0.0.1', () => {
  ({ port } = server.address());
  saveState();
});
