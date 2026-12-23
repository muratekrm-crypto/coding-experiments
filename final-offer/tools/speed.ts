import { act, clone, legal, newRun, preview, register, shakeOdds } from '../src/core/index.ts'
import type { RunState } from '../src/core/index.ts'
import { everything } from '../tests/core/fixtures/all.ts'
import { generator } from '../tests/core/fixtures/random.ts'

/** How fast the core is, on one core, without anybody listening: `node tools/speed.ts`. */
register(everything)
const deck = ['special', 'special', 'special', 'special', 'silly', 'silly', 'tea', 'tea', 'tea', 'sit', 'loss', 'come', 'stitch', 'whisper', 'hold']
const people = ['looker', 'phone', 'half', 'contra', 'napper', 'critic', 'gambler', 'auntie', 'kid', 'shy']
const roll = generator(7)

/** Somebody comes in; whoever plays at random has never seen a card. */
function careless(seed: number, stools: string[]): RunState {
  const run = newRun({ seed, deck, stools, queue: [{ cust: people[seed % people.length]!, goods: 'lamp' }] })
  act(run, { a: 'go' })
  while (run.haggle!.phase !== 'done') {
    const actions = legal(run)
    act(run, actions[roll(actions.length)]!)
  }
  return run
}

function perSecond(times: number, what: (i: number) => void): number {
  const from = process.hrtime.bigint()
  for (let i = 0; i < times; i++) what(i)
  return times / (Number(process.hrtime.bigint() - from) / 1e9)
}

const table = newRun({ seed: 3, deck, stools: ['looker', 'critic'], queue: [{ cust: 'looker', goods: 'lamp' }] })
act(table, { a: 'go' })
act(table, { a: 'play', uid: table.haggle!.hand[0]! })
const play = legal(table)[0]!
perSecond(1000, (i) => { careless(i, []) })

const show = (what: string, n: number): void => { console.log(`${what.padEnd(34)}${Math.round(n).toLocaleString('en-GB').padStart(12)} a second`) }
show('careless haggles', perSecond(4000, (i) => { careless(i, []) }))
show('careless haggles, four regulars', perSecond(3000, (i) => { careless(i, ['looker', 'critic', 'envoy', 'philosopher']) }))
show('clone', perSecond(200_000, () => { clone(table) }))
show('preview', perSecond(10_000, () => { preview(table, play) }))
show('shakeOdds', perSecond(5000, () => { shakeOdds(table) }))
