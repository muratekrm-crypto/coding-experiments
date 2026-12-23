import { boxOfArt } from '../../art/hide.ts'
import { piecesOf, type Rig } from '../../art/rig.ts'
import type { Point } from './kit.ts'

export interface Rect { x: number; y: number; width: number; height: number }

/**
 * Somebody on the stage, as far as others must know them: the face, nose and moustache included, which must stay in sight;
 * the whole of them, with hat and luggage, in one box and piece by piece; where the words come from; where they look.
 */
export interface Face { box: Rect; body: Rect; pieces: readonly Rect[]; mouth: Point; facing: 1 | -1 }

/** A puppet of the theatre is one of these. */
export interface Figure { rig: Pick<Rig, 'shown'>; x: number; y: number; size: number; facing: 1 | -1 }

/** Finds the face of a figure as it stands now: the head and what belongs to it, without hats, hair and earrings. */
export function faceOf({ rig, x, y, size, facing }: Figure): Face {
  const face: Point[] = [], body: Point[] = [], pieces: Rect[] = []
  let mouth: Point | undefined
  for (const { part, piece, m: [a, b, c, d, e, f] } of rig.shown) {
    const art = piece === undefined ? undefined : piecesOf(part)[piece]
    if (!art) continue
    const box = boxOfArt(art)
    const at = (px: number, py: number): Point => ({ x: x + facing * size * (a * px + c * py + e), y: y + size * (b * px + d * py + f) })
    const corners = [at(box.x, box.y), at(box.x + box.w, box.y), at(box.x, box.y + box.h), at(box.x + box.w, box.y + box.h)]
    body.push(...corners)
    pieces.push(around(corners))
    const role = part.role ?? part.id
    if ((part.id === 'head' || part.on === 'head') && !part.hang && role !== 'hat' && role !== 'hair') face.push(...corners)
    if (part.id === 'jaw') mouth = at(box.x + box.w * 0.9, box.y + box.h * 0.35)
  }
  const box = around(face.length ? face : body)
  return { box, body: around(body), pieces, mouth: mouth ?? { x: box.x + (facing > 0 ? box.width : 0), y: box.y + box.height * 0.7 }, facing }
}

function around(points: readonly Point[]): Rect {
  const xs = points.map((point) => point.x), ys = points.map((point) => point.y)
  const x = Math.min(...xs), y = Math.min(...ys)
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
}

/** Where something can hang at a face. */
export type Place = 'front' | 'frontHigh' | 'frontLow' | 'aboveFront' | 'above' | 'aboveBehind' | 'behind' | 'behindHigh' | 'behindLow' | 'past'

type Size = Pick<Rect, 'width' | 'height'>

const gap = 14
const stage: Rect = { x: 6, y: 4, width: 1268, height: 436 }

export function boxAt({ box, body, mouth, facing }: Face, { width, height }: Size, place: Place, shift = 0): Rect {
  const middle = box.x + box.width / 2
  /** The middle of the thing if it starts right in front of the face (1) or right behind it (−1). */
  const beside = (side: 1 | -1): number => middle + facing * side * (box.width / 2 + gap + width / 2)
  const above = body.y - gap / 2 - height / 2
  const at: Record<Place, readonly [number, number]> = {
    front: [beside(1), mouth.y],
    frontHigh: [beside(1), box.y + height * 0.3],
    frontLow: [beside(1), box.y + box.height + height * 0.6],
    aboveFront: [middle + facing * width * 0.45, above],
    above: [middle, above],
    aboveBehind: [middle - facing * width * 0.5, above],
    behind: [beside(-1), box.y + box.height * 0.55],
    behindHigh: [beside(-1), box.y + height * 0.2],
    behindLow: [beside(-1), box.y + box.height + height * 0.55],
    // Behind the whole of them, at the height of the neck.
    past: [facing > 0 ? body.x - width / 2 : body.x + body.width + width / 2, box.y + box.height],
  }
  const [x, y] = at[place]
  return {
    x: Math.max(stage.x, Math.min(stage.x + stage.width - width, x - width / 2)),
    y: Math.max(stage.y, Math.min(stage.y + stage.height - height, y + shift - height / 2)),
    width, height,
  }
}

export const overlap = (a: Rect, b: Rect): number =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))

/** Things on the stage, and what it costs to cover one of them completely. */
export interface Obstacle { rects: readonly Rect[]; cost: number }

/** For faces, the price and whatever else must stay in sight. */
export const never = 1000

/** A place, and how far up or down from it. */
export interface Spot { place: Place; shift: number }

const shifts = [0, 26, -26, 52, 78]

/**
 * The place where a thing does the least harm. The first places are the best ones, all else being equal,
 * and a thing stays where it was (`last`) until somewhere else is clearly better.
 */
export function findPlace(face: Face, size: Size, places: readonly Place[], obstacles: readonly Obstacle[], last?: Spot): { spot: Spot; box: Rect } {
  const area = size.width * size.height
  let best: { spot: Spot; box: Rect } | undefined, least = Infinity
  places.forEach((place, rank) => shifts.forEach((shift, step) => {
    const box = boxAt(face, size, place, shift)
    let cost = rank * 0.12 + step * 0.05 + (overlap(box, face.box) / area) * never
    for (const { rects, cost: each } of obstacles) for (const rect of rects) cost += (overlap(box, rect) / area) * each
    if (last?.place === place && last.shift === shift) cost -= 0.2
    if (cost < least) [best, least] = [{ spot: { place, shift }, box }, cost]
  }))
  return best!
}
