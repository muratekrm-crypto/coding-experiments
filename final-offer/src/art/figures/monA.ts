import { placed } from '../art.ts'
import { eyeCut, eyeParts, type Eye } from '../figure.ts'
import { armParts } from '../limbs.ts'
import { curve, limb, loop, moved, oval, poly } from '../path.ts'
import type { Dye, FigureDef, Part, Sheet } from '../types.ts'

// ---- The Man on the Phone: a receiver with a husband on it

const phone = ((): FigureDef => {
  const skin: Dye = 'skin3'
  const suit: Dye = ['#4a5bc8', '#282c74']
  const hair: Dye = ['#4a2b3c', '#28131f']
  const eye: Eye = { shape: loop('-17,1! -10,-12 5,-14 18,-2! 11,10 -7,12'), at: [10, -55], lid: ['#b86f48', '#a05a3c'], pupil: 7.8 }

  const head: Sheet[] = [
    {
      d: loop('-32,-58 -28,-88 -8,-105 16,-102 31,-86 33,-68 32,-57! 42,-59 56,-54 63,-42 58,-29 45,-25 37,-29! 41,-19 38,-8 43,-3 37,4! 26,10 14,20 -16,20 -25,4 -32,-20'),
      dye: skin,
      span: [-104, 26],
      cuts: [eyeCut(eye)],
      patches: [
        { d: loop('-46,-84! -26,-84 -18,-70 -20,-54 -12,-40 -18,-24 -28,-16 -46,-14!'), dye: hair, ink: 2.4 },
        { d: oval(12, -26, 10, 8), dye: ['#e08a68', '#c96a52'], ink: 0 },
      ],
      rows: [{ d: curve('-26,-78 -26,-60 -23,-44 -26,-26'), gap: 9, r: [1.4, 2.2, 1.4], shape: 'slit', turn: 70 }],
      lines: [
        { d: curve('53,-33 47,-38 42,-33 44,-28'), w: 2.1 },
        { d: curve('-2,-39 10,-36 22,-41'), w: 2 },
        { d: curve('2,-33 11,-31 20,-34'), w: 1.7 },
        { d: curve('14,-90 22,-88 28,-82'), w: 1.7 },
        { d: curve('8,-84 18,-82 27,-76'), w: 1.7 },
        { d: curve('33,-31 26,-22 24,-12'), w: 1.8 },
      ],
    },
    { d: loop('-20,-56 -10,-60 -3,-51 -6,-38 -12,-29 -21,-30 -25,-42'), dye: skin, ink: 3.2, lines: [{ d: curve('-19,-46 -12,-53 -8,-46 -11,-38'), w: 1.8 }] },
  ]
  const jawOf = (top: string, low = '37,18 29,29 14,33 0,30'): Sheet => ({
    d: loop(`${top} ${low} -14,20 -18,8 -9,-2`), dye: skin, span: [-94, 34], edge: 0.3, melt: [[-12, 8, 15], [2, 1, 11]],
    lines: [[6, 20], [13, 24], [21, 23], [28, 18], [9, 27], [18, 28]].map(([x, y]) => ({ d: `M${x},${y}l1.4,3`, w: 1.6, taper: 'none' as const })),
  })
  const jaw = {
    flat: jawOf('10,5 24,9 40,8! 43,13 38,16'),
    smile: jawOf('6,-6! 18,8 41,7! 44,13 38,17'),
    frown: jawOf('12,18! 23,8 39,6! 44,13 38,16'),
    grin: [{ d: loop('5,-8! 43,1! 44,12 30,20 14,14'), dye: ['#ffffff', '#ffeccb'], ink: 2.2, edge: 0.2, lines: [17, 26, 35].map((x) => ({ d: `M${x},-7L${x},17`, w: 1.3 })) } satisfies Sheet, jawOf('3,-8! 16,13 41,14! 45,19 39,23', '37,30 28,39 14,41 0,34')],
    open: [{ d: loop('8,-3! 42,-1! 47,20! 26,27 9,14'), dye: ['#74123a', '#3a0a1c'], ink: 2.4, patches: [{ d: oval(28, 22, 12, 7), dye: 'rose', ink: 1.6 }] } satisfies Sheet, jawOf('8,6! 24,23 43,18! 48,25 42,30', '40,38 30,48 14,48 0,38')],
  }

  /** What is left of it: combed over while she is quiet, blown flat when she is not. */
  const strand = (bone: [number, number, number][]): Sheet => ({ d: limb(bone), dye: hair, ink: 2.4 })
  const hairs = {
    calm: [
      strand([[-18, 12, 3], [-10, -4, 2.6], [8, -10, 2.2], [26, 2, 1.2]]),
      strand([[-22, 12, 3], [-15, -13, 2.6], [6, -20, 2.2], [30, -10, 1.2]]),
      strand([[-24, 12, 3], [-24, -14, 2.6], [-6, -30, 2.2], [16, -30, 1.2]]),
    ],
    blown: [
      strand([[-20, 4, 3.4], [-2, -13, 3], [22, -20, 2.6], [50, -14, 1.4]]),
      strand([[-22, 4, 3.4], [-8, -20, 3], [14, -32, 2.6], [42, -34, 1.4]]),
      strand([[-24, 8, 3.4], [-20, -16, 3], [-4, -36, 2.6], [20, -48, 1.4]]),
    ],
  }

  const jacket: Sheet[] = [
    { d: loop('6,-118! 20,-116! 32,-96 40,-66 40,-34 32,4! -4,4!'), dye: 'bone', rows: [{ d: curve('26,-60 28,-38 26,-14'), gap: 12, r: 1.8 }] },
    {
      d: loop('-4,-116! -24,-108 -38,-88 -41,-58 -34,-30 -38,2 -46,30! -30,38 -12,32! -9,37 6,38 24,32! 28,10 22,-14 26,-42 24,-72 14,-100 6,-117!'),
      dye: suit,
      lines: [
        { d: curve('-34,-32 -22,-26 -12,-30'), w: 1.9 },
        { d: curve('-33,-24 -24,-18 -18,-20'), w: 1.7 },
        { d: curve('-14,30 -16,14 -12,0'), w: 1.9 },
        { d: curve('22,-14 12,-18 4,-14'), w: 1.8 },
      ],
      rows: [
        ...[-30, -18, -6].map((x) => ({ d: curve(`${x + 8},-98 ${x - 2},-70 ${x + 3},-34 ${x - 3},24`), gap: 11, r: 1.7, shape: 'slit' as const, turn: 90 })),
      ],
    },
    { d: loop('4,-118! 14,-110 26,-86 27,-58 20,-44! 14,-60 4,-66! 8,-74 0,-80! -4,-100'), dye: ['#5d6fdc', '#363c92'], ink: 3, rows: [{ d: curve('8,-102 18,-84 21,-62'), gap: 8, r: 1.6 }] },
    { d: loop('-26,-8! 6,-4! 4,10! -26,6!'), dye: ['#3c49ac', '#262a6c'], ink: 2.8, rows: [{ d: curve('-22,-2 -10,0 2,2'), gap: 6, r: 1.2 }] },
  ]
  /** Her shopping list. It is not finished. */
  const list: Sheet = {
    d: loop('-10,-10! 10,-8! 12,18 8,42 14,70! 4,66 -4,72 -12,66! -8,40 -13,16'), dye: 'bone', ink: 3,
    rows: [-1, 7, 15, 23, 31, 39, 47, 55].map((y, i) => ({ d: `M-6,${y}L${[5, 2, 6, 0, 4, 5, 1, 6][i]},${y + 1}`, gap: 4.2, r: 1.2 })),
  }
  const tie: Sheet[] = [
    { d: loop('-5,4! 5,4! 12,34 8,52 0,62! -9,50 -11,32'), dye: 'rose', ink: 3, rows: [{ d: 'M-1,16L-1,50', gap: 11, r: 2.6, shape: 'diamond' }] },
    { d: loop('-7,-6! 7,-6! 5,8! -5,8!'), dye: 'rose', ink: 2.8 },
  ]

  const upper: Sheet = {
    d: limb([[0, -4, 15], [2, 18, 14], [0, 46, 12.5]], 'round', 'flat'), dye: suit,
    lines: [{ d: curve('-12,36 -4,30 2,34'), w: 1.8 }, { d: curve('12,30 6,24 -2,26'), w: 1.7 }],
    rows: [{ d: curve('-5,-8 -4,14 -5,40'), gap: 11, r: 1.7, shape: 'slit', turn: 90 }, { d: curve('6,-8 7,14 5,40'), gap: 11, r: 1.7, shape: 'slit', turn: 90 }],
  }
  const fore: Sheet[] = [
    { d: limb([[0, 26, 9], [0, 46, 7]]), dye: skin },
    { d: limb([[0, 22, 11], [0, 36, 11.5]], 'flat', 'flat'), dye: 'bone', ink: 3 },
    { d: limb([[0, -3, 12], [2, 12, 12], [0, 31, 13]], 'round', 'flat'), dye: suit, rows: [{ d: curve('-9,24 0,26 10,24'), gap: 6, r: 1.4 }], lines: [{ d: curve('-10,8 -3,12 4,9'), w: 1.7 }] },
  ]

  const leg: Sheet[] = [
    { d: loop('-9,52! 8,52! 11,60 26,62 38,68 41,78! -11,78! -12,64'), dye: 'walnut', ink: 3.6, lines: [{ d: curve('9,60 16,66 26,64'), w: 1.7 }], rows: [{ d: curve('-8,73 12,73 34,74'), gap: 6.5, r: 1.1 }] },
    { d: loop('-17,-14! 17,-14! 19,10 15,34 17,60! 6,64 -4,60 -15,64! -14,36 -19,12'), dye: ['#3a439e', '#23265f'], lines: [{ d: curve('-13,54 -4,50 4,54'), w: 1.8 }, { d: curve('15,46 6,42 0,44'), w: 1.8 }, { d: curve('4,34 1,18 3,2'), w: 1.7 }] },
  ]

  const coil = (length: number): Sheet[] => {
    const pitch = 12.5, r = 9.5, count = Math.round(length / pitch)
    const strands = (from: number, front: boolean) => Array.from({ length: count }, (_, i) => {
      const y = from + i * pitch, side = front ? 1 : -1
      return limb([[-r * side, y, 2.6], [0, y + pitch * 0.25 + 1.5 * side, 3.2], [r * side, y + pitch / 2, 2.6]])
    }).join('')
    return [
      { d: strands(pitch / 2, false), dye: ['#a8345f', '#8a2850'], ink: 2.2, edge: 0.4 },
      { d: strands(0, true), dye: ['#f58fb0', '#d85a88'], ink: 2.2, edge: 0.4 },
    ]
  }
  const cordArt = coil(100)
  const cord = Array.from({ length: 9 }, (_, i): Part => ({
    id: `cord${i}`, on: i ? `cord${i - 1}` : 'phone', at: i ? [0, 100] : [-4, 98], art: cordArt, hang: true, loose: 0.86,
    role: ['cordA', 'cordB', 'cordC'][i] ?? 'cordD', turn: [22, 62, 84, 93][Math.min(i, 3)]!,
  })).reverse()

  const cup = (side: 1 | -1): Sheet[] => [
    { d: loop(`26,${42 * side}! 44,${40 * side} 48,${66 * side} 44,${92 * side} 26,${92 * side}!`), dye: 'bone', ink: 3.2, rows: [{ d: curve(`40,${48 * side} 43,${66 * side} 40,${85 * side}`), gap: 7.5, r: 2 }] },
  ]
  const receiver: Sheet[] = [
    ...cup(-1), ...cup(1),
    {
      d: loop('32,-98! 30,-68 32,-36! 14,-40 5,-26 3,0 5,26 14,40 32,36! 30,68 32,98! 6,94 -14,76 -24,42 -27,0 -24,-42 -14,-76 6,-94'),
      dye: 'rose',
      rows: [
        { d: curve('4,-84 -10,-62 -17,-34 -19,0 -17,34 -10,62 4,84'), gap: 11, r: [2, 3, 2], shape: 'drop', turn: 90 },
        { d: curve('22,-88 20,-66 22,-46'), gap: 9, r: 1.8 }, { d: curve('22,88 20,66 22,46'), gap: 9, r: 1.8 },
      ],
      lines: [{ d: curve('12,-90 7,-66 10,-42'), w: 2 }, { d: curve('12,90 7,66 10,42'), w: 2 }],
    },
  ]
  /** She does not need the telephone. */
  const voice: Sheet[] = ([[8, -34, -26], [16, 0, 0], [8, 34, 26]] as const).map(([x, y, a], i): Sheet => {
    const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180), k = i === 1 ? 1.25 : 1
    const at = (px: number, py: number) => `${x + (px * c - py * s) * k},${y + (px * s + py * c) * k}`
    return { d: poly(`${at(0, -4)} ${at(20, -10)} ${at(16, -2)} ${at(38, -5)} ${at(12, 9)} ${at(16, 2)}`), dye: 'madder', ink: 2.6 }
  })

  const kisses: Sheet[] = ([[10, -26, 0.8, -18], [32, 0, 1.15, 12], [-4, -52, 0.7, -30]] as const).map(([x, y, size, turn]) => ({
    d: moved(loop('0,-7! 7,-14 15,-8 11,4 0,14! -11,4 -15,-8 -7,-14'), { x, y, size, turn }), dye: 'madder', ink: 2.6, holes: [{ x: x - 5, y: y - 5, r: 1.8 }],
  }))

  return {
    id: 'phone',
    name: 'The Man on the Phone',
    tall: 320,
    parts: [
      ...cord,
      ...armParts({ side: 'B', at: [14, -98], upper, fore, elbow: 42, wrist: 42, skin, hand: 0.5 }),
      { id: 'legB', at: [16, -78], turn: -6, art: leg },
      { id: 'legA', at: [-14, -78], turn: 3, art: leg },
      { id: 'body', at: [0, -84], art: jacket },
      { id: 'list', on: 'body', at: [-12, 4], art: list, hang: true, loose: 0.8 },
      { id: 'tie', on: 'body', at: [18, -100], art: tie, hang: true, loose: 0.8 },
      { id: 'phone', role: 'prop', on: 'handA', at: [0, 20], art: placed(receiver, { size: 1.12 }), hang: true, loose: 0.36 },
      { id: 'voice', on: 'phone', at: [56, -74], art: { loud: voice, sweet: kisses }, show: '' },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [12, -112], art: head },
      { id: 'jaw', on: 'head', at: [-2, -6], art: jaw },
      { id: 'hair', on: 'head', at: [-4, -86], art: hairs, loose: 0.6 },
      { id: 'brow', on: 'head', at: [14, -74], art: { d: loop('-16,5! -8,-5 6,-8 20,0! 8,1 -6,2'), dye: hair, ink: 2.2 } },
      ...armParts({ side: 'A', at: [-14, -96], upper, fore, elbow: 42, wrist: 42, skin, hand: 0.5 }),
    ],
    moods: {
      curious: { turn: { stand: 3, body: 11, head: 0, armA: 62, foreA: 92, handA: 20, phone: 12, armB: -40, foreB: -50 }, show: { handA: 'grip' } },
      tempted: { turn: { stand: 5, body: 17, head: -4, armA: 40, foreA: 22, phone: -6, cordA: 64, cordB: 29, cordC: 9, armB: -58, foreB: -34 }, show: { handA: 'grip', jaw: 'grin' } },
      offended: { turn: { stand: -2, body: -2, head: -6, armA: 58, foreA: 96, handA: 20, phone: -4, armB: -74, foreB: -56, handB: -4 }, show: { handA: 'grip', handB: 'stop' }, look: [0.9, 0.1] },
      shocked: { turn: { stand: 5, body: 16, head: 12, armA: 82, foreA: 58, handA: 20, phone: 4, armB: -112, foreB: -34 }, show: { handA: 'grip', voice: 'loud', hair: 'blown' }, look: [-0.7, -0.1] },
      leaving: { turn: { stand: -13, body: -10, head: 14, legA: -8, legB: -14, brow: -26, armA: 66, foreA: 22, phone: 66, cordA: 74, cordB: 38, cordC: 14, cordD: 2, armB: -76, foreB: -14, handB: 6 }, show: { handA: 'grip', handB: 'spread', jaw: 'frown' }, lid: 0.25, look: [1, 0.2] },
      delighted: { turn: { stand: 0, body: 2, head: -8, armA: 136, foreA: 34, handA: 14, phone: 30, cordA: 12, cordB: -14, cordC: -14, armB: -70, foreB: -44 }, show: { handA: 'grip', handB: 'open', voice: 'sweet' } },
    },
    acts: {
      // She has something to add.
      own: {
        length: 1.5,
        beats: [0, 0.18, 0.36, 0.54, 0.72].map((at, i) => ({
          at, push: { phone: i % 2 ? 700 : -700, hair: 200, ...(i ? {} : { body: 160, head: 160 }) },
          pose: { turn: { stand: 6, body: 19, head: 10, armA: 84, foreA: 52, brow: -16 }, show: { voice: i % 2 ? '' : 'loud', hair: 'blown', jaw: 'frown' }, lid: 0.7, under: 0.3, look: [-0.6, 0] as const },
        })),
      },
    },
  }
})()

