// Stills of moments of a run, or of scenes: npm run shots -- --seed abc --at 5,9 [--scene settings] [--size 1280x720] [--scale 1] [--out shots]
// `--at 5` is the table after the fifth action of the player in tools/plan.mjs.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { jumpTo, openPage, readArgs } from './page.mjs'
import { planFor } from './plan.mjs'

const { options } = readArgs(process.argv.slice(2))
const { seed = 'abc', at = options.scene ? '0' : '1', scene, size, scale = 1, out = resolve(import.meta.dirname, '../shots') } = options
const moments = at.split(',').map(Number).sort((a, b) => a - b)
if (moments.some((n) => !Number.isInteger(n) || n < 0)) throw new Error(`--at wants numbers like 5,9, not "${at}"`)
const { steps } = planFor(seed, moments.at(-1))
mkdirSync(out, { recursive: true })

const { page, problems, close } = await openPage({ size, scale, query: { seed, clock: 'manual', mute: '' } })
try {
  for (const n of moments) {
    if (n > steps.length) throw new Error(`this run is over after ${steps.length} actions`)
    await jumpTo(page, steps, n)
    await take(`${seed}-${n}`)
    if (scene) {
      await page.evaluate(async (name) => {
        await __fo.scene(name, {}, true)
        await __fo.idle()
        for (let i = 0; i < 60; i++) await __fo.step(17)
      }, scene)
      await take(`${seed}-${n}-${scene}`)
      break
    }
  }
  problems.push(...(await page.evaluate(() => __fo.errors())).map(({ where, message }) => `${where}: ${message}`))
} finally {
  await close()
}
for (const problem of problems) console.error(`shots: ${problem}`)
process.exitCode = problems.length ? 1 : 0

async function take(name) {
  const path = join(out, `${name}.png`)
  writeFileSync(path, await page.screenshot())
  console.log(path)
}
