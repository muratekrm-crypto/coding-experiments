/** The three who play: what each of them is like, in numbers. What they do with it is in keeper.ts, places.ts and desk.ts. */
import type { Pace } from './body';

export type CharacterId = 'careless' | 'average' | 'expert';

export interface Character {
  id: CharacterId;
  pace: Pace;
  /** How they choose a place for goods: see places.ts. */
  places: 'anywhere' | 'groups' | 'plan';
  /** In the morning they do what the first line of the day sheet asks for, if that is a move: one thing a day. */
  readsSheet?: boolean;
  /** When goods are pulled forward again. */
  facesUp: 'never' | 'mornings' | 'always';
  /** Part of a slot that is still full when they fetch more in the middle of the day. */
  refillsAt: number;
  /** How likely they walk off when somebody has been served, and for how many seconds, whoever waits. */
  wanders: number;
  away: number;
  /** How likely an evening goes by without an order. */
  forgets: number;
  /** Days of sales that should be in the house each morning. */
  covers: number;
  /** Units of something new to begin with, in cartons. */
  tries: number;
  /** Days from the offer of a line to the evening on which they take it, if there is money. */
  hesitates: number;
  /** Part of the coming bills they leave in the till, and part of the cash they are ready to spend on something new. */
  keepsBack: number;
  dares: number;
  /** How likely they buy something just because they like it, on an evening. */
  whims: number;
  /** Percent on top of the fair price. */
  markup: number;
  /** Tags they write by hand at the shelf each morning. */
  writes?: number;
  /** Cartons they leave for the day itself, so that there is something to refill. */
  leaves?: number;
}

export const characters: Record<CharacterId, Character> = {
  careless: {
    id: 'careless', pace: { aim: 0.55, read: 2, perUnit: 1.5, perPiece: 0.8 },
    places: 'anywhere', facesUp: 'never', refillsAt: 0.15, wanders: 0.25, away: 15, forgets: 0.3, covers: 1, tries: 2,
    hesitates: 2, keepsBack: 0, dares: 0.9, whims: 0.25, markup: 0,
  },
  average: {
    id: 'average', pace: { aim: 0.75, read: 2.5, perUnit: 0.95, perPiece: 0.5 },
    places: 'groups', readsSheet: true, facesUp: 'mornings', refillsAt: 0.35, wanders: 0.04, away: 8, forgets: 0.04, covers: 2, tries: 1,
    hesitates: 1, keepsBack: 0.8, dares: 0.6, whims: 0.03, markup: 0,
  },
  expert: {
    id: 'expert', pace: { aim: 0.4, read: 1.2, perUnit: 0.6, perPiece: 0.4 },
    places: 'plan', facesUp: 'always', refillsAt: 0.55, wanders: 0, away: 0, forgets: 0, covers: 2, tries: 1,
    hesitates: 0, keepsBack: 1, dares: 0.85, whims: 0, markup: 0,
  },
};

export const characterIds = Object.keys(characters) as CharacterId[];
