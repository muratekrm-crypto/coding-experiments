/**
 * A whole counter in Node: the real rules, the real first person, hands, models and goods in their places, and no graphics
 * card. Unless a test asks for people, nobody is seen, and money and bags go to where their hands would be.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DataArrayTexture, PerspectiveCamera, Quaternion, Scene, Vector3 } from 'three';
import { vi } from 'vitest';
import { createGlasses } from '../../src/game/glasses/module.ts';
import { PER_PIXEL } from '../../src/game/input/look.ts';
import { createCheckout } from '../../src/game/till/module.ts';
import { createFeet } from '../../src/render/feet.ts';
import { createFurniture } from '../../src/render/furniture.ts';
import { createGoods } from '../../src/render/goods/goods.ts';
import { platePack } from '../../src/render/goods/plates.ts';
import { createShades } from '../../src/render/goods/shades.ts';
import { standIns } from '../../src/render/goods/standins.ts';
import { trayPack } from '../../src/render/goods/tray.ts';
import { createHands } from '../../src/render/hands/hands.ts';
import { playPlainly } from '../../src/render/hands/plain.ts';
import { createRig } from '../../src/render/hands/rig.ts';
import { createPeople } from '../../src/render/people/module.ts';
import { createShapes } from '../../src/render/solids/shapes.ts';
import { createSolids } from '../../src/render/solids/solids.ts';
import { createAlphabet } from '../../src/render/writing/alphabet.ts';
import { createLines } from '../../src/render/writing/lines.ts';
import { PIECES, smallestChange } from '../../src/shared/coins.ts';
import { turnBetween } from '../../src/shared/heading.ts';
import { missingChange, operatedBy, servedAt, standAt } from '../../src/sim/state/tills.ts';
import { readPack } from '../../tools/lib/pack.mjs';
import { SIZE, startLab } from '../game/lab.ts';
import { plainLabels } from '../goods/workshop.ts';
import { SIM } from '../lib/once.mjs';
import { materialsFor } from '../render/workshop.ts';

// A whole day at the counter takes ten seconds on a quiet machine, and this one is seldom quiet.
vi.setConfig({ testTimeout: 120_000 });

/** Every file that these tests read. */
export const NEEDS = [
  ...SIM, 'src/app.ts', 'src/settings.ts', 'src/game', 'src/ui/till', 'src/ui/keys.ts', 'src/audio/map',
  ...['hands', 'solids', 'goods', 'writing', 'material', 'look', 'feet.ts', 'furniture.ts', 'people/contents.ts', 'people/things.ts'].map((name) => `src/render/${name}`),
  'public/packs', 'tests/till', 'tests/game/lab.ts', 'tests/goods/workshop.ts', 'tests/render/workshop.ts',
];

const cache = new Map();
export function pack(name) {
  if (!cache.has(name)) cache.set(name, readPack(readFileSync(join(import.meta.dirname, `../../public/packs/${name}.wasm`))));
  return cache.get(name);
}

export const SEVEN = [
  'vob_garden_peas', 'bramble_end_plum_jam', 'fennimore_breakfast_tea', 'ridolina_spaghetti', 'dunkerby_butter_biscuits', 'vob_chopped_tomatoes',
  'tidewell_sardines_in_oil',
];
const KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'];
/** Somebody who has done it for a while: seconds until the first press, from one to the next, to read what is due, for each piece of change, and until it goes over. */
export const PRACTISED = { first: 0.6, click: 0.5, reads: 1.3, coin: 0.42, gives: 0.5 };
/** Nobody is faster than that. */
export const FASTEST = { first: 0.1, click: 0.12, reads: 0.1, coin: 0.12, gives: 0.12 };
export const keyOf = (piece) => KEYS[PIECES.toReversed().indexOf(piece)];

/**
 * `stands`: the player has stepped behind the counter already. `fps`: pictures in a second. `around`: gets the checkout, and
 * gives back what stands in its place. `people`: with bodies, hands and all, which takes ten times as long. `size`: of the
 * window, in pixels.
 */
