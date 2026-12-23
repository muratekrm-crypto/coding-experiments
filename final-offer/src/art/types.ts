// How everything we draw is described. `docs/art-howto.md` explains each kind with an example.
import type { HandName } from './hands.ts'
import type { DyeName, Lamp } from './palette.ts'
import type { PropName } from './props.ts'

/** A dye by name, or our own `[top, bottom]` colours. */
export type Dye = DyeName | readonly [top: string, bottom: string]

export type HoleShape = 'round' | 'drop' | 'diamond' | 'slit' | 'star' | 'moon'

/** A row of holes along a path. */
export interface Row {
  d: string
  gap: number
  /** Radius, or radii spread along the row: `[2, 4, 2]`. */
  r: number | number[]
  /** One shape, or several taking turns. */
  shape?: HoleShape | HoleShape[]
  /** Extra turn of every hole in degrees; 0 stands across the row. */
  turn?: number
}

export interface Hole { x: number; y: number; r: number; shape?: HoleShape; turn?: number }

export interface Ink {
  d: string
  /** Width in the middle of the line, 2.2 by default. */
  w?: number
  /** Which ends run out thin; both by default. */
  taper?: 'both' | 'start' | 'end' | 'none'
  colour?: string
}

/** A field of another dye inside the outline. */
export interface Patch { d: string; dye: Dye; ink?: number }

/** One cut sheet of hide. Units are stage pixels, the pivot is at 0,0, forward is +x. */
export interface Sheet {
  d: string
  dye: Dye
  /** Where the dye starts and ends, if not at the top and bottom of the outline. */
  span?: [from: number, to: number]
  patches?: Patch[]
  lines?: Ink[]
  rows?: Row[]
  holes?: Hole[]
  /** Cut-outs with an ink edge of their own. */
  cuts?: string[]
  /** Places `[x, y, r]` where the sheet melts away, ink and all: a jaw into its cheek, a finger into its palm. */
  melt?: [x: number, y: number, r: number][]
  /** Weight of the contour, 4 by default, 0 for none. */
  ink?: number
  /** How dark the dye gathers along the edge: 1 is normal, 0 is flat paint without any skin (eyes, light). */
  edge?: number
  /** For a figure without light: how light comes into the piece this sheet is part of (`dawn.ts`). */
  dawn?: Wave[]
  /** Light goes through it even where a whole figure is black: a glass of tea in dark hands. */
  lit?: boolean
  /** Which piece of skin it is cut from. By default the outline decides; the same number keeps clouds and wobble alike in sheets of several sizes. */
  seed?: number
}

/** Light that spreads from a point, between two moments of a dawn that goes from 0 to 1. */
export interface Wave {
  /** The field it fills; without it, the whole piece. */
  d?: string
  from: readonly [number, number]
  at: number
  until: number
  /** Only the holes begin to shine, the hide around them stays black. */
  holes?: boolean
  /** Width of its edge, 14 by default. */
  soft?: number
}

/** One sheet, or several glued together from back to front. */
export type Art = Sheet | Sheet[]

// ---- figures

export const moods = ['curious', 'tempted', 'offended', 'shocked', 'leaving', 'delighted'] as const
export type MoodId = (typeof moods)[number]

/** A way to stand and look. Keys are part ids or roles; an id wins over its role. */
export interface Pose {
  /** Degrees clockwise, added to the part's angle at rest. */
  turn?: Record<string, number>
  /** Pixels away from the usual place. */
  move?: Record<string, readonly [number, number]>
  size?: Record<string, number>
  /** Which piece of a part with several pieces is shown; `''` shows none. */
  show?: Record<string, string>
  /** Upper lid from 0 (wide open) to 1 (shut), lower lid the same. */
  lid?: number
  under?: number
  pupil?: number
  /** Where the eyes go: x forward, y down, each from -1 to 1. */
  look?: readonly [number, number]
}

export interface Beat {
  /** Seconds after the start of the act. */
  at: number
  /** Laid over the mood until the next beat with a pose or a mood, or until the act ends. */
  pose?: Pose
  /** The figure's own way of looking shocked, delighted … , under the pose of this beat. */
  mood?: MoodId
  /** Sudden turns in degrees per second, by id or role. */
  push?: Record<string, number>
  /** Height of a hop in pixels. */
  hop?: number
}
/** What a figure does when it is kicked: a few pushes and poses; the springs do the rest. */
export interface Act { length: number; beats: Beat[] }

export interface Part {
  id: string
  /** Which entries of moods and acts it follows; by default its id without a number at the end (`brow2` follows `brow`). */
  role?: string
  /** The part it is tied to; by default the ground (`stand`). */
  on?: string
  /** Place of the pivot in the space of that part. */
  at: readonly [number, number]
  /** Without art it is a bare joint. Several named pieces: one is shown at a time. */
  art?: Art | Record<string, Art>
  show?: string
  /** Drawing order; by default the place in the list. */
  z?: number
  /** Angle at rest, in degrees. */
  turn?: number
  /** A visible joint: ring and pin at the pivot. */
  pin?: boolean
  /** From 0 (stiff) to 1 (dangling). Has a sensible default for each role. */
  loose?: number
  /** Hangs by its own weight, whatever it is tied to does: bags, lamps, earrings. */
  hang?: boolean
  /** Eyelids and pupils: how far they travel, in pixels. */
  travel?: readonly [number, number]
  /** Seconds this part and everything on it lag behind the mood: second figures, animals. */
  late?: number
  /** Can be pulled out along its own y axis, like a sleeve: how long it is drawn, and how long it is at rest. `rig.stretch` sets the length, and whatever is tied to it goes along. */
  long?: readonly [drawn: number, rest: number]
}

export interface FigureDef {
  id: string
  /** For sheets and later builders; the game takes names from the content. */
  name: string
  /** Height without hats that swing, in stage pixels. */
  tall: number
  parts: Part[]
  /** What each mood changes compared with the usual one. */
  moods?: Partial<Record<MoodId, Pose>>
  /** Acts of its own, or its own way of doing a usual one. */
  acts?: Record<string, Act>
  /** Breaths per second and depth (1 is normal). */
  breath?: readonly [rate: number, depth: number]
  /** Moves this many times slower and with less swing than others; what dangles (`loose` near 1) stays as it is. */
  calm?: number
  /** Does not hop from place to place but glides, without a footfall. */
  glides?: boolean
  /** The light does not go through: painted black, without holes, until the view says otherwise. */
  unlit?: boolean
}

// ---- everything else

export interface Placed {
  at?: readonly [number, number]
  turn?: number
  size?: number
  flip?: boolean
}

/** One thing in a slide, from back to front. */
export type SlideItem = Placed & (
  | { art: Art }
  | { prop: PropName; dye?: Dye }
  | { hand: HandName; skin?: Dye; sleeve?: Dye | 'none'; reach?: number }
  | { bust: string; mood?: MoodId; pose?: Pose; hide?: string[] }
)

export interface SlideDef {
  id: string
  lamp?: Lamp
  /** Pale shapes far behind the scene. */
  far?: SlideItem[]
  scene: SlideItem[]
}

/** Something to sell. Stands on 0,0, about 60 to 150 pixels tall. */
export interface GoodsArt { id: string; art: Art }
/** A piece of scenery. Stands on 0,0 unless its place says otherwise. */
export interface SetDef { id: string; art: Art }
export interface RibbonArt { id: string; art: Art }
export interface ShopSignDef { id: string; art: Art }
export interface SignDef { id: string; art: Art }
