/** Keeps the furniture in the picture the same as in the state: what is built appears, what is moved or sold goes. */
import { furniture as specs } from '../data/index';
import type { FurnitureKind, Ink } from '../data/types';
import { headingOfTurn } from '../shared/heading';
import type { Piece, ShopState } from '../sim/state/shop';
import type { Feet, Foot } from './feet';
import type { Solid, Solids } from './solids/solids';

export interface Furniture {
  /** Once per picture, before anything is drawn. `layout` is that of the simulation; `isNew` when another world begins. */
  follow(shop: ShopState, layout: number, dt: number): void;
  /** Everything as it is, without movement: after a load. */
  reset(): void;
  /** The handle of a piece, for the outline and for moving parts. null if it has no model. */
  get(piece: number): Solid | null;
  /** Kinds that stand in the shop but have no model. */
  readonly missing: readonly FurnitureKind[];
  dispose(): void;
}

interface Shown {
  piece: Piece;
  solid: Solid;
  /** Its dark line on the floor. Lamps hang. */
  foot: Foot | null;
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

export function createFurniture(solids: Solids, feet: Feet, isCalm: () => boolean): Furniture {
  const shown = new Map<number, Shown>();
  const moving = new Set<Shown>();
  const missing = new Set<FurnitureKind>();
  const place = { x: 0, y: 0, z: 0, heading: 0, size: 1 };
  let known = -1;
  let knownShapes = -1;
  let isNew = true;

  function stand(one: Shown, height: number): void {
    const { piece, solid, foot } = one;
    const { lamp, w, d, h } = specs.get(piece.kind);
    place.x = piece.x;
    // Lamps hang: their height is that of the lamp's light, the model counts from its lower edge.
    place.y = (lamp ? lamp.y - h / 2 : 0) + height;
    place.z = piece.z;
    place.heading = headingOfTurn(piece.rot);
    solid.moveTo(place);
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
    moving.delete(one);
    shown.delete(id);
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
      const solid = solids.add(piece.kind, place, { inks: piece.colours });
      const foot = specs.get(piece.kind).lamp ? null : feet.add();
      const one: Shown = { piece, solid, foot, x: piece.x, z: piece.z, rot: piece.rot, on: !piece.on, colours: piece.colours, since: null };
      shown.set(piece.id, one);
      put(one);
    }
  }

  return {
    follow(shop, layout, dt) {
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
        if (piece.on !== one.on) {
          one.on = piece.on;
          solid.glow(piece.on ? 1 : 0);
        }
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
    },
    reset() {
      isNew = true;
    },
    get: (piece) => shown.get(piece)?.solid ?? null,
    get missing() {
      return [...missing];
    },
    dispose() {
      for (const [id, one] of shown) remove(id, one);
    },
  };
}
