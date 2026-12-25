/** Everything on paper that a player gets to read, from the first morning on: the sheet of every evening, the notes of Dot and the post. */
import { whatIsNext, wordsOf, type NoteName, type Seen } from '../../src/game/day/guide';
import { postOf } from '../../src/game/day/post';
import { HOUR } from '../../src/shared/calendar';
import type { Sim, SimEvent } from '../../src/sim/types';
import { startPreset } from '../../src/test/presets';
import { sheetOf, type Sheet } from '../../src/ui/screens/daysheet.lines';
import { characters, type Character, type CharacterId } from './characters';
import { hire, playDay } from './week';

export interface Note {
  day: number;
  note: NoteName;
  words: string;
  /** The world in which it was said, to see whether it is true. */
  state: string;
}

export interface Evening {
  day: number;
  sheet: Sheet;
  /** The world as it was when the till printed, to compare the sheet with. */
  state: string;
  /** Every note of the day, the first time it was there. */
  notes: Note[];
  /** What lay on the mat when somebody came down, while the shop was open, and when the sheet was printed. */
  post: { morning: string[]; open: string[]; evening: string[] };
}

/** Somebody who has seen and done nothing yet, and somebody who has just looked through the glasses and stands at the sheet that was torn off. */
const READERS: Pick<Seen, 'knowsGlasses' | 'hasJustLooked' | 'sheet'>[] = [
  { knowsGlasses: false, hasJustLooked: false, sheet: 'ready' },
  { knowsGlasses: true, hasJustLooked: true, sheet: 'torn' },
];
/** Steps between two looks at what she has to say while the shop is open. */
const EVERY = 10;

/** For what players may do and no bot does. `mark`: something to their shop, before each morning. `shuts`: so many hours after opening they turn the sign. */
export function playEvenings(who: CharacterId, seed: number, days: number, more: { cash?: number; changes?: Partial<Character>; mark?: (sim: Sim, day: number) => void; shuts?: (day: number) => number | undefined } = {}): Evening[] {
  const sim: Sim = startPreset('day1', { seed, ...(more.cash === undefined ? {} : { cash: more.cash }) });
  const keeper = hire(sim, who, seed, more.changes);
  const evenings: Evening[] = [];
  const hands = { hasEmptied: false, hasServed: false };
  let notes: Note[] = [];
  let post: Evening['post'] = { morning: [], open: [], evening: [] };
  let steps = 0;

  function listen(events: readonly SimEvent[]): void {
    const { state } = sim;
    const { day, phase } = state.clock;
    if (events.some((event) => event.type === 'slot.poured')) hands.hasEmptied = true;
    if (events.some((event) => event.type === 'till.paid')) hands.hasServed = true;
    if (steps++ % EVERY > 0 && !events.some(({ type }) => type === 'day.closed' || type === 'phase.changed')) return;
    post[phase === 'morning' || phase === 'evening' ? phase : 'open'] = postOf(state);
    const till = Object.values(state.tills)[0]?.id ?? null;
    for (const reader of READERS) {
      const next = whatIsNext(state, { ...hands, ...reader, hasServed: hands.hasServed && reader.knowsGlasses, till, knowsClipboard: false, hasPost: post.morning.length > 0 }, () => null);
      const words = wordsOf(next);
      if (next.note && words && !notes.some((one) => one.words === words)) notes.push({ day, note: next.note, words, state: JSON.stringify(state) });
    }
  }

  for (let i = 0; i < days; i++) {
    [notes, post] = [[], { morning: [], open: [], evening: [] }];
    Object.assign(hands, { hasEmptied: false, hasServed: false });
    more.mark?.(sim, i + 1);
    listen([]);
    let evening: Omit<Evening, 'notes' | 'post'> | null = null;
    const { ends } = playDay(sim, keeper, {
      each(events) {
        if (!events.some(({ type }) => type === 'day.began')) listen(events);
        const { phase, time, opens, day: today } = sim.state.clock;
        if (phase === 'open' && time - opens >= (more.shuts?.(today) ?? Infinity) * HOUR) sim.do({ type: 'shop.close' });
        if (!events.some(({ type }) => type === 'day.closed')) return;
        const { day } = sim.state.clock;
        const sheet = sheetOf(sim, day);
        if (sheet) evening = { day, sheet, state: JSON.stringify(sim.state) };
      },
    });
    if (evening) evenings.push({ ...(evening as Omit<Evening, 'notes' | 'post'>), notes, post });
    if (!ends) break;
  }
  return evenings;
}

export { characters };
