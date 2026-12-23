// Drives tools/engine-demo.html with real mouse and keyboard: node tools/engine-check.mjs <folder for pictures> [part …]
// Parts: stills strip mouse keyboard scenes card live. Default: all.
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { createServer } from 'vite'

const { chromium } = createRequire(import.meta.url)('playwright') // installed globally
const [folder, ...chosen] = process.argv.slice(2)
if (!folder) throw new Error('usage: node tools/engine-check.mjs <folder> [part …]')
const out = resolve(folder)
mkdirSync(out, { recursive: true })

const root = resolve(import.meta.dirname, '..')
const server = await createServer({ root, logLevel: 'error', server: { port: 5305, hmr: false, watch: null } })
await server.listen()
const browser = await chromium.launch()
const problems = []

const parts = { stills, strip, mouse, keyboard, scenes, card, live }
try {
  for (const name of chosen.length ? chosen : Object.keys(parts)) {
    const before = problems.length
    await parts[name]()
    console.log(`${problems.length === before ? 'ok  ' : 'FAIL'} ${name}`)
  }
} finally {
  await browser.close()
  await server.close()
}
if (problems.length) {
  console.error(problems.map((problem) => `engine-check: ${problem}`).join('\n'))
  process.exit(1)
}

/** Sharp at every size: the pane of 720, the base size, a large screen; ordinary and dense; and a tall window. */
async function stills() {
  for (const [width, height, density] of [[720, 405, 1], [1280, 720, 1], [1280, 720, 2], [2560, 1440, 1], [2560, 1440, 2], [720, 900, 1], [1500, 600, 1]]) {
    const demo = await open({ width, height }, density)
    await demo.hover('shake')
    await demo.step(40)
    await demo.shot(`still-${width}x${height}@${density}`)
    await demo.close()
  }
}

/** Twelve consecutive frames of a swinging tag are the same to the last byte: in two fresh pages, and in a used one after manual(). */
async function strip() {
  const takes = []
  const first = await open({ width: 1280, height: 720 })
  takes.push(await takeStrip(first, 1))
  await first.close()
  const second = await open({ width: 1280, height: 720 })
  takes.push(await takeStrip(second, 2))
  await second.click('blow')
  await second.step(5)
  await second.page.mouse.move(1, 1)
  await second.page.evaluate(() => {
    demo.clock.manual()
    return demo.scenes.go('parts')
  })
  await second.step(2)
  takes.push(await takeStrip(second, 3))
  await second.close()
  if (new Set(takes.map((hashes) => hashes.join())).size !== 1) problems.push('strip: the takes differ')
  if (new Set(takes[0]).size !== 12) problems.push('strip: some frames are equal, the tag does not swing')
}

async function takeStrip(demo, take) {
  const { at } = await demo.find('roll')
  await demo.step(40)
  await demo.page.mouse.click(at.x, at.y)
  const hashes = []
  for (let i = 0; i < 12; i++) {
    await demo.step(1, 40)
    const picture = await demo.page.screenshot({ clip: { x: 820, y: 240, width: 140, height: 100 } })
    hashes.push(createHash('sha256').update(picture).digest('hex'))
    writeFileSync(join(out, `strip-${take}-${String(i).padStart(2, '0')}.png`), picture)
  }
  return hashes
}

/** Everything rects() names is where it says, and works with the mouse alone. */
async function mouse() {
  const demo = await open({ width: 960, height: 600 })
  for (const { name, at } of await demo.rects()) {
    await demo.page.mouse.move(at.x, at.y)
    const lit = await demo.page.evaluate(() => demo.input.current?.name)
    if (lit !== name) problems.push(`mouse: ${name} is not at ${at.x}, ${at.y}; found ${lit}`)
  }
  for (const [name, command] of [['shake', 'shake'], ['sold', 'sold'], ['card:2', 'play2']]) await demo.expectLog(command, () => demo.click(name))
  const slider = await demo.find('music')
  await demo.expectLog('music 0.1', () => demo.page.mouse.click(slider.x + slider.width * 0.15, slider.at.y))

  const card = await demo.find('card:4')
  await demo.expectLog('drop card:4', async () => {
    await demo.page.mouse.move(card.at.x, card.at.y)
    await demo.page.mouse.down()
    await demo.page.mouse.move(card.at.x + 30, card.at.y - 90, { steps: 4 })
    await demo.step(3)
    await demo.shot('drag')
    await demo.page.mouse.up()
  })
  await demo.page.mouse.move(card.at.x, card.at.y)
  await demo.page.mouse.click(card.at.x, card.at.y, { button: 'right' })
  await demo.step(12)
  await demo.shot('note')

  await demo.click('blow')
  await demo.step(8, 20)
  await demo.shot('blow')
  await demo.click('menu')
  await demo.step(30)
  const names = (await demo.rects()).map((rect) => rect.name).join()
  if (names !== 'on') problems.push(`mouse: below the menu one can still reach ${names}`)
  await demo.shot('menu')
  await demo.expectLog('left menu', () => demo.click('on'))
  await demo.close()
}

