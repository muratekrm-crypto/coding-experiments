// Plays the built page with mouse and keys: npm run play -- --seed abc --runs 1 --speed 8 [--most 120] [--size 960x540]
// After every action the core, the state on the page and the picture must agree. Ends with 1 if anything is wrong.
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { priceOf } from '../src/core/index.ts'
import { look, openPage, perform, readArgs, reload } from './page.mjs'
import { planFor } from './plan.mjs'

const { options } = readArgs(process.argv.slice(2))
const { seed = 'abc', runs = 1, speed = 8, most = 120, size = '960x540' } = options
let failed = false
for (let i = 0; i < Number(runs); i++) failed = !(await playRun(i ? `${seed}${i}` : seed)) || failed
process.exitCode = failed ? 1 : 0

async function playRun(name) {
  const started = Date.now()
  const { setup, steps } = planFor(name, Number(most))
  const { page, problems, close } = await openPage({ size, query: { seed: name, speed, mute: '' } })
  const middle = Math.floor(steps.length / 2)
  let done = 0
  try {
    if (!isDeepStrictEqual(await page.evaluate(() => __fo.setup()), setup)) problems.push('the page has another setup for this seed')
    for (const { action, state } of steps) {
      if (done === middle) await reload(page)
      await perform(page, action, done % 3 === 2 ? 'keys' : 'mouse')
      done++
      problems.push(...disagreements(await look(page), action, state, done))
      if (problems.length) break
    }
  } catch (error) {
    problems.push(`action ${done + 1}, ${JSON.stringify(steps[done]?.action)}: ${error.message}`)
  }
  if (problems.length) await keepPicture(page, name).catch(() => undefined)
  await close()

  const seconds = ((Date.now() - started) / 1000).toFixed(1)
  const sales = steps[done - 1]?.state.sales.length ?? 0
  console.log(`${problems.length ? 'FAIL' : 'ok  '} seed ${name}: ${done} of ${steps.length} actions, ${sales} customers gone, one reload, ${seconds} s`)
  for (const problem of problems) console.error(`play: ${problem}`)
  return !problems.length
}

function disagreements({ state, actions, shown, rects, errors }, action, expected, n) {
  const found = errors.map(({ where, message }) => `${where}: ${message}`)
  const table = expected.haggle
  const hand = table?.hand.filter((uid) => uid >= 0) ?? []
  const same = (what, screen, core) => {
    if (!isDeepStrictEqual(screen, core)) found.push(`action ${n}, ${JSON.stringify(action)}: ${what} is ${JSON.stringify(screen)}, the core says ${JSON.stringify(core)}`)
  }
  same('the number of actions', actions.length, n)
  if (!isDeepStrictEqual(state, JSON.parse(JSON.stringify(expected)))) found.push(`action ${n}, ${JSON.stringify(action)}: the state of the page is not that of the core; the page did ${JSON.stringify(actions.at(-1))}`)
  same('the price on screen', shown?.price, table ? priceOf(table) : null)
  same('the tile on screen', shown?.tile, table ? table.tile : null)
  same('the hand on screen', shown?.hand, hand)
  same('the hand within reach', rects.map(({ name }) => name).filter((name) => hand.some((uid) => name === `card:${uid}`)).length, hand.length)
  return found
}

async function keepPicture(page, name) {
  const folder = resolve(import.meta.dirname, '../shots')
  mkdirSync(folder, { recursive: true })
  const path = join(folder, `play-${name}.png`)
  await page.screenshot({ path })
  console.error(`play: see ${path}`)
}
