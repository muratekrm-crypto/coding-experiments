// Monday: a 9/8 in hicaz on D, early light, somebody already shouting. The tune asks (up to A), the tune answers (down to
// the itchy E flat), asks again, and closes with three claps from the neighbours. In section C the lute offers, the zither
// refuses, each gives in a step at a time, and they shake hands on the same A.
import type { PieceDef } from '../types.ts'

export const piece: PieceDef | null = {
  id: 'monday',
  metre: [2, 2, 2, 3],
  tempo: 236,
  swing: 0.56,
  lean: [0, 3, 0, 5, 0, 2, -3, 7, 4],
  scale: 'D Eb F# G A Bb C',
  tuning: { Eb: 13, 'F#': -15, G: -2, A: 2, Bb: -8, B: -17, C: -4 },
  carpet: 'D5 Eb5 F#5 G5 A5 Bb5 C6 D6 Eb6',
  bars: 8,
  form: 'A A2 B C A3 D B2',
  parts: {
    tune: {
      by: ['ud', 'kanun', 'ney', 'violin'], when: [0, 0.9], level: -4, pan: -0.12, room: 0.2,
      play: {
        A: `A4! . A4 G4 F#4 G4 A4 - -            | A4 . C5 Bb4 A4 G4 *A4 - .
            G4! . G4 F#4 Eb4 F#4 G4 - -          | G4 . Bb4 A4 G4 F#4 *Eb4 - .
            A4! . A4 G4 F#4 G4 A4 - -            | C5 Bb4 A4 Bb4 C5 *D5! C5 Bb4 A4
            Bb4 . A4 G4 F#4 Eb4 F#4 - Eb4        | D4! - D4 . . . . . .`,
        A2: `A4! . [A4 Bb4] G4 F#4 G4 *A4 - [G4 A4] | [Bb4 C5] . C5 Bb4 [A4 Bb4] G4 A4 - .
            G4! . [G4 A4] F#4 Eb4 F#4 *G4 - [F#4 G4] | [A4 Bb4] . Bb4 A4 [G4 A4] F#4 /Eb4 - .
            A4! . A4 G4 [F#4 G4] [A4 Bb4] A4 - -  | C5 Bb4 [A4 Bb4] [C5 D5] *Eb5! D5 C5 Bb4 A4
            Bb4 . A4 G4 F#4 Eb4 [F#4 G4] F#4 Eb4  | D4! - D4 . . . . . .`,
        B: `*D5! - - - C5 D5 B4 - -              | C5 - - - Bb4 C5 *A4 - .
            Bb4 - - - A4 Bb4 *G4 - -             | A4 - G4 F#4 G4 A4 F#4 - .
            *D5! - - - Eb5 D5 C5 - -             | D5 C5 Bb4 C5 A4 Bb4 G4 - A4
            F#4 . F#4 G4 A4 G4 F#4 Eb4 F#4       | *Eb4 - D4! . . . . . .`,
        C: `D4! D4 . D4 - . . . .                | Eb4! Eb4 . Eb4 - . . . .
            F#4! F#4 . F#4 - . . . .             | G4! G4 . G4 - . . . .
            A4! - A4 - A4 A4 [A4 Bb4] [C5 Bb4] [A4 G4] | F#4 G4 A4 Bb4 C5 Bb4 *D5! - -
            C5 Bb4 A4 G4 F#4 Eb4 F#4 - Eb4       | D4! - D4 . . . . . .`,
        A3: `A3! . A3 G3 F#3 G3 A3 - -           | A3 . C4 Bb3 A3 G3 *A3 - .
            G3! . G3 F#3 Eb3 F#3 G3 - -          | G3 . Bb3 A3 G3 F#3 *Eb3 - F#4
            A4! . A4 G4 F#4 G4 [A4 G4] [F#4 G4] A4 | C5 Bb4 A4 Bb4 C5 *D5! C5 Bb4 A4
            Bb4 . [A4 G4] [F#4 G4] F#4 Eb4 F#4 - Eb4 | D4! - D4 . . . . . .`,
        D: `*A4 - - - - - [Bb4 A4] G4 A4         | %A4 - - - - - - - .
            C5 - *Bb4 - A4 - G4 - A4             | %F#4 - - - - - Eb4 - .
            F#4 - - - *G4 - [A4 Bb4] A4 G4       | /Bb4 - - A4 - G4 F#4 - -
            *Eb4 - F#4 - Eb4 - D4 - Eb4          | D4 - - . . [D4 Eb4] [F#4 G4] [A4 B4] [C5 D5]`,
        B2: `D5! - [D5 Eb5] D5 C5 D5 *B4 - -     | C5 - [C5 D5] C5 Bb4 C5 *A4 - .
            Bb4 - [Bb4 C5] Bb4 A4 Bb4 *G4 - -    | A4 - G4 F#4 [G4 A4] [Bb4 A4] F#4 - .
            *D5! - - - Eb5 D5 C5 - -             | [D5 Eb5] D5 C5 Bb4 [A4 Bb4] C5 *Bb4 A4 G4
            F#4 . F#4 G4 A4 G4 F#4 Eb4 F#4       | D4! - D4 . . . [D4 Eb4] F#4 G4`,
      },
    },
    bass: {
      by: ['ud'], when: [0, 0.9], level: -8, pan: 0.05, room: 0.1,
      play: {
        A: `D3 - . D3 - . A2 - .   | D3 - . D3 - A2 D3 - A2   | G2 - . G2 - . D3 - .   | C3 - . C3 - G2 C3 - C3
            D3 - . D3 - . A2 - .   | G2 - . G2 - . C3 - .     | C3 - . Eb3 - . C3 - C3 | D3 - D3 . . . . . .`,
        A2: `D3 - . D3 - . A2 - .  | D3 - . D3 - A2 D3 - A2   | G2 - . G2 - . D3 - .   | C3 - . C3 - G2 C3 - C3
            D3 - . D3 - . A2 - .   | G2 - . G2 - . C3 - .     | C3 - . Eb3 - . C3 - C3 | D3 - D3 . . . . . .`,
        B: `D3 - - A2 - . G2 - .   | C3 - - G2 - . D3 - .     | G2 - - D3 - . G2 - .   | D3 - - A2 - . D3 - .
            D3 - - A2 - . C3 - .   | G2 - - D3 - . G2 - G2    | D3 - . D3 - . A2 - .   | C3 - D3 . . . . . .`,
        C: `D3! D3 . D3 - . . . .  | C3! C3 . C3 - . . . .    | D3! D3 . D3 - . . . .  | G2! G2 . G2 - . . . .
            A2! - A2 - A2 A2 A2 A2 A2 | D3 - . D3 - . G2 - .  | C3 - . Eb3 - . C3 - C3 | D3 - D3 . . . . . .`,
        A3: `D3 - . . . . A2 - .   | D3 - . . . . D3 - .      | G2 - . . . . G2 - .    | C3 - . . . . C3 - C3
            D3 - . D3 - . A2 - .   | G2 - . G2 - . C3 - .     | C3 - . Eb3 - . C3 - C3 | D3 - D3 . . . . . .`,
        D: `D3 - - - - - A2 - -    | D3 - - - - - - - .       | G2 - - - - - D3 - -    | C3 - - - - - - - .
            D3 - - - - - A2 - -    | G2 - - - - - D3 - -      | C3 - - - - - C3 - -    | D3 - - - - - - - .`,
        B2: `D3 - - A2 - . G2 - .  | C3 - - G2 - . D3 - .     | G2 - - D3 - . G2 - .   | D3 - - A2 - . D3 - .
            D3 - - A2 - . C3 - .   | G2 - - D3 - . G2 - G2    | D3 - . D3 - . A2 - .   | D3 - D3 . . . D3 C3 A2`,
      },
    },
    drum: {
      by: ['drums', 'tray'], when: [0, 0.5], level: -8, pan: 0.18, room: 0.16,
      play: {
        '*': `D..kt.k.D..kT.k.t. | D..kt.k.D..kt.t.k. | D..kt.k.D..kT.k.t. | D..kt.k.D.t.T.tktk
              D..kt.k.D..kT.k.t. | D..kt.k.D..kt.t.k. | D..kt.k.D..kT.k.t. | D...D...S...S.S...`,
        B: `D...t.k.D...t...k. | D...t.k.D.k.t...k. | D...t.k.D...t...k. | D...t.k.D.k.T.k.t.
            D..kt.k.D..kT.k.t. | D..kt.k.D..kt.t.k. | D..kt.k.D..kT.k.t. | D.t.D...T.k.t.tktk`,
        C: `D.T...D....kt.t.t. | D.T...D....kt.t.t. | D.T...D....kt.t.t. | D.T...D....kt.t.t.
            D...D...D.t.tktktk | D..kt.k.D..kT.k.t. | D..kt.k.D..kT.k.t. | D...D...S...S.S...`,
        D: `D...........t..... | ........d...t..... | D...........t..... | ........d...t...t.
            D...........t..... | ........d...t..... | D.......d...t..... | D...t...t.k.t.tktk`,
        B2: `D..kt.k.D..kT.k.t. | D..kt.k.D..kt.t.k. | D..kt.k.D..kT.k.t. | D..kt.k.D.t.T.tktk
             D..kt.k.D..kT.k.t. | D..kt.k.D..kt.t.k. | D..kt.k.D..kT.k.t. | D...D...T.k.t.T.tk`,
      },
    },
    clap: {
      by: ['drums'], on: 'hands', when: [0, 0.9], level: -9, pan: -0.35, room: 0.35,
      play: {
        A: '.................. | .................. | .................. | .................. | .................. | .................. | .................. | ........S...S.S...',
        A2: '.................. | .................. | .................. | .................. | .................. | .................. | .................. | ........S...S.S...',
        C: '.................. | .................. | .................. | .................. | .................. | .................. | .................. | ........S...S.S...',
        A3: '.................. | .................. | .................. | .................. | .................. | .................. | .................. | ........S...S.S...',
      },
    },
    chop: {
      by: ['kanun'], when: [0.15, 0.9], level: -14, pan: 0.38, room: 0.22,
      play: {
        '*': `. A4+D5? . A4+D5 . A4+D5? . A4+D5 A4+D5?  | . A4+D5? . A4+D5 . A4+D5? . A4+D5 .
              . G4+D5? . G4+D5 . G4+D5? . G4+D5 G4+D5?  | . G4+C5? . G4+C5 . G4+C5? . G4+C5 .
              . A4+D5? . A4+D5 . A4+D5? . A4+D5 A4+D5?  | . G4+D5? . G4+D5 . G4+D5? . G4+C5 .
              . G4+C5? . G4+C5 . G4+C5? . G4+C5 G4+C5?  | . . . . . . . . .`,
        B: `. A4+D5? . A4+D5 . A4+D5? . G4+D5 G4+D5?    | . G4+C5? . G4+C5 . G4+C5? . A4+D5 .
            . G4+D5? . G4+D5 . G4+D5? . G4+D5 G4+D5?    | . A4+D5? . A4+D5 . A4+D5? . A4+D5 .
            . A4+D5? . A4+D5 . A4+D5? . G4+C5 G4+C5?    | . G4+D5? . G4+D5 . G4+D5? . G4+D5 .
            . A4+D5? . A4+D5 . A4+D5? . A4+D5 .         | . . . . . . . . .`,
        C: `. . . . . . . . . | . . . . . . . . . | . . . . . . . . . | . . . . . . . . .
            . . . . . . . . . | . A4+D5? . A4+D5 . A4+D5? . G4+D5 G4+D5? | . G4+C5? . G4+C5 . G4+C5? . G4+C5 . | . . . . . . . . .`,
        D: '. . . . . . . . . ',
      },
    },
    reply: {
      by: ['kanun', 'ney', 'violin', 'ud'], when: [0, 0.9], level: -7, pan: 0.32, room: 0.25,
      play: {
        C: `. . . . . . [D5 C5] D5! D5              | . . . . . . [C5 Bb4] C5! C5
            . . . . . . [Bb4 A4] Bb4! Bb4           | . . . . . . [A4 G4] A4! A4
            A5! - A5 - A5 A5 [A5 Bb5] [C6 Bb5] [A5 G5] | . . . . . . . . . | . . . . . . . . . | . . . . . . . . .`,
      },
    },
    answer: {
      by: ['kanun', 'violin'], when: [0.3, 0.9], level: -8, pan: 0.32, room: 0.25,
      play: {
        A: `. . . . . . . [A5 Bb5] [A5 G5]          | A5 . . . . . . [D5 C5] [Bb4 A4]
            . . . . . . . [G5 A5] [G5 F#5]          | G5 . . . . . . [Eb5 F#5] [G5 F#5]
            . . . . . . . [A5 Bb5] [A5 G5]          | . D5 . D5 . D5 . D5 D5
            . C5 . C5 . C5 . C5 C5                  | . . . [D5 Eb5] [F#5 G5] [A5 G5] F#5 *Eb5 D5`,
        A2: `. . . . . . . [D5 Eb5] [F#5 G5]        | A5! . . . . . . [D5 C5] [Bb4 A4]
            . . . . . . . [C5 D5] [Eb5 F#5]         | G5! . . . . . . [Eb5 D5] [C5 Bb4]
            . . . . . . . [A5 Bb5] [A5 G5]          | [C6 Bb5] [A5 Bb5] C6 D6 Eb6 D6 C6 Bb5 A5
            . C5 . C5 . C5 . C5 C5                  | . . . [D6 C6] [Bb5 A5] [G5 F#5] Eb5 *F#5 D5`,
        B: `%D5 - - - - - - - -                     | . . . . . . . [A5 G5] [F#5 G5]
            %Bb4 - - - - - - - -                    | . . . . . . . [F#5 G5] [A5 C6]
            %D5 - - - - - - - -                     | . . . . . . . [G5 F#5] [G5 A5]
            F#5 . . . . . . . .                     | . . . [D5 Eb5] [F#5 G5] [A5 Bb5] [A5 G5] [F#5 Eb5] D5`,
        A3: `[D5 A4] [D5 Eb5] [F#5 Eb5] [D5 C5] D5 . . . . | . . . . . . [A5 G5] [F#5 G5] A5
            [G4 D5] [G5 A5] [Bb5 A5] [G5 F#5] G5 . . . . | . . . . . . [Eb5 F#5] [G5 A5] [Bb5 A5]
            . . . . . . . [A5 Bb5] [A5 G5]          | . D5 . D5 . D5 . D5 D5
            . C5 . C5 . C5 . C5 C5                  | . . . [D5 Eb5] [F#5 G5] [A5 G5] F#5 *Eb5 D5`,
        D: `. . . . . . . . .                       | . . [A5 G5] [F#5 G5] A5 . . . .
            . . . . . . . . .                       | . . [F#5 Eb5] [D5 Eb5] F#5 . . . .
            . . . . . . . . .                       | . . [Bb5 A5] [G5 A5] Bb5 . . . .
            . . . . . . . . .                       | . . . . . . . . .`,
        B2: `. . . . . . . [D6 C6] [B5 A5]          | . . . . . . . [C6 Bb5] [A5 G5]
            . . . . . . . [Bb5 A5] [G5 F#5]         | . . . . . . . [F#5 G5] [A5 C6]
            %D6 - - - - - %C6 - -                   | . . . . . . . [Bb5 A5] [G5 A5]
            F#5 . . . . . . . .                     | . . . [D5 Eb5] [F#5 G5] [A5 G5] F#5 . .`,
      },
    },
    frame: {
      by: ['drums'], on: 'frame', when: [0.25, 0.9], level: -11, pan: -0.25, room: 0.2,
      play: {
        '*': 'D.......D...t..... | D.......D...t...t.',
        C: `D.......t......... | D.......t......... | D.......t......... | D.......t.........
            D...D...D...D.D.D. | D.......D...t..... | D.......D...t...t. | D...D...S...S.S...`,
      },
    },
    breath: {
      by: ['ney', 'violin'], when: [0.35, 0.9], level: -8, pan: -0.38, room: 0.4,
      play: {
        A: `. . . . . . . . .                       | /A4 - - - - - - - .
            . . . . . . . . .                       | /G4 - - - - F#4 /Eb4 - -
            . . . . . . . . .                       | /C5 - Bb4 - C5 *D5 C5 Bb4 A4
            Bb4 - A4 G4 F#4 Eb4 F#4 - Eb4           | D4 - - - - . . . .`,
        A2: `A5! - A5 G5 F#5 G5 *A5 - -             | A5 - C6 Bb5 A5 G5 *A5 - .
            G5 - G5 F#5 Eb5 F#5 *G5 - -             | G5 - Bb5 A5 G5 F#5 /Eb5 - -
            A5! - A5 G5 F#5 G5 *A5 - -              | C6 Bb5 A5 Bb5 C6 *D6 C6 Bb5 A5
            Bb5 - A5 G5 F#5 Eb5 F#5 - Eb5           | /D5 - - - - . . . .`,
        B: `*D5! - - - C5 D5 /B4 - -                | C5 - - - Bb4 C5 /A4 - .
            *Bb4 - - - A4 Bb4 /G4 - -               | A4 - G4 F#4 G4 A4 /F#4 - .
            *D5! - - - Eb5 D5 /C5 - -               | D5 C5 Bb4 C5 A4 Bb4 /G4 - A4
            F#4 - - G4 A4 G4 F#4 Eb4 F#4            | *Eb4 - D4 - - . . . .`,
        C: '. . . . . . . . . | . . . . . . . . . | . . . . . . . . . | . . . . . . . . . | /A4 - - - - - - - - | F#4 G4 A4 Bb4 C5 Bb4 *D5! - - | C5 Bb4 A4 G4 F#4 Eb4 F#4 - Eb4 | D4 - - - - . . . .',
        A3: `/A4 - - - - - - - -                    | /C5 - - - Bb4 - A4 - .
            /G4 - - - - - - - -                     | /Bb4 - - A4 - - /Eb4 - .
            /A4 - - - - - - - -                     | /C5 - Bb4 - C5 *D5 C5 Bb4 A4
            Bb4 - A4 G4 F#4 Eb4 F#4 - Eb4           | D4 - - - - . . . .`,
        D: `/A5 - - - - - Bb5 A5 G5                 | *A5 - - - - - - - .
            /C6 - - Bb5 - A5 G5 - A5                | *F#5 - - - - - /Eb5 - .
            /F#5 - - - G5 - A5 Bb5 A5               | *Bb5 - - A5 - G5 F#5 - -
            /Eb5 - F#5 - *Eb5 - D5 - Eb5            | D5 - - - - - - . .`,
        B2: `*D6! - - - C6 D6 /B5 - -               | C6 - - - Bb5 C6 /A5 - .
            *Bb5 - - - A5 Bb5 /G5 - -               | A5 - G5 F#5 G5 A5 /F#5 - .
            *D5! - - - Eb5 D5 /C5 - -               | D5 C5 Bb4 C5 A4 Bb4 /G4 - A4
            F#4 - - G4 A4 G4 F#4 Eb4 F#4            | D4 - - - - . . . .`,
      },
    },
    busy: {
      by: ['drums', 'tray'], when: [0.5, 0.9], level: -8, pan: 0.18, room: 0.16,
      play: {
        '*': `D.tkt.k.D.tkT.kkt. | D.tkt.k.D.tkt.tkk. | D.tkt.k.D.tkT.kkt. | D.tkt.kkD.t.T.tktk
              D.tkt.k.D.tkT.kkt. | D.tkt.k.D.tkt.tkk. | D.tkt.k.DkttTkktkk | D...D...S...S.S...`,
        C: `D.T...D....kt.t.t. | D.T...D....kt.t.t. | D.T...D....kt.t.t. | D.T...D....kt.t.t.
            D...D...D.t.tktktk | D.tkt.k.D.tkT.kkt. | D.tkt.k.DkttTkktkk | D...D...S...S.S...`,
        D: `D.......k...t...k. | ....k...d...t...k. | D.......k...t...k. | ....k...d...t.k.t.
            D.......k...t...k. | ....k...d...t...k. | D...k...d...t.k.t. | D...t.k.t.k.tktktk`,
        B2: `D.tkt.k.D.tkT.kkt. | D.tkt.k.D.tkt.tkk. | D.tkt.k.D.tkT.kkt. | D.tkt.kkD.t.T.tktk
             D.tkt.k.D.tkT.kkt. | D.tkt.k.D.tkt.tkk. | D.tkt.k.DkttTkktkk | D...D...T.k.t.Ttkk`,
      },
    },
    fiddle: {
      by: ['violin'], when: [0.55, 0.9], level: -10, pan: 0.12, room: 0.3,
      play: {
        A: `A5! . A5 G5 F#5 G5 ~A5 - -              | A5 . C6 Bb5 A5 G5 /A5 - .
            G5! . G5 F#5 Eb5 F#5 ~G5 - -            | G5 . Bb5 A5 G5 F#5 /Eb5 - .
            A5! . A5 G5 F#5 G5 ~A5 - -              | C6 Bb5 A5 Bb5 C6 *D6! C6 Bb5 A5
            Bb5 . A5 G5 F#5 Eb5 F#5 - Eb5           | D5! - D5 . . . . . .`,
        A2: `. . . . . . /D5 - Eb5                  | F#5 - - - - - /G5 - .
            . . . . . . /C5 - D5                    | Eb5 - - - - - /F#5 - .
            /A5 - - - - - - - -                     | *Bb5 - - /A5 - - *G5 - -
            /F#5 - - Eb5 - - ~F#5 - Eb5             | D5! - D5 . . . . . .`,
        B: `~F#5 - - - - - G5 - -                   | ~Eb5 - - - - - F#5 - .
            ~D5 - - - - - Bb4 - -                   | ~F#5 - - - - - D5 - .
            ~F#5 - - - - - Eb5 - -                  | ~D5 - - - - - Bb4 - -
            A4 - - Bb4 - - A4 - -                   | *Eb5 - D5! . . . . . .`,
        C: `. . . . . . . /D5 -                     | . . . . . . . /C5 -
            . . . . . . . /Bb4 -                    | . . . . . . . /A4 -
            A5! - A5 - A5 A5 [A5 Bb5] [C6 Bb5] [A5 G5] | F#5 G5 A5 Bb5 C6 Bb5 *D6! - -
            C6 Bb5 A5 G5 F#5 Eb5 ~F#5 - Eb5         | D5! - D5 . . . . . .`,
        A3: `A4! . A4 G4 F#4 G4 ~A4 - -             | A4 . C5 Bb4 A4 G4 /A4 - .
            G4! . G4 F#4 Eb4 F#4 ~G4 - -            | G4 . Bb4 A4 G4 F#4 /Eb4 - .
            A5! . A5 G5 F#5 G5 ~A5 - -              | C6 Bb5 A5 Bb5 C6 *D6! C6 Bb5 A5
            Bb5 . A5 G5 F#5 Eb5 F#5 - Eb5           | D5! - D5 . . . . . .`,
        D: `D5? - - - - - - - -                     | D5? - - - - - C5? - -
            C5? - - - - - - - -                     | A4? - - - - - Bb4? - -
            A4? - - - - - - - -                     | G4? - - - - - A4? - -
            C5? - - - - - - - -                     | /A4 - - - - - B4 - C5`,
        B2: `D6! - [D6 Eb6] D6 C6 D6 ~B5 - -        | C6 - [C6 D6] C6 Bb5 C6 *A5 - .
            Bb5 - [Bb5 C6] Bb5 A5 Bb5 ~G5 - -       | A5 - G5 F#5 [G5 A5] [Bb5 A5] F#5 - .
            *D6! - - - Eb6 D6 /C6 - -               | D6 C6 Bb5 C6 A5 Bb5 /G5 - A5
            F#5 . F#5 G5 A5 G5 F#5 Eb5 F#5          | D5! - D5 . . . . . .`,
      },
    },
    zil: {
      by: ['drums'], on: 'zil', when: [0.6, 0.9], level: -20, pan: 0.5, room: 0.35,
      play: { '*': 't...t...t...t.t.t. | t...t...t...t.D...', D: '............D..... | ..................' },
    },
    offbeat: {
      by: ['drums'], on: 'hands', when: [0.7, 0.9], level: -13, pan: -0.45, room: 0.35,
      play: { '*': '..t...t...t...t.t. ', D: '..................', C: `.................. | .................. | .................. | ..................
            ..t...t...t...t.t. | ..t...t...t...t.t. | ..t...t...t...t.t. | ..................` },
    },
    spoon: {
      by: ['tray'], when: [0.75, 2], level: -14, pan: 0.55, room: 0.25,
      play: { '*': 'K...k...k...k.k.k. | K...k...k...k.k.kk' },
    },

    // On the doorstep the floor falls away: no deep drum, no way home, everybody stuck on the two notes that rub.
    itch: {
      by: ['ud', 'kanun', 'ney', 'violin'], when: [0.9, 2], level: -5, pan: -0.12, room: 0.2,
      play: {
        '*': `Eb4! . Eb4 F#4 Eb4 F#4 Eb4 - [F#4 Eb4]   | Eb4 . Eb4 F#4 G4 F#4 Eb4 - .
              Eb4! . Eb4 F#4 Eb4 F#4 Eb4 - [F#4 Eb4]   | F#4 . G4 F#4 A4 G4 *Bb4! - .
              Bb4! . Bb4 A4 Bb4 A4 Bb4 - [A4 Bb4]      | Bb4 . C5 Bb4 A4 Bb4 A4 G4 F#4
              Eb4! . Eb4 F#4 Eb4 F#4 G4 F#4 Eb4        | F#4 Eb4 F#4 Eb4 F#4 Eb4 F#4 - Eb4`,
      },
    },
    shiver: {
      by: ['kanun', 'ud'], when: [0.9, 2], level: -10, pan: 0.32, room: 0.3,
      play: { '*': '%A5 - - - - - %Bb5 - - | %A5 - - - - - %G5 - - | %A5 - - - - - %Bb5 - - | %C6 - - %Bb5 - - %A5 - -' },
    },
    hover: {
      by: ['violin', 'ney'], when: [0.9, 2], level: -13, pan: 0.05, room: 0.45,
      play: { '*': '~Eb5 - - - - - - - - | ~Eb5 - - - - - /F#5 - - | ~Eb5 - - - - - - - - | /G5 - - /F#5 - - ~Eb5 - -' },
    },
    gasp: {
      by: ['ney'], when: [0.9, 2], level: -10, pan: -0.38, room: 0.45,
      play: { '*': '. . . . . . /Bb4 - A4 | /Bb4 - - - - - - - . | . . . . . . /Bb4 - C5 | /Bb4 - A4 - G4 - /F#4 - -' },
    },
    pedal: {
      by: ['ud', 'drums'], on: 'drone', when: [0.9, 2], level: -8, pan: 0, room: 0.25,
      play: { '*': 'A2 - - - - - - - - | A2 - - - - - - - - | A2 - - - - - - - - | A2 - - - - - - - -' },
    },
    nerves: {
      by: ['drums', 'tray'], when: [0.9, 2], level: -10, pan: 0.18, room: 0.2,
      play: { '*': 't.kkt.k.t.kkt.kkt. | t.kkt.k.t.kkt.t.k. | t.kkt.k.t.kkt.kkt. | t.kkt.k.t.k.t.r.r.' },
    },
    heart: {
      by: ['drums'], on: 'davul', when: [0.9, 2], level: -12, pan: 0, room: 0.2,
      play: { '*': 'd.d...............' },
    },
  },
}
