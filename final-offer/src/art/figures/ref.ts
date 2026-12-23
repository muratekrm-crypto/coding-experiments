import { eyeCut, eyeParts, type Eye } from '../figure.ts'
import { armParts } from '../limbs.ts'
import { curve, limb, loop, oval, poly } from '../path.ts'
import type { Dye, FigureDef, Ink, Sheet } from '../types.ts'

// ---- Miss Just-Looking: a heron with a handbag

const looker = ((): FigureDef => {
  const skin: Dye = 'skin1'
  const hair: Dye = ['#c2452c', '#74201f']
  const coat: Dye = ['#25b0b4', '#0e6680']
  const eye: Eye = { shape: loop('-17,4! -9,-9 4,-12 18,-3! 9,8 -5,10'), at: [3, -37], lid: ['#8fd0cf', '#3f9fb0'], pupil: 7.6 }

  const head: Sheet[] = [{
    d: loop('-26,-62 0,-78 22,-70 28,-56 29,-45 42,-35 58,-23 69,-10! 58,-10 44,-13 33,-14! 37,-9 32,-4! 16,2 8,12 -10,12 -20,-6 -28,-30'),
    dye: skin,
    span: [-76, 20],
    cuts: [eyeCut(eye)],
    patches: [
      { d: oval(6, -15, 9), dye: ['#ff9aa8', '#ee7288'], ink: 0 },
      { d: loop('20,-8 27,-12 33,-14! 38,-9 32,-3! 24,-4'), dye: 'madder', ink: 1.6 },
    ],
    rows: [{ d: oval(6, -15, 6), gap: 6.2, r: 1.3 }],
    holes: [{ x: 6, y: -15, r: 1.8 }],
    lines: [
      { d: curve('52,-13 47,-18 43,-15'), w: 2 },
      { d: curve('-14,-34 -20,-37 -25,-43'), w: 2.4, taper: 'end' },
      { d: curve('-12,-40 -17,-45 -20,-52'), w: 2.2, taper: 'end' },
      { d: curve('22,-40 26,-43 27,-47'), w: 1.8, taper: 'end' },
    ],
  }]

  const jawOf = (top: string, front = '34,20 27,28 12,27'): Sheet => ({
    d: loop(`${top} ${front} -4,20 -11,8 -4,0`), dye: skin, span: [-68, 28], edge: 0.3, melt: [[-6, 9, 13], [2, 0, 9]],
    patches: [{ d: loop('24,8 34,3 42,4 41,10 34,14 27,13'), dye: 'madder', ink: 1.6 }],
  })
  const jaw = {
    flat: jawOf('6,3 22,6 37,4! 40,9 34,13'),
    smile: jawOf('5,-5! 18,5 37,5! 40,10 34,14'),
    frown: jawOf('10,11! 22,4 37,3! 41,8 34,13'),
    grin: [
      { d: loop('4,-8! 38,-4! 40,8 28,16 12,10'), dye: ['#ffffff', '#ffeccb'], ink: 2, edge: 0.2 } satisfies Sheet,
      jawOf('3,-6! 14,8 37,10! 40,15 35,18', '35,24 28,32 12,30'),
    ],
    open: [
      { d: loop('8,-6! 38,-6! 42,12! 22,18 8,8'), dye: ['#74123a', '#3a0a1c'], ink: 2 } satisfies Sheet,
      { ...jawOf('9,2! 22,13 38,11! 42,16 36,20', '36,26 28,35 12,32'), patches: [{ d: loop('24,14 34,9 43,10 42,17 35,21 27,20'), dye: 'madder', ink: 1.6 }] } satisfies Sheet,
    ],
  }

  const scalp: Sheet = {
    d: loop('30,-62! 33,-74 20,-86 -6,-90 -32,-76 -39,-46 -31,-18 -21,-5 -15,-16! -19,-34 -14,-52 2,-66 18,-68'),
    dye: hair,
    lines: [{ d: curve('24,-72 4,-78 -14,-72 -27,-50'), w: 1.8 }, { d: curve('-22,-14 -29,-32 -26,-50'), w: 1.8 }],
    rows: [{ d: curve('22,-78 -2,-83 -23,-73 -33,-48'), gap: 9, r: [1.6, 2.6, 1.6], shape: 'slit', turn: 60 }],
  }
  const bun: Sheet[] = [
    {
      d: loop('10,8 -14,12 -40,0 -54,-26 -48,-56 -20,-74 16,-72 38,-50 40,-20 28,0'),
      dye: hair,
      lines: [
        { d: curve('4,4 -22,0 -40,-20 -36,-48 -10,-62 16,-54 24,-34 10,-18 -10,-22 -12,-38'), w: 2.4, taper: 'end' },
      ],
      rows: [
        { d: curve('20,-4 31,-22 28,-48 6,-66 -20,-65 -42,-48 -47,-24 -34,-6'), gap: 10, r: [2, 3.2, 3, 2], shape: 'slit', turn: 60 },
        { d: curve('-4,-7 -26,-18 -25,-42 -4,-53 13,-42 10,-28'), gap: 9.6, r: [3, 2.4, 1.4] },
      ],
    },
    { d: limb([[-62, -58, 2.6], [40, -6, 2.6]]), dye: 'saffron', ink: 2.4 },
    { d: loop('-66,-73 -56,-66 -58,-54 -72,-51 -78,-63'), dye: 'turquoise', ink: 3, holes: [{ x: -67, y: -62, r: 3.6, shape: 'star' }] },
  ]

  const neck: Sheet[] = [
    { d: limb([[2, 8, 15], [-7, -16, 9.5], [-7, -40, 7.6], [5, -68, 11]]), dye: skin, lines: [{ d: curve('5,-6 -2,-28 1,-46'), w: 1.8 }, { d: curve('-9,-2 -13,-16 -12,-28'), w: 1.4 }] },
    ...[[-13, -1], [-7, 5], [1, 8], [9, 6], [14, 0]].map(([x, y]): Sheet => ({ d: oval(x!, y!, 5), dye: 'saffron', ink: 2.2, holes: [{ x: x! + 1, y: y! - 1, r: 1.3 }] })),
  ]

  const dress: Sheet[] = [
    {
      d: loop('-4,-104! -18,-98 -26,-76 -22,-52 -20,-40 -34,-22 -46,8 -56,40! -48,50 -38,43! -30,53 -20,46! -10,55 0,48! 10,56 20,48! 30,54 40,46! 36,10 26,-20 17,-40 24,-58 28,-78 20,-96 12,-104!'),
      dye: coat,
      lines: [
        { d: curve('10,-98 18,-70 12,-42 16,-10 22,42'), w: 2.2 },
        { d: curve('-20,-34 -22,-10 -30,18'), w: 1.8, taper: 'end' },
        { d: curve('-8,-34 -10,-8 -14,20'), w: 1.8, taper: 'end' },
      ],
      rows: [
        { d: curve('-48,34 -20,40 10,42 34,40'), gap: 10, r: 3, shape: 'diamond' },
        { d: curve('-44,23 -18,29 10,31 33,29'), gap: 7.4, r: 1.5 },
        { d: oval(-14, 4, 12), gap: 9.4, r: 2.3, shape: 'drop' },
        { d: oval(-14, 4, 4.6), gap: 4.8, r: 1 },
        { d: curve('19,-88 24,-70 20,-54'), gap: 11, r: 2.2 },
        { d: curve('19,-30 26,-4 30,20'), gap: 11, r: 2.2 },
      ],
    },
    { d: loop('-25,-47! -4,-41 20,-45! 21,-35! -4,-31 -24,-36!'), dye: 'saffron', ink: 3, rows: [{ d: curve('-20,-41 -2,-36 17,-40'), gap: 7, r: 1.5 }] },
    { d: loop('-22,-42! -44,-56 -50,-44 -44,-34! -52,-24 -44,-16 -22,-36!'), dye: 'saffron', ink: 3, lines: [{ d: curve('-24,-41 -36,-44 -42,-46'), w: 1.6 }, { d: curve('-24,-39 -34,-32 -42,-26'), w: 1.6 }] },
    { d: loop('-20,-103! -2,-112 18,-106! 32,-96 26,-84! 16,-88 10,-80! 0,-88 -8,-80! -14,-88 -26,-84! -28,-94'), dye: 'bone', ink: 3.2, rows: [{ d: curve('-22,-92 -4,-97 8,-94 24,-93'), gap: 7.5, r: 1.8, shape: 'drop' }] },
  ]

  const upper: Sheet = {
    d: loop('-10,-13 8,-14 18,-2 18,14 10,30 9,44! -8,45! -10,30 -18,14 -18,-2'), dye: coat,
    lines: [{ d: curve('-9,30 -4,22 -6,12'), w: 1.8 }, { d: curve('8,31 6,20 9,10'), w: 1.8 }],
    rows: [{ d: curve('-10,2 0,6 11,2'), gap: 7, r: 2, shape: 'drop' }],
  }
  const fore: Sheet[] = [
    { d: limb([[0, -4, 9.5], [1, 14, 9], [0, 34, 7]]), dye: coat, rows: [{ d: 'M5,4L4,26', gap: 7, r: 1.4 }] },
    { d: loop('-9,27! 9,27! 13,38! 6,36 0,40! -6,36 -13,38!'), dye: 'bone', ink: 2.6 },
  ]

  const legOf = (sock: Dye): Sheet[] => [
    { d: limb([[0, -8, 9], [2, 16, 9], [0, 38, 6.5]]), dye: sock, rows: [{ d: 'M0,12L0,34', gap: 8, r: 1.4 }] },
  ]
  const boot: Sheet = {
    d: loop('-9,-14! 8,-14! 9,0 20,8 33,10 36,18! 6,18! 0,10! -4,18! -12,18! -11,2'),
    dye: 'madder', ink: 3.6, rows: [{ d: curve('4,-9 5,0 12,8'), gap: 5.5, r: 1.2 }], lines: [{ d: curve('10,17 18,14 34,15'), w: 1.6 }],
  }
  const backwards = (s: Sheet): Sheet => ({ ...s, d: loop('9,-14! -8,-14! -9,0 -20,8 -33,10 -36,18! -6,18! 0,10! 4,18! 12,18! 11,2'), rows: [{ d: curve('-4,-9 -5,0 -12,8'), gap: 5.5, r: 1.2 }], lines: [{ d: curve('-10,17 -18,14 -34,15'), w: 1.6 }] })

  const purse = (lid: Sheet[]): Sheet[] => [
    { d: `${loop('-16,20! -18,2 -8,-7 8,-7 18,2 16,20!')}${loop('-10,20! -11,5 -5,-1 5,-1 11,5 10,20!')}`, dye: ['#ffcf4d', '#e88f12'], ink: 2.8 },
    ...lid,
    {
      d: loop('-22,18! 22,18! 31,36 27,54 14,58 -14,58 -27,54 -31,36'), dye: 'saffron',
      rows: [{ d: curve('-23,42 0,46 23,42'), gap: 8.6, r: 2.6, shape: 'diamond' }, { d: curve('-19,51 0,54 19,51'), gap: 6.4, r: 1.2 }],
      lines: [{ d: curve('-26,30 0,34 26,30'), w: 1.8 }],
    },
    { d: `${oval(-4, 16, 5)}`, dye: 'madder', ink: 2.4 }, { d: oval(5, 16, 5), dye: 'madder', ink: 2.4 },
  ]

  return {
    id: 'looker',
    name: 'Miss Just-Looking',
    tall: 300,
    parts: [
      ...armParts({ side: 'B', at: [14, -88], upper, fore, elbow: 38, wrist: 33, skin, hand: 0.46 }),
      { id: 'footB', on: 'legB', at: [0, 40], art: boot, hang: true, loose: 0.2 },
      { id: 'legB', at: [14, -58], art: legOf('rose') },
      { id: 'footA', on: 'legA', at: [0, 40], art: backwards(boot), hang: true, loose: 0.2 },
      { id: 'legA', at: [-12, -58], art: legOf('rose') },
      { id: 'body', at: [0, -76], art: dress },
      { id: 'neck', on: 'body', at: [2, -100], art: neck, z: 8.5 },
      { id: 'bun', role: 'hat', on: 'head', at: [-18, -60], art: bun, loose: 0.66 },
      ...eyeParts(eye),
      { id: 'head', on: 'neck', at: [6, -65], art: head },
      { id: 'jaw', on: 'head', at: [-5, -8], art: jaw },
      { id: 'scalp', on: 'head', at: [0, 0], art: scalp, loose: 0 },
      { id: 'brow', on: 'head', at: [5, -55], art: { d: loop('-18,6! -9,-5 5,-8 20,0! 6,-2 -7,1'), dye: ['#5a1a1e', '#360d16'], ink: 2 } },
      { id: 'earring', on: 'head', at: [-15, -12], hang: true, loose: 0.92, art: [{ d: limb([[0, 0, 1.4], [0, 8, 1.4]]), dye: 'saffron', ink: 1.4 }, { d: loop('0,5! 7,16 5,24 0,26 -5,24 -7,16'), dye: 'turquoise', ink: 2.6, holes: [{ x: 0, y: 18, r: 2.6 }] }] },
      { id: 'bag', role: 'prop', on: 'handA', at: [2, 22], hang: true, loose: 0.8, art: { shut: purse([]), open: purse([{ d: loop('-22,20! -30,-2! 24,4! 22,20!'), dye: ['#7a1f3c', '#4a1028'], ink: 3 }, { d: oval(2, 8, 11), dye: 'saffron', ink: 2.4, holes: [{ x: 2, y: 8, r: 4, shape: 'star' }] }]) } },
      ...armParts({ side: 'A', at: [-6, -86], upper, fore, elbow: 38, wrist: 33, skin, hand: 0.46 }),
    ],
    moods: {
      curious: { turn: { body: -5, neck: 12, head: -3, armA: 4, foreA: -62, handA: 20, armB: 0, foreB: -62, handB: 20 }, show: { handA: 'fist', handB: 'fist' }, lid: 0.34, look: [0.9, 0.2] },
      tempted: { turn: { body: 4, neck: 28, head: -2, armA: 2, foreA: -70, handA: 20, armB: -34, foreB: -112, handB: -20 }, show: { handA: 'fist', handB: 'cover', bag: 'open' }, lid: 0.12 },
      offended: { turn: { body: -7, neck: -10, head: -17, brow: -6, armA: 4, foreA: -104, handA: 16, armB: 14, foreB: -108, handB: 16 }, move: { brow: [0, -4] }, show: { handA: 'fist', handB: 'fist' }, lid: 0.72 },
      shocked: { turn: { body: -8, neck: 2, head: -8, armA: 28, foreA: -30, armB: -58, foreB: -112, handB: -6 }, show: { handA: 'fist', handB: 'cover' } },
      leaving: { turn: { stand: -5, body: -14, neck: 30, head: 0, armA: 14, foreA: -40, armB: -46, foreB: -46, handB: -26 }, show: { handA: 'fist', handB: 'away' }, lid: 0.46 },
      delighted: { turn: { body: -2, neck: 10, head: 9, armA: -16, foreA: -96, armB: -34, foreB: -122, handB: -30 }, show: { handA: 'fist', handB: 'open' } },
    },
    acts: {
      /** Her body is already on its way to the door. Her head has not finished looking. */
      own: {
        length: 1.6,
        beats: [
          { at: 0, pose: { turn: { stand: -7, body: -10, neck: 40, head: 3, legA: 14, legB: -16 }, lid: 0.2, look: [1, 0.3] }, push: { bag: 260 } },
          { at: 0.3, pose: { turn: { stand: -12, body: -14, neck: 54, head: 2, legA: -16, legB: 14 }, lid: 0.12, look: [1, 0.35] }, push: { bag: -220, hat: 120 } },
          { at: 0.6, pose: { turn: { stand: -16, body: -16, neck: 62, head: 0, legA: 14, legB: -16 }, lid: 0.08, look: [1, 0.4] }, push: { bag: 260 } },
          { at: 1.1, pose: { turn: { stand: -6, body: -8, neck: 14, head: -8 }, lid: 0.5, look: [0.7, 0] }, push: { neck: -260, hat: -260, earring: 300 } },
        ],
      },
    },
  }
})()

