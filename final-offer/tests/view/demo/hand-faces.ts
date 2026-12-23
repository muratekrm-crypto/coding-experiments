import type { CardType } from '../../../src/art/palette.ts'
import type { CardFace, CardWord } from '../../../src/view/card.ts'

/** Lines and sentences as `content.md` has them, on a Monday. `{40}` is a coin number that grows with the worth of words. */
type Row = [id: string, name: string, type: CardType, rarity: CardFace['rarity'], line: string, sentence: string]

const rows: Row[] = [
  ['special', 'Special Price', 'PRICE', 'C', '+{25}  [back] 1', '+{25}. 1 back.'],
  ['silly', 'Silly Price', 'PRICE', 'C', '+{60}  [back] 2', '+{60}. 2 back.'],
  ['tea', 'Pour Tea', 'CHARM', 'C', '[closer] 2', '2 closer. If they are already at the counter: +{15}.'],
  ['sit', 'Sit, Sit!', 'CHARM', 'C', '[closer] 1  [skip]', '1 closer. They skip their next move.'],
  ['loss', 'I Sell at a Loss!', 'SCHEME', 'C', '−20%  [closer] 1  [price] [again]', '−20%. 1 closer. Your next PRICE trick happens one more time.'],
  ['stitch', 'Look at the Stitching', 'PRICE', 'C', '[quick] +{20}', 'Quick. +{20}.'],
  ['whisper', 'Lower Your Voice', 'CHARM', 'C', '[closer] 1  +{30}', '1 closer. +{30}.'],
  ['friend', 'For You, My Friend', 'CHARM', 'C', '[quick] [closer] 3  −10%', 'Quick. 3 closer. −10%.'],
  ['closing', 'We Are Closing Early', 'PRICE', 'C', '+{90}  [back] 1  [bead] 2', '+{90}. 1 back. Takes 2 beads.'],
  ['cousin', 'My Cousin Sells It for Double', 'PRICE', 'C', '+{20} [multiplied] [tile]  [back] 1', '+{20} for each tile they are away. 1 back.'],
  ['hold', 'Hold This for a Second', 'CHARM', 'C', '+{30}  [stay]', '+{30}. They cannot leave on this string, not even from the doorstep.'],
  ['subject', 'Change the Subject', 'SCHEME', 'C', '[quick] [draw] 5', 'Quick. A new hand.'],
  ['grounds', 'Read the Coffee Grounds', 'SCHEME', 'C', '[quick] [eye] 3', 'Quick. Look at the next 3 tricks in your pile and take one.'],
  ['last', 'Last One in the Bazaar', 'PRICE', 'U', '×1.4  [back] 2', '×1.4. 2 back.'],
  ['again', 'Say It Again', 'SCHEME', 'U', '[again]', 'Your last trick happens again.'],
  ['walk', 'Walk With Me', 'SCHEME', 'U', '[tile] 3', 'They go to tile 3, from wherever they are.'],
  ['thing', 'One Last Thing', 'SCHEME', 'U', '[quick] +1 [bead]', 'Quick. 1 more bead on this string.'],
  ['count', 'Count It Slowly', 'PRICE', 'R', '×1.32  [back] 1', '×1.15 for every time they have come home. 1 back.'],
  ['go', 'Fine. Go.', 'SCHEME', 'C', '[quick] [back] 3', 'Quick. 3 back.'],
  ['holding', 'I Am Holding the Door', 'PRICE', 'C', '+{40}', '+{40}. On tile 4 or 5: +{120} instead, and they wait one more trick.'],
  ['halfway', 'Halfway Back', 'CHARM', 'C', '[closer] 2', 'They come half the way home, rounded up.'],
  ['slam', 'Slam the Counter', 'PRICE', 'C', '+{50}  [back] 2  [stay]', '+{50}. 2 back. If they land on the doorstep, they cannot leave on this string.'],
  ['run', 'Run After Them', 'CHARM', 'C', '[home]  [bead] 3', 'Home. Takes every bead left on this string.'],
  ['goodbye', 'Long Goodbye', 'SCHEME', 'U', '×1.6  [closer] 1', 'On the doorstep: ×1.6. Then 1 closer.'],
  ['remember', 'I Will Remember You', 'SCHEME', 'U', '[quick] [home] +1', 'Quick. The next homecoming counts one tile farther (past the doorstep: ×3, ×4 …).'],
  ['street', 'The Whole Street Heard', 'SCHEME', 'U', '[door] [home]', 'Once. With this customer, a shout that brings them back through the door does not end the haggle: they come home and it goes on.'],
  ['out', 'And Don’t Come Back!', 'SCHEME', 'R', '[door]  [coin] ×2', 'They go out the door. This last call pays twice as much, half price too.'],
  ['come', 'Come Back, My Friend!', 'CHARM', 'S', '[closer] 4', '4 closer.'],
  ['onthehouse', 'On the House', 'CHARM', 'S', '[closer] 3  [glass] 3', 'Once. 3 closer. 3 glasses.'],
  ['unroll', 'Unroll Another One', 'SCHEME', 'S', '+1 [tile]  [door]', 'Once. The carpet gets one tile longer (×3), and they step onto the last tile.'],
  ['genuine', 'Absolutely Genuine', 'PRICE', 'S', '×2  [doubt] 3', 'Once. The price doubles. 3 Doubts.'],
  ['intermission', 'Intermission', 'SCHEME', 'S', '[quick] +3 [bead]  [draw] 5', 'Once. Quick. One more string of 3 beads at the end, and a new hand.'],
  ['doubt', 'Really?', 'SCHEME', 'C', '[bead] 1', 'Takes a bead. Gone after. Flipped: 2 back.'],
  ['plate', 'Another Plate', 'CHARM', 'C', '[closer] 1  [bead] 2', '1 closer. Takes 2 beads. Gone after. Flipped: 1 closer.'],
  ['lostreceipt', 'Lost Receipt', 'SCHEME', 'C', '[quick] −5%', 'Quick. −5%. Gone after.'],
]

