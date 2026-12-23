// One entry for everything that happens in a haggle. Levels are dB below the standard loudness; a cue that comes often is quiet.
import { carpet } from './cues/carpet.ts'
import { ends } from './cues/ends.ts'
import { hand } from './cues/hand.ts'
import { house } from './cues/house.ts'
import { people } from './cues/people.ts'
import { table } from './cues/table.ts'
import type { Kit } from './kit.ts'

export type { Kit } from './kit.ts'

export const cues = { ...hand, ...table, ...carpet, ...people, ...ends, ...house } satisfies Record<string, (kit: Kit, params: never) => void>

export type CueName = keyof typeof cues
export type CueParams<K extends CueName> = Parameters<(typeof cues)[K]> extends [Kit, infer P] ? P : Record<string, never>

/** The same cue again within so many seconds is not played: thirty beads at once are one bead. */
export const pauses: Partial<Record<CueName, number>> = {
  hover: 0.045, bead: 0.03, price: 0.05, pick: 0.04, coins: 0.05, crowd: 0.4, doorstep: 0.8, print: 0.06, mark: 0.05, extra: 0.05, rule: 0.2, focus: 0.12,
  rung: 0.05, again: 0.05, onlookers: 0.1, applause: 0.5, numbers: 0.15, shake: 0.05, card: 0.04,
}
