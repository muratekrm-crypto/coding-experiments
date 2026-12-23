// Pictures of the things on the table: node tools/table-shots.mjs <folder> [--back <folder with day-mon.png …>] [part …]
// With --back, stills of the real theatre stand behind them. Parts are listed below; default: all.
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { createServer } from 'vite'

const { chromium } = createRequire(import.meta.url)('playwright') // installed globally
const args = process.argv.slice(2)
const at = args.indexOf('--back')
const back = at < 0 ? undefined : resolve(args.splice(at, 2)[1])
const [folder, ...chosen] = args
if (!folder) throw new Error('usage: node tools/table-shots.mjs <folder> [--back <folder>] [part …]')
const out = resolve(folder)
mkdirSync(out, { recursive: true })

const root = resolve(import.meta.dirname, '..')
const server = await createServer({ root, logLevel: 'error', server: { port: 5311, hmr: false, watch: null, fs: { allow: [root, ...(back ? [back] : [])] } } })
await server.listen()
const browser = await chromium.launch()
const problems = []

const top = { x: 400, y: 0, width: 480, height: 220 }
const line = { x: 180, y: 430, width: 920, height: 80 }
const corner = { x: 830, y: 0, width: 320, height: 200 }
const middle = { x: 560, y: 0, width: 640, height: 400 }
const stage = { x: 0, y: 0, width: 1280, height: 720 }
const pile = '{ price: 6, charm: 4, scheme: 3 }'
const moments = {
  mon: `still.stand('looker', 3, 'tempted'); still.carry(1.7); parts.tag.set({ price: 610, worth: 90, rent: 900 }); parts.home.set(1037); parts.beads.set(usual(4)); parts.receipt.set(sale.slice(0, 6));
    parts.bubble.set({ thoughts: [{ sign: '[back] 2', odds: '1 in 2' }, { sign: '[closer] 2', odds: '1 in 2' }], beads: 2 }); parts.speech.say('keeper', '“Tea. No, no, you already said yes.”', still.keeper)`,
  tue: `still.stand('looker', 1, 'tempted'); still.carry(1.2); parts.tag.set({ price: 1525, worth: 90, rent: 900 }); parts.home.set(1830); parts.beads.set(usual(7)); parts.receipt.set(sale.slice(0, 7));
    parts.bubble.set({ thoughts: [{ sign: '[back] 1' }], beads: 2 }); parts.shelf.set({ pile: ${pile}, free: false, favours: 5, newHand: 2, hands: true })`,
  wed: `still.stand('looker', 5, 'tempted'); still.carry(4); parts.tag.set({ price: 490, worth: 90, rent: 900 }); parts.home.set(1960); parts.beads.set(usual(4)); parts.receipt.set(sale.slice(0, 5)); parts.tag.forecast({ price: 1960, home: true });
    parts.bubble.set({ thoughts: [{ sign: '[back] 1' }], beads: 2 }); parts.bubble.doorstep(true); parts.shelf.set({ pile: ${pile}, free: true, favours: 1, newHand: 2, hands: false })`,
  thu: `still.stand('looker', 2, 'tempted'); still.carry(1.4); parts.tag.set({ price: 93.4e6, worth: 90, rent: 900 }); parts.home.set(130.7e6); parts.beads.set(usual(6, [{}, { skipped: true }, { beads: 9, silent: [1] }]));
    parts.receipt.set([...sale, { sign: '[scheme]', what: 'Going Once', change: '×40', sum: 93.4e6 }]); parts.bubble.set({ thoughts: [], beads: 9 }); parts.speech.say('guest', '“She says get it, but look sad.”', still.guest)`,
  fri: `still.stand('looker', 4, 'tempted'); still.carry(2.5); parts.tag.set({ price: 3050, worth: 90, rent: 900 }); parts.home.set(7625); parts.beads.set(usual(10)); parts.receipt.set(sale); parts.plate.set(guests.looker, { have: 1, need: 2 });
    parts.bubble.set({ thoughts: [{ sign: '[home]' }], beads: 2 }); parts.shelf.set({ pile: ${pile}, free: true, favours: 14, newHand: 1, hands: false })`,
}
const till = { x: 1080, y: 470, width: 200, height: 250 }
const parts = {
  up: () => strip('up', 'parts.tag.to(118)', { clip: top }),
  leap: () => strip('leap', 'parts.tag.to(360)', { clip: top }),
  half: () => strip('half', 'parts.tag.to(520)', { before: 'parts.tag.set({ price: 360, worth: 90, rent: 900 })', clip: top }),
  rent: () => strip('rent', 'parts.tag.to(1030)', { before: 'parts.tag.set({ price: 780, worth: 90, rent: 900 })', clip: top }),
  jump: () => strip('jump', 'parts.tag.to(7600)', { before: 'parts.tag.set({ price: 780, worth: 90, rent: 900 })', clip: top, every: 50 }),
  down: () => strip('down', 'parts.tag.to(700)', { before: 'parts.tag.set({ price: 1100, worth: 90, rent: 900 })', clip: top }),
  prices,
  strings,
  plates: () => states('plates', corner, 3, {
    'who is it': 'parts.plate.set(guests.looker, { have: 0, need: 2 })',
    'half way': 'parts.plate.set(guests.looker, { have: 1, need: 2 })',
    'touched': 'parts.plate.set(guests.looker, { have: 2, need: 2 })',
    'a long name': 'parts.plate.set(guests.phone, { have: 0, need: 1 })',
    'two lines': 'parts.plate.set(guests.critic, { have: 0, need: 1 })',
    'the habit strikes': 'parts.plate.strike()',
  }),
  strike: () => strip('strike', 'parts.plate.strike()', { clip: corner, columns: 4, every: 60 }),
  bubbles: () => states('bubbles', middle, 3, {
    'one step': "parts.bubble.set({ thoughts: [{ sign: '[back] 1' }], beads: 2 })",
    'in their own words': "parts.bubble.set({ thoughts: [{ words: '“Come home!”', sign: '[back] 3' }], beads: 3 })",
    'a flip of a coin': "parts.bubble.set({ thoughts: [{ sign: '[back] 2', odds: '1 in 2' }, { sign: '[closer] 2', odds: '1 in 2' }], beads: 1 })",
    'nobody knows': "parts.bubble.set({ thoughts: [], beads: 3 })",
    'on the doorstep': "still.stand('looker', 5); parts.bubble.set({ thoughts: [{ sign: '[back] 1' }], beads: 2 }); parts.bubble.doorstep(true)",
  }),
  pop: () => strip('pop', 'parts.bubble.pop().then(() => parts.bubble.think({ thoughts: [{ sign: "[closer] 2" }], beads: 3 }))', { clip: middle, every: 60, columns: 4 }),
  crumple: () => strip('crumple', 'parts.bubble.crumple()', { clip: middle, every: 60, columns: 4 }),
  speeches: () => states('speeches', { x: 0, y: 0, width: 1280, height: 470 }, 3, Object.fromEntries(['looker', 'kid', 'auntie'].flatMap((who) => [0, 2, 5].map((tile) => [`${who} on tile ${tile}`,
    `still.stand('${who}', ${tile}); parts.bubble.doorstep(${tile === 5}); parts.bubble.set({ thoughts: [{ sign: '[back] 1' }], beads: 2 });
     parts.speech.say('guest', '“I’m just looking at the number. It’s a lot of number.”', still.guest); parts.speech.say('keeper', ${tile === 5 ? "'“MY FRIEND!”'" : "'“Tea. No, no, you already said yes.”'"}, still.keeper)`])))),
  say: () => strip('say', "parts.speech.say('keeper', '“Tea. No, no, you already said yes.”', still.keeper)", { clip: { x: 0, y: 40, width: 520, height: 280 }, every: 30, count: 8 }),
  receipts: () => states('receipts', till, 5, {
    'fresh': 'parts.receipt.set([])',
    'one': 'parts.receipt.set(sale.slice(0, 1))',
    'four': 'parts.receipt.set(sale.slice(0, 4))',
    'eight': 'parts.receipt.set(sale)',
    'large': "parts.receipt.set([...sale, { sign: '[stool]', what: 'Auntie with the Bag', change: '+1.253 [sack]', sum: 90.13e6 }]); parts.receipt.stamp({ word: 'GONE', lost: true })",
  }),
  shelves: () => states('shelves', { x: 1000, y: 470, width: 280, height: 250 }, 4, {
    'at the start': "parts.shelf.set({ pile: { price: 6, charm: 4, scheme: 3 }, free: true, favours: 3, newHand: 1, hands: false })",
    'the hand is there': "parts.shelf.set({ pile: { price: 6, charm: 4, scheme: 3 }, free: true, favours: 3, newHand: 1, hands: true })",
    'swallowed, poor': "parts.shelf.set({ pile: { price: 1, charm: 0, scheme: 2, junk: 1 }, free: false, favours: 1, newHand: 2, hands: true })",
    'rich, a big pile': "parts.shelf.set({ pile: { price: 21, charm: 14, scheme: 12, junk: 3 }, free: true, favours: 27, newHand: 4, hands: true }); engine.input.pointer.move(1062, 540)",
    'nothing': "parts.shelf.set({ pile: { price: 0, charm: 0, scheme: 0 }, free: false, favours: 0, newHand: null, hands: false })",
  }),
  taking: () => strip('taking', "parts.shelf.to({ pile: { price: 5, charm: 4, scheme: 3 }, free: false, favours: 4, newHand: 1, hands: true })", { before: "parts.shelf.set({ pile: { price: 6, charm: 4, scheme: 3 }, free: true, favours: 3, newHand: 1, hands: false })", clip: { x: 1000, y: 470, width: 280, height: 250 }, columns: 6 }),
  homes: () => states('homes', { x: 200, y: 120, width: 960, height: 360 }, 2, {
    'three figures': 'parts.home.set(153)',
    'four, at the first tile': "still.stand('looker', 1); still.carry(1.2); parts.home.set(1230)",
    'large, with a kid': "still.stand('kid', 4); still.carry(2.5); parts.home.set(739200)",
    'sacks, with a wide one': "still.stand('auntie', 5); still.carry(4); parts.home.set(93.4e6)",
  }),
  homing: () => strip('homing', 'parts.home.to(2940)', { before: 'parts.home.set(1230)', clip: { x: 480, y: 260, width: 300, height: 150 }, every: 50 }),
  wall: () => states('wall', stage, 2, {
    'finished': "still.view.parent.addChild(picture(sale, { word: 'SOLD' })).position.set(300, 100); still.view.parent.addChild(picture([...sale, ...sale, ...sale], { word: 'GONE', lost: true }, 9)).position.set(600, 100)",
    'wound back': "parts.receipt.set([...sale, ...sale]); engine.input.pointer.move(1200, 600)",
  }),
  print: () => strip('print', 'parts.receipt.print(sale[5])', { before: 'parts.receipt.set(sale.slice(0, 5))', clip: till, every: 30, count: 10, columns: 5 }),
  tear: () => strip('tear', "(async () => { await parts.receipt.print(sale[7]); await parts.receipt.stamp({ word: 'SOLD' }); await parts.receipt.tear({ x: 900, y: 150 }) })()", { before: 'parts.receipt.set(sale.slice(0, 7))', clip: { x: 760, y: 120, width: 520, height: 600 }, every: 90, count: 12, columns: 6 }),
  flick: () => strip('flick', 'parts.beads.to(usual(3))', { before: 'parts.beads.set(usual(2))', clip: line, columns: 2 }),
  chain: () => strip('chain', 'parts.beads.to(usual(7))', { before: 'parts.beads.set(usual(2))', clip: line, columns: 2, every: 50, count: 14 }),
  play: () => strip('play', 'window.playing = table.play()', { clip: stage, every: 1000, count: 40, columns: 5, tick: 25 }),
  days,
  sizes: async () => {
    await whole('small', 'mon', { width: 720, height: 405 })
    await whole('large', 'mon', { width: 2560, height: 1440 })
  },
  hurried: () => strip('hurried', 'window.playing = table.play(); setTimeout(() => window.playing.hurry())', { clip: stage, every: 400, count: 4, columns: 2 }),
  settled,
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
  console.error(problems.map((problem) => `table-shots: ${problem}`).join('\n'))
  process.exit(1)
}

