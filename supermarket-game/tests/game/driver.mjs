/**
 * Plays the game like a person: with the mouse and the keyboard of a real browser, never with commands. The game must
 * be opened with ?test=1, so time only passes when the driver lets it.
 *
 *   const hand = await sitDown({ preset: 'slice', lock: 'refused' });
 *   await hand.walkTo(3.2, -2);
 *   await hand.pointAt(2.5, 0.65, -2.2);
 *   await hand.press('left', 0.5);
 *   await hand.close();
 */
import { openGame } from '../../tools/lib/browser.mjs';

export const FPS = 60;
/** Pixels, somewhat more than src/game/input/drag.ts needs to see a drag in it. */
const SHORTEST = 8;
/** Radians for each pixel, as in src/game/input/look.ts. */
const PER_PIXEL = 0.0021;
const PER_DRAGGED = 0.0034;
const BUTTONS = { left: 'left', right: 'right', middle: 'middle' };

/** Radians. Whoever has the place so far to one side has walked past it: they stop and turn round, and do not go in a ring about it. */
const MISSED = 0.9;
/** Seconds without getting nearer after which somebody stands on the place, and one leaves it at that. */
const TAKEN = 4;

const turnBetween = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/**
 * `lock`: what this browser says to the pointer lock.
 *   'acted'    yes, and the page plays it: the same events, but the mouse is not really caught
 *   'browser'  yes, by the browser itself. Without a window it answers its own events for ever and falls behind after
 *              some dozens of movements, so this is for short tests
 *   'refused'  no: the cursor is the aim
 * `blind`: without a picture, which is much faster. `sharpness`: pixels of the picture for each of the page.
 * The mouse is in the middle of the picture at the beginning and has been clicked once, as every game begins.
 * `title`: no situation but the game itself, with its title and the shops this browser has kept. Leave out the click then.
 * `built`: a folder with a finished page instead of the present source.
 */
