import { Container, Graphics, type Sprite } from 'pixi.js'
import { cardLayout, cardSize } from '../../art/frame.ts'
import { Card, cardHeight, cardWidth, lanternSlide, type CardContext } from '../card.ts'
import { stageHeight, type Motion, type Motions } from '../engine/index.ts'

/**
 * How cards travel, each way with a weight of its own. A journey starts wherever the card is at that moment, in the coordinates of
 * its parent, and can be hurried. What leaves the hand for good is destroyed at the end.
 */
export interface Point { x: number; y: number }

/** Natural lengths in milliseconds. */
export const lengths = { deal: 230, back: 420, copy: 380, swap: 340, play: 170, lantern: 430, swallow: 340, away: 460, draught: 950, pocket: 640, tear: 720 } as const

const mixed = (from: number, to: number, t: number): number => from + (to - from) * t
const clip = (t: number): number => Math.max(0, Math.min(1, t))
/** The part of a journey between two moments, again from 0 to 1. */
const during = (t: number, from: number, to: number): number => clip((t - from) / (to - from))
const smooth = (t: number): number => t * t * (3 - 2 * t)

/** A point on a bow from one place to another, lifted by `up` pixels in its middle. */
export function bow(from: Point, to: Point, up: number, t: number): Point {
  return { x: mixed(from.x, to.x, t), y: mixed(from.y, to.y, t) - 4 * up * t * (1 - t) }
}

const { window } = cardLayout
const unit = cardWidth / cardSize.w
/** The middle of the window above the middle of the card. */
const windowUp = (cardSize.h / 2 - window.y - window.h / 2) * unit
const windowWidth = window.w * unit
/** How wide the slide opens on the cloth. */
const lanternWidth = 340

/** The card is thrown onto the cloth. There the leather stays behind; its slide opens like a lantern picture and dissolves into the light. */
export function playJourney(context: CardContext, motion: Motions, card: Card, to: Point): Motion {
  const from = { x: card.x, y: card.y }
  const { rotation, lift, glow } = card
  const size = card.scale.x
  const lean = Math.max(-0.14, Math.min(0.14, (to.x - from.x) / 2800))
  let slide: Sprite | undefined
  return motion.sequence(
    () => motion.tween(lengths.play, (t) => {
      // Thrown, not carried: the speed is there from the first moment, and enough of it is left to slap against the cloth.
      const at = bow(from, { x: to.x, y: to.y + windowUp }, 40, 1 - (1 - t) ** 1.22)
      card.position.set(at.x, at.y)
      card.rotation = mixed(rotation, lean, t)
      card.scale.set(mixed(size, 0.94, t * t))
      card.lift = mixed(lift, 0, t * t)
      card.glow = mixed(glow, 1, t)
    }, 'linear'),
    () => {
      slide = lanternSlide(context.stage, card.face.id)
      slide.zIndex = card.zIndex + 1
      card.parent?.addChild(slide)
    },
    () => motion.tween(lengths.lantern, (t) => {
      const open = 1 - (1 - t) ** 3
      // The leather has given its picture away and drops.
      const gone = during(t, 0, 0.5)
      card.position.set(to.x + lean * 60 * gone, to.y + windowUp + 6 * gone + 120 * gone * gone)
      card.rotation = lean + (lean < 0 ? -0.5 : 0.5) * gone * gone
      card.scale.set(0.94 - 0.16 * gone)
      card.alpha = 1 - smooth(during(gone, 0.25, 1))
      card.dark = gone
      card.glow = 1 - during(gone, 0, 0.4)
      if (!slide) return
      slide.position.set(to.x, to.y - 10 * open)
      slide.rotation = lean * (1 - open)
      // Pressed flat by the slap, for two frames.
      const slap = 1 + 0.12 * (1 - during(t, 0, 0.12))
      const wide = mixed(windowWidth * 0.94, lanternWidth, open) / slide.texture.width
      slide.scale.set(wide * slap, wide / slap)
      slide.alpha = 1 - smooth(during(t, 0.36, 1))
    }, 'linear'),
    () => {
      slide?.destroy()
      card.destroy({ children: true })
    },
  )
}

/** A tween over the whole length of a journey at whose end the card is gone. */
function lastWay(motion: Motions, card: Card, ms: number, go: (t: number) => void): Motion {
  return motion.sequence(() => motion.tween(ms, go, 'linear'), () => card.destroy({ children: true }))
}

/** Rolled up like a vine leaf and sucked into the mouth: slow at first, then all at once. */
export function swallowJourney(motion: Motions, card: Card, mouth: Point): Motion {
  const from = { x: card.x, y: card.y }
  const { rotation } = card
  const size = card.scale.x
  const lean = Math.atan2(mouth.y - from.y, mouth.x - from.x) + Math.PI / 2
  return lastWay(motion, card, lengths.swallow, (t) => {
    const breath = Math.sin(during(t, 0, 0.3) * Math.PI) * 9
    const way = during(t, 0.12, 1) ** 2.3
    const at = bow({ x: from.x, y: from.y + breath }, mouth, 70, way)
    card.position.set(at.x, at.y)
    card.rotation = mixed(rotation, lean, smooth(during(t, 0.1, 0.75)))
    card.bend.curl = 150 * smooth(during(t, 0.05, 0.8))
    // Narrow and long on its way: it is being pulled at one end.
    const small = mixed(size, 0.09, way ** 0.7)
    card.scale.set(small * mixed(1, 0.72, during(t, 0.2, 0.8)), small * mixed(1, 1.18, Math.sin(during(t, 0.2, 1) * Math.PI)))
    card.lift = 1 - t
    card.alpha = 1 - during(t, 0.93, 1)
  })
}

