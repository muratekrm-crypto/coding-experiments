import { Container, Graphics, Rectangle } from 'pixi.js'
import { sets } from '../../art/index.ts'
import { lath, tassel } from '../../art/sets/table.ts'
import type { Art, Dye } from '../../art/types.ts'
import { colours, hide, Label, type Motion } from '../engine/index.ts'
import type { Kit } from './kit.ts'

/** Something a customer may do when a string is finished. */
export interface MoveSign {
  /** `[back] 2` */
  sign: string
  /** `1 in 2`; left out if it is certain. */
  odds?: string
}

export interface BeadString {
  beads: number
  fallen: number
  /** Which of them are silent, from 0. */
  silent?: readonly number[]
  moves: readonly MoveSign[]
  /** The move at the end will not happen. */
  skipped?: boolean
}

export interface Haggle { strings: readonly BeadString[]; current: number }

// ---- where everything lies

const beadStep = 23
/** Free cord in every string: a bead that falls slides over it. */
const slack = 15
/** From the last bead to the middle of a tassel, without half the tassel. */
const beside = 5

export interface Place { x: number; size: number }
export interface BeadPlaces { beads: Place[][]; tassels: Place[]; hands: Place; width: number }

/**
 * One line, its middle at 0. The string that is being played has its full size as long as possible; what is over and what is
 * still to come draw closer together when room gets short. `tassels` are their full widths.
 */
export function layBeads({ strings, current }: Haggle, tassels: readonly number[], hands: number, room: number): BeadPlaces {
  const full = (i: number): number => strings[i]!.beads * beadStep + slack + beside + tassels[i]! + beside
  const own = strings.map((_, i) => full(i))
  const awake = own[current] ?? 0
  const over = own.reduce((sum, width, i) => (i < current ? sum + width : sum), 0) * 0.8
  const ahead = own.reduce((sum, width, i) => (i > current ? sum + width : sum), 0) + hands
  const least = 0.42
  const small = Math.max(least, Math.min(1, (room - awake) / (over + ahead)))
  const all = Math.min(1, room / (awake + (over + ahead) * small))
  const sizeOf = (i: number): number => all * (i === current ? 1 : i < current ? small * 0.8 : small)
  const width = (awake + (over + ahead) * small) * all

  let x = -width / 2
  const beads: Place[][] = []
  const plates: Place[] = []
  strings.forEach((string, i) => {
    const size = sizeOf(i)
    beads.push(Array.from({ length: string.beads }, (_, nth) => ({ x: x + (beadStep * (nth + 0.5) + (nth < string.fallen ? 0 : slack)) * size, size })))
    x += (string.beads * beadStep + slack + beside) * size
    plates.push({ x: x + (tassels[i]! / 2) * size, size })
    x += (tassels[i]! + beside) * size
  })
  const size = sizeOf(strings.length)
  return { beads, tassels: plates, hands: { x: x + (hands / 2) * size, size }, width }
}

// ---- the picture

export interface BeadsOptions {
  /** The widest the line may get. */
  room?: number
  /** A bead has just hit the others. */
  click?(bead: { last: boolean; silent: boolean }): void
}

export interface Beads {
  /** 0, 0 is the middle of the line. */
  readonly view: Container
  set(state: Haggle): void
  /** Beads that have fallen in the new state fall one after the other; whatever else is new finds its place meanwhile. */
  to(state: Haggle, options?: { ms?: number }): Motion
  /** How many beads the trick under the mouse would take; 0 when nobody asks. */
  forecast(count: number): void
}

interface Bead extends Container { kind: string; awake: boolean }
interface Tassel extends Container { full: number; text: string }

const handsWidth = 46