export async function sitDown({ preset = 'slice', lock = 'acted', blind = true, width = 1280, height = 720, sharpness = 1, seed = 1, click = true, title = false, built } = {}) {
  const game = await openGame({ query: { test: 1, seed, ...(title ? { keep: 1, title: 1 } : { preset }), ...(blind && { blind: 1 }) }, width, height, sharpness, built });
  const { page, problems } = game;
  await page.evaluate(prepare, lock);
  let [x, y] = [width / 2, height / 2];
  let pictures = 0;

  /** Browsers hand on movements of the mouse together with their next picture. */
  const arrive = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const goThere = async (nextX, nextY) => {
    [x, y] = [nextX, nextY];
    await page.evaluate((at) => (window.mouseIs = at), { x, y });
    // A mouse that is caught has no edges: the page hears of the way, not of the place.
    await page.mouse.move(within(x, width), within(y, height));
    await arrive();
  };
  const moveTo = (nextX, nextY) => goThere(Math.min(width - 1, Math.max(1, nextX)), Math.min(height - 1, Math.max(1, nextY)));

  /** Moves a mouse that belongs to the game, no faster than a hand. */
  async function push(right, down) {
    const parts = Math.max(1, Math.ceil(Math.hypot(right, down) / 200));
    for (let i = 0; i < parts; i++) await goThere(Math.round(x + right / parts), Math.round(y + down / parts));
  }

  const hand = {
    page, problems,
    get width() {
      return width;
    },
    get height() {
      return height;
    },
    /** Somebody pulls at the corner of the window. */
    async resize(nextWidth, nextHeight) {
      [width, height] = [nextWidth, nextHeight];
      await page.setViewportSize({ width, height });
      await hand.step(2);
    },
    /** Seconds of the game that have passed. */
    get passed() {
      return pictures / FPS;
    },
    now: () => page.evaluate(() => __sc.player.now()),
    aim: () => page.evaluate(() => __sc.player.aim()),
    /** Lets so many pictures pass. */
    step(count = 1) {
      pictures += count;
      return page.evaluate((n) => __sc.advance(n / 60, { fps: 60 }), count);
    },
    /** The same, and where the player was in each of them. */
    record(seconds) {
      const count = Math.round(seconds * FPS);
      pictures += count;
      return page.evaluate(async (n) => {
        const path = [];
        for (let i = 0; i < n; i++) {
          await __sc.advance(1 / 60, { fps: 60 });
          path.push(__sc.player.now());
        }
        return path;
      }, count);
    },
    down: (key) => page.keyboard.down(key),
    up: (key) => page.keyboard.up(key),
    async key(key, seconds = 0.05) {
      await page.keyboard.down(key);
      const path = await hand.record(seconds);
      await page.keyboard.up(key);
      await hand.step();
      return path;
    },
    /** Holds a mouse button. */
    async press(button = 'left', seconds = 0.05) {
      await page.mouse.down({ button: BUTTONS[button] });
      const path = await hand.record(seconds);
      await page.mouse.up({ button: BUTTONS[button] });
      await hand.step();
      return path;
    },
    async wheel(notches) {
      for (let i = 0; i < Math.abs(notches); i++) await page.mouse.wheel(0, -100 * Math.sign(notches));
      await arrive();
      await hand.step();
    },
    moveTo, push, arrive,
    get cursor() {
      return { x, y };
    },

    /** Turns the view with the mouse, or, without the lock, by dragging with the right button. */
    async face(heading, pitch = 0) {
      for (let round = 0; round < 12; round++) {
        const now = await hand.now();
        const [right, down] = [-turnBetween(now.heading, heading), now.pitch - pitch];
        if (Math.abs(right) + Math.abs(down) < 0.004) return;
        if (now.mode === 'locked') {
          await push(right / PER_PIXEL, down / PER_PIXEL);
        } else {
          // So short a way would not turn the view: it is a click, and puts down what one carries.
          if ((Math.abs(right) + Math.abs(down)) / PER_DRAGGED < SHORTEST) return;
          await moveTo(width / 2, height / 2);
          await page.mouse.down({ button: 'right' });
          await hand.step();
          const limit = (value, most) => Math.max(-most, Math.min(most, value));
          await moveTo(x + limit(right / PER_DRAGGED, width / 2 - 20), y + limit(down / PER_DRAGGED, height / 2 - 20));
          await hand.step();
          await page.mouse.up({ button: 'right' });
        }
        await hand.step();
      }
    },
    async lookAt(px, py, pz) {
      const { eye } = await hand.now();
      await hand.face(Math.atan2(px - eye.x, pz - eye.z), Math.atan2(py - eye.y, Math.hypot(px - eye.x, pz - eye.z)));
    },
    /** Points at a place in the world: the view goes there with the lock, the cursor without it. */
    async pointAt(px, py, pz) {
      if ((await hand.now()).mode === 'locked') {
        await hand.lookAt(px, py, pz);
        return;
      }
      for (let round = 0; round < 3; round++) {
        const at = project(await hand.now(), { x: px, y: py, z: pz }, width, height);
        // Outside the calm middle of the picture the view would turn; a person turns it first.
        if (!at || Math.abs(at.x / width - 0.5) > 0.3 || Math.abs(at.y / height - 0.5) > 0.32) {
          await hand.lookAt(px, py, pz);
          continue;
        }
        await moveTo(at.x, at.y);
        await hand.step();
        return;
      }
    },
    /** Without the lock: moves nothing but the cursor there, however far out in the picture that is, and after it if the view turns meanwhile. */
    async cursorTo(place) {
      for (let round = 0; round < 4; round++) {
        const at = project(await hand.now(), place, width, height);
        if (!at) return;
        if (round > 0 && Math.hypot(at.x - x, at.y - y) < 2) return;
        await moveTo(at.x, at.y);
        await hand.step(2);
      }
    },
    /** Walks there in a straight line, steering with the view. Returns the path. */
    async walkTo(tx, tz, { near = 0.12, seconds = 12, hurry = false } = {}) {
      const path = [];
      if (hurry) await page.keyboard.down('ShiftLeft');
      const { x: fromX, z: fromZ } = await hand.now();
      await hand.face(Math.atan2(tx - fromX, tz - fromZ), 0);
      await page.keyboard.down('KeyW');
      let [nearest, since] = [Infinity, hand.passed];
      for (let i = 0; i < seconds * 6; i++) {
        const now = await hand.now();
        const far = Math.hypot(tx - now.x, tz - now.z);
        if (far < nearest - 0.05) [nearest, since] = [far, hand.passed];
        if (far < near || hand.passed - since > TAKEN) break;
        const ahead = Math.atan2(tx - now.x, tz - now.z);
        if (Math.abs(turnBetween(now.heading, ahead)) > MISSED) {
          await page.keyboard.up('KeyW');
          await hand.face(ahead, 0);
          await page.keyboard.down('KeyW');
        } else if (far > 0.5) await steer(ahead, now);
        path.push(...(await hand.record(Math.min(0.15, Math.max(1 / FPS, (far - near * 0.6) / 4)))));
      }
      await page.keyboard.up('KeyW');
      if (hurry) await page.keyboard.up('ShiftLeft');
      path.push(...(await hand.record(0.25)));
      return path;
    },
    /** A picture as one sees it now. Between two of them nothing is drawn: that would take most of the time. */
    async shot(file) {
      await page.evaluate(async () => {
        window.isDrawing = true;
        await __sc.advance(0);
        window.isDrawing = false;
      });
      return page.screenshot(file ? { path: file } : {});
    },
    errors: () => page.evaluate(() => __sc.errors()),
    /** The browser loads the page again. What it has kept is still there. */
    async reload() {
      await page.reload();
      await page.waitForFunction(() => window.__sc);
      await page.evaluate(() => window.__sc.ready);
      await page.evaluate(prepare, lock);
      await moveTo(width / 2, height / 2);
      await hand.step();
    },
    close: game.close,
    /** For one that stays open for hours: gives the render slot back, and draws only inside `drawing(work)`. */
    rest: game.rest,
    drawing: game.drawing,
  };

  async function steer(heading, now) {
    const right = -turnBetween(now.heading, heading);
    if (Math.abs(right) < 0.02) return;
    if (now.mode === 'locked') {
      await push(right / PER_PIXEL, 0);
    } else {
      const key = right > 0 ? 'ArrowRight' : 'ArrowLeft';
      await page.keyboard.down(key);
      await hand.step(Math.max(1, Math.round((Math.abs(right) / 2.1) * FPS)));
      await page.keyboard.up(key);
    }
  }

  await goThere(x, y);
  if (click) {
    await page.mouse.click(x, y);
    // Without the lock the browser first has to say so.
    for (let i = 0; i < 100 && (await hand.now()).mode === 'waiting'; i++) await arrive();
  }
  await arrive();
  await hand.step();
  return hand;
}

