import type { Sprite } from 'pixi.js'
import { cardLayout, cardSize } from '../../art/frame.ts'
import { slideSize } from '../../art/slide.ts'
import { cardWidth, lanternSlide, type Card, type CardContext } from '../card.ts'
import type { Motion, Motions } from '../engine/index.ts'

/**
 * How cards travel, each way with a weight of its own. A journey starts wherever the card is at that moment, in the coordinates of
 * its parent, and can be hurried. What leaves the hand for good is destroyed at the end.
 */
export interface Point { x: number; y: number }

/** Natural lengths in milliseconds. */
export const lengths = { deal: 230, play: 170, lantern: 430, swallow: 330, away: 420, draught: 900, pocket: 620, tear: 560 } as const

const mixed = (from: number, to: number, t: number): number => from + (to - from) * t
const clip = (t: number): number => Math.max(0, Math.min(1, t))
/** The part of a journey between two moments, again from 0 to 1. */
const during = (t: number, from: number, to: number): number => clip((t - from) / (to - from))
const smooth = (t: number): number => t * t * (3 - 2 * t)

/** A point on a bow from one place to another, lifted by `up` pixels in its middle. */
export function bow(from: Point, to: Point, up: number, t: number): Point {
  return { x: mixed(from.x, to.x, t), y: mixed(from.y, to.y, t) - 4 * up * t * (1 - t) }
}

/** The card flies onto the cloth; there its slide opens like a lantern picture and dissolves into the light. */
export function playJourney(context: CardContext, motion: Motions, card: Card, to: Point): Motion {
  const from = { x: card.x, y: card.y }
  const { rotation, lift, glow } = card
  const size = card.scale.x
  const lean = Math.max(-0.16, Math.min(0.16, (to.x - from.x) / 2600))
  let slide: Sprite | undefined
  const { window } = cardLayout
  const unit = cardWidth / cardSize.w
  const above = (window.y + window.h / 2 - cardSize.h / 2) * unit

  const land = (): void => {
    slide = lanternSlide(context.stage, card.face.id)
    card.parent?.addChildAt(slide, card.parent.getChildIndex(card))
  }
  return motion.sequence(
    () => motion.tween(lengths.play, (t) => {
      // Thrown, not carried: nearly all of the speed is there from the first moment.
      const way = 1 - (1 - t) ** 1.7
      const at = bow(from, { x: to.x, y: to.y - above * 1.1 }, 46, way)
      card.position.set(at.x, at.y)
      card.rotation = mixed(rotation, lean, t)
      card.scale.set(mixed(size, 1.02, smooth(t)))
      card.lift = mixed(lift, 0, t * t)
      card.glow = mixed(glow, 1, t)
    }, 'linear'),
    land,
    () => motion.tween(lengths.lantern, (t) => {
      const open = 1 - (1 - t) ** 3
      const width = mixed(window.w * unit * 1.02, 330, open)
      slide?.position.set(to.x, to.y - 16 * open)
      slide?.scale.set(width / (slide.texture.width || slideSize.w))
      if (slide) {
        slide.rotation = lean * (1 - open)
        slide.alpha = during(t, 0, 0.08) * (1 - smooth(during(t, 0.34, 1)))
      }
      card.scale.set(mixed(1.02, 1.16, open))
      card.alpha = 1 - during(t, 0.02, 0.26)
      card.glow = card.alpha
    }, 'linear'),
    () => {
      slide?.destroy()
      card.destroy({ children: true })
    },
  )
}
