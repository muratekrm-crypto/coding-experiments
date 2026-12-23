import { lines as spoken } from '../content/index.ts'
import type { Lines } from '../content/types.ts'
import type { GameEvent, RunState, Sale } from '../core/index.ts'
import { customerCues, enterCue } from './voice/customer.ts'
import type { Met } from './voice/customer.ts'
import { keeperCue, tellFlip } from './voice/keeper.ts'
import { shoutCues } from './voice/shout.ts'
import { fitsLine } from './voice/moments.ts'
import { copyVoice, countWords, keyOf, newHeard, pick, roll } from './voice/memory.ts'
import type { VoiceMemory } from './voice/memory.ts'
import { regularCues } from './voice/regulars.ts'
import { findEvent, findLast } from './voice/scene.ts'
import type { Cue, Scene } from './voice/scene.ts'

export { newVoice } from './voice/memory.ts'
export type { VoiceMemory } from './voice/memory.ts'
export type { Met } from './voice/customer.ts'

/** A line, and where it belongs. */
export interface Said {
  /** The event it hangs on: its place in the list of events of this action. */
  at: number
  who: 'keeper' | 'customer' | 'regular' | 'landlord' | 'street'
  /** Which stool, for a regular; −1 for everybody else. */
  stool: number
  /** `trick:special`, `shout`, `cust:looker`, `landlord`, `street`. */
  speaker: string
  occasion: string
  text: string
  /** Seconds it wants to stay. */
  stay: number
}

/** So much of its worth makes a price one to remember. */
const DEAR = 25
/** After so many speaking actions in a row only what matters is said. */
const BREATH = 3
const MATTERS = 55
/** What one says before the hands meet by themselves. */
const LAST_WORD = 60
/** Weights are shaken a little, so that the same moment does not always get the same kind of answer. */
const JITTER = 12

/**
 * Who says what about one action of the player. `run` is the run after it, `events` all it has told.
 * Nothing is changed: the memory to go on with comes back with the lines, in the order in which they are heard.
 * `met` is how the customer remembers the last time; it is asked for when somebody walks in.
 */
export function listen(events: readonly GameEvent[], run: RunState, memory: VoiceMemory, met?: Met, lines: Lines = spoken): { said: Said[]; memory: VoiceMemory } {
  const after = copyVoice(memory)
  const s = run.haggle
  if (!s || !events.length) return { said: [], memory: after }
  if (findEvent(events, 'enter') >= 0) after.heard = newHeard()
  const scene: Scene = { events, run, s, me: `cust:${s.cust}`, heard: after.heard }
  const said = findEvent(events, 'enter') >= 0 ? greeting(scene, after, met, lines) : answer(scene, after, lines)
  after.heard.streak = said.length ? after.heard.streak + 1 : 0
  return { said: said.sort((a, b) => a.at - b.at), memory: after }
}

/** A line for a scene that is no haggle: Friday, the evening, a regular's gift between two customers. */
export function recite(speaker: string, occasion: string, memory: VoiceMemory, run?: RunState, lines: Lines = spoken): { said: Said[]; memory: VoiceMemory } {
  const after = copyVoice(memory)
  const text = pick(after, lines, speaker, occasion)
  return { said: text ? [line({ at: 0, speaker, occasion }, text, run?.stools ?? [])] : [], memory: after }
}

/** How a customer will remember this sale the next time. */
export function metAs(sale: Sale, seated: boolean): Met | undefined {
  if (seated) return 'family'
  if (sale.way === 'lost') return 'left'
  if (sale.price >= sale.worth * DEAR) return 'dear'
  return sale.price < sale.rent || !sale.rent ? 'cheap' : undefined
}

function greeting(scene: Scene, memory: VoiceMemory, met: Met | undefined, lines: Lines): Said[] {
  const has = (occasion: string): boolean => Boolean(lines[scene.me]?.[occasion]?.length)
  return [
    ...speak(scene, memory, enterCue(scene, met, has), lines),
    ...speak(scene, memory, regularCues(scene), lines),
  ]
}