const within = (value, size) => (value >= 0 && value < size ? value : ((value % size) + size) % size);

/** Where a point of the world is in the picture. */
function project({ heading, pitch, eye, field }, point, width, height) {
  const [dx, dy, dz] = [point.x - eye.x, point.y - eye.y, point.z - eye.z];
  const flat = dx * Math.sin(heading) + dz * Math.cos(heading);
  const right = -dx * Math.cos(heading) + dz * Math.sin(heading);
  const ahead = flat * Math.cos(pitch) + dy * Math.sin(pitch);
  const up = dy * Math.cos(pitch) - flat * Math.sin(pitch);
  if (ahead < 0.1) return null;
  const high = Math.tan((field * Math.PI) / 360);
  return { x: (0.5 + (right / ahead / high / (width / height)) * 0.5) * width, y: (0.5 - (up / ahead / high) * 0.5) * height };
}

/**
 * Runs in the page. How far the mouse has moved is put right before the game hears of it, from the way the driver has
 * really moved it: a browser without a window tells nonsense there while the mouse is caught. Everything else about the
 * events is real. So a script moves the mouse through the driver, never through the page itself.
 */
function prepare(lock) {
  if (lock === 'refused') {
    Element.prototype.requestPointerLock = () => Promise.reject(new DOMException('Not on this page', 'NotSupportedError'));
  }
  if (lock === 'acted') {
    let holder = null;
    const change = (next) => new Promise((resolve) => {
      setTimeout(() => {
        holder = next;
        document.dispatchEvent(new Event('pointerlockchange'));
        resolve();
      });
    });
    Object.defineProperty(document, 'pointerLockElement', { get: () => holder });
    document.exitPointerLock = () => void change(null);
    Element.prototype.requestPointerLock = function () {
      return change(this);
    };
  }
  // Light and mirrors are drawn into small pictures of their own, once, when something changes: they are never left out.
  // Nor are the smaller versions of a texture: labels and price tags are put there once, in a picture nobody may look at.
  const isAside = (gl) => {
    const [, , width, height] = gl.getParameter(gl.VIEWPORT);
    return width !== gl.canvas.width || height !== gl.canvas.height;
  };
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements',
    'clear', 'clearBufferfv', 'clearBufferfi', 'blitFramebuffer', 'invalidateFramebuffer']) {
    const draw = WebGL2RenderingContext.prototype[name];
    WebGL2RenderingContext.prototype[name] = function (...given) {
      if (window.isDrawing || isAside(this)) draw.apply(this, given);
    };
  }
  let last = window.mouseIs ?? { x: 0, y: 0 };
  window.addEventListener('mousemove', (event) => {
    const now = window.mouseIs ?? last;
    if (document.pointerLockElement) {
      Object.defineProperties(event, { movementX: { value: now.x - last.x }, movementY: { value: now.y - last.y } });
    }
    last = now;
  }, { capture: true });
}
