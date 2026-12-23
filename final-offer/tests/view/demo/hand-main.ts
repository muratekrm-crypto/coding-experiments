import '../../../src/fonts.css'
import '../../../src/style.css'
import { createEngine, type Engine } from '../../../src/view/engine/index.ts'
import { closeUpScene } from '../../../src/view/haggle/inspect.ts'
import { pileScene } from '../../../src/view/haggle/pile.ts'
import { statesScene, tableScene, wallScene } from './hand-scenes.ts'

declare global {
  interface Window { demo?: Engine & { log: string[] } }
}

const log: string[] = []
const query = new URLSearchParams(location.search)
const engine = await createEngine({ manual: query.has('manual') })
engine.scenes.home = 'table'
engine.scenes.add('table', tableScene(log))
engine.scenes.add('wall', wallScene)
engine.scenes.add('states', statesScene)
engine.scenes.add('closeup', closeUpScene)
engine.scenes.add('pile', pileScene)
await engine.scenes.go(query.get('scene') ?? 'table', Object.fromEntries(query))
window.demo = Object.assign(Object.create(engine) as Engine, { log })
