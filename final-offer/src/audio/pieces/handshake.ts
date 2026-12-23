// The drummer of the handshake: he starts when the hands meet, gets a little faster with every shake and stops dead. One bar
// that never leaves, and a second thought that pushes it up a step. The more tricks can break the grip, the more hands join in.
import type { PieceDef } from '../types.ts'

export const piece: PieceDef | null = {
  id: 'handshake',
  metre: [2, 2, 2, 2],
  tempo: 216,
  swing: 0.53,
  lean: [0, 2, 0, 4, 0, 2, 0, -3],
  scale: 'D Eb F# G A Bb C',
  tuning: { Eb: 13, 'F#': -15, G: -2, A: 2, Bb: -8, C: -4 },
  carpet: 'D5 Eb5 F#5 G5 A5 Bb5 C6 D6 Eb6',
  bars: 4,
  form: 'A A B',
  guest: true,
  parts: {
    drum: {
      by: ['drums', 'tray'], when: [0, 2], level: -3, pan: 0.12, room: 0.18,
      play: { A: 'D.T...T.D...T.k. | D.T.k.T.D.D.T.tk | D.T...T.D...T.k. | D.T.k.T.D.tktktk', B: 'D.T.k.T.D.T.D.T. | D.tkT...D.tkT.k. | D.T.k.T.D.T.D.T. | DktkTktkDktkS...' },
    },
    string: {
      by: ['ud', 'kanun'], when: [0, 2], level: -6, pan: -0.15, room: 0.15,
      play: {
        A: 'D3! . D3 Eb3 . D3 . C3 | D3 . D3 Eb3 F#3 Eb3 D3 . | D3! . D3 Eb3 . D3 . C3 | D3 . F#3 Eb3 D3 C3 D3 .',
        B: 'Eb3! . Eb3 F#3 . Eb3 . D3 | Eb3 . G3 F#3 Eb3 F#3 Eb3 . | G3! . G3 A3 . G3 . F#3 | Eb3 . F#3 Eb3 D3 C3 D3 .',
      },
    },
    frame: {
      by: ['drums'], on: 'frame', when: [0.12, 2], level: -10, pan: -0.25, room: 0.2,
      play: { '*': 'D.....D.D....... | D.....D.D...t.t.' },
    },
    claps: {
      by: ['drums'], on: 'hands', when: [0.3, 2], level: -13, pan: -0.4, room: 0.35,
      play: { '*': '..t...t...t...t.' },
    },
    shiver: {
      by: ['kanun', 'violin'], when: [0.45, 2], level: -13, pan: 0.35, room: 0.3,
      play: { '*': '%A4 - - - - - - - | %Bb4 - - - - - - - | %A4 - - - - - - - | %Bb4 - - - %A4 - - -' },
    },
    zil: {
      by: ['drums'], on: 'zil', when: [0.6, 2], level: -20, pan: 0.5, room: 0.35,
      play: { '*': 't.t.t.t.t.t.t.t.' },
    },
  },
}
