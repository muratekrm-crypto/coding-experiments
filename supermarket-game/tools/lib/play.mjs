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
  where                             where one stands, and what one points at
  cartons                           where the full ones are, for go and see
  go <x> <z>                        walks there, straight, in metres of the plan (src/data/specs/rooms.json)
  see <x> <y> <z>                   looks there, and points at it
  click [right]                     hold left|right <seconds>          wheel <notches>          up is positive
  key <name> [<seconds>]            e q v f c tab space enter escape shift up down 1 … 0
  point <x> <y>                     brings the cursor there, in pixels of the picture (in menus, or without a caught mouse)
  press <x> <y>                     the same, and clicks
  drag <x> <y> <x> <y>              with the left button held
  type <text>
  sounds                            what was to be heard since the last time you asked, and which songs were played
  size <width> <height>             of the window
  reload                            as F5 does
  customer cash|card|exact [<things>]
                                    somebody stands at the counter with their basket at once, so that one need not wait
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
  /** Seconds that went by faster than the hand counts them. */
  let quickly = 0;
  const played = () => hand.passed + quickly;
  let heard = 0;
  let sung = 0;
  /** Takes a picture whenever `every` seconds have passed. */
  let film = null;
  let customers = 0;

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
      if (!film) continue;
      film.passed += part;
      if (film.pictures.length < film.count && film.passed >= film.next - 1e-6) {
        await snap();
        film.next += film.every;
      }
    }
    await page.evaluate(leaves, 20);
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
    async wait([asked]) {
      const seconds = number(asked, 'seconds');
      if (film || seconds < 3) return pass(seconds);
      // Nobody touches anything: with a third of the pictures the same happens in a third of the time.
      const quick = Math.floor(seconds) - 1;
      await page.evaluate((time) => window.__sc.advance(time, { fps: 20 }), quick);
      quickly += quick;
      return pass(seconds - quick);
    },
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
    async where() {
      const { x, z, heading, pitch, eye } = await hand.now();
      const degrees = (radians) => ((radians * 180) / Math.PI).toFixed(0);
      const { target = null } = (await hand.aim()) ?? {};
      return `at ${x.toFixed(2)} ${z.toFixed(2)}, looks ${degrees(Math.atan2(Math.sin(heading), Math.cos(heading)))} degrees to the left of the street and ${degrees(pitch)} up, eyes at ${eye.y.toFixed(2)}, points at ${JSON.stringify(target)}`;
    },
    async cartons() {
      const all = await page.evaluate(() => {
        const { shop, player } = __sc.state();
        return Object.values(shop.cartons).filter(({ count, at }) => count > 0 && at.x !== undefined).map(({ product, count, at }) => ({ product, count, x: at.x, y: at.y ?? 0, z: at.z, far: Math.hypot(at.x - player.x, at.z - player.z) }));
      });
      return all.toSorted((one, other) => one.far - other.far).slice(0, 12).map(({ product, count, x, y, z }) => `${product} ${count}: see ${x.toFixed(2)} ${(y + 0.2).toFixed(2)} ${z.toFixed(2)}`).join('\n') || 'none on a floor';
    },
    async go([x, z]) {
      await hand.walkTo(number(x, 'x'), number(z, 'z'));
    },
    async see([x, y, z]) {
      const place = [number(x, 'x'), number(y, 'y'), number(z, 'z')];
      await hand.lookAt(...place);
      // Without a caught mouse the cursor has stayed behind.
      await hand.pointAt(...place);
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
      const { all, tick, song, songs } = await page.evaluate(() => {
        const { audible, title, log = [] } = window.__sc.music?.() ?? {};
        return { all: window.__sc.sounds(), tick: window.__sc.state()?.tick ?? 0, song: audible ? title : null, songs: log.filter(({ what }) => what === 'start' || what === 'join') };
      });
      const since = all.filter(({ time }) => time > heard);
      heard = all.at(-1)?.time ?? heard;
      const begun = songs.filter(({ time }) => time > sung).map(({ clock, id }) => `${id.replaceAll('-', ' ')} from ${clock} on`);
      sung = songs.at(-1)?.time ?? sung;
      // The clock of the sounds runs on while a picture is being drawn; what counts for the one who plays is the time of the game.
      const at = (sound) => Math.max(0, played() - (tick - sound.tick) / 10);
      const audible = since.filter(({ not }) => not === '');
      const side = (pan) => (Math.abs(pan) < 0.15 ? 'in front' : pan < 0 ? 'left' : 'right');
      const lines = audible.map(({ id, db, pan, why, ...sound }) => `${at(sound).toFixed(1).padStart(7)} s  ${id.padEnd(22)} ${db.toFixed(0).padStart(4)} dB  ${side(pan).padEnd(8)}  ${why}`);
      // Songs are not in that list: they come from the radio, or through the ceiling.
      // A song goes on while a picture is being drawn, too, which takes seconds here: it is over long before the game says so.
      return [...(lines.length === 0 ? ['nothing but the room'] : lines), `songs since then: ${begun.join(', ') || 'none'}`, song ? `music now: ${song}` : 'a pause between two songs now (they run in real time, and so end far too early here)'];
    },
    async customer([way = 'cash', things = '5']) {
      const wanted = { way: way === 'cash' ? 'round' : way, things: number(things, 'how many things'), nth: customers++ };
      const BUSY = 'somebody is being served already';
      let went = BUSY;
      for (let i = 0; i < 20 && went === BUSY; i++) {
        if (i > 0) await pass(0.25);
        await page.evaluate(leaves, 0);
        went = await page.evaluate(comes, wanted);
      }
      if (went) throw new Error(went);
      await pass(1 / 30);
    },
    async size([width, height]) {
      await hand.resize(number(width, 'the width'), number(height, 'the height'));
      await pass(0.1);
    },
    async reload() {
      await hand.drawing(() => hand.reload());
      [heard, sung] = [0, 0];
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
      return [...lines, `(${Math.floor(played() / 60)} min ${Math.floor(played() % 60)} s played; the mouse ${(await mode()) === 'locked' ? 'is caught by the game' : `is a cursor at ${Math.round(hand.cursor.x)}, ${Math.round(hand.cursor.y)}`})`];
    },
  };
}

