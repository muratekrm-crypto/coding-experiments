/** Keeps the furniture in the picture the same as in the state: what is built appears, what is moved or sold goes. */
import { CEILING, furniture as specs } from '../data/index';
import type { FurnitureKind, FurnitureSpec, Ink } from '../data/types';
import { headingOfTurn } from '../shared/heading';
import type { Piece, ShopState } from '../sim/state/shop';
import type { WorldState } from '../sim/types';
import type { Feet, Foot } from './feet';
import { createRadio, type Radio } from './radio';
import type { Solid, Solids } from './solids/solids';

type Seen = Pick<WorldState, 'shop' | 'clock' | 'radio'>;

export interface Furniture {
  /** Once per picture, before anything is drawn. `layout` is that of the simulation. */
  follow(state: Seen, layout: number, dt: number, out?: ReadonlySet<number>): void;
  /** Everything as it is, without movement: after a load. */
  reset(): void;
  /** The handle of a piece, for the outline and for moving parts. null if it has no model. */
  get(piece: number): Solid | null;
  /** The radio on the counter, with the socket `speaker`. null without counter or model. */
  readonly radio: Solid | null;
  /** Kinds that stand in the shop but have no model. */
  readonly missing: readonly FurnitureKind[];
  dispose(): void;
}

interface Shown {
  piece: Piece;
  solid: Solid;
  /** Its dark line on the floor; null for what hangs. */
  foot: Foot | null;
  /** It stands on this piece and goes with it. */
  radio: Radio | null;
  x: number;
  z: number;
  rot: number;
  on: boolean;
  colours: readonly Ink[];
  /** Seconds since it was put down; null when it stands still. */
  since: number | null;
}

/** It comes down from a hand's breadth, lands, and gives way a little. */
const FALL = 0.11;
const GIVE = 0.13;
const HEIGHT = 0.07;
const TURN = 2 * Math.PI;
/** Endings of the names of shapes that show the same kind. */
const COPIES = ['', '_b', '_c'];

/** Height of the lowest edge over the floor, from where every model counts. */
function heightOf({ stands, bottom = 0, h }: FurnitureSpec): number {
  if (stands === 'ceiling') return CEILING - h;
  return stands === 'hung' ? bottom : 0;
}

export function createFurniture(solids: Solids, feet: Feet, isCalm: () => boolean): Furniture {
  const shown = new Map<number, Shown>();
  const moving = new Set<Shown>();
  const missing = new Set<FurnitureKind>();
  /** Pieces with hands that show the time. */
  const clocks = new Set<Solid>();
  const place = { x: 0, y: 0, z: 0, heading: 0, size: 1 };
  let seconds = 0;
  let known = -1;
  let knownShapes = -1;
  let isNew = true;

  function stand(one: Shown, height: number): void {
    const { piece, solid, foot, radio } = one;
    const spec = specs.get(piece.kind);
    const { stands, w, d } = spec;
    place.x = piece.x;
    // What hangs from the ceiling is pushed up to it instead of falling.
    place.y = heightOf(spec) + (stands === 'ceiling' ? -height : height);
    place.z = piece.z;
    place.heading = headingOfTurn(piece.rot);
    solid.moveTo(place);
    radio?.stand();
    foot?.set(piece.x, piece.z, w, d, place.heading, 0.85 - 5 * height);
  }

  function put(one: Shown): void {
    one.x = one.piece.x;
    one.z = one.piece.z;
    one.rot = one.piece.rot;
    one.since = isNew || isCalm() ? null : 0;
    if (one.since === null) stand(one, 0);
    else moving.add(one);
  }

  function remove(id: number, one: Shown): void {
    one.solid.remove();
    one.foot?.remove();
    one.radio?.solid.remove();
    clocks.delete(one.solid);
    moving.delete(one);
    shown.delete(id);
  }

  /** Hour and minute as in the shop, where an hour is a minute. The second hand goes like ours, or it would be a fan. */
  function tell(time: number, dt: number): void {
    seconds = (seconds + dt) % 60;
    const minutes = Math.floor(time / 60);
    for (const clock of clocks) {
      clock.move('hour', ((minutes / 720) % 1) * TURN);
      clock.move('minute', ((minutes / 60) % 1) * TURN);
      clock.move('second', (Math.floor(seconds) / 60) * TURN);
    }
  }

  /** What comes in rows has copies with other scars. Its number decides, so every piece keeps its own. */
  function shapeOf({ kind, id }: Piece): string {
    const copies = COPIES.map((copy) => kind + copy).filter(solids.has);
    return copies[id % copies.length] ?? kind;
  }

  /** Who is there, and who is not any more. Only when the layout has changed. */
  function meet({ furniture }: ShopState): void {
    for (const [id, one] of shown) if (furniture[id] !== one.piece) remove(id, one);
    missing.clear();
    for (const piece of Object.values(furniture)) {
      if (shown.has(piece.id)) continue;
      if (!solids.has(piece.kind)) {
        missing.add(piece.kind);
        continue;
      }
      const solid = solids.add(shapeOf(piece), place, { inks: piece.colours });
      const { stands, radio } = specs.get(piece.kind);
      const foot = stands === 'ceiling' || stands === 'hung' ? null : feet.add();
      const one: Shown = { piece, solid, foot, radio: radio ? createRadio(solids, solid) : null, x: piece.x, z: piece.z, rot: piece.rot, on: !piece.on, colours: piece.colours, since: null };
      shown.set(piece.id, one);
      if (solid.shape.moving.some(({ name }) => name === 'minute')) clocks.add(solid);
      put(one);
    }
  }

  return {
    follow({ shop, clock, radio }, layout, dt, out) {
      if (layout !== known || solids.shapes.version !== knownShapes || isNew) {
        known = layout;
        knownShapes = solids.shapes.version;
        meet(shop);
        isNew = false;
      }
      for (const one of shown.values()) {
        const { piece, solid } = one;
        if (piece.x !== one.x || piece.z !== one.z || piece.rot !== one.rot) put(one);
        if (piece.colours !== one.colours) {
          one.colours = piece.colours;
          solid.paint(piece.colours);
        }
        const isOn = piece.on && !out?.has(piece.id);
        if (isOn !== one.on) {
          one.on = isOn;
          solid.glow(isOn ? 1 : 0);
        }
        one.radio?.follow(radio);
      }
      for (const one of moving) {
        one.since = (one.since ?? 0) + dt;
        const t = one.since;
        const falling = Math.min(1, t / FALL);
        const giving = Math.min(1, Math.max(0, (t - FALL) / GIVE));
        stand(one, HEIGHT * (1 - falling * falling) - 0.004 * Math.sin(Math.PI * giving));
        if (t < FALL + GIVE) continue;
        one.since = null;
        moving.delete(one);
        stand(one, 0);
      }
      tell(clock.time, dt);
    },
    reset() {
      isNew = true;
    },
    get: (piece) => shown.get(piece)?.solid ?? null,
    get radio() {
      for (const { radio } of shown.values()) if (radio) return radio.solid;
      return null;
    },
    get missing() {
      return [...missing];
    },
    dispose() {
      for (const [id, one] of shown) remove(id, one);
    },
  };
}
