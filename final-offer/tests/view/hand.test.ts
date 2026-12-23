import { afterEach, describe, expect, it, vi } from 'vitest'
import { Card } from '../../src/view/card.ts'
import { lengths } from '../../src/view/haggle/journeys.ts'
import { layOut } from '../../src/view/haggle/pile.ts'
import { handRoom, meant, nudge, raisedAt, raisedSize, spotAt, stripOf } from '../../src/view/haggle/places.ts'
import { face, faces, table, type Table } from './hand-rig.ts'
import { failures } from './helpers.ts'

vi.mock('../../src/view/cards/paint.ts', () => import('./hand-paint.ts'))

afterEach(() => expect(failures).toEqual([]))

const counts = Array.from({ length: 10 }, (_, i) => i + 1)
const places = (count: number): number[] => Array.from({ length: count }, (_, i) => i)

describe('places in the hand', () => {
  it('has room for one to ten cards', () => {
    for (const count of counts) {
      const spots = places(count).map((place) => spotAt(place, count))
      expect(spots[0]!.x - 66).toBeGreaterThanOrEqual(handRoom.left)
      expect(spots.at(-1)!.x + 66).toBeLessThanOrEqual(handRoom.right)
      expect(spots.map(({ x }) => x)).toEqual(spots.map(({ x }) => x).toSorted((a, b) => a - b))
    }
  })

  it('lays five side by side and more on top of one another', () => {
    expect(spotAt(1, 5).x - spotAt(0, 5).x).toBeGreaterThan(132)
    expect(spotAt(1, 7).x - spotAt(0, 7).x).toBeLessThan(132)
  })

  it('shows a raised card whole, below the stage and inside the room', () => {
    for (const count of counts) for (const place of places(count)) {
      const { x, y, rotation } = raisedAt(place, count)
      expect(rotation).toBe(0)
      expect(y - 92.4 * raisedSize).toBeGreaterThanOrEqual(478)
      expect(y + 92.4 * raisedSize).toBeLessThanOrEqual(720)
      expect(x - 66 * raisedSize).toBeGreaterThanOrEqual(handRoom.left - 10)
      expect(x + 66 * raisedSize).toBeLessThanOrEqual(handRoom.right + 10)
    }
  })

  it('means one card at every point, whichever is raised', () => {
    for (const count of counts) for (const raised of [undefined, ...places(count)]) {
      for (let x = stripOf(0, count, raised).left; x < stripOf(count - 1, count, raised).right; x += 3) {
        expect(places(count).filter((place) => meant(place, count, raised, x, 600))).toHaveLength(1)
      }
    }
  })

  it('leaves every one of ten cards a strip that a finger can hit', () => {
    for (const raised of [undefined, ...places(10)]) for (const place of places(10)) {
      const { left, right } = stripOf(place, 10, raised)
      expect(right - left).toBeGreaterThan(44)
    }
  })

  it('does not flicker: the raised card keeps the finger that raised it, also a little beyond its border', () => {
    for (const count of counts) for (const place of places(count - 1)) {
      const { right } = stripOf(place, count)
      expect(meant(place, count, place, right + 3, 600)).toBe(true)
      expect(meant(place + 1, count, place + 1, right + 1, 600)).toBe(true)
    }
  })

  it('moves neighbours only where cards overlap', () => {
    expect(places(5).map((place) => nudge(place, 2, 5))).toEqual([0, 0, 0, 0, 0])
    expect(nudge(3, 4, 9)).toBeLessThan(0)
    expect(nudge(5, 4, 9)).toBeGreaterThan(0)
    expect(Math.abs(nudge(8, 4, 9))).toBeLessThan(Math.abs(nudge(5, 4, 9)))
  })
})

it('hides no card of ten behind a raised one', () => {
  for (const raised of places(10)) for (const place of places(9)) {
    if (place === raised) continue
    const leftOf = (index: number): number => spotAt(index, 10).x + nudge(index, raised, 10) - 66
    const { x } = raisedAt(raised, 10)
    const from = place > raised ? Math.max(leftOf(place), x + 66 * raisedSize) : leftOf(place)
    const to = place < raised ? Math.min(leftOf(place + 1), x - 66 * raisedSize) : leftOf(place + 1)
    expect(to - from, `${place} beside ${raised}`).toBeGreaterThan(16)
  }
})

