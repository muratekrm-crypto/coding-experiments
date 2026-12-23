import { placed } from '../art.ts'
import { eyeCut, eyeParts, type Eye } from '../figure.ts'
import { armParts } from '../limbs.ts'
import { curve, limb, loop, moved, oval, poly } from '../path.ts'
import type { Beat, Dye, FigureDef, Part, Pose, Sheet } from '../types.ts'

const teeth: Dye = ['#ffffff', '#ffeccb']
const throat: Dye = ['#74123a', '#3a0a1c']

/** A straight-edged sheet from corner to corner. */
const box = (x0: number, y0: number, x1: number, y1: number): string => poly(`${x0},${y0} ${x1},${y0} ${x1},${y1} ${x0},${y1}`)

// ---- The Tax Inspector: a ledger with a head on it. Nothing about them has ever been at any angle but a right one

const tax = ((): FigureDef => {
  const skin: Dye = 'skin3'
  const cloth: Dye = ['#9a8cc4', '#574a86']
  const dark: Dye = ['#4b3a5e', '#271a34']
  const paper: Dye = ['#fff6df', '#f0d6a2']
  const eye: Eye = { shape: box(-17, -12, 17, 12), at: [13, -57], lid: ['#b97047', '#a55f3d'], pupil: 7.6 }

  const head: Sheet[] = [
    {
      d: poly('-46,-98 42,-98 42,-52 68,-52 68,-29 44,-29 44,-3 -4,-3 -4,18 -38,18 -38,-2 -46,-2'),
      dye: skin,
      span: [-98, 32],
      cuts: [eyeCut(eye)],
      patches: [{ d: box(2, -36, 22, -22), dye: ['#e08a68', '#c96a52'], ink: 0 }],
      lines: [{ d: 'M66,-37L57,-37L57,-32', w: 2, taper: 'none' }, { d: 'M-4,-40L30,-40', w: 1.7 }],
      rows: [{ d: 'M5,-29L19,-29', gap: 7, r: 1.5 }],
    },
    { d: poly('-32,-62 -12,-62 -12,-42 -18,-42 -18,-32 -32,-32'), dye: skin, ink: 3.2, lines: [{ d: 'M-26,-38L-26,-55L-18,-55L-18,-48', w: 1.8, taper: 'none' }] },
  ]
  const jawOf = (drop: number): Sheet => ({
    d: poly(`-6,${-6 + drop} 40,${-6 + drop} 40,${16 + drop} -6,${16 + drop}`), dye: skin, span: [-92, 34], edge: 0.8, ink: 3.4,
    lines: [{ d: `M20,${9 + drop}L32,${9 + drop}`, w: 1.8 }],
  })
  const jaw = {
    flat: jawOf(0),
    smile: [{ d: box(2, -7, 40, 4), dye: teeth, ink: 2, edge: 0.2, lines: [11, 20, 29].map((x) => ({ d: `M${x},-6L${x},4`, w: 1.3 })) } satisfies Sheet, jawOf(6)],
    frown: [jawOf(-3), { d: poly('4,-8 38,-8 38,2 32,2 32,-3 10,-3 10,2 4,2'), dye: 'ink', ink: 0, edge: 0 } satisfies Sheet],
    grin: [{ d: box(0, -8, 41, 12), dye: teeth, ink: 2.2, edge: 0.2, lines: [{ d: 'M0,2L41,2', w: 1.5 }, ...[10, 20, 30].map((x) => ({ d: `M${x},-7L${x},11`, w: 1.3 }))] } satisfies Sheet, jawOf(15)],
    open: [{ d: box(0, -10, 39, 24), dye: throat, ink: 2.4, patches: [{ d: box(12, 10, 34, 22), dye: 'rose', ink: 1.6 }] } satisfies Sheet, jawOf(24)],
  }
  /** Cut along a ruler, which can still be read. */
  const hair: Sheet[] = [{
    d: poly('-54,-118 48,-118 48,-94 -28,-94 -28,-64 -36,-64 -36,-22 -54,-22'), dye: dark,
    rows: [
      { d: 'M-44,-111L40,-111', gap: 12, r: 3.4, shape: 'slit' }, { d: 'M-38,-113L34,-113', gap: 12, r: 1.7, shape: 'slit' },
      { d: 'M-46,-90L-46,-32', gap: 8.6, r: 1.6 },
    ],
  }]
  const glasses: Sheet[] = [
    { d: box(-30, -62, -4, -57), dye: 'ink', ink: 1.6 },
    { d: `${box(-9, -76, 36, -38)}${box(-4, -71, 31, -43)}`, dye: 'saffron', ink: 2.6, rows: [{ d: 'M-4,-73.6L31,-73.6', gap: 7, r: 1.1 }] },
  ]
  const bristles: Sheet = {
    d: poly('0,-9 56,-9 56,9 48,9 48,6 40,6 40,9 30,9 30,6 22,6 22,9 12,9 12,6 6,6 6,9 0,9'), dye: dark, ink: 3,
    lines: [8, 17, 26, 35, 44].map((x) => ({ d: `M${x},-4L${x},5`, w: 1.4, colour: '#8f7aa8' })),
  }

  /** Lies along +x with its middle at 0,0, sharp end first. */
  const pencil = (length: number, dye: Dye = 'saffron'): Sheet[] => {
    const a = -length / 2, b = length / 2
    return [
      { d: box(a, -5, a + 11, 5), dye: 'rose', ink: 2.6 },
      { d: box(a + 9, -5.6, a + 17, 5.6), dye: 'bone', ink: 2.2, lines: [{ d: `M${a + 13},-5L${a + 13},5`, w: 1.3 }] },
      { d: poly(`${b - 16},-5 ${b},0 ${b - 16},5`), dye: 'bone', ink: 2.4, patches: [{ d: poly(`${b - 6},-4 ${b + 2},0 ${b - 6},4`), dye: 'ink', ink: 0 }] },
      { d: box(a + 16, -5.4, b - 15, 5.4), dye, ink: 2.8, lines: [{ d: `M${a + 18},-1L${b - 17},-1`, w: 1.3, taper: 'none' }] },
    ]
  }

  // the book: back cover, pages, spine; the front cover is a part of its own and opens
  const book: Sheet[] = [
    { d: box(-32, -164, 16, -134), dye: 'bone', ink: 3.2, lines: [{ d: 'M-8,-162L-8,-136', w: 1.8 }] },
    { d: box(-60, -146, 60, 10), dye: dark },
    { d: box(-52, -140, 66, 2), dye: paper, ink: 3, lines: [47, 52, 57, 62].map((x) => ({ d: `M${x},-138L${x},1`, w: 1.2, taper: 'none' as const })) },
    {
      d: box(-46, -136, 44, -2), dye: ['#ffffff', '#ffeccb'], ink: 2, edge: 0.5,
      lines: [
        ...[-22, 18].map((x) => ({ d: `M${x},-134L${x},-4`, w: 1.8, taper: 'none' as const, colour: '#d8304a' })),
        { d: 'M-44,-116L42,-116', w: 1.8, taper: 'none' }, { d: 'M-18,-28L40,-28', w: 1.6 }, { d: 'M-18,-24L40,-24', w: 1.6 },
      ],
      patches: [{ d: box(-12, -16, 38, -9), dye: 'madder', ink: 0 }, ...[104, 92, 80, 68, 56, 44].flatMap((y, i) => [
        { d: box(-40, -y, -40 + [12, 9, 12, 7, 12, 10][i]!, -y + 4), dye: dark, ink: 0 },
        { d: box(12 - [24, 18, 26, 14, 20, 26][i]!, -y, 12, -y + 4), dye: dark, ink: 0 },
        { d: box(38 - [8, 14, 11, 14, 8, 12][i]!, -y, 38, -y + 4), dye: dark, ink: 0 },
      ])],
    },
  ]
  const corner = (x: number, y: number, sx: 1 | -1, sy: 1 | -1): Sheet => ({ d: poly(`${x},${y} ${x + 20 * sx},${y} ${x},${y + 20 * sy}`), dye: 'saffron', ink: 2.4, holes: [{ x: x + 6 * sx, y: y + 6 * sy, r: 1.7 }] })
  const column = (x: number, y: number, count: number, r = 1.9): { d: string; gap: number; r: number } => ({ d: `M${x},${y}L${x},${y + (count - 1) * 9}`, gap: 9, r })
  const cover = {
    shut: [
      { d: box(0, -146, 112, 10), dye: cloth, lines: [{ d: 'M14,-138L104,-138L104,2L14,2', w: 1.8, taper: 'none' }], rows: [column(76, -66, 7), column(85, -66, 7), column(94, -57, 6), column(67, -48, 5), { d: 'M58,-3L96,-3', gap: 5.4, r: 1.5 }] },
      corner(112, -146, -1, 1), corner(112, 10, -1, -1),
      { d: box(22, -126, 94, -86), dye: paper, ink: 2.8, lines: [{ d: 'M28,-112L88,-112', w: 1.6 }, { d: 'M28,-101L88,-101', w: 1.6 }, { d: 'M28,-91L88,-91', w: 1.6 }], rows: [{ d: 'M32,-118L58,-118', gap: 6, r: 1.6 }, { d: 'M66,-107L86,-107', gap: 6, r: 1.6 }] },
    ] satisfies Sheet[],
    open: [
      { d: poly('4,-146 -46,-158 -46,-4 4,10'), dye: ['#35b3b8', '#136a80'], lines: [{ d: 'M-3,-138L-39,-147L-39,-12L-3,1', w: 1.7, taper: 'none' }], rows: [{ d: 'M-32,-130L-32,-74', gap: 9, r: 2, shape: 'diamond' }, { d: 'M-14,-126L-14,-70', gap: 9, r: 2, shape: 'diamond' }] },
      { d: poly('0,-58 -42,-67 -42,-9 0,2'), dye: paper, ink: 2.6, rows: [{ d: 'M-36,-54L-6,-47', gap: 6, r: 1.5 }, { d: 'M-36,-42L-14,-37', gap: 6, r: 1.5 }] },
    ] satisfies Sheet[],
  }
  const spine: Sheet = {
    d: box(-66, -150, -46, 14), dye: dark, ink: 3.6, patches: [-122, -84, -46, -8].map((y) => ({ d: box(-70, y - 6, -40, y + 6), dye: 'saffron' as const, ink: 2.2 })),
    rows: [{ d: 'M-56,-114L-56,-92', gap: 6, r: 1.4 }, { d: 'M-56,-76L-56,-54', gap: 6, r: 1.4 }, { d: 'M-56,-38L-56,-16', gap: 6, r: 1.4 }],
  }
  const ribbon: Sheet = { d: poly('-6,-10 6,-10 6,44 0,36 -6,44'), dye: 'madder', ink: 2.8, rows: [{ d: 'M0,2L0,28', gap: 8, r: 1.7 }] }

  const upper: Sheet = { d: box(-15, -15, 15, 58), dye: cloth, lines: [{ d: 'M-9,-9L9,-9', w: 1.7 }], rows: [column(-8, 2, 5, 1.6)] }
  const fore: Sheet[] = [
    { d: box(-7, 24, 7, 48), dye: skin, ink: 3.4 },
    { d: box(-12, 24, 12, 38), dye: 'bone', ink: 3, holes: [{ x: -5, y: 31, r: 1.7 }] },
    { d: box(-14, -14, 14, 29), dye: dark, rows: [{ d: 'M-8,23L8,23', gap: 5.4, r: 1.3 }, { d: 'M-8,-7L8,-7', gap: 5.4, r: 1.3 }], lines: [{ d: 'M-6,2L-6,14', w: 1.5, colour: '#8f7aa8' }] },
  ]
  const thigh: Sheet = { d: box(-15, -14, 15, 46), dye: dark, lines: [{ d: 'M0,4L0,40', w: 1.6, colour: '#8f7aa8' }] }
  const shin: Sheet[] = [
    { d: box(-13, -12, 13, 26), dye: dark, lines: [{ d: 'M0,-4L0,22', w: 1.6, colour: '#8f7aa8' }] },
    { d: poly('-14,22 14,22 14,30 38,30 38,44 -14,44'), dye: 'walnut', ink: 3.6, lines: [{ d: 'M-12,38L36,38', w: 1.6, taper: 'none' }] },
    { d: box(4, 25, 16, 35), dye: 'saffron', ink: 2.2 },
  ]

  /** It comes out of the mouth, line by line, and then goes down at a right angle. */
  const receipt = (length: number): Sheet => {
    const end = length - 12
    const zig = [0, 1, 2, 3, 4].map((i) => `${36 - i * 6},${end + (i % 2 ? 0 : 6)}`).join(' ')
    return {
      d: poly(`-8,-5 36,-5 ${zig} 12,5 -8,5`), dye: paper, ink: 2.8,
      rows: Array.from({ length: Math.max(0, Math.floor((end - 8) / 9)) }, (_, i) => ({ d: `M17,${10 + i * 9}L${[31, 26, 31, 23, 28][i % 5]},${10 + i * 9}`, gap: 4.6, r: 1.3 })),
    }
  }

  /** Whatever the mood: straight. */
  const level = { stand: 0, body: 0, head: 0, brow: 0, jaw: 0, handA: 0 }

  return {
    id: 'tax',
    name: 'The Tax Inspector',
    tall: 365,
    parts: [
      { id: 'stand', at: [0, 0], loose: 0 },
      ...armParts({ side: 'B', at: [28, -118], upper, fore, elbow: 44, wrist: 42, skin, hand: 0.5 }).map((part) => ({ ...part, loose: 0.05 })),
      { id: 'ribbon', on: 'body', at: [-2, 8], art: ribbon, hang: true, loose: 0.8 },
      { id: 'shinB', on: 'legB', at: [0, 32], art: shin, loose: 0.05 },
      { id: 'legB', at: [30, -76], art: thigh, loose: 0.05 },
      { id: 'shinA', on: 'legA', at: [0, 32], art: shin, loose: 0.05 },
      { id: 'legA', at: [-32, -76], art: thigh, loose: 0.05 },
      { id: 'pencilB', on: 'head', at: [18, -106], turn: -90, art: pencil(92), loose: 0.05 },
      { id: 'body', at: [0, -86], art: book, loose: 0 },
      { id: 'cover', on: 'body', at: [-54, 0], art: cover, loose: 0 },
      { id: 'spine', on: 'body', at: [0, 0], art: spine, loose: 0 },
      ...eyeParts(eye),
      { id: 'jaw', on: 'head', at: [2, 2], art: jaw, loose: 0 },
      { id: 'head', on: 'body', at: [2, -163], art: head, loose: 0 },
      { id: 'hair', on: 'head', at: [0, 0], art: hair, loose: 0 },
      { id: 'specs', on: 'head', at: [0, 0], art: glasses, loose: 0 },
      { id: 'brow', on: 'head', at: [14, -83], art: { d: box(-21, -5, 25, 4), dye: dark, ink: 2 }, loose: 0 },
      { id: 'receipt', on: 'head', at: [42, -3], art: { one: receipt(24), two: receipt(50), three: receipt(82), four: receipt(118) }, show: '', loose: 0 },
      { id: 'pencilM', on: 'head', at: [52, -22], art: pencil(104), loose: 0.05 },
      { id: 'tash', on: 'head', at: [12, -21], art: bristles, loose: 0 },
      { id: 'pencilA', on: 'head', at: [-42, -52], turn: 180, art: pencil(88, 'leaf'), loose: 0.05 },
      ...armParts({ side: 'A', at: [-12, -116], upper, fore, elbow: 44, wrist: 42, skin, hand: 0.5 }).map((part) => ({ ...part, loose: 0.05 })),
    ],
    moods: {
      curious: { turn: { body: 0, head: 0, brow: 0, armA: 0, foreA: -90, handA: 0, armB: 0, foreB: -90 }, show: { handA: 'write', handB: 'open' } },
      tempted: { turn: { ...level, armA: 0, foreA: -90, armB: -90, foreB: 0 }, move: { head: [20, 0], brow: [0, -10], pencilM: [12, 0] }, show: { cover: 'open', handA: 'write', handB: 'rub' } },
      offended: { turn: { ...level, armA: 0, foreA: -90, armB: -90, foreB: -90 }, move: { head: [-20, 0], brow: [0, 16], pencilM: [-12, 0] }, show: { handA: 'fist', handB: 'stop' }, lid: 0.35, under: 0.3 },
      shocked: { turn: { ...level, armA: 90, foreA: 90, armB: -90, foreB: -90, pencilM: -90 }, move: { head: [-6, -6], hair: [0, -30], brow: [0, -30], pencilA: [-30, -22], pencilB: [-10, -40], pencilM: [16, -92] }, show: { cover: 'open', receipt: 'four' } },
      leaving: { turn: { ...level, legA: 90, shinA: -90, armA: 0, foreA: 0, armB: -90, foreB: 0 }, move: { brow: [0, -6], head: [6, 0] }, show: { handA: 'fist', handB: 'away' }, look: [1, 0] },
      delighted: { turn: { ...level, legB: -90, shinB: 90, armA: 0, foreA: -90, armB: -90, foreB: 0, pencilM: -90, pencilA: 90 }, move: { brow: [0, -16], pencilM: [18, -10], pencilA: [4, -40], pencilB: [0, -10] }, show: { receipt: 'four', handA: 'heart', handB: 'open' } },
    },
    acts: {
      /** Up and down like everybody else, but square. */
      hop: {
        length: 0.5,
        beats: [{ at: 0, hop: 24, pose: { turn: { legB: -90, shinB: 90 } }, push: { ribbon: 500 } }, { at: 0.3, pose: {} }],
      },
      /** What others do with their hips, this one does like a drawer. */
      lean: { length: 0.9, beats: [{ at: 0, pose: { turn: level, move: { head: [36, 0], brow: [0, -8] }, lid: 0.15, look: [1, 0.35] } }] },
      nod: { length: 0.7, beats: [0, 0.18, 0.36, 0.54].map((at, i) => ({ at, pose: { turn: level, move: { head: [0, i % 2 ? 0 : 12] as const }, lid: i % 2 ? 0.2 : 0.6 } })) },
      shake: { length: 0.8, beats: [-14, 14, -14, 0].map((x, i) => ({ at: i * 0.2, pose: { turn: level, move: { head: [x, 0] as const }, lid: 0.6, look: [x / 16, 0] as const } })) },
      bow: { length: 1.1, beats: [{ at: 0, pose: { turn: { ...level, body: 90, armA: 0, foreA: 0, armB: 0, foreB: 0 }, move: { body: [-40, 0] }, show: { handA: 'cover', handB: 'cover' }, lid: 0.8 } }] },
      laugh: {
        length: 1.2,
        beats: [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9].map((at, i) => ({
          at, mood: 'delighted' as const, pose: { turn: level, move: { head: [0, i % 2 ? 4 : -8] as const, hair: [0, i % 2 ? 0 : -9] as const }, show: { jaw: i % 2 ? 'smile' : 'grin' }, lid: 0.7, under: 0.6 },
        })),
      },
      faint: { length: 1.7, beats: [{ at: 0, mood: 'shocked' }, { at: 0.5, pose: { turn: { ...level, stand: -90, armA: 0, foreA: 0, armB: 0, foreB: 0 }, move: { body: [66, 0], legA: [66, 0], legB: [66, 0] }, show: { handA: 'open', handB: 'open', receipt: 'one' }, lid: 1 } }] },
      /** No PRICE without a receipt: the arm is the lever, the mouth is the slot. */
      own: {
        length: 1.9,
        beats: [
          { at: 0, pose: { turn: { armA: 90, foreA: 0, armB: 0, foreB: -90 }, move: { brow: [0, 10] }, show: { handA: 'fist', handB: 'open' }, look: [1, 0.2] } },
          ...(['one', 'two', 'three', 'four'] as const).map((receipt, i) => ({
            at: 0.26 + i * 0.17, push: { pencilA: 260, pencilB: -260, ribbon: 200 },
            pose: {
              turn: { armA: i % 2 ? 90 : 0, foreA: 0, armB: 0, foreB: -90 }, move: { head: [0, i % 2 ? 0 : 7] as const, brow: [0, i % 2 ? -4 : 6] as const },
              show: { receipt, handA: 'fist', handB: 'open', jaw: 'smile' }, lid: i % 2 ? 0.1 : 0.6, look: [0.8, 0.9] as const,
            },
          })),
          { at: 1.05, pose: { turn: { armA: 0, foreA: -90, armB: -90, foreB: 0 }, move: { head: [0, 0], brow: [0, -12] }, show: { receipt: 'four', handA: 'write', handB: 'open', jaw: 'smile' }, lid: 0.3, look: [1, 0] } },
        ],
      },
    },
  }
})()

