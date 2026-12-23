// Cut signs: small shapes in one colour that stand between words. `signs.ts` has the shapes.
import { sheets } from './art.ts'
import { makeCanvas, type Canvas } from './canvas.ts'
import { ink } from './palette.ts'
import { boxOf, flatten, joinBoxes, type Box } from './path.ts'
import type { SignDef } from './types.ts'

/** Signs are drawn on a field 64 units high and at most 84 wide, with the middle of the line at y 0. */
export const signHeight = 64

const boxes = new WeakMap<SignDef, Box>()

/** What the sign covers of its field. */
export function boxOfSign(def: SignDef): Box {
  let box = boxes.get(def)
  if (!box) boxes.set(def, (box = joinBoxes(sheets(def.art).map(({ d }) => boxOf(flatten(d))))))
  return box
}

export interface SignLook {
  fill: string
  /** Width of the ink line around it, in the same pixels as `size`; half of it lies under the sign, as with words. */
  outline?: number
  /** Device pixels per pixel. */
  scale?: number
}

/** A sign in one colour, its field `size` pixels high. The middle of the canvas is the middle of the sign across and of the line down. */
export function drawSign(def: SignDef, size: number, { fill, outline = 0, scale = 1 }: SignLook): Canvas {
  const box = boxOfSign(def)
  const unit = (size / signHeight) * scale
  // Even numbers of pixels, so that the middle falls between two of them.
  const side = (length: number) => 2 * Math.ceil((length * unit + outline * scale) / 2 + 1)
  const { canvas, ctx } = makeCanvas(side(box.w), side(signHeight + 6))
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.scale(unit, unit)
  ctx.translate(-box.x - box.w / 2, 0)
  const pieces = sheets(def.art).map(({ d }) => new Path2D(d))
  if (outline) {
    ctx.strokeStyle = ink
    ctx.lineWidth = (outline * scale) / unit
    ctx.lineJoin = 'round'
    for (const piece of pieces) ctx.stroke(piece)
  }
  ctx.fillStyle = fill
  for (const piece of pieces) ctx.fill(piece, 'evenodd')
  return canvas
}
