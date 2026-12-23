import type { TrickType } from '../../core/index.ts'
import { keyOf } from './memory.ts'
import type { Cue, Scene } from './scene.ts'

const SPEAKER = 'shout'
/** What the voice said last if a shout has just missed. */
const missed = ['price', 'scheme'].map((occasion) => keyOf(SPEAKER, occasion))

/** The last call: what you shout, and what comes out of your mouth when the trick turns. Nobody has to win a roll for these. */
export function shoutCues({ events, heard }: Scene): Cue[] {
  return events.flatMap((event, at): Cue[] => {
    if (event.e === 'shout') return [say(at, event.for === 'full' && missed.includes(heard.last) ? 'again' : event.for)]
    // Only a trick that is turned for a shout knows whether it was a good one.
    return event.e === 'flip' && event.good !== undefined ? [say(at, turned(event.types))] : []
  })
}

const turned = (types: readonly TrickType[]): string => (types.includes('CHARM') ? 'charm' : types.includes('PRICE') ? 'price' : 'scheme')

const say = (at: number, occasion: string): Cue => ({ at, speaker: SPEAKER, occasion, weight: 100, chance: 1 })