async function open({ width = 1280, height = 720, day = 'mon' } = {}) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => { if (['error', 'warning'].includes(message.type()) && !/GPU stall/.test(message.text())) problems.push(message.text().slice(0, 300)) })
  const picture = back ? `&back=/@fs${back}/day-${day}.png` : ''
  await page.goto(`http://localhost:5311/tools/table-demo.html?manual&day=${day}${picture}`)
  await page.waitForFunction(() => window.table, null, { timeout: 40000 })
  const broken = await page.evaluate(() => table.engine.errors.list().map((problem) => JSON.stringify(problem)))
  if (broken.length) throw new Error(broken.join('\n'))
  const step = (ms, tick = 20) => page.evaluate(async ([left, by]) => { for (; left > 0; left -= by) await table.engine.clock.step(Math.min(by, left)) }, [ms, tick])
  const run = (code) => page.evaluate(`{ const { parts, engine, usual, guests, still, sale, picture } = table; ${code}; undefined }`)
  await step(300)
  return { page, step, run }
}

/** One moment of a haggle for every light. The customer stands where they stand in the pictures of the theatre. */
async function days() {
  for (const day of ['mon', 'tue', 'wed', 'thu', 'fri']) await whole(`day-${day}`, day)
}

async function whole(name, day, size) {
  const { page, step, run } = await open({ day, ...size })
  await run(moments[day])
  await step(1500, 50)
  writeFileSync(join(out, `${name}.png`), await page.screenshot())
  await page.close()
}

