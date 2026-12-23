// A number of the carpet: a piece of cloth that lies on its tile, or swings from somebody's hand on a string.
import { Container, Graphics } from 'pixi.js'
import { shop } from '../../art/sets/shop.ts'
import { Label } from '../engine/index.ts'
import type { Hides } from './hides.ts'

export interface Point { x: number; y: number }

/** Where a hand is, and how low the number has to hang so that it does not cover a face. */
export type Hold = () => Point & { low?: number }

export interface NumberCloth {
  readonly view: Container
  value: number
  /** Sewn on, with a stitch in every corner. */
  sewn: boolean
  /** How bright the figures are, 0 to 1. */
  tint: number
}

export const clothWidth = 70
const figureSize = 35
const figureRoom = 60

export const tileLabel = (value: number): string => `×${Number(value.toFixed(2)).toString()}`

export function createNumber(hides: Hides, value: number): NumberCloth {
  const view = new Container()
  const cloth = view.addChild(hides.sprite(shop.patch))
  const figures = view.addChild(new Label('', 'name', { size: figureSize, fill: '#6d0f2c', outline: 0, anchor: [0.5, 0.5] }))
  figures.y = 0.5
  const stitches = view.addChild(hides.sprite(shop.stitches))
  let shown = value
  const show = (): void => {
    figures.text = tileLabel(shown)
    figures.scale.set(1)
    figures.scale.set(Math.min(1, figureRoom / figures.width))
  }
  show()
  return {
    view,
    get value() { return shown },
    set value(next) {
      shown = next
      show()
    },
    get sewn() { return stitches.visible },
    set sewn(on) { stitches.visible = on },
    get tint() { return cloth.tint },
    set tint(tint) { cloth.tint = tint },
  }
}

const gravity = 1500
const shortest = 36

/** What hangs from a hand: a string and a weight. Whoever holds it only says where the hand is. */
export function createSwing(): { readonly string: Graphics; readonly end: Point & { angle: number }; push(speed: number): void; settle(hold: Hold): void; update(ms: number, hold: Hold): void } {
  const string = new Graphics()
  const end = { x: 0, y: 0, angle: 0 }
  let angle = 0
  let speed = 0
  let length = shortest
  let before: Point | undefined
  let pace = 0

  function hang({ x, y, low = y }: Point & { low?: number }, seconds: number): void {
    const wanted = Math.max(shortest, low - y)
    length += (wanted - length) * Math.min(1, seconds * 9)
    end.x = x - Math.sin(angle) * length
    end.y = y + Math.cos(angle) * length
    end.angle = angle * 0.8
    // Two threads from the upper corners of the cloth meet in the hand.
    string.clear()
    const [cos, sin] = [Math.cos(end.angle), Math.sin(end.angle)]
    for (const [size, color] of [[4.6, '#1a0b12'], [2, '#ffcf7a']] as const) {
      for (const side of [-19, 19]) string.moveTo(x, y).lineTo(end.x + side * cos + 14 * sin, end.y + side * sin - 14 * cos)
      string.stroke({ width: size, color, cap: 'round' })
    }
  }

  return {
    string, end,
    push(more) { speed += more },
    settle(hold) {
      before = undefined
      angle = speed = pace = 0
      const at = hold()
      length = Math.max(shortest, (at.low ?? at.y) - at.y)
      hang(at, 0)
    },
    update(ms, hold) {
      const seconds = Math.min(0.05, ms / 1000)
      const hand = hold()
      if (seconds > 0) {
        const now = before ? Math.max(-900, Math.min(900, (hand.x - before.x) / seconds)) : 0
        // The hand jerks with every hop; the cloth only feels the sway of it.
        const smooth = pace + (now - pace) * Math.min(1, seconds * 14)
        const pull = (smooth - pace) / seconds
        pace = smooth
        before = { x: hand.x, y: hand.y }
        speed += ((-gravity * Math.sin(angle) + pull * Math.cos(angle) * 0.55) / (length + 20) - speed * 2.6) * seconds
        angle = Math.max(-1.1, Math.min(1.1, angle + speed * seconds))
      }
      hang(hand, seconds)
    },
  }
}

/** Ways of a flying number, 0 to 1: up over the heads, then down. */
export function arc(from: Point, to: Point, high: number, t: number): Point {
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t - high * 4 * t * (1 - t) }
}

