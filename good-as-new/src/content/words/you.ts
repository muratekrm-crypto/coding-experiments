/** Everything you can say yourself. You are nobody in particular, so it is short. */
import type { Action, Sentence } from '../../sim/people/lines.ts';
import type { Ask, Proof } from '../../sim/people/types.ts';

export const ASK: Readonly<Record<Ask, string>> = {
  what: 'What does it do?',
  when: 'When does it do that?',
  since: 'Since when?',
  who: 'Who looked at it before?',
  smell: 'Any smell?',
  did: 'Did you do anything to it?',
  why: 'What do you need it for?',
};

/** Holding up what lay in their car, or pointing at all that hangs on it. */
export const WHOSE = { one: 'Is this yours?', many: 'Are these yours?' } as const;

/** After pointing at a part, or at nothing. */
export const CLAIM: Readonly<Record<Action, string>> = {
  replace: 'It needs a new one.',
  adjust: 'It needs setting right.',
  clean: 'It needs cleaning.',
  mend: "I'll mend it for now.",
  nothing: "There's nothing wrong with it.",
  later: "I don't know yet. Leave it with me.",
};

/** While somebody has your hand: your number again, or theirs. */
export const SHAKE = {
  hold: (yours: number): string => `${yours}.`,
  take: (theirs: number): string => `${theirs}, then.`,
  off: 'Then not.',
} as const;

/** What you say when you give it back. */
export const SAY: Readonly<Record<Sentence, string>> = {
  new: 'Good as new.',
  holds: "It'll hold. Not forever.",
  more: 'Something else is coming.',
  free: 'No charge.',
};

/** Instead of `free`, when you have looked for it and are no wiser. */
export const UNFOUND = "I couldn't find it. No charge.";
/** To somebody whose car is over the pit already. */
export const OVERNIGHT = 'This takes longer. Can it stay here overnight?';

export const SHOW: Readonly<Record<Proof, string>> = {
  part: 'Look at this.',
  strip: 'Look at the line.',
  rag: 'Feel that.',
  rod: 'Put your ear to it.',
  box: 'This was in there.',
};

/** When it has come out, or before it does. */
export const AMENDS: Readonly<Record<'fix' | 'money' | 'sorry' | 'deny' | 'charge', string>> = {
  fix: "I'll put it right.",
  money: "Here's your money.",
  sorry: "I'm sorry.",
  deny: "That wasn't me.",
  charge: "That'll cost you again.",
};

/** While they thank you for it. */
export const OWN = 'That was me.';

export const TEA = 'Tea?';
/** So that nobody watches your hands. */
export const AWAY = 'This will take a while. Go for a walk.';

/** The last words of the slice. */
export const LAST = 'Outside somebody clears his throat. What comes then is not a belt.';
