import { sheets } from '../art.ts'
import { eyeCut, eyeParts, type Eye } from '../figure.ts'
import { handPieces } from '../limbs.ts'
import { curve, limb, loop, oval } from '../path.ts'
import { piecesOf } from '../rig.ts'
import type { Art, Dye, FigureDef, Part, Pose, Sheet } from '../types.ts'
import { figures as counter } from './rifat.ts'

// ---- The Rival in a Moustache: Rıfat, as far as the outline goes

const rival = ((): FigureDef => {
  const rifat = counter[0]!
  const skin: Dye = 'skin1'
  const own: Dye = ['#dd7a34', '#a8451c']
  const felt: Dye = ['#3b1f33', '#2a1422']

  /** Rıfat's own sheets, cut along the same line and dyed and pierced anew. */
  const piece = (id: string, name = ''): Sheet[] => sheets(piecesOf(rifat.parts.find((part) => part.id === id)!)[name]!)
  const cutLike = (id: string, looks: Partial<Sheet>[], name?: string): Sheet[] => piece(id, name).map((sheet, i) => ({ ...sheet, ...looks[i] }))

  const eye: Eye = { shape: loop('-19,2! -11,-9 5,-12 21,-1! 9,10 -9,11'), at: [12, -58], lid: ['#f2ac84', '#dc8a68'], pupil: 7.6 }
  const head = cutLike('head', [
    {
      dye: skin,
      cuts: [eyeCut(eye)],
      patches: [
        { d: loop('-50,-110! -20,-114! -18,-74 -26,-62 -22,-50 -30,-34 -50,-28!'), dye: own, ink: 2.2 },
        { d: loop('58,-46 71,-34 66,-20 54,-22 50,-34'), dye: ['#f08a86', '#e26a70'], ink: 0 },
        { d: limb([[36, -13, 1.4], [28, -10, 2.4], [18, -9, 1.2]]), dye: own, ink: 1.6 },
      ],
      rows: [{ d: curve('-38,-86 -34,-68 -38,-50 -41,-36'), gap: 9, r: [1.4, 2, 1.2], shape: 'slit', turn: 70 }],
      holes: [[2, -30], [10, -26], [6, -21], [16, -32]].map(([x, y]) => ({ x: x!, y: y!, r: 1.3 })),
      lines: [
        { d: curve('58,-22 51,-28 47,-22 50,-17'), w: 2.4 },
        { d: curve('-6,-40 4,-37 14,-40'), w: 1.6 },
        { d: curve('38,-72 34,-66 37,-60'), w: 1.8 },
        { d: curve('-26,6 -14,12 0,10'), w: 2, taper: 'end' },
      ],
    },
    { dye: skin },
  ])
  const jaw = Object.fromEntries(Object.keys(piecesOf(rifat.parts.find((part) => part.id === 'jaw')!)).map((name) => {
    const all = piece('jaw', name)
    return [name, all.map((sheet, i) => (i === all.length - 1 ? { ...sheet, dye: skin, lines: [{ d: curve('26,31 32,28 36,30'), w: 1.7 }] } : sheet))]
  }))

  /** Cut from one piece of felt, with the stitches still showing. */
  const whisker = (id: string, seam: string): Sheet[] => cutLike(id, [{
    dye: felt, edge: 0.2, lines: [], rows: [{ d: curve(seam), gap: 7, r: 1.5, shape: 'slit', turn: 90 }],
  }])
  const thread = (spec: string): Sheet => ({ d: limb(spec.split(' ').map((p) => [...p.split(',').map(Number), 1.3] as [number, number, number])), dye: 'steam', ink: 1.9, edge: 0 })
  /** From one ear to the other, by way of the moustache. */
  const strings = {
    up: thread('0,0 22,14 46,24 66,30'),
    low: thread('0,0 12,26 34,48 62,58'),
    high: thread('0,0 24,10 50,12 72,10'),
    slack: thread('0,0 2,30 20,58 46,66'),
  }

  const cap = cutLike('hat', [
    {
      dye: 'turquoise',
      rows: ['-42,-10 -30,-22 -18,-28', '-14,-6 -6,-18 0,-26', '16,-22 20,-12 20,-2', '30,-22 38,-12 42,-2'].map((d) => ({ d: curve(d), gap: 9, r: 2.1, shape: 'slit' as const, turn: 45 })),
    },
    { dye: ['#167f8c', '#0a4a63'] },
    { dye: 'saffron' },
  ])

  const torso = cutLike('body', [
    {
      // half a shirt, and what the belly is made of
      patches: [
        { d: loop('20,-92! 36,-92 62,-96! 66,-78 84,-52 80,-22 64,-6 66,10! 40,2 14,8! 24,-40'), dye: 'steam', ink: 3.2 },
        ...['37,-90! 45,-91! 47,-50 46,3! 38,2! 39,-46', '55,-92! 61,-93! 64,-50 60,-2! 53,1! 56,-48'].map((d) => ({ d: loop(d), dye: 'rose' as const, ink: 1.4 })),
        { d: oval(50, -50, 5.5), dye: 'saffron', ink: 2 },
      ],
      lines: [
        { d: curve('22,-132 28,-118 30,-102'), w: 1.8 },
        ...['50,-50 40,-60 34,-64', '50,-50 58,-62 60,-68', '50,-50 42,-38 36,-34', '50,-50 58,-38 62,-34'].map((d) => ({ d: curve(d), w: 1.7, taper: 'end' as const })),
      ],
      rows: [],
    },
    {
      dye: 'violet',
      patches: [{ d: loop('-2,-150! 14,-150! 20,-116 32,-84 40,-46 36,-8 30,28! 18,28! 24,-10 27,-46 19,-82 7,-114'), dye: 'turquoise', ink: 2.2 }],
      rows: [
        { d: curve('6,-138 14,-108 27,-76 33,-44 28,-6'), gap: 8.5, r: 1.6, shape: 'slit' },
        { d: curve('-6,-134 0,-106 12,-78 18,-46 14,-10'), gap: 11, r: [2, 2.6, 2], shape: 'diamond' },
        { d: oval(-24, -66, 15), gap: 11.8, r: 2.4, shape: 'slit' },
        { d: curve('-44,-104 -36,-122 -24,-134'), gap: 8, r: 1.6 },
      ],
    },
    { dye: ['#6a3cb0', '#3c2274'], patches: [{ d: loop('-33,-44! 0,-38! -1,-30! -34,-35!'), dye: 'turquoise', ink: 2 }] },
    { dye: 'steam' },
    { dye: 'steam' },
    { dye: 'saffron', rows: [{ d: curve('-44,-2 -18,7 14,8 44,0'), gap: 11, r: 2.4, shape: 'slit', turn: 40 }] },
  ])

  /** The lamps are cardboard. */
  const lamps = [0, 1, 2].map((i): Part => ({
    ...rifat.parts.find((part) => part.id === `beltlamp${i}`)!,
    art: piece(`beltlamp${i}`).map((sheet, k) => (k ? { d: sheet.d, dye: 'bone', ink: 3, edge: 0.4, lines: [...(sheet.lines ?? []), { d: `M-6,${24}l12,0`, w: 1.4 }] } : { ...sheet, dye: 'steam' as const })),
  }))

  const tag = (dye: Dye, length = 12): Sheet[] => [
    { d: limb([[0, 0, 1], [1, length / 2, 1], [0, length + 5, 1]]), dye: 'steam', ink: 1.5 },
    {
      d: loop(`-6,${length}! 6,${length}! 12,${length + 8}! 11,${length + 33}! -12,${length + 32}! -11,${length + 7}!`), dye, ink: 2.8,
      holes: [{ x: 0, y: length + 6, r: 2 }],
      lines: [{ d: curve(`-6,${length + 16} 0,${length + 13} 6,${length + 16}`), w: 1.8 }, { d: `M-6,${length + 22}l12,-1`, w: 1.8 }, { d: `M-8,${length + 28}L8,${length + 12}`, w: 1.8, colour: '#c5273f' }],
    },
  ]

  const arms = rifat.parts.filter((part) => /^(arm|fore|hand)[AB]$/.test(part.id)).map((part): Part => {
    if (part.id.startsWith('hand')) return { ...part, art: handPieces(skin, 0.56) }
    const art: Art = part.id.startsWith('fore') ? cutLike(part.id, [{ dye: skin }]) : cutLike(part.id, [{ rows: [{ d: curve('-12,4 -1,10 11,4'), gap: 7, r: 1.6, shape: 'slit' }] }])
    return { ...part, art }
  })
  const arm = (side: string) => arms.filter((part) => part.id.endsWith(side))
  const leg = cutLike('legA', [{}, { dye: 'madder' }, { dye: 'walnut', rows: [{ d: curve('-24,44 -27,22 -25,2'), gap: 8, r: [1.3, 2, 1.3], shape: 'slit' }] }])
  const at = (id: string) => rifat.parts.find((part) => part.id === id)!.at

  const notes: Sheet[] = [
    { d: loop('-3,-30! 34,-33! 37,20! 0,24!'), dye: ['#0f6a78', '#0a4a5c'], ink: 3 },
    {
      d: loop('0,-34! 32,-36! 35,15! 3,18!'), dye: 'steam', ink: 2.4,
      lines: [-26, -18, -10, -2, 6].map((y, i) => ({ d: curve(`6,${y} 12,${y - 2} 18,${y + 1} ${[28, 24, 29, 20, 26][i]},${y - 1}`), w: 1.5 })),
    },
    { d: `${oval(1, -22, 5, 2.6)}${oval(2, -8, 5, 2.6)}${oval(3, 6, 5, 2.6)}`, dye: 'saffron', ink: 1.6 },
  ]

  const parts: Part[] = [
    ...arm('B').slice(0, 1),
    { id: 'notes', on: 'handB', at: [-6, 22], turn: 82, art: { open: notes }, loose: 0.2 },
    ...arm('B').slice(1),
    { id: 'legB', at: at('legB'), art: leg },
    { id: 'legA', at: at('legA'), art: leg },
    { id: 'body', at: at('body'), art: torso },
    ...lamps,
    { id: 'tagcoat', on: 'body', at: [-38, -84], art: tag('bone', 10), hang: true, loose: 0.8 },
    ...eyeParts(eye),
    { id: 'jaw', on: 'head', at: at('jaw'), art: jaw },
    { id: 'head', on: 'body', at: at('head'), art: head },
    { id: 'string', on: 'head', at: [-16, -42], art: strings, loose: 0 },
    { id: 'whiskB', on: 'head', at: at('whiskB'), art: whisker('whiskB', '-6,3 -26,8 -46,11 -62,4'), loose: 0.7, late: 0.25 },
    { id: 'whiskF', on: 'head', at: at('whiskF'), art: whisker('whiskF', '6,3 22,7 40,10 56,2'), loose: 0.7, late: 0.25 },
    { id: 'hat', on: 'head', at: at('hat'), art: cap },
    { id: 'taghat', on: 'hat', at: [58, -2], art: tag('saffron', 9), hang: true, loose: 0.85 },
    { id: 'brow', on: 'head', at: at('brow'), art: { d: loop('-16,4! -6,-3 8,-5 20,2! 8,1 -4,3'), dye: own, ink: 2 } },
    ...arm('A'),
    { id: 'tagarm', on: 'armA', at: [4, 34], art: tag('bone', 8), hang: true, loose: 0.8 },
  ]
  const writing: Pose = { turn: { body: 9, head: 13, armA: -16, armB: -40, foreB: -58 }, show: { handA: 'write', handB: 'hold' }, lid: 0.42, look: [0.8, 0.9] }
  return {
    id: 'rival',
    name: 'The Rival in a Moustache',
    tall: rifat.tall,
    parts,
    moods: {
      curious: { turn: { whiskF: 4, whiskB: 9, armA: -12, foreA: -96, handA: 10, armB: -34, foreB: -62, handB: 0 }, show: { handA: 'write', handB: 'hold', string: 'up' } },
      tempted: { turn: { stand: 3, body: 8, whiskF: 2, whiskB: 22, armA: 4, foreA: -118, handA: 20, armB: -40, foreB: -66 }, show: { handA: 'write', handB: 'hold', jaw: 'grin', string: 'up' } },
      offended: { turn: { whiskF: 46, whiskB: -2, armA: 34, foreA: -112, handA: -44, armB: 12, foreB: -80 }, show: { handA: 'heart', handB: 'hold', jaw: 'flat', string: 'up' } },
      shocked: { turn: { whiskF: 22, whiskB: 12, armA: -8, foreA: -98, handA: -14, armB: -132, foreB: -22 }, move: { whiskF: [4, 34], whiskB: [4, 34] }, show: { handB: 'hold', string: 'low' } },
      leaving: { turn: { whiskF: 74, whiskB: 40, armA: 10, foreA: -70, armB: -60, foreB: -74 }, move: { whiskF: [-24, 34], whiskB: [-24, 34] }, show: { handA: 'write', handB: 'hold', string: 'slack' }, look: [-0.8, 0.1] },
      delighted: { turn: { whiskF: -18, whiskB: -12, jaw: 14, armA: -54, foreA: -40, handA: -10, armB: -128, foreB: -14 }, move: { whiskF: [12, -20], whiskB: [12, -20] }, show: { handA: 'open', handB: 'hold', string: 'high' } },
    },
    acts: {
      // Writes it all down, looks up, and puts back what you moved.
      own: {
        length: 2.1,
        beats: [
          ...[0, 0.13, 0.26, 0.39, 0.52].map((at, i) => ({
            at, pose: { ...writing, turn: { ...writing.turn, foreA: i % 2 ? -96 : -84, handA: i % 2 ? 22 : -2 } }, push: { taghat: i % 2 ? 160 : -160 },
          })),
          { at: 0.7, pose: { turn: { body: 2, head: -6, brow: -12, armA: -64, foreA: -86, handA: -6, armB: -8, foreB: -70 }, move: { brow: [0, -8] }, show: { handA: 'write', handB: 'hold' }, lid: 0, look: [1, 0] } },
          { at: 1.05, pose: { turn: { stand: 4, body: 14, head: 6, armA: -70, foreA: -12, handA: 0, armB: 20, foreB: -70 }, show: { handA: 'grip', handB: 'hold' }, lid: 0.3, look: [1, 0.3] } },
          { at: 1.4, hop: 6, pose: { turn: { stand: -4, body: -9, head: -4, armA: 30, foreA: -104, handA: 0, armB: 10, foreB: -70, whiskF: 34, whiskB: 10 }, show: { handA: 'fist', handB: 'hold', jaw: 'grin' }, lid: 0.4, under: 0.4, look: [0.9, 0] }, push: { body: -200, tagcoat: 500, tagarm: 500 } },
        ],
      },
    },
  }
})()

export const figures: FigureDef[] = [rival]
