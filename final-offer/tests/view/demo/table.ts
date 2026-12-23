import { Container } from 'pixi.js'
import '../../../src/fonts.css'
import '../../../src/style.css'
import type { Lamp } from '../../../src/art/palette.ts'
import { createEngine, type Engine, type SceneMaker } from '../../../src/view/engine/index.ts'
import { createBeads, type Beads, type Haggle } from '../../../src/view/haggle/beads.ts'
import { createPriceTag, type PriceTag } from '../../../src/view/haggle/tag.ts'
import { photograph, still } from './still.ts'

declare global {
  interface Window { table?: Demo }
}

interface Parts { tag: PriceTag; beads: Beads }
interface Demo {
  engine: Engine
  readonly parts: Parts
  readonly log: string[]
  usual: typeof usual
}

/** ?day=tue, ?back=picture of the theatre, ?manual for pictures step by step */
const query = new URLSearchParams(location.search)
const log: string[] = []
/** Four strings of three, as usual. */
const usual = (fallen: number, extra: Partial<Haggle['strings'][number]>[] = []): Haggle => {
  const moves = [[{ sign: '[back] 1' }], [{ sign: '[back] 2', odds: '1 in 2' }, { sign: '[closer] 2', odds: '1 in 2' }], [{ sign: '[back] 1' }], [{ sign: '[home]' }]]
  const strings = moves.map((move, i) => ({ beads: 3, fallen: Math.max(0, Math.min(3, fallen - i * 3)), moves: move, ...extra[i] }))
  return { strings, current: Math.floor(fallen / 3) }
}
let parts: Parts

const tableScene: SceneMaker = (context) => {
  const { root } = context
  return {
    async enter() {
      const back = query.get('back')
      root.addChild(back ? await photograph(back) : await still((query.get('day') ?? 'mon') as Lamp, { x: 766, mood: 'tempted' }))
      const front = root.addChild(new Container())

      const tag = createPriceTag(context, { reached: ({ favours, biscuits }) => log.push(`reached ${favours || -biscuits}`) })
      tag.view.position.set(640, -12)
      tag.set({ price: 90, worth: 90, rent: 900 })
      front.addChild(tag.view)

      const beads = createBeads(context, { click: ({ last, silent }) => log.push(`click${last ? ' last' : ''}${silent ? ' silent' : ''}`) })
      beads.view.position.set(640, 470)
      beads.set(usual(1))
      front.addChild(beads.view)

      parts = { tag, beads }
    },
  }
}

const engine = await createEngine({ manual: query.has('manual') })
engine.scenes.add('table', tableScene)
await engine.scenes.go('table')
window.table = { engine, get parts() { return parts }, log, usual }
