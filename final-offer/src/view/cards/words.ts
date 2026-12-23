import { makeCanvas, type Canvas, type Ctx } from '../../art/canvas.ts'
import { signs } from '../../art/index.ts'
import { ink } from '../../art/palette.ts'
import { boxOfSign, drawSign, signHeight } from '../../art/sign.ts'
import { between, coins, layout, tokenize, type Line } from '../engine/index.ts'

/**
 * Words, numbers and `[signs]` on a card. The engine's labels are upright pictures of their own; these are painted onto the
 * leather, so that they bend with it. All sizes are card units.
 */
export interface Words {
  rows: string[]
  lines: Line[]
  size: number
  /** While numbers roll, every digit has the same room, so nothing trembles. */
  even: boolean
}

const family = '"Rakkas"'
const leading = 1.02
/** Height of a sign next to letters of this size. */
const signs2letters = 0.86

let ruler: Ctx | undefined

function widthOf(text: string, size: number): number {
  ruler ??= makeCanvas(1, 1).ctx
  ruler.font = `400 100px ${family}`
  return (ruler.measureText(text).width * size) / 100
}

/** Rakkas draws + − × no larger than a crumb, and a price is nothing without them. */
const sums = /[+−×]/
const sumSize = 1.5

interface Run { text: string; x: number; size: number }

/** One stretch of text, cut where letters need a size or a room of their own. */
function cut(text: string, size: number, even: boolean): { runs: Run[]; width: number } {
  const digit = widthOf('0123456789', size) / 10
  const runs: Run[] = []
  let x = 0
  for (const part of text.match(even ? /[+−×]|\d|[^+−×\d]+/g : /[+−×]|[^+−×]+/g) ?? []) {
    const own = sums.test(part) ? size * sumSize : size
    const wide = widthOf(part, own)
    const room = even && /^\d$/.test(part) ? digit : sums.test(part) ? wide * 0.94 : wide
    runs.push({ text: part, x: x + (room - wide) / 2, size: own })
    x += room
  }
  return { runs, width: x }
}

const signOf = (id: string) => signs[id] ?? signs.question!
const signWidth = (id: string, size: number): number => ((boxOfSign(signOf(id)).w + 7) / signHeight) * size * signs2letters

const layRow = (text: string, size: number, even: boolean): Line =>
  layout(tokenize(text), (word) => cut(word, size, even).width, (id) => signWidth(id, size))[0]!

const widest = (rows: string[], size: number): number => Math.max(...rows.map((row) => layRow(row, size, false).width))

/** Every way to put a text on one or two rows. Two spaces part one thing from the next; a sign and its number stay together. */
function waysToBreak(text: string): string[][] {
  const [between, glue] = / {2}/.test(text) || text.includes('[') ? [/ {2,}/, '  '] : [/ /, ' ']
  const parts = text.split(between)
  return parts.slice(1).map((_, i) => [parts.slice(0, i + 1).join(glue), parts.slice(i + 1).join(glue)])
}

export function setWords(rows: string[], size: number, even = false): Words {
  return { rows, lines: rows.map((row) => layRow(row, size, even)), size, even }
}

/** A line whose numbers are rolling, broken where the still one is broken, with the same letters. */
export function setRolling(text: string, { rows, size }: Words): Words {
  const parts = text.split(/ {2,}/)
  const first = rows[0]!.split(/ {2,}/).length
  return setWords(rows.length === 1 ? [text] : [parts.slice(0, first).join('  '), parts.slice(first).join('  ')], size, true)
}

