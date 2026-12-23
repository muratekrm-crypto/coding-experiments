/** What the shop is made of: rooms, furniture with its slots, cartons. Rules are in systems/, measurements in src/data/specs. */
import { cartonPacking, trayPacking } from '../../data/fitting';
import { furniture, products } from '../../data/index';
import type { FinishId, FloorId, FrontId, FurnitureKind, Ink, Level, ProductId, RoomId } from '../../data/types';
import { rotate, toTurn, toWorld, type Placed } from '../../shared/grid';
import type { CartonPacking, Place } from '../../shared/packing';
import type { Stock } from './goods';

export interface ShopState {
  /** The rooms that belong to us. A room without an entry is still behind its wall. */
  rooms: Partial<Record<RoomId, RoomState>>;
  front: FrontId;
  /** By number. */
  furniture: Record<number, Piece>;
  cartons: Record<number, Carton>;
  /** Flat cartons in the cardboard cages, by the number of the piece. Empty cages have no entry. */
  cages: Record<number, number>;
}

export interface RoomState {
  use: 'sales' | 'storage';
  /** null outdoors. */
  floor: FloorId | null;
  wall: FinishId | null;
}

/** A piece of furniture where it stands. */
export interface Piece extends Placed {
  id: number;
  kind: FurnitureKind;
  /** One ink for each part of the spec's `colours`, in the same order. */
  colours: Ink[];
  /** Lamps and machines can be off. */
  on: boolean;
  /** As in the spec: slots[level][index]. A level that holds cartons has none. */
  slots: Slot[][];
}

/** One stretch of one board for one product. The price belongs to the product, not to the slot. */
export interface Slot extends Stock {
  /** What the place is for. It stays when the last unit is sold; null is a free place. */
  product: ProductId | null;
  /** Units gone from the front since it was last faced up. See takenPlaces() in shared/packing.ts. */
  pulled: number;
}

/**
 * A carton, or a tray: what a slot is swept into. Both are carried, put down and poured from in the same way. A tray
 * has no lid and is gone as soon as it is empty. Empty cartons stay until they are flattened; flat ones are only counted.
 */
export interface Carton extends Stock {
  id: number;
  kind: 'carton' | 'tray';
  product: ProductId;
  open: boolean;
  /** 0 dry, 1 soaked and soft. */
  wet: number;
  at: CartonPlace;
}

export type CartonPlace =
  /** Middle of its bottom; heading in radians like that of a body. */
  | { where: 'floor' | 'pavement'; x: number; y: number; z: number; heading: number }
  | { where: 'rack'; piece: number; level: number; index: number }
  /** Carried by this body; 0 is the player. */
  | { where: 'hands'; by: number }
  | { where: 'truck'; truck: number; index: number };

/* ------------------------------------------------------------------ slots by name and by place */

/** The name of a slot in commands and events: "12:3:0". */
export function slotId(piece: number, level: number, index: number): string {
  return `${piece}:${level}:${index}`;
}

export interface FoundSlot {
  piece: Piece;
  level: number;
  index: number;
  slot: Slot;
}

/** null if there is no such slot (any more). */
export function findSlot(shop: ShopState, id: string): FoundSlot | null {
  const [number = -1, level = -1, index = -1] = String(id).split(':').map(Number);
  const piece = shop.furniture[number];
  const slot = piece?.slots[level]?.[index];
  return piece && slot ? { piece, level, index, slot } : null;
}

/** Outer size of a carton or tray, and the places of the units in it: `count` units lie on the last `count` places. */
export function insideOf({ kind, product }: Carton): CartonPacking {
  return kind === 'tray' ? trayPacking(product) : cartonPacking(product);
}

/** How many units go into it. */
export function roomIn(carton: Carton): number {
  return carton.kind === 'tray' ? trayPacking(carton.product).capacity : products.get(carton.product).carton;
}

/** The place for one carton in a rack, or null if there is none of this name. */
export function findRackPlace(shop: ShopState, id: string): Omit<FoundSlot, 'slot'> | null {
  const [number = -1, level = -1, index = -1] = String(id).split(':').map(Number);
  const piece = shop.furniture[number];
  const places = piece ? (furniture.get(piece.kind).levels?.[level]?.cartons ?? 0) : 0;
  return piece && Number.isInteger(index) && index >= 0 && index < places ? { piece, level, index } : null;
}

/** Which carton stands where in the racks, by the same names as slots. */
export function cartonsInRacks(shop: ShopState): Map<string, Carton> {
  const found = new Map<string, Carton>();
  for (const carton of Object.values(shop.cartons)) {
    if (carton.at.where === 'rack') found.set(slotId(carton.at.piece, carton.at.level, carton.at.index), carton);
  }
  return found;
}

/** A place in the world with a direction it faces. */
export interface Spot extends Placed {
  y: number;
}

/** The middle of the front edge of a slot, or of a carton's place in a rack. */
export function frontOf(piece: Piece, level: number, index: number): Spot {
  const board = boardOf(piece, level);
  const stretches = board.slots ?? board.cartons ?? 1;
  const edge = rotate({ x: ((index + 0.5) / stretches - 0.5) * board.w, z: board.front }, board.side);
  return { ...toWorld(edge, piece), y: board.y, rot: toTurn(piece.rot + board.side) };
}

/** Where a carton in a rack stands: the middle of its bottom. */
export function placeInRack(piece: Piece, level: number, index: number): Spot {
  const front = frontOf(piece, level, index);
  return { ...toWorld({ x: 0, z: -boardOf(piece, level).d / 2 }, front), y: front.y, rot: front.rot };
}

/** A place of pack() in the world, for the slot whose front edge this is. */
export function unitAt(front: Spot, place: Place): { x: number; y: number; z: number } {
  return { ...toWorld(place, front), y: front.y + place.y };
}

function boardOf(piece: Piece, level: number): Level {
  const board = furniture.get(piece.kind).levels?.[level];
  if (!board) throw new Error(`${piece.kind} has no level ${level}`);
  return board;
}
