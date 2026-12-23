import { Texture } from 'pixi.js'

/** Node has no canvas. Nothing is drawn here; the cards only have to lie in the right places. */
class NoCanvas {
  width: number
  height: number
  constructor(width: number, height: number) {
    this.width = width
    this.height = height
  }

  getContext(): object {
    const answers: Record<PropertyKey, unknown> = { measureText: (text: string) => ({ width: text.length * 50 }) }
    return new Proxy({}, { get: (_, key) => answers[key] ?? (() => undefined), set: () => true })
  }
}
Object.assign(globalThis, { OffscreenCanvas: NoCanvas, Path2D: class {} })

/** What `cards/paint.ts` exports, without paint: `vi.mock('…/cards/paint.ts', () => import('./hand-paint.ts'))`. */
export const handUnit = 132 / 240
export const haloMargin = 40
export const magnified = { hand: 1.25, close: 2.2 }

const picture = (): Texture => Texture.WHITE
const tied = (): object => ({ texture: Texture.WHITE, at: { x: 0, y: 0 }, scale: 1 })

export class Workshop {
  sharpness = 1
  card = picture
  back = picture
  slide = picture
  halo = picture
  puff = picture
  chalk = picture
  badge = tied
  ribbon = tied
  prepare(): Iterable<void> { return [] }
  release(): void {}
}
