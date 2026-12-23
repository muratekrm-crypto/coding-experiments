import { describe, expect, it } from 'vitest'
import { createRig, type Rig } from '../../src/art/rig.ts'
import type { FigureDef, Part, Sheet } from '../../src/art/types.ts'

const block: Sheet = { d: 'M-10,-60L10,-60L10,0L-10,0Z', dye: 'madder' }
const plank: Sheet = { d: 'M-6,-6L6,-6L6,50L-6,50Z', dye: 'saffron' }

const parts: Part[] = [
  { id: 'body', at: [0, -40], art: block },
  { id: 'head', on: 'body', at: [0, -60], art: { shut: block, open: plank } },
  { id: 'armA', on: 'body', at: [0, -50], art: plank },
  { id: 'handA', on: 'armA', at: [0, 50], art: { open: plank, fist: block } },
  { id: 'propBag', on: 'handA', at: [0, 10], art: plank, hang: true },
  { id: 'pupil', on: 'head', at: [4, -30], art: plank, travel: [6, 4] },
]
const figure: FigureDef = { id: 'test', name: 'Test', tall: 200, parts, breath: [0, 0] }
const pair: FigureDef = {
  ...figure,
  parts: [...parts, { id: 'stand2', at: [80, 0], late: 0.3 }, { id: 'body2', on: 'stand2', at: [0, -20], art: block }],
}

const picture = (rig: Rig) => rig.shown.map(({ piece, m }) => ({ piece, m: m.map((v) => +v.toFixed(6)) }))
const angle = (rig: Rig, id: string) => { const m = rig.find(id); return (Math.atan2(m[1], m[0]) * 180) / Math.PI }
const run = (rig: Rig, seconds: number) => { for (let t = 0; t < seconds; t += 1 / 60) rig.step(1 / 60) }

describe('the rig', () => {
  it('plays the same story at any frame rate', () => {
    const play = (dt: number) => {
      const rig = createRig(figure)
      rig.setMood('delighted')
      rig.kick('hop')
      rig.travel(120, 0.6)
      for (let i = 0; i < Math.round(1.5 / dt); i++) rig.step(dt)
      return picture(rig)
    }
    expect(play(1 / 30)).toEqual(play(1 / 120))
    expect(play(1 / 60)).toEqual(play(1 / 120))
  })

  it.each(['hop', 'gasp', 'shrug', 'lean', 'sip', 'shout', 'nod', 'shake', 'stagger', 'faint', 'wave', 'laugh', 'bow'])('comes to rest after %s', (act) => {
    const rig = createRig(figure)
    const before = picture(rig)
    rig.kick(act)
    run(rig, 0.2)
    expect(picture(rig)).not.toEqual(before)
    run(rig, 8)
    rig.shown.forEach(({ m }, i) => m.forEach((v, k) => expect(v).toBeCloseTo(before[i]!.m[k]!, 1)))
  })

  it('settles where the springs would end', () => {
    const [slow, fast] = [createRig(figure), createRig(figure)]
    for (const rig of [slow, fast]) rig.setMood('tempted')
    run(slow, 8)
    fast.settle()
    expect(angle(slow, 'body')).toBeCloseTo(angle(fast, 'body'), 1)
    expect(angle(slow, 'handA')).toBeCloseTo(angle(fast, 'handA'), 1)
  })

  it('hops along and counts its landings', () => {
    const rig = createRig(figure)
    rig.travel(-210, 0.9)
    run(rig, 0.15)
    expect(rig.find('stand')[5]).toBeLessThan(-4)
    run(rig, 1)
    expect(rig.x).toBeCloseTo(-210)
    expect(rig.landings).toBe(3)
  })

  it('moves the body before the head, and lets a bag hang', () => {
    const rig = createRig(figure)
    const tilt = () => angle(rig, 'head') - angle(rig, 'body')
    const before = tilt()
    rig.strike({ turn: { body: 40 } })
    run(rig, 0.05)
    expect(angle(rig, 'body')).toBeGreaterThan(5)
    expect(tilt()).toBeLessThan(before - 3)
    run(rig, 6)
    expect(tilt()).toBeCloseTo(before, 0)
    expect(angle(rig, 'propBag')).toBeCloseTo(0, 0)
  })

  it('lets a second figure react late', () => {
    const rig = createRig(pair)
    const before = angle(rig, 'body2')
    rig.setMood('offended')
    run(rig, 0.25)
    expect(angle(rig, 'body2')).toBeCloseTo(before, 1)
    expect(Math.abs(angle(rig, 'body') - before)).toBeGreaterThan(2)
    run(rig, 5)
    expect(angle(rig, 'body2')).toBeCloseTo(angle(rig, 'body'), 0)
  })

  it('swaps pieces, looks around and forgets both', () => {
    const rig = createRig(figure)
    const piece = () => rig.shown.find((s) => s.part.id === 'handA')!.piece
    const eyes = () => rig.find('pupil')[4] - rig.find('head')[4]
    const [hand, ahead] = [piece(), eyes()]
    rig.swap('handA', 'fist')
    rig.look([-1, 0])
    rig.settle()
    expect(piece()).toBe('fist')
    expect(eyes()).toBeLessThan(ahead)
    rig.swap('handA', null)
    rig.look(null)
    rig.settle()
    expect(piece()).toBe(hand)
    expect(eyes()).toBeCloseTo(ahead)
  })

  it.each<[string, Part[]]>([
    ['tied to "neck"', [{ id: 'head', on: 'neck', at: [0, 0] }]],
    ['two parts', [{ id: 'head', at: [0, 0] }, { id: 'head', at: [0, 0] }]],
  ])('says what is wrong with a figure: %s', (message, wrong) => {
    expect(() => createRig({ ...figure, parts: wrong })).toThrow(message)
  })

  it('knows no act by a wrong name', () => {
    expect(() => createRig(figure).kick('moonwalk')).toThrow('no act "moonwalk"')
  })
})
