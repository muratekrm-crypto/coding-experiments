// Contact sheets, for looking at our own work. Used by `npm run sheet` and by `sheet.html` on the dev server; not part of the game.
import { bloom, paintCloth, press } from './cloth.ts'
import { makeCanvas, type Canvas, type Ctx } from './canvas.ts'
import { drawFigure } from './figure.ts'
import { cardLayout, cardSize, drawCard, type CardFace } from './frame.ts'
import { hand, handNames } from './hands.ts'
import { boxOfArt, painted, type Look } from './hide.ts'
import type { Lamp } from './palette.ts'
import { prop, propNames } from './props.ts'
import { ribbons } from './ribbons.ts'
import { createRig } from './rig.ts'
import { shopSigns } from './shopsigns.ts'
import { drawSign } from './sign.ts'
import { signs } from './signs.ts'
import { drawSlide, slideSize } from './slide.ts'
import { moods, type Art, type FigureDef, type RibbonArt, type ShopSignDef, type SignDef, type SlideDef } from './types.ts'

export interface Request {
  kind: string
  /** Groups (file names) or ids. */
  names: string[]
  day?: Lamp
  /** Everything solid black. */
  black?: boolean
  /** Quarter size, to see what is left of a drawing on a small screen. */
  quarter?: boolean
  /** Mirrored, as customers stand on the stage. */
  flip?: boolean
  scale?: number
  frames?: number
  every?: number
  mood?: (typeof moods)[number]
}

interface Cell { w: number; h: number; label?: string; draw(ctx: Ctx, scale: number): void; house?: boolean }

type Module = Record<string, unknown>
const files: Record<string, Record<string, Module>> = {
  figures: import.meta.glob<Module>('./figures/*.ts', { eager: true }),
  slides: import.meta.glob<Module>('./slides/*.ts', { eager: true }),
  goods: import.meta.glob<Module>('./goods/*.ts', { eager: true }),
  sets: import.meta.glob<Module>('./sets/*.ts', { eager: true }),
}

/** Everything in the named groups, plus everything with a named id. */
function pick<T extends { id: string }>(kind: string, names: string[]): T[] {
  const found: T[] = []
  for (const [path, module] of Object.entries(files[kind] ?? {})) {
    const group = path.replace(/^.*\/|\.ts$/g, '')
    const list = Object.values(module).filter(Array.isArray).flat() as T[]
    found.push(...(!names.length || names.includes(group) ? list : list.filter((def) => names.includes(def.id))))
  }
  if (!found.length) throw new Error(`sheet: nothing called ${names.join(', ')} in ${kind}`)
  return found
}

const kinds: Record<string, (r: Request, look: Look) => { cells: Cell[]; across: number }> = {
  figures(r, look) {
    const defs = pick<FigureDef>('figures', r.names)
    const cells = defs.flatMap((def) => (r.mood ? [r.mood] : moods).map((mood): Cell => ({
      w: 410, h: 480, label: `${def.name}: ${mood}`,
      draw(ctx, scale) { stand(ctx, r.flip ? 225 : 185, 442, r.flip); drawFigure(ctx, createRig(def, mood), scale, { dark: look.dark || def.unlit }) },
    })))
    return { cells, across: r.mood ? Math.min(6, defs.length) : defs.length === 1 ? 3 : 6 }
  },
  strip(r, look) {
    const [id = '', act = 'hop'] = r.names
    const def = pick<FigureDef>('figures', [id])[0]!
    const rig = createRig(def, r.mood ?? 'curious')
    const count = r.frames ?? 12, every = r.every ?? 0.06
    rig.step(0.5)
    if ((moods as readonly string[]).includes(act)) rig.setMood(act as (typeof moods)[number])
    else if (act === 'walk') rig.travel(-140, 0.72)
    else rig.kick(act)
    const cells = Array.from({ length: count }, (_, i): Cell => ({
      w: 380, h: 480, label: `${act} ${(i * every).toFixed(2)} s`,
      draw(ctx, scale) {
        if (i) rig.step(every)
        stand(ctx, act === 'walk' ? 260 : 170, 442, r.flip)
        drawFigure(ctx, rig, scale, { dark: look.dark || def.unlit })
      },
    }))
    return { cells, across: 6 }
  },
  slides: (r) => ({
    cells: pick<SlideDef>('slides', r.names).map((def): Cell => ({
      w: slideSize.w + 24, h: slideSize.h + 44, label: def.id, house: true,
      draw(ctx, scale) { ctx.translate(slideSize.w / 2 + 12, slideSize.h / 2 + 12); drawSlide(ctx, def, scale) },
    })),
    across: 6,
  }),
  cards: (r) => ({ cells: pick<SlideDef>('slides', r.names).map((slide, i) => card({ type: cardTypes[i % 3]!, rarity: 'C', slide }, slide.id)), across: 6 }),
  frames(r) {
    const slide = pick<SlideDef>('slides', r.names.length ? r.names : ['special'])[0]!
    const faces = cardTypes.flatMap((type) => (['C', 'U', 'R', 'S'] as const).map((rarity) => card({ type, rarity, slide }, `${type} ${rarity}`)))
    return { cells: [...faces, card({ junk: true, slide }, 'junk'), card({ back: true }, 'back')], across: 7 }
  },
  goods: (r, look) => ({ cells: pick<{ id: string; art: Art }>('goods', r.names).map((g) => piece(g.id, g.art, look)), across: 4 }),
  sets: (r, look) => ({ cells: pick<{ id: string; art: Art }>('sets', r.names).map((g) => piece(g.id, g.art, look)), across: 4 }),
  props: (r, look) => ({ cells: propNames.filter((n) => !r.names.length || r.names.includes(n)).map((n) => piece(n, prop(n), look)), across: 6 }),
  signs: (r) => ({ cells: signs.filter((s) => !r.names.length || r.names.includes(s.id)).map(signCell), across: 9 }),
  ribbons: (r) => ({ cells: ribbons.filter((g) => !r.names.length || r.names.includes(g.id)).map(ribbonCell), across: 6 }),
  shopsigns: (r, look) => ({ cells: shopSigns.filter((g) => !r.names.length || r.names.includes(g.id)).map((g) => shopSignCell(g, look)), across: 5 }),
  hands: (r, look) => ({ cells: handNames.filter((n) => !r.names.length || r.names.includes(n)).map((n) => piece(n, hand(n), look)), across: 5 }),
}

