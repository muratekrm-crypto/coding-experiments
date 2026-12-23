import type { CueName } from '../../../src/audio/cues.ts'
import { sound } from '../../../src/audio/engine.ts'
import { pieces } from '../../../src/audio/index.ts'
import { everybody } from '../../../src/audio/types.ts'
import type { Mood } from '../../../src/audio/voices.ts'
import { auditions } from './auditions.ts'

const audio = sound({ ...pieces, ...Object.fromEntries(auditions.map(([, , piece]) => [piece.id, piece])) })
audio.listen(window)
void audio.load()

type Child = Node | string
function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...children)
  return node
}
const button = (label: string, action: (self: HTMLButtonElement) => void, className = ''): HTMLButtonElement => {
  const node = el('button', { type: 'button', className }, label)
  node.onclick = () => action(node)
  return node
}
const slider = (label: string, value: number, action: (value: number) => void): HTMLLabelElement => {
  const input = el('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(value) })
  input.oninput = () => action(Number(input.value))
  return el('label', {}, label, input)
}
const row = (label: string, ...children: Child[]): HTMLElement => el('div', { className: 'row' }, el('span', {}, label), el('div', {}, ...children))
const section = (title: string, hint: string, ...children: Child[]): HTMLElement => el('section', {}, el('h2', {}, title), el('p', { className: 'hint' }, hint), ...children)
const cue = (name: CueName, params: object = {}): void => (audio.cue as (name: CueName, params: object) => void)(name, params)

// A haggle, by hand

const worth = [1, 1.1, 1.25, 1.5, 2, 3]
let tile = 0
let slipper = 0
let shakes = 0
const carpet = worth.map((x, i) => button(`×${x}`, () => walk(i)))
function mark(): void {
  carpet.forEach((node, i) => node.classList.toggle('here', i === tile))
}
function walk(to: number): void {
  if (to === tile) return
  if (to === 0) {
    cue('home', { tile: slipper, x: worth[slipper]! })
    slipper = 0
  } else cue('step', { from: tile, to })
  tile = to
  slipper = Math.max(slipper, tile)
  audio.music.set('monday', { tension: tile / 5 })
  if (tile === 5) setTimeout(() => cue('doorstep'), 250)
  mark()
}
mark()

// A haggle that plays itself: seconds, and what happens

const story: [at: number, says: string, does: () => void][] = [
  [0, 'The curtain. Monday morning.', () => { cue('curtain', { open: true }); tile = 0; slipper = 0; mark() }],
  [1.6, 'The tune: lute and hand drum.', () => audio.music.set('monday', { tension: 0, bar: 0 })],
  [5, 'Miss Just-Looking is only looking.', () => void audio.mumble('looker', { length: 6 })],
  [8, 'A PRICE trick. One step back, one bead.', () => { cue('play', { edge: 'price' }); cue('price', { from: 100, to: 140 }) }],
  [8.35, '', () => walk(1)],
  [8.7, '', () => cue('bead')],
  [10.5, 'Another one. Two steps.', () => { cue('play', { edge: 'price' }); cue('price', { from: 140, to: 260 }) }],
  [10.85, '', () => walk(3)],
  [11.4, '', () => cue('bead')],
  [13, 'Rıfat has a friend. Everybody is his friend.', () => void audio.mumble('rifat', { length: 9 })],
  [16, 'A SCHEME, and the last bead of the string.', () => cue('play', { edge: 'scheme' })],
  [16.5, '', () => cue('bead', { last: true })],
  [17.3, 'Her move: to the doorstep.', () => walk(5)],
  [18.6, '', () => void audio.mumble('looker', { length: 4, mood: 'leaving' })],
  [22, 'Nobody waits on a doorstep.', () => undefined],
  [25, 'CHARM. Come back, my friend!', () => { cue('play', { edge: 'charm' }); audio.mumble('rifat', { length: 5, mood: 'shocked' }) }],
  [26.4, 'All the way home, for three times the price.', () => walk(0)],
  [27.3, '', () => cue('price', { from: 260, to: 780 })],
  [33, 'Hands meet. The drummer starts.', () => cue('meet')],
  [35.6, 'Shake.', () => cue('shake', { n: 1, risk: 0 })],
  [37.6, 'Shake.', () => cue('shake', { n: 3, risk: 0.2 })],
  [39.4, 'Shake!', () => cue('shake', { n: 6, risk: 0.45 })],
  [41, 'The grip breaks.', () => cue('break')],
  [42.4, 'The last call. One held breath.', () => cue('lastcall')],
  [45, 'Everything on one card …', () => cue('flip', { good: true })],
  [47.4, 'Sold.', () => cue('sold', { x: 9 })],
  [49.6, 'Tea?', () => { cue('tea'); audio.mumble('hikmet') }],
]
const now = el('p', { id: 'now' })
let timers: ReturnType<typeof setTimeout>[] = []
function tell(): void {
  hush()
  timers = story.map(([at, says, does]) => setTimeout(() => {
    if (says) now.textContent = says
    does()
  }, at * 1000))
}
function hush(): void {
  timers.forEach(clearTimeout)
  audio.music.stop('fade')
  now.textContent = ''
}

// The band

const wish = { tension: 0, layers: undefined as string[] | undefined, ensemble: [...everybody] }
const monday = pieces.monday!
const send = (): void => audio.music.set('monday', { ...wish })
const layerButtons = Object.keys(monday.parts).map((id) => button(id, (self) => {
  self.classList.toggle('on')
  const chosen = layerButtons.filter((node) => node.classList.contains('on')).map((node) => node.textContent!)
  wish.layers = chosen.length ? chosen : undefined
  send()
}))
const playerButtons = everybody.map((id) => button({ violin: 'Sabri, violin', ney: 'Leyla, reed flute', kanun: 'Bedri, zither', ud: 'Perihan, lute', drums: 'the drummers', tray: 'Hikmet, tray' }[id], (self) => {
  self.classList.toggle('on')
  wish.ensemble = everybody.filter((_, i) => playerButtons[i]!.classList.contains('on'))
  send()
}, 'on'))

const cueRows: [string, [label: string, name: CueName, params?: object][]][] = [
  ['The hand', [['hover', 'hover'], ['pick up', 'pick'], ['play PRICE', 'play', { edge: 'price' }], ['play CHARM', 'play', { edge: 'charm' }], ['play SCHEME', 'play', { edge: 'scheme' }], ['draw', 'draw'], ['draw five', 'draw', { n: 5 }], ['shuffle', 'shuffle'], ['swallow', 'swallow']]],
  ['The clock', [['bead', 'bead'], ['silent bead', 'bead', { silent: true }], ['last bead', 'bead', { last: true }]]],
  ['The carpet', [['one back', 'step', { from: 1, to: 2 }], ['three back', 'step', { from: 1, to: 4 }], ['two closer', 'step', { from: 4, to: 2 }], ['doorstep', 'doorstep'], ['held back', 'blocked'], ['home ×1.1', 'home', { tile: 1, x: 1.1 }], ['home ×1.5', 'home', { tile: 3, x: 1.5 }], ['home ×3', 'home', { tile: 5, x: 3 }], ['home ×6', 'home', { tile: 7, x: 6 }]]],
  ['Money', [['+10%', 'price', { from: 100, to: 110 }], ['doubled', 'price', { from: 100, to: 200 }], ['×20', 'price', { from: 100, to: 2000 }], ['halved', 'price', { from: 200, to: 100 }], ['a coin', 'coins', { amount: 0 }], ['coins', 'coins', { amount: 0.5 }], ['a chest', 'coins', { amount: 1 }], ['a favour', 'favour', { n: 1 }], ['four favours', 'favour', { n: 4 }]]],
  ['Tea and hearts', [['tea', 'tea'], ['glass emptied', 'sip'], ['soft spot, once', 'soft', { done: false }], ['soft spot, done', 'soft', { done: true }]]],
  ['Handshake', [['hands meet', 'meet'], ['shake 1', 'shake', { n: 1, risk: 0 }], ['shake 4', 'shake', { n: 4, risk: 0.3 }], ['shake 9', 'shake', { n: 9, risk: 0.7 }], ['grip breaks', 'break']]],
  ['The end', [['last call', 'lastcall'], ['flip, good', 'flip', { good: true }], ['flip, bad', 'flip', { good: false }], ['sold ×1.5', 'sold', { x: 1.5 }], ['sold ×8', 'sold', { x: 8 }], ['sold ×60', 'sold', { x: 60 }], ['gone', 'gone']]],
  ['Around it', [['button', 'button'], ['paper', 'paper'], ['tear off', 'tear'], ['stamp', 'stamp'], ['curtain up', 'curtain', { open: true }], ['curtain down', 'curtain', { open: false }], ['murmur', 'crowd', { size: 0.2 }], ['cheer', 'crowd', { size: 0.5 }], ['roar', 'crowd', { size: 1 }]]],
]
const people: [string, string][] = [['rifat', 'Rıfat'], ['looker', 'Miss Just-Looking'], ['napper', 'The Napper'], ['phone', 'The Man on the Phone'], ['hikmet', 'Hikmet']]
const moods: Mood[] = ['curious', 'tempted', 'offended', 'shocked', 'leaving', 'delighted']

document.querySelector('#mixer')!.append(
  slider('all', 1, (x) => audio.volume('master', x)), slider('music', 1, (x) => audio.volume('music', x)),
  slider('effects', 1, (x) => audio.volume('effects', x)), slider('voices', 1, (x) => audio.volume('voices', x)),
)
document.querySelector('#room')!.append(
  section('One haggle, start to end', 'Fifty seconds. Close your eyes: can you tell how far away she is?', button('Play the haggle', tell, 'big'), button('Stop', hush), now),
  section('Walk the carpet', 'Click a tile. The notes climb towards the door, the music changes on the next bar, and coming home lands on a big drum.', el('div', { className: 'carpet' }, ...carpet), button('Start the music', () => audio.music.set('monday', { tension: tile / 5 })), button('Stop', () => audio.music.stop('fade'))),
  section('Monday, taken apart', 'Two minutes and eight seconds before it repeats. Choose layers to hear them alone; choose none to hear what the tension asks for. Everything changes on the bar line.',
    row('The tune', button('From the top', () => { audio.music.stop('fade'); audio.music.set('monday', { ...wish, bar: 0 }) }), button('From the haggle (C)', () => { audio.music.stop('fade'); audio.music.set('monday', { ...wish, bar: 24 }) }), button('From the breath (D)', () => { audio.music.stop('fade'); audio.music.set('monday', { ...wish, bar: 40 }) }), button('Stop at the bar', () => audio.music.stop('bar'))),
    row('Tension', slider('counter to doorstep', 0, (x) => { wish.tension = x; send() })), row('Who is there', ...playerButtons), row('Only these layers', ...layerButtons)),
  section('Voices', 'Mumbled, never the same twice. Tell them apart with your eyes shut.', ...people.map(([id, name]) => row(name, ...moods.map((mood) => button(mood, () => void audio.mumble(id, { length: 7, mood })))))),
  section('Every sound', 'Click each a few times: nothing repeats unchanged.', ...cueRows.map(([title, list]) => row(title, ...list.map(([label, name, params]) => button(label, () => cue(name, params)))))),
  section('Every instrument', 'One at a time, dry humour included.', ...auditions.map(([name, listen, piece]) => row(name, button('Play', () => { audio.music.stop('fade'); audio.music.set(piece.id) }), button('Stop', () => audio.music.stop('fade')), ` ${listen}`))),
)
