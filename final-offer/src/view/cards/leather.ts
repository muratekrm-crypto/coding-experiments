import { Mesh, MeshGeometry, Texture } from 'pixi.js'
import { cardSize } from '../../art/frame.ts'
import { handUnit } from './paint.ts'

/** How a card is held at this moment, besides place, turn and size. All angles in radians, all ways in stage pixels. */
export interface Bend {
  /** Turned about its upright and its level axis. Half a turn shows the back. */
  spin: number
  tip: number
  /** How far the corners lag behind the middle: soft leather in the air. */
  lagX: number
  lagY: number
  /** How far the ends lag behind when the card turns. */
  twist: number
  /** Rolled about its upright axis: the sides come nearer than the middle. */
  curl: number
  /** Where a finger holds it, -1 to 1 across and down. There the leather does not lag. */
  holdX: number
  holdY: number
}

export const flat = (): Bend => ({ spin: 0, tip: 0, lagX: 0, lagY: 0, twist: 0, curl: 0, holdX: 0, holdY: 0 })

/** The eye of the audience is this far away. */
const distance = 720
const halfW = (cardSize.w * handUnit) / 2
const halfH = (cardSize.h * handUnit) / 2

/** Where a point of the card is seen, `x` and `y` in stage pixels from the middle of the flat card. */
export function bent(bend: Bend, x: number, y: number): [number, number] {
  const u = x / halfW - bend.holdX
  const v = y / halfH - bend.holdY
  const far = (u * u + v * v) / 2
  const turn = bend.twist * far
  const px = x + bend.lagX * far - y * turn
  const py = y + bend.lagY * far + x * turn
  const pz = bend.curl * (u * u - 0.35)
  const cos = Math.cos(bend.spin)
  const sin = Math.sin(bend.spin)
  const x1 = px * cos + pz * sin
  const z1 = pz * cos - px * sin
  const cosT = Math.cos(bend.tip)
  const sinT = Math.sin(bend.tip)
  const y2 = py * cosT - z1 * sinT
  const z2 = py * sinT + z1 * cosT
  const near = distance / (distance - z2)
  return [x1 * near, y2 * near]
}

export const showsBack = ({ spin, tip }: Bend): boolean => Math.cos(spin) * Math.cos(tip) < 0

const columns = 6
const rows = 8

/** A rectangle of the card, in card units, that bends with it. */
export class Leaf extends Mesh<MeshGeometry> {
  readonly #flat: Float32Array

  constructor({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
    const count = (columns + 1) * (rows + 1)
    const flatPlaces = new Float32Array(count * 2)
    const uvs = new Float32Array(count * 2)
    for (let i = 0; i < count; i++) {
      const u = (i % (columns + 1)) / columns
      const v = Math.floor(i / (columns + 1)) / rows
      uvs.set([u, v], i * 2)
      flatPlaces.set([(x + u * w - cardSize.w / 2) * handUnit, (y + v * h - cardSize.h / 2) * handUnit], i * 2)
    }
    super({ geometry: new MeshGeometry({ positions: flatPlaces.slice(), uvs, indices: triangles() }), texture: Texture.EMPTY })
    this.#flat = flatPlaces
  }

  bend(bend: Bend): void {
    const places = this.geometry.positions
    for (let i = 0; i < places.length; i += 2) {
      const [x, y] = bent(bend, this.#flat[i]!, this.#flat[i + 1]!)
      places[i] = x
      places[i + 1] = y
    }
    this.onViewUpdate()
  }
}

function triangles(): Uint32Array {
  const indices: number[] = []
  for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) {
    const a = r * (columns + 1) + c
    const b = a + columns + 1
    indices.push(a, a + 1, b + 1, a, b + 1, b)
  }
  return new Uint32Array(indices)
}
