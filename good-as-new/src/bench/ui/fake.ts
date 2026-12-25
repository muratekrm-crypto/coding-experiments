/** What the rest of the game will bring one day, with the longest texts anybody has written so far. */
import type { Entry, Slot } from '../../app/save.ts';
import type { SavesLike } from '../../ui/saving.ts';
import { prices } from '../../content/prices.ts';
import { BILL, dated } from '../../content/ui.ts';
import type { Action } from '../../sim/people/lines.ts';
import type { BillLine, Cost } from '../../ui/papers/bill.ts';
import type { CardAction } from '../../ui/papers/verdict.ts';

export const JOBS = {
  usual: { number: 4117, date: dated({ day: 3, month: 10 }), owner: 'Fikret', plate: '34 TB 218', car: 'Tosbağa, yellow' },
  long: { number: 4132, date: dated({ day: 26, month: 9 }), owner: 'Gülizar Hanım (Şerafettin’s sister)', plate: '34 ĞÜŞ 1907', car: 'Kaplumbağa 1300 estate, mustard' },
} as const;

export const QUESTIONS = {
  usual: [
    { id: 'when', text: 'When does it do that?', asked: true }, { id: 'since', text: 'Since when?' },
    { id: 'who', text: 'Who looked at it before?' }, { id: 'smell', text: 'Any smell?' },
  ],
  long: [
    { id: 'when', text: 'Does it do that uphill, or only when it is cold and wet outside?' }, { id: 'since', text: 'Since when?', asked: true },
    { id: 'who', text: 'Who looked at it before Şeref, and what did he say?' }, { id: 'smell', text: 'Any smell? Like hot rubber, or sweet?' },
    { id: 'did', text: 'Did you do anything to it yourself?' },
  ],
} as const;

/** What a part costs is what it costs in the game. Four digits are for the one time somebody needs a whole engine. */
export const COSTS: Readonly<Record<string, Cost>> = {
  'Battery': prices.kinds.battery!.part, 'Distributor cap': prices.kinds.dist_cap!.part, 'Belt of the alternator': prices.kinds.belt!.part,
};
export const DEAR: Cost = { original: 1200, copy: 1050, used: 975 };

const PLAIN = { printed: true, part: true, priced: true } as const;
const BY_HAND = { printed: false, part: false, priced: false } as const;
const TEXTS = {
  usual: {
    replace: 'It needs a new one.', adjust: 'It needs setting right.', clean: 'It needs cleaning.', mend: 'I’ll mend it for now.',
    nothing: 'There’s nothing wrong with it.', later: 'I don’t know yet. Leave it with me.',
  },
  long: {
    replace: 'It has to be taken out and a new one put in.', adjust: 'It has to be loosened, set right and tightened.', clean: 'It needs cleaning, and I mean cleaning.',
    mend: 'I’ll mend it for now, until the part has come.', nothing: 'There’s nothing wrong with it at all, whatever they told you.', later: 'I don’t know yet. Leave it with me until tomorrow.',
  },
} as const satisfies Record<string, Record<Action, string>>;
export const actions = (texts: keyof typeof TEXTS): CardAction<Action>[] => (Object.keys(TEXTS[texts]) as Action[])
  .map((id) => ({ id, text: TEXTS[texts][id], short: BILL.short[id], buys: id === 'replace', ...(id === 'nothing' || id === 'later' ? BY_HAND : PLAIN) }));

const LONG_PART = 'Belt of the alternator, the one you put on in March';
/** What stands on a bill after a while. */
export const LINES: Readonly<Record<keyof typeof TEXTS, readonly [BillLine, BillLine, BillLine]>> = {
  usual: [
    { part: 'Belt of the alternator', what: BILL.short.replace, price: 80, cost: COSTS['Belt of the alternator']!, grade: 'original' },
    { part: 'Thermostat', what: BILL.short.replace, price: 60, cost: prices.kinds.thermostat!.part, grade: 'copy' },
    { part: 'Distributor cap', what: BILL.short.clean, price: 50, cost: null },
  ],
  long: [
    { part: LONG_PART, what: BILL.short.replace, price: 3400, cost: DEAR, grade: 'copy' },
    { part: 'Upper hose of the radiator', what: BILL.short.mend, price: 1240, cost: null },
    { part: 'Distributor cap (Kirpi, 1300 estate)', what: BILL.short.replace, price: 1100, cost: DEAR, grade: 'original' },
  ],
};

export const LONG_SENTENCES = [{ id: 'new', text: 'Good as new, better if you ask me.' }, { id: 'holds', text: 'It’ll hold until the summer, but not forever.' }, { id: 'more', text: 'Something else is coming, I can hear it.' }, { id: 'free', text: 'No charge. Greet your mother.' }] as const;

export const PRICES: Readonly<Record<string, number>> = { replace: 90, adjust: 80, clean: 60, mend: 90, nothing: 0, later: 0 };

export const SPEECH = {
  usual: { who: 'fikret', name: 'Fikret', text: 'It goes pat, pat, nothing, pat. Only uphill.' },
  long: { who: 'gulizar', name: 'Gülizar Hanım', text: 'My brother says it’s the carburettor, the grocer says it’s the weather. | And the pharmacist, who has never owned a car, says it’s the price.' },
} as const;

/** The three that end in a second of quiet. */
export const TOLD = {
  seref: { who: 'seref', name: 'Şeref', text: 'Gülizar told Melek Hanım, and Melek Hanım told the baker: the belt was new, and it was tape. | Two sugars?' },
  heard: { who: 'bayram', name: 'Bayram', text: 'You did the thermostat for Gülizar Hanım and took nothing for it, I heard.' },
  thanks: { who: 'hayri', name: 'Hayri Bey', text: 'That new belt! First turn, every morning. | I gave the neighbour’s girl a lift to her exam. She was early.' },
} as const;

const DAY = 86_400_000;
/** A Tuesday in spring. */
const NOW = Date.UTC(1987, 3, 14, 9);

/** A drawer in which everything has happened at once. */
export function drawerWith(is: Record<Slot, Entry['is']>, picture: string | null, long: boolean): Entry[] {
  const glance = (slot: Slot, i: number): Entry => {
    const held = is[slot] === 'held';
    const spare = is[slot] === 'damaged' || slot === '1';
    const at = NOW - i * DAY;
    return {
      slot, is: is[slot],
      save: held ? { day: long ? 118 - i : 9 - i * 2, minute: 14 * 60 + 10 + i * 47, money: long ? 124_350 : 1250 - i * 330, at, picture: slot === '2' ? null : picture, place: 'indexeddb', size: 9000 } : null,
      spare: spare && (held || is[slot] === 'damaged') ? { day: 6, minute: 9 * 60 + 40, money: 640, at: at - DAY } : null,
    };
  };
  return (['auto', '1', '2', '3'] as const).map(glance);
}

/** Answers like `Saves` and keeps nothing. */
export function fakeSaves(entries: () => Entry[]): SavesLike {
  const ok = (slot: Slot) => ({ ok: true, slot, place: 'indexeddb', size: 1, ms: 1 }) as const;
  return {
    trouble: null,
    list: async () => entries(),
    save: async (slot) => ok(slot),
    load: async (slot) => ({ ok: true, slot, spare: false }),
    remove: async () => ({ ok: true }),
    export: async () => ({ ok: true, text: `gan1.${'QmVuaW0gYWTEsW0gU2Ficmk'.repeat(60)}` }),
    import: async (_text, slot) => ok(slot),
    on: () => () => {},
  };
}
