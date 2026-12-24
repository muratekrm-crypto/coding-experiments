/**
 * The scale beside the belt: goods in its pan, the needle that swings until it has made up its mind, and in front of whoever
 * serves the six keys with pictures. Those are the goods themselves, small and half sunk into the key.
 */
import { Matrix4, Vector3 } from 'three';
import type { Ctx } from '../../app';
import type { ProductId } from '../../data/types';
import type { Goods, Unit } from '../../render/goods/types';
import { sizeOf } from '../../render/people/things';
import type { Solid } from '../../render/solids/solids';
import { gramsOf } from '../../sim/state/tills';
import type { Desk } from './desk';
import { WEIGHED } from './pace';
import { inPan } from './pan';
import { addPiece } from './piece';
import { picturesWith, sellsLoose, type Pictures } from './pictures';
import { PICTURE_KEYS } from './places';
import type { Ware } from './ware';

export interface Scale {
  readonly pictures: Pictures;
  /** Whether there are such keys here. */
  readonly hasKeys: boolean;
  /** Grams, as one reads them off the needle. While that swings they are round numbers. */
  readonly reads: number;
  has(ware: Ware): boolean;
  /** Into the pan with them, one a moment after the other, the first in so many seconds, `waits` of which it lies still. The keys show pictures among which theirs is. */
  lay(wares: readonly Ware[], seconds: number, waits?: number): void;
  /** Where it lies there. */
  placeOf(ware: Ware): Matrix4;
  /** It goes on from there: when it has lain in the pan for a moment, and not before so many seconds. */
  send(ware: Ware, after: number, goes: () => void): void;
  /** Somebody else has it now. */
  drop(ware: Ware): void;
  /** What is not on its way already goes elsewhere: these. */
  empty(): Ware[];
  /** A key goes down and lights up. */
  press(place: number): void;
  /** All of them light up: one of you! */
  ask(): void;
  /** The middle of a key. */
  keyAt(place: number, into: Matrix4): Matrix4;
  /** Where a finger presses it: on the lamp under the picture. */
  lampAt(place: number, into: Matrix4): Matrix4;
  mark(place: number | null): void;
  reset(): void;
  frame(dt: number): void;
  remove(): void;
}

/** Radians for a gram, and the last mark. */
const GRAM = (40 * Math.PI) / 180 / 1000;
const LAST = (120 * Math.PI) / 180;
/** How often the needle swings in a second, how soon it is still, and what a thing that is put down adds to that. */
const SWING = { often: 2.1, calms: 0.2, push: 1.6 };
const SMALLEST = 1 / 240;
/** Grams between two marks: nobody reads a needle that swings better than that. And how far it may still swing for somebody who looks closely. */
const MARK = 100;
const NEAR = 35;
/** A key: metres it goes down, seconds until it is there and until it is up again. */
const KEY = { deep: 0.004, down: 0.05, up: 0.13 };
/** The lamp under each number: without goods in the pan, with them, and for a press. */
const LIGHT = { rests: 0.1, waits: 1.1, pressed: 5, calls: 2.8 };
const FADES = 6;
/** Metres that a picture may take up on its key, and how much of its depth is sunk into it. */
const PICTURE = { w: 0.043, h: 0.043, sunk: 0.5 };

interface Load {
  readonly ware: Ware;
  readonly place: Matrix4;
  /** Put down already. */
  lies: boolean;
  /** Seconds since then. */
  passed: number;
  after: number;
  goes: (() => void) | null;
}

interface Key {
  readonly solid: Solid;
  readonly stands: Matrix4;
  product: ProductId | null;
  unit: Unit | null;
  /** Seconds since it was pressed. */
  passed: number;
  light: number;
}

const [at, matrix, own] = [new Vector3(), new Matrix4(), new Matrix4()];

