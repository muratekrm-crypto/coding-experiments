// Moves a figure. Knows time, springs and joints, and nothing about pictures: the stage and the sheets read `shown`.
import { sheets } from './art.ts'
import { wander } from './noise.ts'
import { usualActs, usualLoose, usualMoods } from './moods.ts'
import { boxOf, flatten } from './path.ts'
import type { Act, Art, FigureDef, MoodId, Part, Pose } from './types.ts'

/** `[a, b, c, d, e, f]` as in canvas `transform` and Pixi `Matrix`. */
export type Matrix = [number, number, number, number, number, number]

export interface Shown {
  readonly part: Part
  /** Name of the piece to draw, `''` for the only one, undefined for nothing. */
  piece: string | undefined
  /** From the part's own space to the figure's: feet at 0,0, facing +x. */
  readonly m: Matrix
}

export interface Rig {
  /** Parts with art in drawing order. The same objects for the whole life of the rig. */
  readonly shown: readonly Shown[]
  readonly mood: MoodId
  /** Where the feet are, and how often they have come down so far. */
  readonly x: number
  readonly landings: number
  setMood(mood: MoodId): void
  /** Turns the eyes: x forward, y down, each from -1 to 1; null gives them back to the mood. */
  look(at: readonly [number, number] | null): void
  /** Lays a pose over mood and acts until it is taken away with null. */
  strike(pose: Pose | null): void
  /** Shows another piece of a part, whatever the mood says; null gives it back. */
  swap(part: string, piece: string | null): void
  kick(act: string, strength?: number): void
  /** Pulls parts with a drawn length out to this many pixels in all; several of one role share it. Null gives them their length at rest. */
  stretch(part: string, length: number | null): void
  /** Hops or glides to x. */
  travel(x: number, seconds: number): void
  step(dt: number): void
  /** Jumps to where everything comes to rest. */
  settle(): void
  /** Matrix of any part or joint, to tie something to it. */
  find(id: string): Matrix
}

const tick = 1 / 120
const rad = Math.PI / 180

interface Spring { at: number; speed: number; goal: number }
interface Joint {
  part: Part
  role: string
  parent: Joint | undefined
  group: Group
  m: Matrix
  shown: Shown | undefined
  angle: Spring; x: Spring; y: Spring; size: Spring
  /** What being thrown about adds to the angle, and the most it may add. */
  sway: Spring; most: number
  stiff: number; damp: number; loose: number
  /** How many times slower than usual. */
  slow: number
  /** Centre of mass, for swinging. */
  mass: readonly [number, number]
  /** How far it is pulled out, 1 as drawn. */
  pulled: number
  /** Angles in the world, its own and its parent's; place and speed of the pivot one tick ago. */
  world: number; above: number; px: number; py: number; vx: number; vy: number
  ground: Ground | undefined
}
/** Everything that stands on its own feet. */
interface Ground { hops: Hop[]; x: number; up: number; squash: Spring }
interface Hop { time: number; length: number; height: number; from: number; to: number }
/** Parts that share the same delay. */
interface Group { late: number; mood: MoodId; look: readonly [number, number] | null; act: { act: Act; time: number; beat: number; strength: number } | undefined; blink: number }

export const roleOf = (part: Part): string => part.role ?? part.id.replace(/\d+$/, '')

