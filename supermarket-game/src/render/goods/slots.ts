/**
 * The goods in all slots of the shop. The state says what stands where; what has changed since the last picture is worked
 * out here, slot by slot, and events only add where things come from and in which order they arrive. So whatever happens
 * in the shop, and however fast, the picture ends where the state is.
 */
import { slotPacking } from '../../data/fitting';
import { furniture, packages, products } from '../../data/index';
import type { FurnitureKind, ProductId } from '../../data/types';
import { headingOfTurn } from '../../shared/heading';
import { takenPlaces, type Packing } from '../../shared/packing';
import type { SlotPlace, SlotPlaces } from '../../sim/state/displays';
import type { ShopState, Slot } from '../../sim/state/shop';
import { besideOf, IN_THE_OPEN } from '../solids/copies';
import type { Bunch, Crowd } from './crowd';
import { give } from './ease';
import { endOf, offsetOf, rearrange, type Arrival, type Stand } from './lanes';
import { KNOCKS, PUSH, SETTLE } from './pace';
import { BEFORE, copyPose, createPose, flyIn, standAt, type Place, type Pose } from './pose';
import { closedOf, KIND } from './shades';
import { NOTHING, PANEL, RANK, sightOf, type Edge, type Seen, type Sight } from './sight';
import type { GoodsTarget, Wave } from './types';
import { NEAT, seedOf, wobbleOf } from './wobble';

/** Tells where a unit comes from right now: a place in a carton that is being carried, a hand, the way out of another slot. */
export type Source = (target: Pose, now: number, around: Around) => ReturnType<Place>;

/** What is around a unit that has not left yet: the first four numbers of `Bunch.shelf`. In the open unless a source says more. */
export interface Around {
  depth: number;
  ceiling: number;
  cover: number;
  beside: number;
}

/** What events know about a change that the state does not show. */
interface Hints {
  arrivals: Arrival[];
  /** Places as they were numbered in the last picture. */
  gone: number[];
  /** If the row has slid forward since then: what a place was called before. */
  before: Map<number, number>;
  wave: Wave | null;
}

export interface SlotView {
  readonly place: Readonly<SlotPlace>;
  readonly slot: Slot;
  /** In the frame of the slot, x to the right, z out of the shelf. */
  readonly heading: number;
  product: ProductId | null;
  count: number;
  pulled: number;
  stands: Stand[];
  sight: Sight | null;
  bunch: Bunch | null;
  /** Something in it moves until then. */
  until: number;
  /** How far the piece it belongs to is lifted: it settles when it is put down. */
  lift: number;
  mark: 'front' | 'all' | null;
  /** So many rows of the bunch stand; the others are in the air. */
  landed: number;
  /** Its board gives way by so many metres, since then. */
  knock: { depth: number; since: number } | null;
}

type SlotTarget = Extract<GoodsTarget, { slot: string } | { display: number }>;

export interface Slots {
  /** Once per picture. `liftOf`: metres a piece of furniture is above its place at this moment. */
  follow(shop: ShopState, places: SlotPlaces, now: number, liftOf: (piece: number) => number): void;
  /** Everything as it is, without movement. */
  reset(): void;
  get(id: string): SlotView | undefined;
  readonly all: ReadonlyMap<string, SlotView>;
  /** Units that will arrive. `source` is asked as long as they are on their way. */
  expect(slot: string, units: readonly { place: number; leaves: number; lands: number }[], source: (unit: number) => Source): void;
  /** Units that have left through somebody's hands, by the places they had. */
  release(slot: string, places: readonly number[]): void;
  /** Everybody has slid from one place to another. */
  renumber(slot: string, from: readonly number[], to: readonly number[]): void;
  /** Where they begin to slide, if it is not at the left end. */
  wave(slot: string, wave: Wave): void;
  /** The places that are taken in the state at this moment, which the last picture may not show yet. */
  placesOf(slot: string): number[];
  /** Its board gives way for a moment, by up to 1. */
  knock(slot: string, strength: number): void;
  /** Everything stands still, wherever it was going: time has jumped. */
  settle(): void;
  /** Where the unit at this place of a slot stands. false if there is no such slot. */
  poseOf(slot: string, product: ProductId, place: number, target: Pose): boolean;
  /** Metres from the board of a slot to the one above it. */
  heightOf(slot: string): number;
  /** The outline around the next unit, everything in a slot, or everything on a piece of furniture. */
  mark(target: SlotTarget | null): void;
  /** Reduced movement: things change places at once. */
  isCalm: boolean;
  /** How many units are shown standing in slots or on their way there. */
  readonly count: number;
}