// ---- The Tour Guide: the flag is here already, she is nearly here, and the group has lost a hat

const guide = ((): FigureDef => {
  const skin: Dye = 'skin4'
  const hair: Dye = ['#5a2a3e', '#2c1420']
  const jacket: Dye = 'turquoise'
  const canvas: Dye = 'saffron'
  const paper: Dye = ['#fff6df', '#f0d6a2']
  const shade: Dye = ['#2f7a8c', '#0f3a50']
  const eye: Eye = { shape: loop('-16,2! -9,-12 5,-14 17,-1! 10,10 -7,11'), at: [8, -42], lid: ['#935636', '#7d482f'], pupil: 7.6 }

  const head: Sheet[] = [
    {
      // everything she says comes out of her nose, so it has grown a bell
      d: loop('-28,-6 -36,-32 -32,-60 -10,-76 14,-74 28,-60 31,-46 40,-44 52,-49 64,-61! 71,-47 67,-27! 52,-33 40,-29 32,-24! 37,-17 33,-11! 22,1 6,9 -14,6'),
      dye: skin,
      span: [-76, 24],
      cuts: [eyeCut(eye)],
      patches: [{ d: oval(14, -18, 9, 8), dye: ['#d8644a', '#b84c3e'], ink: 0 }, { d: loop('64,-58 70,-46 66,-31 61,-44'), dye: throat, ink: 2 }],
      lines: [{ d: curve('47,-44 45,-38 48,-33'), w: 1.8 }, { d: curve('2,-25 12,-24 22,-28'), w: 1.7 }],
      holes: [[8, -18], [15, -14], [19, -20]].map(([x, y]) => ({ x: x!, y: y!, r: 1.4 })),
    },
    {
      d: loop('22,-66! 8,-80 -20,-80 -40,-60 -44,-34 -40,-10 -28,2! -20,-6 -24,-22 -18,-44 -8,-58 8,-62!'), dye: hair,
      lines: [{ d: curve('4,-74 -18,-62 -30,-40 -32,-14'), w: 1.8 }], rows: [{ d: curve('-2,-68 -20,-54 -28,-32 -30,-12'), gap: 8, r: [1.4, 2.2, 1.4], shape: 'slit', turn: 60 }],
    },
    { d: loop('-22,-40 -13,-44 -6,-36 -9,-25 -15,-18 -23,-22'), dye: skin, ink: 3.2, lines: [{ d: curve('-20,-32 -14,-38 -10,-31 -14,-24'), w: 1.8 }] },
    { d: oval(-15, -14, 4), dye: 'saffron', ink: 2.2 },
  ]
  const jawOf = (top: string, low = '30,16 18,22 4,20'): Sheet => ({ d: loop(`${top} ${low} -8,14 -14,5 -7,-3`), dye: skin, span: [-68, 32], edge: 0.3, melt: [[-8, 6, 12], [1, -2, 9]] })
  const jaw = {
    flat: jawOf('8,3 20,5 33,3! 37,8 32,12'),
    smile: jawOf('5,-6! 17,4 34,0! 38,7 33,12'),
    frown: jawOf('10,11! 20,3 33,4! 38,9 33,13'),
    grin: [{ d: loop('2,-9! 34,-7! 37,7 23,13 8,9'), dye: teeth, ink: 1.8, edge: 0.2, lines: [11, 19, 28].map((x) => ({ d: `M${x},-8L${x + 0.6},10`, w: 1.2 })) } satisfies Sheet, jawOf('2,-8! 14,7 35,7! 39,12 33,16', '31,21 19,26 4,22')],
    open: [{ d: loop('6,-8! 33,-8! 38,13! 22,18 8,9'), dye: throat, ink: 2, patches: [{ d: oval(23, 14, 10, 5), dye: 'rose', ink: 1.4 }] } satisfies Sheet, jawOf('6,3! 20,13 36,11! 40,16 35,21', '32,28 20,33 5,26')],
  }
  /** The town, folded so often that it became a hat. */
  const plan = {
    folded: [
      { d: poly('-54,4 -8,-40 20,-44 58,-6 40,6 -30,14'), dye: paper, patches: [{ d: poly('-8,-40 6,-43 0,12 -14,13'), dye: 'turquoise', ink: 0 }], lines: [{ d: 'M20,-44L14,8', w: 1.6 }], rows: [{ d: curve('16,-34 28,-22 24,-12 40,-6'), gap: 6.4, r: 1.7 }] },
      { d: poly('-60,-2 0,4 62,-10 50,14 4,22 -44,18'), dye: paper, patches: [{ d: poly('-26,-4 -12,-3 -4,30 -20,30'), dye: 'turquoise', ink: 0 }, { d: poly('24,-8 40,-12 40,20 26,20'), dye: ['#8fcf6e', '#4fae55'], ink: 0 }], lines: [{ d: 'M4,4L6,20', w: 1.5 }, { d: 'M10,14l7,-8M10,6l7,8', w: 2, colour: '#d8304a', taper: 'none' }], rows: [{ d: curve('-48,6 -36,12 -28,8'), gap: 6, r: 1.6 }] },
    ] satisfies Sheet[],
    open: [
      { d: poly('-58,2 -76,-50 -44,-62 -24,-46 4,-66 26,-50 54,-64 74,-14 48,2 22,-8 0,10 -28,-6'), dye: paper, patches: [{ d: poly('-60,-60 -40,-64 -14,-20 4,14 -14,12 -34,-16'), dye: 'turquoise', ink: 0 }, { d: poly('26,-52 54,-66 64,-38 34,-26'), dye: ['#8fcf6e', '#4fae55'], ink: 0 }], lines: [{ d: 'M-24,-46L-28,-6', w: 1.7 }, { d: 'M4,-66L0,8', w: 1.7 }, { d: 'M26,-50L22,-8', w: 1.7 }, { d: 'M42,-18l10,-8M44,-28l6,12', w: 2.4, colour: '#d8304a', taper: 'none' }], rows: [{ d: curve('-58,-20 -44,-30 -10,-40 12,-28 34,-20'), gap: 7, r: 1.8 }] },
    ] satisfies Sheet[],
  }

  const pole: Sheet[] = [
    { d: limb([[0, 78, 3.6], [0, 0, 4], [0, -232, 3.4]], 'round', 'flat'), dye: 'walnut', ink: 3 },
    ...[-196, -120, -44, 40].map((y): Sheet => ({ d: box(-5.4, y - 5, 5.4, y + 5), dye: 'saffron', ink: 2 })),
    { d: loop('0,-258! 7,-244 0,-230! -7,-244'), dye: 'saffron', ink: 2.8 },
  ]
  const number = [{ x: -26, y: 0, r: 7, shape: 'star' as const }]
  const flag = {
    wave: { d: loop('4,-20! -16,-26 -40,-14 -62,-20 -92,-8! -72,2 -90,16! -62,12 -40,24 -16,16 4,20!'), dye: 'madder', holes: number, rows: [{ d: curve('-6,-14 -20,-16 -42,-6 -70,-11'), gap: 8, r: 1.7 }, { d: curve('-6,13 -20,10 -42,16 -70,7'), gap: 8, r: 1.7 }], lines: [{ d: curve('-44,-10 -40,2 -46,14'), w: 1.8 }] } satisfies Sheet,
    droop: { d: loop('4,-20! -12,-18 -20,-2 -18,22 -26,52 -20,66! -8,58 -2,68! 0,44 4,20!'), dye: 'madder', holes: [{ x: -9, y: 14, r: 5, shape: 'star' }], rows: [{ d: curve('-12,-6 -14,20 -18,48'), gap: 8, r: 1.6 }], lines: [{ d: curve('0,-8 -6,16 -8,44'), w: 1.8 }] } satisfies Sheet,
    stiff: { d: poly('4,-22 -98,-16 -74,0 -98,16 4,22'), dye: 'madder', holes: number, rows: [{ d: 'M-6,-15L-76,-10', gap: 8, r: 1.7 }, { d: 'M-6,15L-76,10', gap: 8, r: 1.7 }] } satisfies Sheet,
  }

  // everything the group might need; the group has never asked
  const pack: Sheet[] = [
    { d: limb([[-92, -134, 17], [-40, -140, 18], [12, -136, 17]], 'flat', 'flat'), dye: 'rose', patches: [-72, -10].map((x) => ({ d: box(x - 5, -160, x + 5, -116), dye: 'walnut' as const, ink: 2 })), rows: [{ d: 'M-60,-142L-22,-144', gap: 9, r: 2 }] },
    { d: oval(12, -136, 17), dye: 'rose', ink: 3.4, lines: [{ d: curve('12,-136 17,-140 18,-132 9,-127 3,-137 11,-147 23,-141'), w: 2 }] },
    {
      d: loop('-4,-112! 14,-104 20,-60 16,0 10,44! -30,56 -92,52 -112,40! -122,-10 -120,-66 -104,-112!'), dye: canvas,
      lines: [{ d: curve('8,-70 2,-20 4,34'), w: 1.8 }, { d: curve('-112,-8 -98,-4 -90,-10'), w: 1.8 }],
      rows: [{ d: curve('-112,30 -88,41 -30,45 4,34'), gap: 8, r: 1.8 }],
    },
    { d: loop('-6,-22! -62,-18! -60,18 -54,34! -14,32! -8,12'), dye: jacket, ink: 3.4, rows: [{ d: curve('-52,24 -34,27 -16,23'), gap: 7, r: 1.7 }], lines: [{ d: curve('-52,2 -48,14 -40,16'), w: 1.7 }] },
    { d: loop('-4,-28! -66,-24! -62,-6 -36,2 -8,-8!'), dye: ['#2fb4ba', '#0f6e88'], ink: 3.2, holes: [{ x: -36, y: -10, r: 3.4 }] },
    { d: loop('4,-122! -52,-130 -108,-120! -126,-90 -122,-56! -86,-42 -50,-40 14,-50! 18,-88'), dye: ['#ffc640', '#dd8110'], lines: [{ d: curve('-116,-66 -84,-54 -50,-52 8,-60'), w: 1.7 }], holes: [{ x: -52, y: -86, r: 13, shape: 'star' }], rows: [{ d: oval(-52, -86, 24), gap: 12.55, r: [3, 1.6, 3, 1.6, 3, 1.6, 3, 1.6, 3], shape: 'round' }] },
    ...[-90, -18].map((x): Sheet => ({ d: box(x - 5, -62, x + 5, -30), dye: 'walnut', ink: 2.4, holes: [{ x, y: -36, r: 1.5 }] })),
    ...[-90, -18].map((x): Sheet => ({ d: `${box(x - 8, -56, x + 8, -44)}${box(x - 4, -53, x + 4, -47)}`, dye: 'bone', ink: 2 })),
  ]
  const pan: Sheet[] = [{ d: limb([[0, -4, 3.4], [0, 22, 3.4]]), dye: 'walnut', ink: 2.4 }, { d: oval(0, 38, 17), dye: 'copper', ink: 3.2, rows: [{ d: oval(0, 38, 9), gap: 9.4, r: 1.8 }] }]
  const mug: Sheet[] = [{ d: `${oval(9, 12, 8)}${oval(9, 12, 3.6)}`, dye: 'bone', ink: 2.2 }, { d: loop('-11,0! 9,0! 8,24! -10,24!'), dye: 'bone', ink: 2.8, rows: [{ d: 'M-7,17L6,17', gap: 5, r: 1.4 }] }]

  const torso: Sheet[] = [
    { d: limb([[0, -72, 10], [2, -90, 9], [4, -104, 9]]), dye: skin },
    { d: loop('-24,-22! 24,-24! 27,6 23,26! 4,30 -2,20! -8,31 -26,26!'), dye: 'bone', lines: [{ d: curve('6,-12 2,6 -2,20'), w: 1.8 }], rows: [{ d: curve('-22,19 -14,21 -8,20'), gap: 6, r: 1.4 }, { d: curve('6,21 14,20 21,18'), gap: 6, r: 1.4 }] },
    {
      d: loop('-12,-86! 12,-88! 24,-68 30,-40 28,-8! 0,-2 -26,-6! -28,-40 -24,-70'), dye: jacket,
      lines: [{ d: curve('16,-84 20,-50 16,-6'), w: 1.8 }], rows: [{ d: curve('21,-62 24,-40 22,-16'), gap: 11, r: 2 }, { d: curve('-20,-14 0,-10 12,-12'), gap: 7, r: 1.6 }],
      patches: [{ d: loop('-2,-46! 14,-47! 13,-28! -1,-27!'), dye: ['#2fb4ba', '#0f6e88'], ink: 2 }],
    },
    { d: loop('-16,-90! 2,-82 20,-92! 24,-78! 14,-70 18,-54! 6,-66 -4,-72 -18,-78!'), dye: canvas, ink: 3, rows: [{ d: curve('-10,-81 2,-76 14,-80'), gap: 6, r: 1.5 }] },
  ]
  const strap: Sheet = { d: loop('-15,-90! -4,-92! 4,-70 2,-44 -14,-28! -20,-36! -8,-48 -6,-66'), dye: 'walnut', ink: 3, rows: [{ d: curve('-8,-84 -2,-66 -6,-46 -14,-36'), gap: 7, r: 1.4 }] }
  const whistle: Sheet[] = [
    { d: limb([[-2, -20, 1.6], [0, 0, 1.6]]), dye: 'madder', ink: 1.6 },
    { d: loop('-7,2 0,-4 14,-4! 14,4! 8,5 5,13 -4,14 -9,8'), dye: 'bone', ink: 2.4, holes: [{ x: -1, y: 6, r: 2.4 }] },
  ]
  const upper: Sheet = { d: limb([[0, -2, 14], [-1, 16, 13], [0, 40, 11]], 'round', 'flat'), dye: jacket, lines: [{ d: curve('-10,32 -4,26 -6,18'), w: 1.7 }], rows: [{ d: curve('-9,5 0,10 9,5'), gap: 6.4, r: 1.7 }] }
  const fore: Sheet[] = [{ d: limb([[0, -2, 9.4], [1, 14, 9], [0, 40, 6.6]]), dye: skin, lines: [{ d: curve('-5,10 -2,15'), w: 1.5 }] }, { d: loop('-12,-9! 12,-9! 14,6! 0,10 -14,6!'), dye: ['#2fb4ba', '#0f6e88'], ink: 3 }]
  const thigh: Sheet = { d: limb([[0, -8, 13], [0, 14, 11], [0, 36, 8.4]]), dye: skin, lines: [{ d: curve('2,28 6,33 1,37'), w: 1.7 }] }
  const shin: Sheet[] = [
    { d: limb([[0, -3, 8], [-1, 12, 8.4], [0, 32, 6.4]]), dye: skin },
    { d: loop('-10,10! 9,10! 8,34! -8,34!'), dye: 'bone', ink: 3, patches: [{ d: box(-14, 14, 14, 18), dye: 'madder', ink: 0 }] },
    { d: loop('-11,26! 10,26! 13,34 27,37 34,45 33,51! -13,51! -14,38'), dye: 'walnut', ink: 3.6, lines: [{ d: 'M-12,45L32,45', w: 1.7 }, { d: curve('4,31 10,33'), w: 1.7 }, { d: curve('7,37 13,38'), w: 1.7 }] },
  ]

  /** A visitor: a shadow, an eye and a camera. `snap` is the one moment they came for. */
  const visitor = (body: string, hat: Sheet[], top: number, legs: Sheet[]): Record<string, Sheet[]> => {
    const person: Sheet = { d: loop(body), dye: shade, ink: 3.2 }
    const camera = (x: number, y: number): Sheet[] => [
      { d: box(x - 4, y - 11, x + 5, y - 6), dye: 'ink', ink: 2 },
      { d: box(x - 11, y - 8, x + 11, y + 7), dye: ['#4b3a5e', '#271a34'], ink: 2.6, holes: [{ x: x + 2, y, r: 4.4 }, { x: x - 7, y: y - 4, r: 1.2 }] },
    ]
    const burst = loop(Array.from({ length: 16 }, (_, i) => `${(Math.cos((i / 8) * Math.PI) * (i % 2 ? 7 : 19)).toFixed(1)},${(Math.sin((i / 8) * Math.PI) * (i % 2 ? 7 : 19)).toFixed(1)}!`).join(' '))
    const seen: Sheet = { ...person, holes: [{ x: 6, y: top + 13, r: 3 }] }
    const look: Sheet[] = [...legs, seen, ...hat, ...camera(9, top + 44), { d: limb([[-6, top + 27, 1], [-3, top + 40, 1]]), dye: 'ink', ink: 1 }]
    return {
      look,
      turned: placed(look, { flip: true }),
      snap: [...legs, person, ...hat, ...camera(16, top + 13), { d: limb([[-4, top + 36, 4.4], [8, top + 32, 4], [15, top + 22, 3.6]]), dye: shade, ink: 2.4 }, { d: moved(burst, { x: 34, y: top + 8 }), dye: ['#ffffff', '#fff1c4'], ink: 2, edge: 0 }],
    }
  }
  const sunhat = (y: number): Sheet[] => [{ d: loop(`-22,${y + 4}! -10,${y} -8,${y - 12} 4,${y - 15} 13,${y - 9} 14,${y}! 26,${y + 5}! 2,${y + 9}`), dye: ['#256a7c', '#0f3a50'], ink: 3, rows: [{ d: `M-7,${y - 1}L13,${y - 1}`, gap: 5, r: 1.3 }] }]
  const bobble = (y: number): Sheet[] => [{ d: loop(`-14,${y + 5}! -12,${y - 8} 0,${y - 14} 12,${y - 7} 15,${y + 4}! 0,${y + 7}`), dye: ['#256a7c', '#0f3a50'], ink: 3, rows: [{ d: `M-10,${y}L12,${y}`, gap: 5, r: 1.3 }] }, { d: oval(-1, y - 18, 5.5), dye: shade, ink: 2.4 }]
  const wisps: Sheet[] = [[-5, -10, -12], [1, 0, -14], [6, 10, -11]].map(([x, tx, y]) => ({ d: limb([[x!, -58, 2], [tx!, -58 + y!, 1.2]]), dye: shade, ink: 2 }))
  const stub = (gap: number): Sheet[] => [-gap, gap].map((x) => ({ d: loop(`${x - 5},-14! ${x + 5},-14! ${x + 5},-6 ${x + 13},-3 ${x + 14},2! ${x - 6},2!`), dye: shade, ink: 2.8 }))
  const group = [
    { x: -44, late: 0.4, art: visitor('-10,-86 0,-92 12,-86 17,-76 21,-72 14,-66 12,-60 16,-40 15,-8! -14,-8! -16,-40 -10,-60 -14,-74', sunhat(-86), -90, stub(6)) },
    { x: -82, late: 0.54, art: visitor('-10,-66 0,-72 12,-67 16,-58 20,-54 14,-48 12,-44 22,-28 18,-7! -18,-7! -22,-28 -12,-44 -14,-56', bobble(-66), -72, stub(8)) },
    { x: -120, late: 0.68, art: visitor('-10,-56 0,-61 11,-56 15,-48 19,-44 13,-38 11,-34 14,-20 13,-6! -12,-6! -14,-20 -10,-34 -13,-46', wisps, -61, stub(5)) },
  ]

  return {
    id: 'guide',
    name: 'The Tour Guide',
    tall: 305,
    parts: [
      { id: 'pole', role: 'prop', at: [78, -134], art: pole, loose: 0.3 },
      { id: 'flag', on: 'pole', at: [0, -206], art: flag, loose: 0.75 },
      { id: 'stand2', at: [0, 0], late: 0.1 },
      ...armParts({ side: 'B', at: [12, -74], upper, fore, elbow: 36, wrist: 38, skin, hand: 0.46 }),
      { id: 'shinB', on: 'legB', at: [0, 32], art: shin },
      { id: 'legB', on: 'stand2', at: [16, -82], art: thigh },
      { id: 'shinA', on: 'legA', at: [0, 32], art: shin },
      { id: 'legA', on: 'stand2', at: [-6, -82], art: thigh },
      { id: 'pan', on: 'pack', at: [-108, 34], art: pan, hang: true, loose: 0.85 },
      { id: 'pack', on: 'body', at: [-22, -74], art: pack, loose: 0.4 },
      { id: 'mug', on: 'pack', at: [-72, 40], art: mug, hang: true, loose: 0.8 },
      { id: 'body', on: 'stand2', at: [4, -88], art: torso },
      { id: 'strap', on: 'body', at: [0, 0], art: strap, loose: 0 },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [6, -98], art: head },
      { id: 'jaw', on: 'head', at: [-2, -7], art: jaw },
      { id: 'whistle', on: 'body', at: [14, -56], art: whistle, hang: true, loose: 0.8 },
      { id: 'brow', on: 'head', at: [12, -60], art: { d: loop('-15,4! -7,-4 4,-6 16,0! 5,0 -5,2'), dye: hair, ink: 1.8 } },
      { id: 'hat', on: 'head', at: [-6, -76], turn: -5, art: plan, loose: 0.6 },
      ...armParts({ side: 'A', at: [-10, -72], upper, fore, elbow: 36, wrist: 38, skin, hand: 0.46 }),
      ...group.flatMap(({ x, late, art }, i): Part[] => [
        { id: `stand${i + 3}`, at: [x, 0], late },
        { id: `visitor${i}`, on: `stand${i + 3}`, at: [0, 0], art, loose: 0.5 },
      ]),
      { id: 'stand6', at: [-152, 0], late: 0.95 },
      { id: 'lost', on: 'stand6', at: [0, -8], turn: -14, art: sunhat(0), loose: 0.8 },
    ],
    moods: {
      curious: { turn: { prop: 8, stand2: 4, body: 3, legA: 16, shinA: 6, legB: -18, shinB: 14, armA: -52, foreA: -50, armB: 10, foreB: -116 }, show: { handA: 'point', handB: 'grip' } },
      tempted: { turn: { prop: 20, stand2: 3, body: 9, legA: 12, shinA: 8, legB: -14, shinB: 12, armA: -10, foreA: -100, visitor: 6, armB: 5, foreB: -115 }, show: { handA: 'rub', handB: 'grip' } },
      offended: { turn: { prop: -3, armA: 40, foreA: -112, visitor: -6, armB: -14, foreB: -75 }, show: { handA: 'fist', handB: 'grip', flag: 'droop' } },
      shocked: { turn: { prop: 5, flag: 168, legA: 14, legB: -14, armA: -40, foreA: -80, hat: -6, armB: -15, foreB: -73 }, move: { hat: [-4, -8] }, show: { handA: 'spread', handB: 'grip', hat: 'open', visitor: 'snap' } },
      leaving: { turn: { prop: -7, stand2: -6, body: -4, legA: 26, shinA: 14, legB: -14, shinB: 6, armA: 60, foreA: -30, visitor: 7, armB: -1, foreB: -96 }, show: { handA: 'away', handB: 'grip', flag: 'stiff', visitor: 'turned' } },
      delighted: { turn: { prop: 12, body: -2, legA: 34, shinA: 40, legB: -6, armA: -62, foreA: -52, visitor: -9, armB: -20, foreB: -96 }, move: { prop: [0, -22] }, show: { handA: 'open', handB: 'grip', flag: 'stiff', visitor: 'snap' } },
    },
    acts: {
      /** Flag, finger, nose; and long after that, three flashes. */
      own: {
        length: 1.7,
        beats: [
          { at: 0, pose: { turn: { prop: 24, body: 9, head: -4, armA: -76, foreA: -14 }, move: { prop: [12, -12] }, show: { handA: 'point', flag: 'stiff' }, look: [1, 0.3] }, push: { flag: -500, pan: 400 } },
          { at: 0.3, pose: { turn: { prop: 10, body: 3, head: -16, armA: -76, foreA: -20 }, show: { handA: 'point', jaw: 'open', visitor: 'snap' }, lid: 0.85, look: [1, 0] }, push: { flag: 420, hat: -240, whistle: 500, visitor: 140 } },
          { at: 0.62, pose: { turn: { prop: 20, body: 6, head: -8, armA: -76, foreA: -14 }, show: { handA: 'point', jaw: 'open' }, lid: 0.5, look: [1, 0.2] }, push: { flag: -420, hat: 200, mug: 400 } },
          { at: 0.95, pose: { turn: { armA: -40, foreA: -70 }, show: { handA: 'open', jaw: 'smile', visitor: 'snap' }, lid: 0.15 }, push: { visitor: -140 } },
        ],
      },
    },
  }
})()

