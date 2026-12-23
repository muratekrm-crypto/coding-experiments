// Ten haggles as a script for the theatre, to read what is said and when:
//   node tools/overheard.mjs [seed] [--stools phone,critic] [--customers looker,shy]
// How often every occasion comes up, over many runs of twelve haggles:
//   node tools/overheard.mjs --count 100
import { act, clone, homePrice, legal, newRun, priceOf, register, shakeOdds } from '../src/core/index.ts'
import * as content from '../src/content/index.ts'
import { listen, metAs, newVoice } from '../src/app/voice.ts'
import { everyday } from '../tests/core/fixtures/everyday.ts'

// The fixtures stand in for whatever is not written yet; finished content replaces them.
register(everyday)
register(content)
const { lines } = content
const customers = { ...everyday.customers, ...content.customers }
const goods = Object.keys({ ...everyday.goods, ...content.goods })
const tricks = { ...everyday.tricks, ...content.tricks }

const args = process.argv.slice(2)
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined)
const list = (name) => option(name)?.split(',') ?? []
const START = [...Array(4).fill('special'), 'silly', 'silly', 'tea', 'tea', 'tea', 'sit', 'loss', 'come']
const LEARN = Object.values(tricks).filter((t) => !t.junk && t.rarity !== 'S').map((t) => t.id)

/** A run of `n` haggles; `watch` hears about every action. */
function play(seed, n, watch) {
  let state = seed
  const random = () => ((state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff) >> 8) / 0x800000
  const cast = shuffled(list('--customers').length ? list('--customers') : Object.values(customers).filter((c) => c.day < 4).map((c) => c.id), random)
  const queue = Array.from({ length: n }, (_, i) => ({ cust: cast[i % cast.length], goods: goods[Math.floor(random() * goods.length)] }))
  const run = newRun({ seed, deck: START, queue, biscuits: 99, favours: 3, stools: list('--stools') })
  const met = {}
  let voice = newVoice(seed)
  while (run.phase !== 'end') {
    const action = decide(run, random)
    if (action.a === 'go') {
      if (!run.queue.length) break
      // Whoever sits on a stool does not come in through the door.
      run.queue[0].cust = [run.queue[0].cust, ...cast.filter((id) => !(id in met)), ...cast].find((id) => !run.stools.includes(id))
      if (run.haggle) run.deck.push({ uid: run.nextUid++, id: LEARN[Math.floor(random() * LEARN.length)] })
    }
    const events = []
    const before = run.haggle && clone(run)
    act(run, action, (event) => events.push(event))
    const heard = listen(events, run, voice, met[run.haggle.cust])
    voice = heard.memory
    const sale = events.some((e) => e.e === 'sold' || e.e === 'lost') && run.sales.at(-1)
    if (sale) met[sale.cust] = metAs(sale, sale.soft)
    watch(action, events, heard.said, run, before)
  }
}

/** Half-sensible: looks one trick ahead, likes a good number, is afraid of the door, and is sometimes in a mood. */
function decide(run, random) {
  const actions = legal(run)
  const s = run.haggle
  if (actions.length === 1) return actions[0]
  if (run.phase === 'seat') return actions[Math.floor(random() * actions.length)]
  if (s.phase === 'shake') {
    const { breaks, of } = shakeOdds(run)
    return actions.find((x) => x.a === (breaks / of < 0.2 + random() * 0.3 ? 'shake' : 'sold')) ?? actions[0]
  }
  if (s.phase === 'last') return actions[random() < 0.5 ? 0 : 1] ?? actions[0]
  const lateHand = s.string === s.strings.length - 1 && s.bead === s.strings[s.string] - 1
  if (lateHand && random() < 0.7 && actions.some((x) => x.a === 'hand')) return { a: 'hand' }
  const scored = actions.filter((x) => x.a !== 'hand' && x.a !== 'again').map((action) => ({ action, value: worthOf(run, action) * (0.65 + random() * 0.7) }))
  return scored.reduce((best, one) => (one.value > best.value ? one : best)).action
}

function worthOf(run, action) {
  const copy = clone(run)
  act(copy, action)
  const s = copy.haggle
  if (s.phase === 'last') return priceOf(s) * 0.4
  if (s.phase !== 'talk') return priceOf(s)
  const patience = action.a === 'swallow' ? 0.8 : 1
  return (priceOf(s) + homePrice(copy)) * (s.tile >= s.sill ? 0.8 : 1) * patience
}

