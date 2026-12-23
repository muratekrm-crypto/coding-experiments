/**
 * Florin coins and notes: what is in a purse, how people pay from it, and the change with the fewest pieces.
 * Money that is really there is a list of its pieces, the largest first: ƒ7.50 may be [500, 200, 50].
 */
import { int, weighted, type Rng } from './rng';

/** Every coin and note, in cents. From 500 on they are paper. */
export const PIECES = [5000, 2000, 1000, 500, 200, 100, 50, 20, 10, 5] as const;
export type Piece = (typeof PIECES)[number];

/**
 * How somebody likes to pay in cash. round: a note, or little more than one piece, and takes the change. exact: counts
 * it out to the cent if they can. small: gets rid of as many coins as possible, as children do.
 */
export type Habit = 'round' | 'exact' | 'small';

export function isPiece(cents: unknown): cents is Piece {
  return PIECES.includes(cents as Piece);
}

export function isNote(piece: Piece): boolean {
  return piece >= 500;
}

export function worthOf(pieces: readonly Piece[]): number {
  return pieces.reduce<number>((sum, piece) => sum + piece, 0);
}

export function sorted(pieces: readonly Piece[]): Piece[] {
  return pieces.toSorted((a, b) => b - a);
}

/** The fewest pieces that come to this sum. It has to be a multiple of 5. */
export function smallestChange(cents: number): Piece[] {
  if (!Number.isInteger(cents) || cents < 0 || cents % 5 !== 0) throw new RangeError(`No coins come to ${cents} cents`);
  const change: Piece[] = [];
  let rest = cents;
  for (const piece of PIECES) for (; rest >= piece; rest -= piece) change.push(piece);
  return change;
}

/** What is left of a purse when these are taken out, or null if they are not all in it. */
export function without(purse: readonly Piece[], taken: readonly Piece[]): Piece[] | null {
  const left = [...purse];
  for (const piece of taken) {
    const at = left.indexOf(piece);
    if (at < 0) return null;
    left.splice(at, 1);
  }
  return left;
}

/* ------------------------------------------------------------------ paying */

/** Nobody lays down more than this above the sum. It is the largest note. */
const MOST_ABOVE = PIECES[0];
/** Handing over this much too much is as unpleasant as looking for one more coin. */
const CENTS_LIKE_A_PIECE = 1000;

/** Which sums a purse can lay down, and how. */
interface Sums {
  /** Fewest or most pieces for each multiple of 5, or −1 if it cannot be done. */
  pieces: Int16Array;
  /** The pieces for a sum that can be done. */
  take(cents: number): Piece[];
}

function sumsOf(purse: readonly Piece[], upTo: number, want: 'fewest' | 'most'): Sums {
  const size = Math.floor(upTo / 5) + 1;
  const isBetter = want === 'fewest' ? (a: number, b: number) => a < b : (a: number, b: number) => a > b;
  let pieces: Int16Array = new Int16Array(size).fill(-1);
  pieces[0] = 0;
  const steps = PIECES.map((piece) => {
    const have = purse.reduce((count, other) => count + (other === piece ? 1 : 0), 0);
    const [before, after, used] = [pieces, pieces.slice(), new Uint8Array(size)];
    const step = piece / 5;
    for (let sum = step; sum < size; sum++) {
      for (let many = Math.min(have, Math.floor(sum / step)); many > 0; many--) {
        const rest = before[sum - many * step] as number;
        if (rest < 0 || ((after[sum] as number) >= 0 && !isBetter(rest + many, after[sum] as number))) continue;
        after[sum] = rest + many;
        used[sum] = many;
      }
    }
    pieces = after;
    return { piece, step, used };
  });
  return {
    pieces,
    take(cents) {
      const taken: Piece[] = [];
      let sum = cents / 5;
      for (const { piece, step, used } of steps.toReversed()) {
        for (let many = used[sum] as number, i = many; i > 0; i--) taken.push(piece);
        sum -= (used[sum] as number) * step;
      }
      return sorted(taken);
    },
  };
}

