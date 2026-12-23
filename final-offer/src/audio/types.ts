/** One long recording that holds many takes. */
export interface Tape {
  id: string
  /** Takes by name: [start, length, gain to standard loudness, note, how hard, seconds before it speaks]. */
  takes: Record<string, number[][]>
  /** MP3, base64. */
  data: string
}

/** Who is still there to play. One neighbour leaves every evening; Hikmet taps his tray to the end. */
export const everybody = ['violin', 'ney', 'kanun', 'ud', 'drums', 'tray'] as const
export type Player = (typeof everybody)[number]

export type Instrument = 'violin' | 'ney' | 'kanun' | 'ud' | 'drone' | 'darbuka' | 'frame' | 'davul' | 'zil' | 'hands' | 'tray'

export interface PartDef {
  /** Who plays this. The first one still in the ensemble does, so that a tune outlives its first player. */
  by: Player[]
  /** Only heard when this player has left: somebody remembers what they used to play. */
  without?: Player
  /** What they play it on, if it is not their usual instrument. */
  on?: Instrument
  /** Heard while the tension is at least the first and below the second number. */
  when: [from: number, below: number]
  /** Loudness in dB, -1 (left) to 1 (right), and share of room. */
  level: number
  pan: number
  room: number
  /** Notation by section (see notation.ts). `*` stands for every section without its own line. Short patterns repeat. */
  play: Record<string, string>
}

export interface PieceDef {
  id: string
  /** Steps of a bar in the groups they are counted in: [2, 2, 2, 3] is a 9/8. */
  metre: number[]
  /** Steps in a minute. */
  tempo: number
  /** How long the first of two half steps is, as a share of the step. 0.5 is straight, 0.6 swings. */
  swing: number
  /** Milliseconds by which each step of a bar comes late (or early). */
  lean: number[]
  /** The scale, for ornaments. */
  scale: string
  /** Cents by which notes differ from a piano. */
  tuning: Record<string, number>
  /** The note of every tile, from the counter to the doorstep and beyond. */
  carpet: string
  /** Bars in every section, and the order of the sections. The piece begins again after the last one. */
  bars: number
  form: string
  /** Plays in the key of whatever was playing before it. */
  guest?: true
  /** The part a player plays all alone before they leave for good, if the piece knows how to say goodbye. Silent otherwise. */
  farewell?: string
  parts: Record<string, PartDef>
}
