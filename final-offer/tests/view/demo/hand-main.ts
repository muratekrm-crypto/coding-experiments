import '../../../src/fonts.css'
import '../../../src/style.css'
import { createEngine, type Engine } from '../../../src/view/engine/index.ts'
import { wallScene } from './hand-scenes.ts'

declare global {
  interface Window { demo?: Engine & { log: string[] } }
}

const log: string[] = []
const query = new URLSearchParams(location.search)
const engine = await createEngine({ manual: query.has('manual') })
engine.scenes.home = 'wall'
engine.scenes.add('wall', wallScene)
await engine.scenes.go(query.get('scene') ?? 'wall', Object.fromEntries(query))
window.demo = Object.assign(Object.create(engine) as Engine, { log })
