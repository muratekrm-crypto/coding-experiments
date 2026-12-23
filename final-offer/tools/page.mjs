// The built page in Chromium, played with a real mouse and real keys. For play, shots, strip, hands and the end-to-end test.
import { existsSync, globSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'vite'

export const { chromium } = createRequire(import.meta.url)('playwright') // installed globally
const root = resolve(import.meta.dirname, '..')
export const built = join(root, 'dist/index.html')

/** Builds the page if there is none, or if anything in it is newer. */
export async function ensureBuilt() {
  const sources = ['index.html', 'package.json', 'vite.config.ts', ...globSync('{src,tests/app,tests/core/fixtures}/**/*.*', { cwd: root })]
  const newest = Math.max(...sources.map((file) => statSync(join(root, file)).mtimeMs))
  if (existsSync(built) && statSync(built).mtimeMs >= newest) return
  await build({ root, logLevel: 'error' })
}

export function sizeOf(text = '1280x720') {
  const [, width, height] = /^(\d{3,4})x(\d{3,4})$/.exec(text) ?? []
  if (!width) throw new Error(`--size wants something like 1280x720, not "${text}"`)
  return { width: Number(width), height: Number(height) }
}

/** `--name value` and `--flag` into an object; the rest are the words. */
export function readArgs(args) {
  const options = {}
  const words = []
  for (let i = 0; i < args.length; i++) {
    if (!args[i].startsWith('--')) words.push(args[i])
    else options[args[i].slice(2)] = args[i + 1] === undefined || args[i + 1].startsWith('--') ? 'yes' : args[++i]
  }
  return { options, words }
}

/** `prepare` gets the page before it is loaded. */
export async function openPage({ size, scale = 1, query = {}, prepare } = {}) {
  await ensureBuilt()
  const browser = await chromium.launch()
  try {
    const context = await browser.newContext({ viewport: sizeOf(size), deviceScaleFactor: Number(scale), reducedMotion: 'no-preference' })
    const page = await context.newPage()
    const problems = []
    page.on('pageerror', (error) => problems.push(`page: ${error.message}`))
    page.on('console', (message) => message.type() === 'error' && problems.push(`console: ${message.text()}`))
    page.on('crash', () => problems.push('the page crashed'))
    await prepare?.(page)
    await page.goto(`${pathToFileURL(built).href}?${new URLSearchParams(query)}`)
    await booted(page)
    return { page, problems, close: () => browser.close() }
  } catch (error) {
    await browser.close()
    throw error
  }
}

export const booted = (page) => page.waitForFunction(() => window.__booted === true, undefined, { timeout: 30_000 })

export async function reload(page) {
  await page.reload()
  await booted(page)
}

/** Everything the checks need, in one go: the thing on screen and the thing in the core. */
export async function look(page) {
  return page.evaluate(async () => {
    await __fo.idle()
    return { state: __fo.state(), actions: __fo.actions(), shown: __fo.shown(), rects: __fo.rects(), errors: __fo.errors() }
  })
}

const rects = (page) => page.evaluate(() => __fo.rects())
const count = (page) => page.evaluate(() => __fo.actions().length)
const start = (page) => page.evaluate(() => ({ before: __fo.actions().length, hand: __fo.state().haggle?.hand ?? [] }))

async function find(page, name) {
  const all = await rects(page)
  const found = all.find((rect) => rect.name === name)
  if (!found) throw new Error(`"${name}" is not on screen; there is ${all.map((rect) => rect.name).join(', ')}`)
  return found
}

export async function click(page, name) {
  const { at } = await find(page, name)
  await page.mouse.click(at.x, at.y)
}

/** Names on screen and keys for everything that needs only one press (docs/app-howto.md). */
const presses = {
  go: ['go', 'Space'], wait: ['wait', 'Space'], hand: ['hand', 'h'], shake: ['shake', 'Space'], sold: ['sold', 'Enter'],
  again: ['again', 'f'], thank: ['thank', 'Space'], letgo: ['letgo'],
}

/** Does an action the way a player does: `by` is 'mouse' or 'keys'. What has no key is clicked. */
export async function perform(page, action, by = 'mouse') {
  const { before, hand } = await start(page)
  const slot = (uid) => hand.indexOf(uid) + 1
  const press = async (name, key) => {
    if (by === 'keys' && key) await page.keyboard.press(key)
    else await click(page, name)
  }
  const card = (uid) => press(`card:${uid}`, slot(uid) > 0 && slot(uid) <= 5 ? `Digit${slot(uid)}` : undefined)

  if (action.a === 'swallow') {
    if (by === 'keys' && slot(action.uid) <= 5) await page.keyboard.press(`Shift+Digit${slot(action.uid)}`)
    else await drag(page, `card:${action.uid}`, 'glass')
  } else if (action.a === 'play') {
    await card(action.uid)
    // A trick with a single possible choice does not ask.
    for (const pick of action.pick ?? []) {
      if (await count(page) > before) break
      const isOption = (await rects(page)).some((rect) => rect.name === `pick:${pick}`)
      await (isOption ? press(`pick:${pick}`, `Digit${pick + 1}`) : card(pick))
    }
    if (action.pick && await count(page) === before) await press('done', 'Space')
  } else if (action.a === 'take') await click(page, `card:${action.uid}`)
  else if (action.a === 'use' || action.a === 'seat') await click(page, `stool:${action.i}`)
  else if (action.a === 'call') await click(page, action.for)
  else await press(...presses[action.a])
}

async function drag(page, from, to) {
  const { at: first } = await find(page, from)
  const { at: last } = await find(page, to)
  await page.mouse.move(first.x, first.y)
  await page.mouse.down()
  await page.mouse.move((first.x + last.x) / 2, first.y - 20)
  await page.mouse.move(last.x, last.y)
  await page.mouse.up()
}

/** Pictures `[{ label, png }]` side by side on one sheet, with their labels. Made by a page of its own, next to `page`. */
export async function contactSheet(page, pictures, { columns = Math.min(4, pictures.length), width = 1600 } = {}) {
  const desk = await page.context().newPage()
  try {
    await desk.setViewportSize({ width, height: 200 })
    const cells = pictures.map(({ label, png }) => `<figure><img src="data:image/png;base64,${png.toString('base64')}"><figcaption>${label}</figcaption></figure>`)
    await desk.setContent(`<style>
      body { margin: 0; padding: 8px; background: #111; color: #fff; font: 14px sans-serif; display: grid; grid-template-columns: repeat(${columns}, 1fr); gap: 8px }
      figure { margin: 0 } img { width: 100%; display: block } figcaption { padding: 2px 0 }
    </style>${cells.join('')}`)
    await desk.evaluate(() => Promise.all([...document.images].map((image) => image.decode())))
    return await desk.screenshot({ fullPage: true })
  } finally {
    await desk.close()
  }
}

/** Walks a run to the state after so many actions without playing it: for pictures of one moment. Needs `clock=manual`. */
export async function jumpTo(page, steps, n) {
  await page.evaluate(async (actions) => {
    for (const action of actions) __fo.act(action)
    await __fo.idle()
  }, steps.slice(await count(page), n).map(({ action }) => action))
}

/** `count` pictures, `every` ms of the game's own time apart. Between two pictures time moves in frames of at most 17 ms. */
export async function film(page, count, every) {
  const pictures = []
  for (let i = 0; i < count; i++) {
    if (i) await pass(page, every)
    pictures.push({ label: `${i * every} ms`, png: await page.screenshot() })
  }
  return pictures
}

/** Lets so many milliseconds pass on a clock that we hold. */
export async function pass(page, ms, frame = 17) {
  await page.evaluate(async ([length, most]) => {
    const steps = Math.max(1, Math.ceil(length / most))
    for (let i = 0; i < steps; i++) await __fo.step(length / steps)
  }, [ms, frame])
}
