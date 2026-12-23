// A player who is not in the way: looks one trick ahead, dares a little, and does the same for the same seed.
import { act, clone, legal, newWeek, preview, priceOf, shakeOdds } from '../src/core/index.ts'
import { seedOf } from '../src/app/address.ts'
import { fillShop, setupFor } from '../src/app/content.ts'
import { createRandom } from '../src/view/engine/random.ts'

fillShop()

/** Every action of a run, with the state after each: `[{ action, state }]`. */
export function planFor(seed, most = Infinity) {
  const setup = setupFor(seedOf(String(seed)))
  const run = newWeek(setup)
  const steps = []
  while (steps.length < most && legal(run).length) {
    const action = choose(run, steps.length)
    act(run, action)
    steps.push({ action, state: clone(run) })
  }
  return { setup, steps }
}

function choose(run, n) {
  const random = createRandom(run.seed * 31 + n)
  const any = (list) => list[Math.floor(random() * list.length)]
  const all = legal(run)
  const of = (kind) => all.filter((action) => action.a === kind)
  const phase = run.phase === 'haggle' ? run.haggle?.phase : run.phase
  if (phase === 'shake') {
    const { breakers, of: pile } = shakeOdds(run)
    return of('sold')[0] && breakers.length / pile > random() * 0.6 ? of('sold')[0] : of('shake')[0]
  }
  if (phase !== 'talk') return any(all)
  if (of('hand')[0] && priceOf(run.haggle) > run.haggle.rent * (1 + random())) return of('hand')[0]
  if (of('swallow')[0] && random() < 0.12) return any(of('swallow'))
  const looks = [any(all), any(all), any(all), any(all)].filter((action) => action.a !== 'swallow' && action.a !== 'hand')
  return looks.length ? looks.sort((a, b) => worth(run, b) - worth(run, a))[0] : any(all)
}

function worth(run, action) {
  const { then, leaves } = preview(run, action)
  return leaves ? 0 : then.home + then.price
}
