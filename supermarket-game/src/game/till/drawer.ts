/** The drawer of the till with everything that lies in it. It springs open, and is pushed shut. */
import { Matrix4, Vector3 } from 'three';
import { MOMENTS } from '../../render/hands/timing';
import type { MovingPart } from '../../render/solids/shapes';
import type { Solid, Solids } from '../../render/solids/solids';
import { isNote, PIECES, type Piece as Money } from '../../shared/coins';
import type { Desk } from './desk';
import { addPiece } from './piece';

/** Metres it comes out. */
const OUT = 0.27;
/** How hard the spring pushes and what holds it back, and how much of its speed the drawer keeps when it hits its stop. */
const SPRING = { push: 31, drag: 3, keeps: 0.24 };
/** Seconds of the push until it is shut: as long as the hand is at it. */
const SHUTS = (MOMENTS.shut.lands - MOMENTS.shut.grips) / 1000;
/** How high the money lies in its compartments: coins in a heap, notes flat under their spring. */
const TOP = { coin: 0.021, note: 0.0095 };

export interface Drawer {
  /** Out, or on its way there. */
  readonly isOpen: boolean;
  /** In so many seconds the bell rings, and it comes. */
  open(after: number): void;
  /** In so many seconds it is shut. */
  shut(after: number): void;
  /** At once: 0 shut to 1 open. */
  put(share: number): void;
  /** Where money of this kind lies, on top of the others, wherever the drawer is. */
  socket(piece: Money, into: Matrix4): Matrix4;
  /** Goes with its movement, for whatever else is fixed to it. */
  slide(into: Matrix4): Matrix4;
  frame(dt: number): void;
  remove(): void;
}

export const shapeOfMoney = (piece: Money): string => `${isNote(piece) ? 'note' : 'coin'}_${piece}`;

export function createDrawer(solids: Solids, desk: Desk): Drawer {
  const { solid } = desk;
  const { axis } = solid.shape.moving.find(({ name }) => name === 'drawer') as MovingPart;
  const along = new Vector3().copy(axis).transformDirection(solid.matrix);
  const heaps: { piece: Money; heap: Solid }[] = [];
  const matrix = new Matrix4();
  const step = new Vector3();
  let state: 'shut' | 'opens' | 'open' | 'shuts' = 'shut';
  let [at, speed, left, from, drawn] = [0, 0, 0, 0, -1];

  const slide = (into: Matrix4): Matrix4 => into.setPosition(step.setFromMatrixPosition(into).addScaledVector(along, at));
  const compartment = (piece: Money, into: Matrix4) => slide(desk.socket(`cash_${piece}`, into));

  /** What is inside is only there while one can look into it. */
  function draw(): void {
    if (at === drawn) return;
    drawn = at;
    solid.move('drawer', at);
    if (at <= 0) {
      for (const { heap } of heaps.splice(0)) heap.remove();
      return;
    }
    if (heaps.length === 0) for (const piece of PIECES) heaps.push({ piece, heap: addPiece(solids, `${isNote(piece) ? 'pile' : 'heap'}_${piece}`, matrix) });
    for (const { piece, heap } of heaps) heap.moveTo(compartment(piece, matrix));
  }

  /** The spring pushes on past the stop, so it hits that at full speed and comes back a little. */
  function spring(dt: number): void {
    for (let rest = Math.min(dt, 0.1); rest > 1e-6; rest -= 1 / 240) {
      const part = Math.min(rest, 1 / 240);
      speed += (SPRING.push * (OUT * 1.5 - at) - speed * SPRING.drag) * part;
      at += speed * part;
      if (at >= OUT) [at, speed] = [OUT, speed * -SPRING.keeps];
    }
    if (at > OUT - 0.0006 && Math.abs(speed) < 0.05) [at, state] = [OUT, 'open'];
  }

  return {
    slide,
    get isOpen() { return state === 'open' || state === 'opens'; },
    open(after) {
      if (state === 'open' || state === 'opens') return;
      [state, left, speed] = ['opens', after, 0];
    },
    shut(after) {
      if (state === 'shut' || state === 'shuts') return;
      [state, left, from] = ['shuts', Math.max(after, SHUTS), -1];
    },
    put(share) {
      [at, speed, left, state] = [OUT * share, 0, 0, share > 0 ? 'open' : 'shut'];
      draw();
    },
    socket(piece, into) {
      compartment(piece, into);
      into.elements[13] = (into.elements[13] as number) + (isNote(piece) ? TOP.note : TOP.coin);
      return into;
    },
    frame(dt) {
      if (state === 'open' || state === 'shut') return;
      left -= dt;
      if (state === 'opens') {
        if (left > 0) return;
        spring(Math.min(dt, -left));
      } else {
        if (left > SHUTS) return;
        if (from < 0) from = at;
        at = from * (1 - (1 - Math.max(0, left) / SHUTS) ** 1.4);
        if (left <= 0) [at, state] = [0, 'shut'];
      }
      draw();
    },
    remove() {
      for (const { heap } of heaps.splice(0)) heap.remove();
    },
  };
}