/** Every change ends in the same picture, whether it was waited for, hurried, or cancelled and then set. */
async function settled() {
  const string = (extra) => `usual(3, [{}, { ${extra} }])`
  const pile = "{ pile: { price: 5, charm: 4, scheme: 3 }, free: false, favours: 4, newHand: 1, hands: true }"
  const thought = "{ thoughts: [{ sign: '[closer] 2' }], beads: 3 }"
  const changes = {
    price: ['parts.tag.to(7600)', 'parts.tag.set({ price: 7600, worth: 90, rent: 900 })'],
    'price falls': ['parts.tag.to(40)', 'parts.tag.set({ price: 40, worth: 90, rent: 900 })'],
    beads: ['parts.beads.to(usual(7))', 'parts.beads.set(usual(7))'],
    'more beads': [`parts.beads.to(${string('beads: 9')})`, `parts.beads.set(${string('beads: 9')})`],
    'soft spot': ['parts.plate.soft({ have: 2, need: 2 })', 'parts.plate.set(guests.looker, { have: 2, need: 2 })'],
    thought: [`parts.bubble.think(${thought})`, `parts.bubble.set(${thought})`],
    crumpled: ['parts.bubble.crumple()', 'parts.bubble.set(null)'],
    popped: ['parts.bubble.pop()', 'parts.bubble.set(null)'],
    receipt: ['parts.receipt.print(...sale.slice(2))', 'parts.receipt.set(sale)'],
    shelf: [`parts.shelf.to(${pile})`, `parts.shelf.set(${pile})`],
    home: ['parts.home.to(2940)', 'parts.home.set(2940)'],
    'home gone': ['parts.home.to(null)', 'parts.home.set(null)'],
  }
  const picture = async (...codes) => {
    const { page, step, run } = await open({ width: 640, height: 360 })
    for (const [code, ms] of codes) {
      await run(code)
      if (ms) await step(ms, 40)
    }
    const png = await page.screenshot()
    await page.close()
    return png
  }
  for (const [name, [to, set]] of Object.entries(changes)) {
    const still = await picture([set, 6400])
    const ways = {
      'waited for': [[to, 6400]],
      hurried: [[`window.moving = ${to}`, 40], ['window.moving.hurry()', 6400]],
      'cancelled and set': [[`window.moving = ${to}`, 80], ['window.moving.cancel()', 40], [set, 6400]],
    }
    for (const [way, codes] of Object.entries(ways)) {
      const png = await picture(...codes)
      if (still.equals(png)) continue
      problems.push(`${name}: ${way}, it does not end as if set`)
      writeFileSync(join(out, `settled-${name}-${way}.png`.replaceAll(' ', '-')), png)
      writeFileSync(join(out, `settled-${name}.png`.replaceAll(' ', '-')), still)
    }
  }
}