export function createBeads({ motion, input, random }: Kit, { room = 880, click }: BeadsOptions = {}): Beads {
  const view = new Container()
  const board = view.addChild(new Container())
  const cord = view.addChild(new Graphics())
  const line = view.addChild(new Container())
  const hands = view.addChild(new Container({ children: [hide(tasselOf(handsWidth, 'copper')), new Label('[shake]', 'strong', { size: 24, anchor: [0.5, 0.5] })] }))
  let boardWidth = 0
  let state: Haggle = { strings: [], current: 0 }
  let beads: Bead[][] = []
  let tassels: Tassel[] = []
  let asked = 0
  let time = random() * 10

  input.add(view, { name: 'beads', area: new Rectangle(-room / 2, -20, room, 40), note: () => ({ title: 'The beads', text: describe(state) }) })

  /** Beads of the string that is being played have the lamp right behind them. */
  function dress(bead: Bead, kind: string, awake: boolean): void {
    if (bead.kind === kind && bead.awake === awake) return
    Object.assign(bead, { kind, awake })
    for (const old of bead.removeChildren()) old.destroy({ children: true })
    bead.addChild(hide(sets[kind]!.art, awake && kind !== 'worrybead-fallen'))
  }

  const kindOf = (string: BeadString, nth: number): string => (nth < string.fallen ? 'worrybead-fallen' : string.silent?.includes(nth) ? 'worrybead-silent' : 'worrybead')

  /** Takes away what is no longer there and brings what is new; new pieces are small, so that they can grow. */
  function gather(next: Haggle): void {
    while (beads.length > next.strings.length) {
      for (const bead of beads.pop()!) bead.destroy({ children: true })
      tassels.pop()!.destroy({ children: true })
    }
    next.strings.forEach((string, i) => {
      const row = (beads[i] ??= [])
      while (row.length > string.beads) row.pop()!.destroy({ children: true })
      while (row.length < string.beads) row.push(line.addChild(Object.assign(new Container({ scale: 0.1 }), { kind: '', awake: false })))
      const text = tasselText(string)
      if (tassels[i]?.text !== text) {
        tassels[i]?.destroy({ children: true })
        tassels[i] = line.addChild(tasselWith(text, string))
      }
    })
  }

  const places = (next: Haggle): BeadPlaces => layBeads(next, tassels.map(({ full }) => full), handsWidth, room - 60)

  function drawBoard(width: number): void {
    const wanted = Math.ceil((width + 60) / 40) * 40
    if (wanted === boardWidth) return
    boardWidth = wanted
    for (const old of board.removeChildren()) old.destroy({ children: true })
    board.addChild(hide(lath(wanted)))
    const half = wanted / 2 - 20
    cord.clear().moveTo(-half, 0).lineTo(half, 0).stroke({ width: 5.5, color: colours.ink }).moveTo(-half, 0).lineTo(half, 0).stroke({ width: 2.2, color: '#d9a066' })
  }

  /** Strings that wait their turn are half asleep; what is over is dark. */
  function wake(next: Haggle): void {
    beads.forEach((row, i) => row.forEach((bead) => { bead.tint = i === next.current ? 0xffffff : i < next.current ? 0x9a8a98 : 0xc4aeb4 }))
    tassels.forEach((piece, i) => { piece.tint = i === next.current ? 0xffffff : i < next.current ? 0x7a6a78 : 0xcdbcc0 })
  }

  function put(next: Haggle): void {
    state = next
    asked = 0
    gather(next)
    const { beads: rows, tassels: plates, hands: end, width } = places(next)
    drawBoard(width)
    rows.forEach((row, i) => row.forEach((place, nth) => {
      const bead = beads[i]![nth]!
      dress(bead, kindOf(next.strings[i]!, nth), i === next.current)
      stand(bead, place)
    }))
    plates.forEach((place, i) => stand(tassels[i]!, place))
    stand(hands, end)
    wake(next)
  }

  function become(next: Haggle, ms: number): Motion {
    const before = state
    state = next
    asked = 0
    gather(next)
    const { beads: rows, tassels: plates, hands: end, width } = places(next)
    drawBoard(Math.max(width, boardWidth - 60))
    let falls = 0
    const moves: (() => Motion)[] = []
    rows.forEach((row, i) => {
      const string = next.strings[i]!
      row.forEach((place, nth) => {
        const bead = beads[i]![nth]!
        const falling = nth < string.fallen && nth >= (before.strings[i]?.fallen ?? 0)
        if (!falling) {
          dress(bead, kindOf(string, nth), i === next.current)
          moves.push(() => glide(bead, place, 200))
          return
        }
        const silent = Boolean(string.silent?.includes(nth))
        if (!bead.kind) dress(bead, silent ? 'worrybead-silent' : 'worrybead', true)
        const wait = ms * falls++
        moves.push(() => fall(bead, place, wait, ms, () => {
          dress(bead, 'worrybead-fallen', false)
          click?.({ last: nth === string.beads - 1, silent })
        }))
      })
    })
    plates.forEach((place, i) => moves.push(() => glide(tassels[i]!, place, 200)))
    moves.push(() => glide(hands, end, 200))
    return motion.sequence(() => motion.parallel(...moves), () => {
      if (state !== next) return
      drawBoard(width)
      wake(next)
    })
  }

  /** A bead goes along with its string first; when its turn has come, it slides over the free cord. */
  const fall = (bead: Bead, place: Place, wait: number, ms: number, landed: () => void): Motion => motion.parallel(
    ...(wait ? [glide(bead, { ...place, x: place.x + slack * place.size }, Math.min(200, wait))] : []),
    motion.sequence(() => motion.wait(wait), () => glide(bead, place, ms, 'in'), landed),
  )

  const glide = (piece: Container, { x, size }: Place, ms: number, easing: 'out' | 'in' = 'out'): Motion =>
    motion.parallel(motion.to(piece, { x }, ms, easing), motion.to(piece.scale, { x: size, y: size }, ms))

  motion.each((ms) => {
    time += ms / 1000
    let left = asked
    state.strings.forEach((string, i) => {
      if (i < state.current) return
      const waiting = string.beads - string.fallen
      const taken = Math.min(left, waiting)
      left -= taken
      beads[i]?.forEach((bead, nth) => {
        const trembles = nth >= string.fallen && nth < string.fallen + taken
        bead.y = trembles ? Math.sin(time * 34 + nth * 2) * 2.4 - 1.5 : 0
      })
      const piece = tassels[i]
      if (piece) piece.rotation = taken > 0 && taken === waiting ? Math.sin(time * 17) * 0.09 : 0
    })
  })

  return {
    view,
    set: put,
    to: (next, { ms = 120 } = {}) => become(next, ms),
    forecast: (count) => { asked = count },
  }
}

