// One action as consecutive pictures on one sheet: npm run strip -- --seed abc --action 7 --frames 16 --every 50 [--by keys] [--size 1280x720] [--columns 4] [--out shots]
// The action is done with the real mouse; the clock is stepped by hand, so the same call gives the same sheet.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { contactSheet, film, jumpTo, openPage, perform, readArgs } from './page.mjs'
import { planFor } from './plan.mjs'

const { options } = readArgs(process.argv.slice(2))
const { seed = 'abc', action = 2, frames = 16, every = 50, by = 'mouse', size, columns = 4, out = resolve(import.meta.dirname, '../shots') } = options
const n = Number(action)
const { steps } = planFor(seed, n)
if (!(n >= 1) || steps.length < n) throw new Error(`--action wants a number from 1 to ${steps.length}`)

const { browser, page, problems, close } = await openPage({ size, query: { seed, clock: 'manual', mute: '' } })
try {
  await jumpTo(page, steps, n - 1)
  await perform(page, steps[n - 1].action, by)
  const pictures = await film(page, Number(frames), Number(every))
  mkdirSync(out, { recursive: true })
  const path = join(out, `${seed}-${n}-strip.png`)
  writeFileSync(path, await contactSheet(browser, pictures, { columns: Number(columns) }))
  problems.push(...(await page.evaluate(() => __fo.errors())).map(({ where, message }) => `${where}: ${message}`))
  console.log(`${path}  ${JSON.stringify(steps[n - 1].action)}`)
} finally {
  await close()
}
for (const problem of problems) console.error(`strip: ${problem}`)
process.exitCode = problems.length ? 1 : 0
