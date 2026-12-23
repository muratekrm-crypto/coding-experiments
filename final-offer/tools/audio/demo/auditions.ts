import type { Instrument, PieceDef, Player } from '../../../src/audio/types.ts'

const base = {
  metre: [2, 2, 2, 2], swing: 0.5, lean: [], scale: 'D Eb F# G A Bb C', tuning: { Eb: 13, 'F#': -15, G: -2, A: 2, Bb: -8, C: -4 }, carpet: 'D5 Eb5 F#5 G5 A5 Bb5 C6 D6 Eb6', bars: 4, form: 'A',
}
const solo = (id: string, by: Player, on: Instrument | undefined, tempo: number, line: string): PieceDef => ({
  ...base, id: `solo ${id}`, tempo, parts: { alone: { by: [by], ...(on && { on }), when: [0, 2], level: -4, pan: 0, room: 0.22, play: { A: line } } },
})

/** Every instrument alone: long and short notes, high and low, and its own ornaments. */
export const auditions: [name: string, listen: string, piece: PieceDef][] = [
  ['Lute (ud)', 'Wood and gut, a soft knock with each note. The last bar is a tremolo and a slide.', solo('ud', 'ud', undefined, 200, 'D3! - Eb3 F#3 G3 - A3 - | Bb3 A3 G3 F#3 *Eb3 - D3 - | D4! . D4 Eb4 F#4 G4 A4 - | %Bb4 - - - /A4 - D2 -')],
  ['Zither (kanun)', 'Bright, three strings to a note, rings on.', solo('kanun', 'kanun', undefined, 220, 'D4! - F#4 - A4 - D5 - | [D5 Eb5] [F#5 G5] [A5 Bb5] [C6 D6] D6 - - - | D6 C6 Bb5 A5 *G5 - F#5 - | %A5 - - - ~G5 - D5+A5 -')],
  ['Reed flute (ney)', 'You should hear the breath before the note, and a sway in the long ones.', solo('ney', 'ney', undefined, 150, 'D4 - - - F#4 - G4 - | /A4 - - - - - - . | *C5 - Bb4 A4 /G4 - F#4 - | /D5 - - - - - - .')],
  ['Violin', 'A bow with rosin on it, vibrato that arrives late, a trill at the end.', solo('violin', 'violin', undefined, 160, 'D4 - - - F#4 - G4 - | A4 - - - /D5 - - . | D5 C5 Bb4 A4 G4 A4 Bb4 C5 | ~D5 - - - /A5 - - .')],
  ['Drone', 'Low bowed string.', solo('drone', 'ud', 'drone', 120, 'D2 - - - - - - - | A2 - - - - - - - | D2 - - - - - - - | D2 - - - - - - -')],
  ['Hand drum (darbuka)', 'Dum is deep, tek is bright, ka is the left hand, slap has no ring.', solo('darbuka', 'drums', undefined, 200, 'D...t...k...S... | D.tkt.k.D.D.t.k. | D.tktkt.S.t.r.r. | DktkTktkDktkTkSS')],
  ['Frame drum', 'Wide, with a buzzing cord.', solo('frame', 'drums', 'frame', 180, 'D.......t....... | D...D...t...t... | D.....D.D...t.t. | D...t.t.D...S...')],
  ['Big drum', 'The homecoming drum. Try it on real speakers.', solo('davul', 'drums', 'davul', 180, 'D............... | d.......d....... | D.......T...T... | D.......D.......')],
  ['Finger cymbals', 'Two notes a hair apart, so that they beat against each other.', solo('zil', 'drums', 'zil', 180, 'D............... | t...t...t.t.t... | D.......t...t... | ttttt.t.D.......')],
  ['Clapping', 'Four people, never quite together, then one.', solo('hands', 'drums', 'hands', 180, 'D.......D....... | D...D...D.D.D... | t.......t....... | t...t...t.t.t...')],
  ['Tray and spoon', 'Hikmet, on the rim, in the middle, and with his hand on it.', solo('tray', 'tray', undefined, 200, 'T...T...D...D... | K.k.K.k.K.kkK... | D.t.k.t.D.T.k.t. | D.ktK.k.D.ktT...')],
]
