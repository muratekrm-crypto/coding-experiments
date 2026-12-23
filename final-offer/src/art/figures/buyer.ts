// The Buyer: the last customer of the week, and the only one the light does not go through.
// Outline: a lamp nobody has lit. A slim coat for a post, a wide soft hat for a shade, and a bead on a cord that is always late.
import { placed, sheets } from '../art.ts'
import { eyeCut, eyeParts, type Eye } from '../figure.ts'
import { handPieces } from '../limbs.ts'
import { alongOf, curve, flatten, limb, loop, oval, placesAlong, type Pt, type Run } from '../path.ts'
import { bareGlass } from '../props.ts'
import type { Act, Art, Dye, FigureDef, Hole, Part, Pose, Sheet, Wave } from '../types.ts'

const skin: Dye = ['#e39d69', '#bd7346']

// ---- the cloth: a piece of every shop on the street, as one can only see it with a light behind it

// How the light comes in, from 0 to 1. First a star in the lamp over the heart; then it runs along the seams, stitch by
// stitch; then the shops go up one after the other. The face is last but one, and the very last thing is the bead.

/** The holes of a seam, one after the other. */
const along = (seam: string, at: number, until: number): Wave => {
  const { pts } = flatten(seam, 6)[0]!
  return { d: limb(pts.map(([x, y]) => [x, y, 9])), from: pts[0]!, at, until, holes: true, soft: 8 }
}
const flood = (d: string | undefined, from: Pt, at: number, until: number): Wave => ({ ...(d && { d }), from, at, until })
const woken = (art: Art, ...dawn: Wave[]): Sheet[] => sheets(art).map((s, i) => (i ? s : { ...s, dawn }))
const wokenAll = <K extends string>(pieces: Record<K, Art>, ...dawn: Wave[]) => Object.fromEntries(Object.entries<Art>(pieces).map(([name, art]) => [name, woken(art, ...dawn)])) as Record<K, Sheet[]>

/** Sews things onto a sheet: outline and all become fields, lines and holes of it. */
const sew = (cloth: Sheet, ...things: Sheet[]): Sheet => things.reduce((s, t) => ({
  ...s,
  patches: [...(s.patches ?? []), { d: t.d, dye: t.dye, ink: t.ink ?? 2.4 }, ...(t.patches ?? [])],
  lines: [...(s.lines ?? []), ...(t.lines ?? [])],
  rows: [...(s.rows ?? []), ...(t.rows ?? [])],
  holes: [...(s.holes ?? []), ...(t.holes ?? [])],
}), cloth)

const dots = (r: number, ...at: [number, number][]) => at.map(([x, y]) => ({ x, y, r }))
/** One thing from each shop, about 30 across, around 0,0. */
const things = {
  /** Rıfat’s, where the lamps hang. */
  lamp: [
    { d: loop('0,-20 11,-8 13,3 5,14! 0,22 -5,14! -13,3 -11,-8'), dye: 'madder', lines: [{ d: curve('-10,-8 0,-5 10,-8'), w: 1.4 }], holes: [{ x: 0, y: 3, r: 5, shape: 'star' }] },
  ],
  /** Nazlı’s: a glass, and a thread of steam. */
  tea: placed([
    { d: loop('-9,-10! 9,-10! 5,0 9,10 0,15 -9,10 -5,0'), dye: 'tea', ink: 2, patches: [{ d: loop('-9,-11! 9,-11! 7,-4! -7,-4!'), dye: 'steam', ink: 1.2 }] },
    { d: loop('-15,15! 15,15! 9,20 -9,20'), dye: 'saffron', ink: 2, holes: [{ x: 0, y: -17, r: 2.4, shape: 'drop' }, { x: 6, y: -24, r: 1.9, shape: 'drop' }] },
  ], { y: 2, size: 0.8 }),
  /** Feride’s: the middle of a carpet, story included. */
  carpet: [
    { d: loop('0,-21! 7,-9 18,0! 7,9 0,21! -7,9 -18,0! -7,-9'), dye: 'saffron', ink: 2, patches: [{ d: loop('0,-12! 10,0! 0,12! -10,0!'), dye: 'indigo', ink: 1.6 }], holes: [{ x: 0, y: 0, r: 3.4, shape: 'diamond' }] },
  ],
  /** Mümtaz’s: the key to something. */
  key: [
    { d: `${limb([[0, -4, 2.6], [0, 19, 2.6]])}`, dye: 'saffron', ink: 1.8 },
    { d: loop('1,10! 9,10! 9,14! 5,14! 5,17! 9,17! 9,20! 1,20!'), dye: 'saffron', ink: 1.8 },
    { d: `${oval(0, -11, 9, 8)}`, dye: 'saffron', ink: 2, holes: dots(2.2, [-3.4, -11], [3.4, -11]) },
  ],
  /** The Prompter’s: somebody we used to know. */
  shadow: [
    { d: loop('-12,-5! -7,-9 0,-10 7,-9 12,-5! 4,-7 3,-4 5,2 7,13! -7,14! -5,2 -4,-4 -4,-7'), dye: 'ink', ink: 0.6 },
    { d: loop('-4.5,-8! -4.5,-13 0,-14 4.5,-13 4.5,-8!'), dye: 'ink', ink: 0.6 },
  ],
  /** Sabri’s: a tape, and he is still measuring. */
  tape: [
    { d: loop('-30,2! -14,-9 4,2 20,-6 32,-12! 33,-3! 20,3 4,11 -14,0 -29,11!'), dye: 'saffron', ink: 2, lines: [-22, -15, -8, -1, 6, 13, 20, 27].map((x, i) => ({ d: `M${x},${[-3, -7, -6, -1, 2, 0, -4, -8][i]!}l1,${i % 2 ? 5 : 7}`, w: 1.4, taper: 'none' as const })) },
  ],
  /** Bedri’s: one for the way. */
  sweet: placed([
    { d: loop('-9,-3! -20,-9 -17,0! -20,9 -9,3!'), dye: 'bone', ink: 1.8 }, { d: loop('9,-3! 20,-9 17,0! 20,9 9,3!'), dye: 'bone', ink: 1.8 },
    { d: oval(0, 0, 10.5), dye: 'bone', ink: 2, patches: [{ d: loop('0,0! 1,-10 10,-3! '), dye: 'madder', ink: 0 }, { d: loop('0,0! 8,6 -1,10!'), dye: 'madder', ink: 0 }, { d: loop('0,0! -9,4 -8,-6!'), dye: 'madder', ink: 0 }] },
  ], { size: 0.82 }),
  /** Perihan’s: five to nine, as it should be. */
  clock: [
    { d: oval(0, 0, 16), dye: 'saffron', ink: 2.2, patches: [{ d: oval(0, 0, 10.4), dye: 'steam', ink: 1.6 }], lines: [{ d: 'M0,1L-6,-2', w: 2, taper: 'none' }, { d: 'M0,1L-3,-8', w: 1.5, taper: 'none' }], rows: [{ d: oval(0, 0, 13.2), gap: 10.3, r: 1.3 }] },
  ],
} satisfies Record<string, Sheet[]>

