import '../../../src/fonts.css'
import '../../../src/style.css'
import { createEngine, type Engine, type SceneMaker } from '../../../src/view/engine/index.ts'
import { createTheatre, type Theatre } from '../../../src/view/theatre/index.ts'
import type { Lamp } from '../../../src/art/palette.ts'

declare global {
  interface Window { house?: { engine: Engine; theatre: Theatre } }
}

const query = new URLSearchParams(location.search)
let theatre: Theatre

const haggleScene: SceneMaker = (context) => ({
  enter() {
    theatre = createTheatre(context, { day: (query.get('day') ?? 'mon') as Lamp })
    context.root.addChild(theatre.view)
    theatre.place('rifat', 'counter', { mood: 'tempted' })
    if (!query.has('empty')) theatre.place('looker', 3)
    theatre.seats(['napper', 'looker', 'rifat', null])
    void theatre.goods('lamp')
    theatre.glasses(2, 3)
    theatre.extras(4)
    theatre.onlookers(4)
  },
  update: (ms) => theatre.update(ms),
})

const engine = await createEngine({ manual: query.has('manual') })
engine.scenes.add('haggle', haggleScene)
await engine.scenes.go('haggle')
window.house = { engine, theatre: theatre! }
