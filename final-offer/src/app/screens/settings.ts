import { Rectangle } from 'pixi.js'
import { Label, type SceneMaker } from '../../view/engine/index.ts'
import { speeds, type Bus, type Speed } from '../settings.ts'
import { bringRun, dusk, takeRunAlong, type Shop } from './parts.ts'

const buses: [Bus, string][] = [['master', '[sound] Everything'], ['music', '[music] Music'], ['effects', 'Noises'], ['voices', '[voice] Voices']]
const seedArea = new Rectangle(-70, -14, 140, 28)
const speedWords = (speed: Speed): string => `${speed === 'skip' ? 'Skip' : `× ${speed}`}`

/** Everything works the moment it is touched; there is nothing to confirm. */
export const settingsScene = (shop: Shop): SceneMaker => ({ root, ui, input, stage, settings: engine, close, onGone }) => ({
  enter() {
    const { game, settings, fullscreen } = shop
    root.addChild(dusk(stage, 0.95))
    root.addChild(new Label('Settings', 'title', { anchor: [0.5, 0.5] })).position.set(640, 92)

    buses.forEach(([bus, label], i) => ui.slider({
      name: `volume:${bus}`, label, value: settings.choices.volumes[bus], width: 300, x: 230, y: 210 + i * 78,
      change: (value) => settings.change({ volumes: { [bus]: value } }),
    }))

    const toggle = (name: string, label: string, on: boolean, y: number, change: (on: boolean) => void) => ui.toggle({ name, label, on, x: 720, y, change })
    toggle('calm', 'Less movement', engine.calm, 160, (calm) => settings.change({ calm }))
    toggle('noflash', 'No flashes', engine.noFlash, 238, (noFlash) => settings.change({ noFlash }))
    toggle('largetext', 'Larger words', engine.largeText, 316, (largeText) => settings.change({ largeText }))
    const full = toggle('fullscreen', fullscreen.possible ? 'Full screen' : 'Full screen (not in this window)', fullscreen.on, 394, fullscreen.want)
    full.enabled = fullscreen.possible
    onGone(fullscreen.watch(() => { if (!full.view.destroyed) full.on = fullscreen.on }))

    root.addChild(new Label('Speed', 'strong', { anchor: [0.5, 0.5] })).position.set(1085, 172)
    const speed = ui.tag({
      name: 'speed', label: speedWords(settings.choices.speed), dye: 'turquoise', x: 1085, y: 192, width: 150,
      press() {
        settings.change({ speed: speeds[(speeds.indexOf(settings.choices.speed) + 1) % speeds.length]! })
        speed.label = speedWords(settings.choices.speed)
      },
    })

    let sure = false
    const anew = ui.tag({
      name: 'newrun', label: 'New run', dye: 'madder', x: 250, y: 555, width: 210,
      note: () => ({ title: 'New run', text: 'The run you are playing ends. Nobody keeps it.' }),
      press() {
        if (!sure) {
          sure = true
          anew.label = 'End this one?'
          return
        }
        game.again()
        close()
      },
    })
    ui.tag({ name: 'copy', label: 'Take the run', dye: 'indigo', x: 500, y: 555, press: () => takeRunAlong(shop) })
    ui.tag({ name: 'bring', label: 'Bring a run', dye: 'indigo', x: 730, y: 555, press: () => bringRun(shop, close) })
    ui.tag({ name: 'close', label: '[return] Back to the shop', command: 'back', dye: 'saffron', x: 1010, y: 555, press: close })

    const seed = root.addChild(new Label(`[seed] ${game.setup.seed}`, 'small', { anchor: [0.5, 0.5] }))
    seed.position.set(640, 138)
    input.add(seed, { name: 'seed', area: seedArea, note: () => ({ title: 'The seed of this run', text: 'The same seed brings the same customers through the same door.' }) })
  },
})
