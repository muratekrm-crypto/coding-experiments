import { Container, Rectangle } from 'pixi.js'
import { beforeEach, describe, expect, it } from 'vitest'
import { createInput, type Input, type InputGroup, type ThingOptions } from '../../src/view/engine/input.ts'
import { keyLabel, readKey } from '../../src/view/engine/keys.ts'
import { placeNote } from '../../src/view/engine/place.ts'

let root: Container
let input: Input
let log: string[]
let errors: unknown[]

beforeEach(() => {
  log = []
  errors = []
  root = new Container()
  // Half size, moved by 10, 20: a small window with bars. The canvas itself lies at 100, 50 on the page.
  root.scale.set(0.5)
  root.position.set(10, 20)
  input = createInput({
    root,
    toStage: (x, y) => ({ x: (x - 10) * 2, y: (y - 20) * 2 }),
    screen: () => ({ x: 100, y: 50, width: 660, height: 400 }),
    report: (error) => errors.push(error),
  })
})

function box(group: InputGroup, name: string, x: number, y: number, options: Partial<ThingOptions> = {}, parent = root) {
  const view = parent.addChild(new Container())
  view.position.set(x, y)
  return group.add(view, { name, area: new Rectangle(0, 0, 100, 60), press: () => log.push(name), ...options })
}

const press = (key: string, code = '', shiftKey = false): boolean => input.key({ key, code, shiftKey })
const click = (x: number, y: number): void => {
  input.pointer.down(x, y)
  input.pointer.up(x, y)
}
const lit = (): string | undefined => input.current?.name

describe('keys', () => {
  it.each([
    ['1', 'Digit1', false, 'play1'], ['!', 'Digit1', true, 'swallow1'], ['&', 'Digit1', false, 'play1'], ['5', 'Numpad5', false, 'play5'],
    ['h', 'KeyH', false, 'hand'], ['H', 'KeyH', true, 'hand'], ['f', 'KeyF', false, 'favour'], ['ı', 'KeyI', false, 'inspect'],
    ['0', 'Digit0', false, 'play10'], ['=', 'Digit0', true, 'swallow10'], ['d', 'KeyD', false, 'pile'],
    [' ', 'Space', false, 'shake'], ['Enter', 'NumpadEnter', false, 'sold'], ['Escape', 'Escape', false, 'back'], ['m', 'KeyM', false, 'menu'],
  ])('%s at %s means %s', (key, code, shiftKey, command) => {
    expect(readKey({ key, code, shiftKey }).commands[0]).toBe(command)
  })

  it('leaves the browser its own keys', () => {
    expect(readKey({ key: 'f', code: 'KeyF', ctrlKey: true }).commands).toEqual([])
    expect(readKey({ key: 'q', code: 'KeyQ' }).commands).toEqual([])
  })

  it('names keys the way they are printed', () => {
    expect([keyLabel('play3'), keyLabel('swallow2'), keyLabel('play10'), keyLabel('shake'), keyLabel('sold'), keyLabel('pile')]).toEqual(['3', 'Shift 2', '0', 'Space', 'Enter', 'D'])
  })
})

describe('commands', () => {
  it('press the thing with that key, else go to the scene, else try the next meaning', () => {
    const group = input.group({ command: (command) => { log.push(`scene ${command}`); return command === 'continue' } })
    const shake = box(group, 'shake', 0, 0, { command: 'shake' })
    press(' ')
    shake.enabled = false
    press(' ')
    expect(log).toEqual(['shake', 'scene shake', 'scene continue'])
  })

  it('reach the scene from a click on a thing without its own press', () => {
    const group = input.group({ command: (command) => { log.push(command); return true } })
    const view = root.addChild(new Container())
    group.add(view, { name: 'sold', area: new Rectangle(0, 0, 100, 60), command: 'sold' })
    click(20, 30)
    press('Enter')
    expect(log).toEqual(['sold', 'sold'])
  })

  it('stop at a modal group and at a sleeping one', () => {
    input.group({ command: (command) => { log.push(`below ${command}`); return true } })
    const menu = input.group({ modal: true, command: () => false })
    press('h', 'KeyH')
    expect(log).toEqual([])
    menu.awake = false
    press('h', 'KeyH')
    expect(log).toEqual(['below hand'])
  })

  it('do not repeat while a key is held down, focus does', () => {
    const group = input.group({ command: (command) => { log.push(command); return true } })
    box(group, 'a', 0, 0)
    box(group, 'b', 200, 0)
    input.key({ key: ' ', code: 'Space', repeat: true })
    expect(log).toEqual([])
    input.key({ key: 'Tab', code: 'Tab', repeat: true })
    input.key({ key: 'Tab', code: 'Tab', repeat: true })
    expect(lit()).toBe('b')
  })

  it('shake a disabled thing', () => {
    const group = input.group()
    box(group, 'cold', 0, 0, { command: 'hand', enabled: false, refuse: () => log.push('no') })
    press('h', 'KeyH')
    click(20, 30)
    expect(log).toEqual(['no', 'no'])
  })
})