// ---- Mr. Half-Price: half of everything, and he would like the other half off

const half = ((): FigureDef => {
  const skin: Dye = 'skin2'
  const hair: Dye = ['#5a3350', '#2f1830']
  const back: Dye = 'saffron'
  const front: Dye = 'leaf'
  const eye: Eye = { shape: loop('-17,2! -9,-11 6,-14 19,-3! 10,10 -7,12'), at: [14, -52], lid: ['#d9925f', '#c47a4c'], pupil: 7.8 }

  const head: Sheet[] = [
    {
      d: loop('-36,-60 -32,-88 -14,-102 12,-100 29,-88 35,-66 36,-52 44,-46 58,-52! 62,-40 58,-28 40,-25! 43,-16 38,-8! 32,10 14,22 -18,22 -32,8 -38,-22'),
      dye: skin,
      span: [-102, 26],
      cuts: [eyeCut(eye)],
      patches: [
        // one half has been to the barber
        { d: loop('-50,-110! 0,-110! -4,-84 -14,-72 -12,-50 -18,-34 -14,-16 -22,2 -20,26! -50,26!'), dye: hair, ink: 2.4 },
        { d: oval(17, -20, 11, 9), dye: ['#ef7f78', '#e0606a'], ink: 0 },
      ],
      rows: [
        { d: curve('-8,-92 -24,-80 -28,-58 -29,-36 -30,-12'), gap: 9.5, r: [1.6, 2.6, 1.6], shape: 'slit', turn: 70 },
        { d: curve('-20,-8 -24,4 -22,14'), gap: 7, r: 1.4 },
      ],
      lines: [
        { d: curve('56,-34 49,-38 46,-32'), w: 2.1 },
        { d: curve('6,-34 14,-32 24,-36'), w: 1.8 },
        { d: curve('4,-86 14,-84 24,-79'), w: 1.7 },
      ],
    },
    { d: loop('-18,-54 -8,-59 1,-50 -2,-37 -8,-27 -18,-28 -23,-40'), dye: skin, ink: 3.2, lines: [{ d: curve('-16,-44 -9,-52 -4,-45 -8,-36'), w: 1.8 }] },
  ]
  const jawOf = (top: string, low = '46,14 42,28 24,34 0,32'): Sheet => ({
    d: loop(`${top} ${low} -16,22 -20,8 -9,-2`), dye: skin, span: [-94, 34], edge: 0.3, melt: [[-14, 8, 16], [2, -1, 11]],
    lines: [{ d: curve('30,24 36,26 42,22'), w: 1.7 }],
  })
  const jaw = {
    flat: jawOf('10,3 24,5 40,4! 44,9 39,12'),
    smile: jawOf('6,-8! 18,5 41,3! 45,9 40,12'),
    frown: jawOf('12,15! 23,4 39,2! 44,9 39,12'),
    grin: [{ d: loop('4,-10! 43,-6! 46,9 30,17 14,11'), dye: ['#ffffff', '#ffeccb'], ink: 2.2, edge: 0.2, lines: [14, 24, 34].map((x) => ({ d: `M${x},-9L${x},15`, w: 1.3 })) } satisfies Sheet, jawOf('3,-9! 16,10 42,10! 46,15 41,19', '48,26 44,38 24,43 0,36')],
    open: [{ d: loop('8,-10! 42,-10! 48,16! 26,23 9,10'), dye: ['#74123a', '#3a0a1c'], ink: 2.4, patches: [{ d: oval(28, 18, 13, 7), dye: 'rose', ink: 1.6 }] } satisfies Sheet, jawOf('8,2! 24,19 44,14! 49,21 43,26', '50,36 44,48 24,53 0,40')],
  }
  /** Magnificent, as far as it goes. */
  const whisker: Sheet = {
    d: loop('-14,-12! 6,-13 26,-6 44,2 58,-4 60,-18 50,-26! 66,-28 76,-14 70,6 52,18 26,16 4,10 -14,9!'), dye: hair, ink: 3,
    lines: [{ d: curve('-8,-4 14,-4 38,8 58,6'), w: 1.5 }],
    rows: [{ d: curve('-6,3 14,5 34,12'), gap: 8, r: [1.5, 2.2, 1.4], shape: 'slit', turn: 80 }],
  }
  const hat: Sheet[] = [
    { d: loop('0,-100! 16,-99! 11,-91! 20,-84! 12,-75! 19,-67! 11,-58! 19,-50! 11,-41! 18,-33! 10,-24! 17,-16! 10,-8! 16,0! 9,9! 0,12! 0,-40'), dye: ['#a3203f', '#6a0f2c'], ink: 3.4, rows: [{ d: 'M8.5,-93L8,3', gap: 16.4, r: 1.5 }] },
    {
      d: loop('5,-104! 4,12! -26,17 -58,14 -78,-4! -66,0 -53,-7! -54,-44 -64,-92! -34,-103'), dye: back,
      patches: [{ d: loop('-70,-31! -26,-21 10,-23! 10,-4! -26,-1 -70,-10!'), dye: front, ink: 2.4 }],
      rows: [
        { d: curve('-48,-18 -26,-11 0,-13'), gap: 10, r: 2.6, shape: 'diamond' },
        { d: curve('-57,-86 -32,-95 -1,-97'), gap: 8, r: 1.7 },
        { d: curve('1,-82 -18,-74 -26,-58 -18,-42 1,-34'), gap: 11, r: 3, shape: 'drop' },
        { d: curve('1,-69 -8,-65 -12,-58 -8,-51 1,-47'), gap: 7, r: 1.6 },
      ],
      lines: [{ d: curve('-50,-80 -46,-60 -48,-44'), w: 1.8 }],
    },
  ]

  const coat: Sheet[] = [
    // trousers behind the short half of the coat
    { d: loop('-30,-16! 44,-14! 44,6 34,20! -26,20!'), dye: ['#d98a1a', '#a85a10'], ink: 3.4 },
    {
      d: loop('0,-116! 16,-114 32,-98 50,-70 56,-40 50,-8! 26,-2 -2,-4! -8,-60'), dye: front,
      lines: [{ d: curve('48,-32 38,-26 30,-28'), w: 1.8 }, { d: curve('46,-24 38,-20 33,-21'), w: 1.6 }],
      rows: [{ d: curve('4,-12 26,-10 46,-15'), gap: 8, r: 1.8 }, { d: curve('24,-94 38,-66 42,-40'), gap: 12, r: 2.6, shape: 'round' }],
    },
    {
      d: loop('2,-118! -20,-112 -38,-92 -44,-62 -42,-30 -44,4 -56,40 -60,54! -44,60 -30,52! -16,62 0,54! 4,10 2,-30 6,-74!'), dye: back,
      rows: [
        { d: curve('-52,44 -30,43 -4,46'), gap: 8, r: 1.8 },
        // half a pattern, where the coat was cut
        ...[-46, -2].flatMap((y) => [
          { d: curve(`-4,${y - 23} -20,${y - 16} -27,${y} -20,${y + 16} -4,${y + 23}`), gap: 11.4, r: 3.2, shape: 'drop' as const },
          { d: curve(`-4,${y - 11} -12,${y - 7} -15,${y} -12,${y + 7} -4,${y + 11}`), gap: 7.4, r: 1.7 },
        ]),
      ],
      lines: [{ d: curve('-30,48 -30,30 -26,20'), w: 1.9 }, { d: curve('-42,-28 -32,-24 -24,-27'), w: 1.8 }],
    },
    // the seam, sewn by somebody who was only paid for half
    { d: loop('-3,-117! 8,-116! 9,-74 6,-30 8,54! -3,56! -2,-30 0,-76'), dye: 'bone', ink: 2.8, rows: [{ d: curve('3,-108 4,-74 2,-30 3,48'), gap: 9, r: 2, shape: 'slit', turn: 90 }] },
    { d: loop('-24,-114! -4,-122 22,-117! 30,-104! 14,-108 4,-98! -8,-108 -22,-102!'), dye: 'bone', ink: 3.2 },
  ]

  const upperOf = (dye: Dye): Sheet => ({
    d: limb([[0, -4, 16], [1, 18, 15], [0, 46, 12.5]], 'round', 'flat'), dye,
    lines: [{ d: curve('-12,34 -4,28 3,32'), w: 1.8 }, { d: curve('12,28 6,22 0,24'), w: 1.6 }], rows: [{ d: curve('-10,4 0,9 11,4'), gap: 7, r: 1.8, shape: 'drop' }],
  })
  const foreOf = (dye: Dye): Sheet[] => [
    { d: limb([[0, 24, 9], [0, 46, 7]]), dye: skin },
    { d: limb([[0, 20, 11.5], [0, 36, 12]], 'flat', 'flat'), dye: 'bone', ink: 3 },
    { d: limb([[0, -3, 12.5], [2, 12, 12.5], [0, 30, 14]], 'round', 'flat'), dye, rows: [{ d: curve('-10,23 0,25 11,23'), gap: 6.4, r: 1.6 }] },
  ]

  const shoe = (dye: Dye): Sheet => ({
    d: loop('-11,58! 9,58! 14,66 28,67 41,73 44,82! 6,82! 4,78! -2,82! -13,82! -14,70'), dye, ink: 3.6,
    lines: [{ d: curve('10,64 18,72 30,70'), w: 1.7 }], rows: [{ d: curve('12,76 26,76 38,78'), gap: 6, r: 1.2 }],
  })
  const longLeg: Sheet[] = [
    shoe('walnut'),
    { d: loop('-18,-14! 18,-14! 18,16 14,42 17,66! 0,69 -17,66! -15,36 -20,10'), dye: ['#3d8f49', '#1c6238'], lines: [{ d: curve('-12,60 -4,54 4,58'), w: 1.8 }, { d: curve('6,36 2,18 4,2'), w: 1.7 }] },
  ]
  /** The leg that does the work: trouser to the knee, one sock, one garter. */
  const shortLeg: Sheet[] = [
    { d: limb([[0, 10, 11], [1, 32, 11.5], [0, 64, 8]]), dye: 'bone', patches: [34, 46, 58].map((y) => ({ d: poly(`-20,${y} 20,${y} 20,${y + 6} -20,${y + 6}`), dye: 'madder' as const, ink: 0 })) },
    shoe('madder'),
    { d: loop('-19,-14! 19,-14! 21,4 20,24! 11,19 6,27! 0,20 -7,27! -12,19 -20,24! -21,4'), dye: ['#d98a1a', '#b05f10'], rows: [{ d: curve('-15,12 0,13 15,12'), gap: 7.5, r: 1.8 }], lines: [{ d: curve('4,6 2,-2 4,-8'), w: 1.7 }] },
  ]

  /** Cut off well above the ground, which has not been pointed out to him. */
  const stick: Sheet[] = [
    { d: `${limb([[0, -14, 5], [0, 14, 5], [0, 44, 5]], 'round', 'flat')}`, dye: 'walnut', rows: [{ d: 'M0,10L0,36', gap: 9, r: 1.5 }] },
    { d: limb([[0, -6, 5.4], [1, -22, 5.6], [-10, -31, 5.6], [-21, -24, 5.2]]), dye: 'walnut' },
    { d: poly('-7,41 7,41 5,46 1,44 -2,48 -6,45'), dye: 'bone', ink: 2.4 },
    { d: loop('-7,-10! 7,-10! 7,0! -7,0!'), dye: 'saffron', ink: 2.6 },
  ]
  const halfCoin: Sheet = { d: 'M-10,-50A29,29 0 0 1 -10,8Z', dye: ['#ffc83a', '#e58a10'], rows: [{ d: 'M-6,-42A21,21 0 0 1 -6,0', gap: 7.6, r: 1.8 }], holes: [{ x: -1, y: -21, r: 6, shape: 'diamond' }] }

  return {
    id: 'half',
    name: 'Mr. Half-Price',
    tall: 330,
    parts: [
      { id: 'coin', on: 'handB', at: [-1, 42], art: { cut: halfCoin }, show: '', hang: true, loose: 0.3 },
      ...armParts({ side: 'B', at: [22, -96], upper: upperOf(front), fore: foreOf(front), elbow: 42, wrist: 42, skin, hand: 0.5 }),
      { id: 'legB', at: [18, -82], turn: -5, art: shortLeg },
      { id: 'legA', at: [-14, -82], turn: 3, art: longLeg },
      { id: 'body', at: [0, -88], art: coat },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [6, -116], art: head },
      { id: 'jaw', on: 'head', at: [-2, -6], art: jaw },
      { id: 'whisker', on: 'head', at: [46, -16], art: whisker, loose: 0.7 },
      { id: 'brow', on: 'head', at: [18, -76], art: { d: loop('-10,-7! 4,-9 22,-1! 8,1 -10,4!'), dye: hair, ink: 2.4 } },
      { id: 'hat', on: 'head', at: [-8, -92], turn: -4, art: hat, loose: 0.5 },
      { id: 'stick', role: 'prop', on: 'handA', at: [0, 20], art: stick, hang: true, loose: 0.4 },
      ...armParts({ side: 'A', at: [-14, -98], upper: upperOf(back), fore: foreOf(back), elbow: 42, wrist: 42, skin, hand: 0.5 }),
    ],
    moods: {
      curious: { turn: { stand: 4, body: 8, head: 0, armA: -36, foreA: -46, stick: -4, armB: -62, foreB: -58 }, show: { handA: 'grip', handB: 'pinch' } },
      tempted: { turn: { stand: 4, body: 14, head: -4, whisker: -16, armA: -10, foreA: -34, stick: 10, armB: -72, foreB: -20, handB: 10 }, show: { handA: 'grip', handB: 'pinch', coin: 'cut', jaw: 'smile' } },
      offended: { turn: { stand: -3, body: -7, head: -8, whisker: 34, armA: -44, foreA: -44, stick: -106, armB: 24, foreB: -96 }, show: { handA: 'grip', handB: 'fist' } },
      shocked: { turn: { stand: -5, body: -9, head: -2, hat: -26, whisker: -46, armA: 58, foreA: -26, stick: 48, armB: -108, foreB: -46 }, move: { hat: [-8, -30], stick: [6, 34] }, show: { handA: 'spread' } },
      leaving: { turn: { stand: -8, body: -8, head: 10, brow: -10, whisker: 22, legB: -16, armA: 40, foreA: -12, stick: 34, armB: -72, foreB: -46 }, show: { handA: 'grip', handB: 'cover' } },
      delighted: { turn: { stand: 0, body: -3, head: -8, hat: -10, whisker: -34, armA: 40, foreA: -118, stick: -76, armB: -104, foreB: -28, handB: 14 }, show: { handA: 'grip', handB: 'pinch', coin: 'cut' } },
    },
    acts: {
      // One leg walks, the other comes along.
      own: {
        length: 1.3,
        beats: [
          { at: 0, hop: 5, pose: { turn: { stand: -3, legB: -38, stick: 26 } }, push: { hat: 120 } },
          { at: 0.3, hop: 5, pose: { turn: { stand: 4, body: 11, legA: 12, stick: -8 } }, push: { whisker: 260, hat: -160 } },
          { at: 0.62, hop: 5, pose: { turn: { stand: -3, legB: -38, stick: 26 } }, push: { hat: 120 } },
          { at: 0.92, hop: 5, pose: { turn: { stand: 4, body: 11, legA: 12, stick: -8 } }, push: { whisker: 260, hat: -160 } },
        ],
      },
    },
  }
})()