/** A field of the quilt, and what is on it. */
type Cell = [dye: Dye, corners: Pt[], thing?: Sheet[]]
/** Stitches that hold two pieces together. They are what the light finds first. */
const stitches = (d: string) => ({ d, gap: 7.2, r: 1.55, shape: 'slit' as const, turn: 16 })

// ---- the head: a small nose, a chin that would rather not, and an eye that looks at you when you do not

const eye: Eye = { shape: loop('-12,4! -7,-7 4,-10 13,-1! 6,9 -5,9'), at: [13, -38], lid: skin, pupil: 7.4 }
const hair: Dye = ['#cdd6e8', '#8792b8']
/** Hardly a mouth. It has not been needed much. */
const lips = (d: string): Sheet => ({ d: limb(d.split(' ').map((p, i) => [...(p.split(',').map(Number) as Pt), i === 1 ? 1.4 : 0.8])), dye: 'ink', ink: 0.8, edge: 0 })
const head: Sheet[] = [
  {
    d: loop('-24,-32 -26,-50 -14,-64 8,-66 23,-60 29,-52 28,-45! 35,-43 38,-38 35,-33 29,-32! 31,-26 29,-21! 30,-14 25,-6 15,-1 11,20! -13,20! -14,-10 -21,-19'),
    dye: skin, seed: 77000,
    span: [-72, 10],
    cuts: [eyeCut(eye)],
    patches: [{ d: oval(11, -17, 8.5, 7), dye: 'rose', ink: 0 }],
    lines: [{ d: curve('24,-33 26,-30 29,-31'), w: 1.4 }, { d: curve('4,-26 11,-25 18,-27'), w: 1.2 }],
    holes: dots(1.1, [6, -19], [11, -21], [16, -19], [9, -14], [14, -14]),
  },
  {
    d: loop('33,-57! 23,-58 12,-55 2,-52 -5,-46 -8,-38! -13,-42 -20,-37 -18,-26! -16,-18 -11,-10 -17,-5! -28,-13 -33,-34 -28,-58 -12,-71 10,-74 26,-68!'),
    dye: hair, ink: 3,
    lines: [{ d: curve('4,-60 -10,-52 -19,-42'), w: 1.5 }, { d: curve('-14,-58 -24,-46 -26,-28 -21,-13'), w: 1.5 }],
  },
  { d: loop('-20,-36 -14,-42 -8,-37 -10,-28 -15,-24! -19,-28'), dye: skin, ink: 2.2, edge: 0.4, lines: [{ d: curve('-16,-36 -12,-36 -14,-30'), w: 1.2 }] },
]
const face = flood(undefined, [16, 0], 0.8, 0.95)
const jaw: Record<string, Sheet | Sheet[]> = {
  flat: lips('29,-20 23,-18 18,-19'),
  smile: lips('29,-20 23,-16 17,-20'),
  frown: lips('29,-20 23,-19.5 19,-16'),
  grin: [{ d: loop('28,-20! 20,-18 12,-22! 15,-14 22,-12 28,-15!'), dye: 'steam', ink: 1.8, edge: 0.2 }, lips('12,-22 11,-23 10,-25')],
  open: { d: loop('28,-20! 22,-19 20,-15 23,-11 28,-13!'), dye: 'madder', ink: 1.8 },
}
/** Looking back over the shoulder: the same head the other way round. */
const turned = (art: Art): Sheet[] => placed(art, { flip: true })
/** With an eye that is painted on: there is only one opening in the hide. */
const headBack = [...turned(head.map(({ cuts: _, ...s }) => s)), ...turned([
  { d: eyeCut(eye), dye: 'steam', ink: 2.6, edge: 0 }, { d: oval(18, -35, 6.6), dye: 'ink', ink: 0, edge: 0, holes: dots(1.8, [20, -37]) },
  { d: loop('0,-34! 6,-45 17,-48 27,-39! 16,-41'), dye: skin, ink: 2.4, edge: 0 }, lips('29,-20 23,-18 18,-19'),
])]

// ---- the hat: a roof to stand under, and in the right light a lamp

const shade: Cell[] = (['saffron', 'madder', 'turquoise', 'saffron', 'rose', 'indigo', 'saffron', 'leaf', 'madder', 'saffron'] as const)
  .map((dye, i, all) => [dye, [[i / all.length, -0.2], [(i + 1) / all.length, -0.2], [(i + 1) / all.length, 1.2], [i / all.length, 1.2]]])
