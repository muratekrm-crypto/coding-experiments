// The door and the street behind it. Whoever leaves walks behind the wall, past the light, and is gone.
import { Container } from 'pixi.js'
import { shop } from '../../art/sets/shop.ts'
import type { Motion, Motions } from '../engine/index.ts'
import type { Hides } from './hides.ts'
import { doorBox } from './place.ts'

export interface Door {
  /** Street and leaf, behind whoever walks through. */
  readonly behind: Container
  /** Wall and steps, in front of them. */
  readonly front: Container
  /** 0 is shut, 1 is wide open. */
  readonly open: number
  swing(open: number, ms?: number): Motion
}

/** An open leaf is seen from its edge. */
const edgeOn = 0.16

export function createDoor({ hides, motion }: { hides: Hides; motion: Motions }): Door {
  const behind = new Container()
  behind.addChild(hides.sprite(shop.street))
  const leaf = behind.addChild(hides.sprite(shop.leaf))
  leaf.position.set(doorBox.x + doorBox.w + 1, doorBox.y + doorBox.h)
  const front = new Container()
  front.addChild(hides.sprite(shop.wall), hides.sprite(shop.steps))
  const state = { open: 0.86 }
  const show = (): void => {
    // The leaf turns on its hinge: what we see of it is the cosine of the angle, and its free edge comes towards us.
    const turned = Math.cos((Math.min(1.12, Math.max(0, state.open)) * Math.PI) / 2)
    leaf.scale.set(edgeOn + (1.06 - edgeOn) * turned, 1 + 0.03 * (1 - turned))
  }
  show()
  return {
    behind, front,
    get open() { return state.open },
    swing(open, ms = 340) {
      const from = state.open
      return motion.tween(ms, (t) => {
        state.open = from + (open - from) * t
        show()
      }, 'bump')
    },
  }
}
