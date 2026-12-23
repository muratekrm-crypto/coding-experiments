import { Container, Graphics } from 'pixi.js'
import { speechPaper } from '../../art/sets/table.ts'
import { colours, hide, Label, type Motion } from '../engine/index.ts'
import type { Kit } from './kit.ts'
import { findPlace, never, type Face, type Place, type Rect, type Spot } from './places.ts'

export interface SpeechOptions {
  /** What must never be covered: the price tag, the name plate, a ghost, every face. */
  avoid?(): readonly Rect[]
  /** Whom else it would hide while this one speaks, from head to foot. */
  people?(who: string): readonly Rect[]
  /** Clouds that step aside by themselves if they must. */
  clouds?(): readonly Rect[]
}

export interface Speech {
  /** Stage coordinates; leave it at 0, 0. */
  readonly view: Container
  /** Where the strips are now. */
  readonly boxes: Rect[]
  /** Somebody says something; whatever they said before is taken away. The motion ends when the paper is there. */
  say(who: string, line: string, face: Face): Motion
  /** Call it whenever that face has moved. */
  follow(who: string, face: Face): void
  /** Takes a strip away before its time, or all of them. */
  hush(who?: string): void
  /** How long a line stays, in milliseconds. */
  readonly time: typeof readingTime
}

/** The longest a line may get before it is broken in two. */
const widest = 190
/** In front of the mouth, or higher; when two stand face to face, above the heads. */
const places: readonly Place[] = ['front', 'frontHigh', 'aboveFront', 'above', 'aboveBehind', 'behindHigh', 'frontLow']

/** Two lines of nearly the same length, broken where one takes a breath if there is such a place near the middle. */
export function breakLine(line: string): string {
  const words = line.trim().split(/\s+/)
  let best = line, cost = Infinity
  for (let i = 1; i < words.length; i++) {
    const first = words.slice(0, i).join(' '), second = words.slice(i).join(' ')
    const breath = /[.,!?…:;]$/.test(first) ? line.length * 0.16 : 0
    const now = Math.max(first.length, second.length) - breath
    if (now < cost) [best, cost] = [`${first}\n${second}`, now]
  }
  return best
}

function written(line: string): Label {
  const at = (text: string): Label => new Label(text, 'body', { size: 20, fill: colours.ink, align: 'centre', anchor: [0.5, 0.5] })
  const whole = at(line)
  if (whole.textWidth <= widest) return whole
  whole.destroy({ children: true })
  return at(breakLine(line))
}

/** 1.6 to 2.6 seconds, by the number of words. */
export function readingTime(line: string): number {
  return Math.min(2600, Math.max(1600, 900 + line.trim().split(/\s+/).length * 210))
}

interface Strip { place: Container; pointer: Graphics; size: { width: number; height: number }; face: Face; last: Spot | undefined; box: Rect }

/** Slips of paper with what people say. */
export function createSpeech({ motion, random }: Kit, { avoid = () => [], people = () => [], clouds = () => [] }: SpeechOptions = {}): Speech {
  const view = new Container()
  const strips = new Map<string, Strip>()

  function aim(who: string, strip: Strip): void {
    const others = [...strips].filter(([name]) => name !== who).map(([, { box }]) => box)
    const { box, spot } = findPlace(strip.face, strip.size, places, [
      { rects: avoid(), cost: never }, { rects: people(who), cost: 3 }, { rects: others, cost: 6 }, { rects: clouds(), cost: 0.5 },
    ], strip.last)
    Object.assign(strip, { box, last: spot })
    strip.place.position.set(box.x + box.width / 2, box.y + box.height / 2)
    point(strip)
  }

  /** The corner of the paper that is torn toward the mouth. */
  function point({ pointer, box, face: { mouth } }: Strip): void {
    const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    const side = Math.abs(mouth.x - middle.x) > box.width / 2 ? Math.sign(mouth.x - middle.x) : 0
    pointer.clear()
    if (!side) {
      const down = Math.sign(mouth.y - middle.y)
      const x = Math.max(-box.width / 2 + 22, Math.min(box.width / 2 - 22, mouth.x - middle.x))
      const y = down * (box.height / 2 - 4)
      pointer.poly([x - 9, y, x + (mouth.x - middle.x - x) * 0.3, y + down * 19, x + 9, y])
    } else {
      const x = side * (box.width / 2 - 4)
      const y = Math.max(-box.height / 2 + 14, Math.min(box.height / 2 - 14, mouth.y - middle.y))
      const reach = Math.min(24, Math.abs(mouth.x - middle.x) - box.width / 2 + 4)
      pointer.poly([x, y - 8, x + side * reach, y + Math.max(-9, Math.min(9, (mouth.y - middle.y - y) * 0.5)), x, y + 8])
    }
    pointer.fill('#fdf0cf').stroke({ width: 3, color: colours.ink, join: 'round' })
  }

  function away(who: string): void {
    const strip = strips.get(who)
    if (!strip) return
    strips.delete(who)
    const { place } = strip
    void motion.tween(180, (t) => {
      place.alpha = 1 - t
      place.scale.set(1 - 0.12 * t)
      if (t === 1) place.destroy({ children: true })
    }, 'in')
  }

  return {
    view,
    get boxes() { return [...strips.values()].map(({ box }) => box) },
    say(who, line, face) {
      away(who)
      const label = written(line)
      const width = Math.ceil((label.textWidth + 34) / 6) * 6, height = Math.ceil((label.textHeight + 18) / 6) * 6
      const paper = new Container({ children: [hide(speechPaper(width, height)), label], rotation: (random() - 0.5) * 0.05 })
      const pointer = new Graphics()
      const place = view.addChild(new Container({ children: [pointer, paper] }))
      const strip: Strip = { place, pointer, size: { width, height }, face, last: undefined, box: { x: 0, y: 0, width, height } }
      strips.set(who, strip)
      aim(who, strip)
      // Paper that is flicked out of a sleeve.
      place.scale.set(0.3, 0.7)
      void motion.sequence(() => motion.wait(readingTime(line)), () => { if (strips.get(who) === strip) away(who) })
      return motion.to(place.scale, { x: 1, y: 1 }, 170, 'bump')
    },
    follow(who, face) {
      const strip = strips.get(who)
      if (!strip) return
      strip.face = face
      aim(who, strip)
    },
    hush(who) {
      for (const name of who === undefined ? [...strips.keys()] : [who]) away(name)
    },
    time: readingTime,
  }
}
