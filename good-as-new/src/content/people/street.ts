/** The eight who belong to the street. Who they are in words is in docs/design/people.md. */
import type { Character } from '../../sim/people/types.ts';

export const street: Record<string, Character> = {
  /** Reads engines with his palm and people with both eyes. Says one number, and it is right. */
  sabri: {
    name: 'Sabri Usta', from: 'street', shoes: 0.3,
    cars: 1, nose: { car: 1, you: 0.9 }, honest: 1, drama: 0.1, hurry: 0, patience: 7, purse: 300, manner: 'stone',
    body: { grip: 'true', brows: 'still', shoulders: 'still', feet: 'still' },
    hands: 0.4, word: 0.5,
    // He hasn't heard one for three years. He has felt it.
    witness: { kind: 0.7, rhythm: 1, when: 0.9, sure: 0.9 },
    believes: { part: 1.3, strip: 1.4, rag: 1, rod: 0, box: 0 },
    talks: { melek: 1, vahit: 1 }, credit: 1,
    wants: { cheated: 'sorry', failed: 'fix' },
    driver: 'sabri', way: [[2, 'the arch'], [6, 'the quince']],
  },
  /** Knows since yesterday. Tells it out loud, and then again to his face. */
  melek: {
    name: 'Melek Hanım', from: 'street', shoes: 0.35,
    cars: 0.15, nose: { car: 0.1, you: 0.85 }, honest: 0.9, drama: 0.6, hurry: 0.3, patience: 6, purse: 120, manner: 'fair',
    body: { grip: 'still', brows: 'true', shoulders: 'true', feet: 'act' },
    hands: 0.5, word: 0.55,
    witness: { kind: 0.5, rhythm: 0.6, when: 0.8, sure: 0.8 },
    believes: { part: 1.1, strip: 0.6, rag: 1.3, rod: 0.8, box: 0.9 },
    talks: { sabri: 1, perihan: 1, zeyno: 2, anahit: 2, gulizar: 2 }, credit: 0.9,
    wants: { cheated: 'sorry', failed: 'fix' }, gift: 'soup', drops: true,
    driver: null, way: [],
  },
  /** Could do your impression too, if you asked. */
  zeyno: {
    name: 'Zeyno', from: 'street', shoes: 0.1,
    cars: 0.65, nose: { car: 0.8, you: 0.7 }, honest: 0.95, drama: 0.4, hurry: 0.2, patience: 5, purse: 40, manner: 'soft',
    body: { grip: 'true', brows: 'true', shoulders: 'true', feet: 'true' },
    hands: 0.6, word: 0.7,
    witness: { kind: 1, rhythm: 1, when: 0.7, sure: 0.9 },
    believes: { part: 1, strip: 1.3, rag: 1, rod: 1.2, box: 0.2 },
    talks: { sabri: 1, melek: 2 }, credit: 0.8,
    wants: { cheated: 'sorry', failed: 'fix' },
    drops: true, driver: null, way: [],
  },
  /** Quick, clean, dear, and he has never listened to an engine in his life. */
  cengiz: {
    name: 'Doktor Cengiz', from: 'street', shoes: 0.9,
    cars: 0.8, nose: { car: 0.75, you: 0.35 }, honest: 0.5, drama: 0.2, hurry: 0.6, patience: 4, purse: 600, manner: 'hurried',
    body: { grip: 'still', brows: 'still', shoulders: 'true', feet: 'true' },
    hands: 0.4, word: 0.45,
    witness: { kind: 0.3, rhythm: 0.3, when: 0.6, sure: 1 },
    believes: { part: 1, strip: 1.4, rag: 0.7, rod: 0.5, box: 0.1 },
    talks: { rustu: 2, nevzat: 3, perihan: 3 }, credit: 0.6,
    wants: { cheated: 'money', failed: 'fix' },
    driver: 'cengiz', way: [[3, 'the arch'], [9, 'the notary']],
  },
  /** Never repeats gossip. So listen properly the first time. */
  seref: {
    name: 'Şeref', from: 'street', shoes: 0.4,
    cars: 0.25, nose: { car: 0.4, you: 0.8 }, honest: 0.9, drama: 0.35, hurry: 0.4, patience: 6, purse: 100, manner: 'fair',
    body: { grip: 'still', brows: 'still', shoulders: 'true', feet: 'true' },
    hands: 0.5, word: 0.5,
    witness: { kind: 0.7, rhythm: 0.8, when: 0.7, sure: 0.7 },
    believes: { part: 1, strip: 0.9, rag: 1, rod: 1, box: 0.6 },
    talks: { vahit: 1, nurten: 1, melek: 1, cengiz: 2, zeyno: 3, rustu: 4 }, credit: 0.95,
    wants: { cheated: 'sorry', failed: 'fix' }, gift: 'a tea a day',
    driver: null, way: [],
  },
  /** Doesn't look up. Doesn't move, either. She knows what it cost, because she sold it to you. */
  nurten: {
    name: 'Nurten Hanım', from: 'street', shoes: 0.4,
    cars: 0.8, nose: { car: 0.7, you: 0.6 }, honest: 0.9, drama: 0.1, hurry: 0.2, patience: 6, purse: 250, manner: 'stone',
    body: { grip: 'true', brows: 'still', shoulders: 'still', feet: 'still' },
    hands: 0.45, word: 0.5,
    witness: { kind: 0.9, rhythm: 0.8, when: 0.5, sure: 1 },
    believes: { part: 1.4, strip: 0.8, rag: 0.8, rod: 0.6, box: 0 },
    talks: { riza: 1, vahit: 1, rustu: 4 }, credit: 0.9,
    wants: { cheated: 'money', failed: 'fix' }, gift: 'a pullover', drops: true,
    driver: null, way: [],
  },
  /** Would sell you his own impression, one previous owner, a doctor. */
  riza: {
    name: 'Rıza', from: 'street', shoes: 0.5,
    cars: 0.75, nose: { car: 0.8, you: 0.75 }, honest: 0.25, drama: 0.7, hurry: 0.1, patience: 8, purse: 200, manner: 'sport',
    body: { grip: 'true', brows: 'act', shoulders: 'act', feet: 'act' },
    hands: 0.5, word: 0.5,
    witness: { kind: 0.8, rhythm: 0.6, when: 0.5, sure: 1 },
    believes: { part: 1.2, strip: 0.6, rag: 1, rod: 0.8, box: 0 },
    talks: { vahit: 1, fikret: 1, nevzat: 3 }, credit: 0.45,
    wants: { cheated: 'money', failed: 'fix' },
    drops: true, driver: 'riza', way: [[4, 'the weighbridge'], [10, 'the river']],
  },
  /** His thumb is accurate to a tenth. So is he. */
  vahit: {
    name: 'Vahit Usta', from: 'street', shoes: 0.25,
    cars: 0.9, nose: { car: 0.85, you: 0.6 }, honest: 1, drama: 0.15, hurry: 0.1, patience: 7, purse: 220, manner: 'fair',
    body: { grip: 'true', brows: 'true', shoulders: 'still', feet: 'still' },
    hands: 0.45, word: 0.55,
    witness: { kind: 0.9, rhythm: 0.9, when: 0.6, sure: 0.8 },
    believes: { part: 1.5, strip: 0.3, rag: 0.8, rod: 1.3, box: 0 },
    talks: { sabri: 1 }, credit: 1,
    wants: { cheated: 'sorry', failed: 'fix' },
    drops: true, driver: null, way: [],
  },
};