// ---- The Napper: asleep on his feet, at an angle nobody should be able to keep

const napper = ((): FigureDef => {
  const skin: Dye = 'skin4'
  const night: Dye = ['#4f5fd0', '#2a2b7c']
  const eye: Eye = { shape: loop('-20,1! -10,-14 7,-15 21,-1! 10,12 -9,13'), at: [10, -48], lid: ['#8d5236', '#6d3a29'], pupil: 8.8 }

  const stubble = (...at: [number, number][]): Ink[] => at.map(([x, y]) => ({ d: `M${x},${y}l1.6,3.4`, w: 1.7, taper: 'none' }))

  const head: Sheet[] = [
    {
      d: loop('-34,-86 -8,-104 22,-98 36,-80 35,-58 41,-45 54,-34 66,-16 66,2 56,10 46,2 43,-12! 45,-6 38,-1! 26,6 18,18 -14,20 -32,6 -42,-18 -42,-50'),
      dye: skin,
      span: [-104, 30],
      cuts: [eyeCut(eye)],
      lines: [
        { d: curve('62,2 57,-3 52,2'), w: 2.2 },
        { d: curve('-6,-33 8,-30 24,-34'), w: 2 },
        { d: curve('-2,-27 9,-25 20,-28'), w: 1.7 },
        { d: curve('35,-66 39,-61 38,-54'), w: 1.8 },
        ...stubble([-24, -4], [-16, 0], [-8, 2], [0, 1], [-20, 5], [-11, 8], [-2, 8], [-14, 14]),
      ],
    },
    { d: loop('-28,-46 -14,-52 -8,-42 -12,-28 -20,-18 -30,-24 -34,-36'), dye: skin, ink: 3.2, lines: [{ d: curve('-26,-36 -20,-45 -13,-40 -16,-30'), w: 2 }] },
    { d: loop('-36,-12! -48,-6 -50,-16! -56,-22 -46,-26! -52,-36 -40,-36! -30,-30 -28,-14'), dye: ['#d9d2d6', '#9a8e9c'], ink: 3 },
  ]
  const jawOf = (top: string, low = '34,24 22,34 2,32'): Sheet => ({
    d: loop(`${top} ${low} -14,24 -20,10 -10,-2`), dye: skin, span: [-94, 40], edge: 0.2, melt: [[-14, 10, 15], [-2, -2, 12]],
    lines: stubble([5, 15], [12, 18], [20, 19], [28, 17], [2, 22], [9, 26], [17, 27], [25, 25]),
  })
  const jaw = {
    flat: jawOf('6,0 26,4 42,2! 47,9 40,14'),
    smile: jawOf('4,-8! 20,6 42,4! 47,10 40,15'),
    frown: jawOf('12,12! 26,3 42,1! 48,8 40,14'),
    snore: [{ d: oval(38, 6, 9, 10), dye: ['#6a1430', '#330a1c'], ink: 3 } satisfies Sheet, jawOf('8,2 26,10 40,14! 46,18 40,22', '34,30 22,38 2,34')],
    grin: [{ d: loop('2,-10! 42,-4! 46,8 30,18 12,12'), dye: ['#ffffff', '#ffe8c4'], ink: 2.4, edge: 0.2 } satisfies Sheet, jawOf('1,-9! 16,10 42,12! 47,17 41,21', '36,30 24,39 2,35')],
    open: [{ d: loop('6,-8! 42,-8! 48,18! 24,24 6,10'), dye: ['#6a1430', '#330a1c'], ink: 2.6, patches: [{ d: oval(28, 18, 13, 8), dye: 'rose', ink: 1.8 }] } satisfies Sheet, jawOf('6,6! 24,20 44,16! 49,23 42,28', '38,37 24,46 2,40')],
  }

  const gown: Sheet = {
    d: loop('0,-116! -20,-108 -38,-82 -42,-44 -38,-4 -44,36 -52,62! -38,68 -24,62 -10,69 4,63 18,70 32,63 46,66! 42,32 48,4 50,-22 42,-50 28,-78 24,-104 18,-116!'),
    dye: night,
    lines: [
      { d: curve('16,-112 22,-90 36,-66'), w: 2 },
      { d: curve('-26,58 -24,30 -30,6'), w: 1.8, taper: 'end' },
      { d: curve('6,60 8,36 2,14'), w: 1.8, taper: 'end' },
      { d: curve('30,60 32,42 28,26'), w: 1.8, taper: 'end' },
    ],
    rows: [{ d: curve('-46,52 -20,56 10,56 42,53'), gap: 8, r: 1.7 }],
    holes: [
      { x: -14, y: 28, r: 11, shape: 'moon', turn: -14 }, { x: 24, y: 8, r: 8, shape: 'moon', turn: 12 }, { x: -20, y: -84, r: 7, shape: 'moon' },
      { x: 32, y: 38, r: 4, shape: 'star' }, { x: 6, y: 2, r: 3.4, shape: 'star' }, { x: -34, y: 8, r: 3, shape: 'star' }, { x: 8, y: -92, r: 3.2, shape: 'star' }, { x: 12, y: 40, r: 2.6, shape: 'star' },
      { x: 38, y: -24, r: 3, shape: 'star' }, { x: 16, y: -62, r: 3.6, shape: 'star' },
    ],
  }
  const collar: Sheet = { d: loop('-14,-112! 4,-120 24,-114! 32,-100! 18,-102 12,-92! 2,-102 -18,-96!'), dye: 'bone', ink: 3.2 }

  const upper: Sheet = { d: limb([[0, -2, 17], [-3, 20, 18], [0, 46, 15]], 'round', 'flat'), dye: night, holes: [{ x: -1, y: 20, r: 6, shape: 'moon' }, { x: 5, y: 36, r: 2.6, shape: 'star' }] }
  const fore: Sheet[] = [
    { d: limb([[0, 6, 9], [1, 26, 9.5], [0, 42, 7.5]]), dye: skin, lines: [curve('-5,26 -2,30'), curve('4,22 6,27')].map((d) => ({ d, w: 1.5 })) },
    { d: loop('-15,-10 15,-10 17,6 18,18! 10,22 0,19 -10,23 -18,18! -17,4'), dye: night, rows: [{ d: curve('-12,13 0,11 13,13'), gap: 6, r: 1.4 }] },
  ]

  const shin: Sheet = { d: limb([[0, -14, 9], [1, 6, 10], [0, 26, 7]]), dye: skin, lines: [curve('-4,2 -7,5'), curve('5,6 8,8'), curve('-4,10 -7,14'), curve('4,14 7,16')].map((d) => ({ d, w: 1.4 })) }
  const slipper: Sheet[] = [
    { d: loop('8,-4! 0,-18 -14,-24 -20,-16 -10,-8 2,2!'), dye: 'rose', ink: 3, patches: [{ d: loop('2,-6 -6,-15 -14,-18 -8,-9'), dye: 'bone', ink: 0 }] },
    { d: loop('-15,4 -8,-6 6,-9 22,-8 36,0 44,10 40,20! -16,20! -20,12'), dye: 'rose', lines: [{ d: curve('-12,5 0,8 8,-6'), w: 2 }, { d: curve('28,14 34,16 42,12'), w: 1.8 }], rows: [{ d: curve('-14,15 2,16 18,16'), gap: 6.5, r: 1.3 }], holes: [{ x: 27, y: 1, r: 2.6 }] },
    { d: oval(43, 8, 4, 3.6), dye: 'madder', ink: 2.4 },
    { d: loop('14,-4! 12,-20 0,-32 -8,-26 -2,-14 8,0!'), dye: 'rose', ink: 3, patches: [{ d: loop('10,-8 6,-20 -1,-26 0,-16'), dye: 'bone', ink: 0 }] },
  ]
  const sock: Sheet = {
    d: loop('-10,-14! 10,-14! 11,0 24,8 40,10 44,16 38,20! -10,20! -16,12 -11,2'), dye: 'bone',
    patches: [{ d: poly('-20,-12 20,-12 20,-6 -20,-6'), dye: 'madder', ink: 0 }, { d: poly('-20,0 14,0 18,6 -20,6'), dye: 'madder', ink: 0 }, { d: loop('30,4! 50,4! 50,24! 28,24! 26,14'), dye: 'madder', ink: 1.6 }],
  }

  const tip = (r0: number, r1: number, length: number, holes: Sheet['holes'] = []): Sheet => ({ d: limb([[0, 0, r0], [0, length * 0.5, (r0 + r1) / 2], [0, length, r1]]), dye: night, holes })
  const cap: Sheet[] = [
    { d: loop('-44,4! -48,-16 -48,-40 -32,-54 -10,-50 14,-36 32,-20 40,0! -2,10'), dye: night, lines: [{ d: curve('-30,-46 -20,-30 -24,-12'), w: 1.8 }], holes: [{ x: 0, y: -22, r: 7.5, shape: 'moon', turn: 20 }, { x: 20, y: -12, r: 2.8, shape: 'star' }, { x: -20, y: -18, r: 3.2, shape: 'star' }] },
    { d: loop('-48,-6! -20,2 18,2 42,-8! 48,4 44,14! 18,20 -20,20 -48,14! -52,4'), dye: 'bone', rows: [{ d: curve('-42,5 -18,11 18,11 40,4'), gap: 9, r: 2.2, shape: 'slit', turn: 14 }] },
  ]
  const bobble: Sheet = { d: loop('0,-6 9,-5 14,4! 16,13 10,18! 4,26 -4,22! -13,24 -13,15! -18,6 -10,0!'), dye: 'saffron', lines: [{ d: curve('-6,4 -2,10 -6,16'), w: 1.6 }, { d: curve('6,4 5,10 9,14'), w: 1.6 }] }

  const pillow: Sheet[] = [
    ...[[-52, -32, 220], [52, -28, 320], [-48, 34, 140], [50, 36, 40]].map(([x, y, a]): Sheet => {
      const t = (a! * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t)
      const at = (u: number, v: number) => `${x! + u * c - v * s},${y! + u * s + v * c}`
      return { d: loop(`${at(-5, -5)}! ${at(7, -4)} ${at(19, -9)}! ${at(15, 0)}! ${at(20, 8)}! ${at(7, 4)} ${at(-5, 5)}!`), dye: 'saffron', ink: 2.8 }
    }),
    {
      d: loop('-54,-34! -30,-32 0,-38 30,-32 54,-30! 50,-12 56,6 52,38! 28,34 0,40 -28,35 -50,36! -48,14 -56,-4'),
      dye: 'bone',
      patches: [-34, -12, 10, 32].map((x) => ({ d: loop(`${x - 5},-44! ${x + 5},-44! ${x + 3},0 ${x + 6},46! ${x - 4},46! ${x - 6},0`), dye: 'rose' as const, ink: 1.4 })),
      lines: [{ d: curve('-44,-24 -32,-14 -30,-6'), w: 1.8 }, { d: curve('42,26 32,18 30,10'), w: 1.8 }],
    },
  ]

  return {
    id: 'napper',
    name: 'The Napper',
    tall: 300,
    breath: [0.17, 2.6],
    parts: [
      ...armParts({ side: 'B', at: [20, -94], upper, fore, elbow: 46, wrist: 40, skin, hand: 0.52 }),
      { id: 'footB', on: 'legB', at: [0, 28], art: sock, hang: true, loose: 0.2 },
      { id: 'legB', at: [18, -48], art: shin },
      { id: 'footA', on: 'legA', at: [0, 28], art: slipper, hang: true, loose: 0.2 },
      { id: 'legA', at: [-16, -48], art: shin },
      { id: 'body', at: [0, -100], art: [gown, collar] },
      { id: 'bobble', on: 'tip3', at: [0, 46], art: bobble },
      { id: 'tip3', role: 'tipC', on: 'tip2', at: [0, 46], turn: 8, hang: true, loose: 0.9, art: tip(11, 5.5, 48, [{ x: 0, y: 16, r: 2.4, shape: 'star' }]) },
      { id: 'tip2', role: 'tipB', on: 'tip1', at: [0, 42], turn: 46, hang: true, loose: 0.88, art: tip(16, 11, 48, [{ x: 0, y: 18, r: 5, shape: 'moon' }]) },
      { id: 'tip1', role: 'tipA', on: 'cap', at: [-28, -34], turn: 104, hang: true, loose: 0.86, art: tip(21, 16, 44, [{ x: 0, y: 26, r: 3.4, shape: 'star' }]) },
      ...eyeParts(eye),
      { id: 'jaw', on: 'head', at: [-2, -8], art: jaw, z: 16.5 },
      { id: 'head', on: 'body', at: [10, -106], art: head, z: 16 },
      { id: 'cap', role: 'hat', on: 'head', at: [-4, -90], art: cap, loose: 0.3 },
      { id: 'brow', on: 'head', at: [13, -70], art: { d: loop('-20,6! -16,-3 0,-9 18,-5 24,4! 10,1 -6,2'), dye: ['#c9bfc8', '#84788c'], ink: 3, lines: [{ d: curve('-8,-1 -4,-4'), w: 1.4 }, { d: curve('4,-2 9,-4'), w: 1.4 }] } },
      { id: 'pillow', on: 'body', at: [-12, -34], turn: 78, loose: 0.4, art: pillow },
      ...armParts({ side: 'A', at: [-12, -90], upper, fore, elbow: 46, wrist: 40, skin, hand: 0.52 }),
    ],
    moods: {
      curious: { turn: { stand: 19, body: 4, head: 5, brow: 4, armA: 14, foreA: -78, handA: -10, armB: -16, foreB: -10 }, show: { jaw: 'snore', handA: 'cover' }, lid: 0.7, pupil: 0.9 },
      tempted: { turn: { stand: 21, body: 8, head: -14, armA: 6, foreA: -88, handA: -10, armB: -52, foreB: -56 }, show: { handA: 'cover', handB: 'open' }, lid: 0.46 },
      offended: { turn: { stand: 8, body: 0, head: 5, armA: 14, foreA: -84, handA: -10, armB: -58, foreB: -84 }, show: { handA: 'cover', handB: 'stop' }, lid: 0.55 },
      shocked: { turn: { stand: -9, body: -4, tipA: 70, tipB: 136, tipC: 170, armA: -30, foreA: -88, armB: -140, foreB: -20, pillow: 24 }, move: { pillow: [24, 14] } },
      leaving: { turn: { stand: -17, body: -3, head: 14, armA: 12, foreA: -56, armB: -84, foreB: -8, handB: 30 }, show: { jaw: 'snore', handA: 'cover', handB: 'away' }, lid: 0.9 },
      delighted: { turn: { stand: 15, body: 3, head: 4, armA: 0, foreA: -94, handA: -10, armB: -40, foreB: -112, handB: -20 }, show: { jaw: 'smile', handA: 'cover', handB: 'cover' }, lid: 1, under: 0.2 },
    },
    acts: {
      /** Deeper, deeper, and then he remembers that he is standing in a shop. */
      own: {
        length: 1.7,
        beats: [
          { at: 0, pose: { turn: { stand: 23, body: 7, head: 14 }, show: { jaw: 'snore' }, lid: 1 }, push: { tipA: -160 } },
          { at: 0.55, mood: 'shocked', hop: 34, pose: { turn: { stand: -8, body: -7, head: -12, armA: -40, foreA: -80, armB: -146, foreB: -14 } }, push: { hat: -420, tipA: -900, tipB: 700, pillow: 420, legA: 260, legB: -260 } },
          { at: 1.25, pose: { turn: { stand: 4, body: 0, head: 2 }, show: { jaw: 'flat' }, lid: 0.35, pupil: 0.8, look: [-0.6, 0] }, push: { head: 120 } },
        ],
      },
    },
  }
})()

export const figures: FigureDef[] = [looker, napper]
