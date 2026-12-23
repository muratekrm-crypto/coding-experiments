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
  ['The hand', [['hover', 'hover'], ['pick up', 'pick'], ['play PRICE', 'play', { edge: 'price' }], ['play CHARM', 'play', { edge: 'charm' }], ['play SCHEME', 'play', { edge: 'scheme' }], ['two colours', 'play', { edge: 'price', also: 'scheme' }], ['happens again', 'again', { n: 2 }], ['and again', 'again', { n: 4 }], ['struck down', 'struck'], ['kept for later', 'kept']]],
  ['The pile', [['draw', 'draw'], ['draw five', 'draw', { n: 5 }], ['shuffle', 'shuffle'], ['swallow', 'swallow'], ['gone for good', 'card', { to: 'gone' }], ['into a pocket', 'card', { to: 'pocket' }], ['grows', 'grow', { n: 1 }], ['look at three', 'look', { n: 3 }], ['draught', 'draught'], ['all numbers roll', 'numbers']]],
  ['The clock', [['new string', 'string', { beads: 3 }], ['last string', 'string', { beads: 3, last: true }], ['bead', 'bead'], ['silent bead', 'bead', { silent: true }], ['last bead', 'bead', { last: true }], ['two more beads', 'beads', { from: 2, to: 4 }], ['two fewer', 'beads', { from: 4, to: 2 }], ['their move', 'move'], ['no move', 'skipped']]],
  ['The carpet', [['numbers laid out', 'runner'], ['one back', 'step', { from: 1, to: 2 }], ['three back', 'step', { from: 1, to: 4 }], ['two closer', 'step', { from: 4, to: 2 }], ['number jumps', 'carry', { from: 0, to: 2 }], ['better number', 'carry', { from: 2, to: 5 }], ['lets go', 'carry', { from: 2, to: 0 }], ['doorstep', 'doorstep'], ['off the doorstep', 'relief'], ['held by a glass', 'blocked', { by: 'glass' }], ['held back', 'blocked']]],
  ['Coming home', [['×1.1', 'home', { tile: 1, x: 1.1 }], ['×1.5', 'home', { tile: 3, x: 1.5 }], ['×3', 'home', { tile: 5, x: 3 }], ['×6', 'home', { tile: 7, x: 6 }], ['slap on the tag', 'slap', { x: 3 }], ['the good carpet', 'carpet', { n: 1 }], ['the third one', 'carpet', { n: 3 }]]],
  ['Money', [['+10%', 'price', { from: 100, to: 110 }], ['doubled', 'price', { from: 100, to: 200 }], ['×20', 'price', { from: 100, to: 2000 }], ['halved', 'price', { from: 200, to: 100 }], ['a coin', 'coins', { amount: 0 }], ['a chest', 'coins', { amount: 1 }], ['a hook', 'rung', { n: 1 }], ['fourth hook', 'rung', { n: 4 }], ['rent paid', 'paid'], ['a favour', 'favour', { n: 1 }], ['four favours', 'favour', { n: 4 }], ['one spent', 'spend', { n: 1 }], ['four spent', 'spend', { n: 4 }]]],
  ['On the counter', [['tea', 'tea'], ['glass held', 'glass', { full: true }], ['glass empty', 'glass', { full: false }], ['sip', 'sip'], ['extra', 'extra'], ['mark', 'mark'], ['dice, good', 'dice', { n: 6, got: 5 }], ['dice, bad', 'dice', { n: 6, got: 0 }], ['their habit', 'rule']]],
  ['Visitors', [['comes in', 'enter'], ['doorbell', 'doorbell'], ['turns away', 'leave'], ['gone', 'gone'], ['sits down', 'seat', { i: 1 }], ['gets up', 'stand', { i: 1 }], ['into focus', 'focus', { i: 2 }], ['soft spot, once', 'soft', { done: false }], ['soft spot, done', 'soft', { done: true }], ['onlookers', 'onlookers', { n: 2 }]]],
  ['The landlord', [['mm', 'mm'], ['whole biscuit', 'crunch', { size: 1 }], ['snap', 'snap', { size: 1 }], ['half biscuit', 'crunch', { size: 0.4 }], ['plate', 'plate', { size: 0.4 }], ['plate shaken', 'plate', { size: 1 }], ['keys', 'keys', { size: 1 }], ['slip', 'paper', { size: 0.5 }], ['newspaper', 'paper', { size: 1 }], ['coin in the palm', 'coins', { size: 0.2 }], ['full palm', 'coins', { size: 0.9 }], ['into the slipper', 'coins', { size: 1 }]]],
  ['Handshake', [['hands meet', 'meet'], ['pull', 'pull'], ['shake 1', 'shake', { n: 1, risk: 0 }], ['shake 4', 'shake', { n: 4, risk: 0.3 }], ['shake 9', 'shake', { n: 9, risk: 0.7 }], ['trick turns', 'flip'], ['holds', 'hold', { n: 3, risky: true }], ['saved', 'saved'], ['grip breaks', 'break'], ['fingers', 'fingers']]],
  ['Last call', [['silence', 'lastcall'], ['Half price!', 'shout', { way: 'half' }], ['Come back!', 'shout', { way: 'full' }], ['turns, half', 'turn', { half: true }], ['turns, full', 'turn', { half: false }], ['flip, good', 'flip', { good: true }], ['flip, bad', 'flip', { good: false }]]],
  ['The end', [['sold ×1.5', 'sold', { x: 1.5 }], ['sold ×8', 'sold', { x: 8 }], ['sold ×60', 'sold', { x: 60 }], ['record', 'record', { rank: 1 }], ['third best', 'record', { rank: 3 }], ['dizzy', 'dizzy'], ['receipt line', 'print'], ['torn off', 'tear'], ['stamp', 'stamp']]],
  ['The house', [['button', 'button'], ['inflation', 'inflation'], ['curtain up', 'curtain', { open: true }], ['curtain down', 'curtain', { open: false }], ['shutter', 'shutter'], ['lamp on', 'lamp', { on: true }], ['lamp out', 'lamp', { on: false }], ['lamp flares', 'flare'], ['murmur', 'crowd', { size: 0.2 }], ['cheer', 'crowd', { size: 0.5 }], ['roar', 'crowd', { size: 1 }], ['applause', 'applause', { size: 0.8 }], ['one lonely clap', 'clap'], ['no shop left', 'end', { why: 'shop' }], ['end of the week', 'end', { why: 'week' }]]],
]
const people: [string, string][] = [
  ['rifat', 'Rıfat'], ['looker', 'Miss Just-Looking'], ['phone', 'The Man on the Phone'], ['half', 'Mr. Half-Price'], ['contra', 'The Contrarian'], ['napper', 'The Napper'], ['critic', 'The Critic'], ['gambler', 'The Gambler'],
  ['auntie', 'Auntie Pockets'], ['kid', 'The Kid With One Coin'], ['shy', 'The Shy One'], ['carat', 'Madam Carat'], ['hikmet', 'Hikmet'], ['landlord', 'The Landlord'],
]
/** Starts another piece from its first bar. */
const play = (piece: string, more: object = {}): void => {
  audio.music.stop('fade')
  audio.music.set(piece, { ensemble: [...everybody], tension: 0, ...more })
}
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
  section('Other pieces', 'The title and the evening share one tune: whistle it tomorrow. In the evening one neighbour plays the question of it alone, and nobody plays the answer.',
    row('Title', button('One lamp', () => { cue('lamp', { on: true }); play('title') })),
    row('Doors and offers', button('Doors', () => play('shop')), button('Offers', () => play('shop', { tension: 0.5 })), button('Choosing a trick', () => play('shop', { tension: 0.8 }))),
    row('Evening', button('All four', () => play('evening')), ...(['violin', 'ney', 'kanun', 'ud'] as const).map((id, i) => button(`${['Monday', 'Tuesday', 'Wednesday', 'Thursday'][i]}: one leaves`, () => {
      play('evening', { ensemble: everybody.slice(i) })
      timers.push(setTimeout(() => audio.music.set('evening', { goodbye: id }), 11000))
    })), button('Friday morning', () => play('evening', { ensemble: ['tray'] }))),
    button('Stop', hush)),
  section('Voices', 'Mumbled, never the same twice. Tell them apart with your eyes shut.', ...people.map(([id, name]) => row(name, ...moods.map((mood) => button(mood, () => void audio.mumble(id, { length: 7, mood })))))),
  section('Every sound', 'Click each a few times: nothing repeats unchanged.', ...cueRows.map(([title, list]) => row(title, ...list.map(([label, name, params]) => button(label, () => cue(name, params)))))),
  section('Every instrument', 'One at a time, dry humour included.', ...auditions.map(([name, listen, piece]) => row(name, button('Play', () => { audio.music.stop('fade'); audio.music.set(piece.id) }), button('Stop', () => audio.music.stop('fade')), ` ${listen}`))),
)
