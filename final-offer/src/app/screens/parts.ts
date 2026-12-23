import { Container, Graphics } from 'pixi.js'
import type { Stage } from '../../view/engine/index.ts'
import { unseal, type Drawer } from '../document.ts'
import type { Fullscreen } from '../fullscreen.ts'
import type { Controller } from '../game.ts'
import { openLetter } from '../letter.ts'
import { savedRun, type SavedRun } from '../savedrun.ts'
import type { SettingsDesk } from '../settings.ts'

/** What the screens of the shell work with. */
export interface Shop {
  game: Controller
  runs: Drawer<SavedRun>
  settings: SettingsDesk
  fullscreen: Fullscreen
}

/** Puts out the lamps behind a scene that lies on top; it covers the window, whatever its shape. */
export function dusk({ view }: Stage, alpha = 0.78): Container {
  const { x, y, width, height } = view.visible
  return new Graphics().rect(x - 200, y - 200, width + 400, height + 400).fill({ color: '#0d060f', alpha })
}

export function takeRunAlong({ runs }: Shop): void {
  openLetter(document.body, { title: 'Your run', words: 'All of it is in these letters. Bring them back whenever you like.', text: runs.text })
}

export function bringRun({ game }: Shop, done: () => void): void {
  openLetter(document.body, {
    title: 'Bring a run',
    words: 'Put the letters of a run in here. It takes the place of the one you are playing.',
    hand(text) {
      try {
        game.load(unseal(savedRun, text))
      } catch {
        return 'Nobody here can read this. Is all of it there, from the first bracket to the last?'
      }
      done()
      return undefined
    },
  })
}
