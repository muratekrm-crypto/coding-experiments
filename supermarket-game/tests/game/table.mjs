/**
 * Every action of a day, picture by picture: how long until something moves, until something is heard, until it is over, and
 * how soon the next one is taken. In Node: the real rules, first person, hands, goods, counter and rules of sound.
 */
import { createGlasses } from '../../src/game/glasses/module.ts';
import { createStocking } from '../../src/game/stock/module.ts';
import { createSwitches } from '../../src/game/switches.ts';
import { createPlayer } from '../../src/audio/player.ts';
import { maps } from '../../src/audio/maps.ts';
import { onCue } from '../../src/ui/cues.ts';
import { headingOfTurn } from '../../src/shared/heading.ts';
import { findSlot, frontOf } from '../../src/sim/state/shop.ts';
import { openTill } from '../till/shop.mjs';

export { createGlasses, onCue };
export const FPS = 60;
export const [PEAS, TEA, TINS] = ['vob_garden_peas', 'fennimore_breakfast_tea', 'vob_chopped_tomatoes'];

/** Everything the table wants to know of a shop. `heard`: number of the picture, what, and seconds until it begins. */
export async function openShop({ stands = false, preset = 'slice' } = {}) {
  const heard = [];
  const clock = { picture: 0 };
  const player = createPlayer(1);
  const others = [createStocking(), createSwitches()];
  const listen = {
    init(ctx) {
      const play = (id, options = {}, why = '') => void heard.push({ picture: clock.picture, sound: id, delay: options.delay ?? 0, why });
      ctx.audio.play = play;
    },
    event(ctx, event) {
      for (const map of maps) {
        const hits = map.events?.[event.type]?.(event, ctx, player) ?? [];
        for (const { sound, delay = 0 } of [hits].flat()) heard.push({ picture: clock.picture, sound, delay, why: event.type });
      }
    },
  };
  const around = (checkout) => {
    const all = [checkout, ...others, listen];
    const each = (what) => (...given) => {
      for (const one of all) one[what]?.(...given);
    };
    return { id: 'checkout', init: async (ctx) => { for (const one of all) await one.init?.(ctx); }, reset: each('reset'), event: each('event'), tick: each('tick'), frame: each('frame') };
  };
  const shop = await openTill({ stands, preset, around });
  const { frame } = shop;
  shop.frame = (dt) => {
    clock.picture++;
    const cues = shop.cues.length;
    frame(dt);
    for (const cue of shop.cues.slice(cues)) heard.push({ picture: clock.picture, sound: `cue ${cue}`, delay: 0, why: 'cue' });
  };
  return Object.assign(shop, { sounds: heard, clock });
}

/** What the picture consists of, as far as somebody at the till or a shelf would see it move. */
function look(shop) {
  const seen = new Map();
  for (const [side, { joints, depth }] of Object.entries(shop.arms)) if (shop.isDrawn?.[side] !== false) seen.set(side, { joints: Array.from(joints), depth });
  for (const one of [...shop.units, ...shop.things]) if (one.isShown !== false && !Number.isNaN(one.at.x)) seen.set(one, one.at.toArray());
  const { held } = shop.player.carry;
  if (held) seen.set('held', [held.x, held.y, held.z]);
  return seen;
}
const words = (shop) => JSON.stringify([shop.prompt, shop.player.lens?.isUp]);

const NEAR = 0.0015;
/** Metres the farthest of these has moved between two pictures. */
function moved(then, after) {
  let [hands, things] = [0, 0];
  for (const [key, now] of after) {
    const was = then.get(key);
    if (typeof key === 'string' && key !== 'held') {
      if (!was) continue;
      let most = 0;
      for (let i = 3; i < now.joints.length; i += 4) most = Math.max(most, Math.abs(now.joints[i] - (was.joints[i] ?? 0)));
      hands = Math.max(hands, most);
    } else if (!was) things = Math.max(things, 1);
    else things = Math.max(things, Math.hypot(now[0] - was[0], now[1] - was[1], now[2] - was[2]));
  }
  if (then.size > after.size) things = Math.max(things, 1);
  return { hands, things };
}