export async function openTill({ preset = 'slice', stands = true, fps = 60, around = (checkout) => checkout, people = false, size = SIZE } = {}) {
  /** What the checkout has put into the picture and not taken away again: models, and packages of goods. */
  const things = new Set();
  const units = new Set();
  /** What people have been told to look at, by body: a place in the room, or null for whatever they like. */
  const looks = new Map();
  const eye = new PerspectiveCamera(58, size.width / size.height, 0.05, 160);
  const spot = new Vector3();
  const [world, casters] = [new Scene(), new Scene()];
  const batch = { materials: materialsFor(), world, casters, passes: new Set(), marks: new Set(), touch: () => undefined };
  const shapes = createShapes();
  for (const name of ['shelving', 'furniture', 'letters', 'carried', 'till']) shapes.add(pack(name));
  const solids = createSolids({ name: 'solids', shapes, ...batch });
  const feet = createFeet(world);
  const furniture = createFurniture(solids, feet, () => true);
  const alphabet = createAlphabet(pack('letters'));

  const picture = {
    id: 'view',
    init(ctx) {
      ctx.view = {
        eye, ...batch, look: {}, solids: watched(solids, things), furniture, feet, writing: { ...createLines(solids, alphabet), alphabet },
        camera: { use: () => undefined, now: null }, doors: { get: () => undefined }, fittings: { switchIn: () => undefined },
        // Nobody is drawn, but one hears where they would look.
        people: { has: () => false, place: () => null, socket: () => false, handOver: () => false, countsOut: () => undefined, highlight: () => undefined, lookAt: (id, at) => void looks.set(id, at && at.clone()), bringBag: () => undefined, bringBasket: () => undefined },
      };
    },
    reset: () => furniture.reset(),
    frame({ sim, player }, dt) {
      furniture.follow(sim.state, sim.derived.layout, dt);
      eye.position.copy(player.eye);
      eye.rotation.set(player.pose.pitch, player.pose.heading + Math.PI, 0, 'YXZ');
      Object.assign(eye, { fov: player.pane.field, aspect: player.pane.aspect }).updateProjectionMatrix();
      eye.updateMatrixWorld();
    },
  };
  const { meta, blocks } = pack('hands');
  /** What the arms look like in the last picture: twelve numbers for each joint, as the eye sees them. */
  const arms = {};
  const write = (side, joints, { matrixWorld }, { depth }) => void (arms[side] = { joints: joints.slice(), depth, seen: matrixWorld.clone() });
  const all = createHands({ rig: createRig(meta, blocks.position), eye, drawn: { write, show: () => undefined, triangles: 0 }, shade: { on: () => undefined, touch: () => undefined } });
  const ofPlayer = {
    id: 'hands',
    init: (ctx) => void (ctx.view.hands = all.offer),
    reset: all.reset,
    event: (ctx, event) => playPlainly(ctx, all.offer, event),
    frame: all.frame,
  };
  let goods = null;
  let now = 0;
  const forSale = {
    id: 'goods',
    init(ctx) {
      const [packages, plates] = [createShapes(), createShapes()];
      for (const one of [pack('goods'), standIns(pack('goods')).pack, trayPack()]) packages.add(one);
      plates.add(platePack());
      goods = createGoods({
        ...batch, shapes: packages, plates, labels: plainLabels(), furniture, feet, eye, shades: createShades(world), touch: () => {},
        layers: { uniform: { value: new DataArrayTexture() }, put: () => {}, dispose: () => {} }, printer: { tag: () => null, card: () => null },
      });
      ctx.view.goods = followed(goods.offer, units);
    },
    reset: () => goods?.reset(),
    event: ({ sim }, event) => goods?.tell(sim, event, now),
    frame({ sim }, dt) {
      now += dt;
      goods?.follow(sim, now);
    },
  };

  /** What the counter plays by itself. What hangs on events is in src/audio/map/till.ts. */
  const heard = [];
  const nothing = () => undefined;
  const sound = {
    id: 'sound',
    init: (ctx) => void (ctx.audio = { play: (id) => void heard.push(id), song: { now: null }, setHarmony: nothing, speaker: null, onSpeaker: () => nothing, radioAt: nothing, dialogue: nothing, glasses: nothing, listenFrom: nothing }),
  };

  const folk = createPeople();
  const realPeople = {
    ...folk,
    async init(ctx) {
      const { fetch } = globalThis;
      globalThis.fetch = async (path) => new Response(readFileSync(join(import.meta.dirname, '../../public', path)));
      await folk.init(ctx).finally(() => void (globalThis.fetch = fetch));
      const { lookAt } = ctx.view.people;
      ctx.view.people.lookAt = (id, at) => {
        looks.set(id, at && at.clone());
        lookAt(id, at);
      };
    },
  };
  const lab = await startLab(preset, [createGlasses(), picture, ...(people ? [realPeople] : []), ofPlayer, sound, around(createCheckout()), forSale]);
  lab.resize(size.width, size.height);
  const counter = Object.values(lab.state.shop.furniture).find(({ kind }) => kind === 'dots_counter');
  const { frame } = lab;
  const till = () => lab.state.tills[counter.id];
  const stage = () => servedAt(till())?.stage ?? null;
  const shop = Object.assign(lab, {
    things, units, looks, heard, stage, eye, counter, arms, hands: all.offer,
    frame: (dt = 1 / fps) => frame(dt),
    run(seconds, each) {
      for (let i = 0; i < Math.round(seconds * fps); i++) {
        shop.frame();
        each?.();
      }
    },
    /** Packages of this product within so many metres of a place on the counter, in its own metres. Pictures of them on keys are not meant. */
    unitsNear(product, { x, z }, far = 0.2) {
      return [...units].filter((unit) => unit.product === product && unit.size === 1 && Math.hypot(unit.at.x - counter.x - x, unit.at.z - counter.z - z) < far).length;
    },
    /** Looks at the money of this kind in the open drawer. */
    lookAtMoney(piece) {
      const { x, y, z } = shop.moneyAt(piece);
      lab.lookAt(x, y + 0.01, z);
    },
    moneyAt: (piece) => [...things].find(({ name }) => name === `${piece >= 500 ? 'pile' : 'heap'}_${piece}`).at,
    /** With a free cursor: moves it there, and once more, for the view may have turned a little on the way. */
    pointAt(place) {
      for (let i = 0; i < 2; i++) {
        spot.copy(place).project(eye);
        lab.cursor((size.width * (1 + spot.x)) / 2, (size.height * (1 - spot.y)) / 2);
        shop.run(0.05);
      }
    },
    /** The mouse goes there in one picture: the cursor, or the view with it. */
    moveTo(place) {
      if (lab.mode === 'free') {
        spot.copy(place).project(eye);
        lab.cursor((size.width * (1 + spot.x)) / 2, (size.height * (1 - spot.y)) / 2);
        return;
      }
      const { pose } = lab.player;
      spot.copy(place).sub(eye.position);
      const [heading, pitch] = [Math.atan2(spot.x, spot.z), Math.atan2(spot.y, Math.hypot(spot.x, spot.z))];
      lab.move(turnBetween(heading, pose.heading) / PER_PIXEL, (pose.pitch - pitch) / PER_PIXEL);
    },
    /** How many things of each name there are at the counter. */
    counts() {
      const found = {};
      for (const { name } of things) found[name] = (found[name] ?? 0) + 1;
      return Object.fromEntries(Object.entries(found).toSorted(([a], [b]) => (a < b ? -1 : 1)));
    },
    visitor(names, payer = {}, at = 'customer', body = {}) {
      const basket = { kind: 'basket', goods: names.map((product) => ({ product, best: null, sticker: null, slot: null })) };
      const made = lab.app.ctx.do({ type: 'body.place', body: { look: 'halloran', ...standAt(counter, at), heading: Math.PI, hands: { left: basket, right: null }, ...body } });
      if (!made.ok) throw new Error(`Nobody came: ${made.reason}`);
      const joined = lab.app.ctx.do({ type: 'till.join', till: counter.id, by: made.id, payer: { patience: 60, generous: 0, way: 'round', ...payer } });
      if (!joined.ok) throw new Error(`Not at the till: ${joined.reason}`);
      return made.id;
    },
    /** Pictures until that is so, or it fails. */
    until(what, test, seconds = 15) {
      for (let i = 0; i < seconds * fps && !test(); i++) shop.frame();
      if (!test()) throw new Error(`Never came: ${what}, but ${stage()} after ${shop.types().slice(-6).join(' ')}`);
    },
    /** Holds the button until everything is over the glass. What needs a press of its own gets one: a torn label, something put aside. */
    sweep() {
      let still = 0;
      let before = -1;
      lab.down('MouseLeft');
      shop.until('all rung up', () => {
        const count = shop.types().length;
        still = count === before ? still + 1 / fps : 0;
        before = count;
        if (still < 1.2) return stage() !== 'goods';
        lab.up('MouseLeft');
        shop.run(0.1);
        for (let i = 0; i < 3 && shop.types().length === count; i++) shop.press('MouseLeft', 0.15);
        still = 0;
        if (stage() === 'goods') lab.down('MouseLeft');
        return stage() !== 'goods';
      }, 30);
      lab.up('MouseLeft');
    },
    /** A short press, and so many seconds in all until the next one can come. */
    press(code, seconds) {
      const down = Math.min(0.06, seconds);
      lab.down(code);
      shop.run(down);
      lab.up(code);
      shop.run(seconds - down);
    },
    /** Presses the keys for these pieces, or for the right change. */
    count(every = PRACTISED.coin, pieces = smallestChange(shop.visit ? missingChange(shop.visit) : 0)) {
      for (const piece of pieces) shop.press(keyOf(piece), every);
    },
    /** Serves whoever is there until they have paid. Returns the seconds it took. */
    serve({ first, click, reads, coin, gives } = PRACTISED) {
      const customer = shop.visit.customer;
      const from = lab.state.tick;
      shop.until('goods', () => shop.till.belt.length > 0 || stage() !== 'goods');
      shop.run(first);
      for (let i = 0; i < 900 && shop.visit?.customer === customer; i++) {
        if (stage() === 'goods') {
          if (shop.till.belt.length > 0 || shop.visit.rung.some(({ unwanted }) => unwanted)) shop.press('MouseLeft', click);
          else shop.frame();
        } else if (stage() === 'cash') {
          shop.run(reads);
          shop.count(coin);
          shop.run(gives - coin);
          shop.press('Space', 0.06);
        // The lever comes by itself, unless somebody has been away meanwhile.
        } else if (stage() === 'card' || stage() === 'laid') shop.press('MouseLeft', click);
        else shop.frame();
      }
      if (shop.visit?.customer === customer) throw new Error(`Still there: ${stage()} after ${shop.types().slice(-6).join(' ')}`);
      return (lab.state.tick - from) / 10;
    },
    /** All of them go home. */
    empty() {
      for (const id of Object.keys(lab.state.bodies)) if (id !== '0') lab.app.ctx.do({ type: 'body.remove', id: Number(id) });
    },
    types: (from = 0) => lab.events.slice(from).map(({ type }) => type).filter((type) => type.startsWith('till.')),
  });
  Object.defineProperties(shop, { till: { get: till }, visit: { get: () => servedAt(till()) } });
  if (stands) {
    lab.place(counter.x, counter.z - 1.2, { x: counter.x, y: 0.9, z: counter.z - 0.3 });
    shop.frame();
    lab.tap('KeyE');
    shop.run(0.5);
    if (!operatedBy(lab.state, 0)) throw new Error('Nobody steps in');
  }
  return shop;
}

