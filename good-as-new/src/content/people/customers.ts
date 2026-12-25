/** The twelve who bring cars, and one who brings hers on the only day she can't. Who they are in words is in docs/design/people.md. */
import type { Character } from '../../sim/people/types.ts';

export const customers: Record<string, Character> = {
  /** Would rather believe you. Comes too often, tells nobody, and nobody tells him. */
  hayri: {
    name: 'Hayri Bey', from: 'town', shoes: 0.7,
    cars: 0.2, nose: { car: 0.1, you: 0.15 }, honest: 1, drama: 0, hurry: 0, patience: 6, purse: 170, manner: 'soft',
    body: { grip: 'true', brows: 'true', shoulders: 'true', feet: 'true' },
    hands: 0.55, word: 0.7,
    witness: { kind: 1, rhythm: 1, when: 1, sure: 0.9 }, lonely: true,
    believes: { part: 1, strip: 1.4, rag: 1, rod: 1.2, box: 1 },
    talks: {}, credit: 1,
    wants: { cheated: 'heart', failed: 'heart' }, gift: 'a barometer', thanks: ['crosses', 'passes'],
    driver: 'hayri', way: [[1, 'the school'], [2, 'the bridge'], [3, "the baker's"], [4, 'the post office'], [5, 'the park']],
  },
  /** The best nose in town, two hundred kilometres a day, and a new passenger every ten minutes. */
  fikret: {
    name: 'Fikret', from: 'town', shoes: 0.45,
    cars: 0.7, nose: { car: 0.85, you: 0.85 }, honest: 0.75, drama: 0.6, hurry: 0.4, patience: 7, purse: 260, manner: 'sport',
    // All of it is theatre, except where his feet want to go.
    body: { grip: 'act', brows: 'act', shoulders: 'act', feet: 'true' },
    hands: 0.4, word: 0.4,
    witness: { kind: 0.9, rhythm: 0.9, when: 0.7, sure: 1 },
    believes: { part: 1.3, strip: 0.7, rag: 1, rod: 1, box: 0 },
    talks: { seref: 1, riza: 1, zeki: 1 }, credit: 0.8,
    wants: { cheated: 'money', failed: 'fix' }, gift: 'sunflower seeds', thanks: ['hoots', 'crosses', 'friend'],
    driver: 'fikret', way: [[4, 'the rank'], [15, 'the bus station'], [40, 'the airfield']],
  },
  /** Everything is the end of the world, above all the price. */
  bayram: {
    name: 'Bayram', from: 'town', shoes: 0.3,
    cars: 0.35, nose: { car: 0.35, you: 0.4 }, honest: 0.6, drama: 1, hurry: 0.5, patience: 6, purse: 230, manner: 'sport',
    // Dies three times per handshake. His hand doesn't know about it.
    body: { grip: 'true', brows: 'act', shoulders: 'act', feet: 'still' },
    hands: 0.5, word: 0.5,
    witness: { kind: 0.85, rhythm: 0.5, when: 0.2, sure: 1 }, shares: true, needs: ['daily', 'wedding'],
    believes: { part: 1.4, strip: 0.5, rag: 1.4, rod: 0.8, box: 1.2 },
    talks: { gulizar: 1, salih: 1, fikret: 1, adem: 2, onur: 2, melek: 2 }, credit: 0.5,
    wants: { cheated: 'money', failed: 'fix' }, gift: 'a melon', thanks: ['leaves', 'friend', 'crosses'], leaves: 'a crate of tomatoes',
    driver: 'bayram', way: [[6, 'the bridge'], [13, 'the foot of the hill'], [27, 'the market']],
  },
  /** "I know nothing about cars." Waits to see what you do with that. */
  perihan: {
    name: 'Perihan Hanım', from: 'town', shoes: 1,
    cars: 0.8, nose: { car: 1, you: 1 }, poker: true, honest: 0.8, drama: 0, hurry: 0.1, patience: 6, purse: 900, manner: 'fair',
    // Nothing moves above the hem of that coat.
    body: { grip: 'still', brows: 'still', shoulders: 'still', feet: 'true' },
    hands: 0.45, word: 0.45,
    witness: { kind: 1, rhythm: 0.95, when: 0.95, sure: 0.5 }, expert: true,
    believes: { part: 1.3, strip: 1.1, rag: 1, rod: 1, box: 0 },
    talks: {}, credit: 1,
    wants: { cheated: 'sorry', failed: 'fix' }, gift: 'a canary', thanks: ['passes'],
    driver: 'perihan', way: [[4, 'the park'], [8, "the chemist's"], [14, 'the bank']],
  },
  /** Finds every bit of tape. Would never dream that anybody had meant to deceive him. */
  rustu: {
    name: 'Rüştü Bey', from: 'town', shoes: 0.6,
    cars: 0.6, nose: { car: 0.9, you: 0 }, honest: 0.9, drama: 0, hurry: 0.3, patience: 5, purse: 190, manner: 'stone',
    body: { grip: 'still', brows: 'still', shoulders: 'true', feet: 'still' },
    hands: 0.45, word: 0.5,
    witness: { kind: 0.9, rhythm: 0.5, when: 0.85, sure: 0.7 }, needs: ['daily', 'trip'],
    believes: { part: 0.8, strip: 1.7, rag: 0.7, rod: 0.4, box: 0.4 },
    talks: { nurten: 2, cengiz: 2 }, credit: 0.85,
    wants: { cheated: 'money', failed: 'fix' }, thanks: ['passes', 'crosses'],
    driver: 'rustu', way: [[5, 'the courthouse'], [12, 'the inspection yard']],
  },
  /** Hasn't got a clue about the car. Has had you worked out since the door. */
  gulizar: {
    name: 'Gülizar', from: 'town', shoes: 0.35,
    cars: 0.05, nose: { car: 0, you: 0.95 }, honest: 0.95, drama: 0.2, hurry: 0.9, patience: 3.5, purse: 220, manner: 'hurried',
    body: { grip: 'true', brows: 'true', shoulders: 'still', feet: 'act' },
    hands: 0.55, word: 0.5,
    // She counts the time between two pains for a living.
    witness: { kind: 0.2, rhythm: 0.95, when: 0.6, sure: 0.2 },
    believes: { part: 0.8, strip: 0.6, rag: 1, rod: 0.8, box: 0.9 },
    talks: { melek: 1, anahit: 2, adem: 3 }, credit: 0.9,
    wants: { cheated: 'sorry', failed: 'fix' }, gift: 'cheese', thanks: ['friend', 'hoots', 'crosses'],
    driver: 'gulizar', way: [[3, 'the last street lamp'], [15, 'the upper village']],
  },
  /** Hears nothing about the car that isn't in the car. Hears everything in your voice. */
  anahit: {
    name: 'Madam Anahit', from: 'town', shoes: 0.75,
    cars: 0.1, nose: { car: 0.1, you: 0.75 }, honest: 1, drama: 0.25, hurry: 0.1, patience: 5, purse: 180, manner: 'soft',
    body: { grip: 'still', brows: 'true', shoulders: 'true', feet: 'still' },
    hands: 0.5, word: 0.55,
    witness: { kind: 0.5, rhythm: 1, when: 0.5, sure: 0.8 }, needs: ['daily', 'trip'],
    believes: { part: 0.7, strip: 1.3, rag: 0.6, rod: 1.7, box: 0.9 },
    talks: { perihan: 1, melek: 2 }, credit: 0.9,
    wants: { cheated: 'sorry', failed: 'heart' }, gift: 'a record', thanks: ['crosses', 'hoots'],
    driver: 'anahit', way: [[4, 'the school'], [9, 'the cinema']],
  },
  /** Seventy lira and a cousin. */
  onur: {
    name: 'Onur', from: 'town', shoes: 0.15,
    cars: 0.25, nose: { car: 0.2, you: 0.35 }, honest: 0.55, drama: 0.5, hurry: 0.2, patience: 7, purse: 70, manner: 'fair',
    body: { grip: 'act', brows: 'true', shoulders: 'true', feet: 'true' },
    hands: 0.5, word: 0.5,
    witness: { kind: 0.3, rhythm: 0.8, when: 0.7, sure: 0.9 }, cousin: 'gearbox', shares: true, needs: ['trip', 'sale'],
    believes: { part: 1.3, strip: 1, rag: 1, rod: 1.2, box: 1.1 },
    talks: { zeyno: 1, gulizar: 3 }, credit: 0.6,
    wants: { cheated: 'heart', failed: 'fix' }, pays: { with: 'labour', share: 0.4 }, gift: 'a poem', thanks: ['friend', 'crosses', 'hoots'],
    driver: 'onur', way: [[5, 'the tea garden'], [11, 'the university']],
  },
  /** Fourteen hours a day in somebody else's bus. */
  adem: {
    name: 'Adem', from: 'town', shoes: 0.2,
    cars: 0.5, nose: { car: 0.5, you: 0.45 }, honest: 0.75, drama: 0.1, hurry: 0.6, patience: 5, purse: 160, manner: 'fair',
    body: { grip: 'true', brows: 'still', shoulders: 'true', feet: 'true' },
    hands: 0.5, word: 0.5,
    witness: { kind: 0.85, rhythm: 0.8, when: 0.7, sure: 0.4 }, boss: 'nevzat', shares: true,
    believes: { part: 1.2, strip: 0.8, rag: 1.1, rod: 1.1, box: 0.7 },
    talks: { bayram: 2, fikret: 2 }, credit: 0.8,
    wants: { cheated: 'heart', failed: 'fix' }, gift: 'a sweet from the mosque', thanks: ['hoots', 'crosses'],
    driver: 'adem', way: [[7, 'the first stop'], [20, 'the hospital'], [35, 'the last stop']],
  },
  /** Six loans for six minibuses. Didn't ask what's wrong. */
  nevzat: {
    name: 'Nevzat Bey', from: 'town', shoes: 0.95,
    cars: 0.45, nose: { car: 0.35, you: 0.65 }, winks: true, honest: 0.1, drama: 0.3, hurry: 1, patience: 3, purse: 1200, manner: 'hurried',
    body: { grip: 'true', brows: 'act', shoulders: 'still', feet: 'act' },
    hands: 0.45, word: 0.4,
    witness: { kind: 0.45, rhythm: 0.3, when: 0.5, sure: 0.9 }, shares: true,
    believes: { part: 0.8, strip: 0.5, rag: 0.7, rod: 0.3, box: 0.6 },
    talks: { adem: 1, cengiz: 3 }, credit: 0.6,
    wants: { cheated: 'money', failed: 'money' }, pays: { with: 'the roll', share: 0 }, thanks: ['passes', 'friend'],
    driver: 'adem', way: [[7, 'the first stop'], [20, 'the hospital']],
  },
  /** Ten words a visit. The impression is flawless. */
  salih: {
    name: 'Salih', from: 'town', shoes: 0,
    cars: 0.5, nose: { car: 0.55, you: 0.5 }, honest: 0.9, drama: 0, hurry: 0.1, patience: 9, purse: 140, manner: 'stone',
    body: { grip: 'true', brows: 'still', shoulders: 'still', feet: 'true' },
    hands: 0.5, word: 0.5,
    witness: { kind: 1, rhythm: 1, when: 0.1, sure: 1 },
    believes: { part: 1.4, strip: 0.4, rag: 1.2, rod: 1.4, box: 0.4 },
    talks: {}, credit: 1,
    wants: { cheated: 'heart', failed: 'fix' }, pays: { with: 'fish', share: 0.3 }, gift: 'a bass', thanks: ['leaves', 'passes'], leaves: 'a fish in newspaper',
    driver: 'salih', way: [[8, 'the quay'], [20, 'the ice house']],
  },
  /** Broke, and would sooner die than have you notice. */
  zeki: {
    name: 'Zeki, "the Star"', from: 'town', shoes: 0.85,
    cars: 0.1, nose: { car: 0.1, you: 0.5 }, honest: 0.5, drama: 0.9, hurry: 0.4, patience: 6, purse: 180, manner: 'sport',
    body: { grip: 'true', brows: 'act', shoulders: 'true', feet: 'act' },
    hands: 0.5, word: 0.5,
    witness: { kind: 0.85, rhythm: 0.3, when: 0.5, sure: 1 }, needs: ['wedding'],
    believes: { part: 1, strip: 1, rag: 0.8, rod: 1.3, box: 1.2 },
    talks: { gulizar: 3, bayram: 3, anahit: 4 }, credit: 0.5,
    wants: { cheated: 'sorry', failed: 'fix' }, gift: 'a song', thanks: ['hoots', 'crosses'],
    driver: 'zeki', way: [[6, 'the wedding hall'], [16, 'the quince']],
  },
  /** Comes once, in the dress, and has thirty minutes. Afterwards she has a jumper on, and tells people about it. */
  bride: {
    name: 'Nilgün', from: 'town', shoes: 0.6,
    // Eight hours a day she sees people's faces while they say where they want to go.
    cars: 0.05, nose: { car: 0.1, you: 0.45 }, honest: 1, drama: 0.3, hurry: 0.8, patience: 3.5, purse: 300, manner: 'hurried',
    body: { grip: 'true', brows: 'true', shoulders: 'true', feet: 'true' },
    hands: 0.55, word: 0.65,
    // Every departure to the minute, and what it sounds like she can do with both arms.
    witness: { kind: 1, rhythm: 0.9, when: 0.95, sure: 1 },
    marries: { goes: 16 * 60, past: 18 * 60 }, brings: 'father', gloves: true,
    believes: { part: 1.2, strip: 1, rag: 0.9, rod: 1.3, box: 1 },
    talks: { fikret: 2, zeki: 3 }, credit: 0.9,
    wants: { cheated: 'heart', failed: 'heart' }, pays: { with: 'notes with a hole in them', share: 0 }, thanks: ['hoots', 'passes'],
    driver: 'bride', way: [[2, "the hairdresser's"], [6, 'the bus station'], [9, 'the town hall']],
  },
};