/** Pictures one after the other on one sheet, with the time below each. */
async function strip(name, code, { before, clip, every = 40, count = 12, columns = 4, day, tick = every } = {}) {
  const { page, step, run } = await open({ day })
  if (before) await run(before)
  await step(100)
  await run(code)
  const frames = []
  for (let i = 0; i < count; i++) {
    await step(every, tick)
    frames.push({ label: `${(i + 1) * every} ms`, png: (await page.screenshot({ clip })).toString('base64') })
  }
  await sheet(page, name, frames, columns, clip.width)
}

async function sheet(page, name, frames, columns, width) {
  const size = Math.min(width, Math.floor(1900 / columns))
  await page.setViewportSize({ width: columns * size, height: 400 })
  await page.setContent(`<style>body{margin:0;background:#150a18;display:grid;grid-template-columns:repeat(${columns},${size}px);color:#fff0cf;font:14px sans-serif}img{width:100%;display:block}</style>
    ${frames.map(({ label, png }) => `<div><img src="data:image/png;base64,${png}">${label}</div>`).join('')}`)
  writeFileSync(join(out, `${name}.png`), await page.screenshot({ fullPage: true }))
  await page.close()
}

/** The tag in every state it can be in. */
async function prices() {
  await states('prices', top, 3, {
    'at the start': 'parts.tag.set({ price: 90, worth: 90, rent: 900 })',
    'half the rent in reach': 'parts.tag.set({ price: 318, worth: 90, rent: 900 }); parts.tag.forecast({ price: 477 })',
    'a trick is asked for': 'parts.tag.set({ price: 684, worth: 90, rent: 900 }); parts.tag.forecast({ price: 744 })',
    'it would pay the rent': 'parts.tag.set({ price: 684, worth: 90, rent: 900 }); parts.tag.forecast({ price: 1026, home: true })',
    'rent paid': 'parts.tag.set({ price: 1376, worth: 90, rent: 900 })',
    'two hooks away': 'parts.tag.set({ price: 1376, worth: 90, rent: 900 }); parts.tag.forecast({ price: 4100, home: true })',
    'it would fall': 'parts.tag.set({ price: 1900, worth: 90, rent: 900 }); parts.tag.forecast({ price: 688 })',
    'four beads': 'parts.tag.set({ price: 13900, worth: 90, rent: 900 })',
    'many beads': 'parts.tag.set({ price: 739200, worth: 90, rent: 900 }); parts.tag.forecast({ price: 2500000 })',
    'sacks': 'parts.tag.set({ price: 90.13e6, worth: 90, rent: 900 }); parts.tag.forecast({ price: 93.4e6 })',
    'carts': 'parts.tag.set({ price: 734.2e9, worth: 90, rent: 900 })',
    'everything': 'parts.tag.set({ price: 1e30, worth: 90, rent: 900 })',
    'no rent': 'parts.tag.set({ price: 1, worth: 1, rent: 0 })',
  })
}

