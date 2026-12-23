// The frame of a card: one piece of dyed leather, lit from behind, with a slide in its window. Text is set by the view.
import { makeCanvas, type Canvas, type Ctx } from './canvas.ts'
import { press } from './cloth.ts'
import { painted } from './hide.ts'
import { typeDye, type CardType } from './palette.ts'
import { curve, limb, loop, moved, oval, type Pt } from './path.ts'
import { drawSlide, slideSize, slideWindow } from './slide.ts'
import type { Art, Hole, Patch, Row, Sheet, SlideDef } from './types.ts'

export type Rarity = 'C' | 'U' | 'R' | 'S'
/** `rows: 2` is a taller strip for a long name. */
export type CardFace = { type: CardType; rarity: Rarity; rows?: 1 | 2; slide?: SlideDef } | { junk: true; slide?: SlideDef } | { back: true }

/** Card units: draw at any scale, about 150 pixels wide in the hand. */
export const cardSize = { w: 240, h: 336 }

/** Where the view puts text and ribbon, in card units. */
export const cardLayout = {
  window: { x: 32, y: 30, w: 176, h: 167.2 },
  name: { x: 120, y: 214, w: 176, h: 26, colour: '#2a1220' },
  /** The name when it takes two rows. */
  longName: { x: 120, y: 209, w: 176, h: 40, colour: '#2a1220' },
  effect: { x: 120, y: 273, w: 176, h: 58, colour: '#ffd977' },
  /** The ribbon is threaded through two slits here and hangs over the edge. */
  ribbon: { x: 44, y: 14 },
} as const

export function drawCard(ctx: Ctx, face: CardFace, scale: number): void {
  const { w, h } = cardSize
  const hide = painted(artOf(face), scale)
  const lit = makeCanvas(w * scale, h * scale), layer = makeCanvas(w * scale, h * scale)
  layer.ctx.scale(scale, scale)
  layer.ctx.drawImage(hide.canvas, hide.x, hide.y, hide.w, hide.h)
  lit.ctx.save()
  lit.ctx.scale(scale, scale)
  paintLamp(lit.ctx)
  lit.ctx.restore()
  press(lit.ctx, layer.canvas)
  keepInside(lit.ctx, layer.canvas)
  if ('slide' in face && face.slide) {
    const { x, y, w: wide, h: high } = cardLayout.window
    lit.ctx.save()
    lit.ctx.scale(scale, scale)
    lit.ctx.globalCompositeOperation = 'destination-over'
    lit.ctx.translate(x + wide / 2, y + high / 2)
    lit.ctx.scale(wide / slideSize.w, high / slideSize.h)
    drawSlide(lit.ctx, face.slide, (scale * wide) / slideSize.w)
    lit.ctx.restore()
  }
  ctx.drawImage(lit.canvas, 0, 0, w, h)
}

function paintLamp(ctx: Ctx): void {
  const { w, h } = cardSize
  const g = ctx.createRadialGradient(w / 2, h * 0.36, 20, w / 2, h * 0.42, h * 0.66)
  g.addColorStop(0, '#fffaf0')
  g.addColorStop(0.5, '#ffeec9')
  g.addColorStop(1, '#e0a98f')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
}

function keepInside(ctx: Ctx, mask: Canvas): void {
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalCompositeOperation = 'destination-in'
  ctx.drawImage(mask, 0, 0)
  ctx.restore()
}

// ---- outlines

const inset = 12

/** One tooth of an edge, from 0 to 1 along it, `y` outwards. */
const teeth: Record<CardType, { pitch: number; depth: number; points: Pt[] }> = {
  PRICE: { pitch: 18, depth: 8, points: [[0.2, 0], [0.27, 1], [0.73, 1], [0.8, 0]] },
  CHARM: { pitch: 21, depth: 9, points: [0, 1, 2, 3, 4, 5, 6].map((i): Pt => [0.5 - 0.5 * Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6)]) },
  SCHEME: { pitch: 17, depth: 10, points: [[0, 0], [0.5, 1], [1, 0]] },
}

function edged(type: CardType): string {
  const { pitch, depth, points } = teeth[type]
  const w = cardSize.w - 2 * inset, h = cardSize.h - 2 * inset
  const out: string[] = []
  const side = (x: number, y: number, dx: number, dy: number, length: number) => {
    const count = Math.round(length / pitch)
    for (let i = 0; i < count; i++) for (const [t, up] of points) {
      const along = ((i + t) / count) * length
      out.push(`${(x + dx * along + dy * up * depth).toFixed(2)},${(y + dy * along - dx * up * depth).toFixed(2)}`)
    }
  }
  side(inset, inset, 1, 0, w)
  side(inset + w, inset, 0, 1, h)
  side(inset + w, inset + h, -1, 0, w)
  side(inset, inset + h, 0, -1, h)
  return `M${out.join('L')}Z`
}

const frameAt = (by: number) => {
  const x = by, y = by, r = cardSize.w - by, b = cardSize.h - by
  return `M${x},${y}L${r},${y}L${r},${b}L${x},${b}Z`
}

const windowPath = moved(slideWindow, {
  x: cardLayout.window.x + cardLayout.window.w / 2, y: cardLayout.window.y + cardLayout.window.h / 2, size: cardLayout.window.w / slideSize.w,
})

// ---- borders

interface Border { rows: Row[]; holes?: Hole[]; patches?: Patch[] }

const corners = (by: number): Pt[] => [[by, by], [cardSize.w - by, by], [cardSize.w - by, cardSize.h - by], [by, cardSize.h - by]]