// ---- The Contrarian: his feet are leaving, his face is arguing, his hat is on correctly, thank you

const contra = ((): FigureDef => {
  const skin: Dye = 'skin5'
  const coat: Dye = 'violet'
  const cloth: Dye = ['#5a3796', '#331f66']
  const hair: Dye = ['#e9dfe6', '#a897b4']
  const eye: Eye = { shape: loop('-16,3! -10,-10 4,-14 18,-5! 11,9 -5,12'), at: [12, -54], lid: ['#6f3c28', '#5a2d20'], pupil: 7.6 }

  const head: Sheet[] = [
    {
      d: loop('-34,-58 -30,-86 -10,-100 14,-98 32,-84 35,-66 36,-54 48,-50 66,-54! 66,-44 54,-32 38,-29! 44,-18 40,-8! 34,8 18,20 -14,20 -26,6 -36,-22'),
      dye: skin,
      span: [-100, 26],
      cuts: [eyeCut(eye)],
      patches: [{ d: oval(14, -22, 10, 8), dye: ['#a9503f', '#8a3c34'], ink: 0 }],
      lines: [
        { d: curve('55,-38 49,-41 45,-36'), w: 2.1 },
        { d: curve('0,-38 10,-35 22,-39'), w: 1.8 },
        { d: curve('32,-28 25,-18 25,-8'), w: 1.8 },
        { d: curve('36,-70 41,-66 40,-60'), w: 1.8 },
        { d: curve('10,-86 20,-84 28,-78'), w: 1.6 },
      ],
    },
    { d: loop('-38,-24! -50,-22 -48,-34! -60,-40 -48,-46! -58,-58 -44,-60! -46,-74 -32,-70! -22,-62 -20,-48 -22,-34 -28,-20!'), dye: hair, ink: 3 },
    { d: loop('-22,-54 -12,-59 -4,-50 -7,-37 -13,-28 -22,-29 -27,-41'), dye: skin, ink: 3.2, lines: [{ d: curve('-20,-44 -13,-52 -8,-45 -12,-36'), w: 1.8 }] },
  ]
  /** The beard is well kept and points at whoever is wrong. */
  const jawOf = (top: string, dy = 0): Sheet[] => [
    { d: loop(`${top} 41,${16 + dy} 32,${26 + dy} 4,${26 + dy} -14,18 -18,8 -9,-2`), dye: skin, span: [-94, 34], edge: 0.3, melt: [[-12, 8, 15], [2, -1, 11]] },
    {
      d: loop(`-20,4! -8,14 10,${23 + dy} 28,${21 + dy} 41,${13 + dy}! 50,${19 + dy} 61,${14 + dy} 72,${-6 + dy}! 78,${14 + dy} 67,${33 + dy} 46,${43 + dy} 22,${41 + dy} 0,33 -18,22`), dye: hair, ink: 3,
      lines: [{ d: curve(`18,${30 + dy} 44,${31 + dy} 62,${22 + dy} 70,${8 + dy}`), w: 1.6 }, { d: curve('-12,14 -2,24 12,30'), w: 1.5 }],
      rows: [{ d: curve(`6,${33 + dy} 26,${36 + dy} 46,${36 + dy}`), gap: 8, r: 1.8, shape: 'slit', turn: 70 }],
    },
  ]
  const jaw = {
    flat: jawOf('10,5 26,4 40,1! 45,7 41,11'),
    smile: jawOf('6,-8! 20,5 41,-1! 46,5 42,10'),
    frown: jawOf('12,18! 23,9 39,5! 44,11 41,14'),
    grin: [{ d: loop('4,-10! 43,-8! 47,8 30,16 14,10'), dye: ['#ffffff', '#ffeccb'], ink: 2.2, edge: 0.2, lines: [15, 25, 35].map((x) => ({ d: `M${x},-9L${x},14`, w: 1.3 })) } satisfies Sheet, ...jawOf('3,-9! 16,9 43,7! 48,12 43,16', 7)],
    open: [{ d: loop('8,-10! 42,-10! 48,16! 26,24 9,10'), dye: ['#74123a', '#3a0a1c'], ink: 2.4, patches: [{ d: oval(28, 18, 13, 7), dye: 'rose', ink: 1.6 }] } satisfies Sheet, ...jawOf('8,3! 24,20 45,13! 50,19 45,24', 16)],
  }

  /** The right way up is a matter of opinion. The label can be read by everybody. */
  const hat: Sheet[] = [
    { d: loop('-62,-72! -34,-84 0,-88 34,-84 62,-72! 34,-60 -34,-60'), dye: ['#54307c', '#2c1650'], ink: 3.4, rows: [{ d: curve('-44,-74 0,-81 44,-74'), gap: 9, r: 1.7 }] },
    {
      d: loop('-46,-66! -42,-40 -36,-12 -14,8 14,8 36,-12 42,-40 46,-66! 0,-56'), dye: coat,
      patches: [{ d: loop('-60,-70! 0,-59 60,-70! 60,-44! 0,-34 -60,-44!'), dye: 'rose', ink: 2.4 }],
      rows: [{ d: curve('-42,-52 0,-42 42,-52'), gap: 10, r: 2.6, shape: 'diamond' }, { d: curve('-31,-10 0,0 31,-10'), gap: 9, r: 1.8 }],
      lines: [{ d: curve('-30,-34 -26,-20 -28,-14'), w: 1.8 }],
      holes: [{ x: 0, y: -20, r: 5, shape: 'star' }],
    },
    { d: loop('-62,-74! -80,-68 -88,-54 -78,-50! -62,-58 -34,-60 0,-55 34,-60 62,-58 78,-50! 88,-54 80,-68 62,-74! 34,-66 0,-62 -34,-66'), dye: coat, ink: 3.6 },
  ]
  const feather: Sheet = {
    d: loop('-4,-6! 8,-4 20,10 24,30 18,50 8,64! 8,54 0,50! 2,42 -6,36! -2,28 -8,20! -4,10 -8,2!'), dye: 'rose', ink: 3,
    lines: [{ d: curve('0,0 12,18 14,38 9,58'), w: 1.8 }], rows: [{ d: curve('6,8 14,22 17,38'), gap: 8, r: 1.6, shape: 'slit', turn: 20 }],
  }

  const body: Sheet[] = [
    // waistcoat and belly face the way out
    { d: loop('4,-114! -20,-110 -42,-92 -54,-66 -58,-40 -52,-12 -40,8! 0,10!'), dye: 'rose', rows: [{ d: curve('-36,-90 -48,-66 -51,-40 -46,-14'), gap: 15, r: 2.8 }], lines: [{ d: curve('-52,-30 -42,-24 -34,-26'), w: 1.8 }] },
    {
      d: loop('8,-116! 24,-106 34,-86 34,-58 28,-34 34,-8 48,20 60,48! 62,60 48,56! 42,66 28,58! 14,62 4,50! 0,24 -14,10 -32,8! -26,-14 -28,-44 -38,-66! -24,-92 -8,-114!'), dye: coat,
      lines: [
        { d: curve('26,-30 20,-6 28,30 36,56'), w: 2 },
        { d: curve('12,-22 6,4 12,46'), w: 1.8, taper: 'end' },
        { d: curve('-26,-40 -14,-34 -6,-38'), w: 1.7 },
      ],
      rows: [
        { d: curve('10,48 30,48 52,46'), gap: 8, r: 1.8 },
        { d: curve('-24,2 -18,-14 -20,-42 -29,-64'), gap: 8.6, r: 1.8 },
        { d: curve('18,-4 24,16 34,38'), gap: 11, r: 3, shape: 'drop' },
      ],
    },
    // half-belt and two buttons: this is what a back looks like
    { d: loop('30,-34! 8,-28 2,-22 8,-14 32,-16!'), dye: 'rose', ink: 2.8, holes: [{ x: 12, y: -21, r: 3 }, { x: 24, y: -23, r: 3 }] },
    { d: loop('-20,-110! 0,-120 20,-116! 28,-102! 6,-104 -8,-98 -26,-92!'), dye: 'bone', ink: 3.2 },
    // bow tie
    { d: loop('-24,-104! -44,-114 -50,-98! -46,-86 -24,-98! -16,-88 -10,-92! -12,-106 -20,-110!'), dye: 'saffron', ink: 2.8, holes: [{ x: -38, y: -101, r: 2 }] },
  ]

  const upper: Sheet = {
    d: limb([[0, -4, 16], [-1, 18, 15], [0, 46, 13]], 'round', 'flat'), dye: coat,
    lines: [{ d: curve('-12,34 -4,28 3,32'), w: 1.8 }, { d: curve('12,28 6,22 0,24'), w: 1.6 }], rows: [{ d: curve('-10,4 0,9 11,4'), gap: 7, r: 1.8, shape: 'drop' }],
  }
  const fore: Sheet[] = [
    { d: limb([[0, 26, 9], [0, 46, 7]]), dye: skin },
    { d: limb([[0, 22, 11.5], [0, 37, 12.5]], 'flat', 'flat'), dye: 'bone', ink: 3 },
    { d: limb([[0, -3, 13], [-2, 12, 13], [0, 31, 14]], 'round', 'flat'), dye: coat, patches: [{ d: poly('-20,20 20,20 20,40 -20,40'), dye: 'rose', ink: 2 }], rows: [{ d: curve('-10,26 0,28 11,26'), gap: 6.4, r: 1.6 }] },
  ]
  /** Toes to the door. */
  const leg: Sheet[] = [
    { d: loop('-18,-14! 18,-14! 20,14 16,40 18,62! 0,66 -16,62! -13,38 -19,12'), dye: cloth, lines: [{ d: curve('12,56 4,50 -4,54'), w: 1.8 }, { d: curve('-6,34 -2,18 -4,2'), w: 1.7 }] },
    {
      d: loop('14,54! -10,54! -16,64 -34,66 -56,62 -68,46! -76,58 -72,74 -58,80! 6,80! 8,75! 16,80! 18,66'), dye: 'ink', ink: 3.6,
      patches: [{ d: loop('30,48! -14,48! -10,64 4,72 30,72!'), dye: 'bone', ink: 2 }],
      rows: [{ d: curve('-16,72 -40,73 -62,68'), gap: 7, r: 1.4 }], holes: [{ x: 2, y: 60, r: 1.8 }, { x: 4, y: 67, r: 1.8 }],
    },
  ]

  /** Arms folded, only on the wrong side of him. */
  const folded = { armA: 23, foreA: -107, handA: -6, armB: -58, foreB: -206, handB: 0 }

  return {
    id: 'contra',
    name: 'The Contrarian',
    tall: 320,
    parts: [
      // The far hand lies on the near arm.
      ...armParts({ side: 'B', at: [14, -96], upper, fore, elbow: 42, wrist: 42, skin, hand: 0.5 }).map((part) => (part.id === 'handB' ? { ...part, z: 99 } : part)),
      { id: 'legB', at: [16, -80], turn: 6, art: leg },
      { id: 'legA', at: [-12, -80], turn: -2, art: leg },
      { id: 'body', at: [0, -84], art: body },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [4, -112], art: head },
      { id: 'jaw', on: 'head', at: [-2, -6], art: jaw },
      { id: 'brow', on: 'head', at: [15, -74], art: { d: loop('-17,4! -10,-6 6,-9 22,-4! 14,1 -2,3'), dye: hair, ink: 2.4 } },
      { id: 'feather', on: 'hat', at: [-42, -50], art: placed(feather, { flip: true }), loose: 0.8 },
      { id: 'hat', on: 'head', at: [0, -100], art: hat, loose: 0.8 },
      ...armParts({ side: 'A', at: [4, -94], upper, fore, elbow: 42, wrist: 42, skin, hand: 0.5 }),
    ],
    moods: {
      curious: { turn: { stand: 2, body: 2, head: 4, hat: 6, ...folded }, show: { handA: 'grip', handB: 'fist' } },
      tempted: { turn: { stand: 7, body: 10, head: -6, hat: 14, armA: 18, foreA: -126, handA: -6, armB: -66, foreB: -20 }, show: { handA: 'grip', handB: 'open' } },
      offended: { turn: { stand: -5, body: -6, head: -16, hat: -8, ...folded }, show: { handA: 'grip', handB: 'fist' }, look: [0.8, 0.1] },
      shocked: { turn: { stand: 4, body: 6, head: -14, hat: 24, armA: 42, foreA: -30, armB: -134, foreB: -24 }, move: { hat: [4, -34] } },
      leaving: { turn: { stand: -9, body: -8, head: 8, hat: -10, legA: 22, legB: -20, armA: 34, foreA: 24, armB: -78, foreB: -16 }, show: { handA: 'fist', handB: 'point' } },
      // For once everything is the right way up. He has not noticed.
      delighted: { turn: { stand: 0, body: 3, head: -8, hat: 176, armA: 36, foreA: -128, armB: -110, foreB: -34 }, move: { hat: [2, -72] }, show: { handA: 'heart', handB: 'spread' } },
    },
    acts: {
      // The feet have an appointment elsewhere. The face stays.
      own: {
        length: 1.4,
        beats: [0, 0.32, 0.64, 0.96].map((at, i) => ({
          at, hop: 9, push: { hat: i % 2 ? 260 : -260 },
          pose: { turn: { stand: i % 2 ? -6 : 3, body: -5, head: i % 2 ? 11 : 2, legA: i % 2 ? 26 : -20, legB: i % 2 ? -20 : 26 }, look: [1, 0] as const },
        })),
      },
    },
  }
})()

