/** What one can point at behind a counter: goods, compartments of the drawer, the tray, and the basket with what goes back. */
import { Matrix4, Vector3 } from 'three';
import type { Ctx } from '../../app';
import { products } from '../../data/index';
import { sizeOf } from '../../render/people/things';
import { isNote, PIECES, type Piece as Money } from '../../shared/coins';
import { formatMoney } from '../../shared/money';
import { headingOfTurn } from '../../shared/heading';
import { priceAtTill } from '../../sim/state/prices';
import { missingChange, pointOnBelt } from '../../sim/state/tills';
import type { AimBox, Target, Thing } from '../interact/things';
import type { Counter } from './counter';
import type { TypeKey } from './keys';
import { PICTURES } from './pictures';
import type { Serving } from './serving';

declare module '../interact/things' {
  interface Targets {
    /** Something on the belt that is to be rung up now. */
    ware: { till: number; unit: number };
    /** A compartment of the open drawer. */
    money: { till: number; piece: Money };
    /** The tray with what the customer has laid there, the imprinter, the open hand, the basket with what nobody wanted. */
    deal: { till: number; part: 'tray' | 'imprinter' | 'palm' | 'returns' };
    /** One of the keys with pictures, from 0 on. */
    picture: { till: number; place: number };
    /** A key of the till, while a price is typed. */
    figure: { till: number; key: TypeKey };
  }
}

/** Half the size of a compartment, in metres, and how high above it one can point. */
const COMPARTMENT = { coin: { w: 0.026, d: 0.042 }, note: { w: 0.039, d: 0.066 }, h: 0.008 };
/** Around goods: they stand close together, and the nearest one wins. */
const MARGIN = 0.02;
/** Metres around the player within which such a basket can be pointed at. */
const NEAR = 3.5;

const matrix = new Matrix4();
const at = new Vector3();
const headingOf = ({ elements: e }: Matrix4): number => Math.atan2(e[8] as number, e[10] as number);

function boxAt(target: Target, place: Matrix4, half: { w: number; h: number; d: number }, more: Partial<AimBox> = {}): AimBox {
  at.setFromMatrixPosition(place);
  return { target, x: at.x, y: at.y + half.h, z: at.z, heading: headingOf(place), halfW: half.w, halfH: half.h, halfD: half.d, ...more };
}

export function createWares(serving: Serving): Thing<'ware'> {
  let marked: { highlight(isOn: boolean): void } | null = null;
  return {
    kind: 'ware',
    asked: 'frame',
    *boxes({ sim: { state } }) {
      const { counter, till, visit } = serving;
      const piece = till && state.shop.furniture[till.id];
      if (!piece || visit?.stage !== 'goods') return;
      for (const thing of till.belt) {
        if (thing.customer !== visit.customer) continue;
        const { w, h, d } = sizeOf(thing.unit.product);
        const drawn = counter?.belt.wares.get(thing.id)?.mover.place;
        const { x, y, z } = pointOnBelt(piece, thing);
        const place = drawn ?? matrix.makeRotationY(headingOfTurn(piece.rot)).setPosition(x, y, z);
        yield boxAt({ kind: 'ware', till: till.id, unit: thing.id }, place, { w: w / 2, h: h / 2, d: d / 2 }, { piece: till.id, margin: MARGIN });
      }
    },
    describe({ sim: { state } }, { till, unit }) {
      const thing = state.tills[till]?.belt.find(({ id }) => id === unit);
      if (!thing) return null;
      return { title: products.get(thing.unit.product).name, ...(!thing.torn && { detail: `ƒ${formatMoney(priceAtTill(state, thing.unit))}` }) };
    },
    mark(_, target) {
      const next = target ? (serving.counter?.belt.wares.get(target.unit)?.unit ?? null) : null;
      if (next === marked) return;
      marked?.highlight(false);
      next?.highlight(true);
      marked = next;
    },
  };
}

const NAMES: Readonly<Record<Money, string>> = {
  5: '5 cents', 10: '10 cents', 20: '20 cents', 50: '50 cents', 100: '1 florin', 200: '2 florins', 500: '5 florins', 1000: '10 florins', 2000: '20 florins', 5000: '50 florins',
};

