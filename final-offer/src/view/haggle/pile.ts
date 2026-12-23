import { Container, Graphics, Rectangle, Texture, TilingSprite } from 'pixi.js'
import { makeCanvas } from '../../art/canvas.ts'
import { mix, type CardType } from '../../art/palette.ts'
import { Card, cardHeight, cardWidth, prepareCards, type CardFace } from '../card.ts'
import { colours, createRandom, Label, stageHeight, stageWidth, type Drag, type SceneContext, type SceneMaker, type Spring } from '../engine/index.ts'
import { closeUp } from './inspect.ts'
import { raisedSize } from './places.ts'

/**
 * Tricks laid out on a cloth over the stage, by kind and name: never in the order they will come in, so nothing is given away.
 * `scenes.add('pile', pileScene)` once, then `lookThrough(open, faces)`. The close up has to be there too.
 */
export function lookThrough(open: SceneContext['open'], faces: readonly CardFace[], title = 'Still in your pile'): Promise<void> {
  return open('pile', { faces, title })
}

type Kind = CardType | 'JUNK'
const kinds: readonly Kind[] = ['PRICE', 'CHARM', 'SCHEME', 'JUNK']
const kindOf = ({ type, junk }: CardFace): Kind => (junk ? 'JUNK' : type)

export interface Laid {
  /** 1 is as large as in the hand. */
  size: number
  /** Middles of the cards, from the upper edge of the cloth. */
  spots: { face: CardFace; x: number; y: number }[]
  /** One for each kind there is: its first row and how many. */
  groups: { kind: Kind; count: number; y: number }[]
  height: number
}

const header = 92
const field = { left: 150, right: 1218, top: header + 22, bottom: stageHeight - 22 }

/** Every kind begins a new row. Few tricks lie there in full size, many a little smaller. */
export function layOut(faces: readonly CardFace[]): Laid {
  const sorted = [...faces].sort((a, b) =>
    kinds.indexOf(kindOf(a)) - kinds.indexOf(kindOf(b)) || a.name.localeCompare(b.name, 'en') || a.uid - b.uid)
  const lay = (size: number, gap: number): Laid => {
    const across = cardWidth * size + gap
    const down = cardHeight * size + gap
    const columns = Math.floor((field.right - field.left + gap) / across)
    const laid: Laid = { size, spots: [], groups: [], height: 0 }
    let y = cardHeight * size / 2
    for (const kind of kinds) {
      const own = sorted.filter((face) => kindOf(face) === kind)
      if (!own.length) continue
      laid.groups.push({ kind, count: own.length, y })
      own.forEach((face, i) => laid.spots.push({ face, x: field.left + cardWidth * size / 2 + (i % columns) * across, y: y + Math.floor(i / columns) * down }))
      y += Math.ceil(own.length / columns) * down
    }
    laid.height = Math.max(0, y - cardHeight * size / 2 - gap)
    return laid
  }
  const large = lay(1, 14)
  return large.height <= field.bottom - field.top ? large : lay(0.8, 13)
}

const kindNames: Record<Kind, { sign: string; colour: string }> = {
  PRICE: { sign: 'price', colour: '#ff8f8a' },
  CHARM: { sign: 'charm', colour: '#7fe0dc' },
  SCHEME: { sign: 'scheme', colour: '#c9a6ff' },
  JUNK: { sign: 'doubt', colour: '#d9c3a8' },
}

