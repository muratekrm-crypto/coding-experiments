import { Container, Graphics, Rectangle } from 'pixi.js'
import { sets } from '../../art/index.ts'
import { paperRoll, receiptEnd, receiptPaper, receiptSize, stampFrame } from '../../art/sets/table.ts'
import { colours, hide, Label, type Motion } from '../engine/index.ts'
import { money } from '../money.ts'
import type { Kit, Point } from './kit.ts'

/** Why the price changed. */
export interface ReceiptLine {
  /** Who or what did it: `[price]`, `[home]`, `[stool]`. */
  sign: string
  /** The name of the trick, the gift, the tile: `Silly Price`. */
  what: string
  /** `+60` or `×1.7`. */
  change: string
  falls?: boolean
  /** The price afterwards. */
  sum: number
}

/** What is hammered across the end: `SOLD` in blue for a sale, `GONE` in red for one that got away. */
export interface Stamp { word: string; lost?: boolean }

export interface Receipt {
  /** 0, 0 is the middle of the stick on which the paper is wound; the slot is `drop` below it. */
  readonly view: Container
  readonly lines: readonly ReceiptLine[]
  /** It is so now, on fresh paper. */
  set(lines: readonly ReceiptLine[]): void
  /** Comes out of the slot with a rattle. More of them may be printed before the first is out. */
  print(...lines: ReceiptLine[]): Motion
  stamp(stamp: Stamp): Motion
  /** Torn off along the holes. The strip flies to `to`, a place on the stage, and hangs there until `set`. */
  tear(to: Point): Motion
}

const { width, row } = receiptSize
export const drop = 176
const end = 20
/** The stamp goes across the last entries, but the last price stays readable below it. */
const stampAt = row * 1.45
const upperEnd = receiptEnd(1, end)
const lowerEnd = receiptEnd(-1, end)
const inks = { sold: '#23449c', lost: '#b3122e', body: '#7a4a24' }

/** One entry, 0, 0 in its left upper corner. */
function entry({ sign, what, change, falls, sum }: ReceiptLine): Container {
  const left = 15, room = width - 2 * left
  const name = new Label(`${sign} ${what}`, 'body', { size: 16, fill: inks.body })
  name.position.set(left, 1)
  name.scale.x = Math.min(1, room / name.textWidth)
  const total = new Label(money(sum), 'strong', { size: 19, fill: colours.ink, anchor: [1, 0] })
  total.position.set(width - left, 17)
  const by = new Label(change, 'strong', { size: 17, fill: falls ? inks.lost : inks.body })
  by.position.set(left, 18)
  by.scale.x = Math.min(1, (room - total.textWidth - 8) / by.textWidth)
  return new Container({ children: [hide(receiptPaper), name, by, total] })
}

function stamped({ word, lost }: Stamp): Container {
  const colour = lost ? inks.lost : inks.sold
  const label = new Label(word, 'name', { size: 44, fill: colour, outline: 0, anchor: [0.5, 0.5] })
  label.scale.set(Math.min(1, 118 / label.textWidth))
  const frame = hide(stampFrame(Math.round(label.textWidth * label.scale.x) + 26, 56, [colour, colour]))
  return new Container({ children: [frame, label], rotation: -0.2, alpha: 0.88 })
}

/** The first and the last entries of a long haggle, with how many were left out between them. */
export function shorten<T>(lines: readonly T[], most: number): { head: readonly T[]; left: number; tail: readonly T[] } {
  if (lines.length <= most) return { head: lines, left: 0, tail: [] }
  const tail = Math.ceil(most * 0.7)
  return { head: lines.slice(0, most - 1 - tail), left: lines.length - most + 1, tail: lines.slice(-tail) }
}

/** A receipt that is finished, torn at both ends, for the wall. 0, 0 is the middle of its upper edge. */
export function receiptPicture(lines: readonly ReceiptLine[], stamp?: Stamp, most = 12): Container {
  const view = new Container()
  const paper = view.addChild(new Container({ x: -width / 2, y: end }))
  const { head, left, tail } = shorten(lines, most)
  let y = 0
  const add = (piece: Container): void => {
    paper.addChild(piece).y = y
    y += row
  }
  head.forEach((line) => add(entry(line)))
  if (left) {
    const gap = new Label(`${left} more`, 'body', { size: 16, fill: inks.body, anchor: [0.5, 0.5] })
    gap.position.set(width / 2, row / 2)
    add(new Container({ children: [hide(receiptPaper), gap] }))
  }
  tail.forEach((line) => add(entry(line)))
  paper.addChild(hide(upperEnd))
  paper.addChild(hide(lowerEnd)).y = y
  if (stamp) view.addChild(stamped(stamp)).position.set(0, end + y - stampAt)
  return view
}