const cardTypes = ['PRICE', 'CHARM', 'SCHEME'] as const

/** A card with sample words, to judge how much room they get. */
function card(face: CardFace, label: string): Cell {
  return {
    w: cardSize.w + 16, h: cardSize.h + 36, label, house: true,
    draw(ctx, scale) {
      ctx.translate(8, 8)
      drawCard(ctx, face, scale)
      if ('back' in face) return
      const { name, effect } = cardLayout
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = '400 21px "Rakkas"'
      ctx.fillStyle = name.colour
      ctx.fillText('Special Price', name.x, name.y + 1)
      ctx.font = '400 40px "Rakkas"'
      ctx.fillStyle = 'junk' in face ? name.colour : effect.colour
      ctx.fillText('+25', effect.x, effect.y)
    },
  }
}

/** One sign at four sizes on paper, on dyed hide and on dark wood. */
function signCell(def: SignDef): Cell {
  const grounds = [{ ground: '#ffe9a3', fill: '#1a0b12', outline: 0 }, { ground: '#b5193f', fill: '#ffd977', outline: 1 }, { ground: '#1c0d1f', fill: '#fff0cf', outline: 1 }]
  return {
    w: 208, h: 270, label: def.id, house: true,
    draw(ctx, scale) {
      grounds.forEach(({ ground, fill, outline }, row) => {
        const y = row * 82
        ctx.fillStyle = ground
        ctx.fillRect(0, y, 208, 82)
        let x = 4
        for (const size of [64, 32, 24, 18]) {
          const picture = drawSign(def, size, { fill, outline: outline * (size > 40 ? 5 : 3.6), scale })
          const w = picture.width / scale, h = picture.height / scale
          ctx.drawImage(picture, Math.round(x + size * 0.625 - w / 2), Math.round(y + 41 - h / 2), w, h)
          x += size * 1.25 + 9
        }
      })
    },
  }
}

const drawArt = (ctx: Ctx, art: Art, scale: number, look: Look = {}) => {
  const p = painted(art, scale, look)
  ctx.drawImage(p.canvas, p.x, p.y, p.w, p.h)
}

/** A ribbon on a card of the hand (132 pixels wide) and, larger, on the corner it is tied to. */
function ribbonCell(def: RibbonArt, i: number): Cell {
  const type = cardTypes[i % 3]!, slide = pick<SlideDef>('slides', [])[i]!
  return {
    w: 330, h: 224, label: def.id, house: true,
    draw(ctx, scale) {
      for (const { x, size, w } of [{ x: 6, size: 0.55, w: 150 }, { x: 158, size: 1.1, w: 170 }]) {
        ctx.save()
        ctx.beginPath()
        ctx.rect(x - 6, 0, w, 196)
        ctx.clip()
        ctx.translate(x, 10)
        ctx.scale(size, size)
        drawCard(ctx, { type, rarity: 'C', slide }, scale * size)
        ctx.translate(cardLayout.ribbon.x, cardLayout.ribbon.y)
        drawArt(ctx, def.art, scale * size)
        ctx.restore()
      }
    },
  }
}