const SQUASH = 0.05;
/** Metres a board gives way at most. */
const GIVES = 0.005;
/** More in the air at once than this, and the rest just stands there. */
const MOST = 150;

export function createSlots(crowd: Crowd): Slots {
  const all = new Map<string, SlotView>();
  const moving = new Set<SlotView>();
  const hints = new Map<string, Hints>();
  const sources = new Map<number, Source>();
  let known: SlotPlaces | null = null;
  let isNew = true;
  let isJump = false;
  let nextSource = 1;
  let marked: SlotTarget | null = null;
  let isMarkDue = false;
  /** Of the last picture. */
  let clock = 0;
  const offset = { x: 0, y: 0, z: 0 };
  const wobble = { turn: 0, x: 0, z: 0, tone: 1 };
  const [start, goal, end] = [createPose(), createPose(), createPose()];
  const around: Around = { depth: 0, ceiling: 0, cover: 0, beside: 0 };

  function meet(shop: ShopState, places: SlotPlaces): void {
    for (const [id, view] of all) {
      const place = places.get(id);
      const slot = place && shop.furniture[place.piece]?.slots[place.level]?.[place.index];
      // Moved furniture has new places; its goods simply stand there.
      if (slot === view.slot && place?.front.x === view.place.front.x && place.front.z === view.place.front.z && place.front.rot === view.place.front.rot) {
        if (place.left !== view.place.left || place.right !== view.place.right) stale.add(id);
        Object.assign(view, { place });
        continue;
      }
      if (view.bunch) crowd.remove(view.bunch);
      moving.delete(view);
      all.delete(id);
    }
    for (const [id, place] of places) {
      if (all.has(id)) continue;
      const slot = shop.furniture[place.piece]?.slots[place.level]?.[place.index];
      if (!slot) continue;
      all.set(id, {
        place, slot, heading: headingOfTurn(place.front.rot), product: null, count: 0, pulled: 0, stands: [], sight: null, bunch: null, until: 0, lift: 0, mark: null, landed: 0, knock: null,
      });
      isMarkDue = true;
      fresh.add(id);
    }
  }

  /** Slots whose goods have changed, and those that only have another neighbour. */
  const changed = new Set<SlotView>();
  const stale = new Set<string>();
  /** Slots that have just come into being: nothing in them moves. */
  const fresh = new Set<string>();

  const pieceKind = new Map<number, FurnitureKind>();
  const kindOf = ({ place }: { place: Pick<SlotPlace, 'piece'> }) => pieceKind.get(place.piece) as FurnitureKind;
  const packingOf = (view: SlotView): Packing => slotPacking(kindOf(view), view.place.level, view.product as ProductId);

  /** The state of the slot has changed: who stands where, and how does everybody get there? */
  function rearrangeSlot(view: SlotView, now: number): void {
    const { slot, place } = view;
    const isOther = view.product !== slot.product;
    view.product = slot.product;
    view.count = slot.count;
    view.pulled = slot.pulled;
    const hint = hints.get(place.id);
    if (!slot.product || slot.count === 0) {
      view.stands = [];
      view.until = 0;
      return;
    }
    const packing = packingOf(view);
    const after = takenPlaces(packing, slot.pulled, slot.count);
    if (isNew || isJump || slots.isCalm || fresh.has(place.id) || after.length > packing.capacity) {
      view.stands = after.map((at) => ({ place: at, slides: [], flight: null }));
    } else {
      const arrivals = hint?.arrivals ?? [];
      view.stands = rearrange({ packing, before: isOther ? [] : view.stands, after, arrivals: arrivals.slice(0, MOST), gone: hint?.gone ?? [], wave: hint?.wave ?? null, now });
    }
    const last = endOf(view.stands);
    view.until = Math.max(last > now ? last + SETTLE : 0, knockedUntil(view));
  }

  const knockedUntil = ({ knock }: SlotView) => (knock ? knock.since + KNOCKS : 0);

  const placesOf = ({ stands }: SlotView) => stands.map(({ place }) => place);

  const edgeOf = (view: SlotView, side: 'left' | 'right'): Edge => {
    const id = view.place[side];
    const next = id === null ? undefined : all.get(id);
    // Between two pieces of furniture are their sides.
    if (!next || next.place.piece !== view.place.piece) return PANEL;
    if (!next.sight || next.count === 0) return NOTHING;
    return side === 'left' ? next.sight.right : next.sight.left;
  };

  function see(view: SlotView, taken: readonly number[]): void {
    const { product, place } = view;
    const board = furniture.get(kindOf(view)).levels?.[place.level];
    if (!product || taken.length === 0 || !board) {
      view.sight = null;
      return;
    }
    const spec = packages.get(products.get(product).package);
    view.sight = sightOf(packingOf(view), spec, taken, { w: place.w, d: board.d, h: board.h, left: edgeOf(view, 'left'), right: edgeOf(view, 'right') });
  }

  function dress(view: SlotView): void {
    if (view.bunch && view.bunch.product !== view.product) {
      crowd.remove(view.bunch);
      view.bunch = null;
    }
    if (!view.product || view.count === 0) {
      if (view.bunch) crowd.remove(view.bunch);
      view.bunch = null;
      return;
    }
    if (!view.bunch) {
      const { x, z } = view.place.front;
      view.bunch = crowd.add(view.product);
      view.bunch.openTo(Math.sin(view.heading), Math.cos(view.heading), x, z);
    }
  }

  /** The place somebody has got to by now, or −1 for who is still in the air. */
  function placeNow({ columns, layers, rows, places }: Packing, one: Stand, now: number): number {
    if (one.flight && now < one.flight.lands - PUSH / 2) return -1;
    offsetOf(one, now, offset);
    const step = rows > 1 ? (places[0]?.z ?? 0) - (places[columns * layers]?.z ?? 0) : 1;
    const row = Math.floor(one.place / (columns * layers));
    const steps = Math.min(row, Math.max(row - rows + 1, Math.round(offset.z / step)));
    return one.place - steps * columns * layers;
  }

  /** Writes the rows of a slot: everybody at this moment. */
  function write(view: SlotView, now: number): void {
    const isMoving = now < view.until;
    if (!view.bunch || !view.product) return;
    if (isMoving) writeMoving(view, view.bunch, now);
    else writeStill(view, view.bunch);
    outline(view);
  }

  function writeStill(view: SlotView, bunch: Bunch): void {
    const { sight } = view;
    if (!sight) return;
    const packing = packingOf(view);
    bunch.resize(sight.visible, sight.open, sight.always);
    offset.x = offset.y = offset.z = 0;
    blots.length = 0;
    for (let i = 0; i < sight.visible; i++) {
      const seen = sight.units[i] as Seen;
      stand(view, packing, seen.place, seen, end);
      put(bunch, i, end, seen, 0, 0);
      bunch.openness(i, wobble.tone);
      addBlot(view, seen, end);
    }
    addCurtains(view, sight);
    view.landed = bunch.count;
    finish(view, bunch, false);
  }

  function writeMoving(view: SlotView, bunch: Bunch, now: number): void {
    const { stands, heading, product, knock } = view;
    const packing = packingOf(view);
    const spec = packages.get(products.get(product as ProductId).package);
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    // Light and shade follow those who stand there now, not those who will.
    const placesNow = stands.map((one) => placeNow(packing, one, now));
    see(view, [...new Set(placesNow.filter((place) => place >= 0))]);
    const seenAt = new Map(view.sight?.units.map((seen) => [seen.place, seen]));
    bunch.resize(stands.length);
    blots.length = 0;
    let isFar = false;
    // Those in the air come last, so that the outline goes around what stands there.
    const isFlying = ({ flight }: Stand) => flight !== null && now < flight.lands;
    const flying = stands.filter(isFlying).length;
    view.landed = stands.length - flying;
    let [standing, coming] = [0, view.landed];

    stands.forEach((one, nth) => {
      const { flight, place } = one;
      const i = isFlying(one) ? coming++ : standing++;
      const seen = seenAt.get(placesNow[nth] as number) ?? null;
      offsetOf(one, now, offset);
      if (knock && !(flight && now < flight.lands)) offset.y -= knock.depth * give((now - knock.since) / KNOCKS);
      stand(view, packing, place, seen, end);
      let squash = 0;
      [around.depth, around.ceiling, around.cover, around.beside] = IN_THE_OPEN;
      if (flight && now < flight.lands) {
        let over: number | undefined;
        const out = spec.d / 2 + BEFORE - (packing.places[place]?.z ?? 0) - offset.z;
        if (now < flight.lands - PUSH) {
          const source = sources.get(flight.source);
          if (source) over = source(start, now, around) ?? undefined;
          else copyPose(end, start);
          if (now > flight.leaves) [around.depth, around.ceiling, around.cover, around.beside] = IN_THE_OPEN;
          isFar = true;
        }
        // Its place moves on while it is pushed by the next one.
        copyPose(end, goal);
        flyIn(start, goal, now - flight.leaves, flight.lands - flight.leaves, out, sin, cos, end, over);
      } else if (flight) squash = SQUASH * give((now - flight.lands) / SETTLE);
      put(bunch, i, end, seen, seen ? offset.z - rowShift(packing, place, seen.place) : 0, squash);
      // In the air it is like any other.
      bunch.openness(i, 1 - (1 - wobble.tone) * (flight ? Math.min(1, Math.max(0, (now - flight.lands) / SETTLE)) : 1));
      if (seen) addBlot(view, seen, end);
    });
    if (view.sight) addCurtains(view, view.sight);
    finish(view, bunch, isFar);
  }

  /** Metres between two places of a lane, towards the front. */
  const rowShift = ({ places }: Packing, from: number, to: number) => (places[to]?.z ?? 0) - (places[from]?.z ?? 0);

  /** Where the unit of a place stands, with its little irregularity and `offset`. */
  function stand(view: SlotView, packing: Packing, place: number, seen: Seen | null, target: Pose): void {
    const { heading, lift, pulled, product, place: { front, w, piece, level, index } } = view;
    const at = packing.places[place];
    if (!at) return;
    const spec = packages.get(products.get(product as ProductId).package);
    // Somebody has reached in where the first ones are gone or a neighbour is missing.
    const share = seen && (seen.left < 0.5 || seen.right < 0.5 || (pulled > 0 && seen.cover <= 0)) ? 1 : NEAT;
    wobbleOf(seedOf(piece, level, index), place, spec, share, w / packing.columns - spec.w, wobble);
    const [x, z] = [at.x + wobble.x + offset.x, at.z + wobble.z + offset.z];
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    standAt(target, front.x + cos * x + sin * z, front.y + at.y + offset.y + lift, front.z - sin * x + cos * z, heading + wobble.turn, packing.lean);
  }

  function put(bunch: Bunch, i: number, { x, y, z, qx, qy, qz, qw }: Pose, seen: Seen | null, ahead: number, squash: number): void {
    bunch.place(i, x, y, z, qx, qy, qz, qw);
    if (seen) bunch.shelf(i, seen.depth - ahead, seen.ceiling, seen.cover, besideOf(seen.left, seen.right, seen.isUnder, seen.cornerLeft, seen.cornerRight), seen.reach);
    else bunch.shelf(i, around.depth, around.ceiling, around.cover, around.beside, 0.5);
    bunch.size(i, 1, squash);
  }

  const blots: number[] = [];
  /** Soft and dark on the board. Only the lowest stand there, and only the first rows are seen. */
  function addBlot({ heading, product, place, lift }: SlotView, seen: Seen, { x, z }: Pose): void {
    const { w, d, round } = packages.get(products.get(product as ProductId).package);
    if (seen.ceiling < (furniture.get(kindOf({ place })).levels?.[place.level]?.h ?? 0) - 0.01 || seen.rank > RANK.top) return;
    blots.push(x, place.front.y + lift, z, heading, w / 2 - 0.002, d / 2 - 0.002, round ? KIND.round : KIND.box, 0.72, 0, 0, 0, 0);
  }

  function addCurtains({ heading, lift, place: { piece, level, front } }: SlotView, { curtains }: Sight): void {
    const levels = furniture.get(kindOf({ place: { piece } })).levels ?? [];
    const h = levels[level]?.h ?? 0;
    const kind = level === levels.length - 1 ? KIND.topCurtain : KIND.curtain;
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    for (const { x, w, depth, cover, reach, left, right } of curtains) {
      blots.push(front.x + cos * x - sin * depth, front.y + lift, front.z - sin * x - cos * depth, heading, w / 2, h / 2, kind, closedOf(left, right), depth, h, cover, reach);
    }
  }

  function finish(view: SlotView, bunch: Bunch, isFar: boolean): void {
    if (blots.length === bunch.shades.length) bunch.shades.set(blots);
    else bunch.shades = new Float32Array(blots);
    const { heading, place: { front: { x, y, z }, w, level } } = view;
    const { d = 0.4, h = 0.3 } = furniture.get(kindOf(view)).levels?.[level] ?? {};
    bunch.bounds(x - (Math.sin(heading) * d) / 2, y + h / 2, z - (Math.cos(heading) * d) / 2, isFar ? 3 : Math.hypot(w, h, d) / 2 + 0.03);
  }

  function outline(view: SlotView): void {
    const { bunch, mark, sight } = view;
    if (!bunch || !sight) return;
    if (mark === null) {
      if (bunch.isMarked) bunch.mark(0, 0);
      return;
    }
    if (mark === 'all') return bunch.mark(0, Math.min(bunch.count, view.landed));
    // The one a hand would take next is the first of the taken places.
    const next = view.stands[0]?.place;
    bunch.mark(sight.units.findIndex(({ place }) => place === next), 1);
  }

  function markOf({ place: { id, piece } }: SlotView): SlotView['mark'] {
    if (marked === null) return null;
    if ('display' in marked) return marked.display === piece ? 'all' : null;
    return marked.slot === id ? marked.part : null;
  }

  function follow(shop: ShopState, places: SlotPlaces, now: number, liftOf: (piece: number) => number): void {
    clock = now;
    if (places !== known || isNew) {
      known = places;
      pieceKind.clear();
      for (const { id, kind } of Object.values(shop.furniture)) pieceKind.set(id, kind);
      meet(shop, places);
    }
    if (isJump) for (const view of moving) view.until = 0;
    for (const [id, view] of all) {
      const { slot } = view;
      if (slot.product === view.product && slot.count === view.count && slot.pulled === view.pulled && !(hints.size > 0 && hints.has(id))) {
        const lift = view.bunch ? liftOf(view.place.piece) : 0;
        if (lift !== view.lift) {
          view.lift = lift;
          moving.add(view);
        }
        continue;
      }
      rearrangeSlot(view, now);
      changed.add(view);
    }
    if (changed.size > 0 || stale.size > 0) {
      // First what everybody sees by themselves, then with what stands beside them.
      for (const view of changed) see(view, placesOf(view));
      for (const { place: { left, right } } of changed) for (const id of [left, right]) if (id) stale.add(id);
      for (const id of stale) {
        const view = all.get(id);
        if (view) changed.add(view);
      }
      for (const view of changed) {
        see(view, placesOf(view));
        dress(view);
        write(view, now);
        moving.delete(view);
        if (view.until > now) moving.add(view);
      }
      changed.clear();
      stale.clear();
    }
    for (const view of moving) {
      if (now >= view.until) {
        for (const one of view.stands) {
          one.slides = [];
          one.flight = null;
        }
        view.knock = null;
        see(view, placesOf(view));
        moving.delete(view);
        // The neighbours have looked at it while it was moving.
        for (const id of [view.place.left, view.place.right]) if (id) stale.add(id);
      }
      write(view, now);
    }
    if (isMarkDue) {
      for (const view of all.values()) {
        const mark = markOf(view);
        if (mark === view.mark) continue;
        view.mark = mark;
        outline(view);
      }
      isMarkDue = false;
    }
    if (moving.size === 0) sources.clear();
    fresh.clear();
    hints.clear();
    isNew = false;
    isJump = false;
  }

  const hintOf = (slot: string): Hints => {
    let hint = hints.get(slot);
    if (!hint) hints.set(slot, (hint = { arrivals: [], gone: [], before: new Map(), wave: null }));
    return hint;
  };

  const slots: Slots = {
    follow, all,
    isCalm: false,
    reset() {
      for (const { bunch } of all.values()) if (bunch) crowd.remove(bunch);
      all.clear();
      moving.clear();
      hints.clear();
      sources.clear();
      isNew = true;
    },
    get: (id) => all.get(id),
    expect(slot, units, source) {
      units.forEach(({ place, leaves, lands }, i) => {
        sources.set(nextSource, source(i));
        hintOf(slot).arrivals.push({ place, leaves, lands, source: nextSource++ });
      });
    },
    heightOf(slot) {
      const view = all.get(slot);
      return (view && furniture.get(kindOf(view)).levels?.[view.place.level]?.h) ?? 0;
    },
    release(slot, places) {
      const hint = hintOf(slot);
      for (const place of places) {
        // It may have come only a moment ago.
        const at = hint.arrivals.findIndex((arrival) => arrival.place === place);
        if (at >= 0) hint.arrivals.splice(at, 1);
        else hint.gone.push(hint.before.get(place) ?? place);
      }
    },
    renumber(slot, from, to) {
      const hint = hintOf(slot);
      const next = new Map(from.map((place, i) => [place, to[i] as number]));
      for (const arrival of hint.arrivals) arrival.place = next.get(arrival.place) ?? arrival.place;
      hint.before = new Map(from.map((place, i) => [to[i] as number, hint.before.get(place) ?? place]));
    },
    wave(slot, wave) {
      hintOf(slot).wave = wave;
    },
    placesOf(slot) {
      const view = all.get(slot);
      if (!view?.slot.product || view.slot.count === 0) return [];
      const { place: { level }, slot: { product, pulled, count } } = view;
      return takenPlaces(slotPacking(kindOf(view), level, product), pulled, count);
    },
    knock(slot, strength) {
      const view = all.get(slot);
      if (!view || slots.isCalm || view.stands.length === 0) return;
      view.knock = { depth: GIVES * strength, since: clock };
      view.until = Math.max(view.until, clock + KNOCKS);
      moving.add(view);
    },
    settle() {
      isJump = true;
      hints.clear();
    },
    poseOf(slot, product, at, target) {
      const view = all.get(slot);
      if (!view) return false;
      const packing = slotPacking(kindOf(view), view.place.level, product);
      const place = packing.places[at];
      if (!place) return false;
      const { x, y, z } = view.place.front;
      const [sin, cos] = [Math.sin(view.heading), Math.cos(view.heading)];
      standAt(target, x + cos * place.x + sin * place.z, y + place.y, z - sin * place.x + cos * place.z, view.heading, packing.lean);
      return true;
    },
    mark(target) {
      marked = target;
      isMarkDue = true;
    },
    get count() {
      let count = 0;
      for (const { stands } of all.values()) count += stands.length;
      return count;
    },
  };
  return slots;
}
