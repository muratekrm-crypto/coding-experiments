import '../../../src/fonts.css'
import '../../../src/style.css'
import { createEngine, type Engine } from '../../../src/view/engine/index.ts'
import { teaScene } from './example.ts'
import { brokenScene, menuScene, partsScene, plainScene, scriptScene, unseenScene } from './scenes.ts'
import { signsScene } from './signs.ts'

declare global {
  interface Window { demo?: Engine & { log: string[] } }
}

const log: string[] = []
const manual = new URLSearchParams(location.search).has('manual')
const engine = await createEngine({ manual })
engine.scenes.home = 'parts'
engine.scenes.add('parts', partsScene(log))
engine.scenes.add('plain', plainScene(log))
engine.scenes.add('menu', menuScene(log))
engine.scenes.add('script', scriptScene(log))
engine.scenes.add('example', teaScene)
engine.scenes.add('signs', signsScene)
engine.scenes.add('broken', brokenScene)
engine.scenes.add('unseen', unseenScene)
engine.clock.onPause((paused) => log.push(paused ? 'pause' : 'go on'))
await engine.scenes.go('parts')
window.demo = Object.defineProperties({ log } as Engine & { log: string[] }, Object.getOwnPropertyDescriptors(engine))
