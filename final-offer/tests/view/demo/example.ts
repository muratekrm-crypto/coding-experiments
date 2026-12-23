import { Container, FillGradient, Graphics, Rectangle } from 'pixi.js'
import { colours, Counter, Label, type SceneMaker } from '../../../src/view/engine/index.ts'

export const teaScene: SceneMaker = ({ root, ui, input, motion, feel, go, onGone }) => {
  const sips = new Counter({ look: 'title' })
  const glass = new Container()
  const tea = new Graphics()
  let full = true

  /** One story, told in order. A second press hurries it to its end instead of waiting. */
  const drink = () => motion.script(async (m) => {
    full = false
    await m.parallel(m.to(glass, { rotation: -0.5, y: 330 }, 260), m.to(tea.scale, { y: 0 }, 420, 'in'))
    feel.shake(0.4)
    sips.roll(m, sips.value + 3)
    await m.to(glass, { rotation: 0, y: 360 }, 300, 'bump')
  })

  function pour(): void {
    motion.hurry()
    full = true
    motion.to(tea.scale, { y: 1 }, 500, 'inOut')
  }

  return {
    enter() {
      const light = new FillGradient({ type: 'linear', end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: '#ffc65c' }, { offset: 1, color: '#a23b6b' }] })
      onGone(() => light.destroy())
      root.addChild(new Graphics().rect(0, 0, 1280, 720).fill(light))

      tea.poly([-26, 0, 26, 0, 25, -40, 37, -90, -37, -90, -25, -40]).fill('#b5401a')
      tea.y = 50
      const shape = new Graphics().poly([-46, -60, 46, -60, 28, 10, 34, 56, -34, 56, -28, 10]).fill({ color: colours.bone, alpha: 0.35 }).stroke({ width: 4, color: colours.ink, join: 'round' })
      glass.addChild(tea, shape)

      // The place to touch stands still; the glass inside it moves.
      const place = root.addChild(new Container({ children: [glass] }))
      glass.position.set(640, 360)
      input.add(place, { name: 'glass', area: new Rectangle(590, 290, 100, 130), press: pour, note: () => ({ title: 'Tea', text: full ? 'Too hot to drink. It always is.' : 'Empty. That is not allowed here.' }) })

      root.addChild(new Label('Sips today', 'name', { anchor: [0.5, 0.5] })).position.set(640, 130)
      root.addChild(sips).position.set(640, 180)
      ui.tag({ name: 'drink', command: 'continue', label: 'Drink', dye: 'madder', x: 540, y: 480 })
      ui.tag({ name: 'leave', command: 'back', label: 'Back to work', dye: 'indigo', x: 740, y: 480, press: () => void go('parts') })
    },
    command(command) {
      if (command !== 'continue') return false
      motion.hurry()
      if (full) drink()
      return true
    },
  }
}