// ---- The Retired Judge: a wig, and under it a small man who presides over whatever is there

const judge = ((): FigureDef => {
  const skin: Dye = 'skin5'
  const powder: Dye = ['#fffaf0', '#ddcfd6']
  const robe: Dye = 'madder'
  const linen: Dye = ['#fffaf0', '#ecd9c4']
  const eye: Eye = { shape: loop('-14,3! -8,-9 4,-11 15,0! 8,9 -6,9'), at: [14, -38], lid: ['#74412c', '#613422'], pupil: 7 }

  const head: Sheet[] = [
    {
      d: loop('-28,-8 -36,-34 -30,-62 -8,-76 14,-73 28,-58 31,-46 39,-45 51,-34 55,-20 48,-13 39,-16! 39,-9 33,-4! 26,6 8,14 -14,10'),
      dye: skin,
      span: [-76, 28],
      cuts: [eyeCut(eye)],
      patches: [{ d: oval(16, -16, 9, 7), dye: ['#a8503c', '#8a3c30'], ink: 0 }],
      lines: [
        { d: curve('50,-20 44,-25 40,-20 42,-16'), w: 2 }, { d: curve('4,-24 14,-21 25,-25'), w: 1.8 }, { d: curve('8,-19 15,-17 22,-19'), w: 1.6 },
        { d: curve('6,-64 14,-61 23,-55'), w: 1.7 }, { d: curve('2,-70 12,-68 20,-63'), w: 1.7 }, { d: curve('34,-16 29,-10 29,-3'), w: 1.7 },
      ],
    },
    { d: loop('-22,-34 -13,-39 -5,-31 -8,-19 -15,-11 -23,-15'), dye: skin, ink: 3.2, lines: [{ d: curve('-20,-26 -14,-33 -10,-26 -14,-18'), w: 1.8 }] },
    // what the wig is for
    ...[[-10, -14, -8], [-4, -2, -13], [2, 12, -9]].map(([x, tx, y]): Sheet => ({ d: limb([[x!, -73, 1.8], [tx!, -74 + y!, 1.2]]), dye: powder, ink: 1.8 })),
  ]
  const jawOf = (top: string, low = '34,20 24,28 6,28'): Sheet => ({ d: loop(`${top} ${low} -10,20 -16,8 -8,-2`), dye: skin, span: [-70, 40], edge: 0.3, melt: [[-10, 8, 13], [1, -1, 10]], lines: [{ d: curve('6,22 14,24 22,22'), w: 1.6 }] })
  const jaw = {
    flat: jawOf('8,4 22,6 36,4! 40,10 35,15'),
    smile: jawOf('5,-5! 18,5 37,2! 41,9 36,15'),
    frown: jawOf('9,13! 21,3 36,4! 41,11 36,16'),
    grin: [{ d: loop('3,-8! 37,-6! 40,9 25,15 9,10'), dye: teeth, ink: 1.8, edge: 0.2, lines: [12, 21, 30].map((x) => ({ d: `M${x},-7L${x + 0.6},12`, w: 1.2 })) } satisfies Sheet, jawOf('3,-7! 15,9 38,9! 42,14 37,19', '35,25 24,32 6,31')],
    open: [{ d: loop('6,-7! 36,-7! 42,16! 24,21 8,11'), dye: throat, ink: 2, patches: [{ d: oval(25, 16, 11, 6), dye: 'rose', ink: 1.4 }] } satisfies Sheet, jawOf('6,4! 21,16 39,14! 43,19 38,25', '36,32 24,38 6,34')],
  }

  /** One roll of the wig, seen from its open end. */
  const roll = (x: number, y: number, r: number, turn = 0): Sheet => {
    const spiral = Array.from({ length: 11 }, (_, i) => {
      const a = turn + i * 0.95, k = r * (0.86 - i * 0.075)
      return `${(x + Math.cos(a) * k).toFixed(1)},${(y + Math.sin(a) * k * 0.94).toFixed(1)}`
    }).join(' ')
    return { d: oval(x, y, r, r * 0.94), dye: powder, ink: 3.2, lines: [{ d: curve(spiral), w: 2, taper: 'end' }], holes: [{ x, y, r: r * 0.13 }] }
  }
  /** Rolls along an arc around the ear, from the forehead over the top and down the back. */
  const tier = (radius: number, count: number, from: number, to: number, r: number): Sheet[] => Array.from({ length: count }, (_, i) => {
    const a = ((from + ((to - from) * i) / (count - 1)) * Math.PI) / 180
    return roll(-20 + Math.cos(a) * radius * 1.06, -50 - Math.sin(a) * radius, r * (1 + 0.1 * Math.sin(i * 2.3)), a * -1 + i)
  })
  const wig: Sheet[] = [
    { d: loop('46,-86! 60,-120 30,-150 -20,-162 -80,-148 -122,-100 -128,-40 -112,20 -80,36 -40,30! -24,4 -16,-30 -8,-58 14,-70!'), dye: ['#efe0e2', '#c9b6c6'] },
    ...tier(98, 11, 38, 222, 21),
    ...tier(62, 8, 34, 214, 19),
    ...tier(32, 3, 128, 208, 15),
    { d: loop('34,-88! 52,-86 56,-72 46,-64 30,-66 8,-64 -8,-50 -14,-34! -26,-38 -24,-58 -6,-78 12,-84'), dye: powder, ink: 3.2, lines: [{ d: curve('46,-75 20,-76 -2,-66 -16,-46'), w: 1.8 }], rows: [{ d: curve('38,-70 16,-70 0,-60'), gap: 7, r: 1.4 }] },
  ]
  /** The long rolls at the back, which agree with everything a moment later. */
  const ringlet = (length: number): Sheet[] => Array.from({ length }, (_, i): Sheet => ({
    d: loop(`-13,${i * 17 - 4}! 0,${i * 17 - 10} 13,${i * 17 - 5}! 15,${i * 17 + 8} 8,${i * 17 + 15} -6,${i * 17 + 17} -15,${i * 17 + 9}`), dye: powder, ink: 3, lines: [{ d: curve(`-10,${i * 17 + 5} 0,${i * 17 + 8} 11,${i * 17 + 1}`), w: 1.7 }],
  })).reverse()
  const bow: Sheet[] = [{ d: loop('0,0! -18,-13 -24,2 -16,12! 0,2 14,-12! 24,-2 18,12!'), dye: 'ink', ink: 2.6 }, { d: oval(0, 1, 5), dye: robe, ink: 2.2 }]
  /** Powder: a heap of small clouds, given as x, y and size. */
  const cloud = (...puffs: [number, number, number][]): Sheet[] => puffs.map(([x, y, r], i) => ({
    d: loop([0, 1, 2, 3, 4, 5, 6].map((k) => { const a = k * 0.9 + i, w = r * (k % 2 ? 0.86 : 1.08); return `${(x + Math.cos(a) * w).toFixed(1)},${(y + Math.sin(a) * w).toFixed(1)}` }).join(' ')),
    dye: ['#ffffff', '#f6e3da'], ink: 2.2, edge: 0.4, lines: [{ d: curve(`${x - r * 0.5},${y + r * 0.1} ${x - r * 0.3},${y + r * 0.5} ${x + r * 0.2},${y + r * 0.6}`), w: 1.5 }],
  }))
  const dust = {
    small: cloud([-24, -4, 13], [22, -8, 15], [-4, -14, 18], [36, -30, 6]),
    big: cloud([-46, -8, 16], [50, -10, 17], [-24, -28, 20], [30, -34, 21], [2, -20, 24], [4, -56, 13], [-52, -44, 7], [66, -46, 8], [36, -70, 6], [-22, -66, 5]),
  }

  const torso: Sheet[] = [
    { d: loop('-16,-56! 14,-58! 26,-34 28,-8 20,12! -22,14! -26,-20'), dye: ['#4b3a5e', '#271a34'], rows: [{ d: curve('19,-40 21,-22 17,2'), gap: 9, r: 2.2 }], lines: [{ d: curve('8,-52 13,-24 8,10'), w: 1.8, colour: '#8f7aa8' }] },
    { d: loop('0,-62! 18,-60 28,-48 18,-46 32,-34 18,-31 26,-18! 12,-16 4,-34 -4,-50'), dye: linen, ink: 3, lines: [{ d: curve('6,-54 14,-50 22,-49'), w: 1.6 }, { d: curve('10,-40 17,-36 24,-36'), w: 1.6 }], rows: [{ d: curve('10,-52 15,-42 17,-24'), gap: 7, r: 1.3 }] },
  ]
  const collar: Dye = ['#fffaf0', '#e6cdb6']
  const gown: Sheet[] = [
    {
      d: loop('12,-62! -14,-68 -42,-54 -58,-10 -70,40! -52,48 -34,42! -18,50 -2,43! 10,49 20,42! 8,14 6,-20 14,-50!'), dye: robe,
      lines: [{ d: curve('-44,38 -34,6 -36,-24'), w: 2, taper: 'end' }, { d: curve('-20,40 -16,8 -22,-18'), w: 2, taper: 'end' }, { d: curve('2,38 -2,10 -6,-14'), w: 2, taper: 'end' }],
      rows: [{ d: curve('-60,33 -34,34 -14,38 10,37'), gap: 8.6, r: 2.8, shape: 'drop' }, { d: curve('-48,-14 -54,8 -60,24'), gap: 9, r: 1.9 }],
    },
    { d: loop('16,-66! -12,-74 -44,-60 -56,-34! -40,-30 -26,-40 -10,-34 4,-42 18,-46!'), dye: collar, ink: 3.4, patches: [[-38, -46], [-20, -54], [-6, -46], [4, -60]].map(([x, y]) => ({ d: loop(`${x! - 2},${y! - 5}! ${x! + 3},${y! + 1} ${x},${y! + 6} ${x! - 4},${y! + 1}`), dye: 'ink' as const, ink: 0 })) },
  ]
  const train: Sheet = {
    d: loop('6,-22! -18,-14 -42,2 -78,8 -96,16! -84,24 -40,26 10,26! 16,0'), dye: robe,
    lines: [{ d: curve('4,2 -20,10 -58,16'), w: 1.8 }], rows: [{ d: curve('-82,17 -44,20 4,20'), gap: 8.6, r: 2.4, shape: 'drop' }],
  }

  const upper: Sheet = { d: loop('-12,-10 0,-16 13,-9 18,10 15,32! 0,37 -14,32! -19,10'), dye: linen, lines: [{ d: curve('-9,29 -7,16 -11,8'), w: 1.7 }, { d: curve('4,31 5,18 10,10'), w: 1.7 }] }
  const fore: Sheet[] = [
    { d: limb([[0, 14, 7.4], [0, 34, 6]]), dye: skin },
    { d: loop('-13,16! 0,12 13,16! 18,26! 9,25 6,31! 0,26 -6,31! -9,25 -18,26!'), dye: linen, ink: 2.6, rows: [{ d: 'M-9,20L9,20', gap: 5.4, r: 1.2 }] },
    { d: limb([[0, -3, 12], [0, 8, 11.5], [0, 18, 8.6]], 'round', 'flat'), dye: linen, lines: [{ d: curve('-6,13 -4,5 -7,0'), w: 1.6 }] },
  ]
  const leg: Sheet[] = [
    { d: limb([[0, 6, 8], [-1, 18, 8.6], [0, 38, 6]]), dye: linen, rows: [{ d: 'M4,14L4,32', gap: 6, r: 1.3 }] },
    { d: loop('-10,36! 8,36! 12,41 25,43 33,50 32,56! 2,56! 0,53! -4,56! -12,56! -13,45'), dye: 'ink', ink: 3.2, patches: [{ d: box(6, 38, 17, 48), dye: 'saffron', ink: 1.8 }] },
    { d: loop('-13,-12! 13,-12! 15,4 11,16! 0,19 -11,16! -15,4'), dye: ['#4b3a5e', '#271a34'], ink: 3.4, holes: [{ x: 7, y: 11, r: 1.8 }] },
  ]
  const hammer: Sheet[] = [
    { d: limb([[-18, 0, 4], [10, 0, 3.6], [46, 0, 3.2]]), dye: 'walnut', ink: 2.8 },
    { d: loop('42,-22! 62,-22! 64,0 62,22! 42,22! 40,0'), dye: 'walnut', ink: 3.4, patches: [{ d: box(38, -13, 68, -8), dye: 'saffron', ink: 1.6 }, { d: box(38, 8, 68, 13), dye: 'saffron', ink: 1.6 }], holes: [{ x: 52, y: 0, r: 2.4 }] },
  ]

  return {
    id: 'judge',
    name: 'The Retired Judge',
    tall: 290,
    parts: [
      { id: 'stand2', at: [0, 0], late: 0.36 },
      ...armParts({ side: 'B', at: [12, -42], upper, fore, elbow: 34, wrist: 35, skin, hand: 0.44 }),
      { id: 'legB', at: [12, -56], art: leg },
      { id: 'legA', at: [-10, -56], art: leg },
      { id: 'body', at: [0, -62], art: torso },
      { id: 'train', on: 'gown', at: [-56, 20], art: train, loose: 0.5 },
      { id: 'gown', on: 'stand2', at: [-4, -50], art: gown, loose: 0.55 },
      { id: 'ringA', on: 'wig', at: [-82, 18], art: ringlet(4), hang: true, loose: 0.88 },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [6, -62], art: head },
      { id: 'jaw', on: 'head', at: [-2, -5], art: jaw },
      { id: 'brow', on: 'head', at: [18, -54], art: { d: loop('-17,6! -12,-4 0,-8 14,-5 24,2! 16,3 18,8! 6,2 -4,7! -6,3'), dye: powder, ink: 2 } },
      { id: 'wig', role: 'hat', on: 'head', at: [0, 0], art: wig, loose: 0.42 },
      { id: 'ringB', on: 'wig', at: [-46, 14], art: ringlet(5), hang: true, loose: 0.9 },
      { id: 'bow', on: 'wig', at: [-46, 16], art: bow, loose: 0.6 },
      { id: 'dust', on: 'wig', at: [2, -132], art: dust, show: '', loose: 0.2 },
      { id: 'hammer', role: 'prop', on: 'handA', at: [0, 18], art: hammer, loose: 0.2 },
      ...armParts({ side: 'A', at: [-8, -42], upper, fore, elbow: 34, wrist: 35, skin, hand: 0.44 }),
    ],
    moods: {
      curious: { turn: { body: 5, head: 2, wig: 0, armA: -26, foreA: -58, hammer: 34, armB: 0, foreB: -62 }, show: { handA: 'grip', handB: 'open' } },
      tempted: { turn: { body: 11, head: 3, wig: 6, armA: 24, foreA: -40, hammer: -20, armB: -58, foreB: -30 }, show: { handA: 'grip', handB: 'open' } },
      offended: { turn: { body: -4, head: -2, wig: 7, armA: -78, foreA: -6, hammer: 38, armB: 0, foreB: -84 }, move: { wig: [3, 9] }, show: { handA: 'grip', handB: 'fist' } },
      shocked: { turn: { stand: 0, body: -3, head: -3, wig: -3, armA: -62, foreA: -20, hammer: 70, armB: -128, foreB: 0 }, move: { wig: [-8, -56], hammer: [6, 34] }, show: { handA: 'spread', dust: 'small' } },
      leaving: { turn: { stand: -10, stand2: 2, body: -6, head: 8, legB: -16, armA: 52, foreA: -8, hammer: 150, armB: -84, foreB: -10 }, move: { gown: [30, 0] }, show: { handA: 'grip', handB: 'away' } },
      delighted: { turn: { body: -4, head: -8, wig: -4, legA: 20, legB: -20, armA: -76, foreA: -14, hammer: 44, armB: 6, foreB: -84 }, move: { wig: [0, -12] }, show: { handA: 'grip', handB: 'open' } },
    },
    acts: {
      /** Objection! Once for the counter, once for whatever is there, which is always the wig. Then the powder. */
      own: {
        length: 2,
        beats: [
          { at: 0, pose: { turn: { body: -8, head: -6, brow: 12, armA: -136, foreA: -20, hammer: 10 }, show: { handA: 'grip' }, lid: 0.3 }, push: { ringB: 200 } },
          { at: 0.22, hop: 9, pose: { turn: { body: 10, head: 2, brow: 16, armA: -66, foreA: -8, hammer: 66 }, show: { handA: 'grip', jaw: 'open' }, lid: 0.1, look: [1, 0.2] }, push: { wig: 160, ringA: 300, ringB: 360 } },
          { at: 0.46, pose: { turn: { body: -6, head: -4, brow: 14, armA: -118, foreA: -10, hammer: 50 }, show: { handA: 'grip', jaw: 'open' }, lid: 0.2 } },
          { at: 0.68, pose: { turn: { body: 0, head: 5, wig: 5, armA: -146, foreA: -16, hammer: 6 }, move: { wig: [7, 17] }, show: { handA: 'grip', dust: 'small', jaw: 'flat' }, lid: 0.2, look: [0.2, -1] }, push: { ringA: -420, ringB: -520 } },
          { at: 0.84, pose: { turn: { body: 0, head: 3, wig: 5, armA: -80, foreA: -30, hammer: 40 }, move: { wig: [7, 15] }, show: { handA: 'grip', dust: 'big', jaw: 'flat' }, lid: 0.1, look: [0.2, -1] } },
          { at: 1.15, pose: { turn: { body: 14, head: 12, wig: 2, armA: -20, foreA: -50, hammer: 40 }, show: { handA: 'grip', dust: 'big', jaw: 'open' }, lid: 1 }, push: { head: 200, ringB: 300 } },
          { at: 1.4, pose: { turn: { body: 4, head: 0, armA: -20, foreA: -70, hammer: 30 }, show: { handA: 'grip', dust: 'small', jaw: 'flat' }, lid: 0.7 } },
          { at: 1.56, pose: { turn: { body: 10, head: 9, armA: -20, foreA: -70, hammer: 30 }, show: { handA: 'grip', jaw: 'open' }, lid: 1 }, push: { head: 160, ringB: 260 } },
        ],
      },
    },
  }
})()

