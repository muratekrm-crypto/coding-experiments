/** What a visit lays before you, and what stands on it. It is `Ui`, or whatever a test puts in its place. */
import { BILL, SAYING, dated } from '../../../../content/ui.ts';
import { ASK, CLAIM, SAY } from '../../../../content/words/you.ts';
import { dateOf, notFound } from '../../../../sim/index.ts';
import type { Action, Game, SlotId, Visit } from '../../../../sim/index.ts';
import type { Ask } from '../../../../sim/people/types.ts';
import type { Ui } from '../../../../ui/index.ts';
import type { BillLine, Cost } from '../../../../ui/papers/bill.ts';
import type { Sentence } from '../../../../ui/papers/door.ts';
import type { JobHead } from '../../../../ui/papers/form.ts';
import type { Question } from '../../../../ui/papers/questions.ts';
import type { CardAction } from '../../../../ui/papers/verdict.ts';
import type { Talk } from './talk.ts';

export type Papers = Pick<Ui, 'ask' | 'verdict' | 'say' | 'bill' | 'old' | 'theirs' | 'hear' | 'tin' | 'calendar' | 'tag' | 'hints' | 'covered'>;

/** The first card of the block Sabri has begun. */
const FIRST = 4116;
/** Printed letters have the curly kind. */
const said = (text: string): string => text.replaceAll("'", '’');

const slotOf = ({ content, state }: Game, { car }: Visit, slot: SlotId) => content.cars[state.cars[car]!.model]!.slots[slot]!;

export const nameOf = (game: Game, visit: Visit, slot: SlotId): string => slotOf(game, visit, slot).name;

/** What one costs you, by how new it is. */
export const costOf = (game: Game, visit: Visit, slot: SlotId): Cost => game.content.prices!.kinds[slotOf(game, visit, slot).kind]!.part;

/** The same for a card. Null: what never comes off nobody can sell you either. */
export const priceOf = (game: Game, visit: Visit, slot: SlotId): Cost | null => (slotOf(game, visit, slot).fixed === true ? null : costOf(game, visit, slot));

export function headOf({ content, state }: Game, { id, who, car, opened }: Visit): JobHead {
  const { plate, colour, model } = content.town!.cars[car] ?? state.cars[car]!;
  return {
    number: FIRST + id, date: dated(dateOf(content.plan!, opened.day)), owner: content.people![who]?.name ?? who, plate: plate ?? '',
    car: [content.cars[model]!.name, colour].filter(Boolean).join(', '),
  };
}

/** What stands on the card already. */
export function linesOf(game: Game, visit: Visit): BillLine[] {
  const { claim, also = [] } = visit;
  return [claim, ...also].flatMap((line) => (line === null ? [] : [{
    part: line.slot === null ? null : nameOf(game, visit, line.slot), what: BILL.short[line.action], price: line.agreed ?? line.price,
    ...(line.cost != null && { cost: line.cost, grade: line.grade }),
  }]));
}

const PRINTED: readonly Action[] = ['replace', 'adjust', 'clean', 'mend'];
/** What one can say it needs. Once hands have been shaken on something, it isn't nothing any more. */
export const actionsFor = ({ stage }: Visit): CardAction<Action>[] => (stage === 'work' ? PRINTED : [...PRINTED, 'nothing', 'later'] as const).map((id) => {
  const about = PRINTED.includes(id);
  return { id, text: said(CLAIM[id]), short: BILL.short[id], printed: about, part: about, priced: id !== 'later', buys: id === 'replace' };
});

export const questionsFor = (talk: Talk, visit: Visit): Question<Ask>[] =>
  (Object.keys(ASK) as Ask[]).map((id) => ({ id, text: said(ASK[id]), asked: !talk.mayAsk(visit, id) }));

/** Whoever gives back what they haven't found says so. */
export const goodbyesFor = (talk: Talk, game: Game, visit: Visit): Sentence<ReturnType<Talk['maySay']>[number]>[] => talk.maySay(visit)
  .map((id) => ({ id, text: id === 'free' && notFound(game, visit.id) ? SAYING.notFound : said(SAY[id]), ...(id === 'more' && { points: true }) }));