const stand = (piece: Container, { x, size }: Place): void => {
  piece.x = x
  piece.scale.set(size)
}

function tasselText({ moves, skipped }: BeadString): string {
  if (skipped) return '[skip]'
  if (!moves.length) return '[stay]'
  return moves.length > 2 ? '[question]' : moves.map(({ sign }) => sign).join(' / ')
}

/** Madder leads to the door, turquoise to the counter, violet is anything else. */
function dyeOf({ moves, skipped }: BeadString): Dye {
  if (skipped || moves.length !== 1) return 'violet'
  const { sign } = moves[0]!
  return /\[(back|door)\]/.test(sign) ? 'madder' : /\[(closer|home)\]/.test(sign) ? 'turquoise' : 'violet'
}

function tasselWith(text: string, string: BeadString): Tassel {
  const words = new Label(text, 'strong', { size: 20, anchor: [0.5, 0.5] })
  const full = Math.ceil((words.textWidth + 18) / 6) * 6
  return Object.assign(new Container({ children: [hide(tasselOf(full, dyeOf(string))), words], scale: 0.1 }), { full, text })
}

const known = new Map<string, Art>()

function tasselOf(width: number, dye: Dye): Art {
  const key = `${width} ${String(dye)}`
  const art = known.get(key) ?? tassel(width, dye)
  known.set(key, art)
  return art
}

function describe({ strings, current }: Haggle): string {
  const string = strings[current]
  if (!string) return 'The talking is over.'
  const left = string.beads - string.fallen
  const later = strings.length - current - 1
  const ends = string.skipped || !string.moves.length ? 'nothing happens' : `they do this: ${string.moves.map(({ sign, odds }) => (odds ? `${sign} (${odds})` : sign)).join(' or ')}`
  return `Every trick takes one. After ${left === 1 ? 'one more' : `${left} more`} ${ends}.\n${later ? `${later === 1 ? 'One more string' : `${later} more strings`} after this one, then you shake hands.` : 'This is the last string. Then you shake hands.'}`
}
