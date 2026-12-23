// A small lit cloth for sheets and slides. The stage has its own, made of shaders.
import { softCopy, makeCanvas, type Canvas, type Ctx } from './canvas.ts'
import { lamps, veil, type Lamp } from './palette.ts'

/** Lamp light on linen, brightest at `heart` (0 to 1 across and down). */
export function paintCloth(ctx: Ctx, w: number, h: number, lamp: Lamp, heart: readonly [number, number] = [0.5, 0.4], weave = true): void {
  const [white, middle, rim, far] = lamps[lamp]
  const x = w * heart[0], y = h * heart[1], r = Math.hypot(w, h) * 0.72
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, white)
  g.addColorStop(0.2, white)
  g.addColorStop(0.5, middle)
  g.addColorStop(0.82, rim)
  g.addColorStop(1, far)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  if (!weave) return
  ctx.fillStyle = veil(far, 0.07)
  for (let i = 0; i < h; i += 3) ctx.fillRect(0, i, w, 1)
  for (let i = 0; i < w; i += 3) ctx.fillRect(i, 0, 1, h)
}

/** Presses a finished layer of hide against the cloth: the light goes through it, and its bright spots bleed a little. */
export function press(ctx: Ctx, layer: Canvas, alpha = 1): void {
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalAlpha = alpha
  ctx.globalCompositeOperation = 'multiply'
  ctx.drawImage(layer, 0, 0)
  ctx.restore()
}

/** Bright places bleed into dark ones. */
export function bloom(ctx: Ctx, canvas: Canvas, blur: number, strength: number): void {
  const copy = makeCanvas(canvas.width, canvas.height)
  copy.ctx.drawImage(canvas, 0, 0)
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalAlpha = strength
  ctx.globalCompositeOperation = 'screen'
  ctx.drawImage(softCopy(copy.canvas, blur), 0, 0, canvas.width, canvas.height)
  ctx.restore()
}