export function createMoney(serving: Serving): Thing<'money'> {
  function* boxes(): Generator<AimBox> {
    const { counter, till, visit } = serving;
    if (!counter || !till || visit?.stage !== 'cash' || !counter.drawer.isOpen) return;
    for (const piece of PIECES) {
      const { w, d } = COMPARTMENT[isNote(piece) ? 'note' : 'coin'];
      yield boxAt({ kind: 'money', till: till.id, piece }, counter.drawer.socket(piece, matrix), { w, h: COMPARTMENT.h, d }, { piece: till.id, margin: 0.006 });
    }
  }
  return {
    kind: 'money',
    asked: 'frame',
    boxes,
    describe: (_, { piece }) => ({ title: NAMES[piece] }),
    // On the other side are the tray and the hand that waits.
    among: (_, { till }) => ({ key: `drawer ${till}`, boxes: [...boxes()], side: 'left' }),
  };
}

/** Keys lean back, boxes stand upright: this one is around the whole of it. */
const PICTURE = { halfW: 0.029, halfH: 0.018, halfD: 0.031 };

export function createPictures(serving: Serving): Thing<'picture'> {
  return {
    kind: 'picture',
    asked: 'frame',
    *boxes() {
      const { counter, till, visit } = serving;
      if (!counter?.scale.hasKeys || !till || visit?.stage !== 'goods') return;
      for (let place = 0; place < PICTURES; place++) {
        const { x, y, z } = at.setFromMatrixPosition(counter.scale.keyAt(place, matrix));
        yield { target: { kind: 'picture', till: till.id, place }, x, y, z, heading: counter.desk.heading, ...PICTURE, piece: till.id, margin: 0.003 };
      }
    },
    describe(_, { place }) {
      const product = serving.counter?.scale.pictures[place];
      return product ? { title: products.get(product).name } : null;
    },
    mark: (_, target) => serving.counter?.scale.mark(target?.place ?? null),
  };
}

export function createFigures(serving: Serving): Thing<'figure'> {
  function* boxes(): Generator<AimBox> {
    const { counter, till, typing } = serving;
    if (!counter || !till || typing.unit === null) return;
    for (const { key, ...box } of counter.keys) yield { target: { kind: 'figure', till: till.id, key }, ...box, piece: till.id };
  }
  return {
    kind: 'figure',
    asked: 'frame',
    boxes,
    among: (_, { till }) => ({ key: `keys ${till}`, boxes: [...boxes()] }),
  };
}

export function createDeals(ctx: Ctx, serving: Serving, counters: ReadonlyMap<number, Counter>): Thing<'deal'> {
  return {
    kind: 'deal',
    asked: 'frame',
    *boxes() {
      const { pose } = ctx.player;
      for (const { desk, returns } of counters.values()) {
        if (returns.count === 0 || Math.hypot(desk.piece.x - pose.x, desk.piece.z - pose.z) > NEAR) continue;
        yield boxAt({ kind: 'deal', till: desk.id, part: 'returns' }, returns.stands, { w: 0.21, h: 0.12, d: 0.15 }, { margin: 0.04 });
      }
      const { counter, till, visit } = serving;
      if (!counter || !till || !visit) return;
      const { desk } = counter;
      if (visit.stage === 'cash') {
        yield boxAt({ kind: 'deal', till: till.id, part: 'tray' }, desk.socket('tray', matrix), { w: 0.13, h: 0.015, d: 0.085 }, { piece: till.id, margin: 0.02 });
        // Until there is enough in it one means the coins behind it, and not the hand.
        const palm = visit.given.length > 0 && missingChange(visit) <= 0 ? ctx.view.hands?.placeOf('left', 'palm', matrix) : null;
        if (palm) yield boxAt({ kind: 'deal', till: till.id, part: 'palm' }, palm, { w: 0.045, h: 0.025, d: 0.065 });
      }
      if (visit.stage === 'card') yield boxAt({ kind: 'deal', till: till.id, part: 'tray' }, desk.socket('tray', matrix), { w: 0.13, h: 0.015, d: 0.085 }, { piece: till.id, margin: 0.02 });
      if (visit.stage === 'card' || visit.stage === 'laid') yield boxAt({ kind: 'deal', till: till.id, part: 'imprinter' }, desk.socket('imprinter', matrix), { w: 0.14, h: 0.03, d: 0.075 }, { piece: till.id, margin: 0.02 });
    },
    describe: (_, { part }) => (part === 'returns' ? { title: 'Left behind', detail: 'It has to go back' } : null),
  };
}