/** At most the shopkeeper and one answer; in the last call the shout, what comes of it, and the end. */
function answer(scene: Scene, memory: VoiceMemory, lines: Lines): Said[] {
  const { events, heard, s } = scene
  const breath = heard.streak >= BREATH
  const shouts = shoutCues(scene).flatMap((cue) => speak(scene, memory, [cue], lines))
  const keeper = speak(scene, memory, keeperCue(scene, memory, breath), lines)
  const reach = findEvent(events, 'reach')
  const over = s.phase === 'last' || s.phase === 'done'
  const cues = [...customerCues(scene), ...(over ? [] : regularCues(scene)), ...tellFlip(scene)]
    .filter((cue) => cue.at > reach || cue.weight >= LAST_WORD)
    .filter((cue) => !breath || cue.weight >= MATTERS)
  const first = speak(scene, memory, cues, lines, keeper.length > 0)
  return keeper.length ? [...keeper, ...first] : [...shouts, ...first, ...afterSale(scene, memory, lines)]
}

/** When the money is counted: whoever takes a stool says why, or a regular whose gift works then says something. */
function afterSale(scene: Scene, memory: VoiceMemory, lines: Lines): Said[] {
  const { events, me, heard } = scene
  const seat = findLast(events, 'seat')
  if (seat >= 0 && !heard.said[keyOf(me, 'soft')]) return speak(scene, memory, [{ at: seat, speaker: me, occasion: 'soft', weight: 90, chance: 1 }], lines)
  const sold = findEvent(events, 'sold')
  return sold < 0 ? [] : speak(scene, memory, regularCues(scene).filter((cue) => cue.at > sold).map((cue) => ({ ...cue, chance: cue.chance / 2 })), lines)
}

/** The cue that matters most and has something to say. If chance is against it, nobody else jumps in. */
function speak(scene: Scene, memory: VoiceMemory, cues: Cue[], lines: Lines, answering = false): Said[] {
  const { heard, events, run } = scene
  const ranked = cues
    .map((cue) => ({ cue, weight: cue.weight >= MATTERS ? cue.weight : cue.weight + roll(memory) * JITTER }))
    .sort((a, b) => b.weight - a.weight)
  for (const { cue } of ranked) {
    const { speaker, occasion } = cue
    const key = keyOf(speaker, occasion)
    // Within one haggle nobody says a thing twice.
    if (speaker.startsWith('cust:') && (heard.said[key] ?? 0) >= (lines[speaker]?.[occasion]?.length ?? 0)) continue
    if (roll(memory) >= likely(cue, tired(memory, lines, cue), scene, answering)) return []
    const text = pick(memory, lines, speaker, occasion, { short: shaking(events, cue.at), fits: (text) => fitsLine(text, scene) })
    if (!text) continue
    heard.said[key] = (heard.said[key] ?? 0) + 1
    if (!speaker.startsWith('trick:')) heard.last = key
    return [line(cue, text, run.stools)]
  }
  return []
}

/** Small talk is rarer when all of it has been heard, twice about the same thing, right after a trick was heard, and hand in hand. */
function likely(cue: Cue, heardAll: boolean, { events, heard }: Scene, answering: boolean): number {
  const tired = heardAll ? 0.4 : 1
  if (cue.weight >= MATTERS) return cue.occasion === 'stool' ? cue.chance * tired : cue.chance
  const again = heard.last === keyOf(cue.speaker, cue.occasion) ? 0.5 : 1
  return cue.chance * tired * again * (answering ? 0.8 : 1) * (shaking(events, cue.at) ? 0.7 : 1)
}

const tired = (memory: VoiceMemory, lines: Lines, { speaker, occasion }: Cue): boolean =>
  (memory.used[keyOf(speaker, occasion)]?.length ?? 0) >= (lines[speaker]?.[occasion]?.length ?? 0)

/** Do the hands hold each other at this moment? */
function shaking(events: readonly GameEvent[], at: number): boolean {
  if (events.some((event, i) => event.e === 'sold' && i <= at)) return false
  return events.some((event, i) => (event.e === 'reach' || event.e === 'shake') && i <= at)
}

function line({ at, speaker, occasion }: Pick<Cue, 'at' | 'speaker' | 'occasion'>, text: string, stools: string[]): Said {
  const stool = occasion === 'stool' ? stools.indexOf(speaker.slice(5)) : -1
  const who = speaker.startsWith('trick:') || speaker === 'shout' ? 'keeper' : speaker === 'landlord' || speaker === 'street' ? speaker : stool >= 0 ? 'regular' : 'customer'
  return { at, who, stool, speaker, occasion, text, stay: Math.min(2.6, Math.max(1.6, 1.2 + 0.1 * countWords(text))) }
}