/** A shop sign on its bracket, and 60 pixels wide. */
function shopSignCell(def: ShopSignDef, look: Look): Cell {
  return {
    w: 300, h: 210, label: def.id,
    draw(ctx, scale) {
      for (const { x, y, size } of [{ x: 120, y: 48, size: 1 }, { x: 258, y: 90, size: 0.4 }]) {
        ctx.save()
        ctx.translate(x, y)
        ctx.scale(size, size)
        drawArt(ctx, prop('bracket'), scale * size, look)
        drawArt(ctx, def.art, scale * size, look)
        ctx.restore()
      }
    },
  }
}

const stand = (ctx: Ctx, x: number, y: number, flip?: boolean) => { ctx.translate(x, y); if (flip) ctx.scale(-1, 1) }

function piece(id: string, art: Art, look: Look): Cell {
  const box = boxOfArt(art)
  const w = Math.max(150, box.w + 40), h = Math.max(150, box.h + 60)
  return {
    w, h, label: id,
    draw(ctx, scale) {
      ctx.translate(w / 2 - box.x - box.w / 2, (h - 16) / 2 - box.y - box.h / 2)
      drawArt(ctx, art, scale, look)
    },
  }
}

export function render(r: Request): Canvas {
  const kind = kinds[r.kind]
  if (!kind) throw new Error(`sheet: no kind "${r.kind}", there are ${Object.keys(kinds).join(', ')}`)
  const { cells, across } = kind(r, { dark: r.black ?? false })
  const scale = r.scale ?? (cells.length <= 6 ? 1.5 : 1)
  const w = Math.max(...cells.map((c) => c.w)), h = Math.max(...cells.map((c) => c.h)), gap = 6
  const columns = Math.min(across, cells.length), rows = Math.ceil(cells.length / columns)
  const { canvas, ctx } = makeCanvas((columns * (w + gap) + gap) * scale, (rows * (h + gap) + gap) * scale)
  ctx.fillStyle = '#1c0d1f'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  cells.forEach((cell, i) => {
    const picture = paintCell(cell, w, h, scale, r.day ?? 'mon')
    ctx.drawImage(picture, Math.round((gap + (i % columns) * (w + gap)) * scale), Math.round((gap + Math.floor(i / columns) * (h + gap)) * scale))
  })
  return r.quarter ? shrink(canvas) : canvas
}

function paintCell(cell: Cell, w: number, h: number, scale: number, day: Lamp): Canvas {
  const ground = makeCanvas(w * scale, h * scale)
  const ctx = ground.ctx
  const draw = (to: Ctx) => {
    to.save()
    to.scale(scale, scale)
    to.translate((w - cell.w) / 2, h - cell.h)
    cell.draw(to, scale)
    to.restore()
  }
  if (cell.house) {
    ctx.fillStyle = '#241030'
    ctx.fillRect(0, 0, w * scale, h * scale)
    draw(ctx)
  } else {
    ctx.save()
    ctx.scale(scale, scale)
    paintCloth(ctx, w, h, day)
    ctx.restore()
    const hide = makeCanvas(w * scale, h * scale)
    draw(hide.ctx)
    press(ctx, hide.canvas)
    bloom(ctx, ground.canvas, 14 * scale, 0.2)
  }
  if (cell.label) {
    ctx.font = `700 ${13 * scale}px "Alegreya Sans", sans-serif`
    ctx.textAlign = 'center'
    ctx.fillStyle = cell.house ? '#efc98d' : '#1a0b12'
    ctx.fillText(cell.label, (w * scale) / 2, (h - 9) * scale)
  }
  return ground.canvas
}

function shrink(from: Canvas): Canvas {
  const { canvas, ctx } = makeCanvas(from.width / 4, from.height / 4)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(from, 0, 0, canvas.width, canvas.height)
  return canvas
}

/** `sheet.html?kind=figures&names=ref&day=tue&black` */
export function requestOf(query: URLSearchParams): Request {
  const number = (key: string) => (query.has(key) ? { [key]: Number(query.get(key)) } : {})
  const text = (key: string) => (query.has(key) ? { [key]: query.get(key) } : {})
  const flag = (key: string) => (query.has(key) ? { [key]: true } : {})
  return {
    kind: query.get('kind') ?? 'figures',
    names: (query.get('names') ?? '').split(/[ ,]+/).filter(Boolean),
    ...text('day'), ...text('mood'), ...flag('black'), ...flag('quarter'), ...flag('flip'),
    ...number('scale'), ...number('frames'), ...number('every'),
  }
}

/** The sheet as a page canvas. */
export function show(query: string): HTMLCanvasElement {
  const picture = render(requestOf(new URLSearchParams(query)))
  const canvas = document.createElement('canvas')
  canvas.width = picture.width
  canvas.height = picture.height
  canvas.getContext('2d')!.drawImage(picture, 0, 0)
  return canvas
}
