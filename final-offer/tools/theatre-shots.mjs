// Pictures and measurements of the theatre: node tools/theatre-shots.mjs <folder> [part …]
// Parts: days small moods beside frames measure entrance walk flare lastcall leave homecoming roll tiles audience daychange curtain lamp. Default: all.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { createServer } from 'vite'

const { chromium } = createRequire(import.meta.url)('playwright') // installed globally
const [folder, ...chosen] = process.argv.slice(2)
if (!folder) throw new Error('usage: node tools/theatre-shots.mjs <folder> [part …]')
const out = resolve(folder)
mkdirSync(out, { recursive: true })

const root = resolve(import.meta.dirname, '..')
const server = await createServer({ root, logLevel: 'error', server: { port: 5307, hmr: false, watch: null } })
await server.listen()
const home = server.resolvedUrls.local[0] // another port if somebody else is looking at the theatre
const browser = await chromium.launch()
const problems = []

const stage = { x: 0, y: 0, width: 1280, height: 720 }
const upper = { x: 0, y: 0, width: 1280, height: 480 }
const parts = {
  days, small, moods, beside, frames, measure,
  entrance: () => strip('entrance', 'enter', { every: 90, count: 12, before: 'empty' }),
  walk: () => strip('walk', 'walk', { every: 60, count: 12 }),
  flare: () => strip('flare', 'flare', { every: 60, count: 12, clip: stage }),
  lastcall: () => strip('lastcall', 'lastcall', { every: 150, count: 9 }),
  leave: () => strip('leave', 'leave', { every: 130, count: 12 }),
  roll: () => strip('roll', 'roll', { every: 110, count: 12 }),
  tiles: () => strip('tiles', 'tiles', { every: 100, count: 12, clip: { x: 230, y: 300, width: 930, height: 190 }, columns: 2 }),
  homecoming: () => strip('homecoming', 'homecoming', { every: 420, count: 18 }),
  audience: () => strip('audience', 'uproar', { every: 90, count: 9, clip: stage }),
  daychange: () => strip('daychange', 'nextday', { every: 110, count: 12 }),
  curtain: () => strip('curtain', 'curtain', { every: 130, count: 12, clip: stage }),
  lamp: () => strip('lamp', 'lamp', { every: 70, count: 12, clip: stage }),
}
try {
  for (const name of chosen.length ? chosen : Object.keys(parts)) {
    await parts[name]()
    console.log(`done ${name}`)
  }
} finally {
  await browser.close()
  await server.close()
}
if (problems.length) {
  console.error(problems.map((problem) => `theatre-shots: ${problem}`).join('\n'))
  process.exit(1)
}

async function open({ width = 1280, height = 720, query = '' } = {}) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => { if (['error', 'warning'].includes(message.type()) && !/GPU stall/.test(message.text())) problems.push(message.text().slice(0, 300)) })
  await page.goto(`${home}tools/theatre-demo.html?manual&bare&${query}`)
  await page.waitForFunction(() => window.house, null, { timeout: 40000 })
  const step = (ms) => page.evaluate(async (left) => { for (; left > 0; left -= 20) await house.engine.clock.step(Math.min(20, left)) }, ms)
  await step(700)
  return {
    page, step,
    act: (name) => page.evaluate((act) => void house.acts[act](), name),
    async close() {
      const errors = await page.evaluate(() => house.engine.errors.list().map(String))
      problems.push(...errors)
      await page.close()
    },
  }
}

async function days() {
  const demo = await open()
  for (const day of ['mon', 'tue', 'wed', 'thu', 'fri', 'night']) {
    await demo.page.evaluate((next) => void house.theatre.day(next, 0), day)
    await demo.step(300)
    await demo.page.screenshot({ path: join(out, `day-${day}.png`) })
  }
  await demo.close()
  await sheet('days', ['mon', 'tue', 'wed', 'thu', 'fri', 'night'].map((day) => `day-${day}.png`), 2, 800)
}

async function moods(size = {}, prefix = 'mood') {
  const demo = await open(size)
  for (const mood of ['shake', 'lastcall', 'half', 'gone']) {
    await demo.page.evaluate((next) => void house.theatre.lights(next, 300), mood)
    await demo.step(500)
    await demo.page.screenshot({ path: join(out, `${prefix}-${mood}.png`) })
  }
  await demo.close()
}

/** As large as the pane in which most people will see it first. */
async function small() {
  const demo = await open({ width: 720, height: 405 })
  for (const day of ['mon', 'tue', 'wed', 'thu', 'fri']) {
    await demo.page.evaluate((next) => void house.theatre.day(next, 0), day)
    await demo.step(200)
    await demo.page.screenshot({ path: join(out, `small-${day}.png`) })
  }
  await demo.close()
  await moods({ width: 720, height: 405 }, 'small')
}

async function strip(name, act, { every, count, before, clip = upper, columns = 3 }) {
  const demo = await open({ query: before ?? '' })
  await demo.act(act)
  const files = []
  for (let i = 0; i < count; i++) {
    await demo.step(every)
    const file = `${name}-${String(i).padStart(2, '0')}.png`
    await demo.page.screenshot({ path: join(out, file), clip })
    files.push(file)
  }
  await demo.close()
  await sheet(`strip-${name}`, files, columns, 640)
}

async function beside() {
  const demo = await open()
  await demo.page.screenshot({ path: join(out, 'ours.png') })
  await demo.close()
  writeFileSync(join(out, 'north.png'), readFileSync(join(root, 'docs/ref/north.png')))
  await sheet('beside-north', ['north.png', 'ours.png'], 2, 1000)
}

async function frames() {
  for (const [width, height] of [[1280, 900], [1500, 600], [600, 900], [1366, 740]]) {
    const demo = await open({ width, height })
    await demo.page.screenshot({ path: join(out, `frame-${width}x${height}.png`) })
    await demo.close()
  }
}

/** Script time only: the software renderer of this browser says nothing about a graphics card. */
async function measure() {
  const demo = await open()
  const numbers = await demo.page.evaluate(() => house.measure())
  console.log(JSON.stringify(numbers, null, 1))
  await demo.close()
}

async function sheet(name, files, columns, width) {
  const page = await browser.newPage({ viewport: { width: columns * width + (columns + 1) * 6, height: 400 }, deviceScaleFactor: 1 })
  const pictures = files.map((file) => `<img width="${width}" src="data:image/png;base64,${readFileSync(join(out, file)).toString('base64')}">`)
  await page.setContent(`<style>body{margin:6px;background:#000;display:grid;gap:6px;grid-template-columns:repeat(${columns},${width}px)}img{display:block}</style>${pictures.join('')}`)
  await page.screenshot({ path: join(out, `${name}.png`), fullPage: true })
  await page.close()
}