export const pileScene: SceneMaker = (context) => {
  const { root, motion, input, ui, stage, settings, open, close, onGone } = context
  const { x: left, y: top, width, height } = stage.view.visible
  /** Everything comes down from above together. */
  const cloth = root.addChild(new Container())
  /** What the finger touches is where the cloth will lie; the cards come after on a spring. */
  const touches = new Container()
  const cards = new Container({ sortableChildren: true })
  const laidCards: Card[] = []
  let laid: Laid = { size: 1, spots: [], groups: [], height: 0 }
  let most = 0
  let at = 0
  let dragged = 0
  let flick = 0
  /** The row that was looked at last. */
  let chosen: number | undefined
  const bead = new Graphics()
  const slide: Spring = motion.spring({
    stiffness: 420, damping: 41, precision: 0.05,
    apply(value) {
      cards.y = field.top - value
      bead.y = field.top + 20 + (most ? value / most : 0) * (field.bottom - field.top - 40)
    },
  })

  function scrollTo(y: number): void {
    at = Math.max(0, Math.min(most, y))
    slide.target = at
    touches.y = field.top - at
  }

  /** The finger pushes the cloth itself; let go, it slides on a little. */
  function push({ phase, dy }: Drag): void {
    if (phase === 'start') {
      dragged = at
      flick = 0
    }
    const before = at
    scrollTo(dragged - dy)
    if (phase === 'move') flick = flick * 0.5 + (at - before) * 0.5
    if (phase === 'end') scrollTo(at + flick * 9)
  }

  /** Follows the arrows. The rows above and below peek out, because only what can be seen can be chosen. */
  function follow(): void {
    if (chosen === undefined || !input.byKey) return
    const reach = (cardHeight * laid.size) / 2 + 50
    scrollTo(Math.max(chosen + reach - (field.bottom - field.top), Math.min(chosen - reach, at)))
  }

  function put({ face, x, y }: Laid['spots'][number], index: number): void {
    const { size } = laid
    const card = cards.addChild(new Card(context, face))
    card.position.set(x, y)
    laidCards.push(card)
    const own = motion.spring({ stiffness: 520, damping: 32, value: size, precision: 0.001, apply(now) {
      card.scale.set(now)
      const up = Math.max(0, Math.min(1, (now - size) / (raisedSize - size)))
      card.lift = card.glow = up
      card.zIndex = up > 0.02 ? 1 + up : 0
      // Large, it stays on the cloth: nothing of it is behind the hem or below the edge.
      const reach = (cardHeight * now) / 2
      card.y = y + (Math.max(at + reach - 14, Math.min(at + field.bottom - field.top + 14 - reach, y)) - y) * up
    } })
    const touch = touches.addChild(new Container())
    const half = { w: (cardWidth * size) / 2 + 6, h: (cardHeight * size) / 2 + 6 }
    const show = (): void => closeUpFrom(card, face)
    input.add(touch, {
      name: `card:${face.uid}`,
      order: index,
      area: {
        // Not where the hem lies over it.
        contains: (px, py) => Math.abs(px - x) <= half.w && Math.abs(py - y) <= half.h && py + touches.y > header,
        getBounds: () => new Rectangle(x - half.w, y - half.h, 2 * half.w, 2 * half.h),
      },
      press: show,
      inspect: show,
      drag: push,
      look({ lit }) {
        own.target = lit ? raisedSize : size
        if (lit) chosen = y
      },
    })
    if (settings.calm || y > field.bottom) return
    // They turn over in one sweep, from the upper left corner to the lower right one.
    card.bend.spin = Math.PI
    motion.sequence(
      () => motion.wait(50 + (x - field.left) * 0.13 + y * 0.24),
      () => motion.tween(230, (t) => { card.bend.spin = Math.PI * (1 - t) }),
    )
  }

  function closeUpFrom(card: Card, face: CardFace): void {
    void closeUp(open, face, { x: card.x, y: card.y + cards.y })
  }

  /** Cards on a cloth that is pulled turn up a little at their edges. */
  function sway(): void {
    const lean = Math.max(-0.35, Math.min(0.35, (at - slide.value) * 0.0035))
    laidCards.forEach((card, i) => { card.bend.tip = lean * (0.75 + 0.25 * Math.sin(i * 2.4)) })
  }

  return {
    async enter(params) {
      const faces = params.faces as readonly CardFace[]
      await prepareCards(stage, faces)
      laid = layOut(faces)
      most = Math.max(0, laid.height - (field.bottom - field.top))

      const weave = weaveOf(stage.view.sharpness)
      onGone(() => weave.destroy(true))
      const ground = cloth.addChild(new TilingSprite({ texture: weave, x: left - 40, y: top - 200, width: width + 80, height: height + 240 }))
      ground.tileScale.set(1 / stage.view.sharpness)
      input.add(ground, { name: 'cloth', pointerOnly: true, area: new Rectangle(0, 0, width + 80, height + 240), drag: push })
      cloth.addChild(borders(left, top, width, height), touches, cards)

      for (const { kind, count, y } of laid.groups) {
        const { sign, colour } = kindNames[kind]
        cards.addChild(new Label(`[${sign}]`, 'title', { fill: colour, size: 46, anchor: [0.5, 0.5] })).position.set(88, y - 22)
        cards.addChild(new Label(String(count), 'price', { fill: colours.bone, size: 38, anchor: [0.5, 0.5] })).position.set(88, y + 26)
      }
      laid.spots.forEach(put)

      if (most) {
        cloth.addChild(new Graphics().moveTo(1249, field.top).lineTo(1249, field.bottom).stroke({ width: 5, color: colours.ink, cap: 'round' })
          .moveTo(1249, field.top).lineTo(1249, field.bottom).stroke({ width: 2, color: '#d9a066', cap: 'round' }))
        bead.circle(0, 0, 11).fill(colours.ink).circle(0, 0, 8).fill(colours.saffron).circle(-2.5, -2.5, 2.4).fill('#fff3c4')
        cloth.addChild(bead).x = 1249
      }
      cloth.addChild(hem(left, top, width))
      const title = String(params.title)
      cloth.addChild(new Label(faces.length ? `${title}: ${faces.length}` : title, 'title', { anchor: [0.5, 0.5] })).position.set(stageWidth / 2, 40)
      if (!faces.length) {
        cloth.addChild(new Label('Nothing. When you need a trick, the used ones are shuffled back in.', 'body', { size: 24, anchor: [0.5, 0.5] })).position.set(stageWidth / 2, 360)
      }
      ui.tag({ name: 'close', command: 'back', label: 'Back', dye: 'walnut', x: 1180, y: 0, cord: 16, press: close })
      scrollTo(0)
      slide.settle()

      motion.each(follow)
      if (settings.calm) return
      cloth.y = -140
      motion.spring({ stiffness: 260, damping: 24, value: -140, target: 0, precision: 0.1, apply: (y) => { cloth.y = Math.min(0, y) } })
      motion.each(sway)
    },
    command(command) {
      if (command !== 'pile') return false
      close()
      return true
    },
    scroll: (pixels) => scrollTo(at + pixels),
  }
}

