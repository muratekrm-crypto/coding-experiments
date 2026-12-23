import { describe, expect, it } from 'vitest'
import { placed, sheets } from '../../src/art/art.ts'
import { cardLayout } from '../../src/art/frame.ts'
import { hand, handNames } from '../../src/art/hands.ts'
import { boxOfArt } from '../../src/art/hide.ts'
import { figures, goodsArt, ribbons, shopSigns, slides } from '../../src/art/index.ts'
import { curve, flatten, limb, loop, placesAlong } from '../../src/art/path.ts'
import { prop, propNames } from '../../src/art/props.ts'
import type { Art, SlideItem } from '../../src/art/types.ts'
import { themes } from '../../src/content/index.ts'

const isCut = (art: Art) => sheets(art).every(({ d }) => flatten(d).every((run) => run.closed && run.pts.length > 3))

describe('paths', () => {
  it('closes loops and limbs and leaves curves open', () => {
    expect(flatten(loop('0,0 40,0! 40,40 0,40'))[0]!.closed).toBe(true)
    expect(flatten(limb([[0, 0, 5], [50, 0, 8]]))[0]!.closed).toBe(true)
    expect(flatten(curve('0,0 40,10 80,0'))[0]!.closed).toBe(false)
  })

  it('sets holes evenly, and round a closed path without a seam', () => {
    const square = flatten('M0,0L100,0L100,100L0,100Z')[0]!
    const places = placesAlong(square, 19)
    expect(places.length).toBe(21)
    expect(placesAlong(flatten('M0,0L100,0')[0]!, 10).length).toBeGreaterThan(9)
  })

  it('places art where it is told', () => {
    const [moved] = placed({ d: 'M0,0L10,0L10,20L0,20Z', dye: 'madder', holes: [{ x: 10, y: 0, r: 2 }] }, { x: 100, y: 50, turn: 90, size: 2 })
    expect(moved!.holes![0]).toMatchObject({ x: 100, y: 70, r: 4, turn: 90 })
  })
})

describe('the library', () => {
  it.each(handNames)('hand %s starts at the wrist and points forward', (name) => {
    const art = hand(name), box = boxOfArt(art)
    expect(isCut(art)).toBe(true)
    expect(box.x).toBeGreaterThan(-20)
    expect(box.x + box.w).toBeGreaterThan(60)
  })

  it.each(propNames)('prop %s is cut from closed outlines', (name) => expect(isCut(prop(name))).toBe(true))
})

describe('goods', () => {
  it.each(Object.values(goodsArt).map((def) => [def.id, def.art] as const))('%s stands on the ground and fits a hand', (_, art) => {
    const box = boxOfArt(art)
    expect(isCut(art)).toBe(true)
    expect(Math.abs(box.y + box.h)).toBeLessThan(10)
    expect(box.h).toBeGreaterThan(50)
    expect(box.h).toBeLessThan(170)
  })
})

describe('ribbons and shop signs', () => {
  it('has twelve ribbons that hang from the slits and leave the name of the card alone', () => {
    expect(Object.keys(ribbons).length).toBe(12)
    for (const { art } of Object.values(ribbons)) {
      const box = boxOfArt(art), { ribbon, name } = cardLayout
      expect(isCut(art)).toBe(true)
      expect(ribbon.x + box.x).toBeGreaterThan(-6)
      expect(ribbon.y + box.y + box.h).toBeLessThan(name.y - name.h)
    }
  })

  it('has a shop sign for every theme, all of about one size', () => {
    expect(Object.keys(shopSigns).sort()).toEqual([...themes].sort())
    for (const { art } of Object.values(shopSigns)) {
      const box = boxOfArt(art)
      expect(isCut(art)).toBe(true)
      expect(box.w).toBeLessThan(185)
      expect(box.y + box.h).toBeLessThan(140)
    }
  })
})

describe('slides', () => {
  const items = Object.values(slides).flatMap((def) => [...(def.far ?? []), ...def.scene].map((item): [string, SlideItem] => [def.id, item]))

  it.each(items.filter(([, item]) => 'bust' in item))('%s shows somebody we know', (_, item) => {
    if (!('bust' in item)) return
    const ids = figures[item.bust]?.parts.map((part) => part.id)
    expect(ids).toBeDefined()
    for (const id of item.hide ?? []) expect(ids).toContain(id)
  })
})
