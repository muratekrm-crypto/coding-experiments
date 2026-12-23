// Doors, offers and the choice of tricks: nobody is in the shop, and one may hum. A tune in two that puts its hands in its
// pockets. In section C it weighs one thing against another, and the other half of you answers from below.
import type { PieceDef } from '../types.ts'

export const piece: PieceDef | null = {
  id: 'shop',
  metre: [2, 2, 2, 2],
  tempo: 254,
  swing: 0.59,
  lean: [0, 6, 0, 8, 0, 6, 2, 10],
  scale: 'G A B C D E F#',
  tuning: { B: -13, 'F#': -9, E: -4 },
  carpet: 'G4 A4 B4 C5 D5 E5 F#5 G5 A5',
  bars: 8,
  form: 'A A2 B A C A2 D B',
  parts: {
    tune: {
      by: ['kanun', 'ud', 'ney', 'violin'], when: [0, 2], level: -5, pan: 0.15, room: 0.22,
      play: {
        A: `D5 . G5 A5 B5! . B5 .        | C6 B5 A5 B5 G5 - . .
            E5 . A5 B5 C6! . C6 .        | D6 C6 B5 C6 A5 - . .
            D6! . D6 B5 C6 . C6 A5       | B5 . B5 G5 A5 - . F#5
            G5 A5 B5 C6 D6 B5 A5 F#5     | G5! . G5 . . . . .`,
        A2: `D5 . [G5 A5] [B5 A5] *B5 . B5 . | [C6 B5] [A5 B5] C6 A5 *G5 - . .
             E5 . [A5 B5] [C6 B5] *C6 . C6 . | [D6 C6] [B5 C6] D6 B5 *A5 - . .
             D6! . [D6 C6] B5 C6 . [C6 B5] A5 | B5 . [B5 A5] G5 *A5 - . F#5
             G5 [A5 G5] B5 [C6 B5] D6 B5 [A5 G5] F#5 | G5! . G5 . . . . .`,
        B: `B5 - *D6 - - C6 B5 -         | A5 - *C6 - - B5 A5 -
            G5 - *B5 - - A5 G5 F#5       | A5 - - - . . D5 .
            B5 - *D6 - - E6 D6 -         | C6 - *E6 - - D6 C6 -
            B5 C6 D6 B5 A5 B5 G5 F#5     | G5! . G5 . . . D5 .`,
        C: `E6! . D6 . B5 . . .          | . . . . . . . .
            D6! . C6 . A5 . . .          | . . . . . . . .
            C6 . B5 . G5 . A5 B5         | C6 . A5 . F#5 . G5 A5
            B5 . G5 . E5 . F#5 .         | G5! . . D5 [G5 A5] [B5 C6] D6 .`,
        D: `. . . . . . B5? G5?          | . . . . . . . .
            . . . . . . C6? A5?          | . . . . . . . .
            . . . . . . B5? G5?          | . . . . . . . .
            . . . . . . . .              | . . . . [D5 E5] [F#5 G5] A5 .`,
      },
    },
    bass: {
      by: ['ud'], when: [0, 2], level: -7, pan: -0.12, room: 0.12,
      play: {
        '*': `G2! . D3 . G2 . D3 .        | G2 . D3 . G2 . B2 .
              C3 . G2 . A2 . E3 .         | D3 . A2 . D3 . F#3 .
              D3 . A2 . D3 . F#2 .        | G2 . D3 . F#2 . D3 .
              E3 . C3 . D3 . D3 .         | G2! . D3 . G2 . . .`,
        B: `G2 . D3 . G2 . D3 .          | D3 . A2 . D3 . A2 .
            E3 . B2 . E3 . B2 .          | D3 . A2 . D3 . F#3 .
            G2 . D3 . G2 . D3 .          | C3 . G2 . C3 . E3 .
            G2 . D3 . D3 . F#2 .         | G2! . D3 . G2 . . .`,
        C: `G2! . . . G2 . . .           | . . . . . . . .
            D3! . . . D3 . . .           | . . . . . . . .
            C3 . G2 . C3 . . .           | D3 . A2 . D3 . . .
            E3 . B2 . C3 . D3 .          | G2! . . . G2 . D3 .`,
        D: `E3 . . . B2 . . .            | E3 . . . D3 . B2 .
            A2 . . . E3 . . .            | D3 . . . A2 . F#3 .
            C3 . . . G2 . . .            | G2 . . . B2 . . .
            D3 . . . D3 . F#2 .          | G2 . D3 . G2 . . .`,
      },
    },
    fingers: {
      by: ['drums', 'tray'], when: [0, 2], level: -11, pan: 0.1, room: 0.15,
      play: {
        '*': 'd...t...d.k.t... | d...t.k.d.k.t.k.',
        C: `D...d...D....... | ....t.k.t....... | D...d...D....... | ....t.k.t.......
            d...t...d.k.t... | d...t.k.d.k.t.k. | d...t...d.k.t... | D.......D.t.t.k.`,
        D: 'd.......t....... | d.......t...k...',
      },
    },
    spoon: {
      by: ['tray'], when: [0, 2], level: -17, pan: 0.5, room: 0.25,
      play: { '*': '....k.......k... | ....k.......k.k.', C: '................ | ....K.k.k....... | ................ | ....K.k.k....... | ....k.......k... | ....k.......k... | ....k.......k... | ................' },
    },
    // The other half of you.
    other: {
      by: ['ney', 'violin', 'ud'], when: [0, 2], level: -8, pan: -0.3, room: 0.35,
      play: {
        C: `. . . . . . . .              | E5 . D5 . B4 - - .
            . . . . . . . .              | D5 . C5 . A4 - - .
            . . . . . . . .              | . . . . . . . .
            . . . . . . . .              | . . . . . . . .`,
        D: `/E5 - - - G5 - A5 -          | /B5 - - - - - A5 G5
            /A5 - - - C6 - B5 -          | A5 - - - - - . .
            /G5 - - - B5 - C6 -          | /D6 - - - - - C6 B5
            A5 - - - C6 B5 A5 F#5        | /G5 - - - . . . .`,
      },
    },
    chop: {
      by: ['kanun', 'violin'], when: [0.3, 2], level: -17, pan: 0.42, room: 0.25,
      play: {
        '*': `. . G4+B4? . . . G4+B4? .    | . . G4+B4? . . . G4+B4? .
              . . A4+C5? . . . A4+C5? .    | . . F#4+A4? . . . F#4+C5? .
              . . F#4+C5? . . . F#4+C5? .  | . . G4+B4? . . . F#4+A4? .
              . . G4+C5? . . . F#4+C5? .   | . . G4+B4? . G4+B4? . . .`,
        C: '. . . . . . . .',
      },
    },
    fiddle: {
      by: ['violin'], when: [0.45, 2], level: -14, pan: -0.42, room: 0.4,
      play: {
        A: `. . . . . . . .              | . . . . . . [D5 E5] [F#5 G5]
            /A4 - - - - - - -            | /F#4 - - - - - - .
            . . . . . . . .              | . . . . . . . .
            B4 - - - A4 - - -            | /G4 . G4 . . . . .`,
        A2: `B4? - - - - - - -            | /G4? - - - - - - .
             /C5? - - - - - - -           | /A4? - - - - - - .
             /F#4? - - - - - - -          | /G4? - - - /F#4? - - -
             B4? - - - /A4? - - -         | /G4? . G4 . . . . .`,
        B: `G5? - B5 - - A5 G5 -         | F#5? - A5 - - G5 F#5 -
            E5? - G5 - - F#5 E5 D5       | /F#5? - - - . . . .
            G5? - B5 - - C6 B5 -         | A5? - C6 - - B5 A5 -
            G5? A5 B5 G5 F#5 G5 E5 D5    | D5 . D5 . . . . .`,
      },
    },
    zil: { by: ['drums'], on: 'zil', when: [0.7, 2], level: -25, pan: 0.5, room: 0.35, play: { '*': '....t.......t...', C: '................' } },
  },
}