/** A step of so many metres in one picture is no movement any more, and one of so many if those before and after it are much shorter. */
const [FAR, SUDDEN] = [0.3, 0.05];

/** Follows everything at the counter from now on. The answer tells what has jumped: from where to where, in metres of the counter, and when. */
export function watchJumps(shop) {
  const { frame, counter } = shop;
  /** The last places of each thing. */
  const ways = new Map();
  const jumps = [];
  const spot = ({ x, y, z }) => `(${[x - counter.x, y, z - counter.z].map((metres) => metres.toFixed(2)).join(' ')})`;
  let picture = 0;
  shop.frame = (dt) => {
    frame(dt);
    picture++;
    for (const one of [...shop.units, ...shop.things]) {
      if (one.isShown === false || Number.isNaN(one.at.x)) {
        ways.delete(one);
        continue;
      }
      const way = ways.get(one) ?? ways.set(one, []).get(one);
      way.push(one.at.clone());
      if (way.length > 4) way.shift();
      if (way.length < 4) continue;
      const [before, step, after] = [0, 1, 2].map((i) => way[i].distanceTo(way[i + 1]));
      if (step > FAR || (step > SUDDEN && step > 3 * Math.max(before, after))) jumps.push(`${one.name ?? one.product} ${spot(way[1])} ${spot(way[2])} at ${picture} after ${shop.types().at(-1)}`);
    }
  };
  return jumps;
}