const brim = ((): Sheet => {
  // Lying down, a quilt is as good for a brim: `v` runs along it, `u` from the upper edge to the lower one.
  const q = quilt('-106,23 -86,3 -62,-8 -37,-14 0,-17 37,-15 62,-9 88,4 107,26', '-104,23 -78,11 -48,4 0,2 48,5 80,13 105,26')
  const flip = (corners: Pt[]) => corners.map(([u, v]): Pt => [v, u])
  return {
    d: loop('-105,22! -86,3 -62,-8 -37,-14! 0,-20 37,-15! 62,-9 88,4 106,25! 80,13 48,5 0,2 -48,4 -78,11'),
    dye: 'saffron', span: [-20, 26],
    patches: shade.map(([dye, corners]) => ({ d: q.edge(flip(corners), true), dye, ink: 2 })),
    rows: [{ d: q.edge([[0.62, 0.07], [0.62, 0.93]]), gap: 9.6, r: [1.5, 2.6, 2.8, 2.6, 1.5], shape: ['round', 'drop'], turn: 180 }],
    dawn: [
      along(q.edge([[0.62, 0.5], [0.62, 0.95]]), 0.56, 0.7), along(q.edge([[0.62, 0.5], [0.62, 0.05]]), 0.56, 0.7),
      ...shade.map(([, corners], i): Wave => { const far = Math.abs(i - 4.5) / 4.5, at = 0.66 + far * 0.14; return flood(q.edge(flip(corners), true), q.at(0.5, i / 10 + (i < 5 ? 0.1 : 0)), at, at + 0.08) }),
    ],
  }
})()
const crown: Sheet = {
  d: loop('-37,-10! -35,-32 -22,-46 0,-50 21,-47 34,-34 37,-11! 0,-5'),
  dye: 'indigo', span: [-52, 0],
  patches: [{ d: loop('-44,-23! 0,-18 44,-24! 44,0! -44,0!'), dye: 'bone' }],
  rows: [{ d: curve('-31,-16 0,-11 31,-17'), gap: 7.8, r: 2.1, shape: ['diamond', 'round'] }],
  holes: [{ x: -14, y: -34, r: 4.2, shape: 'moon' }, { x: 8, y: -38, r: 2.7, shape: 'star' }, { x: 21, y: -30, r: 2, shape: 'star' }, { x: -1, y: -27, r: 1.7, shape: 'star' }, { x: -26, y: -29, r: 1.4 }, { x: 14, y: -28, r: 1.2 }],
  dawn: [{ d: loop('-44,-60! 44,-60! 44,-5! -44,-5!'), from: [0, -10], at: 0.5, until: 0.64, holes: true }, flood(loop('-46,-60! 46,-60! 44,-5! 0,-2 -44,-5!'), [0, -10], 0.7, 0.82)],
}
const hat: Sheet[] = [brim, crown]
const cord: Sheet = { d: limb([[0, -3, 1.6], [1, 30, 1.4], [0, 62, 1.6]]), dye: 'walnut', ink: 1.6, dawn: [flood(undefined, [0, 0], 0.88, 0.95)] }
const bead: Sheet = { d: oval(0, 6, 7.5), dye: 'indigo', ink: 3, edge: 0.3, dawn: [flood(undefined, [1, 6], 0.95, 1)], patches: [{ d: oval(0.6, 6.4, 4.4), dye: 'steam', ink: 0 }, { d: oval(1, 6.6, 2.6), dye: 'turquoise', ink: 0 }] }

// ---- the coat: too long, too large, buttoned to the top

/** Lays a quilt over a shape between its back and its front edge, both drawn from the waist to the hem: `u` runs forward, `v` down. */
function quilt(back: string, front: string): { at(u: number, v: number): Pt; edge(points: Pt[], closed?: boolean): string } {
  const [b, f] = [back, front].map((d) => {
    const { pts } = flatten(curve(d), 2)[0]!, along = alongOf(pts, false)
    return (v: number): Pt => {
      const s = v * along.at(-1)!, i = Math.max(1, along.findIndex((a) => a >= s - 1e-6)), [p, q] = [pts[i - 1]!, pts[i]!]
      const t = (s - along[i - 1]!) / (along[i]! - along[i - 1]! || 1)
      return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
    }
  }) as [(v: number) => Pt, (v: number) => Pt]
  const at = (u: number, v: number): Pt => { const p = b(v), q = f(v); return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u] }
  return {
    at,
    edge(points, closed = false) {
      const ends = closed ? [...points, points[0]!] : points
      return ends.map(([u, v], i) => {
        if (!i) return `M${at(u, v)}`
        const [u0, v0] = ends[i - 1]!
        return [1, 2, 3, 4, 5, 6].map((k) => `L${at(u0 + ((u - u0) * k) / 6, v0 + ((v - v0) * k) / 6)}`).join('')
      }).join('') + (closed ? 'Z' : '')
    },
  }
}