// ---- The Critic: two stars, one eye, no hat (there was one; it was derivative)

const critic = ((): FigureDef => {
  const skin: Dye = 'skin4'
  const coat: Dye = ['#4d2b4a', '#27101f']
  const hair: Dye = ['#3a1a33', '#1f0c1a']
  const eye: Eye = { shape: loop('-15,2! -7,-8 5,-10 16,-2! 8,8 -6,9'), at: [12, -56], lid: ['#8d5236', '#6d3a29'], pupil: 6.4 }
  /** The same eye, reviewed. */
  const large: Eye = { shape: loop('-29,2! -14,-13 8,-15 30,-3! 14,10 -10,12'), at: [0, -98], lid: ['#a4623c', '#8a4f33'], pupil: 14, on: 'glass', mark: '2' }

  const head: Sheet[] = [
    // hair swept back with great conviction
    { d: loop('32,-90! 16,-106 -10,-106 -30,-92 -38,-66 -40,-38 -52,-20 -68,-18! -58,-4 -38,-2 -22,-14 -16,-28! -20,-60 -4,-80'), dye: hair, lines: [{ d: curve('20,-96 -8,-96 -26,-78 -30,-44 -44,-14'), w: 1.8, colour: '#efc98d' }, { d: curve('6,-88 -14,-76 -23,-52 -26,-28'), w: 1.8, colour: '#efc98d' }] },
    {
      d: loop('-24,-60 -14,-84 8,-94 28,-90! 33,-76 34,-64 44,-56 58,-56 73,-64! 83,-59 80,-46 68,-34 54,-27 38,-23! 40,-17 35,-9! 28,14 14,26 -12,22 -20,6 -26,-24'),
      dye: skin,
      span: [-94, 28],
      cuts: [eyeCut(eye)],
      patches: [{ d: oval(16, -24, 8, 7), dye: ['#c4614c', '#a84c40'], ink: 0 }],
      lines: [
        { d: curve('68,-43 61,-47 56,-40'), w: 2.1 },
        { d: curve('2,-41 11,-39 22,-43'), w: 1.7 },
        { d: curve('34,-24 28,-16 29,-8'), w: 1.7 },
        { d: curve('14,-80 22,-79 29,-75'), w: 1.6 },
      ],
    },
    { d: loop('-16,-54 -7,-58 0,-50 -3,-38 -9,-29 -17,-30 -21,-42'), dye: skin, ink: 3.2, lines: [{ d: curve('-14,-44 -8,-51 -4,-45 -7,-37'), w: 1.8 }] },
  ]
  /** With a small beard, sharpened daily. */
  const jawOf = (top: string, dy = 0): Sheet[] => [
    { d: loop(`${top} 40,${17 + dy} 33,${28 + dy} 16,${31 + dy} 0,26 -12,18 -14,6 -6,-2`), dye: skin, span: [-94, 34], edge: 0.3, melt: [[-8, 8, 13], [4, 0, 10]] },
    { d: loop(`17,${20 + dy}! 28,${15 + dy} 37,${17 + dy}! 44,${30 + dy} 58,${44 + dy}! 40,${44 + dy} 24,${34 + dy}`), dye: hair, ink: 2.6, lines: [{ d: curve(`30,${22 + dy} 38,${34 + dy} 48,${40 + dy}`), w: 1.6, colour: '#efc98d' }] },
  ]
  const jaw = {
    flat: jawOf('14,6 26,6 36,2! 40,7 35,10'),
    smile: jawOf('10,-4! 22,5 37,1! 41,7 36,10'),
    frown: jawOf('12,14! 24,4 35,1! 40,7 35,10'),
    grin: [{ d: loop('8,-6! 38,-3! 41,9 28,15 16,9'), dye: ['#ffffff', '#ffeccb'], ink: 2.2, edge: 0.2, lines: [17, 25, 33].map((x) => ({ d: `M${x},-5L${x},13`, w: 1.3 })) } satisfies Sheet, ...jawOf('7,-5! 19,9 38,8! 42,13 37,16', 6)],
    open: [{ d: loop('12,-8! 37,-8! 42,16! 26,22 12,10'), dye: ['#74123a', '#3a0a1c'], ink: 2.4, patches: [{ d: oval(27, 17, 10, 6), dye: 'rose', ink: 1.6 }] } satisfies Sheet, ...jawOf('12,4! 25,19 39,14! 44,20 38,24', 15)],
  }

  const body: Sheet[] = [
    {
      d: loop('-4,-132! -18,-122 -24,-98 -22,-50 -22,20 -28,72! -18,79 -6,72! 4,81 15,74 27,77! 24,24 20,-30 23,-80 19,-118 10,-132!'), dye: coat,
      patches: [{ d: loop('10,-140! 40,-140! 40,-40! 22,-50 12,-90'), dye: 'bone', ink: 2.4 }],
      rows: [
        ...[-14, -2].map((x) => ({ d: curve(`${x},-112 ${x - 1},-50 ${x + 1},10 ${x - 3},64`), gap: 15, r: 2, shape: 'slit' as const, turn: 90 })),
        { d: curve('14,-34 16,10 19,62'), gap: 15, r: 3 },
      ],
      lines: [{ d: curve('12,-52 6,-20 8,30 11,72'), w: 2, colour: '#b98a78' }, { d: curve('-20,-30 -12,-25 -5,-28'), w: 1.8, colour: '#b98a78' }],
    },
  ]
  const wool: Dye = ['#e03a52', '#9c1639']
  const stripes = (from: number, to: number) => [{ d: `M-14,${from}L14,${from + 3}`, gap: 6, r: 1.6 }, { d: `M-14,${to}L14,${to + 3}`, gap: 6, r: 1.6 }]
  const scarfTop: Sheet = { d: limb([[0, -6, 13], [1, 22, 13], [0, 56, 13.5]], 'round', 'flat'), dye: wool, rows: stripes(14, 36), lines: [{ d: curve('-6,-4 -4,10 -7,24'), w: 1.7 }] }
  const scarfEnd: Sheet[] = [
    ...[-9, -3, 3, 9].map((x): Sheet => ({ d: limb([[x, 50, 2.6], [x * 1.25, 62, 2.4]]), dye: 'bone', ink: 2.2 })),
    { d: limb([[0, -6, 13], [-1, 24, 14.5], [0, 54, 15.5]], 'round', 'flat'), dye: wool, rows: [...stripes(12, 38), { d: 'M-10,25L10,26', gap: 10, r: 3.4, shape: 'star' }], lines: [{ d: curve('5,2 7,14 4,22'), w: 1.7 }] },
  ]
  const scarfWrap: Sheet[] = [
    { d: loop('-28,-8! -14,-24 10,-26 28,-14 32,2 20,16 -4,20 -24,14 -32,4'), dye: wool, lines: [{ d: curve('-28,2 -6,8 14,2 28,-8'), w: 2 }, { d: curve('-22,-10 -2,-8 18,-18'), w: 1.8 }], rows: [{ d: curve('-24,8 0,14 24,4'), gap: 8, r: 1.8 }, { d: curve('-18,-3 2,0 24,-11'), gap: 8, r: 1.8 }] },
  ]

  const upper: Sheet = {
    d: limb([[0, -4, 12], [0, 20, 11], [0, 52, 10]], 'round', 'flat'), dye: coat,
    rows: [{ d: curve('0,8 -1,28 0,46'), gap: 11, r: 1.8, shape: 'slit', turn: 90 }], lines: [{ d: curve('-9,40 -2,34 3,38'), w: 1.7, colour: '#b98a78' }],
  }
  const fore: Sheet[] = [
    { d: limb([[0, 30, 7.4], [0, 52, 6]]), dye: skin },
    { d: limb([[0, 26, 9.5], [0, 42, 11]], 'flat', 'flat'), dye: 'bone', ink: 3, holes: [{ x: 3, y: 38, r: 1.6 }] },
    { d: limb([[0, -3, 10], [1, 14, 10], [0, 35, 11]], 'round', 'flat'), dye: coat, rows: [{ d: curve('-8,28 0,30 8,28'), gap: 6, r: 1.4 }] },
  ]
  const leg: Sheet[] = [
    { d: limb([[0, -12, 11], [0, 20, 10], [0, 50, 8.5]], 'round', 'flat'), dye: ['#efd6b0', '#d8b080'], rows: [{ d: 'M0,20L0,46', gap: 9, r: 1.5 }] },
    { d: loop('-11,40! 9,40! 12,50 26,54 50,57 58,62! 58,66! 4,66! 2,60! -3,66! -13,66! -13,52'), dye: 'ink', ink: 3.6, patches: [{ d: loop('-20,36! 12,36! 12,50 4,58 -20,58!'), dye: 'bone', ink: 2 }], rows: [{ d: curve('14,60 32,61 48,62'), gap: 6.4, r: 1.2 }], holes: [{ x: 2, y: 46, r: 1.6 }, { x: 1, y: 52, r: 1.6 }] },
  ]

  /** Held at 0,0; the glass itself stands above the hand. */
  const [gx, gy] = large.at
  const handle: Sheet = { d: limb([[0, -54, 4], [0, -24, 4.4], [0, 20, 6]], 'flat'), dye: 'walnut', ink: 3.4, rows: [{ d: 'M0,-40L0,-14', gap: 8, r: 1.4 }] }
  const rim: Sheet = { d: `${oval(gx, gy, 52)}${oval(gx, gy, 42)}`, dye: 'saffron', ink: 3.4, rows: [{ d: oval(gx, gy, 47), gap: 9.6, r: 1.9 }] }
  const glass = {
    full: [handle, { d: oval(gx, gy, 48), dye: ['#b06a42', '#96583a'], ink: 0, edge: 0.4, cuts: [eyeCut(large)], lines: [{ d: curve(`-22,${gy + 19} 0,${gy + 25} 23,${gy + 17}`), w: 2 }, { d: curve(`-13,${gy + 28} 2,${gy + 31} 16,${gy + 26}`), w: 1.7 }] } satisfies Sheet, rim],
    empty: [handle, rim],
  }

  const starAt = (i: number): [number, number] => [-7 + i * 19, -27.5 - i * 0.6]
  const card = (stars: number): Sheet[] => [
    { d: limb([[0, -10, 3.4], [0, 40, 3.8]]), dye: 'walnut', ink: 3 },
    {
      d: loop('-24,-46! 82,-49! 85,-11! -22,-8!'), dye: 'bone', ink: 3.4,
      holes: Array.from({ length: stars }, (_, i) => ({ x: starAt(i)[0], y: starAt(i)[1], r: 7.4, shape: 'star' as const })),
      lines: Array.from({ length: 5 - stars }, (_, i) => ({ d: moved(poly('0,-7 1.9,-2.4 6.7,-2.2 3,0.9 4.1,5.7 0,3 -4.1,5.7 -3,0.9 -6.7,-2.2 -1.9,-2.4'), { x: starAt(i + stars)[0], y: starAt(i + stars)[1] }), w: 1.2, taper: 'none' as const })),
    },
  ]
  const cards = { none: card(0), one: card(1), two: card(2), three: card(3), four: card(4), five: card(5) }
  const away = { glass: 'empty', white2: '', pupil2: '', under2: '', lid2: '', brow2: '' }

  return {
    id: 'critic',
    name: 'The Critic',
    tall: 370,
    parts: [
      { id: 'card', on: 'handB', at: [2, 20], art: cards, show: 'two', hang: true, loose: 0.3 },
      ...armParts({ side: 'B', at: [10, -112], upper, fore, elbow: 48, wrist: 48, skin, hand: 0.46 }),
      { id: 'scarfD', on: 'scarfC', at: [0, 52], turn: 12, art: scarfEnd, hang: true, loose: 0.88 },
      { id: 'scarfC', on: 'body', at: [-20, -122], turn: 16, art: scarfTop, hang: true, loose: 0.8 },
      { id: 'legB', at: [12, -66], turn: -4, art: leg },
      { id: 'legA', at: [-10, -66], turn: 2, art: leg },
      { id: 'body', at: [0, -114], art: body },
      { id: 'scarfB', on: 'scarfA', at: [0, 52], art: scarfEnd, hang: true, loose: 0.86 },
      { id: 'scarfA', on: 'body', at: [16, -118], art: scarfTop, hang: true, loose: 0.78 },
      { id: 'scarf', on: 'body', at: [1, -122], art: scarfWrap, loose: 0.1 },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [6, -144], art: head },
      { id: 'jaw', on: 'head', at: [-2, -6], art: jaw },
      { id: 'brow', on: 'head', at: [14, -74], art: { d: loop('-15,3! -8,-6 6,-8 19,-2! 6,0 -6,2'), dye: hair, ink: 2.2 } },
      ...eyeParts(large).map((part) => ({ ...part, art: { seen: part.art as Sheet } })),
      { id: 'glass', role: 'prop', on: 'handA', at: [0, 20], art: glass, hang: true, loose: 0.2 },
      { id: 'brow2', on: 'glass', at: [gx, gy - 23], art: { seen: { d: loop('-28,5! -14,-6 9,-9 30,2! 11,3 -10,4'), dye: hair, ink: 2.8 } } },
      ...armParts({ side: 'A', at: [-8, -110], upper, fore, elbow: 48, wrist: 48, skin, hand: 0.46 }),
    ],
    moods: {
      curious: { turn: { stand: 0, body: -3, head: -12, armA: -36, foreA: -70, glass: 8, armB: -2, foreB: -40 }, show: { handA: 'grip', handB: 'grip', card: 'two' }, look: [0.8, 0.1] },
      tempted: { turn: { stand: 4, body: 10, head: -4, armA: 72, foreA: -156, glass: 4, scarfC: 6, armB: -30, foreB: -20, card: 8 }, show: { handA: 'grip', handB: 'grip', card: 'four' } },
      offended: { turn: { stand: -3, body: -7, head: -24, armA: 40, foreA: -70, glass: 112, armB: -72, foreB: -24 }, show: { handA: 'grip', handB: 'grip', card: 'one', ...away } },
      shocked: { turn: { stand: -5, body: -9, head: -8, armA: -46, foreA: -66, glass: 2, scarfA: 40, scarfB: 70, scarfC: 48, scarfD: 78, armB: 10, foreB: -44, card: 38 }, show: { handA: 'grip', handB: 'grip', card: 'none' }, look: [0.5, 0] },
      leaving: { turn: { stand: -8, body: -7, head: -10, legB: -14, armA: 62, foreA: -118, glass: 246, scarfA: -12, armB: -70, foreB: -36 }, show: { handA: 'grip', handB: 'away', card: '', ...away }, look: [0.8, 0.3] },
      delighted: { turn: { stand: 0, body: -2, head: -12, armA: 62, foreA: -118, glass: 222, scarfB: 14, armB: -96, foreB: -12, card: 6 }, show: { handA: 'grip', handB: 'grip', card: 'five', ...away } },
    },
    acts: {
      // Leans back for the whole picture, and counts.
      own: {
        length: 1.9,
        beats: [
          { at: 0, pose: { turn: { stand: -5, body: -13, head: -16, armB: 10, foreB: -30 }, show: { card: 'none' }, lid: 0.55 }, push: { scarfA: 160 } },
          ...(['one', 'two', 'three'] as const).map((card, i) => ({
            at: 0.6 + i * 0.3, push: { armB: -60, card: 200, head: 70 },
            pose: { turn: { stand: 1, body: 2, head: -8, armB: -14, foreB: -44 }, show: { card }, lid: 0.2 },
          })),
        ],
      },
    },
  }
})()

