/** Price tags in the rails of the shelves, and pale cards where a slot is kept for something that has run out. */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { ProductId } from '../../data/types';
import { headingOfTurn } from '../../shared/heading';
import type { SlotPlace, SlotPlaces } from '../../sim/state/displays';
import { faceOf, priceOf, type TagFace } from '../../sim/state/prices';
import type { Slot } from '../../sim/state/shop';
import type { WorldState } from '../../sim/types';
import type { Furniture } from '../furniture';
import type { Solid, Solids } from '../solids/solids';
import type { Layers } from './layers';
import { FLIP, KNOCKS } from './pace';
import { CARD_SHAPE, TAG, TAG_SIZE } from './plates';
import { onRail } from './rail';

/** What is printed on the tags of a product. All its slots share it. */
interface Print {
  product: ProductId;
  price: number;
  face: TagFace;
  layer: number;
  /** Turns that are still to go; the last one ends with its front to us. */
  turns: number;
  /** Its number rolls and is here at this moment; null while it says what is printed. */
  rolls: number | null;
  slots: number;
}

/** Somebody turns the tags of this product by hand. */
export interface Turned {
  product: ProductId;
  /** Notches. */
  count: number;
}

interface Tag {
  place: Readonly<SlotPlace>;
  slot: Slot;
  product: ProductId;
  tag: Solid;
  /** Where it is when it does not turn. */
  rest: Matrix4;
  card: Solid | null;
  isMarked: boolean;
  /** Its board has given way since then: it nods. */
  knock: { strength: number; since: number } | null;
}

export interface Tags {
  follow(state: WorldState, places: SlotPlaces, now: number): void;
  /** Some price has changed, or what people think of it. */
  check(turned?: Turned): void;
  reset(): void;
  mark(slot: string | null): void;
  /** The board it hangs on gives way, by up to 1. */
  knock(slot: string, strength: number): void;
  isCalm: boolean;
  readonly count: { tags: number; cards: number };
  /** After a lost context: everything once more. */
  restore(): void;
}

/** Draws what stands on them, see tagprint.ts. */
export interface TagPrinter {
  /** `shown` lies between two prices while the number rolls to `cents`. */
  tag(product: ProductId, cents: number, face: TagFace, shown?: number): OffscreenCanvas;
  card(product: ProductId): OffscreenCanvas;
}

export interface TagsOptions {
  /** With the pictures of `layers` on them. */
  solids: Solids;
  layers: Layers;
  furniture: Furniture;
  /** Prices are printed at once: its letters have to be there. */
  printer: TagPrinter;
}

/** Prices move by themselves too, a little every day: so many products are looked at in every picture. */
const LOOKS = 4;
/** A tag goes on nodding for so much longer than its board. */
const NODS = 2.2;
/** More turns than this are never due: whoever spins the wheel sees the number run, and the end of it at once. */
const MOST_TURNS = 4;
/** Turns per second: so many for each that is due, but not more than one can see, and never slower than the last bit of one. */
const [PER_TURN, FASTEST, SLOWEST] = [9, 14, 0.55 / FLIP];
/** The number goes this part of its way per second, and at least so many cents. */
const [ROLLS, LEAST] = [16, 14];
/** How much a tag swings after it has turned, compared to one on a board that is hit. */
const SWINGS = 0.35;
/** Metres from the face of the rail to the front of its lips, over which the tag hangs, and how much lower than its middle. */
const LIPS = 0.0088;
const LOWER = 0.006;
/** Metres the card stands behind the front edge, and radians it leans back. */
const CARD_BEHIND = 0.07;
const CARD_LEAN = 0.22;

