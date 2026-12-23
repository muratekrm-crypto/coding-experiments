// Eyes and hands: the game stays open in the background, and every call does one thing and comes back.
import { spawn } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { connect, createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { booted, built, chromium, contactSheet, ensureBuilt, film, pass, readArgs, sizeOf } from './page.mjs'

const help = `node tools/hands.mjs <command>

  start [--seed abc] [--size 1280x720]   opens the game and leaves it open
  shot [file]              a picture of what you see now
  strip 12 60 [file]       12 pictures, 60 ms apart, on one sheet: what moves after your last move
  move x y                 the mouse goes there and rests
  click x y                also: rightclick x y
  drag x y x y             press, move, let go
  key Enter                also 1, Shift+1, Space, Tab, Esc, ArrowLeft, h …
  wait 800                 so many milliseconds pass
  reload                   closes the page and opens it again
  errors                   what broke, if anything did
  stop                     closes the game

x and y are pixels of the picture, from its left upper corner. The game holds its breath between two calls: after
something you did, "shot" waits until things have settled, "strip" starts at that very moment.
Several players at once: add --as <name> to every command. After half an hour without a call the game closes.`

const { options, words } = readArgs(process.argv.slice(2))
const [command, ...given] = words
const name = String(options.as ?? process.env.FO_HANDS ?? 'one').replace(/\W/g, '-').slice(0, 40)
/** Two copies of the project are two players, too. */
const place = [...resolve(import.meta.dirname)].reduce((hash, letter) => (hash * 31 + letter.charCodeAt(0)) >>> 0, 7).toString(36)
const folder = join(tmpdir(), `final-offer-${place}-${name}`)
const socket = join(folder, 'hands.sock')

if (command === 'serve') await serve()
else if (!command || command === 'help' || options.help) console.log(help)
else {
  const { ok, text } = command === 'start' ? await start() : await ask(command, given)
  ;(ok ? console.log : console.error)(text)
  process.exitCode = ok ? 0 : 1
}

async function start() {
  if ((await ask('here', [])).ok) return { ok: true, text: 'The game is open already. Go on, or say "stop" first.' }
  try {
    sizeOf(options.size)
    if (!options.page) await ensureBuilt()
  } catch (error) {
    return { ok: false, text: error.message }
  }
  rmSync(folder, { recursive: true, force: true })
  mkdirSync(folder, { recursive: true })
  // A copy, so that nobody who builds the game meanwhile changes it under the player's hands.
  copyFileSync(resolve(options.page ?? built), join(folder, 'game.html'))
  const log = join(folder, 'log.txt')
  const out = openSync(log, 'w')
  const child = spawn(process.execPath, [fileURLToPath(import.meta.url), 'serve', '--as', name, ...['seed', 'size', 'idle'].flatMap((key) => (options[key] ? [`--${key}`, options[key]] : []))], { detached: true, stdio: ['ignore', out, out] })
  let gone = false
  child.on('exit', () => { gone = true })
  child.unref()
  for (let i = 0; i < 300 && !gone; i++) {
    if ((await ask('here', [])).ok) return { ok: true, text: `The game is open, ${(options.size ?? '1280x720').replace('x', ' × ')} pixels.\n\n${help}` }
    await new Promise((done) => setTimeout(done, 200))
  }
  if (!gone) process.kill(child.pid)
  return { ok: false, text: `The game did not open.\n${readFileSync(log, 'utf8').slice(-1500)}` }
}

/** One line there, one line back. */
function ask(what, args) {
  return new Promise((done) => {
    const nobody = { ok: false, text: 'The game is not open. Say "node tools/hands.mjs start" first.' }
    let answer = ''
    const line = connect(socket, () => line.write(`${JSON.stringify({ what, args: args.map(String), cwd: process.cwd() })}\n`))
    line.setEncoding('utf8')
    line.on('data', (data) => { answer += data })
    line.on('error', () => done(nobody))
    line.on('close', () => done(answer ? JSON.parse(answer) : nobody))
  })
}

async function serve() {
  const { width, height } = sizeOf(options.size)
  const url = `${pathToFileURL(join(folder, 'game.html')).href}?${new URLSearchParams({ clock: 'manual', ...(options.seed && { seed: options.seed }) })}`
  const problems = []
  let context
  let page
  /** Something was done, and nobody has looked yet. */
  let fresh = true
  let pictures = 0
  /** The run after the last call. A browser that is killed forgets the last seconds of its storage; we do not. */
  let run = ''
  await open()

  /** Settings lie in the profile in our folder, so they survive even the browser. */
  async function open() {
    await context?.close().catch(() => undefined)
    context = await chromium.launchPersistentContext(join(folder, 'profile'), { viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: 'no-preference' })
    page = context.pages()[0] ?? await context.newPage()
    page.on('pageerror', (error) => problems.push(error.message))
    page.on('console', (message) => message.type() === 'error' && problems.push(message.text()))
    page.on('crash', () => problems.push('the page crashed'))
    await page.goto(url)
    await booted(page)
    if (run) await page.evaluate((text) => __fo.load(text), run)
  }

  /** A player sees their own mouse, a screenshot does not. */
  async function point(x, y) {
    await page.mouse.move(x, y)
    await page.evaluate(([left, top]) => {
      let arrow = document.getElementById('mouse')
      if (!arrow) {
        arrow = document.createElement('div')
        arrow.id = 'mouse'
        arrow.innerHTML = '<svg width="22" height="28" style="display:block"><path d="M1 1 L1 21 L6 16.5 L9.5 25 L13.5 23.3 L10 15 L17 15 Z" fill="#fff" stroke="#000" stroke-width="1.6"/></svg>'
        arrow.style.cssText = 'position:fixed;z-index:99;pointer-events:none'
        document.body.append(arrow)
      }
      arrow.style.left = `${left}px`
      arrow.style.top = `${top}px`
    }, [x, y])
  }

  /** At least long enough for a note to unroll, at most until somebody would get impatient. */
  async function settle() {
    if (!fresh) return ''
    fresh = false
    let passed = 0
    do {
      await pass(page, 200, 34)
      passed += 200
    } while (passed < 800 || (passed < 4000 && await page.evaluate(() => __fo.busy)))
    return passed < 4000 ? '' : '  (it still moves; "wait" lets time pass)'
  }

  const numbers = (args, count, what) => {
    const found = args.slice(0, count).map(Number)
    if (found.length < count || !found.every(Number.isFinite)) throw new Error(`Write it like this: ${what}`)
    return found
  }
  const points = (args, count, what) => {
    const found = numbers(args, count, what)
    if (!found.every((n, i) => n >= 0 && n < (i % 2 ? height : width))) throw new Error(`That is outside the picture. It is ${width} wide and ${height} high.`)
    return found
  }
  const keep = (png, file, cwd) => {
    const path = resolve(cwd, file ? (extname(file) ? file : `${file}.png`) : join(folder, `${String(++pictures).padStart(3, '0')}.png`))
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, png)
    return path
  }

  const commands = {
    here: () => 'yes',
    async shot([file], cwd) {
      const still = await settle()
      return keep(await page.screenshot(), file, cwd) + still
    },
    async strip([count = '12', every = '60', file], cwd) {
      const [n, ms] = numbers([count, every], 2, 'strip 12 60')
      if (n < 1 || n > 60 || ms < 1 || ms > 5000) throw new Error('From 1 to 60 pictures, from 1 to 5000 ms apart.')
      fresh = false
      return keep(await contactSheet(page, await film(page, Math.round(n), ms)), file, cwd)
    },
    async move(args) {
      await point(...points(args, 2, 'move 640 360'))
      fresh = true
      return 'moved'
    },
    async click(args) {
      const [x, y] = points(args, 2, 'click 640 360')
      await point(x, y)
      await page.mouse.click(x, y)
      fresh = true
      return 'clicked'
    },
    async rightclick(args) {
      const [x, y] = points(args, 2, 'rightclick 640 360')
      await point(x, y)
      await page.mouse.click(x, y, { button: 'right' })
      fresh = true
      return 'clicked'
    },
    async drag(args) {
      const [x, y, toX, toY] = points(args, 4, 'drag 300 600 640 300')
      await point(x, y)
      await page.mouse.down()
      for (let i = 1; i <= 8; i++) {
        await point(x + (toX - x) * i / 8, y + (toY - y) * i / 8)
        await pass(page, 34, 34)
      }
      await page.mouse.up()
      fresh = true
      return 'dragged'
    },
    async key([key]) {
      if (!key) throw new Error('Write it like this: key Enter')
      const known = { esc: 'Escape', escape: 'Escape', space: 'Space', enter: 'Enter', return: 'Enter', tab: 'Tab', left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' }
      const parts = key.split(/\+(?=.)/).map((part) => known[part.toLowerCase()] ?? (/^shift$/i.test(part) ? 'Shift' : part))
      await page.keyboard.press(parts.join('+')).catch(() => { throw new Error(`There is no key "${key}".`) })
      fresh = true
      return 'pressed'
    },
    async wait([ms]) {
      const [time] = numbers([ms], 1, 'wait 800')
      if (time < 1 || time > 20_000) throw new Error('From 1 to 20000 ms.')
      await pass(page, time, 34)
      fresh = false
      return `${time} ms later`
    },
    async reload() {
      // After a crash there may be nothing left to reload.
      await page.reload().then(() => booted(page)).catch(open)
      fresh = true
      return 'opened again'
    },
    async errors() {
      const own = await page.evaluate(() => __fo.errors().map(({ message }) => message)).catch(() => [noAnswer])
      return [...new Set([...problems, ...own])].join('\n') || 'none'
    },
    async stop() {
      setTimeout(leave, 50)
      return 'closed'
    },
  }

  const minutes = Number(options.idle ?? 30)
  let rest = setTimeout(leave, minutes * 60_000)
  let queue = Promise.resolve()

  const noAnswer = 'The game does not answer. "reload" opens it again; your run is kept.'

  async function answer({ what, args, cwd }) {
    clearTimeout(rest)
    rest = setTimeout(leave, minutes * 60_000)
    const work = Object.hasOwn(commands, what) ? commands[what] : undefined
    if (!work) return { ok: false, text: `I do not know "${what}".\n\n${help}` }
    let late
    const tooLate = new Promise((_, fail) => { late = setTimeout(() => fail(new Error(noAnswer)), 60_000) })
    try {
      const text = await Promise.race([work(args, cwd), tooLate])
      run = await page.evaluate(() => __fo.save()).catch(() => run)
      return { ok: true, text }
    } catch (error) {
      const words = String(error.message).split('\n')[0]
      return { ok: false, text: /closed|crashed/.test(words) ? noAnswer : words }
    } finally {
      clearTimeout(late)
    }
  }

  const server = createServer((line) => {
    let asked = ''
    line.setEncoding('utf8')
    line.on('error', () => undefined)
    line.on('data', (data) => {
      asked += data
      if (!asked.endsWith('\n')) return
      const request = JSON.parse(asked)
      queue = queue.then(async () => void line.end(JSON.stringify(await answer(request))))
    })
  })
  server.listen(socket)
  for (const signal of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(signal, leave)

  async function leave() {
    server.close()
    await context.close().catch(() => undefined)
    if (existsSync(socket)) rmSync(socket)
    rmSync(join(folder, 'profile'), { recursive: true, force: true })
    process.exit(0)
  }
}
