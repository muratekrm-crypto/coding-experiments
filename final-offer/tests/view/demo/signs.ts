import { Container, Graphics, Sprite, Texture } from 'pixi.js'
import { makeCanvas } from '../../../src/art/canvas.ts'
import { cardLayout, cardSize, drawCard, type CardFace } from '../../../src/art/frame.ts'
import { signs, slides } from '../../../src/art/index.ts'
import { colours, Label, paper, plate, receipt, type SceneContext, type SceneMaker } from '../../../src/view/engine/index.ts'

const effects: [CardFace, string, string][] = [
  [{ type: 'PRICE', rarity: 'C', slide: slides.special! }, 'Silly Price', '+60  [back] 2'],
  [{ type: 'CHARM', rarity: 'U', slide: slides.tea! }, 'Second Glass', '[quick]  [closer] 1  [glass] 1'],
  [{ type: 'SCHEME', rarity: 'R', slide: slides.go! }, 'Hm.', '×1.1  [grows] 0.15'],
]

/** A card as it lies in the hand, 132 pixels wide. */
function card({ stage, onGone }: SceneContext, [face, name, effect]: (typeof effects)[number]): Container {
  const size = 132 / cardSize.w
  const { sharpness } = stage.view
  const { canvas, ctx } = makeCanvas(cardSize.w * size * sharpness, cardSize.h * size * sharpness)
  ctx.scale(size * sharpness, size * sharpness)
  drawCard(ctx, face, size * sharpness)
  const texture = Texture.from({ resource: canvas }, true)
  onGone(() => texture.destroy(true))
  const picture = new Sprite({ texture, scale: 1 / sharpness })
  const title = new Label(name, 'name', { size: 13, outline: 0, fill: cardLayout.name.colour, anchor: [0.5, 0.5] })
  title.position.set(cardLayout.name.x * size, cardLayout.name.y * size)
  const line = new Label(effect, 'name', { size: 21, outline: 3, fill: cardLayout.effect.colour, anchor: [0.5, 0.5] })
  line.position.set(cardLayout.effect.x * size, cardLayout.effect.y * size)
  return new Container({ children: [picture, title, line] })
}

/** Signs where the game uses them: on cards, in a bubble, on buttons, the name plate and the receipt; all of them below. */
export const signsScene: SceneMaker = (context) => ({
  enter() {
    const { root, ui, go } = context
    const put = (view: Container, x: number, y: number): void => void root.addChild(view).position.set(x, y)
    const words = (text: string, x: number, y: number, look: 'body' | 'strong' | 'small' = 'body'): void => put(new Label(text, look, { fill: colours.ink }), x, y)
    root.addChild(new Graphics().rect(0, 0, 1280, 300).fill('#ffe9a3').rect(0, 300, 1280, 420).fill(colours.house))

    put(paper(250, 74, 125, 3), 40, 34)
    words('Next: [back] 2 or [closer] 2\nOn the [door]: one trick.', 58, 52)
    put(plate({ width: 290, height: 104, cord: 20, seed: 5 }), 480, 10)
    put(new Label('Madam Doorframe', 'name', { fill: colours.madder, outline: 0, size: 24 }), 375, 33)
    words('Every string: [back] 1. Hates [glass-empty].', 352, 63, 'small')
    words('[heart-half] Say nothing for a string, 2 of 4', 352, 86, 'small')
    put(receipt(210, 196, 7), 1010, 0)
    const lines = ['+60    Silly Price', '×1.5   [home]  [number]', '−20%   [falls]', '×1.25  [shake]', '−[biscuit]    −[biscuit-half]']
    lines.forEach((line, i) => words(line, 1028, 20 + i * 32, 'strong'))

    ui.tag({ name: 'shake', label: '[shake] Shake', dye: 'madder', x: 140, y: 130 })
    ui.tag({ name: 'sold', label: 'Sold!  [favour] 3', dye: 'saffron', x: 350, y: 150 })
    ui.tag({ name: 'half', label: 'Half price!  −[biscuit-half]', dye: 'violet', x: 620, y: 150 })
    ui.tag({ name: 'cold', label: '[lock] Hand', dye: 'turquoise', x: 860, y: 150, enabled: false })
    ui.tag({ name: 'parts', command: 'back', label: '[return] Back to the parts', dye: 'indigo', x: 860, y: 40, press: () => void go('parts') })

    effects.forEach((effect, i) => put(card(context, effect), 60 + i * 160, 320))
    Object.keys(signs).forEach((id, i) => {
      const x = 590 + (i % 11) * 60
      const y = 345 + Math.floor(i / 11) * 72
      put(new Label(`[${id}]`, 'name', { anchor: [0.5, 0.5], size: 36, outline: 4 }), x, y)
      put(new Label(id, 'small', { anchor: [0.5, 0.5], size: 11 }), x, y + 28)
    })
  },
})
