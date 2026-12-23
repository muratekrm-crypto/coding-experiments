import { CanvasTextMetrics, Container, Text, TextStyle } from 'pixi.js'
import { layout, tokenize, type Line } from './layout.ts'
import type { Motion, Motions } from './motion.ts'
import { between, coins } from './numbers.ts'
import { colours, sign, signWidth } from './skin.ts'

interface Look {
  family: 'Rakkas' | 'Alegreya Sans'
  weight: '400' | '500' | '700' | '800'
  size: number
  /** Distance between lines, as a factor of the size. */
  leading: number
  fill: string
  /** Width of the ink outline. */
  outline: number
}

const looks = {
  price: { family: 'Rakkas', weight: '400', size: 60, leading: 1.1, fill: colours.madder, outline: 0 },
  title: { family: 'Rakkas', weight: '400', size: 46, leading: 1.05, fill: colours.saffron, outline: 5.5 },
  name: { family: 'Rakkas', weight: '400', size: 27, leading: 1.1, fill: colours.bone, outline: 4 },
  body: { family: 'Alegreya Sans', weight: '500', size: 19, leading: 1.2, fill: colours.bone, outline: 0 },
  strong: { family: 'Alegreya Sans', weight: '800', size: 19, leading: 1.2, fill: colours.bone, outline: 0 },
  small: { family: 'Alegreya Sans', weight: '700', size: 16, leading: 1.2, fill: colours.bone, outline: 0 },
} satisfies Record<string, Look>

/** `price`, `title`, `name` are Rakkas; `body`, `strong`, `small` are Alegreya Sans. */
export type TextLook = keyof typeof looks

export interface TextOptions {
  fill?: string
  size?: number
  /** Ink outline in pixels, 0 for none. */
  outline?: number
  /** A thin line of light along the upper edge, as if the lamp stood behind it. */
  edge?: string
  /** Breaks lines at this width. */
  width?: number
  align?: 'left' | 'centre' | 'right'
  /** Which point of the text sits on x, y: 0 to 1 across and down. */
  anchor?: [number, number]
}

const faces = ['400 1em "Rakkas"', '500 1em "Alegreya Sans"', '700 1em "Alegreya Sans"', '800 1em "Alegreya Sans"']

/** The sample holds letters of both subsets, so both files of every face are loaded. */
export async function loadFonts(): Promise<void> {
  await Promise.all(faces.map((face) => document.fonts.load(face, 'aığşİ₺')))
}

let resolution = 1
const texts = new Set<Text>()

/** The stage calls this when a stage pixel gets another size on the screen. */
export function setTextResolution(value: number): void {
  resolution = value
  for (const text of texts) text.resolution = value
}

let enlarge = 1
const enlargeable = new Set<{ again(): void }>()

/** For everybody who reads from far away: small words get bigger, on screen and from now on. Titles and prices are big already. */
export function setLargeText(on: boolean): void {
  if (enlarge === (on ? 1.2 : 1)) return
  enlarge = on ? 1.2 : 1
  for (const words of enlargeable) words.again()
}

function keepAsLarge(words: Container & { again(): void }): void {
  enlargeable.add(words)
  words.once('destroyed', () => enlargeable.delete(words))
}

/** Words and `[signs]` in one of our looks. `text` can be changed at any time. */
export class Label extends Container {
  readonly #look: TextLook
  readonly #options: TextOptions
  #type: Type
  #text = ''
  #size = { width: 0, height: 0 }

  constructor(text: string, look: TextLook = 'body', options: TextOptions = {}) {
    super()
    this.#look = look
    this.#type = typeOf(look, options)
    this.#options = options
    this.text = text
    keepAsLarge(this)
  }

  /** The size of small words has changed. */
  again(): void {
    this.#type = typeOf(this.#look, this.#options)
    const text = this.#text
    this.#text = ''
    this.text = text
  }

