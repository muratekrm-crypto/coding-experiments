// The title: a dark theatre and one lamp. One tune, the one the whole street knows: a leap up, a look around, and down the
// stairs again; the first time it stops on the step before the last, the second time it gets home. The lute plays it alone,
// the flute has heard it, the street answers, and the lute has the last word. In the evening the neighbours play the same
// tune in a kinder scale.
import type { PieceDef } from '../types.ts'

export const piece: PieceDef | null = {
  id: 'title',
  metre: [2, 2, 2],
  tempo: 138,
  swing: 0.52,
  lean: [0, 6, 0, 10, 2, 14],
  scale: 'D Eb F# G A Bb C',
  tuning: { Eb: 13, 'F#': -15, G: -2, A: 2, Bb: -8, C: -4 },
  carpet: 'D5 Eb5 F#5 G5 A5 Bb5 C6 D6 Eb6',
  bars: 8,
  form: 'A A2 B A3',
  parts: {
    lute: {
      by: ['ud', 'kanun', 'ney', 'violin'], when: [0, 2], level: -3, pan: -0.1, room: 0.35,
      play: {
        A: `D4 - A4! - - G4      | A4 - - - - -         | Bb4 - A4 G4 F#4 G4   | *Eb4 - - - - .
            D4 - A4! - - G4      | C5! - - - Bb4 A4     | G4 - F#4 - Eb4 F#4   | D4 - - - - .`,
        A2: `D3 - A3 - D4 -       | D3 - A3 - F#4 -      | G2 - D3 - Bb3 -      | C3 - G3 - Eb4 -
             D3 - A3 - D4 -       | C3 - G3 - C4 -       | G2 - D3 - C3 -       | D3 - A3 - D4 -`,
        B: `G2 - D3 - Bb3 -      | C3 - G3 - Eb4 -      | G2 - D3 - Bb3 -      | D3 - A3 - F#4 -
            G2 - D3 - Bb3 -      | C3 - G3 - Eb4 -      | D3 - A3 - C3 -       | D3 - - A3 Bb3 C4`,
        A3: `D4! - A4! - - [A4 G4] | *A4 - - - - -       | Bb4 - [A4 Bb4] G4 F#4 G4 | *Eb4 - - - - .
             D4 - A4! - - G4      | C5! - - - Bb4 A4     | G4 - F#4 - Eb4 F#4   | D4 - - - - .`,
      },
    },
    flute: {
      by: ['ney', 'violin', 'kanun'], when: [0, 2], level: -7, pan: 0.2, room: 0.6,
      play: {
        A2: `D5 - /A5 - - G5      | A5 - - - - .         | Bb5 - A5 G5 F#5 G5   | /Eb5 - - - - .
             D5 - /A5 - - G5      | *C6 - - - Bb5 A5     | G5 - F#5 - Eb5 F#5   | D5 - - - - .`,
        A3: `. . . . . .          | . . . . /D5 -        | - - - - - .          | . . /C5 - - -
             - . . . . .          | . . . . . .          | /Bb4 - - - C5 -      | /D5 - - - - .`,
      },
    },
    street: {
      by: ['violin', 'ney', 'kanun'], when: [0, 2], level: -8, pan: -0.3, room: 0.65,
      play: {
        A2: `. . . . . .          | F#4? - - - - -       | G4? - - - - -        | G4? - - - - .
             F#4? - - - - -       | G4? - - - - -        | /Bb4? - - - A4? -    | F#4? - - - - .`,
        B: `*D5 - - - C5 Bb4     | C5 - - - Bb4 A4      | Bb4 - A4 - G4 F#4    | A4 - - - - .
            *D5 - - C5 Bb4 A4    | G4 - - A4 Bb4 -      | A4 - F#4 - Eb4 -     | D4 - - - - .`,
      },
    },
    glimmer: {
      by: ['kanun'], when: [0, 2], level: -13, pan: 0.4, room: 0.6,
      play: {
        A: `. . . . . .          | . . . D6? A5? .       | . . . . . .          | . . . G5? Eb5? .
            . . . . . .          | . . . . . .          | . . . . . .          | . . . D6? A5? F#5?`,
        A2: `D6? . . . . .        | . . . . . .          | G5? . . . . .        | . . . . Bb5? G5?
             D6? . . . . .        | . . . . . .          | . . . . . .          | . . A5? Bb5? C6? D6?`,
        B: `. . D5 . D5? .       | . . G5 . G5? .       | . . D5 . D5? .       | . . [F#5 G5] [A5 Bb5] A5 .
            . . D5 . D5? .       | . . G5 . G5? .       | . . C5 . C5? .       | . . . . . .`,
        A3: `. . . . . .          | . . . D6? A5? .       | . . . . . .          | . . . G5? Eb5? .
             . . . . . .          | . . . . . .          | . . . . . .          | . . . D6? . D5?`,
      },
    },
    // The flame, and somebody who breathes in the dark.
    dark: {
      by: ['ud', 'drums'], on: 'drone', when: [0, 2], level: -21, pan: 0, room: 0.4,
      play: { '*': 'D2 - - - - - | - - - - - - | - - - - - - | - - - - - - | D2 - - - - - | - - - - - - | - - - - - - | - - - - - -' },
    },
    pulse: {
      by: ['drums', 'tray'], on: 'frame', when: [0, 2], level: -15, pan: 0.1, room: 0.35,
      play: { A: 'd...........  | ........t...', '*': 'D.......t... | d...t...t.k.' },
    },
  },
}