export function createRig(def: FigureDef, mood: MoodId = 'curious'): Rig {
  const groups = new Map<number, Group>()
  const joints = buildJoints(def, mood, groups)
  const byId = new Map(joints.map((j) => [j.part.id, j]))
  const shown = joints
    .filter((j) => j.shown)
    .map((j) => ({ s: j.shown!, z: j.part.z ?? def.parts.indexOf(j.part) }))
    .sort((a, b) => a.z - b.z)
    .map(({ s }) => s)
  const waiting: { at: number; run: () => void }[] = []
  const swaps = new Map<string, string>()
  const [breathRate, breathDepth] = def.breath ?? [0.28, 1]
  let time = 0, rest = 0, landings = 0
  let struck: Pose | null = null
  let current = mood

  const each = (run: (g: Group) => void) => {
    for (const g of groups.values()) {
      if (g.late) waiting.push({ at: time + g.late, run: () => { run(g); aim() } })
      else run(g)
    }
    aim()
  }

  /** Poses that apply to a group, the most important first. */
  function layersOf(g: Group): (Pose | undefined | null)[] {
    const of = (id: MoodId) => [def.moods?.[id], usualMoods[id]]
    const beat = g.act?.act.beats.slice(0, g.act.beat + 1).findLast((b) => b.pose ?? b.mood)
    return [struck, beat?.pose, ...(beat?.mood ? of(beat.mood) : []), ...of(g.mood)]
  }

  /** Sets the goal of every spring. Only needed when something has changed. */
  function aim(): void {
    const layers = new Map([...groups.values()].map((g) => [g, layersOf(g)]))
    for (const j of joints) setGoals(j, layers.get(j.group)!)
  }

  function setGoals(j: Joint, layers: (Pose | undefined | null)[]): void {
    const { part, role, group: g } = j
    const of = <T>(pick: (p: Pose) => Record<string, T> | undefined): T | undefined => {
      for (const layer of layers) {
        const table = layer && pick(layer)
        const value = table?.[part.id] ?? table?.[role]
        if (value !== undefined) return value
      }
      return undefined
    }
    const face = <K extends 'lid' | 'under' | 'pupil' | 'look'>(key: K) => layers.find((l) => l?.[key] !== undefined)![key]!
    j.angle.goal = ((part.turn ?? 0) + (of((p) => p.turn) ?? 0)) * rad
    const [mx, my] = of((p) => p.move) ?? [0, 0]
    const [tx, ty] = part.travel ?? [0, 0]
    let kx = 0, ky = 0
    if (role === 'pupil') [kx, ky] = g.look ?? face('look')
    if (role === 'lid' || role === 'under') kx = ky = 1 - face(role)
    j.x.goal = mx + tx * kx
    j.y.goal = my + ty * ky
    j.size.goal = role === 'pupil' ? face('pupil') : of((p) => p.size) ?? 1
    if (j.shown) j.shown.piece = pieceFor(part, swaps.get(part.id) ?? of((p) => p.show))
  }

  function move(): void {
    time += tick
    for (let i = 0; i < waiting.length; i++) if (waiting[i]!.at <= time) waiting.splice(i--, 1)[0]!.run()
    for (const g of groups.values()) runAct(g)
    const breath = Math.sin(time * breathRate * 2 * Math.PI) * breathDepth
    for (const j of joints) {
      if (j.ground) moveGround(j, j.ground)
      follow(j, breath)
    }
  }

  function runAct(g: Group): void {
    const run = g.act
    if (!run) return
    run.time += tick
    if (run.time >= run.act.length) {
      g.act = undefined
      aim()
      return
    }
    while (run.beat + 1 < run.act.beats.length && run.act.beats[run.beat + 1]!.at <= run.time) startBeat(g, run.beat + 1)
  }

  function startBeat(g: Group, index: number): void {
    const run = g.act!
    run.beat = index
    const { push, hop } = run.act.beats[index]!
    for (const j of joints) {
      if (j.group !== g) continue
      j.angle.speed += (push?.[j.part.id] ?? push?.[j.role] ?? 0) * rad * run.strength
      if (hop && j.ground && !j.ground.hops.length) {
        const height = hop * run.strength
        j.ground.hops.push({ time: 0, length: 2 * Math.sqrt((2 * height) / 2600), height, from: j.ground.x, to: j.ground.x })
      }
    }
    aim()
  }

  function moveGround(j: Joint, ground: Ground): void {
    const hop = ground.hops[0]
    if (hop) {
      // Walking rocks from one foot to the other and leans into the way.
      if (!hop.time && !def.glides) j.angle.speed += Math.sign(hop.to - hop.from) * (ground.hops.length % 2 ? 2.6 : -0.9)
      hop.time += tick
      const s = Math.min(1, hop.time / hop.length)
      if (def.glides) {
        ground.x = hop.from + (hop.to - hop.from) * s * s * (3 - 2 * s)
        if (s >= 1) ground.hops.shift()
        return
      }
      ground.x = hop.from + (hop.to - hop.from) * s
      ground.up = 4 * hop.height * s * (1 - s)
      if (s >= 1) {
        ground.hops.shift()
        ground.squash.speed += Math.min(1.5, 0.35 + hop.height * 0.03)
        landings++
      }
    }
    pull(ground.squash, 1900, 38)
  }

  function follow(j: Joint, breath: number): void {
    const { angle, parent, part } = j
    const above = parent?.world ?? 0
    const goal = angle.goal
    if (j.role === 'body') angle.goal += breath * 0.8 * rad
    if (j.role === 'head') angle.goal -= breath * 0.9 * rad
    if (part.hang) angle.goal -= above
    pull(angle, j.stiff, j.damp)
    pull(j.sway, j.stiff, j.damp)
    angle.goal = goal
    pull(j.x, 3600 / j.slow ** 2, 84 / j.slow)
    pull(j.y, 3600 / j.slow ** 2, 84 / j.slow)
    pull(j.size, 2600, 70)

    // Late: a part keeps its direction for a moment while the one it is tied to turns, and is thrown by its pivot.
    if (part.hang) angle.at -= above - j.above
    else j.sway.at -= (above - j.above) * j.loose * 0.55
    j.above = above
    j.world = above + turnOf(j)
    place(j)
    if (j.ground) return
    const [px, py] = [j.m[4], j.m[5]]
    const vx = (px - j.px) / tick, vy = (py - j.py) / tick
    const cos = Math.cos(j.world), sin = Math.sin(j.world)
    const cx = j.mass[0] * cos - j.mass[1] * sin, cy = j.mass[0] * sin + j.mass[1] * cos
    const swing = (cy * (vx - j.vx) - cx * (vy - j.vy)) / Math.max(900, cx * cx + cy * cy)
    j.sway.speed += clamp(swing, 8) * j.loose * 1.2
    j.px = px; j.py = py; j.vx = vx; j.vy = vy
  }

  function place(j: Joint): void {
    const { m, parent, ground, part } = j
    const turn = turnOf(j), cos = Math.cos(turn), sin = Math.sin(turn)
    if (ground) {
      const flat = 1 + ground.squash.at * 0.6, tall = 1 - ground.squash.at
      m[0] = cos * flat; m[1] = sin * tall; m[2] = -sin * flat; m[3] = cos * tall
      m[4] = part.at[0] + ground.x; m[5] = part.at[1] - ground.up
      return
    }
    const p = parent!.m
    const x = part.at[0] + j.x.at, y = part.at[1] * parent!.pulled + j.y.at
    m[0] = p[0] * cos + p[2] * sin; m[1] = p[1] * cos + p[3] * sin
    m[2] = p[2] * cos - p[0] * sin; m[3] = p[3] * cos - p[1] * sin
    m[4] = p[0] * x + p[2] * y + p[4]; m[5] = p[1] * x + p[3] * y + p[5]
  }

  function show(): void {
    for (const j of joints) {
      if (!j.shown) continue
      const m = j.shown.m, size = j.size.at
      for (let i = 0; i < 6; i++) m[i] = j.m[i]! * (i < 2 ? size : i < 4 ? size * j.pulled : 1)
      if (j.role === 'lid') blink(j, m)
    }
  }

  /** A blink pulls the lid all the way down for an eighth of a second. */
  function blink(j: Joint, m: Matrix): void {
    const g = j.group
    if (time > g.blink + 0.13) g.blink = time + 2.4 + (wander(17)(time * 3 + g.late * 5) + 1) * 1.6
    if (time < g.blink) return
    const p = j.parent!.m, [ax, ay] = j.part.at
    m[4] = p[0] * ax + p[2] * ay + p[4]
    m[5] = p[1] * ax + p[3] * ay + p[5]
  }

  function settle(): void {
    for (const g of groups.values()) g.act = undefined
    for (const { run } of waiting.splice(0)) run()
    aim()
    for (const j of joints) {
      if (j.ground) {
        const last = j.ground.hops.at(-1)
        Object.assign(j.ground, { hops: [], up: 0, x: last ? last.to : j.ground.x, squash: spring(0) })
      }
      for (const s of [j.angle, j.sway, j.x, j.y, j.size]) { s.at = s.goal; s.speed = 0 }
      j.above = j.parent?.world ?? 0
      if (j.part.hang) j.angle.at -= j.above
      j.world = j.above + j.angle.at
      place(j)
      j.px = j.m[4]; j.py = j.m[5]; j.vx = j.vy = 0
    }
    show()
  }

  const known = (id: string): Joint => {
    const j = byId.get(id)
    if (!j) throw new Error(`rig ${def.id}: no part "${id}"`)
    return j
  }

  settle()
  return {
    shown,
    get mood() { return current },
    get x() { return known('stand').ground!.x },
    get landings() { return landings },
    setMood(next) {
      current = next
      each((g) => { g.mood = next })
    },
    look(at) { each((g) => { g.look = at }) },
    strike(pose) { struck = pose; aim() },
    swap(part, piece) {
      known(part)
      if (piece === null) swaps.delete(part)
      else swaps.set(part, piece)
      aim()
    },
    kick(name, strength = 1) {
      const act = def.acts?.[name] ?? usualActs[name]
      if (!act) throw new Error(`rig ${def.id}: no act "${name}"`)
      each((g) => {
        g.act = { act, time: 0, beat: 0, strength }
        startBeat(g, 0)
      })
    },
    stretch(name, length) {
      const parts = joints.filter((j) => j.part.long && (j.part.id === name || j.role === name))
      if (!parts.length) throw new Error(`rig ${def.id}: nothing to stretch called "${name}"`)
      for (const j of parts) j.pulled = length === null ? atRest(j.part) : length / parts.length / j.part.long![0]
    },
    travel(x, seconds) {
      for (const j of joints) {
        if (!j.ground) continue
        const start = { from: j.ground.x }
        const count = def.glides ? 1 : Math.max(1, Math.round(Math.abs(x - start.from) / 70))
        const go = () => {
          const length = seconds / count
          const height = Math.min(30, 7 + 130 * length * length)
          j.ground!.hops = Array.from({ length: count }, (_, i) => ({
            time: 0, length, height, from: start.from + ((x - start.from) * i) / count, to: start.from + ((x - start.from) * (i + 1)) / count,
          }))
        }
        if (j.group.late) waiting.push({ at: time + j.group.late, run: go })
        else go()
      }
    },
    step(dt) {
      // Always whole ticks, so that the same story gives the same picture at any frame rate.
      rest += dt
      while (rest >= tick) { move(); rest -= tick }
      show()
    },
    settle,
    find: (id) => known(id).m,
  }
}