export function createScale(ctx: Ctx, desk: Desk): Scale {
  const { solids } = ctx.view;
  const loads: Load[] = [];
  const keys: Key[] = [];
  /** The desk in which they sit. */
  let stand: Solid | null = null;
  let pictures = picturesWith(null);
  let looked = 0;
  /** The needle, in radians: where it is and how fast it goes. */
  let angle = 0;
  let speed = 0;
  let grams = 0;
  /** What is in the pan looks at whoever serves. */
  const pan = desk.lay(0, 0, 0, Math.PI, new Matrix4()).setPosition(at.setFromMatrixPosition(desk.socket('scale', matrix)));

  function setUp(): void {
    stand = addPiece(solids, 'picture_keys', desk.lay(PICTURE_KEYS.x, PICTURE_KEYS.y, PICTURE_KEYS.z, Math.PI, matrix), true);
    for (let i = 0; i < pictures.length; i++) {
      const stands = new Matrix4();
      stand.socket(`key_${i + 1}`, stands);
      // Built around its middle, it stands with its back on the desk.
      stands.multiply(own.makeTranslation(0, 0, 0.0045));
      keys.push({ solid: addPiece(solids, `picture_key_${i + 1}`, stands), stands, product: null, unit: null, passed: Infinity, light: -1 });
    }
    turnTo(null);
  }

  function clear(): void {
    for (const { solid, unit } of keys.splice(0)) {
      unit?.remove();
      solid.remove();
    }
    stand?.remove();
    stand = null;
  }

  /** Puts a key where it is now, and its picture with it. */
  function draw({ solid, stands, product, unit, passed }: Key): void {
    const { deep, down, up } = KEY;
    const share = passed < down ? passed / down : Math.max(0, 1 - (passed - down) / up);
    solid.moveTo(matrix.copy(stands).multiply(own.makeTranslation(0, 0, -deep * share)));
    if (!unit || !product || !solid.socket('picture', matrix)) return;
    const { w, h, d } = sizeOf(product);
    const size = Math.min(PICTURE.w / w, PICTURE.h / h);
    unit.moveTo(matrix.multiply(own.makeTranslation(0, (-h / 2) * size, (0.5 - PICTURE.sunk) * d * size)), size);
  }

  /** Other pictures, if this one is not among them. */
  function turnTo(product: ProductId | null): void {
    const { goods } = ctx.view as { goods?: Goods };
    pictures = picturesWith(product);
    for (const [i, key] of keys.entries()) {
      const next = pictures[i] ?? null;
      if (key.product === next && (key.unit !== null || next === null)) continue;
      key.unit?.remove();
      Object.assign(key, { product: next, unit: next && goods ? goods.unit(next, 'other', true) : null });
      draw(key);
    }
  }

  function weigh(): void {
    grams = gramsOf(loads.filter(({ lies }) => lies).map(({ ware: { id, product } }) => ({ id, unit: { product } })));
  }

  const scale: Scale = {
    get pictures() { return pictures; },
    get hasKeys() { return keys.length > 0; },
    get reads() {
      const swings = Math.hypot(grams * GRAM - angle, speed / (2 * Math.PI * SWING.often)) / GRAM;
      return swings < NEAR ? grams : Math.max(0, Math.round(angle / GRAM / MARK)) * MARK;
    },
    has: (ware) => loads.some((load) => load.ware === ware),
    lay(wares, seconds, waits = 0) {
      if (keys.length === 0) setUp();
      const [first] = wares;
      if (first) turnTo(first.product);
      for (const [i, ware] of wares.entries()) {
        const place = inPan(sizeOf(ware.product), i, wares.length, new Matrix4()).premultiply(pan);
        loads.push({ ware, place, lies: false, passed: 0, after: 0, goes: null });
        ware.isOnScale = true;
        ware.mover.go({ to: (into) => void into.copy(place), after: waits + i * WEIGHED.apart, seconds: seconds - waits, high: 0.06 });
      }
    },
    placeOf: (ware) => loads.find((load) => load.ware === ware)?.place ?? pan,
    send(ware, after, goes) {
      const load = loads.find((one) => one.ware === ware);
      if (load) Object.assign(load, { after, goes });
      else goes();
    },
    drop(ware) {
      const i = loads.findIndex((load) => load.ware === ware);
      if (i < 0) return;
      loads.splice(i, 1);
      ware.isOnScale = false;
      weigh();
    },
    empty() {
      const left = loads.filter(({ goes }) => goes === null).map(({ ware }) => ware);
      for (const ware of left) scale.drop(ware);
      return left;
    },
    press(place) {
      const key = keys[place];
      if (key) Object.assign(key, { passed: 0, light: LIGHT.pressed });
    },
    ask() {
      for (const key of keys) key.light = LIGHT.calls;
    },
    keyAt: (place, into) => into.copy(keys[place]?.stands ?? pan),
    lampAt: (place, into) => (keys[place]?.solid.socket('lamp', into) ? into : scale.keyAt(place, into)),
    mark(place) {
      for (const [i, { solid }] of keys.entries()) solid.highlight(i === place);
    },
    reset() {
      for (const { ware } of loads.splice(0)) ware.isOnScale = false;
      [angle, speed, grams] = [0, 0, 0];
      desk.solid.move('needle', 0);
      clear();
      if (sellsLoose(ctx.sim.state)) setUp();
    },
    frame(dt) {
      // The first loose goods that ever come into the shop bring the keys along.
      if (keys.length === 0 && (looked += dt) > 1) {
        looked = 0;
        if (sellsLoose(ctx.sim.state)) setUp();
      }
      for (const load of loads.slice()) {
        const { ware, after, goes } = load;
        load.after = Math.max(0, after - dt);
        if (ware.mover.isMoving) continue;
        if (!load.lies) {
          load.lies = true;
          speed += SWING.push;
          weigh();
        }
        load.passed += dt;
        if (!goes || load.passed < WEIGHED.lies || load.after > 0) continue;
        scale.drop(ware);
        goes();
      }
      swing(dt);
      const rest = loads.some(({ goes }) => goes === null) ? LIGHT.waits : LIGHT.rests;
      for (const key of keys) {
        if (Math.abs(key.light - rest) > 0.004) {
          key.light = rest + (Math.max(0, key.light) - rest) * Math.exp(-FADES * dt);
          key.solid.glow(key.light);
        }
        if (key.passed > KEY.down + KEY.up) continue;
        key.passed += dt;
        draw(key);
      }
    },
    remove() {
      loads.length = 0;
      clear();
    },
  };

  function swing(dt: number): void {
    const goal = Math.min(LAST, grams * GRAM);
    if (Math.abs(goal - angle) < 1e-4 && Math.abs(speed) < 1e-3) return;
    const pull = (2 * Math.PI * SWING.often) ** 2;
    const brake = 2 * SWING.calms * 2 * Math.PI * SWING.often;
    for (let left = Math.min(dt, 0.1); left > 0; left -= SMALLEST) {
      const step = Math.min(left, SMALLEST);
      speed += ((goal - angle) * pull - speed * brake) * step;
      angle += speed * step;
      // It strikes the pins before the first mark and behind the last one.
      if (angle < 0 || angle > LAST) [angle, speed] = [Math.min(LAST, Math.max(0, angle)), speed * -0.25];
    }
    if (Math.abs(goal - angle) < 1e-4 && Math.abs(speed) < 1e-3) [angle, speed] = [goal, 0];
    desk.solid.move('needle', angle);
  }

  return scale;
}
