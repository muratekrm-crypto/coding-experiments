import { Container, FillGradient, Graphics, Rectangle } from 'pixi.js'
import { colours, Counter, Label, type SceneMaker, type SceneContext } from '../../../src/view/engine/index.ts'

/** A lit cloth to judge the parts on, and a dark house below it. */
function cloth({ onGone }: SceneContext, heart: string, middle: string, rim: string): Graphics {
  const light = new FillGradient({
    type: 'radial', center: { x: 0.5, y: 0.35 }, innerRadius: 0, outerCenter: { x: 0.5, y: 0.35 }, outerRadius: 0.75, textureSpace: 'local',
    colorStops: [{ offset: 0, color: heart }, { offset: 0.4, color: middle }, { offset: 1, color: rim }],
  })
  onGone(() => light.destroy())
  return new Graphics().rect(-20, -20, 1320, 500).fill(light).rect(-20, 470, 1320, 290).fill(colours.house).rect(-20, 466, 1320, 5).fill(colours.ink)
}

/** A thing that is not a control. The view lies still for the mouse; the slide inside it lifts and follows. */
function card({ root, input, motion, random, onGone }: SceneContext, i: number, log: string[]): void {
  const view = root.addChild(new Container())
  view.position.set(430 + i * 105, 600 + Math.abs(i - 2) * 8)
  view.rotation = (i - 2) * 0.05
  view.zIndex = i
  const slide = view.addChild(new Container())
  const [top, bottom] = [['#d8304a', '#941338'], ['#1fa3ae', '#0c5d78'], ['#7a4cc2', '#452a83']][i % 3] ?? []
  const dye = new FillGradient({ type: 'linear', end: { x: 0, y: 1 }, textureSpace: 'local', colorStops: [{ offset: 0, color: top ?? '' }, { offset: 1, color: bottom ?? '' }] })
  onGone(() => dye.destroy())
  slide.addChild(new Graphics().poly([-58, -80, 56, -82, 60, 78, 0, 84, -61, 80]).fill(dye).stroke({ width: 4, color: colours.ink, join: 'round' }))
  slide.addChild(new Graphics().poly([-46, 18, -46, -40, -24, -66, 0, -74, 24, -66, 46, -40, 46, 18]).fill('#fff3d0').stroke({ width: 3, color: colours.ink }))
  slide.addChild(new Label(['Silly Price', 'Pour Tea', 'Lower Voice'][i % 3] ?? '', 'strong', { anchor: [0.5, 0.5], size: 17 })).y = 34
  slide.addChild(new Label(['+60  [back] 2', '[closer] 2', '[bead]  [eye]'][i % 3] ?? '', 'name', { anchor: [0.5, 0.5], size: 22, fill: '#ffe08a' })).y = 60

  const lift = motion.spring({ stiffness: 380, damping: 24, precision: 0.05, apply: (y) => { slide.y = y } })
  const lean = motion.spring({ stiffness: 140, damping: 9, precision: 0.0005, apply: (angle) => { slide.rotation = angle } })
  input.add(view, {
    name: `card:${i + 1}`, area: new Rectangle(-60, -82, 120, 166), command: `play${(i + 1) as 1}`,
    note: () => ({ title: 'Silly Price', text: 'You say a number. A pigeon falls off the roof.' }),
    look({ lit, down }) {
      lift.target = lit ? (down ? -14 : -22) : 0
      if (lit) lean.kick(random() < 0.5 ? -0.5 : 0.5)
    },
    drag({ phase, dx, dy }) {
      view.zIndex = phase === 'start' || phase === 'move' ? 10 : i
      if (phase === 'start') log.push(`drag card:${i + 1}`)
      if (phase === 'move') slide.x = dx
      if (phase === 'move') lift.target = dy
      if (phase === 'move') lift.settle()
      if (phase === 'end' || phase === 'cancel') {
        log.push(`${phase === 'end' ? 'drop' : 'cancel'} card:${i + 1}`)
        lift.target = 0
        motion.to(slide, { x: 0 }, 260, 'bump')
      }
    },
  })
}