describe('the hand', () => {
  it('leaves a gap and deals the next card into it', async () => {
    const { hand, pass, cards } = table()
    hand.show(faces(5))
    const before = cards()
    hand.play(2)
    expect(hand.uids).toEqual([1, 3, 4, 5])
    await pass(200)
    expect(cards()).toEqual(before.toSpliced(1, 1))
    hand.deal(face(6))
    expect(hand.uids).toEqual([1, 6, 3, 4, 5])
    await pass(1500)
    expect(cards()).toEqual(before)
  })

  it('fills several gaps from left to right, then the end', () => {
    const { hand } = table()
    hand.show(faces(5))
    hand.play(4)
    hand.throwAway(1)
    for (const uid of [6, 7, 8]) hand.deal(face(uid))
    expect(hand.uids).toEqual([6, 2, 3, 7, 5, 8])
  })

  it('closes gaps when no card comes', async () => {
    const { hand, pass, cards } = table()
    hand.show(faces(5))
    hand.pocket(3)
    hand.gather()
    await pass(1500)
    expect(cards().map(({ x }) => x)).toEqual(places(4).map((place) => Math.round(spotAt(place, 4).x * 10) / 10))
  })

  it('makes room for all before the first of many is dealt', async () => {
    const { hand, pass, cards } = table()
    hand.dealAll(faces(5))
    await pass(260)
    const [first] = cards()
    await pass(1500)
    expect(Math.abs(first!.x - cards()[0]!.x)).toBeLessThan(4)
    expect(cards().map(({ x }) => x)).toEqual(places(5).map((place) => Math.round(spotAt(place, 5).x * 10) / 10))
  })

  it('puts a copy beside its card, and into a gap if there is one', () => {
    const { hand } = table()
    hand.show(faces(4))
    hand.copy(2, face(9))
    expect(hand.uids).toEqual([1, 2, 9, 3, 4])
    hand.play(9)
    hand.copy(2, face(10))
    expect(hand.uids).toEqual([1, 2, 10, 3, 4])
  })

  it('lets two cards change places', async () => {
    const { hand, pass, cards } = table()
    hand.show(faces(5))
    const before = cards()
    hand.swap(1, 4)
    expect(hand.uids).toEqual([4, 2, 3, 1, 5])
    await pass(1500)
    expect(cards()).toEqual(before)
  })

  it('shows what it is told, and those who stay keep their places', () => {
    const { hand } = table()
    hand.show(faces(5))
    hand.show([face(5), face(2), face(8), face(9)])
    expect(hand.uids).toEqual([2, 5, 8, 9])
    hand.show([])
    expect(hand.uids).toEqual([])
  })

  const stories: Record<string, (hand: Table['hand']) => void> = {
    'a trick and its follower': (hand) => { hand.play(3); hand.deal(face(6)) },
    'five dealt cards': (hand) => { hand.show([]); hand.dealAll(faces(5, 10)) },
    'a mess': (hand) => {
      hand.swallow(1)
      hand.copy(4, face(11))
      hand.draught(2)
      hand.tear(5)
      hand.back(face(12))
      hand.swap(3, 12)
      hand.tie({ ...face(3), ribbon: 'red' })
      hand.change([face(3, '+400  [back] 1'), face(4, '+90')])
    },
  }
  for (const [name, story] of Object.entries(stories)) {
    it(`ends the same way whether it is hurried or not: ${name}`, async () => {
      const ends = await Promise.all([false, true].map(async (hurried) => {
        const { hand, context, pass, cards } = table()
        hand.show(faces(5))
        story(hand)
        if (hurried) {
          context.motion.hurry()
          expect(context.motion.busy).toBe(false)
        }
        await pass(hurried ? 900 : 2500)
        return { uids: hand.uids, cards: cards(), lines: hand.uids.map((uid) => hand.card(uid)?.face.line), things: hand.view.children.length }
      }))
      expect(ends[1]).toEqual(ends[0])
    })
  }

  it('leaves nothing behind when journeys are cancelled', async () => {
    const { hand, pass, cards } = table()
    hand.show(faces(5))
    const before = cards()
    await pass(100)
    const still = hand.view.children.length
    const ways = [hand.play(1), hand.swallow(2), hand.tear(3)]
    ways.push(...[6, 7, 8].map((uid) => hand.deal(face(uid))))
    await pass(lengths.play + 60)
    for (const way of ways) way.cancel()
    await pass(1500)
    expect(hand.uids).toEqual([6, 7, 8, 4, 5])
    expect(cards()).toEqual(before)
    expect(hand.view.children).toHaveLength(still)
  })

  it('never shows a wrong number after a roll was stopped', async () => {
    const { hand, pass } = table()
    hand.show(faces(3))
    const roll = hand.change([face(1, '+100  [back] 1'), face(3, '+200  [back] 1')])
    await pass(20)
    roll.cancel()
    await pass(1200)
    expect(hand.uids.map((uid) => hand.card(uid)?.shown)).toEqual(['+100  [back] 1', '+25  [back] 1', '+200  [back] 1'])
  })
})