/**
 * Runs in the page. Whoever came by `comes` has no mind that would take them home: `ticks` after their bag, or after they gave up,
 * they are gone. Or they would stand at the counter for ever, and nobody else could come to it.
 */
export function leaves(ticks) {
  const { events, state, do: act } = window.__sc;
  if (window.lastOne === undefined) return;
  const end = events().find(({ type, customer }) => (type === 'till.done' || type === 'till.abandoned') && customer === window.lastOne);
  if (!end || state().tick < end.tick + ticks) return;
  act({ type: 'body.remove', id: window.lastOne });
  delete window.lastOne;
}

/** Runs in the page. */
function comes({ way, things, nth }) {
  const { state, do: act } = window.__sc;
  const [till] = Object.values(state().tills);
  if (!till) return 'there is no counter';
  if (till.visits.length > 0) return 'somebody is being served already';
  const { x, z } = state().shop.furniture[till.id];
  const goods = Array.from({ length: things }, (_, i) => [
    'vob_garden_peas', 'fennimore_breakfast_tea', 'bramble_end_plum_jam', 'dunkerby_butter_biscuits', 'ridolina_spaghetti', 'millrace_sugar', 'vob_chopped_tomatoes',
  ][(i + nth * 3) % 7]);
  const basket = { kind: 'basket', goods: goods.map((product) => ({ product, best: null, sticker: null, slot: null })) };
  const look = ['halloran', 'commuter_case', 'child_satchel', 'pensioner_stick'][nth % 4];
  const made = act({ type: 'body.place', body: { look, x: x - 0.12, z: z + 0.78, heading: Math.PI, hands: { left: basket, right: null } } });
  if (!made.ok) return `nobody can stand there: ${made.reason}`;
  window.lastOne = made.id;
  const joined = act({ type: 'till.join', till: till.id, by: made.id, payer: { patience: 90, generous: 0, honest: true, way } });
  return joined.ok ? '' : `not at the till: ${joined.reason}`;
}