/**
 * What somebody lays on the tray for a sum: pieces from the purse, enough, and none that could stay in the purse. null
 * if there is too little. With `eases` the change comes out even: ƒ20.35 for ƒ10.35.
 */
export function choosePayment(purse: readonly Piece[], cents: number, habit: Habit, eases = false): Piece[] | null {
  const all = worthOf(purse);
  if (cents > all) return null;
  if (cents <= 0) return [];
  const most = Math.min(all, cents + MOST_ABOVE);
  const { pieces, take } = sumsOf(purse, most, habit === 'small' ? 'most' : 'fewest');

  let best = -1;
  let trouble = Infinity;
  for (let sum = cents; sum <= most; sum += 5) {
    const own = pieces[sum / 5] as number;
    if (own < 0) continue;
    const above = sum - cents;
    if (habit === 'small' || (habit === 'exact' && above === 0)) return take(sum);
    // Whoever cannot do it exactly pays like everybody else.
    const cost = own + above / CENTS_LIKE_A_PIECE + (eases ? smallestChange(above).length : 0);
    if (cost < trouble) [best, trouble] = [sum, cost];
  }
  // There always is one: a purse with enough in it, less every piece that is not needed, is above by less than a piece.
  return take(best);
}

/** Exactly this sum from these pieces, the fewest of them, or null if it cannot be done. */
export function payExactly(purse: readonly Piece[], cents: number): Piece[] | null {
  if (cents < 0 || cents % 5 !== 0 || cents > worthOf(purse)) return null;
  const { pieces, take } = sumsOf(purse, cents, 'fewest');
  return (pieces[cents / 5] as number) < 0 ? null : take(cents);
}

/* ------------------------------------------------------------------ purses */

type Weights = Partial<Record<Piece, number>>;

/** How often each piece is found in a purse. */
const NOTES: Weights = { 5000: 1, 2000: 4, 1000: 6, 500: 5 };
const COINS: Weights = { 200: 4, 100: 5, 50: 4, 20: 3, 10: 3, 5: 2 };
const SMALL_COINS: Weights = { 50: 2, 20: 3, 10: 4, 5: 4 };

/** Cents a purse of this kind holds in coins, from and to. */
const IN_COINS: Record<Habit, [number, number]> = { round: [100, 600], exact: [600, 1500], small: [400, 800] };

/** A purse with exactly this much in it, a multiple of 5, as somebody with this habit would carry it. */
export function fillPurse(dice: Rng, cents: number, habit: Habit = 'round'): Piece[] {
  if (!Number.isInteger(cents) || cents < 0 || cents % 5 !== 0) throw new RangeError(`No coins come to ${cents} cents`);
  const [least, most] = IN_COINS[habit];
  const wanted = Math.min(cents, int(dice, least / 5, most / 5) * 5);
  // What notes cannot do is in coins, too.
  const inCoins = Math.min(cents, wanted + ((cents - wanted) % 500));
  const drawn = [...draw(dice, cents - inCoins, NOTES)];
  const inSmall = habit === 'small' ? Math.min(inCoins, most) : 0;
  drawn.push(...draw(dice, inCoins - inSmall, COINS), ...draw(dice, inSmall, SMALL_COINS));
  return sorted(drawn);
}

function draw(dice: Rng, cents: number, weights: Weights): Piece[] {
  const drawn: Piece[] = [];
  let rest = cents;
  while (rest > 0) {
    const fitting = PIECES.filter((piece) => piece <= rest && weights[piece]);
    const piece = weighted(dice, fitting, (candidate) => weights[candidate] ?? 0);
    drawn.push(piece);
    rest -= piece;
  }
  return drawn;
}

/** One coin somebody can spare, no more than this many cents. null if there is none. */
export function spareCoin(purse: readonly Piece[], mostCents: number): Piece | null {
  return purse.reduce<Piece | null>((best, piece) => (piece <= mostCents && !isNote(piece) && piece > (best ?? 0) ? piece : best), null);
}