describe('playing', () => {
  const middle = (place: number, count = 5): [number, number] => [spotAt(place, count).x, 600]

  it('plays by click, key and drag, and answers before anybody is asked', async () => {
    const { hand, input, log, pass } = table()
    hand.show(faces(5))
    const jump = vi.spyOn(Card.prototype, 'jump')
    input.pointer.move(...middle(1))
    input.pointer.down(...middle(1))
    expect(jump).toHaveBeenCalledTimes(1)
    expect(log.filter((line) => line.startsWith('play'))).toEqual([])
    input.pointer.up(...middle(1))
    expect(jump).toHaveBeenCalledTimes(1)
    input.key({ key: '4', code: 'Digit4' })
    expect(jump).toHaveBeenCalledTimes(2)
    input.key({ key: '%', code: 'Digit5', shiftKey: true })
    expect(jump).toHaveBeenCalledTimes(3)
    jump.mockRestore()
    input.pointer.down(...middle(0))
    input.pointer.move(500, 520)
    await pass(100)
    input.pointer.move(600, 300)
    input.pointer.up(600, 300)
    expect(log.filter((line) => /^(play|swallow|over)/.test(line))).toEqual(['play 2', 'play 4', 'swallow 5', 'over play 1', 'over undefined 1', 'play 1'])
  })

  it('swallows over the glass and swings back anywhere else', async () => {
    const { hand, input, log, pass, cards } = table({ focus: () => undefined })
    hand.show(faces(5))
    const before = cards()
    input.pointer.down(...middle(4))
    input.pointer.move(1200, 600)
    input.pointer.up(1200, 600)
    input.pointer.down(...middle(2))
    input.pointer.move(300, 560)
    await pass(200)
    expect(cards()[2]!.x).toBeLessThan(400)
    input.pointer.up(300, 560)
    input.pointer.leave()
    await pass(1500)
    expect(log).toEqual(['over swallow 5', 'over undefined 5', 'swallow 5'])
    expect(cards()).toEqual(before)
  })

  it('does not play when the drag is taken away from the player', () => {
    const { hand, input, log } = table({ focus: () => undefined })
    hand.show(faces(5))
    input.pointer.down(...middle(2))
    input.pointer.move(600, 200)
    input.pointer.cancel()
    expect(log).toEqual(['over play 3', 'over undefined 3'])
  })

  it('does not let a double click play the card that comes after', async () => {
    const { hand, input, log, pass } = table({ focus: () => undefined, play: (uid) => { log.push(`play ${uid}`); hand.play(uid); hand.deal(face(uid + 10)) } })
    hand.show(faces(5))
    const click = (): void => {
      input.pointer.down(...middle(2))
      input.pointer.up(...middle(2))
    }
    click()
    await pass(90)
    click()
    expect(log).toEqual(['play 3'])
    await pass(300)
    click()
    expect(log).toEqual(['play 3', 'play 13'])
  })

  it('raises the new card under a resting mouse and tells of every change once', async () => {
    const { hand, input, log, pass } = table()
    hand.show(faces(5))
    input.pointer.move(...middle(2))
    await pass(30)
    input.pointer.move(...middle(3))
    await pass(30)
    hand.play(4)
    await pass(30)
    hand.deal(face(6))
    await pass(600)
    expect(log).toEqual(['focus 3', 'focus 4', 'focus undefined', 'focus 6'])
  })

  it('follows the keyboard: after a trick the next one is chosen', async () => {
    const { hand, input, log, pass } = table({ play: (uid) => { log.push(`play ${uid}`); hand.play(uid) } })
    hand.show(faces(5))
    input.key({ key: 'Tab', code: 'Tab' })
    input.key({ key: 'ArrowRight', code: 'ArrowRight' })
    await pass(30)
    input.key({ key: 'Enter', code: 'Enter' })
    await pass(30)
    input.key({ key: 'i', code: 'KeyI' })
    expect(log).toEqual(['focus 2', 'play 2', 'focus 3', 'inspect 3'])
  })

  it('cannot be played while something else has the stage', () => {
    const { hand, input, log } = table({ focus: () => undefined })
    hand.show(faces(5))
    hand.resting = true
    input.key({ key: '1', code: 'Digit1' })
    input.key({ key: '!', code: 'Digit1', shiftKey: true })
    input.pointer.down(...middle(2))
    input.pointer.move(600, 200)
    input.pointer.up(600, 200)
    expect(log).toEqual([])
    hand.resting = false
    input.key({ key: '1', code: 'Digit1' })
    expect(log).toEqual(['play 1'])
  })
})

describe('the pile on the cloth', () => {
  const mixed = [...faces(3), { ...face(4), name: 'Pour Tea', type: 'CHARM' as const }, { ...face(5), name: 'Absolutely Genuine' }, { ...face(6), name: 'Really?', junk: true }]

  it('is sorted by kind and name, whatever order it comes in', () => {
    const order = (list: typeof mixed): number[] => layOut(list).spots.map(({ face: { uid } }) => uid)
    expect(order(mixed)).toEqual([5, 1, 2, 3, 4, 6])
    expect(order(mixed.toReversed())).toEqual(order(mixed))
    expect(layOut(mixed).groups.map(({ kind, count }) => `${kind} ${count}`)).toEqual(['PRICE 4', 'CHARM 1', 'JUNK 1'])
  })

  it('lays few tricks in full size and many without one on the other', () => {
    expect(layOut(mixed).size).toBe(1)
    const { size, spots, height } = layOut(faces(60))
    expect(size).toBeLessThan(1)
    expect(new Set(spots.map(({ x, y }) => `${x} ${y}`)).size).toBe(60)
    expect(height).toBeGreaterThan(720)
    expect(layOut([])).toMatchObject({ spots: [], groups: [], height: 0 })
  })
})
