/**
 * The hands of a play script. Every input is a real event of the browser, and after each one the
 * game lives exactly one frame. So a slow machine plays the same game as a fast one.
 *
 * Frames are only drawn where a picture is taken, unless the script asks for all of them.
 */
import { join } from 'node:path';

const FRAME = 1 / 60;
const BUTTONS = new Set(['left', 'middle', 'right']);

export class ExpectError extends Error {}

/** Hands start slowly and arrive slowly. */
const ease = (t) => t * t * (3 - 2 * t);
const framesIn = (seconds) => Math.max(1, Math.round(seconds / FRAME));

export function makePlayer(session, { out, options }) {
  const { page } = session;
  const middle = { x: session.size[0] / 2, y: session.size[1] / 2 };
  let hand = middle;
  let checks = 0;
  let played = 0;

  async function frame(n = 1, dt = FRAME) {
    played += n * dt;
    await session.gan('live', dt, n);
  }

  async function put(x, y) {
    hand = { x, y };
    await page.mouse.move(x, y);
  }

  async function find(name) {
    const point = await session.gan('hit', name);
    if (point === null) throw new Error(`"${name}" is not on the screen, or nothing has this name`);
    return point;
  }

  /** A place is a name, [x, y] or { x, y }. Names are looked up every time, since things move. */
  async function place(target) {
    if (typeof target === 'string') return find(target);
    const [x, y] = Array.isArray(target) ? target : [target?.x, target?.y];
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`Not a place: ${JSON.stringify(target)}`);
    return { x, y };
  }

  async function glide(target, seconds) {
    const frames = framesIn(seconds);
    for (let i = 0; i < frames; i++) {
      const goal = await place(target);
      const share = (ease((i + 1) / frames) - ease(i / frames)) / (1 - ease(i / frames));
      await put(hand.x + (goal.x - hand.x) * share, hand.y + (goal.y - hand.y) * share);
      await frame();
    }
  }

  /** Where a picture would have been taken. */
  const passes = (name) => console.log(`no picture of ${name}, ${played.toFixed(1)} s into the game`);

  const helpers = {
    page,
    options,

    /** moveTo('bolt', 0.4), moveTo(300, 200, 0.4) or moveTo([300, 200], 0.4) */
    async moveTo(target, ...rest) {
      const [goal, seconds = 0.3] = typeof target === 'number' ? [[target, rest[0]], rest[1]] : [target, rest[0]];
      await glide(goal, seconds);
    },

    /** Moves by a distance. The one to use while the pointer is locked, where places mean nothing. */
    async moveBy(dx, dy, seconds = 0.3) {
      await glide([hand.x + dx, hand.y + dy], seconds);
    },

    /** Presses a mouse button ('left', 'middle', 'right') or a key ('KeyW', 'Space') and holds it. */
    async press(what = 'left') {
      if (BUTTONS.has(what)) await page.mouse.down({ button: what });
      else await page.keyboard.down(what);
      await frame();
    },

    async release(what = 'left') {
      if (BUTTONS.has(what)) await page.mouse.up({ button: what });
      else await page.keyboard.up(what);
      await frame();
    },

    async click(target, { button = 'left', seconds = 0.08 } = {}) {
      if (target !== undefined) await helpers.moveTo(target);
      await helpers.press(button);
      await helpers.step(seconds);
      await helpers.release(button);
    },

    async key(code, seconds = 0.08) {
      await helpers.press(code);
      await helpers.step(seconds);
      await helpers.release(code);
    },

    /** Through all points at an even pace, with the button held from the first to the last. */
    async drag(points, seconds = 0.5, { button = 'left' } = {}) {
      if (points.length < 2) throw new Error('drag needs two points at least');
      const path = [];
      for (const point of points) path.push(await place(point));
      const lengths = path.slice(1).map(({ x, y }, i) => Math.hypot(x - path[i].x, y - path[i].y));
      const total = lengths.reduce((sum, length) => sum + length, 0);
      await helpers.moveTo(path[0]);
      await helpers.press(button);
      const frames = framesIn(seconds);
      for (let i = 1; i <= frames; i++) {
        let along = (total * i) / frames;
        let leg = 0;
        while (leg < lengths.length - 1 && along > lengths[leg]) along -= lengths[leg++];
        const share = lengths[leg] > 0 ? Math.min(1, along / lengths[leg]) : 1;
        const [from, to] = [path[leg], path[leg + 1]];
        await put(from.x + (to.x - from.x) * share, from.y + (to.y - from.y) * share);
        await frame();
      }
      await helpers.release(button);
    },

    /** One notch of a common mouse is 100. */
    async wheel(dy, dx = 0) {
      // Unlike the others, this one comes back before the page has heard of it.
      const heard = await page.evaluateHandle(() => ({
        done: new Promise((done) => window.addEventListener('wheel', () => done(), { capture: true, once: true, passive: true })),
      }));
      await page.mouse.wheel(dx, dy);
      await heard.evaluate(({ done }) => done);
      await heard.dispose();
      await frame();
    },

    /** Lets time pass with still hands. */
    async step(seconds) {
      await frame(framesIn(seconds));
    },

    /** Lets the game run on the real clock, for things that have to be true at real speed. */
    async real(seconds) {
      await session.setDrawing(true);
      await session.gan('real');
      await page.waitForTimeout(seconds * 1000);
      await frame(1, 0);
      await session.setDrawing(options.drawAll);
    },

    /** Takes the pointer out of the lock, as Escape does for a player. */
    async loseLock() {
      await page.evaluate(() => new Promise((done) => {
        if (document.pointerLockElement === null) return done();
        document.addEventListener('pointerlockchange', () => done(), { once: true });
        document.exitPointerLock();
      }));
      await frame();
    },

    async shot(name) {
      if (options.blind) return passes(name);
      const file = join(out, `${name}.png`);
      await session.picture(file);
      console.log(file);
    },

    /** `n` pictures with `dt` seconds between them, and all of them on `<name>.png`. */
    async strip(name, n, dt = 1 / 12) {
      if (options.blind) {
        passes(name);
        for (let i = 1; i < n; i++) await frame(framesIn(dt), dt / framesIn(dt));
        return;
      }
      const { contactSheet } = await import('./sheet.mjs');
      const pictures = [];
      for (let i = 0; i < n; i++) {
        if (i > 0) await frame(framesIn(dt), dt / framesIn(dt));
        const file = join(out, `${name}-${String(i).padStart(3, '0')}.png`);
        await session.picture(file);
        pictures.push({ file, label: `#${i}  ${(await session.gan('time')).toFixed(3)} s` });
      }
      const sheet = join(out, `${name}.png`);
      await contactSheet(pictures, { out: sheet, size: session.size.map((side) => Math.round(side * options.scale)) });
      console.log(sheet);
    },

    state: () => session.gan('state'),
    text: () => session.gan('text'),
    /** Any other function of `window.__gan`: gan('cam', 'side'). The world stands still until another quality is there, and so does the play. */
    gan: async (name, ...args) => {
      const answer = await session.gan(name, ...args);
      if (name === 'quality') await session.settled();
      return answer;
    },
    /** JavaScript in the page, as text. */
    run: (code) => session.run(code),
    log: (...things) => console.log(...things),

    expect(condition, message) {
      checks++;
      if (!condition) throw new ExpectError(`expected: ${message}`);
    },

    /** Loads the page again. What it saved is still there; time and pointer start afresh. */
    async reload() {
      await session.reload();
      await begin();
    },
  };

  /** A known start: the pointer in the middle and one frame drawn. */
  async function begin() {
    await session.setDrawing(options.drawAll);
    await put(middle.x, middle.y);
    await frame(1, 0);
  }

  return { helpers, begin, checks: () => checks, played: () => played, at: () => hand };
}