/** The lower half of the coat, from the waist to the hem. */
const lower: Cell[] = [
  ['indigo', [[-0.1, -0.1], [0.52, -0.1], [0.5, 0.42], [-0.1, 0.45]], things.clock],
  ['walnut', [[0.52, -0.1], [1.1, -0.1], [1.1, 0.4], [0.5, 0.42]], things.key],
  ['rose', [[-0.1, 0.45], [0.36, 0.43], [0.33, 0.72], [-0.1, 0.74]], things.sweet],
  ['madder', [[0.36, 0.43], [0.72, 0.41], [0.74, 0.71], [0.33, 0.72]], things.carpet],
  ['turquoise', [[0.72, 0.41], [1.1, 0.4], [1.1, 0.7], [0.74, 0.71]], things.tea],
  ['bone', [[-0.1, 0.74], [0.5, 0.72], [0.52, 0.93], [-0.1, 0.94]], things.shadow],
  ['violet', [[0.5, 0.72], [1.1, 0.7], [1.1, 0.92], [0.52, 0.93]], things.tape],
  ['saffron', [[-0.1, 0.94], [1.1, 0.92], [1.1, 1.1], [-0.1, 1.1]]],
]
const lowerSeams: Pt[][] = [
  [[0.52, 0.1], [0.5, 0.42]], [[0, 0.45], [0.36, 0.43], [0.72, 0.41], [1, 0.4]], [[0.36, 0.43], [0.33, 0.72]], [[0.72, 0.41], [0.74, 0.71]],
  [[0, 0.74], [0.33, 0.72], [0.74, 0.71], [1, 0.7]], [[0.5, 0.72], [0.52, 0.93]], [[0, 0.94], [1, 0.92]],
]
/** Only holes that the cloth is there for. */
function pierced(sheet: Sheet): Sheet {
  const [{ pts }] = flatten(sheet.d, 2) as [Run]
  const on = ({ x, y }: { x: number; y: number }) => pts.reduce((odd, [xi, yi], i) => {
    const [xj, yj] = pts[(i || pts.length) - 1]!
    return yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi ? !odd : odd
  }, false)
  const { rows = [], holes = [], ...rest } = sheet
  const row = rows.flatMap(({ d, gap, r, shape = 'round', turn = 0 }) => flatten(d, 2).flatMap((run) => placesAlong(run, gap).map(({ x, y, heading }, i): Hole => (
    { x, y, r: [r].flat()[0]!, shape: [shape].flat()[i % [shape].flat().length]!, turn: (heading * 180) / Math.PI + turn }))))
  return { ...rest, holes: [...row, ...holes].filter(on) }
}
/** When each of these fields and seams has its turn. */
const lowerTurns = [0.42, 0.38, 0.56, 0.48, 0.52, 0.68, 0.6, 0.72]
const seamTurns = [0.2, 0.25, 0.3, 0.3, 0.36, 0.42, 0.46]
/** The piece with the shadow on it is wide, and part of it may be behind a stool: `shadow` says where on it. */
function coat(d: string, back: string, front: string, shadow = 0.26): Sheet {
  const q = quilt(back, front)
  const cloth: Sheet = {
    d, dye: 'saffron',
    patches: lower.map(([dye, corners]) => ({ d: q.edge(corners, true), dye })),
    rows: lowerSeams.map((seam) => stitches(q.edge(seam))),
    dawn: [
      ...lowerSeams.map((seam, i) => along(q.edge(seam), seamTurns[i]!, seamTurns[i]! + 0.1)),
      ...lower.map(([, corners], i) => flood(q.edge(corners, true), q.at(0.5, Math.max(0, corners[1]![1])), lowerTurns[i]!, lowerTurns[i]! + 0.12)),
    ],
  }
  return pierced(sew(cloth, ...lower.flatMap(([, corners, art = []]) => {
    const inner = corners.map(([u, v]): Pt => [Math.min(1, Math.max(0, u)), Math.min(1, Math.max(0.12, v))])
    const [u, v] = [0, 1].map((k) => inner.reduce((sum, p) => sum + p[k]!, 0) / 4) as Pt
    const [x, y] = q.at(art === things.shadow ? shadow : u, v), [x0, y0] = q.at(u, v), [x1, y1] = q.at(u + 0.1, v)
    return placed(art, { x, y, turn: (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI, size: 0.86 })
  })))
}

const skirt: Record<string, Sheet> = {
  hang: coat(loop('-27,-12! 24,-12! 28,24 33,70 40,126! 8,131 -30,133 -66,137! -56,104 -40,58 -32,20'), '-27,-12 -32,20 -40,58 -56,104 -66,137', '24,-12 28,24 33,70 40,126'),
  stoop: coat(loop('-27,-12! 24,-12! 40,14 54,44 56,104! 20,100 -30,100 -66,112! -56,80 -42,44 -34,16'), '-27,-12 -34,16 -42,44 -56,80 -66,112', '24,-12 40,14 54,44 56,104'),
  lap: coat(loop('-27,-12! 24,-12! 32,16 54,19 71,28 78,46 80,94! 62,98 45,94! 45,66 36,57! 8,55 -22,57! -30,82 -34,112! -50,116 -70,113! -64,80 -48,44 -34,16'), '-27,-12 -34,16 -48,44 -64,80 -70,113', '24,-12 32,16 54,19 71,28 78,46 80,94', 0.12),
}

const lampAt = { x: 12, y: -70, size: 0.95 }
const upperCells = {
  lamps: loop('-4,-110! 40,-110! 40,-41! -2,-36! -6,-60'), pots: loop('-50,-110! -4,-110! -6,-60 -2,-36! -50,-44!'),
  garden: loop('-50,-44! -2,-36! 0,30! -50,30!'), sugar: loop('-2,-36! 40,-41! 40,30! 0,30!'),
}
const upperSeams = [curve('-2,-36 -6,-60 -4,-101'), curve('-2,-36 -34,-42'), curve('-2,-36 25,-40'), curve('-2,-36 0,7')]
const body: Sheet = sew({
  d: loop('-28,8! -32,-14 -37,-46 -35,-72 -24,-92 -8,-101! 10,-100! 19,-90 24,-66 27,-36 25,8!'),
  dye: 'saffron',
  patches: [{ d: upperCells.pots, dye: 'copper' }, { d: upperCells.garden, dye: 'leaf' }, { d: upperCells.sugar, dye: 'rose' }],
  rows: [
    ...upperSeams.map(stitches),
    { d: curve('-22,-84 -29,-68 -30,-50'), gap: 9, r: [1.8, 2.8, 2.2], shape: 'drop', turn: 180 }, { d: curve('8,-24 20,-26'), gap: 9, r: 2.4, shape: 'diamond' }, { d: curve('7,-10 20,-12'), gap: 9, r: 2.4, shape: 'diamond' },
  ],
  holes: [{ x: -20, y: -26, r: 3.6, shape: 'moon' }, { x: -11, y: -12, r: 2.6, shape: 'star' }, { x: -23, y: -8, r: 2, shape: 'star' }],
  dawn: [
    { d: loop('11,-81 22,-79! 20.4,-73 19.6,-68 20.4,-63 22,-57! 11,-53 1,-57 -3,-67 1,-77'), from: [12, -67], at: 0, until: 0.06, holes: true, soft: 10 },
    flood(placed(things.lamp, lampAt)[0]!.d, [12, -67], 0.07, 0.15),
    flood(oval(26, -68, 9), [26, -68], 0.13, 0.17),
    ...upperSeams.map((seam) => along(seam, 0.14, 0.24)),
    flood(upperCells.lamps, [12, -67], 0.26, 0.38), flood(oval(28, -36, 9), [28, -36], 0.3, 0.34), flood(oval(27, -6, 9), [27, -6], 0.36, 0.4),
    flood(upperCells.sugar, [0, -38], 0.34, 0.44), flood(upperCells.garden, [0, -38], 0.4, 0.5), flood(upperCells.pots, [-4, -60], 0.44, 0.54),
  ],
}, ...placed(things.lamp, lampAt))
/** Not two of them alike: a biscuit, a coin, a bead. */
const button = (x: number, y: number, dye: Dye, holes: Hole[]): Sheet => ({ d: oval(x, y, 6.6), dye, ink: 3, edge: 0.5, holes: holes.map((h) => ({ ...h, x: h.x + x, y: h.y + y })) })
const buttons = [
  button(27, -6, 'turquoise', dots(1.8, [0, 0])),
  button(28, -36, 'saffron', [{ x: 0, y: 0, r: 2.6, shape: 'star' }]),
  button(26, -68, ['#f3cf92', '#c98a45'], dots(1.1, [-2, -2], [2, -2], [-2, 2], [2, 2])),
]
const collar: Record<string, Sheet> = {
  open: { d: loop('-17,8! -23,-6 -22,-15! -6,-9 10,-6 25,-13! 33,0 20,9!'), dye: 'violet', rows: [{ d: curve('-17,-6 -4,-2 12,0 25,-5'), gap: 7.4, r: 1.9, shape: 'moon' }], dawn: [along(curve('25,-5 12,0 -4,-2 -17,-6'), 0.3, 0.42), flood(undefined, [25, 0], 0.5, 0.62)] },
  shut: { d: loop('-18,8! -22,-14 -22,-31! -4,-26 14,-25 31,-32! 29,-10 20,8!'), dye: 'violet', rows: [{ d: curve('-17,-20 -2,-15 14,-14 26,-20'), gap: 7.4, r: 1.9, shape: 'moon' }, { d: curve('-15,-2 4,2 20,0'), gap: 7.4, r: 1.6 }], dawn: [along(curve('26,-20 14,-14 -2,-15 -17,-20'), 0.3, 0.42), flood(undefined, [25, 0], 0.5, 0.62)] },
}

/** Leyla’s: a page, sewn on so that one can go on reading. The elbow is from somewhere else. */
const upper: Sheet = {
  d: limb([[0, -4, 13], [-2, 22, 12.5], [0, 48, 13]], 'round', 'flat'), dye: 'bone',
  patches: [{ d: loop('-20,33! 20,30! 20,60! -20,60!'), dye: 'violet' }],
  lines: [2, 9, 16, 23].map((y, i) => ({ d: curve(`-9,${y + 1} -4,${y - 0.6} 2,${y + 0.8} ${i === 3 ? 1 : 7},${y}`), w: 1.6 })),
  rows: [stitches(curve('-13,33 12,30'))],
  holes: dots(1.7, [-5, 42], [5, 41]),
  dawn: [along(curve('12,30 -13,33'), 0.24, 0.32), flood('M-30,-30H30V30L-30,34Z', [0, 32], 0.46, 0.56), flood('M-30,34L30,30V70H-30Z', [0, 32], 0.52, 0.6)],
}
const fore: Sheet = {
  d: loop('-12,-8! 11,-8! 12,18 13,48! 0,54 -20,60 -27,56! -20,34 -14,14'), dye: 'turquoise',
  patches: [{ d: loop('-34,46! -12,42 20,34! 20,70! -40,70!'), dye: 'madder' }],
  rows: [{ d: curve('1,2 0,16 -3,32'), gap: 10, r: [2, 3, 3.4], shape: 'diamond' }, { d: curve('-20,51 -8,48 8,43'), gap: 7.6, r: 2.1, shape: 'star' }],
  dawn: [along(curve('1,2 0,16 -3,32'), 0.32, 0.42), along(curve('8,43 -8,48 -20,51'), 0.4, 0.48), flood(loop('-40,-20! 30,-20! 30,30! -12,42 -40,48!'), [0, 0], 0.55, 0.65), flood(loop('-34,46! -12,42 20,34! 20,70! -40,70!'), [0, 40], 0.6, 0.68)],
}
const hands = wokenAll(handPieces(skin, 0.36), flood(undefined, [0, 0], 0.62, 0.72))
const arm = (side: 'A' | 'B', x: number, y: number): Part[] => [
  { id: `hand${side}`, on: `fore${side}`, at: [0, 46], art: hands, show: 'hold' },
  { id: `fore${side}`, on: `arm${side}`, at: [0, 44], art: { sleeve: fore } },
  { id: `arm${side}`, on: 'body', at: [x, y], art: { sleeve: upper } },
]

/** The other sleeve: five lengths of cloth that can be pulled out as far as the doorstep. */
const section = (dye: Dye): Sheet => ({ d: loop('-13,-9! 12,-9! 13,40 12.5,80 13,129! -13,129! -14.5,80 -13,40'), dye, rows: [{ d: 'M0,18V112', gap: 31, r: 3, shape: 'diamond' }] })
const sections: Dye[] = ['violet', 'saffron', 'rose', 'leaf', 'turquoise']
const longArm: Part[] = [
  { id: 'handL', on: 'long5', at: [0, 120], art: handPieces(skin, 0.4), show: '', loose: 0.4 },
  ...sections.map((dye, i): Part => ({
    id: `long${i + 1}`, on: i ? `long${i}` : 'body', at: i ? [0, 120] : [9, -78], art: { sleeve: section(dye) }, show: '', long: [120, 22], loose: 0.3,
  })).reverse(),
]

const strap: Sheet = { d: `${loop('-9,30! -7,8 0,-3 7,8 9,30!')}${loop('-6.5,29! -4.5,10 0,1 4.5,10 6.5,29!')}`, dye: 'saffron', ink: 1.6 }
const pouch: Sheet = { d: loop('-13,30! -19,42 -16,55 0,59 16,55 19,42 13,30!'), dye: 'rose', rows: [{ d: curve('-13,44 0,48 13,44'), gap: 8, r: 2.2, shape: 'round' }] }
const purse: Record<string, Sheet[]> = {
  shut: [strap, pouch, { d: limb([[-14, 31, 3], [0, 28, 3.2], [14, 31, 3]]), dye: 'saffron', ink: 2.6 }, { d: oval(0, 24, 4), dye: 'saffron', ink: 2.4 }],
  /** In the palm of a hand, seen from the side. */
  held: [{ d: loop('-12,-6! -19,-17 -14,-31! 14,-31! 19,-17 12,-6! 0,-3'), dye: 'rose' }, { d: limb([[-15, -31, 3], [0, -33, 3.2], [15, -31, 3]]), dye: 'saffron', ink: 2.6 }, { d: oval(0, -38, 4), dye: 'saffron', ink: 2.4 }],
  open: [{ d: loop('-12,-6! -21,-17 -24,-34! 0,-24 24,-34! 21,-17 12,-6! 0,-3'), dye: 'rose' }, { d: limb([[-20, -27, 3], [-26, -40, 3.2]]), dye: 'saffron', ink: 2.6 }, { d: limb([[20, -27, 3], [27, -39, 3.2]]), dye: 'saffron', ink: 2.6 }, { d: oval(-28, -44, 4), dye: 'saffron', ink: 2.4 }],
}

const shoe = (lift: number, dye: Dye): Sheet => ({ d: lift ? loop('-7,74! 8,78! 14,88 25,92 27,100! 12,100! -4,88 -12,84') : loop('-8,78! 7,78! 11,88 24,92 27,100! -9,100! -11,90'), dye, ink: 3.4 })
const stocking = (bone: [number, number, number][]): Sheet => ({
  d: limb(bone, 'round', 'flat'), dye: 'bone', patches: [70, 78, 86].map((y) => ({ d: `M-14,${y}L14,${y - 1}L14,${y + 3}L-14,${y + 4}Z`, dye: 'indigo' as const, ink: 0 })),
  dawn: [flood(undefined, [0, 60], 0.74, 0.84)],
})
const leg = (dye: Dye): Record<string, Sheet[]> => ({
  flat: [stocking([[0, -4, 7], [0, 84, 5]]), shoe(0, dye)],
  toes: [stocking([[0, -8, 7], [0, 80, 5]]), shoe(1, dye)],
  away: placed([stocking([[0, -4, 7], [0, 84, 5]]), shoe(0, dye)], { flip: true }),
  bent: [stocking([[-40, 34, 9], [2, 26, 8], [2, 50, 6], [0, 84, 5]]), shoe(0, dye)],
})

/** Tea, and the only thing in these hands that has ever had a colour. */
const glass: Record<string, Sheet[]> = { tea: placed(bareGlass(-62), { x: 0, y: 14, size: 0.52 }).map((s) => ({ ...s, lit: true })) }

const parts: Part[] = [
  { id: 'trunk', at: [0, 0] },
  ...longArm,
  ...arm('B', 9, -78),
  { id: 'legB', at: [19, -100], art: leg('madder'), loose: 0.1 },
  { id: 'legA', at: [-17, -100], art: leg('leaf'), loose: 0.1 },
  { id: 'skirt', on: 'trunk', at: [0, -152], art: skirt, loose: 0.3 },
  { id: 'body', on: 'trunk', at: [0, -152], art: [body, ...buttons] },
  ...eyeParts(eye),
  { id: 'head', on: 'body', at: [4, -106], art: { front: woken(head, face), back: headBack } },
  { id: 'jaw', on: 'head', at: [0, 0], art: wokenAll(jaw, face), show: 'flat', loose: 0 },
  { id: 'brow', on: 'head', at: [14, -49], art: { front: { d: loop('-12,3! -2,-4 12,0! 1,0.5'), dye: ['#6d5f86', '#4b3f66'], ink: 1.4, dawn: [flood(undefined, [0, 20], 0.92, 0.95)] } } },
  { id: 'collar', on: 'body', at: [0, -94], art: collar, loose: 0.1 },
  { id: 'cord', on: 'hat', at: [-88, 10], art: cord, loose: 0.9, hang: true },
  { id: 'bead', on: 'cord', at: [0, 62], art: bead, loose: 0.9 },
  { id: 'hat', on: 'head', at: [0, -58], art: { front: hat, back: turned(hat) }, loose: 0.25 },
  { id: 'wrist', role: 'bag', on: 'foreA', at: [0, 20], art: purse, show: '', hang: true, loose: 0.6 },
  { id: 'purse', on: 'handA', at: [2, 24], art: purse, hang: true, loose: 0.6 },
  { id: 'glass', on: 'handA', at: [8, 24], art: glass, show: '', hang: true, loose: 0.1 },
  ...arm('A', -7, -80),
]

// ---- six moods, each a tenth of what others would make of it

/** Both hands in front, around the purse: how one stands in somebody else's hall. */
const waiting = { jaw: 0, armA: 4, foreA: -84, handA: 16, armB: -8, foreB: -66, handB: 12 }
const moods = {
  curious: {
    turn: { ...waiting, stand: 0, body: 2, head: 4, hat: 0, brow: -9 }, show: { handA: 'hold', handB: 'hold', jaw: 'flat' },
    lid: 0.24, look: [0.6, 0.3],
  },
  // One hand has let go and is on its way to the counter. It will not touch anything.
  tempted: {
    turn: { ...waiting, stand: 1, body: 7, head: 3, hat: -11, armB: -44, foreB: -38, handB: -8 },
    move: { head: [6, -3] }, show: { handA: 'hold', handB: 'open', jaw: 'smile' }, lid: 0.22, under: 0.12, pupil: 1.2, look: [0.9, 0.45],
  },
  // Smaller: the head goes down between the shoulders, the hat over the eyes, the purse to the chest.
  offended: {
    turn: { ...waiting, stand: 0, body: -3, head: 9, hat: 6, brow: -14, skirt: 0, armA: 32, foreA: -146, handA: -6, armB: 20, foreB: -128, handB: -4 },
    move: { head: [-4, 13], hat: [0, 5], brow: [0, 1], trunk: [-4, 0] }, show: { handA: 'hold', handB: 'hold' }, lid: 0.5, under: 0.1, pupil: 1, look: [0.5, 0.8],
  },
  // On tiptoe, and the hat a hand's width higher still.
  shocked: {
    turn: { ...waiting, stand: 0, body: -3, head: -6, hat: -4, armA: 12, foreA: -58, handA: 10, armB: -40, foreB: -78, handB: -20 },
    move: { trunk: [-2, -10], hat: [0, -17], brow: [0, -3] }, show: { handA: 'hold', handB: 'spread', jaw: 'open', legA: 'toes', legB: 'toes' }, lid: 0,
  },
  // One foot is turned to the door already; two fingers at the brim, for having taken your time.
  leaving: {
    turn: { ...waiting, stand: -1, body: -4, head: 8, hat: 3, armB: -104, foreB: -48, handB: 26 },
    show: { handA: 'hold', handB: 'pinch', legA: 'away', collar: 'shut' }, lid: 0.45, look: [0.6, 0.5],
  },
  // The brim goes up, and for a moment there is a face.
  delighted: {
    turn: { ...waiting, stand: 0, body: -1, head: -8, hat: -17, armB: -38, foreB: -104, handB: 6 },
    move: { trunk: [0, -5], head: [2, -3] }, show: { handA: 'hold', handB: 'open', legA: 'toes', legB: 'toes' }, lid: 0.2, under: 0.42, pupil: 1.25,
  },
} satisfies FigureDef['moods']

// ---- what the scene needs. A stance is held with `rig.strike` for as long as it takes; an act plays the same by itself.

/** One pose over another. */
const over = (under: Pose, pose: Pose): Pose => ({
  ...under, ...pose,
  turn: { ...under.turn, ...pose.turn }, move: { ...under.move, ...pose.move }, show: { ...under.show, ...pose.show },
})

const offer: Pose = {
  turn: { ...waiting, stand: 0, body: 3, head: 5, hat: -5, long1: -77, long2: -3, long3: -4, long4: -5, long5: -4, handL: -4 },
  show: { armB: '', foreB: '', handB: '', long: 'sleeve', handL: 'open', handA: 'hold' },
}

/** The purse lies in one hand, the other one is at the clasp. */
const purseUp: Pose = {
  turn: { stand: 0, body: 4, head: 9, hat: 0, armA: -14, foreA: -70, handA: 2, armB: -4, foreB: -40, handB: 10 },
  show: { handA: 'open', handB: 'open', purse: 'held' },
}
const purseOpen = over(purseUp, { turn: { body: 5, head: 12, armB: -46, foreB: -84, handB: 30 }, show: { handB: 'pinch', purse: 'open' } })
const purseLook = over(purseOpen, { turn: { body: 11, head: 25, hat: 4, armB: -4, foreB: -62, handB: 24 }, move: { head: [5, 2] }, show: { handB: 'open' } })

const buttoning: Pose = {
  turn: { stand: 0, body: -2, head: -11, hat: 2, armA: -8, foreA: -128, handA: -14, armB: -18, foreB: -122, handB: -14 },
  show: { handA: 'pinch', handB: 'pinch', purse: '', bag: 'shut' },
}
const buttoned = over(moods.curious, { turn: { body: 0, head: 8, hat: 3 }, show: { collar: 'shut' } })

/** Seated on something 66 high, whose middle is 52 behind the feet. */
const stoop = (x: number, y: number, look: Pose = {}): Pose => over({
  turn: { stand: 0, body: 13, head: 8, hat: -2, skirt: 0, armA: 38, foreA: -12, handA: 10, armB: -26, foreB: -52, handB: 20 },
  move: { trunk: [x, y] }, show: { skirt: y > 12 ? 'stoop' : 'hang', legA: y > 12 ? 'bent' : 'flat', legB: y > 12 ? 'bent' : 'flat', handA: 'open', handB: 'open', purse: '', bag: 'shut' },
}, look)
const back: Pose = { turn: { cord: 0 }, move: { cord: [176, 0] }, show: { head: 'back', hat: 'back', jaw: '', brow: '' } }
const seated: Pose = {
  turn: { stand: 0, body: -1, head: 3, hat: 0, skirt: 0, armA: -4, foreA: -46, handA: 8, armB: -14, foreB: -40, handB: 10 },
  move: { trunk: [-50, 36], legA: [20, 0] }, show: { skirt: 'lap', legA: 'bent', legB: 'bent', handA: 'cover', handB: 'cover', purse: '', bag: '', collar: 'shut', jaw: 'flat' }, lid: 1,
}
/** In both hands, as one holds something that is not for sale. */
const tea = over(seated, {
  turn: { body: 3, head: 9, hat: -3, armA: 2, foreA: -108, handA: 2, armB: -2, foreB: -100, handB: 4 }, show: { handA: 'hold', handB: 'hold', glass: 'tea' },
})
/** One hand lets go and undoes the top button. */
const untying = over(tea, { turn: { body: -1, head: -8, hat: -3, armB: -18, foreB: -126, handB: -14 }, show: { handB: 'pinch' } })
const opened = over(tea, { turn: { head: 6 }, show: { collar: 'open' } })
/** The hat goes back, and there is somebody; and then they open their eyes. */
const lifted = over(opened, { turn: { body: 0, head: -3, hat: -15, brow: -9 }, show: { jaw: 'flat' } })
const awake = over(lifted, { show: { jaw: 'smile' }, lid: 0.2, under: 0.14, pupil: 1.2, look: [0.9, 0.05] })
const sip = over(opened, { turn: { body: 0, head: -9, hat: -10, armA: -14, foreA: -130, armB: -18, foreB: -120, handA: 26, handB: 20 }, lid: 0.8 })

// Called back, with the door in front of them and the shop behind.
const halted = over(moods.curious, { turn: { body: -1, head: -3, hat: -2, armA: 6, foreA: -40, armB: 0, foreB: -34 }, move: { head: [0, 2] }, show: { collar: 'shut' } })
const glance = over(over(halted, back), { turn: { body: -2, head: 2 } })
/** “Me?” */
const me = over(buttoned, { turn: { body: -2, head: -3, hat: -7, armA: 6, foreA: -40, armB: -66, foreB: -146, handB: -10 }, show: { handB: 'heart' } })

export const stances = { offer, purseUp, purseOpen, purseLook, buttoning, buttoned, halted, glance, me, seated, tea, untying, opened, lifted, awake, sip } satisfies Record<string, Pose>

/**
 * The last minute of the week, from the moment they sit: `[seconds, stance]` for `rig.strike`, and `[seconds, light]` with
 * straight lines between, for `dawning`. The longest pause is the one with a single star in it.
 */
export const dawn = {
  seconds: 11,
  stances: [[0, 'seated'], [0.6, 'tea'], [1.9, 'untying'], [2.8, 'opened'], [8.3, 'lifted'], [10, 'awake']],
  light: [[2.8, 0], [3.3, 0.06], [4.7, 0.06], [6, 0.32], [8.6, 0.8], [9.6, 0.95], [10.1, 1]],
} satisfies { seconds: number; stances: [number, keyof typeof stances][]; light: [number, number][] }

const acts: Record<string, Act> = {
  purse: {
    length: 4.4,
    beats: [
      { at: 0, pose: purseUp }, { at: 0.75, pose: purseOpen, push: { cord: 90 } }, { at: 1.25, pose: purseLook },
      { at: 3.1, pose: purseOpen }, { at: 3.5, pose: purseUp, push: { cord: -90 } },
    ],
  },
  button: { length: 2.4, beats: [{ at: 0, pose: buttoning }, { at: 1.15, pose: over(buttoning, { turn: { head: -4 }, show: { collar: 'shut' } }) }, { at: 1.7, pose: buttoned }] },
  // A look at the stool, half way down, a pause to hear whether it minds, and the rest.
  sit: {
    length: 4,
    beats: [
      { at: 0, pose: stoop(0, 0, over(back, { turn: { body: 2, head: -8, armA: 20 } })) },
      { at: 0.8, pose: stoop(-12, 7) }, { at: 1.2, pose: stoop(-22, 14) }, { at: 1.55, pose: stoop(-34, 22) }, { at: 1.85, pose: stoop(-43, 29, { turn: { head: 2, hat: -6 } }) },
      { at: 2.6, pose: over(seated, { turn: { body: 6 } }), push: { cord: -80 } }, { at: 3, pose: seated },
    ],
  },
  /** Pays at once, whatever it costs. */
  own: {
    length: 2.7,
    beats: [
      { at: 0, pose: purseUp }, { at: 0.35, pose: over(purseOpen, { turn: { head: 16 } }) },
      { at: 1, pose: over(moods.tempted, { turn: { hat: -3 }, show: { handB: 'pinch' } }) }, { at: 1.75, pose: over(moods.tempted, { turn: { hat: -8 }, show: { handB: 'open' } }) }, { at: 2.1, pose: moods.curious },
    ],
  },
  call: { length: 3.4, beats: [{ at: 0, pose: halted, push: { cord: -420, skirt: 90, body: 40 } }, { at: 1.5, pose: glance }] },

  // What everybody does, done so that nobody is disturbed by it.
  hop: { length: 0.8, beats: [{ at: 0, pose: { move: { trunk: [0, -7] }, show: { legA: 'toes', legB: 'toes' } }, push: { cord: 160 } }, { at: 0.35, pose: {}, push: { cord: -200, skirt: -40 } }] },
  nod: { length: 0.95, beats: [{ at: 0, pose: { turn: { head: 13, body: 4 } }, push: { cord: 90 } }, { at: 0.5, pose: {} }] },
  shake: { length: 1, beats: [{ at: 0, pose: { turn: { head: -2, hat: 3 } }, push: { cord: -160 } }, { at: 0.3, pose: { turn: { head: 6, hat: -1 } }, push: { cord: 220 } }, { at: 0.6, pose: {} }] },
  gasp: { length: 1.3, beats: [{ at: 0, mood: 'shocked', push: { hat: -40, cord: -260 } }] },
  lean: { length: 1.1, beats: [{ at: 0, pose: { turn: { stand: 2, body: 8, head: 6, hat: -6 } } }] },
  shrug: { length: 1.1, beats: [{ at: 0, pose: { turn: { body: -1, head: 2, armB: -20, foreB: -76, handB: 10 }, move: { head: [0, 7], armA: [0, -4], armB: [0, -4] }, show: { handB: 'open' } } }] },
  shout: { length: 1, beats: [{ at: 0, pose: { turn: { head: -7, hat: -6 }, move: { head: [0, -3] } } }] },
  laugh: { length: 1.2, beats: [0, 0.3, 0.6].map((at, i) => ({ at, mood: 'delighted' as const, pose: { move: { trunk: [0, i % 2 ? -5 : -1] as const, head: [2, i % 2 ? 0 : 4] as const } }, push: { cord: i % 2 ? 90 : -90 } })) },
  stagger: { length: 1.2, beats: [{ at: 0, pose: { turn: { stand: -4, body: -3, head: 6 } }, push: { cord: 420 } }, { at: 0.5, pose: {} }] },
  faint: { length: 1.6, beats: [{ at: 0, pose: stoop(-8, 9) }, { at: 0.9, pose: {} }] },
  bow: { length: 1.3, beats: [{ at: 0, pose: { turn: { body: 16, head: 12, hat: 3 } } }] },
  // Very still: the bead moves, or a finger.
  idleShift: { length: 1.8, beats: [{ at: 0, push: { cord: 60 }, pose: { turn: { stand: 0.8 } } }] },
  idleNod: { length: 1.4, beats: [{ at: 0, pose: { turn: { head: 9 } } }] },
  idleBreathe: { length: 2, beats: [{ at: 0, pose: { move: { head: [0, -2], armA: [0, -2] } } }, { at: 0.9, pose: { move: { head: [0, 3] } } }] },
  idleBrow: { length: 1.2, beats: [{ at: 0, pose: { show: { handB: 'open' } } }, { at: 0.5, pose: {} }] },
}

/** With the light through it. The hat sits further back: there is no more reason to hide. */
const lit: FigureDef = {
  id: 'buyer2',
  name: 'The Buyer, with light',
  tall: 358,
  breath: [0.2, 0.8],
  calm: 1.4,
  glides: true,
  parts: parts.map((part) => (part.id === 'hat' ? { ...part, turn: -13, at: [-4, -62] } : part)),
  moods: { ...moods, shocked: { ...moods.shocked, turn: { ...moods.shocked.turn, hat: 3 }, move: { ...moods.shocked.move, hat: [2, -11] } } },
  acts,
}

const buyer: FigureDef = {
  id: 'buyer',
  name: 'The Buyer',
  tall: 358,
  unlit: true,
  breath: [0.16, 0.5],
  calm: 1.7,
  glides: true,
  parts,
  moods,
  acts,
}

export const figures: FigureDef[] = [buyer, lit]