export function createReceipt({ motion, input, settings, random }: Kit): Receipt {
  const view = new Container()
  const shaking = view.addChild(new Container())
  const window = shaking.addChild(new Container({ x: -width / 2 }))
  const paper = window.addChild(new Container())
  const mask = window.addChild(new Graphics().rect(-4, 0, width + 8, drop).fill(0xffffff))
  paper.mask = mask
  shaking.addChild(hide(sets.stick!.art))
  const roll = shaking.addChild(new Container())
  const box = shaking.addChild(hide(sets.till!.art))
  box.y = drop

  const top = paper.addChild(hide(upperEnd))
  const bottom = paper.addChild(new Container())
  bottom.addChild(hide(receiptPaper))
  const entries = new Map<number, Container>()
  let lines: ReceiptLine[] = []
  let mark: Container | undefined
  let torn: Container | undefined
  let thickness = 0

  /** `out`: how much paper has come out of the slot. `back`: how much of it is wound back by a curious hand. */
  const state = {
    out: 0, back: 0,
    get feed() { return this.out }, set feed(value: number) { this.out = value; draw() },
    get wound() { return this.back }, set wound(value: number) { this.back = value; draw() },
  }
  const shake = motion.spring({ stiffness: 700, damping: 16, precision: 0.02, apply: (y) => { shaking.y = y } })

  /** There is always a little white paper below the last entry. */
  const blank = 11

  function draw(): void {
    const above = drop - blank - state.out + state.back
    top.y = above
    bottom.y = above + state.out
    if (mark) mark.y = bottom.y - stampAt
    const first = Math.max(0, Math.floor(-above / row)), last = Math.min(lines.length - 1, Math.floor((drop - above) / row))
    for (const [i, old] of entries) {
      if (i >= first && i <= last) continue
      old.destroy({ children: true })
      entries.delete(i)
    }
    for (let i = first; i <= last; i++) {
      const piece = entries.get(i) ?? paper.addChildAt(entry(lines[i]!), 0)
      entries.set(i, piece)
      piece.y = above + i * row
    }
    const wound = above < 0 ? 14 + Math.min(18, Math.round(-above / row) * 1.5) : 0
    if (wound === thickness) return
    thickness = wound
    for (const old of roll.removeChildren()) old.destroy({ children: true })
    if (wound) roll.addChild(hide(paperRoll(wound)))
  }

  function clean(): void {
    for (const old of entries.values()) old.destroy({ children: true })
    entries.clear()
    mark?.destroy({ children: true })
    mark = undefined
  }

  // A curious hand on the stick turns it back, as far as the first entry.
  let held = 0
  let curious = false
  motion.each((ms) => {
    held = curious ? held + ms : 0
    const most = Math.max(0, state.out + blank + end - drop)
    if (curious && held > 260 && state.back < most) state.wound = Math.min(most, state.back + ms * 0.3)
  })
  input.add(view, {
    name: 'receipt', area: new Rectangle(-width / 2 - 8, -14, width + 16, drop + 40),
    look: ({ lit }) => {
      if (lit === curious) return
      curious = lit
      if (!lit && state.back) void motion.to(state, { wound: 0 }, 260, 'inOut')
    },
  })

  draw()
  return {
    view,
    get lines() { return lines },
    set(next) {
      clean()
      torn?.destroy({ children: true })
      torn = undefined
      lines = [...next]
      state.back = 0
      state.feed = lines.length * row
    },
    print(...more) {
      lines.push(...more)
      if (state.back) state.wound = 0
      shake.kick(settings.calm ? 8 : 26)
      const left = lines.length * row - state.out
      return motion.to(state, { feed: lines.length * row }, Math.min(420, 90 + left * 1.7), 'out')
    },
    stamp(stamp) {
      mark?.destroy({ children: true })
      const piece = mark = paper.addChild(stamped(stamp))
      piece.position.set(width / 2, bottom.y - stampAt)
      return motion.tween(150, (t) => {
        if (piece.destroyed) return
        piece.scale.set(2.3 - 1.3 * t)
        piece.alpha = 0.88 * Math.min(1, t * 1.6)
        if (t === 1) shake.kick(settings.calm ? 40 : 190)
      }, 'in')
    },
    tear(to) {
      const seen = Math.min(lines.length, Math.floor((drop - blank) / row))
      const stampWas = mark
      const strip = torn = view.addChildAt(new Container(), 0)
      const picture = strip.addChild(receiptPicture(lines.slice(-seen)))
      if (stampWas) {
        paper.removeChild(stampWas)
        picture.addChild(stampWas).position.set(0, end + seen * row - stampAt)
        mark = undefined
      }
      const from = { x: 0, y: drop - blank - seen * row - end }
      const goal = { x: to.x - view.x, y: to.y - view.y }
      strip.position.copyFrom(from)
      clean()
      lines = []
      state.back = 0
      state.feed = 0
      shake.kick(settings.calm ? 20 : -120)
      const lean = 0.05 + random() * 0.05
      return motion.sequence(
        () => motion.tween(90, (t) => {
          if (strip.destroyed) return
          strip.position.set(from.x - 5 * t, from.y - 9 * t)
          strip.rotation = -0.05 * t
        }, 'out'),
        () => motion.tween(520, (t) => {
          if (strip.destroyed) return
          const arc = Math.sin(t * Math.PI)
          strip.position.set(from.x - 5 + (goal.x - from.x + 5) * t, from.y - 9 + (goal.y - from.y + 9) * t - 70 * arc)
          strip.rotation = -0.05 + (lean + 0.05) * t - 0.28 * arc
        }, 'inOut'),
      )
    },
  }
}