function script(seed) {
  let act = 0
  play(seed, 10, (action, events, said, run, before) => {
    const s = run.haggle
    if (action.a === 'go') console.log(`\n\n${++act}. ${customers[s.cust].name.toUpperCase()}   (${s.goods}, worth ${s.worth}, rent ${s.rent}${run.stools.length ? `; on the stools: ${run.stools.join(', ')}` : ''})\n`)
    else console.log(`\n  [${named(action, before)}]  ${happens(events)}`)
    for (const { who, speaker, text } of said) {
      const name = who === 'keeper' ? 'YOU' : customers[speaker.slice(5)].name
      console.log(`      ${who === 'regular' ? `(stool) ${name}` : name}: ${text}`)
    }
  })
}

const named = (action, before) => (action.uid === undefined ? [action.a, action.for].filter(Boolean).join(' ') : `${action.a} ${tricks[before.haggle.cards[action.uid].id].name}`)

function happens(events) {
  const parts = events.map((e) => {
    switch (e.e) {
      case 'price': return `${e.from}→${e.to}`
      case 'home': return `HOME ×${e.x} ${e.from}→${e.to}`
      case 'walk': return `tile ${e.from}→${e.to}${e.why === 'trick' ? '' : ` (${e.why})`}`
      case 'move': return `| move ${e.sign} |`
      case 'skipped': return `| move skipped by ${e.by} |`
      case 'blocked': return `stopped by ${e.by}`
      case 'leave': return 'OUT OF THE DOOR'
      case 'hold': return `holds ${e.from}→${e.to}${e.risky ? ' (risky)' : ''}`
      case 'reach': return 'HANDS'
      case 'break': return 'THE GRIP BREAKS'
      case 'flip': return `flips ${e.id}`
      case 'sold': return `SOLD ${e.price} (${e.way})`
      case 'lost': return 'GONE'
      case 'soft': return `soft ${e.now}/${e.goal}`
      case 'rule': return `${e.by} acts`
      case 'seat': return `${e.cust} sits down`
      default: return ''
    }
  })
  return parts.filter(Boolean).join(', ')
}

function count(runs) {
  const spoken = {}
  const plays = {}
  const answers = { actions: 0, 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 }
  const haggles = {}
  /** Haggles (or runs, for tricks and regulars) in which the last line of an occasion was used up. */
  const dry = {}
  const add = (table, key) => { table[key] = (table[key] ?? 0) + 1 }
  for (let seed = 1; seed <= runs; seed++) {
    const inRun = {}
    let inHaggle = {}
    play(seed, 12, (action, events, said, run) => {
      if (action.a === 'go') {
        add(haggles, run.haggle.cust)
        inHaggle = {}
      }
      answers.actions++
      answers[said.length]++
      for (const e of events) if (e.e === 'play') add(plays, `trick:${e.id}`)
      for (const { speaker, occasion } of said) {
        const key = `${speaker} ${occasion}`
        const heard = perRun(speaker, occasion) ? inRun : inHaggle
        add(spoken, key)
        add(heard, key)
        if (heard[key] === lines[speaker][occasion].length) add(dry, key)
      }
    })
  }
  console.log(`actions ${answers.actions}; silent ${share(answers[0], answers.actions)}, one line ${share(answers[1], answers.actions)}, two ${share(answers[2], answers.actions)}, more ${share(answers[3] + answers[4], answers.actions)}\n`)
  console.log('| Speaker | Occasion | Lines | Spoken per run (tricks) or per haggle (customers) | Ran dry | Played per run |\n|---|---|---|---|---|---|')
  const rows = Object.entries(spoken).map(([key, n]) => {
    const [speaker, occasion] = key.split(' ')
    const of = perRun(speaker, occasion) ? runs : haggles[speaker.slice(5)]
    return { speaker, occasion, written: lines[speaker][occasion].length, often: n / of, dry: once.test(occasion) ? '' : share(dry[key] ?? 0, of), played: (plays[speaker] ?? 0) / runs }
  })
  for (const r of rows.sort((a, b) => b.often / b.written - a.often / a.written)) {
    console.log(`| ${r.speaker} | ${r.occasion} | ${r.written} | ${r.often.toFixed(2)} | ${r.dry} | ${r.played ? r.played.toFixed(1) : ''} |`)
  }
}

const perRun = (speaker, occasion) => speaker.startsWith('trick:') || speaker === 'shout' || occasion === 'stool'
/** Said once per customer at most, so one line is enough. */
const once = /^(enter|again\..+|soft|gone|sold)$/
const share = (n, of) => `${Math.round((100 * n) / of)}%`

function shuffled(items, random) {
  return items.map((item) => [random(), item]).sort((a, b) => a[0] - b[0]).map(([, item]) => item)
}

if (args.includes('--count')) count(Number(option('--count')) || 100)
else script(Number(args[0]) || 7)