export const partsScene = (log: string[]): SceneMaker => (context) => {
  const { root, motion, ui, feel, settings, stage, open, go } = context
  const price = new Counter({ value: 1376, edge: '#fff8e2' })
  const note = (title: string, text: string) => () => ({ title, text })

  function writeWords(): void {
    root.addChild(new Label('Every Part of the Stage', 'title')).position.set(40, 18)
    root.addChild(new Label('+60  [back] 2   [closer] 1   [bead]   [glass] +1   [eye]', 'name')).position.set(40, 92)
    const story = 'She looks at the next shop. Hard. Rıfat says: “This is my morning price.” (It is four in the afternoon.)'
    root.addChild(new Label(story, 'body', { width: 300, fill: colours.ink })).position.set(40, 140)
    root.addChild(new Label('Two stars. The tea was hot.', 'small', { fill: colours.ink })).position.set(40, 242)
    root.addChild(new Graphics().poly([500, 118, 516, 100, 790, 104, 786, 196, 514, 192, 498, 172]).fill('#fff3d0').stroke({ width: 4, color: colours.ink, join: 'round' }))
    root.addChild(price).position.set(645, 149)
  }

  function hangTags(): void {
    ui.tag({ name: 'shake', command: 'shake', label: 'Shake', dye: 'madder', x: 560, y: 250, note: note('Shake hands', 'Hold on for more. Hold on too long and they pull back.') })
    ui.tag({ name: 'sold', command: 'sold', label: 'Sold!', dye: 'saffron', x: 720, y: 250 })
    ui.tag({ name: 'favour', command: 'favour', label: 'Favour', dye: 'violet', x: 560, y: 350 })
    ui.tag({ name: 'cold', command: 'hand', label: 'Hand', dye: 'turquoise', x: 720, y: 350, enabled: false, note: note('Not yet', 'Nobody has offered a hand.') })
    ui.tag({ name: 'menu', command: 'menu', label: 'Menu', dye: 'indigo', x: 1190, y: 26, note: note('Menu', 'The shop can wait. It has waited since 1461.') })
    ui.tag({ name: 'plain', label: 'Another room', dye: 'leaf', x: 1100, y: 350, press: () => void go('plain') })
    ui.tag({ name: 'roll', label: 'Roll', dye: 'walnut', x: 890, y: 250, press: () => void price.roll(motion, price.value * 7 + 11) })
    ui.tag({ name: 'blow', label: 'Blow', dye: 'rose', x: 890, y: 350, press() {
      feel.shake(1)
      feel.flash(0.7)
      feel.hitStop(90)
    } })
    ui.tag({ name: 'full', label: 'Whole screen', dye: 'walnut', x: 1100, y: 250, press: stage.toggleFullscreen })
  }

  function setSwitches(): void {
    ui.slider({ name: 'music', label: 'Music', value: 0.6, x: 60, y: 326, change: (value) => log.push(`music ${value}`) })
    ui.toggle({ name: 'calm', label: 'Keep calm', on: settings.calm, x: 80, y: 372, change: (on) => { settings.calm = on } })
    ui.toggle({ name: 'flashes', label: 'Lamp may flash', on: !settings.noFlash, x: 260, y: 372, change: (on) => { settings.noFlash = !on } })
  }

  return {
    enter() {
      root.sortableChildren = true
      root.addChild(cloth(context, '#fffef2', '#ffe9a3', '#c46a80'))
      writeWords()
      hangTags()
      setSwitches()
      for (let i = 0; i < 5; i++) card(context, i, log)
    },
    command(command) {
      log.push(command)
      if (command === 'menu') void open('menu')
      return command !== 'back'
    },
  }
}

export const plainScene = (log: string[]): SceneMaker => (context) => ({
  enter() {
    const { root, ui, go } = context
    root.addChild(cloth(context, '#f2fff4', '#7fd6c2', '#1b2358'))
    root.addChild(new Label('Another Room', 'title', { anchor: [0.5, 0] })).position.set(640, 160)
    ui.tag({ name: 'home', command: 'back', label: 'Back to the parts', dye: 'saffron', x: 640, y: 250, press: () => void go('parts') })
  },
  leave: () => void log.push('left plain'),
})

export const menuScene = (log: string[]): SceneMaker => ({ root, ui, close }) => ({
  enter() {
    root.addChild(new Graphics().rect(-400, -400, 2100, 1500).fill({ color: '#12070f', alpha: 0.7 }))
    root.addChild(new Label('The shop can wait', 'title', { anchor: [0.5, 0] })).position.set(640, 150)
    ui.tag({ name: 'on', command: 'continue', label: 'Go on', dye: 'madder', x: 640, y: 240, press: close })
  },
  leave: () => void log.push('left menu'),
})

/** Plays a small story with `await`, to test hurrying from outside. */
export const scriptScene = (log: string[]): SceneMaker => (context) => {
  const { root, motion } = context
  const ball = new Graphics().circle(0, 0, 20).fill('#f6b01e')
  const story = async (): Promise<void> => void await motion.script(async (m) => {
    for (const x of [300, 600, 900]) {
      await m.to(ball, { x }, 400)
      log.push(`at ${ball.x}`)
      await m.wait(200)
    }
  })
  return {
    enter() {
      root.addChild(cloth(context, '#fbffff', '#a9ecdf', '#155a74'), ball)
      ball.position.set(100, 300)
      void story()
    },
    command(command) {
      if (command !== 'play1') return false
      motion.hurry()
      return true
    },
  }
}

export const brokenScene: SceneMaker = (context) => {
  let frames = 0
  return {
    enter: () => void context.root.addChild(cloth(context, '#fff4ec', '#ffb59a', '#6b1f5c')),
    update() {
      if (++frames > 3) throw new Error('the camel left')
    },
  }
}

/** Throws in the middle of drawing, as a destroyed texture would. */
export const unseenScene: SceneMaker = ({ root }) => ({
  enter() {
    const torn = root.addChild(new Graphics().circle(100, 100, 50).fill('#fff'))
    torn.context.destroy()
  },
})
