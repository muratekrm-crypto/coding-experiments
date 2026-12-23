// The focus pull: how near something is to the cloth. Everything that comes and goes in this game does it this way.
import { Filter, UniformGroup, type Container } from 'pixi.js'
import type { Motion, Motions } from '../engine/index.ts'
import { program } from './light.ts'
import { focusSource } from './shaders.ts'

export interface FocusLook {
  /** Colour of the shadow, 0 to 1. */
  shade?: readonly [number, number, number]
  /** Blur in stage pixels when it is as far away as it gets. */
  blur?: number
  /** How solid the shadow is when it is far away. */
  faint?: number
}

/** One pass over a picture that is drawn smaller the softer it is, so that a dozen of them cost less than one sharp puppet. */
export class FocusFilter extends Filter {
  readonly #look: Required<FocusLook>
  readonly #soft: UniformGroup
  #presence = 1
  #ghost = 0
  #sharpness = 1

  constructor({ shade = [0.24, 0.13, 0.27], blur = 24, faint = 0.4 }: FocusLook = {}) {
    const soft = new UniformGroup({ uSoft: { value: new Float32Array(4), type: 'vec4<f32>' }, uShade: { value: new Float32Array(shade), type: 'vec3<f32>' } })
    super({ glProgram: program('focus', focusSource), resources: { soft }, resolution: 'inherit' })
    this.#soft = soft
    this.#look = { shade, blur, faint }
    this.#aim()
  }

  /** 0 is far from the cloth, 1 is pressed against it. */
  get presence(): number { return this.#presence }
  set presence(presence: number) {
    if (presence === this.#presence) return
    this.#presence = presence
    this.#aim()
  }

  /** Nothing left but ink and holes, from 0 to 1. */
  set ghost(ghost: number) {
    this.#ghost = ghost
    this.#aim()
  }

  /** Device pixels for one stage pixel. */
  set sharpness(sharpness: number) {
    if (sharpness === this.#sharpness) return
    this.#sharpness = sharpness
    this.#aim()
  }

  #aim(): void {
    const away = Math.min(1, Math.max(0, 1 - this.#presence))
    const blur = this.#look.blur * away ** 1.45
    const grey = away * away * (3 - 2 * away)
    this.enabled = away > 0.004 || this.#ghost > 0
    // Steps, or the size of the picture would change with every frame.
    const fine = blur < 1.6 ? 1 : blur < 4 ? 0.66 : blur < 10 ? 0.4 : 0.25
    this.resolution = Math.max(0.2, this.#sharpness * fine)
    this.padding = Math.ceil(blur * this.#sharpness) + 2
    const values = this.#soft.uniforms.uSoft as Float32Array
    values.set([blur * this.#sharpness, Math.min(1, grey * 1.25), 1 - (1 - this.#look.faint) * grey, this.#ghost])
    this.#soft.update()
  }
}

export interface FocusPull extends FocusLook {
  sharpness: number
  /** From where to where; 0 to 1 by default. */
  from?: number
  to?: number
  ms?: number
  /** How much larger it is when it is far away. */
  near?: number
}

/** Brings any picture to the cloth, or takes it away: cards, signs, menus. The view grows around its own 0,0. */
export function focusPull(motion: Motions, view: Container, { sharpness, from = 0, to = 1, ms = 320, near = 0.7, ...look }: FocusPull): Motion {
  const filter = new FocusFilter(look)
  filter.sharpness = sharpness
  const before = view.filters
  const size = { x: view.scale.x, y: view.scale.y }
  view.filters = [...(before ?? []), filter]
  return motion.sequence(
    () => motion.tween(ms, (t) => {
      const presence = from + (to - from) * t
      const grown = 1 + near * (1 - presence) ** 1.6
      filter.presence = Math.min(1, presence)
      view.scale.set(size.x * grown, size.y * grown)
    }, to > from ? 'bump' : 'in'),
    () => {
      if (to < 1 || view.destroyed) return
      view.filters = before as never
      filter.destroy()
    },
  )
}
