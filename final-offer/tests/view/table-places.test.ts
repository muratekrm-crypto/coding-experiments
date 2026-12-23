import { describe, expect, it } from 'vitest'
import { figures } from '../../src/art/index.ts'
import { createRig } from '../../src/art/rig.ts'
import { faceOf, findPlace, never, overlap, type Face, type Place, type Rect } from '../../src/view/haggle/places.ts'
import { breakLine, readingTime } from '../../src/view/haggle/speech.ts'

const tag: Rect = { x: 484, y: 0, width: 312, height: 142 }
const places: readonly Place[] = ['front', 'frontHigh', 'aboveFront', 'above', 'aboveBehind', 'behindHigh', 'frontLow']
const person = (id: string, x: number, y: number, facing: 1 | -1): Face => faceOf({ rig: createRig(figures[id]!, 'curious'), x, y, size: 0.86, facing })

describe('faces', () => {
  it('are found at the head, and the words come out in front', () => {
    const rifat = person('rifat', 92, 447, 1)
    expect(rifat.box.y).toBeGreaterThan(rifat.body.y)
    expect(rifat.box.y + rifat.box.height).toBeLessThan(300)
    expect(rifat.mouth.x).toBeGreaterThan(rifat.box.x + rifat.box.width / 2)
    const looker = person('looker', 766, 409, -1)
    expect(looker.mouth.x).toBeLessThan(looker.box.x + looker.box.width / 2)
  })
})

describe('strips', () => {
  const keeper = person('rifat', 92, 447, 1)
  for (const id of ['looker', 'kid', 'auntie']) for (const tile of [0, 1, 2, 3, 4, 5]) {
    it(`never cover a face or the price: ${id} on tile ${tile}`, () => {
      const guest = person(id, 334 + tile * 144, 409, -1)
      for (const [speaker, other] of [[keeper, guest], [guest, keeper]] as const) {
        const { box } = findPlace(speaker, { width: 274, height: 66 }, places, [{ rects: [tag, other.box], cost: never }, { rects: [other.body], cost: 3 }])
        for (const rect of [speaker.box, other.box, tag]) expect(overlap(box, rect)).toBe(0)
      }
    })
  }

  it('stay where they are while nothing is in the way', () => {
    const guest = person('looker', 766, 409, -1)
    const last = { place: 'frontHigh', shift: 0 } as const
    expect(findPlace(guest, { width: 120, height: 40 }, places, [], last).spot).toEqual(last)
  })

  it('break a line where one takes a breath', () => {
    expect(breakLine('“Tea. No, no, you already said yes.”')).toBe('“Tea. No, no,\nyou already said yes.”')
    expect(breakLine('“I’m just looking at the number. It’s a lot of number.”')).toBe('“I’m just looking at the number.\nIt’s a lot of number.”')
    expect(breakLine('“She says get it, but look sad.”').split('\n')).toHaveLength(2)
  })

  it('stay between 1.6 and 2.6 seconds', () => {
    expect(readingTime('“Half.”')).toBe(1600)
    expect(readingTime('one two three four five six')).toBeGreaterThan(1600)
    expect(readingTime('a line with far more words in it than anybody should ever say at once')).toBe(2600)
  })
})