// ---- The Gambler: he has bet his hat, his house, and his other hat

const gambler = ((): FigureDef => {
  const skin: Dye = 'skin1'
  const suit: Dye = 'leaf'
  const hair: Dye = ['#4a2233', '#26101a']
  const eye: Eye = { shape: loop('-17,1! -10,-13 5,-15 19,-2! 11,11 -7,12'), at: [16, -44], lid: ['#f0b088', '#e29c74'], pupil: 8.4 }

  const head: Sheet[] = [
    {
      d: loop('-42,-48 -38,-74 -16,-88 14,-86 34,-74 38,-60 35,-50 45,-47 47,-38! 60,-34 58,-25 40,-26! 44,-18 42,-8! 40,8 22,18 -20,18 -40,8 -46,-18'),
      dye: skin,
      span: [-88, 28],
      cuts: [eyeCut(eye)],
      patches: [
        { d: loop('-60,-90! -26,-90! -24,-60 -30,-44 -26,-24 -34,-14 -60,-10!'), dye: hair, ink: 2.4 },
        { d: oval(12, -14, 11, 9), dye: ['#ff9f98', '#ee7a78'], ink: 0 },
      ],
      rows: [{ d: curve('-34,-70 -34,-50 -36,-26'), gap: 8.6, r: [1.6, 2.2, 1.6], shape: 'slit', turn: 70 }, { d: oval(12, -14, 7), gap: 7.4, r: 1.4 }],
      lines: [{ d: curve('52,-28 46,-32 42,-27'), w: 2 }, { d: curve('5,-27 16,-25 27,-29'), w: 1.8 }],
    },
    { d: loop('-26,-46 -16,-51 -7,-42 -10,-29 -17,-20 -26,-21 -31,-33'), dye: skin, ink: 3.2, lines: [{ d: curve('-24,-36 -17,-44 -12,-37 -15,-28'), w: 1.8 }] },
    { d: oval(-18, -15, 4.4), dye: 'saffron', ink: 2.4 },
  ]
  const pencilled: Sheet = { d: loop('18,-10! 30,-16 44,-14! 52,-8 60,-10! 52,-2 40,-6 28,-6!'), dye: hair, ink: 2 }
  const jawOf = (top: string, low = '56,12 52,28 30,36 -4,34'): Sheet => ({
    d: loop(`${top} ${low} -30,24 -34,8 -16,-2`), dye: skin, span: [-80, 38], edge: 0.3, melt: [[-26, 8, 18], [-2, -1, 13]],
    lines: [{ d: curve('8,28 24,30 38,26'), w: 1.7 }],
  })
  const teeth = (d: string, xs: number[], gold: number): Sheet => ({ d, dye: ['#ffffff', '#ffeccb'], ink: 2.2, edge: 0.2, patches: [{ d: `M${xs[gold]},-20L${xs[gold + 1]},-20L${xs[gold + 1]},20L${xs[gold]},20Z`, dye: 'saffron', ink: 1.3 }], lines: xs.map((x) => ({ d: `M${x},-9L${x},16`, w: 1.3 })) })
  const jaw = {
    flat: [jawOf('8,2 26,5 46,2! 51,8 46,12'), pencilled],
    smile: [jawOf('0,-10! 20,6 47,1! 52,8 47,12'), pencilled],
    frown: [jawOf('10,17! 24,4 45,1! 51,7 46,11'), pencilled],
    grin: [teeth(loop('-2,-10! 49,-6! 53,9 34,18 12,12'), [8, 18, 28, 38, 46], 2), jawOf('-3,-9! 14,11 49,9! 54,15 49,19', '58,24 52,39 30,46 -4,38'), pencilled],
    open: [{ d: loop('6,-10! 47,-10! 54,18! 30,26 8,12'), dye: ['#74123a', '#3a0a1c'], ink: 2.4, patches: [{ d: oval(32, 20, 14, 8), dye: 'rose', ink: 1.6 }] } satisfies Sheet, jawOf('6,4! 26,22 50,15! 56,22 50,27', '60,34 54,52 30,58 -4,44'), pencilled],
  }

  /** His hat. */
  const hat: Sheet[] = [
    { d: loop('-40,2! -44,-26 -38,-54 -22,-60 -4,-53 14,-60 32,-54 40,-26 40,0! 0,8'), dye: suit, patches: [{ d: loop('-60,-20! 0,-12 60,-22! 60,6! -60,10!'), dye: 'saffron', ink: 2.4 }], rows: [{ d: curve('-38,-6 0,0 36,-9'), gap: 10, r: 2.6, shape: 'diamond' }], lines: [{ d: curve('-4,-53 -2,-42 -8,-34'), w: 2 }] },
    { d: loop('-104,-6 -92,-14! -54,-5 0,4 54,-7 90,-20! 102,-11 88,5 48,16 0,20 -52,16 -90,7'), dye: suit, rows: [{ d: curve('-76,2 -40,9 0,12 40,8 76,-4'), gap: 9, r: 1.9 }] },
  ]
  /** And his other hat. */
  const other: Sheet[] = [
    { d: loop('-32,2! -36,-20 -24,-42 0,-48 24,-42 34,-20 32,0! 0,6'), dye: 'saffron', patches: [{ d: loop('-50,-14! 0,-6 50,-14! 50,6! -50,8!'), dye: 'madder', ink: 2.2 }], rows: [{ d: curve('-26,-24 -14,-34 4,-38 20,-30'), gap: 9, r: 2.2, shape: 'round' }] },
    { d: loop('-54,-10! -44,-4 0,4 44,-4 54,-12! 58,0 40,10 0,14 -40,10 -58,2'), dye: 'saffron', ink: 3.6, rows: [{ d: curve('-44,3 0,9 44,2'), gap: 8, r: 1.6 }] },
  ]
  /** An ace that nobody was meant to see. */
  const ace: Sheet = { d: loop('-13,-38! 13,-38! 13,4! -13,4!'), dye: 'bone', ink: 3, patches: [{ d: poly('0,-32 8,-20 0,-8 -8,-20'), dye: 'madder', ink: 1.4 }] }

  const die = (x: number, y: number, turn: number, pips: [number, number][]): Sheet => ({
    d: moved(loop('-11,-9! -9,-11! 9,-11! 11,-9! 11,9! 9,11! -9,11! -11,9!'), { x, y, turn }), dye: 'steam', ink: 3, edge: 0.6,
    patches: pips.map(([px, py]) => { const a = (turn * Math.PI) / 180; return { d: oval(x + px * Math.cos(a) - py * Math.sin(a), y + px * Math.sin(a) + py * Math.cos(a), 2.4), dye: 'ink' as const, ink: 0 } }),
  })
  const belly: Sheet[] = [
    { d: loop('10,-122! 50,-108 80,-74 86,-38 74,-6 48,14! -10,16!'), dye: 'saffron', rows: [{ d: curve('44,-100 68,-70 72,-38 62,-8'), gap: 9, r: 1.8 }], lines: [{ d: curve('78,-22 66,-16 56,-18'), w: 1.8 }] },
    {
      d: loop('12,-124! -28,-122 -62,-100 -80,-62 -80,-22 -64,14! -40,24 -10,24 16,16! 8,-4 22,-40 18,-80 24,-112!'), dye: suit,
      lines: [{ d: curve('-76,-40 -62,-34 -52,-38'), w: 1.9 }, { d: curve('-74,-28 -62,-24 -54,-27'), w: 1.7 }, { d: curve('4,10 6,-14 16,-34'), w: 1.8 }],
      rows: [
        { d: curve('14,-108 10,-76 14,-42 0,-4'), gap: 9, r: 1.9 },
        { d: curve('-58,6 -36,13 -6,14'), gap: 8.4, r: 1.8 },
        ...[[-52, -78], [-28, -92], [-34, -56], [-58, -44], [-14, -70], [-18, -36], [-42, -20]].map(([x, y]) => ({ d: `M${x! - 0.5},${y}L${x! + 0.5},${y}`, gap: 20, r: 4.4, shape: 'diamond' as const, turn: 90 })),
      ],
    },
    { d: loop('-26,-120! 6,-130 36,-122! 46,-106! 22,-112 10,-102! -4,-114 -24,-106!'), dye: 'bone', ink: 3.2 },
    die(42, -78, 14, [[-5, -5], [5, 5], [0, 0], [5, -5], [-5, 5]]),
    die(48, -46, -10, [[-5, -5], [5, 5], [0, 0]]),
    die(41, -14, 22, [[-5, -5], [5, 5], [5, -5], [-5, 5]]),
  ]

  const upper: Sheet = {
    d: limb([[0, -4, 19], [-2, 14, 19], [0, 38, 16]], 'round', 'flat'), dye: suit,
    lines: [{ d: curve('-15,28 -6,22 2,26'), w: 1.8 }, { d: curve('14,22 7,17 0,19'), w: 1.6 }], rows: [{ d: curve('-12,3 0,9 13,3'), gap: 7.6, r: 2, shape: 'drop' }],
  }
  const fore: Sheet[] = [
    { d: limb([[0, 20, 10.5], [0, 38, 8]]), dye: skin },
    { d: limb([[0, 16, 14], [0, 29, 15]], 'flat', 'flat'), dye: 'bone', ink: 3, holes: [{ x: 5, y: 26, r: 2 }] },
    { d: limb([[0, -3, 15], [2, 8, 15], [0, 23, 16]], 'round', 'flat'), dye: suit, rows: [{ d: curve('-12,16 0,18 13,16'), gap: 7, r: 1.7 }] },
  ]
  const leg: Sheet[] = [
    { d: loop('-12,28! 12,28! 17,37 32,38 46,45 50,54! -14,54! -17,40'), dye: 'ink', ink: 3.6, patches: [{ d: loop('8,24! 24,24! 26,40 16,47 -2,48 -8,36'), dye: 'bone', ink: 2 }], rows: [{ d: curve('26,48 34,48 42,50'), gap: 6, r: 1.3 }], holes: [{ x: 8, y: 36, r: 1.6 }, { x: 14, y: 40, r: 1.6 }] },
    { d: loop('-24,-16! 24,-16! 28,8 20,34! 0,38 -20,34! -28,8'), dye: ['#8a5a2e', '#5c3420'], lines: [{ d: curve('-14,30 -4,24 6,29'), w: 1.8 }], rows: [{ d: curve('-8,-6 -10,10 -6,24'), gap: 9, r: 1.8, shape: 'slit', turn: 90 }] },
  ]
  const face: Sheet = { d: oval(0, 0, 17), dye: ['#ffc83a', '#e58a10'], ink: 3.4, rows: [{ d: oval(0, 0, 12), gap: 6.3, r: 1.3 }], holes: [{ x: 0, y: 0, r: 5, shape: 'star' }] }
  const coin = { face, edge: { d: oval(0, 0, 4.6, 17), dye: 'saffron', ink: 3 } satisfies Sheet }

  return {
    id: 'gambler',
    name: 'The Gambler',
    tall: 270,
    parts: [
      { id: 'coin', on: 'handB', at: [18, 30], art: { face: coin.face }, hang: true, loose: 0.2 },
      // The same coin in the air: tied to the ground, so that it flies straight while he rocks
      { id: 'toss', at: [120, -146], art: coin, show: '' },
      ...armParts({ side: 'B', at: [34, -92], upper, fore, elbow: 34, wrist: 34, skin, hand: 0.54 }),
      { id: 'legB', at: [30, -54], turn: -8, art: leg },
      { id: 'legA', at: [-26, -54], turn: 4, art: leg },
      { id: 'body', at: [0, -60], art: belly },
      ...eyeParts(eye),
      { id: 'head', on: 'body', at: [14, -116], art: head },
      { id: 'jaw', on: 'head', at: [0, -4], art: jaw },
      { id: 'brow', on: 'head', at: [18, -62], art: { d: loop('-18,5! -10,-5 6,-9 24,-2! 10,1 -6,3'), dye: hair, ink: 2.4 } },
      { id: 'hat', on: 'head', at: [-2, -80], art: hat, loose: 0.55 },
      { id: 'ace', on: 'hat', at: [-26, -8], art: ace, turn: -18, loose: 0.3 },
      { id: 'hat2', on: 'hat', at: [-2, -52], art: other, loose: 0.9, turn: 8 },
      ...armParts({ side: 'A', at: [-30, -90], upper, fore, elbow: 34, wrist: 34, skin, hand: 0.54 }),
    ],
    moods: {
      curious: { turn: { stand: 2, body: 3, head: 2, armA: 10, foreA: -84, armB: -40, foreB: -58 }, show: { jaw: 'smile', handA: 'rub', handB: 'open' } },
      tempted: { turn: { stand: 5, body: 9, head: 2, hat: 6, armA: -8, foreA: -88, armB: -30, foreB: -84 }, show: { jaw: 'grin', handA: 'rub', handB: 'rub', coin: '' } },
      offended: { turn: { stand: -4, body: -6, head: -6, hat: 10, hat2: 10, armA: 34, foreA: -118, armB: -52, foreB: -58, handB: -20 }, show: { handA: 'fist', handB: 'away', coin: '' } },
      shocked: { turn: { stand: -5, body: -8, head: -4, hat: -12, hat2: -30, ace: -40, armA: -10, foreA: -76, armB: -130, foreB: -20 }, move: { hat2: [-14, -44], coin: [-25, 55], ace: [-20, -26] } },
      leaving: { turn: { stand: -9, body: -6, head: 8, hat: 8, legB: -12, armA: 30, foreA: -20, armB: -78, foreB: -30 }, show: { handB: 'point', coin: '' } },
      delighted: { turn: { stand: 0, body: -4, head: -8, hat: -6, hat2: 12, armA: -36, foreA: -48, armB: -124, foreB: -24 }, move: { hat2: [4, -12] }, show: { handB: 'spread', coin: '' } },
    },
    acts: {
      // Up on his heels, up goes the coin. He knows what it will be.
      own: {
        length: 1.25,
        beats: [
          { at: 0, pose: { turn: { stand: 3, body: 5, armB: -28, foreB: -52 }, look: [1, 0.5] } },
          ...([[60, 'edge'], [108, 'face'], [136, 'edge'], [146, 'face'], [136, 'edge'], [108, 'face'], [60, 'edge']] as const).map(([up, toss], i) => ({
            at: 0.16 + i * 0.075, ...(i ? {} : { hop: 12, push: { armB: -120, hat: -120, hat2: 260 } }),
            pose: { turn: { stand: -4, body: -5, head: -11, armB: -42, foreB: -52 }, move: { toss: [0, -up] as const }, show: { coin: '', toss }, look: [0.9, -0.9] as const },
          })),
          { at: 0.7, pose: { turn: { stand: 2, body: 4, armB: -40, foreB: -56 }, show: { jaw: 'grin' }, look: [1, 0.5] }, push: { armB: 160, hat2: -220 } },
        ],
      },
    },
  }
})()

/** Five customers of Monday. The act `own` of each is the movement nobody else has. */
export const figures: FigureDef[] = [phone, half, contra, critic, gambler]