/** The line of beads, from short to very long. */
async function strings() {
  const row = (count, beads, more = '') => `parts.beads.set({ current: 1, strings: Array.from({ length: ${count} }, (_, i) => ({ beads: ${beads}, fallen: i ? i === 1 ? 1 : 0 : ${beads}, moves: [{ sign: i % 3 ? '[back] 1' : '[closer] 2' }]${more} })) })`
  await states('strings', line, 2, {
    'at the start': 'parts.beads.set(usual(0))',
    'in the second string': 'parts.beads.set(usual(4))',
    'a trick would take two and end it': 'parts.beads.set(usual(4)); parts.beads.forecast(2)',
    'silent beads, a move skipped': "parts.beads.set(usual(4, [{}, { silent: [0, 1] }, { skipped: true }, { beads: 5 }]))",
    'four beads': row(2, 2),
    'a string of nine': "parts.beads.set(usual(4, [{}, { beads: 9 }]))",
    'thirty': row(6, 5),
    'forty': row(8, 5),
    'the last string': 'parts.beads.set(usual(10))',
    'all fallen': 'parts.beads.set(usual(12))',
  })
}

/** One picture for every state, on one sheet. */
async function states(name, clip, columns, all) {
  const { page, step, run } = await open()
  const frames = []
  for (const [label, code] of Object.entries(all)) {
    await run(code)
    await step(700)
    frames.push({ label, png: (await page.screenshot({ clip })).toString('base64') })
  }
  await sheet(page, name, frames, columns, clip.width)
}