it('give a thing that moves up another key', () => {
  let place: 1 | 2 = 2
  const view = root.addChild(new Container())
  input.group().add(view, { name: 'card', area: new Rectangle(0, 0, 100, 60), get command() { return `play${place}` as const }, press: () => log.push('card') })
  press('1', 'Digit1')
  place = 1
  press('1', 'Digit1')
  press('2', 'Digit2')
  expect(log).toEqual(['card'])
  expect(input.rects()[0]?.command).toBe('play1')
})

describe('focus', () => {
  it('goes round with Tab and by place with arrows', () => {
    const group = input.group()
    box(group, 'a', 0, 0)
    box(group, 'b', 200, 0)
    box(group, 'c', 0, 200)
    press('Tab')
    press('Tab')
    expect(lit()).toBe('b')
    press('Tab', '', true)
    press('Tab', '', true)
    expect(lit()).toBe('c')
    press('ArrowUp')
    expect(lit()).toBe('a')
    press('ArrowLeft')
    expect(lit()).toBe('a')
    press('Enter')
    expect(log).toEqual(['a'])
  })

  it('passes over a ground that is only there to be pushed', () => {
    const group = input.group()
    box(group, 'ground', 0, 0, { pointerOnly: true })
    box(group, 'card', 200, 0)
    press('Tab')
    press('Tab')
    expect(lit()).toBe('card')
    click(20, 30)
    expect(log).toEqual(['ground'])
  })

  it('looks the same as hover, and only one thing is lit', () => {
    const group = input.group()
    const looks: Record<string, boolean> = {}
    for (const [name, x] of [['a', 0], ['b', 200]] as const) box(group, name, x, 0, { look: (state) => { looks[name] = state.lit } })
    input.pointer.move(20, 30)
    expect(looks).toEqual({ a: true, b: false })
    press('Tab')
    expect(looks).toEqual({ a: false, b: true })
    input.pointer.move(400, 300)
    expect(looks).toEqual({ a: false, b: false })
  })

  it('moves on to the neighbour when the thing goes away under the keyboard', () => {
    const group = input.group()
    const cards = ['a', 'b', 'c'].map((name, i) => box(group, name, i * 150, 0))
    press('Tab')
    press('Tab')
    cards[1]?.view.destroy()
    expect(lit()).toBe('c')
    cards[2]?.remove()
    expect(lit()).toBe('a')
  })

  it('gives left and right to a slider', () => {
    const group = input.group()
    box(group, 'music', 0, 0, { adjust: (direction) => log.push(String(direction)) })
    box(group, 'b', 200, 0)
    press('Tab')
    press('ArrowRight')
    press('ArrowLeft')
    expect(log).toEqual(['1', '-1'])
  })
})

describe('mouse and finger', () => {
  it('press only where they went down', () => {
    const group = input.group()
    box(group, 'a', 0, 0)
    box(group, 'b', 200, 0)
    input.pointer.down(20, 30)
    input.pointer.up(120, 30)
    expect(log).toEqual([])
    click(120, 30)
    expect(log).toEqual(['b'])
  })

  it('drag beyond a threshold, in stage pixels, and then do not press', () => {
    const group = input.group()
    box(group, 'card', 100, 0, { drag: ({ phase, dx, dy, own }) => log.push(`${phase} ${dx} ${dy} ${own.x}`) })
    input.pointer.down(70, 30)
    input.pointer.move(73, 30)
    expect(log).toEqual([])
    input.pointer.move(90, 40)
    input.pointer.up(100, 40)
    expect(log).toEqual(['start 40 20 60', 'move 40 20 60', 'end 60 20 80'])
  })

  it('cancel a drag when something modal opens', () => {
    const group = input.group()
    box(group, 'card', 0, 0, { drag: ({ phase }) => log.push(phase) })
    input.pointer.down(20, 30)
    input.pointer.move(60, 30)
    input.group({ modal: true })
    expect(log).toEqual(['start', 'move', 'cancel'])
  })

  it('look closer by right click, long press and key', () => {
    const group = input.group()
    box(group, 'card', 0, 0, { note: () => ({ text: 'A card.' }) })
    input.pointer.inspect(20, 30)
    expect(input.inspecting).toBe(true)
    press('i', 'KeyI')
    expect(input.inspecting).toBe(false)
    input.pointer.down(20, 30, true)
    input.tick(500)
    input.pointer.up(20, 30, true)
    expect([input.inspecting, log]).toEqual([true, []])
  })

  it('open the close up of a thing that has one, without a note', () => {
    box(input.group(), 'card', 0, 0, { inspect: () => log.push('close up') })
    input.pointer.inspect(20, 30)
    press('i', 'KeyI')
    input.pointer.down(20, 30, true)
    input.tick(500)
    input.pointer.up(20, 30, true)
    expect(log).toEqual(['close up', 'close up', 'close up'])
    expect(input.inspecting).toBe(false)
  })

  it('turn the wheel for the topmost group that scrolls, in stage pixels', () => {
    expect(input.scroll(10)).toBe(false)
    input.group({ scroll: (pixels) => log.push(`below ${pixels}`) })
    const top = input.group({ modal: true })
    expect(input.scroll(10)).toBe(false)
    top.remove()
    expect(input.scroll(-10)).toBe(true)
    expect(log).toEqual(['below -20'])
  })

  it('notice what comes and goes under a resting mouse', () => {
    const group = input.group()
    input.pointer.move(20, 30)
    const thing = box(group, 'a', 0, 0)
    input.tick(16)
    expect(lit()).toBe('a')
    thing.view.x = 500
    input.tick(16)
    expect(lit()).toBeUndefined()
  })
})