/** The same without a mouse. */
async function keyboard() {
  const demo = await open({ width: 960, height: 540 })
  const { keyboard: keys } = demo.page
  for (const [key, command] of [['1', 'play1'], ['Shift+3', 'swallow3'], ['Space', 'shake'], ['Enter', 'sold'], ['f', 'favour']]) {
    await demo.expectLog(command, () => keys.press(key))
  }
  const seen = new Set()
  const all = (await demo.rects()).map((rect) => rect.name)
  for (const _ of all) {
    await keys.press('Tab')
    seen.add(await demo.page.evaluate(() => demo.input.current?.name))
  }
  if (seen.size !== all.length) problems.push(`keyboard: Tab reaches ${seen.size} of ${all.length} things`)
  while (await demo.page.evaluate(() => demo.input.current?.name) !== 'music') await keys.press('Tab')
  await demo.expectLog('music 0.7', () => keys.press('ArrowRight'))
  await demo.step(30)
  await demo.shot('keyboard')
  await keys.press('m')
  await demo.step(20)
  await demo.expectLog('left menu', () => keys.press('Escape'))
  await demo.close()
}

/** Going, coming, breaking, hurrying; nothing stays behind. */
async function scenes() {
  const demo = await open({ width: 640, height: 360 })
  const count = () => demo.page.evaluate(() => {
    let nodes = 0
    const walk = (node) => { nodes++; node.children.forEach(walk) }
    walk(demo.stage.root)
    return { nodes, things: demo.input.things().length, textures: demo.stage.renderer.texture.managedTextures.filter(Boolean).length }
  })
  const go = async (name) => {
    await demo.page.evaluate((scene) => demo.scenes.go(scene), name)
    await demo.step(30)
  }
  await go('plain')
  await go('parts')
  const before = await count()
  for (let i = 0; i < 8; i++) {
    await go('plain')
    await go('parts')
  }
  const after = await count()
  if (before.nodes !== after.nodes || before.things !== after.things || after.textures > before.textures) {
    problems.push(`scenes: ${JSON.stringify(before)} became ${JSON.stringify(after)}`)
  }

  const log = await demo.page.evaluate(async () => {
    demo.log.length = 0
    await demo.scenes.go('script')
    await demo.clock.step(100)
    demo.input.key({ key: '1', code: 'Digit1' })
    await demo.clock.step(16)
    return demo.log.join()
  })
  if (log !== 'at 300,at 600,at 900') problems.push(`scenes: hurried script said ${log}`)

  await demo.page.evaluate(() => demo.scenes.go('example').then(demo.idle))
  await demo.shot('example')
  await demo.click('drink')
  await demo.page.evaluate(() => demo.idle())
  await demo.click('glass')
  await demo.step(12)
  await demo.shot('example-pouring')

  // Asking for three scenes at once ends in the last one.
  await demo.page.evaluate(() => { demo.scenes.go('parts'); demo.scenes.go('plain'); return demo.scenes.go('script') })
  const names = await demo.page.evaluate(() => demo.scenes.names.join())
  if (names !== 'script') problems.push(`scenes: ended in ${names}`)

  for (const [name, message] of [['broken', 'the camel left'], ['nowhere', 'no scene "nowhere"'], ['unseen', '']]) {
    await go(name)
    await demo.shot(`mishap-${name}`)
    demo.expected++
    const errors = await demo.page.evaluate(() => demo.errors.list().map((error) => error.message))
    if (errors.length !== demo.expected || !errors.at(-1).includes(message)) problems.push(`scenes: ${name}: errors() says ${errors.join(' | ')}`)
    await demo.click('mishap')
    await demo.step(20)
    if (await demo.page.evaluate(() => demo.scenes.names.join()) !== 'parts') problems.push(`scenes: no way out of ${name}`)
  }
  await demo.close()
}

