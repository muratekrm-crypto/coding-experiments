/** Shoppers: what each of them wants, knows, has noticed and is about to do. Kept by systems/minds.ts, moved by movement. */
import type { KindId } from '../../data/kinds';
import type { RemarkKey } from '../../data/text/remarks.keys';
import type { GroupId, ProductId } from '../../data/types';
import type { WorldState } from '../types';
import type { Miss } from './looks';
import type { Exit } from './walking';

export interface Shopper {
  /** Number of its body. */
  id: number;
  kind: KindId;
  /**
   * All its tastes and chances follow from this number, whatever happens around it. So the same person decides the same
   * way in another shop, and two layouts can be compared with the same people.
   */
  luck: number;
  /** Number of whoever of its group came first; its own if it came alone. */
  party: number;
  /** Where in the street it comes from. */
  from: Exit;
  /** −1 does not look at prices, 1 counts every cent. */
  thrift: number;
  /** Cents it can spend, and how many of them on what is not on the list. */
  money: number;
  treats: number;
  needs: Need[];

  doing: Doing;
  /** Tick at which this step is over; 0 if something has to happen first. */
  until: number;
  /** How often others stood in its way during this step. */
  blocked: number;
  /** Is through the first two metres behind the door, in which nobody sees much. */
  arrived: boolean;
  /** What it goes for at the moment. */
  aim: Aim | null;
  /** It has just noticed something, and thinks about it while it walks on. */
  thought: Thought | null;
  /** Not on the list, but tempting: caught its eye on the way to something else, and it will be back for it in a moment. */
  wishes: Wish[];
  /** The slot its eyes are on. */
  gaze: string | null;
  /** Points of the goods in its eye, and of those that were there a moment ago. */
  seen: Record<ProductId, number>;
  /** Products it has thought about and does not want. */
  passed: ProductId[];
  /** Shelves it has looked along: number of the piece × 4 + side. */
  round: number[];
  /** Shelves it has seen from afar while it looked for something, and taken for shelves of something else. */
  skipped: number[];
  /** Shelves they will still look along. Behind the point: what part of the look is left at the shelf from which they are fetching something. */
  searches: number;
  strolls: number;
  /** May still ask somebody, and whom it is asking: the number of a body, 0 for the player. */
  asks: boolean;
  helper: number | null;
  /** Seconds it will still stand in line. */
  patience: number;
  /**
   * Grows whenever something changes what it has an appetite for: its list, what it holds, goes for, thinks about or wishes
   * for. What was worked out before is good until then, so a change that forgets it plays on differently after a save.
   */
  turn: number;
  record: VisitRecord;
}

/**
 * comes     on the pavement, towards the door
 * thinks    decides what comes next
 * goes      to a slot it knows or has noticed
 * compares  stands in front of it
 * reaches   its arm is out
 * stows     puts it into the basket
 * weighs    has it in the hand and finds it too dear
 * returns   puts it back
 * searches  walks to the next shelf
 * scans     stands there and looks along it
 * asks      walks up to somebody who may know
 * listens   is told
 * wonders   scratches its head, and gives up
 * queues    to the end of a line, and in it
 * lingers   there was no room at the end of it: stands about for a moment
 * pays      at the counter
 * leaves    to the door
 * away      on the pavement again
 */
export type Doing =
  | 'comes' | 'thinks' | 'goes' | 'compares' | 'reaches' | 'stows' | 'weighs' | 'returns' | 'searches' | 'scans' | 'asks' | 'listens' | 'wonders'
  | 'queues' | 'lingers' | 'pays' | 'leaves' | 'away';

/** Something on the list. */
export interface Need {
  group: GroupId;
  /** Only this one will do; null if anything of the group is fine. */
  product: ProductId | null;
  units: number;
  /** Units of it in the basket. */
  got: number;
  /** null as long as it is still looking; `got` in the end, or why not. */
  end: 'got' | Miss | null;
  /** The slot at which it expects it, or null. */
  known: string | null;
  /** Has seen it there today, or was told. Otherwise it only remembers. */
  sure: boolean;
  /** What should have stood in an empty place it has seen, or null. */
  gone: ProductId | null;
  /** Tick before which it does something else first, because others stand there. */
  later: number;
}

export interface Aim {
  slot: string;
  product: ProductId;
  /** Which entry of the list it is for, or −1. */
  need: number;
  /** Units it still wants to take. */
  units: number;
  /** The group it goes with, if that made it tempting. */
  because: GroupId | null;
}

export interface Wish {
  slot: string;
  product: ProductId;
  because: GroupId | null;
}

export interface Thought {
  slot: string;
  product: ProductId;
  /** Which entry of the list it is, or −1. */
  need: number;
  /** Tick at which it has made up its mind. */
  until: number;
  /** Its child has pointed at it. */
  child: boolean;
  /** How much it would like to have it, and the group that goes with it and made it want this, if one did. */
  appetite: number;
  because: GroupId | null;
}

/** What it will remember. */
export interface VisitRecord {
  /** Tick at which it came through the door, or 0. */
  entered: number;
  /** Things that happened, each of them once, in their order. */
  causes: RemarkKey[];
  /** Sum of prices, compared with the fair ones, and of how many products. */
  prices: number;
  priced: number;
  /** Sums over all looks: light where it stood, and order of what it saw. */
  light: number;
  order: number;
  looks: number;
  /** Part of the patience that was left, and the service, 0 to 1; null if it never came to that. */
  waiting: number;
  service: number | null;
  /** Units and cents that were paid. */
  units: number;
  cents: number;
  /** Cents for what was not on the list, from the moment it is in the basket. */
  whims: number;
  /** Tick of its last remark, and how many there were. */
  said: number;
  remarks: number;
}

/* ------------------------------------------------------------------ questions */

/** The first entry of the list that this product would settle, or −1. */
export function needFor({ needs }: Shopper, group: GroupId, product: ProductId): number {
  return needs.findIndex((need) => need.end === null && need.group === group && (need.product === null || need.product === product));
}

export function openNeeds({ needs }: Shopper): Need[] {
  return needs.filter(({ end }) => end === null);
}

/** Cents of everything in its hands and basket, at the prices it has seen. */
export function spentBy({ bodies }: Pick<WorldState, 'bodies'>, { id }: Shopper): number {
  const { left = null, right = null } = bodies[id]?.hands ?? {};
  const goods = left?.kind === 'basket' ? left.goods : [];
  const inBasket = goods.reduce((sum, { sticker, seen }) => sum + (sticker ?? seen ?? 0), 0);
  return inBasket + (right?.kind === 'product' ? (right.sticker ?? right.seen ?? 0) : 0);
}
