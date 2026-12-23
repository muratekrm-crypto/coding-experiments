import { Container } from 'pixi.js'
import '../../../src/fonts.css'
import '../../../src/style.css'
import type { Lamp } from '../../../src/art/palette.ts'
import { createEngine, type Engine, type Motion, type SceneMaker } from '../../../src/view/engine/index.ts'
import { createPriceTag, type PriceTag } from '../../../src/view/haggle/tag.ts'
import { photograph, still } from './still.ts'

declare global {
  interface Window { table?: Demo }
}

interface Parts { tag: PriceTag }
interface Demo {
  engine: Engine
  readonly parts: Parts
  readonly log: string[]
}

/** ?day=tue, ?back=picture of the theatre, ?manual for pictures step by step */
const query = new URLSearchParams(location.search)
const log: string[] = []
let parts: Parts

const tableScene: SceneMaker = (context) => {
  const { root } = context
  return {
    async enter() {
      const back = query.get('back')
      root.addChild(back ? await photograph(back) : await still((query.get('day') ?? 'mon') as Lamp, { x: 766, mood: 'tempted' }))
      const front = root.addChild(new Container())

      const tag = createPriceTag(context, { reached: (favours) => log.push(`reached ${favours}`) })
      tag.view.position.set(640, -12)
      tag.set({ price: 90, worth: 90, rent: 900 })
      front.addChild(tag.view)

      parts = { tag }
    },
  }
}

const engine = await createEngine({ manual: query.has('manual') })
engine.scenes.add('table', tableScene)
await engine.scenes.go('table')
window.table = { engine, get parts() { return parts }, log }
export type { Motion }
