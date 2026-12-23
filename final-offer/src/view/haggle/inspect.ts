import { Container, Graphics, Rectangle } from 'pixi.js'
import { Card, type CardFace } from '../card.ts'
import { colours, Label, paper, stageHeight, stageWidth, type SceneContext, type SceneMaker } from '../engine/index.ts'
import type { Point } from './journeys.ts'

/**
 * A card held close to the eye, beside it a slip of paper with everything it does. A scene of its own on top of whatever is there,
 * so it works in the hand, at the market and in the album: `scenes.add('closeup', closeUpScene)` once, then `closeUp(open, face, from)`.
 */
export function closeUp(open: SceneContext['open'], face: CardFace, from?: Point): Promise<void> {
  return open('closeup', { face, from })
}

const cardAt = { x: 436, y: 362 }
const slipLeft = 624
const slipWidth = 372
const inset = 26
const inner = slipWidth - 2 * inset

export const closeUpScene: SceneMaker = (context) => {
  const { root, motion, input, stage, settings, close } = context
  let sway = 0

  function enter(face: CardFace, from: Point): void {
    const { x, y, width, height } = stage.view.visible
    const veil = root.addChild(new Graphics().rect(x - 40, y - 40, width + 80, height + 80).fill({ color: '#12070f', alpha: 0.78 }))
    // Any click, on the card or beside it, puts it back.
    input.add(veil, { name: 'closeup', pointerOnly: true, area: new Rectangle(x, y, width, height), press: close, inspect: close })

    const slip = root.addChild(drawSlip(face))
    const card = root.addChild(new Card(context, face, 'close'))
    card.lift = 1
    const start = from ?? cardAt
    card.position.set(start.x, start.y)
    card.scale.set(1)
    motion.to(card, cardAt, 260, 'out')
    motion.spring({ stiffness: 260, damping: 21, value: 1, target: 2.2, precision: 0.002, apply: (size) => card.scale.set(size) })

    const slipTop = Math.max(20, cardAt.y - slip.paperHeight / 2)
    slip.position.set(slipLeft - 200, slipTop + 12)
    slip.alpha = 0
    motion.sequence(
      () => motion.wait(70),
      () => motion.parallel(motion.to(slip, { alpha: 1 }, 90, 'linear'), motion.to(slip, { x: slipLeft, y: slipTop }, 300, 'bump')),
    )
    if (!settings.calm) motion.each((dt) => {
      sway += dt / 1000
      card.bend.spin = Math.sin(sway * 0.9) * 0.09
      card.bend.tip = Math.sin(sway * 1.27 + 1) * 0.05
    })
  }

  return {
    enter: ({ face, from }) => enter(face as CardFace, from as Point),
    command(command) {
      if (command !== 'inspect' && command !== 'continue' && command !== 'back') return false
      close()
      return true
    },
  }
}

const typeNames = { PRICE: 'Price', CHARM: 'Charm', SCHEME: 'Scheme' } as const

/** The slip: kind of trick, name, the whole sentence, then one row for each word it uses. 0, 0 is its left upper corner. */
function drawSlip({ name, type, types = [], junk, sentence, words }: CardFace): Container & { paperHeight: number } {
  const slip = Object.assign(new Container(), { paperHeight: 0 })
  let y = 24
  const put = (label: Label, x = inset, gap = 0): Label => {
    label.position.set(x, y)
    y += label.textHeight + gap
    return slip.addChild(label)
  }
  const kinds = [...new Set([type, ...types])].map((kind) => `[${kind.toLowerCase()}] ${typeNames[kind]}`)
  put(new Label(junk ? 'Junk' : kinds.join('   '), 'small', { fill: '#7a4a3a' }), inset, 2)
  put(new Label(name, 'name', { fill: colours.madder, outline: 0, size: 32, width: inner }), inset, 8)
  put(new Label(sentence, 'strong', { fill: colours.ink, size: 22, width: inner }), inset, 14)
  words.forEach(({ sign, title, text }, i) => {
    if (i === 0) slip.addChild(new Graphics().moveTo(inset, y).lineTo(slipWidth - inset, y).stroke({ width: 1.6, color: '#b98a5a', alpha: 0.7 }))
    y += 12
    if (sign) slip.addChild(new Label(`[${sign}]`, 'strong', { fill: colours.ink, size: 30, anchor: [0.5, 0] })).position.set(inset + 17, y - 1)
    const left = inset + 46
    put(new Label(title, 'strong', { fill: colours.ink }), left)
    put(new Label(text, 'body', { fill: '#3d2230', size: 18, width: slipWidth - inset - left }), left)
  })
  slip.paperHeight = y + 24
  slip.addChildAt(paper(slipWidth, slip.paperHeight, slipWidth / 2, name.length * 7 + sentence.length), 0)
  return slip
}