const borders: Record<Rarity, Border> = {
  C: { rows: [{ d: frameAt(20), gap: 10, r: 2 }] },
  U: { rows: [{ d: frameAt(18.5), gap: 8.6, r: 1.7 }, { d: frameAt(25.5), gap: 8.6, r: 1.7 }] },
  R: {
    rows: [{ d: frameAt(21.5), gap: 9.3, r: [3], shape: ['drop', 'round'] }],
    holes: corners(21.5).map(([x, y]) => ({ x, y, r: 4.6, shape: 'star' })),
  },
  S: {
    patches: [{ d: `${frameAt(15.5)}${frameAt(28)}`, dye: 'saffron', ink: 2.2 }],
    rows: [{ d: frameAt(21.8), gap: 11.4, r: 4, shape: ['diamond', 'round'] }, { d: frameAt(18.2), gap: 5.7, r: 0.9 }, { d: frameAt(25.4), gap: 5.7, r: 0.9 }],
    holes: corners(21.8).map(([x, y]) => ({ x, y, r: 6, shape: 'star' })),
  },
}

function artOf(face: CardFace): Art {
  if ('back' in face) return back
  if ('junk' in face) return junk
  const { type, rarity, rows = 1 } = face
  return (fronts[`${type}${rarity}${rows}`] ??= front(type, rarity, rows))
}
const fronts: Record<string, Art> = {}

function front(type: CardType, rarity: Rarity, nameRows: 1 | 2): Art {
  const { rows, holes = [], patches = [] } = borders[rarity]
  const frame: Sheet = { d: `${edged(type)}${windowPath}`, dye: typeDye[type], rows, holes, patches }
  return [frame, nameRows === 1 ? label : longLabel]
}

/** The strip the name is written on, sewn over the lower edge of the window. */
const label: Sheet = {
  d: loop('22,202! 70,200 120,199 170,200 218,202! 212,214! 218,227! 170,229 120,230 70,229 22,227! 28,214!'),
  dye: 'bone',
  ink: 3.4,
  edge: 0.7,
  holes: [{ x: 33, y: 214, r: 1.8 }, { x: 207, y: 214, r: 1.8 }],
}

const longLabel: Sheet = {
  ...label,
  d: loop('22,188! 70,186 120,185 170,186 218,188! 211,209! 218,231! 170,233 120,234 70,233 22,231! 29,209!'),
  holes: [{ x: 34, y: 209, r: 1.8 }, { x: 206, y: 209, r: 1.8 }],
}

const junk: Art = [
  {
    d: `${loop('14,20! 34,14 58,19 82,12 104,17! 112,11 150,16 182,12 206,18 226,13! 222,46 229,80 223,112 230,150! 224,190 230,232 222,268 228,300 221,324! 196,319 176,326! 150,318 118,325 92,319! 66,326 40,320 16,325! 20,290 12,262! 18,220 11,180 17,130 12,84 19,50')}${windowPath}`,
    dye: ['#f7e7c4', '#d9b98a'],
    ink: 3.2,
    lines: [
      { d: curve('60,322 74,280 66,246 82,232'), w: 1.4 },
      { d: curve('222,250 196,262 188,290 168,322'), w: 1.4 },
      { d: curve('12,250 34,244 44,252'), w: 1.2 },
      { d: curve('40,234 96,236 150,233 200,235'), w: 1.6 },
    ],
  },
  { d: loop('22,16! 62,8! 68,24! 28,34!'), dye: 'saffron', ink: 2.6, rows: [{ d: 'M30,25L62,17', gap: 6.4, r: 1.2 }] },
]

const back: Art = (() => {
  const x = cardSize.w / 2, y = cardSize.h / 2
  const ray = (r: number, count: number, size: number, shape: Row['shape'] = 'drop'): Row => ({ d: oval(x, y, r), gap: (2 * Math.PI * r) / count, r: size, shape: shape! })
  const lamp: Sheet[] = [
    { d: limb([[x, y - 52, 2], [x, y - 34, 2]]), dye: 'saffron', ink: 2 },
    { d: loop(`${x - 9},${y - 36}! ${x + 9},${y - 36}! ${x + 13},${y - 26} ${x + 27},${y - 10} ${x + 26},${y + 8} ${x + 14},${y + 22} ${x + 7},${y + 28}! ${x - 7},${y + 28}! ${x - 14},${y + 22} ${x - 26},${y + 8} ${x - 27},${y - 10} ${x - 13},${y - 26}`), dye: 'saffron', holes: [{ x, y: y - 2, r: 10, shape: 'star' }], rows: [{ d: curve(`${x - 16},${y + 14} ${x},${y + 17} ${x + 16},${y + 14}`), gap: 8, r: 1.8 }, { d: curve(`${x - 12},${y - 22} ${x},${y - 24} ${x + 12},${y - 22}`), gap: 8, r: 1.8 }] },
    { d: loop(`${x - 6},${y + 28}! ${x + 6},${y + 28}! ${x},${y + 46}!`), dye: 'madder', ink: 2.8 },
  ]
  return [
    {
      d: edged('CHARM'),
      dye: ['#4a2350', '#2a1236'],
      patches: [
        { d: `${frameAt(16)}${frameAt(27)}`, dye: 'madder', ink: 2.2 },
        { d: oval(x, y, 62), dye: 'indigo', ink: 2.4 },
      ],
      rows: [
        { d: frameAt(21.5), gap: 9.3, r: 2.4, shape: ['diamond', 'round'] },
        ray(56, 24, 2), ray(72, 24, 3.6), ray(84, 24, 1.5, 'round'), ray(95, 24, 2.6, 'diamond'),
        ...[44, 292].map((at): Row => ({ d: `M42,${at}L198,${at}`, gap: 13, r: 3.4, shape: ['star', 'round'] })),
        ...[56, 280].map((at): Row => ({ d: `M42,${at}L198,${at}`, gap: 7.8, r: 1.3 })),
      ],
    },
    ...lamp,
  ]
})()
