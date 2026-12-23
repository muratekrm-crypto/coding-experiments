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
import { FLIP } from './pace';
import { CARD_SHAPE, TAG, TAG_SIZE } from './plates';

/** What is printed on the tags of a product. All its slots share it. */
interface Print {
  product: ProductId;
  price: number;
  face: TagFace;
  layer: number;
  /** While they turn over: the layer with the old price, and when that began. */
  before: number | null;
  since: number;
  slots: number;
}

interface Tag {
  place: Readonly<SlotPlace>;
  slot: Slot;
  product: ProductId;
  tag: Solid;
  /** Where it is when it does not turn. */
  rest: Matrix4;
  card: Solid | null;
  isTurning: boolean;
  isMarked: boolean;
}

export interface Tags {
  follow(state: WorldState, places: SlotPlaces, now: number): void;
  /** Some price has changed, or what people think of it. */
  check(): void;
  reset(): void;
  mark(slot: string | null): void;
  isCalm: boolean;
  readonly count: { tags: number; cards: number };
  /** After a lost context: everything once more. */
  restore(): void;
}

/** Draws what stands on them, see tagprint.ts. */
export interface TagPrinter {
  tag(product: ProductId, cents: number, face: TagFace): OffscreenCanvas;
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
  let looked = 0;
  let marked: string | null = null;
  const [step, spot] = [new Matrix4(), new Matrix4()];
  const [point, right, scale] = [new Vector3(), new Vector3(), new Vector3(1, 1, 1)];
  const turn = new Quaternion();
  const ACROSS = new Vector3(1, 0, 0);

  const takeLayer = () => free.pop() ?? next++;

  const drawPrint = ({ product, price, face, layer }: Print) => layers.put(printer.tag(product, price, face), layer);

  function printOf(state: WorldState, product: ProductId): Print {
    let one = prints.get(product);
    if (!one) {
      one = { product, price: priceOf(state, product), face: faceOf(state, product), layer: takeLayer(), before: null, since: 0, slots: 0 };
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

  /** The price may have changed: the old one stays on the front until the tag has turned half. */
  function look(state: WorldState, one: Print, now: number): void {
    const [price, face] = [priceOf(state, one.product), faceOf(state, one.product)];
    if (price === one.price && face === one.face) return;
    one.price = price;
    one.face = face;
    if (!tags.isCalm) {
      const t = (now - one.since) / FLIP;
      if (one.before === null) {
        one.before = one.layer;
        one.layer = takeLayer();
        one.since = now;
        turning.add(one);
      } else if (t >= 0.5) {
        // Turned already: once more, and this time from what it shows now.
        free.push(one.before);
        one.before = one.layer;
        one.layer = takeLayer();
        one.since = now;
      }
    }
    drawPrint(one);
  }

  /** In the middle of its slot, on the rail of its board. */
  function stand(one: Tag): void {
    const { place: { piece, level, front }, rest, tag, card } = one;
    const solid = furniture.get(piece);
    const heading = headingOfTurn(front.rot);
    if (solid?.socket(`rail_${level}`, rest)) {
      right.setFromMatrixColumn(rest, 0);
      point.setFromMatrixPosition(rest);
      const along = (front.x - point.x) * right.x + (front.z - point.z) * right.z;
      rest.setPosition(point.addScaledVector(right, along)).multiply(step.makeTranslation(0, -LOWER, LIPS));
    } else {
      // Furniture without a rail: right on the edge of the board.
      rest.makeRotationY(heading).setPosition(front.x + Math.sin(heading) * 0.002, front.y - 0.021, front.z + Math.cos(heading) * 0.002);
    }
    tag.moveTo(rest);
    if (!card) return;
    spot.makeRotationY(heading).multiply(step.makeRotationX(-CARD_LEAN));
    spot.setPosition(front.x - Math.sin(heading) * CARD_BEHIND, front.y, front.z - Math.cos(heading) * CARD_BEHIND);
    card.moveTo(spot);
  }

  /** Around its middle line; the lower edge comes out of the rail towards us. */
  function flip(one: Tag, t: number): void {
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
    free.push(used.layer, ...(used.before === null ? [] : [used.before]));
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
      one = { place, slot, product: slot.product, tag: solids.add(TAG, spot.identity(), { shadow: false }), rest: new Matrix4(), card: null, isTurning: false, isMarked: false };
      one.tag.label(used.before ?? used.layer);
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

      if (isDue) for (const one of prints.values()) look(state, one, now);
      else {
        let i = 0;
        for (const one of prints.values()) {
          if (i >= looked && i < looked + LOOKS) look(state, one, now);
          i++;
        }
        looked = looked + LOOKS >= prints.size ? 0 : looked + LOOKS;
      }
      isDue = false;

      if (turning.size > 0) {
        for (const one of all.values()) {
          const used = prints.get(one.product) as Print;
          if (used.before === null) continue;
          const t = Math.min(1, (now - used.since) / FLIP);
          one.tag.label(t < 0.5 ? used.before : used.layer);
          flip(one, t);
        }
        for (const one of turning) {
          if (now - one.since < FLIP) continue;
          if (one.before !== null) free.push(one.before);
          one.before = null;
          turning.delete(one);
        }
      }
      for (const [id, one] of all) {
        if (one.isMarked === (id === marked)) continue;
        one.isMarked = id === marked;
        one.tag.highlight(one.isMarked);
      }
    },
    check() {
      isDue = true;
    },
    reset() {
      for (const [id, one] of all) remove(id, one);
      known = null;
    },
    mark(slot) {
      marked = slot;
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
