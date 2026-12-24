/** Orders in plain words for somebody who plays through tools/play.mjs: what a hand does with mouse and keyboard, and nothing else. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { joinPictures } from './sheet.mjs';

/** Radians for each pixel of the mouse, as in src/game/input/look.ts. */
const PER_PIXEL = 0.0021;
/** The view turns no faster than so many degrees in a second. */
const FASTEST = 240;
const WAYS = { ahead: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD' };
const KEYS = { space: 'Space', tab: 'Tab', enter: 'Enter', escape: 'Escape', shift: 'ShiftLeft', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', plus: 'Equal', minus: 'Minus', backspace: 'Backspace' };

export const HELP = `Orders, one after the other, with ; between them. Seconds are seconds of the game.
  shot [name]                       a picture of what one sees now
  film <name> <pictures> <every> ( … )
                                    does what is in the brackets and takes a picture every so many seconds, on one sheet
  wait <seconds>
  look <right> [<up>]               turns the view, in degrees; negative is left and down
  walk ahead|back|left|right <seconds>          run ahead <seconds>
  click [right]                     hold left|right <seconds>          wheel <notches>          up is positive
  key <name> [<seconds>]            e q v f c tab space enter escape shift up down 1 … 0
  point <x> <y>                     brings the cursor there, in pixels of the picture (in menus, or without a caught mouse)
  press <x> <y>                     the same, and clicks
  drag <x> <y> <x> <y>              with the left button held
  type <text>
  sounds                            what was to be heard since the last time you asked
  size <width> <height>             of the window
  reload                            as F5 does
  complaints                        what the browser has to complain about`;

/** The orders in a text; those in brackets belong to the one before them. */
export function readOrders(text) {
  const words = text.replace(/[();\n]/g, (sign) => ` ${sign === '\n' ? ';' : sign} `).split(/\s+/).filter(Boolean);
  const read = (isInside) => {
    const orders = [];
    let order = [];
    const finish = () => {
      if (order.length > 0) orders.push(order);
      order = [];
    };
    for (let word = words.shift(); word !== undefined; word = words.shift()) {
      if (word === ';') finish();
      else if (word === '(') order.push(read(true));
      else if (word === ')') {
        if (!isInside) throw new Error('there is a ) without a (');
        finish();
        return orders;
      } else order.push(word);
    }
    if (isInside) throw new Error('a ( is never closed');
    finish();
    return orders;
  };
  return read(false);
}

const number = (word, what) => {
  const value = Number(word);
  if (word === undefined || Number.isNaN(value)) throw new Error(`${what} has to be a number, not "${word ?? 'nothing'}"`);
  return value;
};

export function codeOf(name = '') {
  const low = name.toLowerCase();
  if (KEYS[low]) return KEYS[low];
  if (/^[a-z]$/.test(low)) return `Key${low.toUpperCase()}`;
  if (/^\d$/.test(low)) return `Digit${low}`;
  throw new Error(`there is no key "${name}"`);
}

/** `folder` is for the pictures. Returns `play(text)`, which answers with lines. */
export function createPlayer(hand, folder) {
  const { page } = hand;
  mkdirSync(folder, { recursive: true });
  let shots = 0;
  let played = 0;
  let heard = 0;
  /** Takes a picture whenever `every` seconds have passed. */
  let film = null;

  const picture = async () => {
    await page.evaluate(async () => {
      window.isDrawing = true;
      await window.__sc.advance(0);
      window.isDrawing = false;
    });
    return page.screenshot();
  };
  const snap = async () => film.pictures.push({ image: await picture(), label: `${film.passed.toFixed(2)} s` });

  /** All time goes through here. */
  async function pass(seconds) {
    let left = seconds;
    while (left > 1e-6) {
      const part = film && film.pictures.length < film.count ? Math.min(left, film.next - film.passed) : left;
      await hand.step(Math.max(1, Math.round(part * 60)));
      left -= part;
      played += part;
      if (!film) continue;
      film.passed += part;
      if (film.pictures.length < film.count && film.passed >= film.next - 1e-6) {
        await snap();
        film.next += film.every;
      }
    }
  }
  const mode = async () => (await hand.now()).mode;

  const ORDERS = {
    async shot([name]) {
      const file = join(folder, `${String(++shots).padStart(3, '0')}${name ? `-${name.replace(/[^\w-]/g, '')}` : ''}.png`);
      writeFileSync(file, film ? await picture() : await hand.drawing(picture));
      return `picture: ${file}`;
    },
    async film([name, pictures, every, orders]) {
      if (!Array.isArray(orders)) throw new Error('film <name> <pictures> <every> ( … )');
      if (film) throw new Error('a film in a film');
      return hand.drawing(async () => {
        film = { count: Math.min(40, number(pictures, 'the number of pictures')), every: Math.max(1 / 60, number(every, 'the time between them')), passed: 0, next: 0, pictures: [] };
        try {
          await snap();
          film.next = film.every;
          const said = await run(orders);
          if (film.pictures.length < film.count) await pass((film.count - film.pictures.length) * film.every);
          const file = join(folder, `${String(++shots).padStart(3, '0')}-${name.replace(/[^\w-]/g, '')}.png`);
          writeFileSync(file, await joinPictures(page.context(), film.pictures, { width: hand.width, height: hand.height }));
          return [...said, `film: ${file}`];
        } finally {
          film = null;
        }
      });
    },
    wait: ([seconds]) => pass(number(seconds, 'seconds')),
    async look([right = '0', up = '0']) {
      const [across, along] = [number(right, 'degrees to the right'), number(up, 'degrees up')];
      const parts = Math.max(1, Math.ceil((Math.hypot(across, along) / FASTEST) * 30));
      const pixels = (degrees) => (degrees * Math.PI) / 180 / PER_PIXEL / parts;
      if ((await mode()) !== 'locked') {
        const [x, y] = [hand.width / 2, hand.height / 2];
        const reach = (degrees, size) => Math.max(-size / 2 + 20, Math.min(size / 2 - 20, (degrees * Math.PI) / 180 / 0.0034));
        await hand.moveTo(x, y);
        await page.mouse.down({ button: 'right' });
        await pass(1 / 60);
        const steps = 12;
        for (let i = 1; i <= steps; i++) {
          await hand.moveTo(x + (reach(across, hand.width) * i) / steps, y - (reach(along, hand.height) * i) / steps);
          await pass(1 / 60);
        }
        await page.mouse.up({ button: 'right' });
        await pass(1 / 60);
        return;
      }
      for (let i = 0; i < parts; i++) {
        await hand.push(pixels(across), -pixels(along));
        await pass(1 / 30);
      }
    },
    async walk([way = 'ahead', seconds]) {
      if (!WAYS[way]) throw new Error(`walk ahead, back, left or right, not ${way}`);
      await page.keyboard.down(WAYS[way]);
      await pass(number(seconds, 'seconds'));
      await page.keyboard.up(WAYS[way]);
      await pass(0.1);
    },
    async run(words) {
      await page.keyboard.down('ShiftLeft');
      await ORDERS.walk(words);
      await page.keyboard.up('ShiftLeft');
    },
    click: ([button = 'left']) => ORDERS.hold([button, '0.06']),
    async hold([button, seconds]) {
      if (button !== 'left' && button !== 'right') throw new Error(`the mouse has a left and a right button, not "${button}"`);
      await page.mouse.down({ button });
      await pass(number(seconds, 'seconds'));
      await page.mouse.up({ button });
      await pass(1 / 60);
    },
    async wheel([notches]) {
      const all = Math.round(number(notches, 'notches'));
      for (let i = 0; i < Math.abs(all); i++) {
        await page.mouse.wheel(0, -100 * Math.sign(all));
        await hand.arrive();
        await pass(1 / 12);
      }
    },
    async key([name, seconds = '0.06']) {
      const code = codeOf(name);
      await page.keyboard.down(code);
      await pass(number(seconds, 'seconds'));
      await page.keyboard.up(code);
      await pass(1 / 60);
    },
    async point([x, y]) {
      await hand.moveTo(number(x, 'x'), number(y, 'y'));
      await pass(1 / 30);
    },
    async press([x, y]) {
      await ORDERS.point([x, y]);
      await ORDERS.click([]);
    },
    async drag([x, y, toX, toY]) {
      await ORDERS.point([x, y]);
      await page.mouse.down();
      await pass(1 / 60);
      const [from, to] = [[number(x, 'x'), number(y, 'y')], [number(toX, 'x'), number(toY, 'y')]];
      for (let i = 1; i <= 15; i++) {
        await hand.moveTo(from[0] + ((to[0] - from[0]) * i) / 15, from[1] + ((to[1] - from[1]) * i) / 15);
        await pass(1 / 60);
      }
      await page.mouse.up();
      await pass(1 / 60);
    },
    async type(words) {
      for (const letter of words.join(' ')) {
        await page.keyboard.type(letter);
        await pass(0.08);
      }
    },
    async sounds() {
      const { all, tick } = await page.evaluate(() => ({ all: window.__sc.sounds(), tick: window.__sc.state()?.tick ?? 0 }));
      const since = all.filter(({ time }) => time > heard);
      heard = all.at(-1)?.time ?? heard;
      // The clock of the sounds runs on while a picture is being drawn; what counts for the one who plays is the time of the game.
      const at = (sound) => Math.max(0, played - (tick - sound.tick) / 10);
      const audible = since.filter(({ not }) => not === '');
      const side = (pan) => (Math.abs(pan) < 0.15 ? 'in front' : pan < 0 ? 'left' : 'right');
      return audible.length === 0 ? 'silence' : audible.map(({ id, db, pan, why, ...sound }) => `${at(sound).toFixed(1).padStart(7)} s  ${id.padEnd(22)} ${db.toFixed(0).padStart(4)} dB  ${side(pan).padEnd(8)}  ${why}`);
    },
    async size([width, height]) {
      await hand.resize(number(width, 'the width'), number(height, 'the height'));
      await pass(0.1);
    },
    async reload() {
      await hand.drawing(() => hand.reload());
      heard = 0;
    },
    async complaints() {
      const all = [...new Set([...hand.problems, ...(await hand.errors())])];
      return all.length === 0 ? 'none' : all;
    },
  };

  async function run(orders) {
    const lines = [];
    for (const [name, ...rest] of orders) {
      if (!ORDERS[name]) throw new Error(`there is no order "${name}"; see: node tools/play.mjs help`);
      const said = await ORDERS[name](rest);
      if (said) lines.push(...[said].flat());
    }
    return lines;
  }

  return {
    async play(text) {
      const lines = await run(readOrders(text));
      return [...lines, `(${Math.floor(played / 60)} min ${Math.round(played % 60)} s played; the mouse ${(await mode()) === 'locked' ? 'is caught by the game' : `is a cursor at ${Math.round(hand.cursor.x)}, ${Math.round(hand.cursor.y)}`})`];
    },
  };
}
