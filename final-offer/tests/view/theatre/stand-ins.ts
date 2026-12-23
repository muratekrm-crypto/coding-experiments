// The theatre without a canvas: pictures are empty containers, words have no size.
import { Container } from 'pixi.js'
import type { Hides, Skin } from '../../../src/view/theatre/hides.ts'

export class Label extends Container {
  text: string

  constructor(text: string) {
    super()
    this.text = text
  }
}

export const hides = {
  sprite: () => new Container(),
  own: () => ({}) as Skin,
  ownSprite: () => new Container(),
} as unknown as Hides

export class FocusFilter {
  presence = 1
  ghost = 0
  view: unknown
  destroy(): void { this.presence = 1 }
}
