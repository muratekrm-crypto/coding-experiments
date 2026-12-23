import { placed } from '../art.ts'
import { eyeCut, eyeParts, type Eye } from '../figure.ts'
import { armParts } from '../limbs.ts'
import { curve, limb, loop, moved, oval, poly } from '../path.ts'
import type { Art, Dye, FigureDef, Pose, Sheet } from '../types.ts'

const teeth: Dye = ['#ffffff', '#ffeccb']
const throat: Dye = ['#74123a', '#3a0a1c']
const gold: Dye = ['#ffcf3a', '#dd8a10']

const ringOf = (x: number, y: number, r: number, hole: number): string => `${oval(x, y, r)}${oval(x, y, hole)}`

// ---- The Man of Round Numbers: he, his stick and his shadow add up to a hundred

const round = ((): FigureDef => {
  const skin: Dye = 'skin2'
  const coat: Dye = ['#f9bd2c', '#e07d0c']
  const plum: Dye = ['#7a4cc2', '#432880']
  const cotton: Dye = ['#fffdf4', '#e6d3f0']
  const eye: Eye = { shape: oval(0, 0, 16.5), at: [12, -45], lid: ['#dc9560', '#c27a4c'], pupil: 8 }

  const curls: Sheet[] = [[-46, -64, 13], [-34, -4, 11], [-45, -18, 13], [-51, -41, 14]].map(([x, y, r]): Sheet => ({ d: oval(x!, y!, r!), dye: cotton, ink: 3.2, rows: [{ d: oval(x!, y!, r! * 0.5), gap: 6, r: 1.2 }] }))
  const head: Sheet[] = [
    // the other glass, looking around the corner
    { d: ringOf(49, -51, 17, 10), dye: gold, ink: 3 },
    { d: oval(58, -37, 15), dye: skin, span: [-100, 6], ink: 3.6, lines: [{ d: curve('62,-29 57,-33 53,-27'), w: 1.7 }] },
    { d: oval(0, -48, 52), dye: skin, cuts: [eyeCut(eye)], patches: [{ d: oval(10, -10, 8.6), dye: ['#ef8f7c', '#dd6f62'], ink: 0 }], rows: [{ d: oval(10, -10, 5), gap: 5.7, r: 1.3 }] },
    { d: oval(-18, -44, 11), dye: skin, span: [-100, 6], ink: 3, lines: [{ d: oval(-18, -44, 5), w: 1.5, taper: 'none' }] },
    ...curls,
  ]
  /** Two round lips, or a round hole. */
  const lip = (x: number, y: number, r: number): Sheet => ({ d: oval(x, y, r), dye: ['#cf5a56', '#a83c48'], ink: 2.4 })
  const mouths: Record<string, Art> = {
    flat: [lip(-1, 7, 8), lip(3, -5, 7.6)],
    smile: [{ d: loop('-20,-8! -10,4 2,5! 3,1 -8,-1'), dye: 'ink', ink: 1 }, lip(2, 5, 6.6), lip(5, -5, 6.6)],
    frown: [{ d: loop('-16,10! -8,1 1,-2! 2,2 -7,5'), dye: 'ink', ink: 1 }, lip(-1, 6, 7), lip(1, -5, 6.4)],
    grin: [{ d: oval(-8, 0, 14), dye: teeth, ink: 3, edge: 0.3, lines: [{ d: 'M-22,0L6,0', w: 1.8, taper: 'none' }, { d: 'M-15,-11L-15,11M-8,-13L-8,13M-1,-11L-1,11', w: 1.3, taper: 'none' }] }],
    open: [{ d: oval(-6, 2, 15), dye: throat, ink: 3.4, patches: [{ d: oval(-6, 12, 8), dye: 'rose', ink: 1.4 }] }],
  }
  const glass: Sheet[] = [
    { d: limb([[-22, 0, 2.6], [-34, 2, 2.6]]), dye: gold, ink: 2 },
    { d: ringOf(0, 0, 27, 17), dye: gold, ink: 3.4, rows: [{ d: oval(0, 0, 22.2), gap: 7, r: 1.5 }] },
  ]
  const hat: Sheet[] = [
    { d: oval(0, -30, 33), dye: coat, patches: [{ d: loop('-40,-22! 0,-14 40,-22! 40,-8! 0,0 -40,-8!'), dye: plum, ink: 2.4 }], rows: [{ d: oval(0, -44, 9), gap: 9.4, r: 2.6 }, { d: curve('-26,-13 0,-7 26,-13'), gap: 9, r: 2 }] },
    { d: limb([[-40, 0, 7], [0, 2, 7], [40, 0, 7]]), dye: coat },
    { d: oval(0, -64, 8), dye: plum, ink: 3 },
  ]

  const ringRow = (r: number, count: number, size: number, shape: 'round' | 'diamond' = 'round') => ({ d: oval(0, -90, r), gap: (2 * Math.PI * r) / count, r: size, shape })
  const wheel: Sheet[] = [{
    d: ringOf(0, -90, 90, 47),
    dye: coat,
    patches: [
      { d: loop('-96,-64! -40,-46 0,-42 40,-46 96,-64! 96,6! -96,6!'), dye: plum, ink: 2.6 },
      { d: ringOf(0, -90, 56, 40), dye: cotton, ink: 2.4 },
    ],
    rows: [ringRow(51.4, 40, 1.7), ringRow(72, 20, 4.4)],
    lines: [{ d: oval(0, -90, 83), w: 1.6, taper: 'none' }],
  }]
  const ruff: Sheet[] = [-26, -9, 9, 26].map((x): Sheet => ({ d: oval(x, 0, 12), dye: cotton, ink: 3, holes: [{ x, y: 0, r: 2.4 }] }))

  // On the stage customers face left, so his numbers are cut the wrong way round to be read the right way round.
  const digits = {
    0: [{ d: ringOf(0, 0, 15, 6.4) }],
    1: [{ d: poly('-9,-13 1,-22 6,-22 6,21 -3,21 -3,-11') }],
    3: [{ d: limb([[-9, -15, 4.4], [1, -19, 4.6], [9, -11, 4.6], [0, -2, 4.6], [10, 8, 4.8], [2, 17, 4.6], [-10, 13, 4.4]]) }],
    4: [{ d: `${poly('0,-22 9,-22 9,3 14,3 14,11 9,11 9,21 0,21 0,11 -14,11 -14,4')}${poly('0,-9 0,3 -6,3')}` }],
    7: [{ d: poly('-12,-21 13,-21 13,-13 1,21 -9,21 2,-12 -12,-12') }],
    9: [{ d: limb([[9, -9, 4.4], [9, 6, 4.4], [0, 20, 4.2]]) }, { d: ringOf(0, -9, 13, 5) }],
  } as const
  const number = (...set: [digit: keyof typeof digits, x: number, y?: number, turn?: number][]): Sheet[] =>
    placed(set.flatMap(([digit, x, y = 0, turn = 0]) => placed(digits[digit].map(({ d }): Sheet => ({ d, dye: 'madder', ink: 2.8, edge: 0.6 })), { x, y, turn })), { flip: true })
  const numbers = {
    n97: number([9, -14], [7, 15]),
    n99: number([9, -14], [9, 14]),
    n13: number([1, -12], [3, 11]),
    fall: number([9, -12, -8, -24], [3, 12, 9, 28]),
    n0: number([0, 0]),
    n137: number([1, -23], [3, -2], [7, 23]),
    n140: number([1, -25], [4, -4], [0, 25]),
    n100: number([1, -26], [0, -6], [0, 25]),
  }

  /** What was left over. */
  const rests = { seven: number([7, 0]), four: number([4, 0]) }
  const twinkle = (x: number, y: number, size: number): Sheet => ({ d: moved(loop('0,-16! 3,-3! 16,0! 3,3! 0,16! -3,3! -16,0! -3,-3!'), { x, y, size }), dye: teeth, ink: 2.2, edge: 0.1 })
  const gleams = { one: [twinkle(-36, -34, 1), twinkle(34, 26, 0.8)], two: [twinkle(38, -30, 1.1), twinkle(-34, 28, 0.9), twinkle(66, -66, 1)] }

  const bead = (y: number, r: number, dye: Dye = coat): Sheet => ({ d: oval(0, y, r), dye, ink: 3.4, rows: [{ d: oval(0, y, r * 0.5), gap: r * 0.6, r: 1.4 }] })
  const upper: Sheet[] = [bead(32, 14), bead(4, 19)]
  const fore: Sheet[] = [bead(38, 11, cotton), bead(22, 13), bead(2, 15)]
  const shoe: Sheet[] = [
    { d: oval(0, 0, 13), dye: plum, ink: 3.2 },
    { d: oval(4, 20, 18), dye: 'madder', holes: [{ x: 4, y: 20, r: 4.4 }], rows: [{ d: oval(4, 20, 11), gap: 8.6, r: 1.6 }] },
  ]
  /** The one in front of the noughts. It stands by itself. */
  const stick: Sheet[] = [
    { d: poly('-9,0 -9,-170 7,-170 38,-146 30,-130 9,-144 9,0'), dye: 'madder', rows: [{ d: 'M0,-128L0,-20', gap: 12, r: 3 }, { d: 'M4,-156L28,-139', gap: 10, r: 2.2 }] },
    { d: limb([[-19, -6, 6], [19, -6, 6]]), dye: gold, ink: 3.4 },
  ]
  const shade: Sheet = { d: ringOf(0, 0, 54, 27), dye: ['#8f78b4', '#5a4487'], ink: 3, edge: 0.5 }
  const cloth: Sheet[] = [{ d: oval(4, 26, 17), dye: 'turquoise', ink: 3.2, rows: [{ d: oval(4, 26, 10.5), gap: 8.2, r: 2 }] }]

  /** The near hand on the cloth, the cloth on the number, the eyes on both. */
  const rub = (armA: number, foreA: number, number: keyof typeof numbers): Pose => ({
    turn: { body: 1, head: 8, brow: 9, armA, foreA, handA: 8 }, show: { number, handA: 'cover', jaw: 'flat' }, lid: 0.3, under: 0.1, look: [0.5, 1],
  })

  const spill = (pose: Pose, rest: keyof typeof rests, to: [number, number]): Pose => ({ ...pose, show: { ...pose.show, rest }, move: { rest: to } })

  return {
    id: 'round',
    name: 'The Man of Round Numbers',
    tall: 340,
    parts: [
      { id: 'stand2', at: [-86, 0], late: 0.25 },
      { id: 'shadow', on: 'stand2', at: [0, -54], art: shade },
      { id: 'stick', on: 'stand', at: [121, 0], hang: true, art: stick, loose: 0.3 },
      { id: 'legB', at: [30, -38], art: shoe },
      { id: 'legA', at: [-24, -38], art: shoe },
      { id: 'number', on: 'body', at: [0, -90], art: numbers, loose: 0.5 },
      { id: 'body', at: [0, -26], art: wheel },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [0, -178], art: head },
      { id: 'jaw', on: 'head', at: [43, -14], art: mouths },
      { id: 'glass', on: 'head', at: [12, -45], art: glass, loose: 0.1 },
      { id: 'hat', on: 'head', at: [-10, -101], turn: -7, art: hat },
      { id: 'brow', on: 'head', at: [15, -80], art: { d: loop('-18,6! -10,-3 0,-7 10,-3 18,6! 9,3 0,1 -9,3'), dye: plum, ink: 2.2 } },
      { id: 'ruff', on: 'body', at: [0, -174], art: ruff, loose: 0.1 },
      { id: 'rest', on: 'body', at: [0, -90], art: rests, show: '' },
      { id: 'gleam', on: 'body', at: [0, -90], art: gleams, show: '', loose: 0 },
      ...armParts({ side: 'B', at: [58, -138], upper, fore, elbow: 36, wrist: 42, skin, hand: 0.44 }),
      { id: 'cloth', on: 'handA', at: [0, 0], art: cloth, loose: 0.3 },
      ...armParts({ side: 'A', at: [-66, -128], upper, fore, elbow: 36, wrist: 42, skin, hand: 0.44 }),
    ],
    moods: {
      curious: { turn: { body: 2, armA: 50, foreA: -88, handA: 0, armB: -40, foreB: -84, handB: 46, number: -4 }, show: { number: 'n97', handA: 'fist', handB: 'cover' } },
      tempted: { turn: { body: 6, armA: 22, foreA: -58, handA: -20, armB: -56, foreB: -50, handB: 30, number: 0 }, show: { number: 'n99', handA: 'hold', handB: 'cover' } },
      offended: { turn: { body: -4, armA: 58, foreA: -100, handA: 0, armB: -88, foreB: -16, handB: 12, number: 9, brow: 24 }, move: { brow: [7, 11] }, show: { number: 'n13', handA: 'fist', handB: 'stop' } },
      shocked: { turn: { body: -5, hat: -13, armA: 104, foreA: 36, handA: 10, cloth: 30, armB: -128, foreB: -20, number: 0, stick: 13 }, move: { hat: [-4, -20], stick: [8, 0] }, show: { number: 'fall', handA: 'spread', handB: 'spread' } },
      leaving: { turn: { body: -3, armA: 26, foreA: -14, handA: 0, armB: -96, foreB: -52, handB: -16, number: 0 }, show: { number: 'n0', handA: 'hold', handB: 'away' } },
      delighted: { turn: { body: -2, head: -7, armA: 116, foreA: 30, handA: 0, cloth: 20, armB: -124, foreB: -26, number: 0 }, show: { number: 'n100', handA: 'hold', handB: 'spread' } },
    },
    acts: {
      /** A hundred and thirty-seven, a hundred and forty, a hundred. What was left over falls out below. */
      own: {
        length: 2.8,
        beats: [
          { at: 0, pose: rub(28, -112, 'n137') },
          { at: 0.18, pose: rub(18, -92, 'n137'), push: { number: 90 } },
          { at: 0.34, pose: rub(30, -116, 'n137'), push: { number: -90 } },
          { at: 0.5, pose: spill(rub(18, -92, 'n140'), 'seven', [-30, 60]), push: { rest: 300 } },
          { at: 0.62, pose: spill(rub(26, -108, 'n140'), 'seven', [32, 96]), push: { rest: 700 } },
          { at: 0.95, pose: spill(rub(2, -92, 'n140'), 'seven', [36, 96]) },
          { at: 1.12, pose: rub(-8, -72, 'n140'), push: { number: 90 } },
          { at: 1.28, pose: rub(4, -96, 'n140'), push: { number: -90 } },
          { at: 1.44, pose: spill(rub(-8, -72, 'n100'), 'four', [0, 60]), push: { rest: 300 } },
          { at: 1.56, pose: spill(rub(4, -96, 'n100'), 'four', [38, 96]), push: { rest: 700 } },
          { at: 1.8, mood: 'delighted', pose: { show: { gleam: 'one' } } },
          { at: 2.05, mood: 'delighted', pose: { show: { gleam: 'two' } } },
          { at: 2.35, mood: 'delighted', pose: { show: { gleam: 'one' } } },
        ],
      },
      /** He does not hop, he rolls: over the even point, back, and stop. */
      hop: {
        length: 0.75,
        beats: [
          { at: 0, hop: 18, push: { body: 150, head: 160, legA: 500, legB: 500, shadow: 300, armA: 160, number: -200 } },
          { at: 0.26, pose: { turn: { body: 9 } }, push: { legA: -300, legB: -300 } },
          { at: 0.44, pose: { turn: { body: -5 } } },
          { at: 0.58, pose: {} },
        ],
      },
    },
  }
})()

export const figures: FigureDef[] = [round]