export function createTags({ solids, layers, furniture, printer }: TagsOptions): Tags {
  const all = new Map<string, Tag>();
  const prints = new Map<ProductId, Print>();
  /** What is printed on the cards of empty slots. */
  const cards = new Map<ProductId, { layer: number; slots: number }>();
  const free: number[] = [];
  const turning = new Set<Print>();
  let next = 0;
  let known: SlotPlaces | null = null;
  let isDue = true;
  let turned: Turned | null = null;
  let looked = 0;
  let marked: string | null = null;
  let clock = 0;
  const [step, spot] = [new Matrix4(), new Matrix4()];
  const [point, scale] = [new Vector3(), new Vector3(1, 1, 1)];
  const turn = new Quaternion();
  const ACROSS = new Vector3(1, 0, 0);

  const takeLayer = () => free.pop() ?? next++;

  const drawPrint = ({ product, price, face, layer, rolls }: Print) => layers.put(printer.tag(product, price, face, rolls ?? price), layer);

  function printOf(state: WorldState, product: ProductId): Print {
    let one = prints.get(product);
    if (!one) {
      one = { product, price: priceOf(state, product), face: faceOf(state, product), layer: takeLayer(), turns: 0, rolls: null, slots: 0 };
      prints.set(product, one);
      drawPrint(one);
    }
    return one;
  }

  function addCard(one: Tag): void {
    const { product } = one;
    let used = cards.get(product);
    if (!used) {
      cards.set(product, (used = { layer: takeLayer(), slots: 0 }));
      layers.put(printer.card(product), used.layer);
    }
    used.slots++;
    one.card = solids.add(CARD_SHAPE, spot.identity(), { shadow: false });
    one.card.label(used.layer);
  }

  /** What nobody shows any more makes room for others. */
  function removeCard(one: Tag): void {
    const used = cards.get(one.product);
    if (!one.card || !used) return;
    one.card.remove();
    one.card = null;
    if (--used.slots > 0) return;
    cards.delete(one.product);
    free.push(used.layer);
  }

  /** The price may have changed: the old one stays on the front until the tag has turned half, or the number rolls. */
  function look(state: WorldState, one: Print): void {
    const [price, face] = [priceOf(state, one.product), faceOf(state, one.product)];
    // The face follows by itself while it turns.
    if (price === one.price && (face === one.face || one.turns > 0)) return;
    const by = one.product === turned?.product ? turned.count : 0;
    if (tags.isCalm) {
      Object.assign(one, { price, face });
      drawPrint(one);
      return;
    }
    if (by > 0) one.rolls ??= one.price;
    one.price = price;
    one.turns = Math.min(MOST_TURNS, one.turns + Math.max(1, by));
    turning.add(one);
  }

  const lessBy = (turns: number, dt: number) => Math.max(0, turns - Math.min(FASTEST, Math.max(SLOWEST, PER_TURN * turns)) * dt);

  /** Between two pictures. */
  function turnOn(state: WorldState, one: Print, dt: number): void {
    const { turns, rolls, price } = one;
    one.turns = lessBy(turns, dt);
    const isEdgeOn = Math.floor(turns + 0.5) !== Math.floor(one.turns + 0.5);
    if (isEdgeOn) one.face = faceOf(state, one.product);
    if (rolls !== null) {
      const way = price - rolls;
      const by = Math.max(LEAST * dt, Math.abs(way) * (1 - Math.exp(-ROLLS * dt)));
      one.rolls = Math.abs(way) <= by ? null : rolls + Math.sign(way) * by;
    }
    if (isEdgeOn || rolls !== null) drawPrint(one);
  }

  /** In the middle of its slot, on the rail of its board. */
  function stand(one: Tag): void {
    const { place: { front }, rest, tag, card } = one;
    const heading = headingOfTurn(front.rot);
    onRail(furniture, one.place, -LOWER, LIPS, rest);
    tag.moveTo(rest);
    if (!card) return;
    spot.makeRotationY(heading).multiply(step.makeRotationX(-CARD_LEAN));
    spot.setPosition(front.x - Math.sin(heading) * CARD_BEHIND, front.y, front.z - Math.cos(heading) * CARD_BEHIND);
    card.moveTo(spot);
  }

  /** Its lower edge swings out of the rail and falls back. */
  function nod(one: Tag, now: number): void {
    const { knock } = one;
    if (!knock) return;
    const t = (now - knock.since) / (KNOCKS * NODS);
    if (t >= 1) one.knock = null;
    const angle = t >= 1 ? 0 : -0.5 * knock.strength * Math.abs(Math.sin(2 * Math.PI * t)) * (1 - t) ** 2;
    turn.setFromAxisAngle(ACROSS, angle);
    // Around its upper edge.
    const half = TAG_SIZE.h / 2;
    step.compose(point.set(0, half - half * Math.cos(angle), -half * Math.sin(angle) + 0.0005), turn, scale);
    if (t >= 1) one.tag.moveTo(one.rest);
    else one.tag.moveTo(spot.multiplyMatrices(one.rest, step));
  }

  /** Around its middle line; the lower edge comes out of the rail towards us. */
  function flip(one: Tag, turns: number): void {
    const t = 1 - (turns - Math.floor(turns));
    const angle = Math.PI * (t < 0.5 ? t : t - 1);
    turn.setFromAxisAngle(ACROSS, -angle);
    step.compose(point.set(0, 0, 0.0005 + (Math.abs(Math.sin(angle)) * TAG_SIZE.h) / 2), turn, scale);
    one.tag.moveTo(spot.multiplyMatrices(one.rest, step));
  }

  function remove(id: string, one: Tag): void {
    removeCard(one);
    one.tag.remove();
    all.delete(id);
    const used = prints.get(one.product);
    if (!used || --used.slots > 0) return;
    prints.delete(one.product);
    turning.delete(used);
    free.push(used.layer);
  }

  function meet(state: WorldState, places: SlotPlaces): void {
    for (const [id, one] of all) {
      const place = places.get(id);
      const slot = place && state.shop.furniture[place.piece]?.slots[place.level]?.[place.index];
      if (!place || slot !== one.slot) remove(id, one);
      else {
        one.place = place;
        stand(one);
      }
    }
  }

  function followSlot(state: WorldState, id: string, place: Readonly<SlotPlace>): void {
    const slot = all.get(id)?.slot ?? state.shop.furniture[place.piece]?.slots[place.level]?.[place.index];
    let one = all.get(id);
    if (!slot) return;
    if (one && one.product !== slot.product) {
      remove(id, one);
      one = undefined;
    }
    if (!slot.product) return;
    const wantsCard = slot.count === 0;
    if (one && wantsCard === (one.card !== null)) return;
    const used = printOf(state, slot.product);
    if (!one) {
      one = { place, slot, product: slot.product, tag: solids.add(TAG, spot.identity(), { shadow: false }), rest: new Matrix4(), card: null, isMarked: false, knock: null };
      one.tag.label(used.layer);
      used.slots++;
      all.set(id, one);
    }
    if (wantsCard) addCard(one);
    else removeCard(one);
    stand(one);
  }

  const tags: Tags = {
    isCalm: false,
    follow(state, places, now) {
      if (places !== known) {
        known = places;
        meet(state, places);
      }
      for (const [id, place] of places) followSlot(state, id, place);

      if (isDue) for (const one of prints.values()) look(state, one);
      else {
        let i = 0;
        for (const one of prints.values()) {
          if (i >= looked && i < looked + LOOKS) look(state, one);
          i++;
        }
        looked = looked + LOOKS >= prints.size ? 0 : looked + LOOKS;
      }
      isDue = false;
      turned = null;

      const dt = now - clock;
      clock = now;
      if (turning.size > 0) {
        for (const one of all.values()) {
          const used = prints.get(one.product) as Print;
          if (!turning.has(used) || used.turns === 0) continue;
          const left = lessBy(used.turns, dt);
          flip(one, left);
          if (left === 0) one.knock = { strength: SWINGS, since: now };
        }
        for (const one of turning) {
          turnOn(state, one, dt);
          if (one.turns === 0 && one.rolls === null) turning.delete(one);
        }
      }
      for (const [id, one] of all) {
        if (one.knock) nod(one, now);
        if (one.isMarked === (id === marked)) continue;
        one.isMarked = id === marked;
        one.tag.highlight(one.isMarked);
      }
    },
    check(by) {
      isDue = true;
      if (by) turned = by;
    },
    reset() {
      for (const [id, one] of all) remove(id, one);
      known = null;
    },
    mark(slot) {
      marked = slot;
    },
    knock(slot, strength) {
      const one = all.get(slot);
      if (one && !tags.isCalm) one.knock = { strength, since: clock };
    },
    get count() {
      let empty = 0;
      for (const { card } of all.values()) if (card) empty++;
      return { tags: all.size, cards: empty };
    },
    restore() {
      for (const one of prints.values()) drawPrint(one);
      for (const [product, { layer }] of cards) layers.put(printer.card(product), layer);
    },
  };
  return tags;
}
