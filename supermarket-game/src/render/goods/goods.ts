/** Everything for sale, put together: slots, cartons, single units and price tags, from the state and the events of a shop. */
import type { PerspectiveCamera, Scene } from 'three';
import { products } from '../../data/index';
import type { ProductId } from '../../data/types';
import type { Sim, SimEvent } from '../../sim/types';
import type { Feet } from '../feet';
import type { Furniture } from '../furniture';
import { inkNumber } from '../material/inks';
import type { Materials } from '../material/materials';
import type { PassHook } from '../passes';
import type { Shapes } from '../solids/shapes';
import { createSolids } from '../solids/solids';
import { createCartons } from './cartons';
import { createBarTrays, type BarTrays } from './bartrays';
import type { Closeups } from './closeup';
import type { Counts } from './counts';
import { createCrowd, type Crowd, type Dress } from './crowd';
import { tellEvent, type Actors } from './events';
import { createHands } from './hands';
import type { Labels } from './labels';
import type { Layers } from './layers';
import type { Shades } from './shades';
import { lookOf } from './shapes';
import { createSlots } from './slots';
import { createStrips } from './strips';
import { createStream } from './stream';
import { createTags, type TagPrinter } from './tags';
import type { Goods } from './types';

export interface AllGoods extends Actors {
  /** What others get to see. */
  readonly offer: Goods;
  readonly crowd: Crowd;
  readonly barTrays: BarTrays;
  /** Once per picture, when the camera and the furniture are in their places. `now` in seconds that pictures have shown. */
  follow(sim: Sim, now: number): void;
  /** `isThere`: a carton that is put down has flown by itself and stands already. */
  tell(sim: Sim, event: SimEvent, now: number, isThere?: boolean): void;
  /** Another shop. */
  reset(): void;
  /** Time has jumped: everything is where it was going. */
  settle(): void;
  /** Reduced movement. */
  setCalm(isCalm: boolean): void;
  readonly counts: Counts;
}

export interface GoodsOptions {
  /** Packages, cartons and the tray; and the tags. */
  shapes: Shapes;
  plates: Shapes;
  labels: Labels;
  closeups?: Closeups;
  layers: Layers;
  printer: TagPrinter;
  shades: Shades;
  materials: Materials;
  world: Scene;
  casters: Scene;
  passes: Set<PassHook>;
  marks: Set<unknown>;
  furniture: Furniture;
  feet: Feet;
  eye: PerspectiveCamera;
  /** Something that stops the sun has moved. */
  touch(z: number, radius: number): void;
}

/** Pictures of a new world until all who carry something have asked for its label: the first one that is shown waits for them. */
const ASKS = 2;

export function createGoods({ shapes, plates, labels, closeups, layers, printer, shades, materials, world, casters, passes, marks, furniture, feet, eye, touch }: GoodsOptions): AllGoods {
  // In the small picture that polished things mirror nobody misses them.
  const batch = { materials, world, casters, passes, marks, mirrored: false, variant: { labels: true } };
  const prints = createSolids({ name: 'cartons', shapes, ...batch, uniforms: { uLabels: labels.uniform } });
  prints.onMove = touch;
  const papers = createSolids({ name: 'tags', shapes: plates, ...batch, uniforms: { uLabels: layers.uniform } });

  const dresses = new Map<ProductId, Dress>();
  let version = labels.version;
  let asks = ASKS;
  const dressOf = (product: ProductId): Dress => {
    let dress = dresses.get(product);
    if (!dress) {
      const { shape, inks: [first, second, third] } = lookOf(product);
      dress = { shape: shapes.has(shape) ? shape : products.get(product).package, inks: [inkNumber(first), inkNumber(second), inkNumber(third), 0], layer: labels.layerOf('label', product) };
      dresses.set(product, dress);
    }
    return dress;
  };

  const crowd = createCrowd({ shapes, materials, uniforms: { uLabels: labels.uniform }, world, passes, marks, dressOf, shades, closeups });
  const slots = createSlots(crowd);
  const hands = createHands(crowd, eye);
  const cartons = createCartons({ prints, crowd, labels, feet, furniture, eye });
  const barTrays = createBarTrays(prints);
  const tags = createTags({ solids: papers, layers, furniture, printer });
  const strips = createStrips(papers, furniture);
  const liftOf = (piece: number) => furniture.get(piece)?.matrix.elements[13] ?? 0;

  const all: AllGoods = {
    slots, hands, cartons, barTrays, tags, crowd, stream: createStream(),
    offer: {
      get isPrinted() {
        return asks === 0;
      },
      mark(target) {
        slots.mark(target && ('slot' in target || 'display' in target) ? target : null);
        tags.mark(target && 'tag' in target ? target.tag : null);
        cartons.mark(target && 'carton' in target ? target.carton : null);
      },
      hold: cartons.hold,
      wave: slots.wave,
      suit: strips.show,
      knock(slot, strength) {
        slots.knock(slot, strength);
        tags.knock(slot, strength);
      },
      unit: (product, kind = 'other', isFetched = false) => hands.unit(product, kind, isFetched),
    },
    follow({ state, derived }, now) {
      if (version !== labels.version) {
        version = labels.version;
        dresses.clear();
        crowd.dressAnew();
      }
      slots.follow(state.shop, derived.slots, now, liftOf);
      barTrays.follow(state.shop, slots.all);
      cartons.follow(state, now);
      hands.follow(now);
      tags.follow(state, derived.slots, now);
      strips.follow(derived.slots, now);
      if (asks > 1 || (asks === 1 && labels.isSettled)) asks--;
    },
    tell: (sim, event, now, isThere = false) => tellEvent(sim, all, event, now, isThere),
    reset() {
      for (const part of [slots, barTrays, cartons, hands, tags, strips]) part.reset();
      asks = ASKS;
    },
    settle() {
      for (const part of [slots, cartons, hands]) part.settle();
    },
    setCalm(isCalm) {
      for (const part of [slots, cartons, hands, tags, strips]) part.isCalm = isCalm;
    },
    get counts() {
      const { cartons: boxes, units, cards } = cartons.count;
      const { hand, basket, bag, till } = hands.counts;
      return { shelf: slots.count, cartons: boxes, carton: units, cards, hand, basket, bag, till };
    },
  };
  return all;
}
