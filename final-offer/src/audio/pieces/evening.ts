// The evening: four chairs in front of four shops, and the tune of the street in its kindest scale. Everybody has a verse:
// Sabri the violin, Leyla the reed flute, then the bridge, Bedri the zither, Perihan the lute, and at last all of them. When
// one has left, the first half of their verse stays empty, and in the second half somebody remembers how it went. On the
// last evening only Hikmet is there, and taps the rhythm of it on his tray.
import type { PieceDef } from '../types.ts'

/** The second half of the tune, low enough for everybody. */
const remembered = `. . . . . . | . . . . . . | . . . . . . | . . . . . .
  D4? - A4 - - G4? | C5 - - - Bb4? A4? | G4? - F4? - E4? F4? | D4? - - - - .`

export const piece: PieceDef | null = {
  id: 'evening',
  metre: [2, 2, 2],
  tempo: 162,
  swing: 0.54,
  lean: [0, 5, -2, 8, 3, 9],
  scale: 'D E F G A Bb C C#',
  tuning: { F: -5, Bb: -6, 'C#': 4 },
  carpet: 'D5 E5 F5 G5 A5 Bb5 C6 D6 E6',
  bars: 8,
  form: 'V N B K U T',
  farewell: 'goodbye',
  parts: {
    sabri: {
      by: ['violin'], when: [0, 2], level: -5, pan: -0.35, room: 0.35,
      play: {
        V: `D4 - /A4! - - G4      | A4 - - - - -         | Bb4 - A4 G4 F4 G4    | /E4 - - - - .
            D4 - /A4! - - G4      | *C5! - - - Bb4 A4    | G4 - F4 - E4 F4      | D4 - - - - .`,
        N: `. . . . . .           | F4? - - - - -        | D4? - - - E4? F4?    | C#4? - - - - .
            . . . . . .           | A4? - - - G4? F4?    | D4? - - - C#4? -     | D4? - - - - .`,
        B: `. . . . . .           | . . . . . .          | . . . . . .          | . . . . /E5? -
            /F5? - - - - -        | /D5? - - - - -       | /C#5? - - - - -      | /D5? - - - - .`,
        K: `. . . . . .           | . . . . . .          | /D5? - - - C5? Bb4?  | /A4? - - - - .
            . . . . . .           | . . . . . .          | /Bb4? - - - A4? -    | F4? - - - - .`,
        U: `. . . . . .           | . . . /F5? - E5?     | /D5? - - - - .       | . . . /C#5? - -
            /D5? - - - - -        | /F5? - - - E5? -     | /D5? - - - C#5? -    | /D5? - - - - .`,
        T: `D5 - /A5! - - G5      | ~A5 - - - - -        | Bb5 - A5 G5 F5 G5    | /E5 - - - - .
            D5 - /A5! - - G5      | *C6! - - - Bb5 A5    | G5 - F5 - E5 F5      | D5 - - - - .`,
      },
    },
    leyla: {
      by: ['ney'], when: [0, 2], level: -6, pan: 0.35, room: 0.45,
      play: {
        V: `. . . . . .           | . . . /F5? - E5?     | D5? - - - - .        | . . . . . .
            . . . . . .           | . . . . . .          | /Bb4? - - - C#5? -   | /D5? - - - - .`,
        N: `D5 - /A5 - - G5       | /A5 - - - - .        | Bb5 - A5 G5 F5 G5    | /E5 - - - - .
            D5 - /A5 - - G5       | *C6 - - - Bb5 A5     | G5 - F5 - E5 F5      | D5 - - - - .`,
        K: `/F5? - - - - -        | /E5? - - - - .       | . . . . . .          | . . . . . .
            /F5? - - - - -        | /A5? - - - G5? F5?   | /D5? - - - E5? -     | /F5? - - - - .`,
        T: `D5 - /A5 - - G5       | A5 - - - - .         | Bb5 - A5 G5 F5 G5    | /E5 - - - - .
            D5 - /A5 - - G5       | *C6 - - - Bb5 A5     | G5 - F5 - E5 F5      | D5 - - - - .`,
      },
    },
    bedri: {
      by: ['kanun'], when: [0, 2], level: -8, pan: 0.15, room: 0.3,
      play: {
        V: `. . F4+A4? . F4+A4? . | . . F4+A4? . F4+A4? . | . . G4+Bb4? . G4+Bb4? . | . . E4+A4? . [C#5? E5?] A5?
            . . F4+A4? . F4+A4? . | . . A4+C5? . A4+C5? . | . . G4+Bb4? . E4+A4? .  | . . F4+A4? . [D5? F5?] A5?`,
        N: `. . F4+A4? . F4+A4? . | . . F4+A4? . F4+A4? . | . . G4+Bb4? . G4+Bb4? . | . . E4+A4? . E4+A4? .
            . . F4+A4? . F4+A4? . | . . A4+C5? . A4+C5? . | . . G4+Bb4? . E4+A4? .  | . . F4+A4? . . .`,
        B: `. . D5+F5? . D5+F5? . | . . A4+C5? . A4+C5? . | . . Bb4+D5? . Bb4+D5? . | . . [A5? G5?] [F5? E5?] A5? .
            . . D5+F5? . D5+F5? . | . . Bb4+D5? . Bb4+D5? . | . . A4+E5? . A4+C#5? . | . . F4+A4? . . .`,
        K: `D5 - *A5! - [A5 Bb5] [A5 G5] | %A5 - - - - -   | [Bb5 C6] [Bb5 A5] A5 G5 F5 [G5 A5] | %E5 - - - - .
            [D5 F5] [A5 D6] A5! - - G5 | *C6! - [D6 C6] [Bb5 A5] Bb5 A5 | G5 [A5 G5] F5 [G5 F5] E5 F5 | %D5 - - - - .`,
        U: `. . . . . .           | . . . . D5? F5?       | . . . . . .             | . . . . C#5? E5?
            . . . . . .           | . . . . C5? F5?       | . . . . . .             | . . . [D5? F5?] A5? D6?`,
        T: `. . D5+F5 . D5+F5? .  | . . [A5 Bb5] [A5 G5] A5 . | . . Bb4+D5 . Bb4+D5? . | . . [E5 F5] [E5 C#5] E5 .
            . . D5+F5 . D5+F5? .  | . . [C6 D6] [C6 Bb5] C6 . | . . Bb4+D5 . A4+C#5? . | %D5 - - - - .`,
      },
    },
    perihan: {
      by: ['ud'], when: [0, 2], level: -4, pan: -0.1, room: 0.25,
      play: {
        '*': `D3 - A3? - F3? -       | D3 - A3? - F3? -       | G2 - D3? - Bb3? -        | A2 - E3? - C#3? -
              D3 - A3? - F3? -       | F2 - C3? - A3? -       | G2 - D3? - A2 -          | D3 - A2? - D3? -`,
        B: `Bb2 - F3? - D3? -      | F2 - C3? - A3? -       | G2 - D3? - Bb3? -        | A2 - E3? - A3? -
            Bb2 - F3? - D3? -      | G2 - D3? - Bb3? -      | A2 - E3? - C#3? -        | D3 - A2? - D3? -`,
        U: `D3 - A3! - - G3        | A3 - - - [D3? F3?] A3?  | Bb3 - A3 G3 F3 G3        | *E3 - - - [A2? C#3?] E3?
            D3 - A3! - - [A3 G3]   | *C4! - - - Bb3 A3      | G3 - F3 - E3 F3          | D3+D2 - - - - .`,
      },
    },
    // Two halves of a bridge: one asks from across the street, the other answers.
    bridge: {
      by: ['violin', 'ney', 'kanun', 'ud'], when: [0, 2], level: -6, pan: -0.3, room: 0.4,
      play: { B: `/D5! - - - C5 Bb4      | C5 - - - Bb4 A4         | Bb4 - A4 - G4 F4         | /A4 - - - - .
                  . . . . . .            | . . . . . .             | . . . . . .              | . . . . . .` },
    },
    answer: {
      by: ['ney', 'kanun', 'ud'], when: [0, 2], level: -6, pan: 0.3, room: 0.45,
      play: { B: `. . . . . .            | . . . . . .             | . . . . . .              | . . . . . .
                  /D5 - - C5 Bb4 A4      | G4 - - A4 Bb4 -         | A4 - - G4 E4 C#4         | /D4 - - - - .` },
    },

    // Who is remembered, and by whom.
    withoutSabri: { by: ['ney', 'kanun', 'ud'], without: 'violin', when: [0, 2], level: -7, pan: 0.2, room: 0.5, play: { V: remembered } },
    withoutLeyla: { by: ['kanun', 'ud'], without: 'ney', when: [0, 2], level: -6, pan: 0.1, room: 0.45, play: { N: remembered } },
    withoutBedri: { by: ['ud'], without: 'kanun', when: [0, 2], level: -5, pan: -0.1, room: 0.35, play: { K: remembered } },
    /** The rhythm of the whole tune, tapped by somebody who never learned to play it. */
    withoutPerihan: {
      by: ['tray'], without: 'ud', when: [0, 2], level: -5, pan: 0.25, room: 0.35,
      play: { '*': `D...T.....t. | D......k.... | D...T.t.t.t. | D......k..k.
                    D...T.....t. | D.......t.t. | D...T...t.t. | D......k....` },
    },

    skin: {
      by: ['drums', 'tray'], on: 'frame', when: [0, 2], level: -14, pan: 0.05, room: 0.25,
      play: { '*': 'D...t...t... | D...t...t.k.', T: 'D...t.k.t... | D...t.k.t.k.' },
    },
    spoon: {
      by: ['tray'], when: [0, 2], level: -18, pan: 0.55, room: 0.35,
      play: { B: '........k... | ....k...k...', K: '........k... | ....k...k...', T: '....k...k.k. | ....k...k...' },
    },

    /** The question of the tune, alone. Nobody plays the answer. */
    goodbye: {
      by: ['violin', 'ney', 'kanun', 'ud'], when: [0, 2], level: -4, pan: 0, room: 0.6,
      play: { '*': 'D4 - A4 - - G4 | A4 - - - - - | Bb4 - A4 G4 F4 G4 | E4? - - - - -' },
    },
  },
}