/** Dark wool, so that the cards are the brightest thing on it. */
function weaveOf(sharpness: number): Texture {
  const size = 96
  const { canvas, ctx } = makeCanvas(size * sharpness, size * sharpness)
  const random = createRandom(31)
  ctx.scale(sharpness, sharpness)
  ctx.fillStyle = '#241a45'
  ctx.fillRect(0, 0, size, size)
  for (let y = 0; y < size; y += 3) {
    for (let x = (y / 3) % 2 ? 0 : 3; x < size; x += 6) {
      ctx.fillStyle = mix('#241a45', random() < 0.5 ? '#3b2d68' : '#170f30', 0.25 + random() * 0.45)
      ctx.fillRect(x, y, 5, 2.2)
    }
  }
  return Texture.from(canvas, true)
}

/** Woven stripes down both sides. */
function borders(left: number, top: number, width: number, height: number): Graphics {
  const g = new Graphics()
  for (const [x, way] of [[left, 1], [left + width, -1]] as const) {
    const strip = (from: number, wide: number, colour: string): void => { g.rect(way > 0 ? x + from : x - from - wide, top - 200, wide, height + 240).fill(colour) }
    strip(0, 22, '#8f1636')
    strip(22, 4, '#d98a1d')
    for (let y = top - 194; y < top + height + 20; y += 26) {
      const middle = x + way * 11
      g.poly([middle, y, middle + 8, y + 11, middle, y + 22, middle - 8, y + 11]).fill('#e6a52c')
      g.poly([middle, y + 6, middle + 3.6, y + 11, middle, y + 16, middle - 3.6, y + 11]).fill('#3a1030')
    }
  }
  return g
}

/** The upper edge hangs over the cards, with a row of tassels. */
function hem(left: number, top: number, width: number): Graphics {
  const g = new Graphics()
  const from = left - 40
  const right = left + width + 40
  for (let x = from + 9; x < right; x += 18) {
    g.poly([x - 5.5, header - 8, x + 5.5, header - 8, x + 3, header + 7, x + 4.5, header + 13, x - 4.5, header + 13, x - 3, header + 7]).fill('#1a0b12')
    g.poly([x - 3.5, header - 8, x + 3.5, header - 8, x + 1.6, header + 6, x + 2.8, header + 11, x - 2.8, header + 11, x - 1.6, header + 6]).fill('#d98a1d')
  }
  g.rect(from, top - 200, right - from, header - top + 200).fill('#4a1238')
  g.rect(from, header - 14, right - from, 14).fill('#8f1636')
  g.rect(from, header - 17, right - from, 3).fill('#d98a1d')
  g.rect(from, header - 1, right - from, 4).fill(colours.ink)
  for (let x = from + 13; x < right; x += 26) g.poly([x, header - 13, x + 9, header - 7.5, x, header - 2, x - 9, header - 7.5]).fill('#e6a52c')
  return g
}