function buildJoints(def: FigureDef, mood: MoodId, groups: Map<number, Group>): Joint[] {
  const parts = def.parts.some((p) => p.id === 'stand') ? def.parts : [{ id: 'stand', at: [0, 0] } satisfies Part, ...def.parts]
  const made = new Map<string, Joint>()
  let left = parts
  while (left.length) {
    const ready = left.filter((p) => isGround(p) || made.has(p.on ?? 'stand'))
    if (!ready.length) throw new Error(`rig ${def.id}: "${left[0]!.id}" is tied to "${left[0]!.on}", which does not exist`)
    for (const part of ready) {
      if (made.has(part.id)) throw new Error(`rig ${def.id}: two parts called "${part.id}"`)
      const parent = isGround(part) ? undefined : made.get(part.on ?? 'stand')
      made.set(part.id, jointOf(part, parent, groupFor(groups, (parent?.group.late ?? 0) + (part.late ?? 0), mood), def.calm))
    }
    left = left.filter((p) => !made.has(p.id))
  }
  // Parents first, otherwise in the order of the list, which is also the usual drawing order.
  return [...made.values()].sort((a, b) => depth(a) - depth(b) || parts.indexOf(a.part) - parts.indexOf(b.part))
}

const isGround = (part: Part): boolean => roleOf(part) === 'stand'
const depth = (j: Joint): number => (j.parent ? depth(j.parent) + 1 : 0)

