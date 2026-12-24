/** One package between the basket of a customer and their bag. */
import type { ProductId } from '../../data/types';
import type { Goods, Unit } from '../../render/goods/types';
import { createMover, type Mover } from './mover';
import { askew } from './places';

export interface Ware {
  readonly id: number;
  readonly product: ProductId;
  readonly customer: number;
  /** What is drawn. */
  unit: Unit;
  readonly mover: Mover;
  /** Metres from the scanner after the last tick but one, and after the last, and in the last picture. */
  was: number;
  now: number;
  drawn: number;
  /** Metres from the middle line of the belt. */
  readonly side: number;
  /** Radians it lies askew on it. */
  readonly turn: number;
  isUnwanted: boolean;
  /** It lies in the pan of the scale, or is on its way there. */
  isOnScale: boolean;
}

export interface NewWare extends Pick<Ware, 'id' | 'product' | 'customer'> {
  at?: number;
  side?: number;
  isUnwanted?: boolean;
}

/** Radians between two things that lie as crooked as can be, one to each side. */
const TURNED = 0.32;

export function createWare(goods: Goods, { id, product, customer, at = 0, side = 0, isUnwanted = false }: NewWare): Ware {
  const ware: Ware = {
    id, product, customer, side, isUnwanted, isOnScale: false, was: at, now: at, drawn: Number.NaN, turn: askew(id, 0) * TURNED,
    unit: goods.unit(product, 'till', true),
    mover: createMover((place) => ware.unit.moveTo(place)),
  };
  return ware;
}
