/**
 * Single things made of solid shapes: furniture, doors, signs, crates, cartons. Whoever shows one keeps its handle.
 * Moving parts are drawn on their own, each at its pivot, and follow the thing by themselves.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Ink, MaterialName } from '../../data/types';
import { materials as specs } from '../../data/index';
import { IN_HAND } from '../finish';
import { inkNumber, NO_INK } from '../material/inks';
import { createBatch, type Batch, type BatchOptions } from './batch';
import type { MovingPart, Shape, Shapes } from './shapes';

/** Where a thing stands. `heading` is in radians: 0 looks to +z, growing counter-clockwise seen from above. */
export interface Place {
  x: number;
  y?: number;
  z: number;
  heading?: number;
  size?: number;
}

export interface SolidOptions {
  /** Colours of the slots 1 to 3; null or nothing for what the shape usually has. */
  inks?: readonly (Ink | null)[];
  /** False for small things whose shadow nobody would miss. */
  shadow?: boolean;
}

/** Something fixed to a solid, like the words on a sign: it goes where that goes, and is outlined with it. */
export interface Carried {
  moveTo(place: Matrix4): void;
  highlight(isOn: boolean): void;
  show(isShown: boolean): void;
  remove(): void;
}

export interface Solid {
  readonly shape: Shape;
  /** Reading only. */
  readonly matrix: Matrix4;
  /** Puts it somewhere else, with everything that moves on it. */
  moveTo(place: Place | Matrix4): void;
  paint(inks: readonly (Ink | null)[]): void;
  /** A material whose pattern covers colour slot 1: the inks of slots 1 and 2 are its two colours. null takes it away. */
  wrap(pattern: MaterialName | null): void;
  /** Turns (radians) or slides (metres) a part, 0 is rest. Values beyond its limits are held there. */
  move(part: string, value: number): void;
  /** The outline. */
  highlight(isOn: boolean): void;
  /** In a hand of the player it covers the outline of what is behind it and gets none, as the hand does. */
  hold(isHeld: boolean): void;
  /** Strength of the light in its lamps and lit signs: 1 is on, 0 off. */
  glow(strength: number): void;
  /** 1 as baked, less for something that stands in deep shade, like goods at the back of a shelf. */
  shade(openness: number): void;
  /** For printed shapes: which layer of the labels it shows. */
  label(layer: number): void;
  /** For printed shapes: how much water the card has drawn, from the foot up. 0 dry, 1 soaked. */
  soak(share: number): void;
  show(isShown: boolean): void;
  /** Where a named point of the shape is now. If a part that slides has the same name, the point goes with it. False if there is none. */
  socket(name: string, target: Matrix4): boolean;
  /** From now on it takes this along, until it is removed itself. Returns how to take it off again. */
  carry(thing: Carried): () => void;
  remove(): void;
}

export interface Solids {
  /** Throws if there is no such shape: ask has() first where that can be. */
  add(shape: string, place: Place | Matrix4, options?: SolidOptions): Solid;
  has(shape: string): boolean;
  readonly shapes: Shapes;
  /** Handles that have not been removed. */
  readonly count: number;
  /** Runs whenever something that stops the sun has changed: middle and radius along z. */
  onMove: (z: number, radius: number) => void;
  dispose(): void;
}

const UP = new Vector3(0, 1, 0);
/** Radius of parts whose movement nobody sees in the shadows, so they are not drawn again for it: keys, needles, the hands of a clock. */
const SMALL = 0.13;

export function matrixOf({ x, y = 0, z, heading = 0, size = 1 }: Place, target: Matrix4): Matrix4 {
  target.makeRotationY(heading);
  if (size !== 1) target.scale(scale.setScalar(size));
  return target.setPosition(x, y, z);
}
const scale = new Vector3();
const turn = new Quaternion();
const shift = new Vector3();
const step = new Matrix4();

interface PartNow {
  part: MovingPart;
  id: number;
  value: number;
  /** From the piece to what its children are measured in: its own movement without its pivot. */
  carried: Matrix4;
}

export function createSolids(options: BatchOptions): Solids {
  const batch: Batch = createBatch(options);
  const { shapes } = options;
  let count = 0;

  const solids: Solids = {
    shapes,
    has: shapes.has,
    get count() {
      return count;
    },
    onMove: () => {},
    add(name, place, { inks = [], shadow = true } = {}) {
      count++;
      return createSolid(batch, shapes.get(name), place, inks, shadow, (z, radius) => solids.onMove(z, radius), () => count--);
    },
    dispose: batch.dispose,
  };
  return solids;
}