/** Presses, and looks at each picture for so many seconds. */
export function measure(shop, press, seconds = 2.2) {
  let last = look(shop);
  shop.frame();
  let now = look(shop);
  const idle = moved(last, now);
  last = now;
  const said = words(shop);
  const from = shop.clock.picture;
  const events = shop.events.length;
  let [first, wordsAt, hands, things] = [null, null, 0, 0];
  const release = press(shop);
  const pictures = Math.round(seconds * FPS);
  for (let i = 1; i <= pictures; i++) {
    shop.frame();
    if (i === 3) release?.();
    now = look(shop);
    const way = moved(last, now);
    if (way.hands > idle.hands + NEAR || way.things > idle.things + NEAR) {
      first ??= i;
      if (way.hands > idle.hands + NEAR) hands = i;
      if (way.things > idle.things + NEAR) things = i;
    }
    if (wordsAt === null && words(shop) !== said) wordsAt = i;
    last = now;
  }
  const heard = shop.sounds.filter(({ picture }) => picture > from).map(({ picture, sound, delay }) => ({ sound, ms: Math.round(((picture - from - 1) / FPS + delay) * 1000) })).filter(({ ms }) => ms < seconds * 1000).toSorted((a, b) => a.ms - b.ms);
  return {
    first, words: wordsAt, sound: heard[0] ?? null, sounds: heard,
    /** Until the last thing has come to rest, and until the last sound that belongs to it has begun. */
    things: Math.round((things / FPS) * 1000), hands: Math.round((hands / FPS) * 1000), lastSound: heard.at(-1)?.ms ?? 0,
    events: shop.events.slice(events).map(({ type }) => type),
  };
}

/* ------------------------------------------------------------------ places */

export const pieceOf = (shop, kind, n = 0) => Object.values(shop.state.shop.furniture).filter((each) => each.kind === kind)[n];
export const slotAt = (shop, level, column = 0, kind = 'wall_shelf', n = 0) => `${pieceOf(shop, kind, n).id}:${level}:${column}`;
export function put(shop, id, product, count, pulled = 0) {
  Object.assign(findSlot(shop.state.shop, id).slot, { product, count, pulled, batches: [] });
}
export function before(shop, id, { far = 1, up = 0.12, out = 0 } = {}) {
  const { piece, level, index } = findSlot(shop.state.shop, id);
  const { x, y, z, rot } = frontOf(piece, level, index);
  const heading = headingOfTurn(rot);
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  shop.place(x + sin * far, z + cos * far, { x: x + sin * out, y: y + up, z: z + cos * out });
}
/** A carton of this in the hands. */
export function hold(shop, product, count, isOpen = true) {
  const carton = Object.values(shop.state.shop.cartons).find((each) => each.product === product && each.kind === 'carton');
  if (!carton) throw new Error(`No carton of ${product}`);
  Object.assign(carton, { count, open: isOpen, batches: [], at: { where: 'floor', x: 4, y: 0, z: -2.2, heading: 0 } });
  shop.place(4, -1.4);
  const result = shop.app.ctx.do({ type: 'carton.take', carton: carton.id });
  if (!result.ok) throw new Error(result.reason);
  shop.run(0.6);
  return carton.id;
}
/** One that stands on the floor before the player, who looks at it. */
export function standing(shop, { count = 12, isOpen = false, on = 0, product } = {}) {
  const carton = Object.values(shop.state.shop.cartons).find((each) => !product || each.product === product);
  Object.assign(carton, { count, open: isOpen, batches: [], at: { where: 'floor', x: 4, y: 0, z: -2.6, heading: 0 } });
  shop.place(4, -1.7, { x: 4, y: 0.12 + on, z: -2.6 });
  return carton;
}