/** The largest letters with which the text fits: one row if that stays readable, else two that are about equally long. */
export function fitWords(text: string, room: { w: number; h: number }, sizes: { most: number; oneRow: number; least: number }): Words {
  const largest = (rows: string[]): number => Math.min(sizes.most, room.h / (rows.length * leading), (100 * room.w) / widest(rows, 100))
  const alone = largest([text])
  const best = waysToBreak(text).map((rows) => ({ rows, size: largest(rows) })).sort((a, b) => b.size - a.size || widest(a.rows, 1) - widest(b.rows, 1))[0]
  const two = best && alone < sizes.oneRow && best.size > alone * 1.06
  return setWords(two ? best.rows : [text], Math.max(sizes.least, two ? best.size : alone))
}

const signPictures = new Map<string, Canvas>()

/** Cut once: while numbers roll, a line is painted in every frame, and only its digits are new. */
function signPicture(id: string, size: number, fill: string, outline: number, scale: number): Canvas {
  const key = [id, size, fill, outline, scale].join()
  let picture = signPictures.get(key)
  if (!picture) {
    if (signPictures.size > 300) signPictures.clear()
    signPictures.set(key, (picture = drawSign(signOf(id), size, { fill, outline, scale })))
  }
  return picture
}

/** Draws with the middle of the whole block at 0, 0. */
export function drawWords(ctx: Ctx, { lines, size, even }: Words, fill: string, outline: number, scale: number): void {
  const row = size * leading
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = ink
  ctx.fillStyle = fill
  ctx.lineWidth = outline
  const each = (draw: (run: Run, y: number) => void) => lines.forEach((line, i) => {
    const y = (i - (lines.length - 1) / 2) * row
    for (const piece of line.pieces) {
      const x = piece.x - line.width / 2
      if (piece.kind === 'words') for (const run of cut(piece.text, size, even).runs) {
        ctx.font = `400 ${run.size}px ${family}`
        // Capitals and digits of Rakkas are 0.62 of the size high; the middle of a plus lies at 0.27.
        draw({ ...run, x: x + run.x }, y + (sums.test(run.text) ? run.size * 0.27 : size * 0.31))
      }
    }
  })
  if (outline) each(({ text, x }, y) => ctx.strokeText(text, x, y))
  each(({ text, x }, y) => ctx.fillText(text, x, y))
  lines.forEach((line, i) => {
    for (const piece of line.pieces) {
      if (piece.kind !== 'sign') continue
      const picture = signPicture(piece.id, size * signs2letters, fill, outline, scale)
      const w = picture.width / scale
      const h = picture.height / scale
      ctx.drawImage(picture, piece.x - line.width / 2 + signWidth(piece.id, size) / 2 - w / 2, (i - (lines.length - 1) / 2) * row - h / 2, w, h)
    }
  })
}

// ---- numbers that roll

const number = /\d[\d,]*(?:\.\d+)?/g
const valueOf = (written: string): number => Number(written.replaceAll(',', ''))
const numbersIn = (text: string): string[] => text.replace(/\[[a-z0-9-]+\]/g, '').match(number) ?? []

export interface Roll {
  /** The text on the way, `t` from 0 to 1. */
  at(t: number): string
  grows: boolean
}

/** How one line becomes another that differs only in its numbers; undefined if more than the numbers changed. */
export function rollOf(from: string, to: string): Roll | undefined {
  const bare = (text: string): string => text.replace(number, '#')
  if (bare(from) !== bare(to)) return undefined
  const olds = numbersIn(from).map(valueOf)
  const news = numbersIn(to).map(valueOf)
  const changed = news.findIndex((value, i) => value !== olds[i])
  return {
    grows: changed >= 0 && news[changed]! > olds[changed]!,
    at(t) {
      if (t >= 1) return to
      let i = 0
      return to.replace(/\[[a-z0-9-]+\]|\d[\d,]*(?:\.\d+)?/g, (written) => {
        if (written.startsWith('[')) return written
        const [old, next] = [olds[i]!, news[i]!]
        i++
        if (old === next) return written
        const places = written.split('.')[1]?.length ?? 0
        return places ? (old + (next - old) * t).toFixed(places) : coins(between(old, next, t))
      })
    },
  }
}
