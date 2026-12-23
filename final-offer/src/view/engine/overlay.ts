import { Container, Graphics } from 'pixi.js'
import type { Input, NoteText, Thing } from './input.ts'
import { keyLabel } from './keys.ts'
import type { Motions } from './motion.ts'
import { placeNote } from './place.ts'
import type { Settings } from './settings.ts'
import { colours, keyPlate, paper, thread } from './skin.ts'
import { stageHeight, stageWidth } from './stage.ts'
import { Label } from './text.ts'

/** How long the mouse rests on a thing before its note appears. */
const patience = 320
const stageBox = { x: 0, y: 0, width: stageWidth, height: stageHeight }

/** Key hints and paper notes for whatever is lit. Scenes only say what the note says. */
export function createOverlay(layer: Container, input: Input, motions: Motions, settings: Settings): { tick(ms: number): void } {
  const hints = new Map<Thing, { plate: Container; words: string }>()
  const hintLayer = new Container()
  const noteLayer = new Container()
  layer.addChild(hintLayer, noteLayer)
  let note: { of: Thing; tick(): void; remove(): void } | undefined
  let watched: Thing | undefined
  let rested = 0

  function wordsFor(thing: Thing): string {
    if (thing.state.down) return ''
    if (thing.command) return keyLabel(thing.command)
    if (!input.byKey || thing !== input.current || !thing.useful) return ''
    return thing.adjustable ? '‹  ›' : 'Enter'
  }

  function updateHints(): void {
    const { current, byKey } = input
    const shown = new Map((byKey ? input.things() : current ? [current] : []).map((thing) => [thing, wordsFor(thing)]))
    for (const [thing, { plate, words }] of hints) {
      if (shown.get(thing) === words) continue
      plate.destroy({ children: true })
      hints.delete(thing)
    }
    for (const [thing, words] of shown) {
      if (!words) continue
      const hint = hints.get(thing) ?? { plate: hintLayer.addChild(drawHint(words)), words }
      hints.set(thing, hint)
      const box = input.boxOf(thing)
      hint.plate.position.set(box.x + box.width / 2, Math.min(stageHeight - 16, box.y + box.height + 2))
      hint.plate.alpha = thing.enabled ? 1 : 0.55
    }
  }

  function updateNote(ms: number): void {
    const { current, inspecting } = input
    if (current !== watched || current?.state.down) {
      watched = current
      rested = 0
    } else rested += ms
    const wanted = current && (inspecting || rested >= patience) ? current : undefined
    if (note?.of !== wanted) {
      note?.remove()
      const words = wanted?.note()
      note = wanted && words ? hangNote(wanted, words) : undefined
    }
    note?.tick()
  }

  function hangNote(of: Thing, words: NoteText): NonNullable<typeof note> {
    const line = new Graphics()
    const sheet = drawNote(words)
    const { width, height } = sheet
    const swinging = new Container({ children: [sheet.view] })
    sheet.view.position.set(-width / 2, -9)
    noteLayer.addChild(line, swinging)
    const place = placeNote(input.boxOf(of), { width, height }, stageBox)
    swinging.position.set(place.x + width / 2, place.y + 9)
    const swing = motions.spring({ stiffness: 150, damping: 9, value: settings.calm ? 0 : 0.09, target: 0, precision: 0.0006, apply: (angle) => { swinging.rotation = angle } })
    const grow = motions.spring({ stiffness: 620, damping: 34, value: settings.calm ? 1 : 0.8, target: 1, apply: (scale) => { swinging.scale.set(scale) } })
    return {
      of,
      tick() {
        const { tie } = placeNote(input.boxOf(of), { width, height }, stageBox)
        thread(line, [swinging.x, swinging.y], [tie.x, tie.y])
      },
      remove() {
        swing.remove()
        grow.remove()
        line.destroy()
        swinging.destroy({ children: true })
      },
    }
  }

  return {
    tick(ms) {
      updateHints()
      updateNote(ms)
    },
  }
}

function drawHint(words: string): Container {
  const label = new Label(words, 'small', { anchor: [0.5, 0.5], fill: colours.ink })
  return new Container({ children: [keyPlate(Math.max(26, label.textWidth + 18), words.length), label] })
}

const inset = 18
const widest = 250

/** The paper with its words; also used for messages. `width` and `height` are those of the paper. */
export function drawNote({ title, text, picture }: NoteText, mostWidth = widest): { view: Container; width: number; height: number } {
  const parts: { view: Container; width: number; height: number }[] = []
  if (picture) {
    const bounds = picture.getLocalBounds()
    picture.pivot.set(bounds.x, bounds.y)
    parts.push({ view: picture, width: bounds.width, height: bounds.height + 6 })
  }
  for (const label of [
    title && new Label(title, 'name', { fill: colours.madder, outline: 0, size: 25, width: mostWidth }),
    new Label(text, 'body', { fill: colours.ink, width: mostWidth }),
  ]) if (label) parts.push({ view: label, width: label.textWidth, height: label.textHeight })

  const width = Math.max(90, ...parts.map((part) => part.width)) + inset * 2
  let y = 20
  for (const part of parts) {
    part.view.position.set(part.view === picture ? (width - part.width) / 2 : inset, y)
    y += part.height
  }
  const height = y + 16
  const seed = text.length + (title?.length ?? 0) * 31
  return { view: new Container({ children: [paper(width, height, width / 2, seed), ...parts.map((part) => part.view)] }), width, height }
}
