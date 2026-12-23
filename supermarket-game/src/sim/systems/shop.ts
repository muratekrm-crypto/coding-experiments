/** Rooms and furniture: how the shop begins, and what may be bought, placed, moved, sold and painted. */
import { economy } from '../../data/economy';
import { slotPacking } from '../../data/fitting';
import { finishes, floors, fronts, furniture, products, rooms, walls } from '../../data/index';
import { wallBlocks, type Block } from '../../data/plot';
import { day1 } from '../../data/starts';
import type { FinishId, FloorId, FrontId, FurnitureKind, Ink, ProductId, RoomId, ShopStart, StartCarton } from '../../data/types';
import { toTurn, type Placed, type Turn } from '../../shared/grid';
import { roundTo5 } from '../../shared/money';
import type { Portion } from '../state/goods';
import type { Carton, CartonPlace, Piece, ShopState } from '../state/shop';
import { isInUse } from '../state/tills';
import { DONE, refuse, type ReasonCode, type SimSystem, type WorldState } from '../types';
import { canPay, earn, spend } from './money';
import { isShopSound, whyNotHere, type Wish } from './placing';
import { freeFloorOf } from './ways';

declare module '../types' {
  interface WorldState {
    shop: ShopState;
  }
  interface NewGame {
    /** The shop one begins with; as Dot left it unless given. */
    shop?: ShopStart;
  }
  interface Derived {
    /** The solid parts of all walls, for the rooms that belong to us now. */
    readonly walls: Block[];
  }
  interface CommandMap {
    /** x and z are the middle of its footprint, rot its quarter turns. The first ink of each part unless given. */
    'furniture.buy': { kind: FurnitureKind; x: number; z: number; rot: Turn; colours?: Ink[] };
    /** Moves or turns it, with everything on it. */
    'furniture.move': { piece: number; x: number; z: number; rot: Turn };
    'furniture.sell': { piece: number };
    /** One ink for each part of the spec's `colours`. */
    'furniture.paint': { piece: number; colours: Ink[] };
    'furniture.switch': { piece: number; on: boolean };
    'room.buy': { room: RoomId };
    /** For rooms that may be either. */
    'room.use': { room: RoomId; use: 'sales' | 'storage' };
    'room.paint': { room: RoomId; floor?: FloorId; wall?: FinishId };
    'front.paint': { front: FrontId };
  }
  interface ResultMap {
    'furniture.buy': { piece: number };
  }
  interface ReasonMap {
    /** There is no such piece, slot, carton, product, room, … (any more). */
    not_found: true;
    /** It cannot be bought or sold. */
    not_for_sale: true;
    /** There are goods or cartons on it. */
    holds_goods: true;
    /** Somebody is served there, or serves. */
    in_use: true;
    /** The room is ours already. */
    already_ours: true;
    /** No wall between this room and one of ours can be opened. */
    not_connected: true;
    /** It is like that already, or there is nothing it could be done to. */
    nothing_to_do: true;
  }
  interface EventMap {
    'furniture.bought': { piece: number; kind: FurnitureKind; at: Placed; cents: number };
    'furniture.moved': { piece: number; from: Placed; to: Placed };
    'furniture.sold': { piece: number; kind: FurnitureKind; at: Placed; cents: number };
    'furniture.painted': { piece: number; colours: Ink[] };
    'furniture.switched': { piece: number; on: boolean; by: number };
    'room.bought': { room: RoomId; cents: number };
    'room.changed': { room: RoomId };
    'front.changed': { front: FrontId };
  }
}

/** A new piece with empty slots, in its usual colours unless others are given. */
export function createPiece(id: number, kind: FurnitureKind, at: Placed, colours?: Ink[]): Piece {
  const spec = furniture.get(kind);
  return {
    id,
    kind,
    x: at.x,
    z: at.z,
    rot: at.rot,
    colours: colours ?? (spec.colours ?? []).map(({ inks }) => inks[0] as Ink),
    on: true,
    slots: (spec.levels ?? []).map(({ slots = 0 }) =>
      Array.from({ length: slots }, () => ({ product: null, count: 0, pulled: 0, batches: [] })),
    ),
  };
}

/** Cents a new one costs today. null if nobody sells it. */
export function priceOfFurniture(kind: FurnitureKind): number | null {
  return furniture.get(kind).price;
}

/** Cents we get for a used one. */
export function resaleOf(kind: FurnitureKind): number | null {
  const price = priceOfFurniture(kind);
  return price === null ? null : roundTo5(price * economy.furniture.resalePart);
}

/** Goods as they arrive on this day. */
export function freshPortion(product: ProductId, count: number, day: number): Portion {
  const { keeps } = products.get(product);
  return { count, batches: keeps === null || count === 0 ? [] : [{ count, best: day + keeps, sticker: null }] };
}