/** The same for packages of goods. */
function followed(goods, units) {
  return Object.assign(Object.create(goods), {
    unit(product, kind, isFetched) {
      const unit = goods.unit(product, kind, isFetched);
      const one = { product, kind, at: new Vector3(Number.NaN), turn: new Quaternion(), size: 1 };
      units.add(one);
      const { moveTo, remove } = unit;
      return Object.assign(unit, {
        moveTo(next, size = 1) {
          moveTo(next, size);
          one.at.setFromMatrixPosition(next);
          one.turn.setFromRotationMatrix(next);
          one.size = size;
        },
        remove() {
          units.delete(one);
          remove();
        },
      });
    },
  });
}

/** Notes what is put into the picture, and where it is. Letters are made another way and are not among them. */
function watched(solids, things) {
  return Object.assign(Object.create(solids), {
    add(name, place, how) {
      const solid = solids.add(name, place, how);
      const one = { name, solid, at: new Vector3().setFromMatrixPosition(solid.matrix), turn: new Quaternion().setFromRotationMatrix(solid.matrix), isShown: true };
      things.add(one);
      const { moveTo, remove, show, highlight } = solid;
      return Object.assign(solid, {
        moveTo(next) {
          moveTo(next);
          one.at.setFromMatrixPosition(solid.matrix);
          one.turn.setFromRotationMatrix(solid.matrix);
        },
        highlight(isOn) {
          one.isMarked = isOn;
          highlight(isOn);
        },
        show(isOn) {
          one.isShown = isOn;
          show(isOn);
        },
        remove() {
          things.delete(one);
          remove();
        },
      });
    },
  });
}
