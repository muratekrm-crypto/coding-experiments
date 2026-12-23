import { findEvent } from './scene.ts'
import type { Cue, Scene } from './scene.ts'
import { fitsTrick } from './moments.ts'
import { roll } from './memory.ts'
import type { VoiceMemory } from './memory.ts'

/** How likely a trick is heard: the first time with this customer, and afterwards. */
const FIRST = 0.55
const LATER = 0.15

/** What the trick sounds like: about every second time, and never twice in a row silent. */
export function keeperCue(scene: Scene, memory: VoiceMemory, breath: boolean): Cue[] {
  const at = findEvent(scene.events, 'play')
  const played = scene.events[at]
  if (played?.e !== 'play') return []
  // A trick that falls flat is no trick to boast about, and does not count as silence.
  if (!fitsTrick(played.id, scene)) return []
  const speaker = `trick:${played.id}`
  const due = memory.silent.includes(played.id)
  const chance = breath ? 0 : scene.heard.said[`${speaker} play`] ? LATER : FIRST
  const speaks = due || roll(memory) < chance
  memory.silent = memory.silent.filter((id) => id !== played.id)
  if (!speaks) {
    memory.silent.push(played.id)
    return []
  }
  return [{ at, speaker, occasion: 'play', weight: 100, chance: 1 }]
}

/** Some tricks speak when they are flipped in the middle of a handshake, not by a person (`cust:gambler`) nor by a shout. */
export function tellFlip({ events }: Scene): Cue[] {
  return events.flatMap((event, at): Cue[] =>
    (event.e === 'flip' && !event.by && event.good === undefined ? [{ at, speaker: `trick:${event.id}`, occasion: 'flip', weight: 57, chance: 0.9 }] : []))
}