/** Why this room cannot be bought, or null. Money apart, that is what the plan of the house shows. */
export function whyNotThisRoom({ shop: { rooms: ours } }: WorldState, room: RoomId): ReasonCode | null {
  if (room in ours) return 'already_ours';
  if (economy.roomCents[room] === null) return 'not_for_sale';
  const isConnected = walls.all.some((wall) => wall.openings.some(({ joins }) => joins.includes(room) && joins.some((side) => side in ours)));
  // The pavement lies before the door of the shop.
  return isConnected || rooms.get(room).use === 'outside' ? null : 'not_connected';
}

export const shop: SimSystem = {
  id: 'shop',
  part: 'goods',

  init(c, { shop: start = day1 }) {
    c.state.shop = { rooms: copyRooms(start.rooms), front: start.front, furniture: {}, cartons: {}, cages: {} };
    const { furniture: pieces, cartons } = c.state.shop;
    const { day } = c.state.clock;
    const numbers = start.furniture.map(({ kind, x, z, rot = 0, colours, on = true, goods = {} }) => {
      const piece = createPiece(c.newId(), kind, { x, z, rot }, colours);
      piece.on = on;
      for (const [place, [product, count, pulled = 0]] of Object.entries(goods)) {
        const [level = 0, index = 0] = place.split(':').map(Number);
        const slot = piece.slots[level]?.[index];
        if (!slot || count + pulled > slotPacking(kind, level, product).capacity) {
          throw new Error(`${count} ${product} do not fit into slot ${place} of ${kind}`);
        }
        Object.assign(slot, { product, pulled, ...freshPortion(product, count, day) });
      }
      pieces[piece.id] = piece;
      return piece.id;
    });
    for (const carton of start.cartons) {
      const { product, count = products.get(product).carton, open = false } = carton;
      const id = c.newId();
      const at = placeOf(carton, numbers);
      cartons[id] = { id, kind: 'carton', product, ...freshPortion(product, count, day), open, wet: 0, at } satisfies Carton;
    }
  },

  deriveFixed: {
    walls: (state) => wallBlocks((room) => room in state.shop.rooms),
    freeFloor: freeFloorOf,
  },

  commands: {
    'furniture.buy'(c, { kind, x, z, rot, colours }) {
      if (!furniture.has(kind)) return refuse('not_found');
      if (!isPlace({ x, z, rot }) || (colours && !areInksOf(kind, colours))) return refuse('bad_value');
      const cents = priceOfFurniture(kind);
      if (cents === null) return refuse('not_for_sale');
      const wish: Wish = { kind, x, z, rot };
      const reason = whyNotHere(c.state, c.derived, wish);
      if (reason) return refuse(reason);
      if (!spend(c, cents, { category: 'furniture', about: kind })) return refuse('not_enough_money');

      const piece = createPiece(c.newId(), kind, wish, colours && [...colours]);
      c.state.shop.furniture[piece.id] = piece;
      c.layoutChanged();
      c.emit('furniture.bought', { piece: piece.id, kind, at: placedAt(piece), cents });
      return { ok: true, piece: piece.id };
    },

    'furniture.move'(c, { piece: id, x, z, rot }) {
      const piece = c.state.shop.furniture[id];
      if (!piece) return refuse('not_found');
      if (!isPlace({ x, z, rot })) return refuse('bad_value');
      const from = placedAt(piece);
      if (from.x === x && from.z === z && from.rot === rot) return refuse('nothing_to_do');
      if (isInUse(c.state, id)) return refuse('in_use');
      const reason = whyNotHere(c.state, c.derived, { kind: piece.kind, x, z, rot, piece: id });
      if (reason) return refuse(reason);
      Object.assign(piece, { x, z, rot });
      c.layoutChanged();
      c.emit('furniture.moved', { piece: id, from, to: placedAt(piece) });
      return DONE;
    },

    'furniture.sell'(c, { piece: id }) {
      const { tills } = c.state;
      const { furniture: pieces, cartons, cages } = c.state.shop;
      const piece = pieces[id];
      if (!piece) return refuse('not_found');
      const cents = resaleOf(piece.kind);
      if (cents === null) return refuse('not_for_sale');
      if (isInUse(c.state, id)) return refuse('in_use');
      const isUsed =
        id in cages ||
        (tills[id]?.returns.length ?? 0) > 0 ||
        piece.slots.some((level) => level.some(({ count }) => count > 0)) ||
        Object.values(cartons).some(({ at }) => at.where === 'rack' && at.piece === id);
      if (isUsed) return refuse('holds_goods');
      delete pieces[id];
      c.layoutChanged();
      earn(c, cents, { category: 'resale', about: piece.kind });
      c.emit('furniture.sold', { piece: id, kind: piece.kind, at: placedAt(piece), cents });
      return DONE;
    },

    'furniture.paint'(c, { piece: id, colours }) {
      const piece = c.state.shop.furniture[id];
      if (!piece) return refuse('not_found');
      if (!areInksOf(piece.kind, colours)) return refuse('bad_value');
      if (colours.every((ink, i) => ink === piece.colours[i])) return refuse('nothing_to_do');
      piece.colours = [...colours];
      c.emit('furniture.painted', { piece: id, colours: [...colours] });
      return DONE;
    },

    'furniture.switch'(c, { piece: id, on, by = 0 }) {
      const piece = c.state.shop.furniture[id];
      if (!piece) return refuse('not_found');
      if (typeof on !== 'boolean') return refuse('bad_value');
      const { lamp, watts } = furniture.get(piece.kind);
      if ((!lamp && !watts) || piece.on === on) return refuse('nothing_to_do');
      piece.on = on;
      c.emit('furniture.switched', { piece: id, on, by });
      return DONE;
    },

    'room.buy'(c, { room }) {
      if (!rooms.has(room)) return refuse('not_found');
      const { phase } = c.state.clock;
      if (phase !== 'morning' && phase !== 'evening') return refuse('wrong_phase');
      const reason = whyNotThisRoom(c.state, room);
      if (reason) return refuse(reason);
      const cents = economy.roomCents[room] as number;
      if (!canPay(c.state, cents)) return refuse('not_enough_money');

      const { shop: ours } = c.state;
      const { use, roof } = rooms.get(room);
      const like = ours.rooms.shop;
      const isOutside = roof === 'sky';
      ours.rooms[room] = {
        use: use === 'storage' ? 'storage' : 'sales',
        floor: isOutside ? null : (like?.floor ?? null),
        wall: isOutside ? null : (like?.wall ?? null),
      };
      c.layoutChanged();
      // A shelf that leans on the wall that is to come down has to go first.
      if (!isShopSound(c.state, c.derived)) {
        delete ours.rooms[room];
        c.layoutChanged();
        return refuse('furniture_in_the_way');
      }
      spend(c, cents, { category: 'rooms', about: room });
      c.emit('room.bought', { room, cents });
      return DONE;
    },

    'room.use'(c, { room, use }) {
      const ours = c.state.shop.rooms[room];
      if (!ours) return refuse('not_found');
      if (use !== 'sales' && use !== 'storage') return refuse('bad_value');
      if (rooms.get(room).use !== 'either' || ours.use === use) return refuse('nothing_to_do');
      ours.use = use;
      // Only staff walk in storage rooms.
      c.layoutChanged();
      c.emit('room.changed', { room });
      return DONE;
    },

    'room.paint'(c, { room, floor, wall }) {
      const ours = c.state.shop.rooms[room];
      if (!ours || (floor !== undefined && !floors.has(floor)) || (wall !== undefined && !finishes.has(wall))) return refuse('not_found');
      const { x, z, roof } = rooms.get(room);
      const newFloor = floor !== undefined && floor !== ours.floor;
      const newWall = wall !== undefined && wall !== ours.wall;
      if (roof === 'sky' || (!newFloor && !newWall)) return refuse('nothing_to_do');
      const { floorCentsPerSquareMetre, wallCentsPerSquareMetre } = economy.surfaces;
      const perSquareMetre = (newFloor ? floorCentsPerSquareMetre : 0) + (newWall ? wallCentsPerSquareMetre : 0);
      const cents = Math.round((x[1] - x[0]) * (z[1] - z[0]) * perSquareMetre);
      if (!spend(c, cents, { category: 'surfaces', about: room })) return refuse('not_enough_money');
      if (newFloor) ours.floor = floor;
      if (newWall) ours.wall = wall;
      c.emit('room.changed', { room });
      return DONE;
    },

    'front.paint'(c, { front }) {
      if (!fronts.has(front)) return refuse('not_found');
      if (front === c.state.shop.front) return refuse('nothing_to_do');
      if (!spend(c, economy.surfaces.shopfrontCents, { category: 'surfaces', about: front })) return refuse('not_enough_money');
      c.state.shop.front = front;
      c.emit('front.changed', { front });
      return DONE;
    },
  },
};

function copyRooms(start: ShopStart['rooms']): ShopState['rooms'] {
  return Object.fromEntries(Object.entries(start).map(([id, room]) => [id, { ...room }]));
}

function placedAt({ x, z, rot }: Placed): Placed {
  return { x, z, rot };
}

function isPlace({ x, z, rot }: Placed): boolean {
  return Number.isFinite(x) && Number.isFinite(z) && Number.isInteger(rot) && toTurn(rot) === rot;
}

function areInksOf(kind: FurnitureKind, colours: Ink[]): boolean {
  const parts = furniture.get(kind).colours ?? [];
  return Array.isArray(colours) && colours.length === parts.length && parts.every(({ inks }, i) => inks.includes(colours[i] as Ink));
}

function placeOf(carton: StartCarton, numbers: number[]): CartonPlace {
  if ('rack' in carton) {
    const piece = numbers[carton.rack];
    if (piece === undefined) throw new Error(`A carton of ${carton.product} lies in a rack that does not exist`);
    return { where: 'rack', piece, level: carton.level, index: carton.index };
  }
  const { x, z, y = 0, heading = 0 } = carton;
  return { where: z > 0.5 ? 'pavement' : 'floor', x, y, z, heading };
}