// ---- The Hiccupper: two cheeks, holding their breath, under a hat that knows it first

const hiccup = ((): FigureDef => {
  const skin: Dye = 'skin1'
  const hair: Dye = ['#c8562a', '#7c2a1c']
  const coat: Dye = ['#ee7fa0', '#a92f60']
  const felt: Dye = 'leaf'
  const eye: Eye = { shape: loop('-16,2! -10,-13 3,-16 16,-2! 10,11 -7,12'), at: [10, -72], lid: ['#f2b489', '#e39d74'], pupil: 7.6 }

  const head: Sheet[] = [
    {
      d: loop('-40,-14 -36,-48 -29,-84 -10,-104 14,-103 30,-86 35,-70! 46,-76 57,-68 54,-55 40,-50! 52,-32 50,-8 30,10 0,16 -28,10'),
      dye: skin,
      span: [-102, 26],
      cuts: [eyeCut(eye)],
      patches: [{ d: loop('-60,-92! -20,-88! -18,-74 -24,-62 -18,-50! -60,-40!'), dye: hair, ink: 2.2 }],
      lines: [{ d: curve('0,-54 10,-51 22,-56'), w: 1.8 }, { d: curve('-2,-92 8,-94 18,-90'), w: 1.6 }],
      rows: [{ d: curve('-25,-82 -27,-68 -27,-52'), gap: 7, r: [1.3, 2, 1.3], shape: 'slit', turn: 70 }],
    },
    { d: loop('-20,-62 -11,-66 -4,-57 -8,-46 -15,-39 -22,-43'), dye: skin, ink: 3.2, lines: [{ d: curve('-18,-54 -12,-59 -8,-52 -13,-45'), w: 1.8 }] },
  ]
  /** The far cheek carries the mouth, or what is left of its place. */
  const mouthOf = (extra: Sheet[]): Sheet[] => [
    { d: loop('-20,-20 0,-34 22,-28 33,-4 25,20 4,30 -20,20'), dye: skin, span: [-80, 46], ink: 3.6, patches: [{ d: oval(12, -10, 13, 11), dye: ['#ff9fa8', '#f07f90'], ink: 0 }] },
    ...extra,
  ]
  const lips: Dye = ['#e0506e', '#a92f52']
  const jaw = {
    flat: mouthOf([{ d: loop('14,3 21,-3 30,2! 36,7 30,12! 21,16 14,11'), dye: lips, ink: 2.4, holes: [{ x: 29, y: 7, r: 2.2 }] }]),
    smile: mouthOf([{ d: loop('2,2! 14,9 31,1! 35,6 26,16 10,15'), dye: lips, ink: 2.2, lines: [{ d: curve('5,5 16,12 32,4'), w: 1.8 }] }]),
    frown: mouthOf([{ d: loop('2,17! 8,5 18,8 28,1! 35,6 31,14 16,17'), dye: lips, ink: 2.2, lines: [{ d: curve('5,15 11,9 19,12 32,6'), w: 1.8 }] }]),
    grin: mouthOf([{ d: loop('-4,-4! 14,3 34,-5! 34,13 18,23 2,14'), dye: teeth, ink: 2.4, edge: 0.2, lines: [7, 16, 25].map((x) => ({ d: `M${x},0L${x},21`, w: 1.2 })) }]),
    open: mouthOf([{ d: loop('7,-10 24,-15 37,-3 35,17 19,25 6,12'), dye: throat, ink: 3, patches: [{ d: oval(21, 17, 11, 6), dye: 'rose', ink: 1.4 }] }]),
  }
  const cheek: Sheet = {
    d: loop('-44,-2 -33,-32 -2,-43 30,-33 43,-3 34,28 2,40 -32,30'), dye: skin, span: [-80, 46], ink: 3.8,
    patches: [{ d: oval(4, 1, 27, 24), dye: ['#ff9fa8', '#f07f90'], ink: 0 }],
    // seams of a balloon
    rows: [
      { d: curve('-2,-34 -22,-18 -26,2 -20,22 -2,32'), gap: 8, r: [1.2, 2.6, 1.2] }, { d: curve('0,-34 -2,-14 -3,2 -2,18 0,32'), gap: 8, r: [1.2, 3, 1.2] },
      { d: curve('2,-34 20,-18 24,2 18,20 2,32'), gap: 8, r: [1.2, 2.6, 1.2] },
    ],
    lines: [{ d: curve('-36,-10 -30,-24 -18,-33'), w: 1.9 }],
  }

  /** A size too small, for a clean start. */
  const hat: Sheet[] = [
    { d: loop('-19,4! -29,-34! 0,-40 29,-34! 19,4! 0,8'), dye: felt, rows: [{ d: curve('-17,-6 0,-2 17,-6'), gap: 7, r: 2.2, shape: 'drop' }], lines: [{ d: curve('-18,-24 -15,-14 -14,-8'), w: 1.7 }] },
    { d: loop('-35,-46! 0,-52 35,-46! 32,-30! 0,-24 -32,-30!'), dye: felt, ink: 3.6, rows: [{ d: curve('-26,-38 0,-33 26,-38'), gap: 7.6, r: 2 }] },
  ]
  /** It never quite lands, so it is on elastic. All of it is always there: what the jump does not need hides behind the hat, unless that sits crooked. */
  const elasticTo = (y: number): Sheet => ({ d: `${limb([[-24, -58, 1.4], [-20, -90, 1.4], [-14, y, 1.4]])}${limb([[24, -76, 1.4], [19, -100, 1.4], [13, y, 1.4]])}`, dye: 'ink', ink: 1.4 })
  const elastic = { ready: elasticTo(-170), slack: elasticTo(-126) }
  const pom: Sheet[] = [
    { d: limb([[0, 4, 1.8], [-6, -2, 1.8], [6, -7, 1.8], [-6, -12, 1.8], [6, -17, 1.8], [-5, -22, 1.8], [0, -28, 1.8]]), dye: 'bone', ink: 1.8 },
    { d: loop(Array.from({ length: 18 }, (_, i) => `${(Math.cos((i / 9) * Math.PI) * (i % 2 ? 10.5 : 14)).toFixed(1)},${(-38 + Math.sin((i / 9) * Math.PI) * (i % 2 ? 10.5 : 14)).toFixed(1)}`).join(' ')), dye: coat, ink: 2.8, holes: [{ x: 0, y: -38, r: 2.4 }] },
  ]

  /** Bubbles on their way up: the next one is always in there. */
  const bubbles = [[4, -14, 6], [20, -26, 3.4], [-8, -36, 4.6], [12, -46, 5], [28, -52, 2.6], [0, -62, 3.2], [16, -70, 3.8], [6, -84, 2.4]].map(([x, y, r]) => ({ x: x!, y: y!, r: r! }))
  const torso: Sheet[] = [
    {
      d: loop('-10,-104! 12,-104! 34,-84 48,-50 48,-18 34,8! -34,10! -44,-20 -40,-62 -28,-90'), dye: coat,
      lines: [{ d: curve('45,-24 34,-18 27,-20'), w: 1.8 }, { d: curve('-38,-30 -28,-24 -20,-27'), w: 1.8 }],
      holes: bubbles, rows: [{ d: curve('-32,2 0,3 33,1'), gap: 8, r: 1.8 }],
    },
    { d: loop('-20,-106! 0,-112 22,-106! 26,-94! 4,-90 -22,-94!'), dye: 'bone', ink: 3.2 },
    { d: loop('14,-98! 2,-108 -4,-98 2,-88! 14,-94 26,-86! 34,-97 26,-108!'), dye: felt, ink: 2.8, holes: [{ x: 14, y: -97, r: 2 }] },
  ]
  const upper: Sheet = { d: limb([[0, -3, 16], [-2, 16, 16], [0, 44, 12.5]], 'round', 'flat'), dye: coat, lines: [{ d: curve('-11,34 -4,28 3,31'), w: 1.8 }], rows: [{ d: curve('-10,5 0,10 11,5'), gap: 7, r: 2 }] }
  const fore: Sheet[] = [
    { d: limb([[0, 22, 9], [0, 42, 6.8]]), dye: skin },
    { d: limb([[0, 18, 11], [0, 32, 11.6]], 'flat', 'flat'), dye: 'bone', ink: 3, holes: [{ x: 4, y: 28, r: 1.7 }] },
    { d: limb([[0, -3, 12.5], [2, 10, 12.5], [0, 26, 13.5]], 'round', 'flat'), dye: coat, rows: [{ d: curve('-9,19 0,21 10,19'), gap: 6, r: 1.5 }] },
  ]
  const leg: Sheet[] = [
    { d: limb([[0, 30, 7.4], [0, 58, 6.4]]), dye: 'bone', patches: [38, 47].map((y) => ({ d: box(-14, y, 14, y + 4), dye: coat, ink: 0 })) },
    { d: loop('-11,52! 8,52! 13,59 25,60 35,66 37,74! -12,74! -13,62'), dye: 'walnut', ink: 3.6, lines: [{ d: curve('8,58 14,64 26,63'), w: 1.6 }], rows: [{ d: 'M-7,69L30,69', gap: 6, r: 1.1 }] },
    { d: loop('-19,-14! 19,-14! 20,10 15,38! 4,34 -4,40 -15,37! -20,10'), dye: felt, lines: [{ d: curve('-10,28 -2,22 4,26'), w: 1.8 }], rows: [{ d: curve('-11,31 0,32 11,31'), gap: 6.4, r: 1.5 }] },
  ]
  const tumbler = (level: number): Sheet[] => [
    { d: poly('-17,-34 17,-34 13,16 -13,16'), dye: ['#ffffff', '#c9efec'], ink: 3, edge: 0.5, patches: [{ d: poly(`-24,${level} 24,${level - 4} 24,30 -24,30`), dye: 'turquoise', ink: 1.8 }], lines: [{ d: 'M-9,-28L-7,2', w: 1.6 }] },
  ]
  const drop = (x: number, y: number, r: number): Sheet => ({ d: loop(`${x},${y - r * 1.7}! ${x + r},${y + 1} ${x},${y + r} ${x - r},${y + 1}`), dye: 'turquoise', ink: 2 })
  const glass = { full: tumbler(-20), spilt: [...tumbler(0), drop(-10, -50, 5), drop(10, -66, 7), drop(28, -46, 4.4)] }

  return {
    id: 'hiccup',
    name: 'The Hiccupper',
    tall: 330,
    parts: [
      { id: 'elastic', on: 'head', at: [0, 0], art: elastic, loose: 0 },
      { id: 'glass', role: 'prop', on: 'handB', at: [4, 28], art: glass, show: 'full', hang: true, loose: 0.3 },
      ...armParts({ side: 'B', at: [20, -68], upper, fore, elbow: 40, wrist: 38, skin, hand: 0.5 }),
      { id: 'legB', at: [15, -74], turn: -4, art: leg },
      { id: 'legA', at: [-14, -74], turn: 5, art: leg },
      { id: 'body', at: [0, -74], art: placed(torso, { size: 0.84 }) },
      ...eyeParts(eye),
      { id: 'jaw', on: 'head', at: [50, -18], art: jaw },
      { id: 'head', on: 'body', at: [4, -92], art: head },
      { id: 'cheek', on: 'head', at: [-16, -16], art: placed(cheek, { size: 1.08 }), loose: 0.3 },
      { id: 'brow', on: 'head', at: [12, -92], art: { d: loop('-15,2! -6,-7 6,-7 17,1! 5,0 -5,1'), dye: hair, ink: 2 } },
      { id: 'hat', on: 'head', at: [-3, -120], turn: -5, art: hat, loose: 0.5 },
      { id: 'pom', on: 'hat', at: [0, -48], art: pom, loose: 0.85 },
      ...armParts({ side: 'A', at: [-17, -68], upper, fore, elbow: 40, wrist: 38, skin, hand: 0.5 }),
    ],
    moods: {
      curious: { turn: { body: 2, head: 2, brow: -14, armB: -34, foreB: -62, armA: -89, foreA: -35 }, show: { handA: 'cover', handB: 'hold' }, look: [0.5, -0.5] },
      tempted: { turn: { stand: 3, body: 9, head: 2, brow: -12, armA: -20, foreA: -96, armB: -66, foreB: -30 }, show: { handA: 'cover', handB: 'hold' } },
      offended: { turn: { body: -6, head: -6, hat: 12, armA: 30, foreA: -104, armB: -20, foreB: -84 }, size: { cheek: 1.14 }, show: { handA: 'fist', handB: 'hold' } },
      shocked: { turn: { stand: -3, body: -5, head: -4, hat: 10, armA: -50, foreA: -50, armB: -96, foreB: -34 }, move: { hat: [2, -51] }, size: { cheek: 0.84 }, show: { handA: 'spread', handB: 'hold', glass: 'spilt' } },
      leaving: { turn: { stand: -8, body: -4, head: 6, legB: -12, armB: -70, foreB: -20, armA: -82, foreA: -41 }, show: { handA: 'cover', handB: 'hold' }, look: [0.9, 0.2] },
      delighted: { turn: { stand: 0, body: -2, head: -8, hat: -14, legA: 10, legB: -12, armA: 14, foreA: -116, armB: -104, foreB: -20 }, move: { hat: [-4, -24] }, size: { cheek: 0.92 }, show: { handA: 'heart', handB: 'hold' } },
    },
    acts: {
      /** Hat, shoulders, hat. The cheeks can feel it coming, the hat knows, and the last one is only for the hat. */
      own: {
        length: 2.1,
        beats: [
          { at: 0, pose: { turn: { body: -2, brow: -18 }, size: { cheek: 1.14 }, show: { handA: 'cover' }, lid: 0, pupil: 0.6, look: [0.7, 0] } },
          { at: 0.26, pose: { turn: { hat: 9, brow: -18 }, move: { hat: [2, -50] }, size: { cheek: 1.2 }, show: { handA: 'cover' }, lid: 0, pupil: 0.5, look: [0.4, -1] }, push: { pom: 500 } },
          { at: 0.4, hop: 20, pose: { turn: { hat: 14, body: -5, head: -8, brow: -16, armA: -50, foreA: -62, armB: -84, foreB: -40 }, move: { hat: [2, -54], armA: [0, -17], armB: [0, -17], head: [0, 9], brow: [0, -4] }, size: { cheek: 0.8 }, show: { jaw: 'open', handA: 'spread', glass: 'spilt' }, lid: 0.9, under: 0.5 }, push: { legA: 320, legB: -320, armB: -200 } },
          { at: 0.64, pose: { turn: { hat: 15, body: 2, head: 5, brow: -14 }, move: { hat: [5, 13] }, size: { cheek: 0.94 }, show: { handA: 'cover', elastic: 'slack' }, lid: 0.1, pupil: 0.8, look: [1, 0.1] }, push: { pom: -700, head: 160 } },
          { at: 1.12, pose: { turn: { hat: 15, body: 1, head: 2, brow: -10 }, move: { hat: [5, 12] }, show: { handA: 'cover', elastic: 'slack' }, lid: 0.5, look: [0.9, 0.3] } },
          { at: 1.44, pose: { turn: { hat: -8, brow: -16 }, move: { hat: [0, -30] }, size: { cheek: 1.08 }, show: { handA: 'cover' }, lid: 0, pupil: 0.6, look: [0.3, -1] }, push: { pom: 400 } },
          { at: 1.6, pose: { turn: { brow: -8 }, show: { handA: 'cover' }, lid: 0.45, look: [0.2, -1] }, push: { pom: -300 } },
        ],
      },
    },
  }
})()

