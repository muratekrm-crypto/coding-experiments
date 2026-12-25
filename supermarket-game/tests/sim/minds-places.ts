/**
 * Who wants something, do they find it, wherever it stands? One slot of eight packets on one board and then on another,
 * in the first shop and in the one after it, on the same days with the same people. For tools/lab-attention.mjs and for
 * minds-places.test.ts, which holds it to `limits`.
 */
import { shelvesOf } from '../../src/sim/look/shelves';
import { slotAt } from '../../src/sim/state/displays';
import { slice } from '../../src/data/starts';
import type { ProductId, ShopStart } from '../../src/data/types';
import { products } from '../../src/data/index';
import type { Sim, SimEvent } from '../../src/sim/types';
import type { KindId } from '../../src/data/kinds';
import type { Miss } from '../../src/sim/state/looks';
import { firstMorning, playDay, startShop, TEA } from './minds-lab';

const SUGAR = 'millrace_sugar';
const JAM = 'bramble_end_plum_jam';
/** Two things at a time that everybody has eyes of their own for: that makes two days out of one. They take turns. */
const WANTED: [ProductId, ProductId][] = [[TEA, SUGAR], [JAM, TEA], [SUGAR, JAM]];

export interface Place {
  /** Two slots of the same kind, or only one. */
  spots: string[];
  /** Packets in each of them. */
  packets?: number;
  /** The shelf on the right has been moved to where no lamp reaches. */
  isMoved?: boolean;
}

export type ShopName = 'first' | 'slice';
export type PlaceName = 'the floor' | 'the knees' | 'the hips' | 'the eyes' | 'the top board' | 'the dark corner' | 'a single packet' | 'one in the dark';

/** The two shelves on the back wall: the left one, with the light it has got, and the right one, which can be moved. */
const boards = (level: number): Place['spots'] => [`3:${level}:0`, `3:${level}:1`];
const corner = ['4:3:0'];

/** On ordinary boards, with nothing done about the light. */
export const places: Record<PlaceName, Place> = {
  'the floor': { spots: boards(0) },
  'the knees': { spots: boards(1) },
  'the hips': { spots: boards(2) },
  'the eyes': { spots: boards(3) },
  'the top board': { spots: boards(4) },
  'the dark corner': { spots: corner, isMoved: true },
  'a single packet': { spots: boards(3), packets: 1 },
  'one in the dark': { spots: corner, packets: 1, isMoved: true },
};

/** What part of the grown-ups who want it is to find it there. */
export const limits: Record<PlaceName, [least: number, most: number]> = {
  'the floor': [0, 0.05],
  'the knees': [0.15, 0.35],
  'the hips': [0.6, 0.8],
  'the eyes': [0.85, 1],
  'the top board': [0.3, 0.5],
  'the dark corner': [0, 0.45],
  'a single packet': [0, 0.45],
  'one in the dark': [0, 0.05],
};

/** What the shop starts with, the darkest place along its back wall, and how many packets last for the people of the second day there. */
const shops: Record<ShopName, { shop: ShopStart; dark: number; packets: number }> = {
  first: { shop: firstMorning(), dark: 4.5, packets: 8 },
  slice: { shop: slice, dark: 0.5, packets: 10 },
};

function start(name: ShopName, seed: number, isMoved: boolean): Sim {
  const { shop, dark } = shops[name];
  const furniture = shop.furniture.map((piece) => (isMoved && piece.kind === 'wall_shelf' && piece.x === 2.5 ? { ...piece, x: dark } : piece));
  return startShop({ ...shop, furniture, cartons: [] }, { seed, day: 2 });
}

/** Puts the goods there and nowhere else. What stood there changes places with them. */
function put(sim: Sim, product: ProductId, to: string, packets: number): void {
  const { byId, all } = shelvesOf(sim);
  const at = (id: string) => {
    const shelf = byId.get(id);
    const slot = shelf && slotAt(sim.state.shop, shelf.place);
    if (!slot) throw new Error(`There is no slot ${id}`);
    return slot;
  };
  const target = at(to);
  const old = all.map(({ place }) => place.id).filter((id) => id !== to && at(id).product === product);
  const [first] = old;
  if (first && target.product !== product) Object.assign(at(first), structuredClone(target));
  for (const id of target.product === product ? old : old.slice(1)) Object.assign(at(id), { product: null, count: 0, pulled: 0 });
  Object.assign(target, { product, count: packets, pulled: 0 });
}

export interface Found {
  /** How many had it on their list, and how many of them went home with it. */
  wanted: number;
  got: number;
  /** Why the others did not. */
  missed: Partial<Record<Miss, number>>;
}

export const shareOf = ({ wanted, got }: Found): number => got / Math.max(1, wanted);

export interface Search {
  seeds: number;
  /** Whom to count. */
  who?: (kind: KindId) => boolean;
  /** Looks on at one of the days. */
  watch?: (sim: Sim, seed: number, round: readonly (readonly [ProductId, string])[]) => (events: SimEvent[]) => void;
}

const isAdult = (kind: KindId) => kind !== 'schoolchild';

/** Days with two things in this place: of those who wanted one of them, how many found it? The stock is that of the morning: the last people of the day find only a few left. */
export function findIn(shop: ShopName, { spots, packets = shops[shop].packets, isMoved = false }: Place, { seeds, who = isAdult, watch }: Search): Found {
  const found: Found = { wanted: 0, got: 0, missed: {} };
  for (let seed = 1; seed <= seeds; seed++) {
    const goods = WANTED[seed % WANTED.length] as ProductId[];
    const round = spots.map((spot, i) => [goods[i] as ProductId, spot] as const);
    const sim = start(shop, seed, isMoved);
    for (const [product, to] of round) put(sim, product, to, packets);
    const groups = new Set(round.map(([product]) => products.get(product).group));
    const lists = new Map<number, string[]>();
    const also = watch?.(sim, seed, round);
    playDay(sim, 'clerk', (events) => {
      also?.(events);
        for (const event of events) {
        const shopper = event.type === 'shopper.entered' && who(event.kind) ? sim.state.shoppers[event.id] : undefined;
        if (shopper) {
          lists.set(shopper.id, shopper.needs.flatMap(({ group, product }) => (groups.has(group) && product === null ? [group] : [])));
          // They have only their eyes.
          shopper.asks = false;
        }
        if (event.type !== 'shopper.left') continue;
        for (const group of lists.get(event.id) ?? []) {
          const miss = event.without.find((one) => one.group === group);
          found.wanted++;
          if (miss) found.missed[miss.why] = (found.missed[miss.why] ?? 0) + 1;
          else found.got++;
        }
      }
    });
  }
  return found;
}