describe('rects', () => {
  it('tell where a thing is on the page', () => {
    box(input.group(), 'a', 100, 40, { command: 'shake' })
    expect(input.rects()).toEqual([{ name: 'a', x: 160, y: 90, width: 50, height: 30, at: { x: 185, y: 105 }, enabled: true, lit: false, command: 'shake' }])
  })

  it('give a point that a click reaches, however things overlap', () => {
    const group = input.group()
    for (let i = 0; i < 5; i++) box(group, `card${i}`, i * 30, i % 2, {}).view.rotation = (i - 2) * 0.1
    const rects = input.rects()
    expect(rects).toHaveLength(5)
    for (const { at } of rects) click(at.x - 100, at.y - 50)
    expect(log).toEqual(['card0', 'card1', 'card2', 'card3', 'card4'])
  })

  it('leave out what is hidden, covered, faded out, off the screen or below something modal', () => {
    const group = input.group()
    box(group, 'covered', 0, 0)
    box(group, 'cover', 0, 0)
    box(group, 'hidden', 200, 0).view.visible = false
    box(group, 'faded', 400, 0).view.alpha = 0
    box(group, 'outside', 5000, 0)
    expect(input.rects().map((rect) => rect.name)).toEqual(['cover'])
    const menu = input.group({ modal: true })
    expect(input.rects()).toEqual([])
    menu.remove()
    expect(input.rects()).toHaveLength(1)
  })

  it('respect the drawing order, also when it is set by zIndex', () => {
    const group = input.group()
    root.sortableChildren = true
    const a = box(group, 'a', 0, 0)
    box(group, 'b', 0, 0)
    a.view.zIndex = 5
    expect(input.rects().map((rect) => rect.name)).toEqual(['a'])
  })
})

it('keeps going when a handler fails, and reports two things of one name', () => {
  const group = input.group()
  box(group, 'a', 0, 0, { press: () => { throw new Error('oh') } })
  click(20, 30)
  box(group, 'a', 200, 0)
  expect(errors.map(String)).toEqual(['Error: oh', 'Error: input: two things are called "a"'])
})

describe('a note', () => {
  const stage = { x: 0, y: 0, width: 1280, height: 720 }
  const note = { width: 250, height: 120 }
  it.each([
    ['in the middle', { x: 600, y: 400, width: 80, height: 60 }],
    ['in a corner', { x: 0, y: 0, width: 80, height: 60 }],
    ['in the other corner', { x: 1200, y: 660, width: 80, height: 60 }],
    ['as high as the stage', { x: 500, y: -20, width: 200, height: 800 }],
    ['larger than the stage', { x: -50, y: -50, width: 1400, height: 900 }],
  ])('stays on stage next to a thing %s', (_, thing) => {
    const { x, y } = placeNote(thing, note, stage)
    expect(x).toBeGreaterThanOrEqual(0)
    expect(y).toBeGreaterThanOrEqual(0)
    expect(x + note.width).toBeLessThanOrEqual(1280)
    expect(y + note.height).toBeLessThanOrEqual(720)
  })

  it('does not cover the thing if there is room', () => {
    const thing = { x: 10, y: 20, width: 80, height: 60 }
    expect(placeNote(thing, note, stage).y).toBeGreaterThan(80)
  })
})
