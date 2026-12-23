// Puppets: helpers to describe them, and the painter that puts a rig on a 2D canvas.
import type { Ctx } from './canvas.ts'
import { dawning } from './dawn.ts'
import { painted, type Look } from './hide.ts'
import { boxOf, flatten, oval } from './path.ts'
import { piecesOf, type Rig, type Shown } from './rig.ts'
import type { Dye, Part, Sheet } from './types.ts'

export interface Eye {
  /** Outline of the opening, around 0,0; the head gets the same path as a cut (see `eyeCut`). */
  shape: string
  /** Where the middle of the eye sits on the head. */
  at: readonly [number, number]
  /** Dye of the lids: skin, or paint. */
  lid: Dye
  /** Radius of the pupil. */
  pupil?: number
  /** Coloured ring around the pupil. */
  iris?: Dye
  on?: string
  /** For a second pair of eyes: `2` makes `lid2`, `pupil2` … */
  mark?: string
}

/**
 * The works behind an eye: white, pupil and two lids slide behind an opening in the head, like in a real puppet.
 * Put these parts before the head in the list, and `eyeCut(eye)` into its `cuts`.
 */
export function eyeParts(eye: Eye): Part[] {
  const { shape, at, lid, pupil = 9, iris, on = 'head', mark = '' } = eye
  const box = boxOf(flatten(shape))
  const plain = { ink: 0, edge: 0 }
  const disc: Sheet[] = [
    { d: oval(0, 0, pupil), dye: 'ink', ink: iris ? 3 : 1, edge: 0, ...(!iris && { holes: [glint(pupil)] }) },
    ...(iris ? [{ d: oval(0, 0, pupil * 0.99), dye: iris, ink: 2.4, edge: 0.6 }, { d: oval(0, 0, pupil * 0.56), dye: 'ink' as const, ...plain, holes: [glint(pupil)] }] : []),
  ]
  // The lids are the opening itself, a little larger: when they are drawn back, nothing sticks out of the forehead.
  const lidded = (edge: number) => grown(shape, box.x + box.w / 2, edge, 1 + 10 / box.w, 1 + 7 / box.h)
  const upper = lidded(box.y + box.h), lower = lidded(box.y)
  const crease = `M${box.x},${box.y + box.h * 0.34}Q${box.x + box.w / 2},${box.y + box.h * 0.6} ${box.x + box.w},${box.y + box.h * 0.32}`
  return [
    { id: `white${mark}`, on, at, art: { d: grown(shape, box.x + box.w / 2, box.y + box.h / 2, 1.1, 1.1), dye: ['#ffffff', '#fff6e2'], ...plain } },
    { id: `pupil${mark}`, on, at, art: disc, travel: [box.w * 0.27, box.h * 0.22], loose: 0 },
    { id: `under${mark}`, on, at, art: { d: lower, dye: lid, ink: 3 }, travel: [0, box.h + 2], loose: 0 },
    { id: `lid${mark}`, on, at, art: { d: upper, dye: lid, ink: 4, lines: [{ d: crease, w: 1.6 }] }, travel: [0, -(box.h + 1)], loose: 0 },
  ]
}

/** The outline stretched away from a fixed point. */
function grown(d: string, x: number, y: number, sx: number, sy: number): string {
  return flatten(d, 1.5).map(({ pts }) => `M${pts.map(([px, py]) => `${(x + (px - x) * sx).toFixed(2)},${(y + (py - y) * sy).toFixed(2)}`).join('L')}Z`).join('')
}

const glint = (pupil: number) => ({ x: pupil * 0.34, y: -pupil * 0.36, r: pupil * 0.27 })

/** The opening for `eyeParts` in the space of the head. */
export function eyeCut(eye: Eye): string {
  const [x, y] = eye.at
  return flatten(eye.shape, 1.5).map(({ pts }) => `M${pts.map(([px, py]) => `${(px + x).toFixed(2)},${(py + y).toFixed(2)}`).join('L')}Z`).join('')
}

/** Draws every shown part at the current transform (feet at 0,0, one unit per stage pixel). */
export function drawFigure(ctx: Ctx, rig: Rig, scale: number, look: Look & { light?: number } = {}, skip?: ReadonlySet<string>): void {
  for (const shown of rig.shown) if (!skip?.has(shown.part.id)) drawPart(ctx, shown, scale, look)
}

/** `light` from 0 to 1 is for a figure that is on its way from black to colour. */
export function drawPart(ctx: Ctx, { part, piece, m }: Shown, scale: number, look: Look & { light?: number } = {}): void {
  if (piece === undefined) return
  const art = piecesOf(part)[piece]!
  const picture = look.light === undefined ? painted(art, scale, look, part.pin) : dawning(art, scale, look.light, part.pin)
  ctx.save()
  ctx.transform(...m)
  ctx.drawImage(picture.canvas, picture.x, picture.y, picture.w, picture.h)
  ctx.restore()
}
