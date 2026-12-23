// Everything the landlord can do, for the eye.
import '../../../src/fonts.css'
import '../../../src/style.css'
import { Container, Rectangle } from 'pixi.js'
import { lamps, type Lamp } from '../../../src/art/palette.ts'
import { createEngine, Label, type Dye, type Engine } from '../../../src/view/engine/index.ts'
import { createLandlord, type Landlord } from '../../../src/view/haggle/landlord.ts'

declare global {
  interface Window { landlord?: { engine: Engine; he: Landlord; cues: string[] } }
}

const query = new URLSearchParams(location.search)
const engine = await createEngine({ manual: query.has('manual') })
engine.scenes.home = 'box'
engine.scenes.add('box', (context) => ({
  enter() {
    const { root, ui, input } = context
    const cues: string[] = []
    const heard = root.addChild(new Label('', 'body'))
    heard.position.set(270, 640)
    const he = createLandlord(context, {
      day: (query.get('day') ?? 'mon') as Lamp,
      cue(name, params) {
        cues.push(name)
        heard.text = `${name} ${params?.size.toFixed(1) ?? ''}`
      },
    })
    root.addChild(he.view).position.set(16, 492)

    let rent = 900, price = 0, biscuits = 3
    const bid = (next: number) => { price = next; he.price(price) }
    const lose = (cost: 0 | 0.5 | 1) => {
      biscuits = Math.max(0, biscuits - cost)
      if (cost) void (cost === 1 ? he.crunch() : he.bite())
    }
    const deeds: [string, Dye, () => void][] = [
      ['New customer', 'turquoise', () => { rent = Math.round(rent * 1.7); price = 0; void he.rent(rent) }],
      ['Price up', 'madder', () => bid(Math.round(Math.max(price * 1.3, rent * 0.3)))],
      ['Price × 3', 'madder', () => bid(price * 3)],
      ['Price down', 'madder', () => bid(Math.round(price / 2))],
      ['Sold', 'saffron', () => { void he.collect(price); lose(price >= rent ? 0 : price >= rent / 2 ? 0.5 : 1) }],
      ['They walked', 'saffron', () => lose(1)],
      ['Half', 'saffron', () => lose(0.5)],
      ['Half a biscuit', 'leaf', () => he.biscuits(biscuits = Math.min(4, biscuits + 0.5))],
      ['Night', 'indigo', () => void he.leave()],
      ['Friday', 'indigo', () => void he.watch()],
      ['Offer', 'indigo', () => void he.offer()],
    ]
    deeds.forEach(([label, dye, press], i) => ui.tag({ name: label, label, dye, x: 330 + (i % 6) * 160, y: 90 + Math.floor(i / 6) * 110, press }))
    ;(Object.keys(lamps) as Lamp[]).forEach((day, i) => ui.tag({ name: day, label: day, dye: 'violet', x: 330 + i * 150, y: 320, press: () => he.day(day) }))
    for (const [i, cost] of ([0.5, 1] as const).entries()) {
      const choice = root.addChild(new Container({ y: 420 + i * 80 }))
      choice.addChild(new Label(`Rest here: a choice that costs ${cost === 1 ? 'a biscuit' : 'half a biscuit'}`, 'name')).position.set(270, 20)
      input.add(choice, { name: `costs${cost}`, area: new Rectangle(260, 0, 560, 70), look: ({ lit }) => he.threaten(lit ? cost : 0) })
    }

    void he.rent(rent)
    window.landlord = { engine, he, cues }
  },
}))
await engine.scenes.go('box')