const junk = new Set(['doubt', 'plate', 'lostreceipt'])

const words: [RegExp, CardWord][] = [
  [/\bback\b/, { sign: 'back', title: 'Back', text: 'Toward the door, one tile at a time.' }],
  [/\bcloser\b/, { sign: 'closer', title: 'Closer', text: 'Toward you, one tile at a time.' }],
  [/\bHome\b|come home|homecoming/, { sign: 'home', title: 'Home', text: 'All the way to the counter. The best number they passed multiplies the price.' }],
  [/Quick/, { sign: 'quick', title: 'Quick', text: 'Takes no bead.' }],
  [/Once|Gone after/, { sign: 'once', title: 'Once', text: 'Gone after one use, until the next customer.' }],
  [/bead/, { sign: 'bead', title: 'Bead', text: 'Every trick takes one. At the end of a string the customer moves.' }],
  [/Doubt/, { sign: 'doubt', title: 'Doubt', text: 'Junk in your pile that says “Really?”' }],
  [/glass/, { sign: 'glass', title: 'Glass', text: 'Holds them for one step back; then it is empty.' }],
  [/doorstep/, { sign: 'door', title: 'Doorstep', text: 'The last tile. Your next trick has to move them, or they leave.' }],
  [/happens? (one more time|again)/, { sign: 'again', title: 'One more time', text: 'The trick does everything it does once more.' }],
  [/Flipped/, { sign: 'flipped', title: 'Flipped', text: 'What happens instead when it is turned over in a handshake.' }],
]

const signature = new Set(['onthehouse', 'unroll', 'genuine', 'intermission', 'street'])

/** One card. `worth` is what a word is worth now: 1 on the first morning. */
export function faceOf(id: string, uid: number, worth = 1): CardFace {
  const row = rows.find((known) => known[0] === id)
  if (!row) throw new Error(`hand demo: no trick "${id}"`)
  const [, name, type, rarity, line, sentence] = row
  const now = (text: string): string => text.replace(/\{(\d+)\}/g, (_, n: string) => Math.round(Number(n) * worth).toLocaleString('en-GB'))
  return {
    uid, id, name, type, rarity, line: now(line), sentence: now(sentence), words: words.filter(([test]) => test.test(sentence)).map(([, word]) => word),
    ...(junk.has(id) && { junk: true }), ...(signature.has(id) && { badge: '[once]' }),
  }
}

export const allTricks = rows.map(([id]) => id)
