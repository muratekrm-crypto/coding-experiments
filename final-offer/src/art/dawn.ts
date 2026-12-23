// How light gets into a figure that never had any: through one hole, along the seams, then field by field.
import { sheets } from './art.ts'
import { makeCanvas, type Canvas } from './canvas.ts'
import { painted, type Painted } from './hide.ts'
import { boxOf, flatten } from './path.ts'
import type { Art, Wave } from './types.ts'

/** `version` goes up whenever it is painted again: only then does a texture have to be sent. */
export interface Dawning extends Painted { version: number }
interface Work { picture: Dawning; mask: Canvas; come: string }
const works = new WeakMap<object, Map<string, Work>>()

/** What has no waves of its own is lit in the middle of it all. */
const usual: Wave[] = [{ from: [0, 0], at: 0.5, until: 0.62 }]

/**
 * The picture of a piece at a light from 0 (solid black) to 1 (as `painted`). In between it is always the same canvas,
 * painted again whenever the light has come further in it.
 */
export function dawning(art: Art, scale: number, light: number, pin = false): Dawning {
  if (light <= 0) return { ...painted(art, scale, { dark: true }, pin), version: 0 }
  if (light >= 1) return { ...painted(art, scale, {}, pin), version: 0 }
  const work = workFor(art, scale, pin)
  const { picture, mask } = work
  const own = sheets(art).flatMap((s) => s.dawn ?? [])
  const waves = own.length ? own : usual
  const come = waves.map((w) => shareOf(w, light)).join()
  if (work.come === come) return picture
  work.come = come
  picture.version++
  const { canvas } = picture
  const ctx = canvas.getContext('2d')!
  ctx.globalCompositeOperation = 'copy'
  ctx.drawImage(painted(art, scale, { dark: true }, pin).canvas, 0, 0)
  for (const holes of [true, false]) {
    if (!cover(work, waves.filter((w) => !!w.holes === holes), scale, light)) continue
    ctx.globalCompositeOperation = 'destination-out'
    ctx.drawImage(mask, 0, 0)
    const m = mask.getContext('2d')!
    m.globalCompositeOperation = 'source-in'
    m.drawImage(painted(art, scale, holes ? { dark: true, pierced: true } : {}, pin).canvas, 0, 0)
    ctx.globalCompositeOperation = 'lighter'
    ctx.drawImage(mask, 0, 0)
  }
  return picture
}

function workFor(art: Art, scale: number, pin: boolean): Work {
  let known = works.get(art)
  if (!known) works.set(art, (known = new Map()))
  const key = `${scale}${pin}`
  let work = known.get(key)
  if (!work) {
    const { canvas, ...place } = painted(art, scale, { dark: true }, pin)
    const blank = () => makeCanvas(canvas.width, canvas.height).canvas
    known.set(key, (work = { picture: { ...place, canvas: blank(), version: 0 }, mask: blank(), come: '' }))
  }
  return work
}

/** How much of its way a wave has behind it. */
const shareOf = ({ at, until }: Wave, light: number): number => Math.max(0, Math.min(1, (light - at) / (until - at)))

/** Paints how far the waves have come; false if none has begun. */
function cover({ picture, mask }: Work, waves: Wave[], scale: number, light: number): boolean {
  const ctx = mask.getContext('2d')!
  ctx.globalCompositeOperation = 'source-over'
  ctx.clearRect(0, 0, mask.width, mask.height)
  const begun = waves.filter((w) => shareOf(w, light) > 0)
  ctx.save()
  ctx.scale(scale, scale)
  ctx.translate(-picture.x, -picture.y)
  for (const wave of begun) {
    const { d, from: [x, y], soft = 14 } = wave
    const box = d ? boxOf(flatten(d, 6)) : picture
    const far = Math.hypot(Math.max(x - box.x, box.x + box.w - x), Math.max(y - box.y, box.y + box.h - y))
    const reach = shareOf(wave, light) * (far + soft)
    const g = ctx.createRadialGradient(x, y, Math.max(0, reach - soft), x, y, Math.max(0.1, reach))
    g.addColorStop(0, '#000')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fill(new Path2D(d ?? `M${box.x},${box.y}h${box.w}v${box.h}h${-box.w}Z`))
  }
  ctx.restore()
  return begun.length > 0
}