function createSolid(batch: Batch, shape: Shape, start: Place | Matrix4, inks: readonly (Ink | null)[], shadow: boolean, changed: (z: number, radius: number) => void, gone: () => void): Solid {
  const body = batch.add(shape);
  const parts: PartNow[] = shape.moving.map((part) => ({ part, id: batch.add(part.shape), value: 0, carried: new Matrix4() }));
  const ids = [body, ...parts.map(({ id }) => id)];
  const matrix = new Matrix4();
  const colours: [number, number, number, number] = [NO_INK, NO_INK, NO_INK, 0];
  const look = { highlight: 0, glow: 1, openness: 1, layer: 0 };
  const carried = new Set<Carried>();
  let isShown = true;
  let isGone = false;

  /** Parents stand in the list before their children. */
  function placePart(now: PartNow): void {
    const { part: { kind, pivot, axis, parent }, value, carried: movement, id } = now;
    // Around the pivot: there, turn or slide, and back.
    if (kind === 'turn') step.compose(pivot, turn.setFromAxisAngle(axis, value), scale.setScalar(1));
    else step.makeTranslation(shift.copy(pivot).addScaledVector(axis, value));
    const above = parent ? (parts.find(({ part }) => part === parent) as PartNow).carried : null;
    if (above) movement.multiplyMatrices(above, step);
    else movement.copy(step);
    step.multiplyMatrices(matrix, movement);
    batch.setPlace(id, step);
    // Children are measured in the space of this part at rest, so its pivot is taken out again.
    movement.multiply(step.makeTranslation(shift.copy(pivot).negate()));
  }

  function place(): void {
    batch.setPlace(body, matrix);
    parts.forEach(placePart);
    for (const thing of carried) thing.moveTo(matrix);
    if (shadow && isShown) changed(matrix.elements[14] as number, shape.radius);
  }

  function setInks(): void {
    for (const id of ids) batch.setInks(id, ...colours);
  }

  function setLook(): void {
    const { highlight, glow, openness, layer } = look;
    for (const id of ids) batch.setLook(id, highlight, glow, openness, layer);
  }

  const solid: Solid = {
    shape,
    matrix,
    moveTo(to) {
      if (to instanceof Matrix4) matrix.copy(to);
      else matrixOf(to, matrix);
      place();
    },
    paint(next) {
      for (let slot = 0; slot < 3; slot++) colours[slot] = next[slot] ? inkNumber(next[slot] as Ink) : NO_INK;
      setInks();
    },
    wrap(pattern) {
      colours[3] = pattern ? specs.get(pattern).number : 0;
      setInks();
    },
    move(name, value) {
      const now = parts.find(({ part }) => part.name === name);
      if (!now) throw new Error(`"${shape.name}" has no moving part "${name}"`);
      const [least, most] = now.part.limits;
      const held = Math.min(most, Math.max(least, value));
      if (held === now.value) return;
      now.value = held;
      parts.forEach(placePart);
      if (shadow && isShown && now.part.shape.radius > SMALL) changed(matrix.elements[14] as number, shape.radius);
    },
    highlight(isOn) {
      if (look.highlight === (isOn ? 1 : 0)) return;
      look.highlight = isOn ? 1 : 0;
      setLook();
      for (const thing of carried) thing.highlight(isOn);
    },
    hold(isHeld) {
      look.highlight = isHeld ? IN_HAND : 0;
      setLook();
    },
    glow(strength) {
      if (look.glow === strength) return;
      look.glow = strength;
      setLook();
    },
    shade(openness) {
      if (look.openness === openness) return;
      look.openness = openness;
      setLook();
    },
    label(layer) {
      if (look.layer === layer) return;
      look.layer = layer;
      setLook();
    },
    soak(share) {
      // Printed shapes have no pattern, so its place is free. Below 0 it cannot be taken for one.
      if (colours[3] === -share) return;
      colours[3] = -share;
      setInks();
    },
    show(next) {
      if (isShown === next) return;
      isShown = next;
      for (const id of ids) batch.show(id, next);
      for (const thing of carried) thing.show(next);
      if (shadow) changed(matrix.elements[14] as number, shape.radius);
    },
    socket(name, target) {
      const socket = shape.sockets[name];
      if (!socket) return false;
      const { at, heading = 0, pitch = 0 } = socket;
      target.makeRotationAxis(UP, heading).multiply(step.makeRotationX(-pitch)).setPosition(...at);
      const slides = parts.find(({ part }) => part.name === name && part.kind === 'slide');
      if (slides) target.premultiply(slides.carried);
      target.premultiply(matrix);
      return true;
    },
    carry(thing) {
      carried.add(thing);
      thing.moveTo(matrix);
      thing.show(isShown);
      thing.highlight(look.highlight === 1);
      return () => void carried.delete(thing);
    },
    remove() {
      if (isGone) return;
      isGone = true;
      for (const thing of carried) thing.remove();
      for (const id of ids) batch.remove(id);
      if (shadow && isShown) changed(matrix.elements[14] as number, shape.radius);
      gone();
    },
  };
  for (const id of ids) batch.setShadow(id, shadow);
  solid.paint(inks);
  setLook();
  solid.moveTo(start);
  return solid;
}
