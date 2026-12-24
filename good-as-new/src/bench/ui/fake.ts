/** What the rest of the game will bring one day, with the longest texts anybody has written so far. */
import type { Entry, Slot } from '../../app/save.ts';
import type { SavesLike } from '../../ui/saving.ts';

export const JOBS = {
  usual: { number: 4117, day: 3, owner: 'Fikret', plate: '34 TB 218', car: 'Tosbağa, yellow' },
  long: { number: 4132, day: 27, owner: 'Gülizar Hanım (Şerafettin’s sister)', plate: '34 ĞÜŞ 1907', car: 'Kaplumbağa 1300 estate, mustard' },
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

export const ACTIONS = {
  usual: [
    { id: 'replace', text: 'It needs a new one.', printed: true, part: true, priced: true },
    { id: 'adjust', text: 'It needs setting right.', printed: true, part: true, priced: true },
    { id: 'clean', text: 'It needs cleaning.', printed: true, part: true, priced: true },
    { id: 'mend', text: 'I’ll mend it for now.', printed: true, part: true, priced: true },
    { id: 'nothing', text: 'There’s nothing wrong with it.', printed: false, part: false, priced: false },
    { id: 'later', text: 'I don’t know yet. Leave it with me.', printed: false, part: false, priced: false },
  ],
  long: [
    { id: 'replace', text: 'It has to be taken out and a new one put in.', printed: true, part: true, priced: true },
    { id: 'adjust', text: 'It has to be loosened, set right and tightened.', printed: true, part: true, priced: true },
    { id: 'clean', text: 'It needs cleaning, and I mean cleaning.', printed: true, part: true, priced: true },
    { id: 'mend', text: 'I’ll mend it for now, until the part has come.', printed: true, part: true, priced: true },
    { id: 'nothing', text: 'There’s nothing wrong with it at all, whatever they told you.', printed: false, part: false, priced: false },
    { id: 'later', text: 'I don’t know yet. Leave it with me until tomorrow.', printed: false, part: false, priced: false },
  ],
} as const;

export const SENTENCES = {
  usual: [{ id: 'new', text: 'Good as new.' }, { id: 'holds', text: 'It’ll hold. Not forever.' }, { id: 'more', text: 'Something else is coming.' }, { id: 'free', text: 'No charge.' }],
  long: [{ id: 'new', text: 'Good as new, better if you ask me.' }, { id: 'holds', text: 'It’ll hold until the summer, but not forever.' }, { id: 'more', text: 'Something else is coming, I can hear it.' }, { id: 'free', text: 'No charge. Greet your mother.' }],
} as const;

export const PRICES: Readonly<Record<string, number>> = { replace: 260, adjust: 80, clean: 60, mend: 90, nothing: 0, later: 0 };

export const SPEECH = {
  usual: { who: 'fikret', name: 'Fikret', text: 'It goes pat, pat, nothing, pat. Only uphill.' },
  long: { who: 'gulizar', name: 'Gülizar Hanım', text: 'My brother says it’s the carburettor, the grocer says it’s the weather. | And the pharmacist, who has never owned a car, says it’s the price.' },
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
