// The counter: goods on top, glasses in its niches, and whatever has been thrown in on a heap between them.
import { Container, type Sprite } from 'pixi.js'
import { goodsArt } from '../../art/index.ts'
import { boxOfArt } from '../../art/hide.ts'
import { prop } from '../../art/props.ts'
import { people } from '../../art/sets/people.ts'
import { shop } from '../../art/sets/shop.ts'
import type { Motion, Motions } from '../engine/index.ts'
import { focusPull } from './focus.ts'
import type { Hides } from './hides.ts'
import { goodsAt } from './place.ts'

export interface Counter {
  readonly view: Container
  /** Puts something on the counter, or takes it away with null. */
  goods(id: string | null): Motion
  glasses(full: number, empty: number): void
  extras(list: readonly unknown[] | number): void
  /** Middle of a glass, of the goods or of the heap, for things that fly there. */
  spot(what: 'goods' | 'extras' | number): { x: number; y: number }
}

const glassSize = 0.4
const goodsHeight = 92
/** A heap that stays a heap: rows of four, three, two, one. */
const heap = [4, 3, 2, 1].flatMap((n, row) => Array.from({ length: n }, (_, i) => ({ x: 112 + (i - (n - 1) / 2) * 27, y: goodsAt.y - row * 19 })))

export function createCounter({ hides, motion, sharpness }: { hides: Hides; motion: Motions; sharpness: () => number }): Counter {
  const view = new Container()
  const glassViews = view.addChild(new Container())
  view.addChild(hides.sprite(shop.counter))
  const pile = view.addChild(new Container())
  const shelf = view.addChild(new Container())
  shelf.position.set(goodsAt.x, goodsAt.y)
  let on: Container | undefined
  const glasses: { sprite: Sprite; full: boolean }[] = []

  function addGlass(full: boolean, place: { x: number; y: number }): Sprite {
    const sprite = glassViews.addChild(hides.sprite(prop(full ? 'glass' : 'emptyglass'), { size: glassSize }))
    sprite.position.set(place.x, place.y - 3)
    sprite.scale.set(glassSize)
    return sprite
  }

  return {
    view,
    goods(id) {
      const old = on
      on = undefined
      const steps: (() => Motion | void)[] = []
      if (old) steps.push(() => focusPull(motion, old, { sharpness: sharpness(), from: 1, to: 0, ms: 220, faint: 0 }), () => old.destroy({ children: true }))
      if (id) {
        const art = goodsArt[id]?.art
        if (!art) throw new Error(`theatre: no goods "${id}"`)
        const box = boxOfArt(art)
        const size = Math.min(1, goodsHeight / box.h, 104 / box.w)
        const thing = new Container({ children: [hides.sprite(art, { size })], scale: size })
        on = thing
        steps.push(() => { shelf.addChild(thing) }, () => focusPull(motion, thing, { sharpness: sharpness(), ms: 360 }))
      }
      return motion.sequence(...steps)
    },
    glasses(full, empty) {
      const wanted = Array.from({ length: Math.min(full + empty, shop.niches.length) }, (_, i) => i < full)
      while (glasses.length > wanted.length) glasses.pop()!.sprite.destroy()
      wanted.forEach((isFull, i) => {
        const known = glasses[i]
        if (known?.full === isFull) return
        const sprite = addGlass(isFull, shop.niches[i]!)
        const old = known?.sprite
        glasses[i] = { sprite, full: isFull }
        if (old) {
          // Drunk: the glass jumps and comes down empty.
          old.destroy()
          sprite.y -= 9
          motion.to(sprite, { y: sprite.y + 9 }, 240, 'bump')
        } else {
          sprite.alpha = 0
          sprite.scale.set(glassSize * 1.6)
          motion.to(sprite, { alpha: 1 }, 160)
          motion.to(sprite.scale, { x: glassSize, y: glassSize }, 260, 'bump')
        }
      })
    },
    extras(list) {
      const wanted = Math.min(typeof list === 'number' ? list : list.length, heap.length)
      while (pile.children.length > wanted) pile.children.at(-1)!.destroy()
      while (pile.children.length < wanted) {
        const i = pile.children.length
        const { x, y } = heap[i]!
        const thing = pile.addChild(hides.sprite(people.extras[(i * 5 + 2) % people.extras.length]!))
        thing.position.set(x, y - 46)
        thing.rotation = ((i * 37) % 11) / 60 - 0.09
        thing.alpha = 0
        motion.to(thing, { alpha: 1 }, 90)
        motion.to(thing, { y }, 260, 'bump')
      }
    },
    spot(what) {
      if (what === 'goods') return { x: goodsAt.x, y: goodsAt.y - 44 }
      if (what === 'extras') return { x: 112, y: goodsAt.y - 24 }
      const { x, y } = shop.niches[Math.min(what, shop.niches.length - 1)]!
      return { x, y: y - 18 }
    },
  }
}
