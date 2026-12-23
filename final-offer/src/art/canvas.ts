// Canvases for page and worker alike.

export type Canvas = OffscreenCanvas | HTMLCanvasElement
export type Ctx = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D

export function makeCanvas(w: number, h: number): { canvas: Canvas; ctx: Ctx } {
  const wide = Math.max(1, Math.ceil(w)), high = Math.max(1, Math.ceil(h))
  let canvas: Canvas
  if (typeof OffscreenCanvas === 'undefined') {
    canvas = document.createElement('canvas')
    canvas.width = wide
    canvas.height = high
  } else canvas = new OffscreenCanvas(wide, high)
  const ctx = canvas.getContext('2d') as Ctx | null
  if (!ctx) throw new Error('art: no 2D canvas')
  return { canvas, ctx }
}

/** A soft copy: shrunk and stretched again, because Safari has no canvas filters. */
export function softCopy(source: Canvas, blur: number): Canvas {
  let from = source
  for (let size = blur; size > 1.5; size /= 2) {
    const { canvas, ctx } = makeCanvas(from.width / 2, from.height / 2)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(from, 0, 0, canvas.width, canvas.height)
    from = canvas
  }
  while (from.width < source.width) {
    const { canvas, ctx } = makeCanvas(Math.min(source.width, from.width * 2), Math.min(source.height, from.height * 2))
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(from, 0, 0, canvas.width, canvas.height)
    from = canvas
  }
  return from
}