function groupFor(groups: Map<number, Group>, late: number, mood: MoodId): Group {
  let g = groups.get(late)
  if (!g) groups.set(late, (g = { late, mood, look: null, act: undefined, blink: 1.6 + late * 3 }))
  return g
}

function jointOf(part: Part, parent: Joint | undefined, group: Group, calm = 1): Joint {
  const role = roleOf(part)
  const loose = part.loose ?? usualLoose(role)
  const slow = 1 + (calm - 1) * (1 - loose)
  const pace = (2 * Math.PI * (1.5 + 6.5 * (1 - loose) ** 1.3)) / slow
  const m: Matrix = [1, 0, 0, 1, 0, 0]
  return {
    part, role, parent, group, m, loose, slow,
    shown: part.art ? { part, piece: pieceFor(part, undefined), m: [1, 0, 0, 1, 0, 0] } : undefined,
    angle: spring(0), x: spring(0), y: spring(0), size: spring(1),
    sway: spring(0), most: part.hang ? 1.1 : 0.1 + 0.5 * loose,
    stiff: pace * pace, damp: 2 * Math.min(1, (0.66 - 0.44 * loose) * slow) * pace,
    mass: massOf(part), pulled: atRest(part),
    world: 0, above: 0, px: 0, py: 0, vx: 0, vy: 0,
    ground: isGround(part) ? { hops: [], x: 0, up: 0, squash: spring(0) } : undefined,
  }
}

