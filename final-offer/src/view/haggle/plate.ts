import { Container, Rectangle } from 'pixi.js'
import { cordPlate, signboard } from '../../art/sets/table.ts'
import { colours, hide, Label, type Motion } from '../engine/index.ts'
import { cordTo, type Kit } from './kit.ts'

export interface Who {
  name: string
  /** At most eight words, signs allowed, on one line or on two with a line break between them: `Every move: [back] 1`. */
  habit: string
  /** The habit in full sentences. */
  habitNote: string
  /** At most four words: `Bring her home`. Left out for customers without one. */
  soft?: string
  softNote?: string
}

/** How much of the soft spot is done. `have` equals `need` when it is touched. */
export interface SoftSpot { have: number; need: number }

export interface NamePlate {
  /** 0, 0 is the middle between the two nails. */
  readonly view: Container
  set(who: Who, soft?: SoftSpot): void
  /** The habit strikes: the board jumps and its words light up. */
  strike(): Motion
  /** The soft spot gets closer, or is touched. */
  soft(spot: SoftSpot): Motion
}

const width = 256
const cords = 26
const ember = '#d4501a'

export function createNamePlate({ motion, input, settings, random }: Kit): NamePlate {
  const view = new Container()
  const hung = view.addChild(new Container())
  const board = hung.addChild(new Container({ y: cords }))
  const heart = new Container()
  /** The same board, and the same words, with the light turned up. */
  let bright: Container[] = []
  let who: Who = { name: '', habit: '', habitNote: '' }
  let spot: SoftSpot = { have: 0, need: 1 }

  const calm = settings.calm ? 0.3 : 1
  const swing = motion.spring({ stiffness: 90, damping: 4.4, precision: 0.0005, apply: (angle) => { hung.rotation = angle } })
  const jump = motion.spring({ stiffness: 330, damping: 13, precision: 0.02, apply: (y) => { hung.y = y } })
  const dangle = motion.spring({ stiffness: 120, damping: 4.5, precision: 0.0005, apply: (angle) => { heart.rotation = angle } })

  input.add(view, {
    name: 'plate', area: new Rectangle(-width / 2, 10, width, 150),
    note: () => ({ title: who.name, text: [who.habitNote, who.soft && `Soft spot: ${who.softNote ?? who.soft} ${progress(spot)}`].filter(Boolean).join('\n') }),
  })

  function draw(): void {
    for (const old of board.removeChildren()) if (old !== heart) old.destroy({ children: true })
    const name = new Label(who.name, 'name', { size: 30, fill: '#8c1436', outline: 0, anchor: [0.5, 0] })
    name.scale.set(Math.min(1, (width - 34) / name.textWidth))
    name.y = 8
    const habit = (fill: string): Label => new Label(who.habit, 'strong', { size: 19, fill, width: width - 40, align: 'centre', anchor: [0.5, 0] })
    const words = habit(colours.ink)
    const burning = habit(ember)
    const height = Math.ceil((52 + words.textHeight) / 6) * 6
    const art = signboard(width, height)
    const top = 42 + (height - 52 - words.textHeight) / 2
    words.y = burning.y = top
    heart.y = height - 2
    bright = [hide(art, true), burning]
    for (const part of bright) part.alpha = 0
    board.addChild(heart, cordTo(-width / 2 + 25, -cords - 30, 6), cordTo(width / 2 - 25, -cords - 30, 6), hide(art), bright[0]!, name, words, burning)
    drawHeart()
  }

  function drawHeart(): void {
    for (const old of heart.removeChildren()) old.destroy({ children: true })
    if (!who.soft) return
    const touched = spot.have >= spot.need
    const text = touched ? '[heart] touched' : `[heart-${spot.have ? 'half' : 'empty'}] ${who.soft}  ${progress(spot)}`
    const label = new Label(text, 'strong', { size: 18, anchor: [0.5, 0.5] })
    const plate = hide(cordPlate(Math.ceil((label.textWidth + 26) / 6) * 6, touched ? ['#ff5f86', '#c81f55'] : ['#a93c68', '#6f1f49'], 30), touched)
    plate.y = label.y = 22
    const x = Math.min(60, label.textWidth / 2 - 6)
    heart.addChild(cordTo(-x, -4, 12), cordTo(x, -4, 12), plate, label)
  }

  return {
    view,
    set(next, soft = { have: 0, need: 1 }) {
      who = next
      spot = soft
      heart.scale.set(1)
      draw()
    },
    strike() {
      jump.kick(-260 * calm)
      swing.kick((random() < 0.5 ? -1 : 1) * 0.7 * calm)
      dangle.kick(1.6 * calm)
      return motion.tween(900, (t) => {
        for (const part of bright) part.alpha = t < 0.12 ? t / 0.12 : Math.min(1, (1 - t) / 0.45)
      }, 'linear')
    },
    soft(next) {
      const touched = next.have >= next.need
      spot = next
      drawHeart()
      dangle.kick((touched ? 4 : 2) * calm)
      heart.scale.set(touched ? 1.35 : 1.15)
      return motion.to(heart.scale, { x: 1, y: 1 }, touched ? 500 : 300, 'bump')
    },
  }
}

const progress = ({ have, need }: SoftSpot): string => (have >= need ? '(touched)' : `${have} of ${need}`)