  get text(): string { return this.#text }
  set text(text: string) {
    if (text === this.#text) return
    this.#text = text
    for (const child of this.removeChildren()) child.destroy({ children: true })
    const { measure, lineHeight, sign: signHeight } = this.#type
    const lines = layout(tokenize(text), measure, (id) => signWidth(id, signHeight), this.#options.width)
    const width = this.#options.width ?? Math.max(...lines.map((line) => line.width))
    this.#size = { width: Math.max(...lines.map((line) => line.width)), height: lines.length * lineHeight }
    const [ax, ay] = this.#options.anchor ?? [0, 0]
    lines.forEach((line, i) => this.#draw(line, -width * ax, (i - lines.length * ay) * lineHeight, width))
  }

  /** Without the outline. */
  get textWidth(): number { return this.#size.width }
  get textHeight(): number { return this.#size.height }

  #draw(line: Line, left: number, top: number, width: number): void {
    const { align = 'left' } = this.#options
    const x = left + (width - line.width) * { left: 0, centre: 0.5, right: 1 }[align]
    for (const piece of line.pieces) {
      if (piece.kind === 'words') this.addChild(drawWords(this.#type, piece.text, x + piece.x, top))
      else {
        const { sign: height, fill, outline, lineHeight } = this.#type
        const picture = sign(piece.id, height, fill, outline)
        picture.position.set(x + piece.x + signWidth(piece.id, height) / 2, top + lineHeight / 2)
        this.addChild(picture)
      }
    }
  }
}

/** Height of a sign, as a factor of the size of the letters. Next to small letters it stands out of the line, or nobody could read it. */
const signHeights = { Rakkas: 0.8, 'Alegreya Sans': 1.08 }

export interface CounterOptions extends Omit<TextOptions, 'width' | 'align'> {
  look?: TextLook
  value?: number
  format?(value: number): string
}

/** A number that rolls. While it rolls, digits have equal room, so nothing trembles. */
export class Counter extends Container {
  readonly #typeNow: () => Type
  readonly #anchor: [number, number]
  readonly #format: (value: number) => string
  readonly #glyphs: Text[] = []
  #type: Type
  #digitWidth: number
  #value: number
  #now = 0
  #shown = ''
  #width = 0

  constructor({ look = 'price', value = 0, format = coins, anchor = [0.5, 0.5], ...options }: CounterOptions = {}) {
    super()
    this.#typeNow = () => typeOf(look, options)
    this.#type = this.#typeNow()
    this.#anchor = anchor
    this.#format = format
    this.#digitWidth = this.#type.measure('0123456789') / 10
    this.#value = value
    this.#show(value, true)
    keepAsLarge(this)
  }

  /** The size of small words has changed. */
  again(): void {
    this.#type = this.#typeNow()
    this.#digitWidth = this.#type.measure('0123456789') / 10
    for (const glyph of this.#glyphs.splice(0)) glyph.destroy()
    this.#show(this.#value, true)
  }

  /** The number it stands for, or rolls to. */
  get value(): number { return this.#value }
  set value(value: number) {
    this.#value = value
    this.#show(value, true)
  }

  /** The number that can be read at this moment, on its way to `value`. */
  get shown(): number { return this.#now }

  get textWidth(): number { return this.#width }

  roll(motions: Motions, value: number, ms = 450): Motion {
    const from = this.#value
    this.#value = value
    return motions.tween(ms, (t) => {
      if (this.#value === value) this.#show(between(from, value, t), t === 1)
    })
  }

  #show(value: number, still: boolean): void {
    this.#now = value
    const shown = this.#format(value)
    if (shown === this.#shown && !still) return
    this.#shown = shown
    const characters = [...shown]
    while (this.#glyphs.length > characters.length) this.#glyphs.pop()?.destroy()
    const widths = characters.map((c) => (!still && /\d/.test(c) ? this.#digitWidth : this.#type.measure(c)))
    this.#width = widths.reduce((sum, width) => sum + width, 0)
    const top = -this.#type.lineHeight * this.#anchor[1]
    let x = -this.#width * this.#anchor[0]
    characters.forEach((character, i) => {
      const width = widths[i] ?? 0
      const glyph = this.#glyphs[i] ?? this.addChild(drawWords(this.#type, character, 0, top))
      this.#glyphs[i] = glyph
      glyph.text = character
      glyph.x = x + (width - this.#type.measure(character)) / 2 - this.#type.outline / 2
      x += width
    })
  }
}

interface Type {
  style: TextStyle
  /** Height of the cut signs between the words. */
  sign: number
  fill: string
  outline: number
  lineHeight: number
  /** From the top of the line to the top of Pixi's text, so that capitals stand in the middle of the line. */
  rise: number
  measure(text: string): number
}

const types = new Map<string, Type>()
let ruler: CanvasRenderingContext2D | null = null

function typeOf(name: TextLook, options: TextOptions): Type {
  const look: Look = looks[name]
  const { fill = look.fill, outline = look.outline, edge } = options
  const size = (options.size ?? look.size) * (look.family === 'Alegreya Sans' ? enlarge : 1)
  const key = [name, size, fill, outline, edge].join()
  const known = types.get(key)
  if (known) return known

  const font = `${look.weight} ${size}px "${look.family}"`
  // Outlines eat the room between letters.
  const letterSpacing = outline * 0.16
  const measure = (text: string): number => rule(font).measureText(text).width + text.length * letterSpacing
  const lineHeight = Math.round(size * look.leading)
  const capitals = rule(font).measureText('H').actualBoundingBoxAscent
  const style = new TextStyle({
    fontFamily: look.family, fontWeight: look.weight, fontSize: size, fill, letterSpacing, padding: 4,
    ...(outline && { stroke: { color: colours.ink, width: outline, join: 'round' as const } }),
    ...(edge && { dropShadow: { color: edge, alpha: 0.9, angle: -Math.PI / 2, distance: Math.max(1, size / 40), blur: 0 } }),
  })
  const { ascent } = CanvasTextMetrics.measureFont(font)
  const rise = (lineHeight + capitals) / 2 - ascent - outline / 2
  const type = { style, sign: size * signHeights[look.family], fill, outline, lineHeight, rise, measure }
  types.set(key, type)
  return type
}

function rule(font: string): CanvasRenderingContext2D {
  ruler ??= document.createElement('canvas').getContext('2d')
  if (!ruler) throw new Error('text: no 2D canvas')
  ruler.font = font
  return ruler
}

function drawWords(type: Type, words: string, x: number, top: number): Text {
  const text = new Text({ text: words, style: type.style, resolution })
  text.position.set(x - type.outline / 2, top + type.rise)
  texts.add(text)
  text.once('destroyed', () => texts.delete(text))
  return text
}