// ---- The Man in a Hurry: two legs were never going to be enough

const hurry = ((): FigureDef => {
  const skin: Dye = 'skin2'
  const hair: Dye = ['#4b3a5e', '#271a34']
  const coat: Dye = ['#22a9b2', '#0b5470']
  const wool: Dye = 'saffron'
  const eye: Eye = { shape: loop('-17,3! -9,-10 5,-13 20,-2! 10,9 -7,10'), at: [14, -46], lid: ['#dc935e', '#c47a4c'], pupil: 7.4 }

  const head: Sheet[] = [
    {
      // the wind has been at this profile for years
      d: loop('-24,-4 -40,-30 -38,-54 -18,-74 8,-74 28,-62 36,-50! 56,-46 82,-34 88,-26 76,-22 44,-24! 48,-17 40,-12! 34,2 14,14 -10,12'),
      dye: skin,
      span: [-76, 26],
      cuts: [eyeCut(eye)],
      patches: [{ d: oval(14, -22, 11, 7), dye: ['#ef7f78', '#e0606a'], ink: 0 }],
      lines: [{ d: curve('72,-28 65,-31 62,-26'), w: 2 }, { d: curve('4,-30 14,-29 26,-33'), w: 1.8 }, { d: curve('0,-64 12,-64 22,-58'), w: 1.7 }],
    },
    { d: loop('-20,-42 -34,-48 -36,-36 -24,-18 -14,-24'), dye: skin, ink: 3.2, lines: [{ d: curve('-18,-32 -28,-40 -26,-31 -20,-25'), w: 1.8 }] },
  ]
  const jawOf = (top: string, low = '36,18 22,26 6,24'): Sheet => ({ d: loop(`${top} ${low} -8,18 -14,7 -7,-3`), dye: skin, span: [-68, 36], edge: 0.3, melt: [[-8, 8, 13], [1, -1, 9]] })
  const jaw = {
    flat: jawOf('8,3 22,5 40,3! 46,9 40,14'),
    smile: jawOf('5,-6! 18,5 41,1! 47,8 40,14'),
    frown: jawOf('9,13! 22,3 40,3! 47,10 41,15'),
    grin: [{ d: loop('3,-9! 42,-6! 45,9 27,15 9,10'), dye: teeth, ink: 1.8, edge: 0.2, lines: [13, 23, 33].map((x) => ({ d: `M${x},-8L${x + 0.6},12`, w: 1.2 })) } satisfies Sheet, jawOf('3,-8! 16,9 43,9! 48,14 42,19', '37,24 23,31 6,28')],
    open: [{ d: loop('6,-8! 40,-8! 47,16! 26,21 8,11'), dye: throat, ink: 2, patches: [{ d: oval(28, 16, 12, 6), dye: 'rose', ink: 1.4 }] } satisfies Sheet, jawOf('6,4! 22,16 44,14! 49,20 43,25', '38,31 24,37 6,32')],
  }
  /** Flat in the wind, like everything else that is only attached to him. */
  const mane: Sheet[] = [{
    d: loop('24,-66! 24,-80 10,-92 -12,-88! -40,-92 -78,-78! -54,-74! -76,-64 -96,-46! -64,-52! -74,-38 -84,-22! -52,-34 -32,-30! -26,-48 -14,-62 4,-68!'), dye: hair,
    lines: [{ d: curve('14,-82 -10,-79 -46,-79'), w: 1.8, colour: '#8f7aa8' }, { d: curve('-2,-70 -24,-67 -62,-56'), w: 1.8, colour: '#8f7aa8' }, { d: curve('-22,-52 -40,-46 -60,-36'), w: 1.8, colour: '#8f7aa8' }],
    rows: [{ d: curve('14,-75 -4,-74 -36,-69 -60,-64'), gap: 9, r: [1.2, 2.2, 1.2], shape: 'slit', turn: 90 }],
  }]
  const tash: Sheet = { d: loop('12,-8! 16,2 4,8 -22,8 -54,-4 -70,-14! -48,-12 -22,-8 -4,-10'), dye: hair, ink: 2.8, lines: [{ d: curve('8,0 -16,1 -46,-7'), w: 1.4, colour: '#8f7aa8' }] }

  const torso: Sheet[] = [
    { d: limb([[2, -86, 11], [4, -104, 10], [8, -118, 10]]), dye: skin },
    {
      d: loop('-14,-104! 16,-104! 30,-78 32,-42 24,6! -20,8! -28,-34 -26,-78'), dye: coat,
      lines: [{ d: curve('12,-98 18,-60 10,-6'), w: 1.9 }, { d: curve('-24,-14 -14,-10 -6,-13'), w: 1.8 }],
      rows: [{ d: curve('21,-80 23,-46 17,-8'), gap: 13, r: 2.4 }, { d: curve('-17,-1 0,1 20,-1'), gap: 7, r: 1.6 }],
    },
    { d: loop('-10,-74! 6,-76! 6,-58! -9,-56!'), dye: 'bone', ink: 2.4, rows: [{ d: 'M-5,-69L3,-70', gap: 4, r: 1.1 }, { d: 'M-5,-63L3,-64', gap: 4, r: 1.1 }] },
    { d: loop('-12,-66! 8,-68! 8,-46! -11,-44!'), dye: ['#35bcc4', '#0c6f8a'], ink: 2.6 },
  ]
  const tail = (length: number): Sheet => ({
    d: loop(`-14,-10! 14,-10! 17,${length * 0.4} 10,${length * 0.8} 15,${length}! 0,${length - 8} -13,${length + 4}! -8,${length * 0.7} -17,${length * 0.35}`), dye: coat,
    lines: [{ d: curve(`2,4 5,${length * 0.4} 0,${length * 0.75}`), w: 1.8 }], rows: [{ d: curve(`-9,4 -11,${length * 0.4} -4,${length * 0.75} -7,${length - 6}`), gap: 8.4, r: 1.8 }],
  })
  const wrap: Sheet = { d: loop('-20,-10! 0,-4 22,-12! 27,2 24,12! 0,18 -22,13! -26,2'), dye: wool, ink: 3.4, lines: [{ d: curve('-18,2 0,7 22,0'), w: 1.8 }] }
  const stripe = (y: number): { d: string; dye: Dye; ink: number } => ({ d: box(-20, y, 20, y + 8), dye: coat, ink: 1.6 })
  const scarf: Sheet = { d: loop('-10,-8! 10,-8! 12,10 9,24 11,46! -10,47! -12,28 -9,12'), dye: wool, ink: 3.4, patches: [stripe(9), stripe(27)] }
  const fringe: Sheet = { d: loop('-10,-8! 10,-8! 11,12 9,30! 12,46! 7,34! 5,48! 1,34! -3,48! -5,34! -11,45! -9,30! -12,12'), dye: wool, ink: 3.2, patches: [stripe(9)], rows: [{ d: 'M-6,27L6,27', gap: 6, r: 1.6 }] }

  const upper: Sheet = { d: limb([[0, -3, 14], [-1, 16, 13], [0, 42, 11]], 'round', 'flat'), dye: coat, lines: [{ d: curve('-10,33 -4,27 3,30'), w: 1.8 }], rows: [{ d: curve('-9,5 0,9 9,5'), gap: 6.4, r: 1.7 }] }
  const fore: Sheet[] = [
    { d: limb([[0, 8, 8.4], [0, 42, 6.4]]), dye: skin },
    { d: limb([[0, -3, 11.5], [1, 6, 11.5], [0, 16, 12.5]], 'round', 'flat'), dye: coat, ink: 3.6 },
    { d: loop('-10,24! 10,24! 10,34! -10,34!'), dye: 'madder', ink: 2.6 },
  ]
  const watch: Sheet[] = [
    { d: loop('15,-4! 22,-4! 22,4! 15,4!'), dye: wool, ink: 2.2 },
    { d: oval(0, 0, 18), dye: wool, ink: 3.2 },
    { d: oval(0, 0, 13.6), dye: ['#ffffff', '#ffeccb'], ink: 2, edge: 0.4, patches: Array.from({ length: 12 }, (_, i) => ({ d: oval(Math.cos((i * Math.PI) / 6) * 10.6, Math.sin((i * Math.PI) / 6) * 10.6, i % 3 ? 0.9 : 1.7), dye: 'ink' as const, ink: 0 })) },
  ]
  const pointer: Sheet = { d: `${limb([[0, 3, 1.4], [0, -9, 1]])}${limb([[0, 0, 1.4], [6, 2, 1]])}`, dye: 'madder', ink: 1.2, edge: 0 }

  const near: Dye = ['#4b3a5e', '#271a34'], far: Dye = ['#4fb4bd', '#1d7488']
  const thigh = (dye: Dye): Sheet => ({ d: limb([[0, -6, 10], [1, 20, 8.6], [0, 56, 6.6]]), dye, ink: 3.4, rows: [{ d: curve('0,4 1,24 0,50'), gap: 7, r: 1.5, shape: 'slit', turn: 90 }] })
  const shin = (dye: Dye): Sheet[] => [
    { d: limb([[0, 30, 4.6], [0, 54, 4.2]]), dye: 'bone', ink: 3 },
    { d: loop('-9,50! 6,49! 11,54 23,56 36,61 40,67! -10,68! -12,58'), dye: 'madder', ink: 3.2, lines: [{ d: curve('7,53 13,58 25,58'), w: 1.6 }] },
    { d: limb([[0, -3, 6.8], [-1, 16, 6.6], [0, 40, 7.4]], 'round', 'flat'), dye, ink: 3.4 },
  ]
  const legs = ['A', 'B', 'C', 'D', 'E', 'F'] as const
  /** Where six legs are at one moment of a run: they follow each other round like the spokes of a wheel. */
  const stride = (moment: number, reach = 52, middle = -4): Record<string, number> => Object.fromEntries(legs.flatMap((leg, i) => {
    const a = (moment + i / 6) * 2 * Math.PI
    return [[`leg${leg}`, middle - reach * Math.cos(a)], [`shin${leg}`, 10 + 84 * Math.max(0, -Math.sin(a))]]
  }))
  /** All six side by side: braking, or waiting. */
  const row = (thigh: number, knee: number): Record<string, number> => Object.fromEntries(legs.flatMap((leg) => [[`leg${leg}`, thigh], [`shin${leg}`, knee]]))
  /** `count` beats of a run, laid under whatever else happens. */
  const run = (count: number, pace: number, poses: (i: number) => Pose = () => ({})): Beat[] => Array.from({ length: count }, (_, i): Beat => {
    const pose = poses(i)
    return { at: i * pace, push: { scarfB: i % 2 ? 240 : -240, tails: i % 2 ? -160 : 160 }, pose: { ...pose, turn: { ...stride(i / 7), ...pose.turn } } }
  })
  const legParts = (list: readonly string[], dye: Dye, x: number): Part[] => list.flatMap((leg, i) => [
    { id: `shin${leg}`, on: `leg${leg}`, at: [0, 52], art: shin(dye), loose: 0.24 },
    { id: `leg${leg}`, at: [x + i * 17, -118], art: thigh(dye), loose: 0.24 },
  ])

  return {
    id: 'hurry',
    name: 'The Man in a Hurry',
    tall: 310,
    parts: [
      { id: 'tickB', on: 'watchB', at: [0, 0], art: pointer, loose: 0.3 },
      ...armParts({ side: 'B', at: [12, -86], upper, fore, elbow: 38, wrist: 38, skin, hand: 0.48 }),
      { id: 'watchB', on: 'foreB', at: [0, 29], art: watch, loose: 0.1 },
      ...legParts(['B', 'D', 'F'], far, -52),
      { id: 'tails2', role: 'tails', on: 'body', at: [-12, -8], turn: 62, art: tail(62), loose: 0.8 },
      ...legParts(['A', 'C', 'E'], near, -60),
      { id: 'scarfC', on: 'scarfB', at: [0, 42], turn: -8, art: fringe, loose: 0.9 },
      { id: 'scarfB', on: 'scarfA', at: [0, 42], turn: 10, art: scarf, loose: 0.85 },
      { id: 'scarfA', on: 'body', at: [-10, -100], turn: 52, art: scarf, loose: 0.7 },
      { id: 'tails', on: 'body', at: [-12, -4], turn: 44, art: tail(72), loose: 0.8 },
      { id: 'body', at: [-38, -120], turn: 40, art: torso, loose: 0.3 },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [8, -112], turn: -26, art: head },
      { id: 'wrap', on: 'body', at: [2, -102], art: wrap, loose: 0.1 },
      { id: 'jaw', on: 'head', at: [-2, -6], art: jaw },
      { id: 'mane', role: 'hair', on: 'head', at: [0, 0], art: mane, loose: 0.15 },
      { id: 'tash', on: 'head', at: [44, -20], art: tash, loose: 0.6 },
      { id: 'brow', on: 'head', at: [18, -64], art: { d: loop('-16,4! -8,-5 5,-7 18,0! 5,0 -6,3'), dye: hair, ink: 2 } },
      ...armParts({ side: 'A', at: [-8, -84], upper, fore, elbow: 38, wrist: 38, skin, hand: 0.48 }),
      { id: 'watchA', on: 'foreA', at: [0, 29], art: watch, loose: 0.1 },
      { id: 'tickA', on: 'watchA', at: [0, 0], art: pointer, loose: 0.3 },
    ],
    moods: {
      curious: { turn: { ...stride(0), body: 0, head: 0, armA: 26, foreA: -96, armB: -90, foreB: -40 }, show: { handA: 'fist', handB: 'open' } },
      tempted: { turn: { ...stride(0.08, 40, 12), body: 9, head: 0, armA: -10, foreA: -96, armB: -96, foreB: -16 }, show: { handA: 'open', handB: 'open' } },
      offended: { turn: { ...row(0, 0), legE: -14, legD: 9, stand: 0, body: -34, head: 14, armA: -26, foreA: -98, armB: -46, foreB: -96, tails: -30, scarfA: -20, scarfB: -16 }, show: { handA: 'point', handB: 'fist' }, look: [0.7, 0.7] },
      shocked: { turn: { ...row(-40, 16), stand: 0, body: -58, head: 20, scarfA: -150, tails: -90, tails2: -100, armA: -76, foreA: -40, armB: -140, foreB: 0 }, show: { handA: 'spread', handB: 'spread' } },
      leaving: { turn: { ...stride(0.42, 52, 8), stand: 0, body: -62, head: 20, scarfA: -140, tails: -80, tails2: -96, armA: 40, foreA: -60, armB: -66, foreB: -20 }, show: { handA: 'fist', handB: 'away' } },
      delighted: { turn: { ...stride(0.04, 80, -2), body: -10, head: -4, armA: 60, foreA: -60, armB: -132, foreB: -10 }, show: { handA: 'fist', handB: 'spread' } },
    },
    acts: {
      /** Six legs take their turn. To go with a walk across the stage. */
      walk: { length: 0.98, beats: run(14, 0.07) },
      hop: { length: 0.5, beats: run(7, 0.07).map((beat, i) => (i % 3 ? beat : { ...beat, hop: 9 })) },
      /** Running on the spot, one watch against the other. They do not agree, which costs more time. */
      own: {
        length: 1.89,
        beats: run(27, 0.07, (i): Pose => {
          if (i < 9) return { turn: { body: -4, head: 16, armA: -34, foreA: -104, tickA: 720 }, show: { handA: 'fist', handB: 'open' }, lid: 0.1, look: [0.1, 1] }
          if (i < 18) return { turn: { body: 4, head: 6, armA: 26, foreA: -96, armB: -58, foreB: -84, tickA: 720, tickB: -720 }, show: { handA: 'fist', handB: 'fist' }, lid: 0, pupil: 0.8, look: [0.9, 0.7] }
          return { turn: { body: 12, head: -4, brow: -14, armA: 50, foreA: -80, armB: -100, foreB: -10 }, show: { handA: 'fist', handB: 'away', jaw: 'open' }, lid: 0, pupil: 0.6, look: [1, 0] }
        }),
      },
    },
  }
})()

/** Five customers of Tuesday. The act `own` of each is what their habit looks like. */
export const figures: FigureDef[] = [tax, guide, judge, hiccup, hurry]