const atRest = ({ long }: Part): number => (long ? long[1] / long[0] : 1)

const isPieces = (art: Part['art']): art is Record<string, Art> => !!art && !Array.isArray(art) && typeof (art as { d?: unknown }).d !== 'string'

/** All pieces of a part by name; the only piece of a simple part is called `''`. */
export function piecesOf(part: Part): Record<string, Art> {
  if (!part.art) return {}
  return isPieces(part.art) ? part.art : { '': part.art }
}

function pieceFor(part: Part, wish: string | undefined): string | undefined {
  if (!isPieces(part.art)) return part.art ? '' : undefined
  if (wish === '') return undefined
  const names = part.art
  if (wish !== undefined && names[wish]) return wish
  if (part.show !== undefined) return names[part.show] ? part.show : undefined
  return Object.keys(names)[0]
}

function massOf(part: Part): readonly [number, number] {
  const art = Object.values(piecesOf(part))[0]
  if (!art) return [0, -60]
  const box = boxOf(sheets(art).flatMap((s) => flatten(s.d, 12)))
  return [box.x + box.w / 2, box.y + box.h / 2]
}

/** Swinging gives in softly before a hat turns over. */
const turnOf = ({ angle, sway, most }: Joint): number => angle.at + most * Math.tanh(sway.at / most)

const spring = (at: number): Spring => ({ at, speed: 0, goal: at })
const clamp = (v: number, most: number) => Math.max(-most, Math.min(most, v))

function pull(s: Spring, stiff: number, damp: number): void {
  s.speed += ((s.goal - s.at) * stiff - s.speed * damp) * tick
  s.at += s.speed * tick
}