/** The graphics card forgets everything and the picture comes back; a resized window is never empty. */
async function card() {
  const demo = await open({ width: 640, height: 360 })
  await demo.step(200)
  const before = await demo.shot('card-before')
  await demo.page.evaluate(async () => {
    const lose = demo.stage.renderer.context.extensions.loseContext
    const event = (name) => new Promise((resolve) => demo.stage.canvas.addEventListener(name, resolve, { once: true }))
    const lost = event('webglcontextlost')
    lose.loseContext()
    await lost
    await demo.clock.step(0)
    const restored = event('webglcontextrestored')
    lose.restoreContext()
    await restored
    await demo.clock.step(0)
  })
  const after = await demo.shot('card-after')
  if (!before.equals(after)) problems.push('card: the picture after a lost context differs')
  await demo.page.setViewportSize({ width: 800, height: 450 })
  await demo.page.waitForFunction(() => demo.stage.canvas.clientWidth === 800)
  await demo.shot('card-resized')
  await demo.close()
}

/** With the browser's own frames: time runs, stops in a hidden tab, and a long touch looks closer. */
async function live() {
  const demo = await open({ width: 640, height: 360 }, 1, '')
  const now = () => demo.page.evaluate(() => demo.clock.now)
  const hide = (hidden) => demo.page.evaluate((value) => {
    Object.defineProperty(document, 'hidden', { value, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)
  const running = await now()
  await demo.page.waitForFunction((before) => demo.clock.now > before, running, { timeout: 5000 }).catch(() => problems.push('live: time stands still'))
  await hide(true)
  const stopped = await now()
  await demo.page.waitForTimeout(300)
  if (await now() !== stopped) problems.push('live: time runs in a hidden tab')
  await hide(false)
  if (await demo.page.evaluate(() => demo.log.join()) !== 'pause,go on') problems.push('live: the audio was not told')

  const { at } = await demo.find('shake')
  const touch = await demo.page.context().newCDPSession(demo.page)
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] })
  await demo.page.waitForFunction(() => demo.input.inspecting, undefined, { timeout: 8000 }).catch(() => problems.push('live: a long touch shows no note'))
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  if (await demo.page.evaluate(() => demo.log.includes('shake'))) problems.push('live: a long touch pressed the tag')
  await demo.expectLog('sold', async () => {
    const sold = await demo.find('sold')
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [sold.at] })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  })
  await demo.click('full')
  await demo.close()
}

async function open(viewport, deviceScaleFactor = 1, query = '?manual') {
  const context = await browser.newContext({ viewport, deviceScaleFactor, hasTouch: !query, reducedMotion: 'no-preference' })
  const page = await context.newPage()
  page.on('pageerror', (error) => problems.push(`page: ${error.stack}`))
  page.on('console', (message) => message.type() === 'error' && problems.push(`console: ${message.text()}`))
  await page.goto('http://localhost:5305/tools/engine-demo.html' + query)
  await page.waitForFunction(() => window.demo, undefined, { timeout: 40_000 })
  const demo = {
    page, expected: 0,
    step: (count = 1, ms = 16) => page.evaluate(async ([n, dt]) => { if (demo.clock.isManual) for (let i = 0; i < n; i++) await demo.clock.step(dt) }, [count, ms]),
    rects: () => page.evaluate(() => demo.input.rects()),
    async find(name) {
      const found = (await demo.rects()).find((rect) => rect.name === name)
      if (!found) throw new Error(`"${name}" is not on screen`)
      return found
    },
    async hover(name) {
      const { at } = await demo.find(name)
      await page.mouse.move(at.x, at.y)
    },
    async click(name) {
      const { at } = await demo.find(name)
      await page.mouse.click(at.x, at.y)
    },
    async expectLog(entry, act) {
      await page.evaluate(() => { demo.log.length = 0 })
      await act()
      const log = await page.evaluate(() => demo.log)
      if (!log.includes(entry)) problems.push(`expected "${entry}", the log has "${log}"`)
      await demo.step(3)
    },
    shot: (name) => page.screenshot({ path: join(out, `${name}.png`) }),
    async close() {
      const errors = await page.evaluate(() => demo.errors.list())
      if (errors.length !== demo.expected) problems.push(`errors(): ${JSON.stringify(errors)}`)
      await context.close()
    },
  }
  await demo.step(2)
  return demo
}