/** Flicked aside: up, over, and down behind the edge of the table. */
export function awayJourney(motion: Motions, card: Card, way: -1 | 1 = 1): Motion {
  const from = { x: card.x, y: card.y }
  const { rotation } = card
  const deep = stageHeight + cardHeight - from.y
  return lastWay(motion, card, lengths.away, (t) => {
    card.position.set(from.x + way * 190 * t, from.y - 250 * t + (deep + 250) * t * t)
    card.rotation = rotation + way * 1.25 * t
    card.bend.tip = -1.1 * t
    card.lift = 1
  })
}

/** Slides down and away while nobody looks: a little, a pause, a little more, and gone. */
export function pocketJourney(motion: Motions, card: Card): Motion {
  const { x, y, rotation } = card
  const deep = stageHeight + cardHeight * 0.75 - y
  return lastWay(motion, card, lengths.pocket, (t) => {
    const sly = 0.09 * smooth(during(t, 0, 0.18)) + 0.13 * smooth(during(t, 0.36, 0.56))
    card.position.set(x + Math.sin(sly * 30) * 3, y + deep * (sly + 0.78 * during(t, 0.68, 1) ** 2))
    card.rotation = rotation + sly * 0.35
    card.dark = 0.6 * during(t, 0, 0.5)
    card.lift = 0
  })
}

/** The wind takes it: lifted off, turned over twice, and out of the door, smaller and smaller. */
export function draughtJourney(motion: Motions, card: Card, door: Point): Motion {
  const from = { x: card.x, y: card.y }
  const { rotation } = card
  const size = card.scale.x
  return lastWay(motion, card, lengths.draught, (t) => {
    const taken = smooth(during(t, 0, 0.3))
    const way = during(t, 0.08, 1) ** 1.7
    const at = bow(from, door, 90, way)
    const flutter = Math.sin(t * 31) * taken * (1 - 0.6 * t)
    card.position.set(at.x + Math.sin(t * 13) * 34 * taken * (1 - t), at.y - 46 * taken * (1 - way) + flutter * 11)
    card.rotation = mixed(rotation, 0.5, way) + Math.sin(t * 15) * 0.3 * taken * (1 - t)
    card.bend.spin = 4 * Math.PI * smooth(during(t, 0.1, 0.96))
    card.bend.tip = 0.55 * Math.sin(t * 11) * taken * (1 - t)
    card.bend.curl = 26 * flutter
    card.scale.set(mixed(size, 0.3, way))
    card.lift = taken * (1 - way)
    card.alpha = 1 - during(t, 0.94, 1)
  })
}

/** The way of the tear from the upper to the lower edge, as a part of the width, on a card one unit high. */
const rip = [0.52, 0.47, 0.55, 0.5, 0.57, 0.49, 0.54, 0.45, 0.52, 0.47, 0.53]

/** Two hands that nobody sees pull at it; it gives, from the top to the bottom, and the halves fall. */
export function tearJourney(context: CardContext, motion: Motions, card: Card): Motion {
  const half = (side: -1 | 1): Container => {
    const piece = new Card(context, card.face)
    piece.settle()
    const edge = rip.flatMap((x, i) => [(x - 0.5) * cardWidth, (i / (rip.length - 1) - 0.5) * (cardHeight + 16)])
    const far = side * cardWidth
    const mask = new Graphics().poly([...edge, far, cardHeight, far, -cardHeight]).fill('#fff')
    const fibres = new Graphics().poly(edge, false).stroke({ width: 3.4, color: '#ffe9c8', join: 'bevel', alignment: 0.5 })
    const body = new Container({ children: [piece, fibres, mask] })
    body.mask = mask
    // It hangs together at the lower edge until the last moment.
    body.position.y = -cardHeight / 2
    const view = new Container({ children: [body] })
    view.zIndex = card.zIndex
    return view
  }
  const { rotation } = card
  const size = card.scale.x
  const cos = Math.cos(rotation) * (cardHeight / 2) * size
  const sin = Math.sin(rotation) * (cardHeight / 2) * size
  const foot = { x: card.x - sin, y: card.y + cos }
  let halves: [Container, Container] | undefined
  return motion.sequence(
    () => motion.tween(lengths.tear * 0.22, (t) => {
      card.position.set(foot.x + sin + Math.sin(t * 40) * 3 * t, foot.y - cos - 14 * smooth(t))
      card.bend.curl = -30 * t
      card.lift = t
    }, 'linear'),
    () => {
      halves = [half(-1), half(1)]
      for (const one of halves) one.scale.set(size)
      card.parent?.addChild(...halves)
      card.visible = false
    },
    () => motion.tween(lengths.tear * 0.78, (t) => {
      halves?.forEach((one, i) => {
        const side = i ? 1 : -1
        const open = 1 - (1 - during(t, 0, 0.5)) ** 2
        const fall = during(t, 0.34, 1)
        one.position.set(foot.x + side * (5 * open + 90 * fall), foot.y - 14 - 20 * fall + 330 * fall * fall)
        one.rotation = rotation + side * (0.3 * open + 0.7 * fall)
      })
    }, 'linear'),
    () => {
      halves?.forEach((one) => one.destroy({ children: true }))
      card.destroy({ children: true })
    },
  )
}
