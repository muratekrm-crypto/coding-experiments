/**
 * The part of the game a director may look at: what anybody in the room could see. What somebody has
 * noticed, how far they don't believe you, what was true and where a hand would really stop are not in
 * these types, so nobody's face can give them away. A test holds the same door shut from the other side.
 */
import type { Due, GameState, PersonId, PersonState, Visit } from '../sim/index.ts';

export type SeenVisit = Omit<Visit, 'signs' | 'doubt' | 'truth' | 'shake' | 'rest' | 'fresh' | 'outcome' | 'wondered' | 'combs' | 'promised' | 'before' | 'today'>
  & { shake: Omit<NonNullable<Visit['shake']>, 'hidden'> | null };

export type SeenState = Omit<Pick<GameState, 'seed' | 'clock' | 'cars' | 'days'>, 'jobs'> & {
  jobs: readonly SeenVisit[];
  echo: Pick<GameState['echo'], 'here'>;
  /** Who is in white today. */
  people: Readonly<Record<PersonId, Pick<PersonState, 'feast'>>>;
  /** Only of those who stand at the gate with it in their hand. */
  desk: { due: readonly Pick<Due, 'car' | 'holds'>[] };
};

/** Nothing outside this list is ever read, here or in what the scenes ask for. */
export const HIDDEN = ['signs', 'doubt', 'truth', 'hidden', 'rest', 'fresh', 'outcome', 'wondered', 'combs', 'promised', 'felt'] as const;

export const seen = (state: GameState): SeenState => state as unknown as SeenState;
