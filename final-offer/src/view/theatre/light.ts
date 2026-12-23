// The lamp behind the cloth. One filter takes everything that is made of hide as one picture and lets the light through it.
import { defaultFilterVert, Filter, GlProgram, Matrix, Sprite, Texture, TexturePool, UniformGroup, type FilterSystem, type RenderSurface } from 'pixi.js'
import { beamSource, blurSource, brightSource, showSource } from './shaders.ts'

export type Rgb = readonly [number, number, number]
type Vec = Float32Array

/** What the lamp and the cloth do right now. Everything here may change every frame. */
export interface Look {
  lamp: { x: number; y: number; reach: number; strength: number }
  street: { x: number; y: number; reach: number; strength: number }
  /** A small lamp over the counter, so that a shopkeeper has a face on dark days. It falls on hide only. */
  counter: { x: number; y: number; reach: number; strength: number }
  /** Heart, middle, rim and far rim of the cloth. */
  day: [Rgb, Rgb, Rgb, Rgb]
  outside: Rgb
  ring: { x: number; y: number; radius: number; strength: number }
  glow: number
  beams: number
  vignette: number
  time: number
  alpha: number
  /** Device pixels for one stage pixel. */
  sharpness: number
}

/** Below this line there is no cloth. The edge of the stage hides the seam. */
const houseLine = 462

const vec = (length: 2 | 3 | 4) => ({ value: new Float32Array(length), type: `vec${length}<f32>` as const })

/** Stage pixels need all the digits they can get. */
export const program = (name: string, fragment: string): GlProgram => GlProgram.from({ vertex: defaultFilterVert, fragment, name, preferredFragmentPrecision: 'highp' })

function pass(name: string, fragment: string, resources: Record<string, unknown>): Filter {
  const filter = new Filter({ glProgram: program(name, fragment), resources })
  filter.blendMode = 'none'
  return filter
}

/** The small pictures hold a quarter of the stage's pixels each way: light has no edges. */
const small = 0.25

export class LampFilter extends Filter {
  readonly #lamp: UniformGroup
  readonly #show: UniformGroup
  readonly #way: UniformGroup
  readonly #bright: Filter
  readonly #blur: Filter
  readonly #beam: Filter
  /** Tells where the pixels of the stage are on the screen. Must hang at 0,0 of the picture that is lit. */
  readonly probe = new Sprite({ texture: Texture.WHITE, renderable: false })
  look: Look

  constructor(look: Look) {
    const lamp = new UniformGroup({
      uToStage: { value: new Matrix(), type: 'mat3x3<f32>' }, uFromStage: vec(4),
      uLamp: vec(4), uStreet: vec(4), uHeart: vec(3), uMiddle: vec(3), uRim: vec(3), uFar: vec(3), uOutside: vec(3), uRing: vec(4), uHouse: { value: houseLine, type: 'f32' },
    })
    const show = new UniformGroup({ uSmall: vec(4), uWeave: vec(4), uBleed: vec(4), uHall: vec(3), uCounter: vec(4) })
    super({
      glProgram: program('lamp-show', showSource),
      resources: { lamp, show, uGlow: Texture.EMPTY.source, uBeams: Texture.EMPTY.source },
      resolution: 'inherit',
    })
    const way = new UniformGroup({ uWay: vec(2) })
    this.#lamp = lamp
    this.#show = show
    this.#way = way
    this.#bright = pass('lamp-bright', brightSource, { lamp })
    this.#blur = pass('lamp-blur', blurSource, { way })
    this.#beam = pass('lamp-beam', beamSource, { lamp })
    this.look = look
  }

  override apply(system: FilterSystem, input: Texture, output: RenderSurface, clear: boolean): void {
    this.#aim(system)
    const { width, height } = input.frame
    const temporary = () => TexturePool.getOptimalTexture({ width, height, resolution: input.source.resolution * small / Math.max(0.5, this.look.sharpness) })
    const [a, b, c] = [temporary(), temporary(), temporary()]
    system.applyFilter(this.#bright, input, a, true)
    this.#blurred(system, a, b, 1)
    system.applyFilter(this.#beam, a, c, true)
    this.#blurred(system, a, b, 1.9)

    const show = this.#show.uniforms
    set(show.uSmall, input.source.width / a.source.width, input.source.height / a.source.height, (width * small - 1) / (a.source.width * small), (height * small - 1) / (a.source.height * small))
    this.resources.uGlow = a.source
    this.resources.uBeams = c.source
    system.applyFilter(this, input, output, clear)
    for (const texture of [a, b, c]) TexturePool.returnTexture(texture)
  }

  #blurred(system: FilterSystem, picture: Texture, spare: Texture, wide: number): void {
    const uniforms = this.#way.uniforms
    set(uniforms.uWay, wide / picture.source.resolution, 0)
    this.#way.update()
    system.applyFilter(this.#blur, picture, spare, true)
    set(uniforms.uWay, 0, wide / picture.source.resolution)
    this.#way.update()
    system.applyFilter(this.#blur, spare, picture, true)
  }

  #aim(system: FilterSystem): void {
    const { lamp, street, counter, day, outside, ring, glow, beams, vignette, time, alpha, sharpness } = this.look
    const uniforms = this.#lamp.uniforms
    const { a, b, c, d } = system.calculateSpriteMatrix(uniforms.uToStage as Matrix, this.probe)
    const size = a * d - b * c
    set(uniforms.uFromStage, d / size, -b / size, -c / size, a / size)
    set(uniforms.uLamp, lamp.x, lamp.y, lamp.reach, lamp.strength)
    set(uniforms.uStreet, street.x, street.y, street.reach, street.strength)
    set(uniforms.uHeart, ...day[0])
    set(uniforms.uMiddle, ...day[1])
    set(uniforms.uRim, ...day[2])
    set(uniforms.uFar, ...day[3])
    set(uniforms.uOutside, ...outside)
    set(uniforms.uRing, ring.x, ring.y, ring.radius, ring.strength)
    this.#lamp.update()
    const show = this.#show.uniforms
    // Threads never get thinner than three pixels of the screen: finer ones would only shimmer.
    set(show.uWeave, Math.max(2.8, 3 / sharpness), 0.075, time, alpha)
    set(show.uBleed, glow, beams, vignette, 0.55)
    set(show.uCounter, counter.x, counter.y, counter.reach, counter.strength)
    set(show.uHall, 0.098, 0.043, 0.115)
    this.#show.update()
  }
}

function set(target: unknown, ...values: number[]): void {
  (target as Vec).set(values)
}
