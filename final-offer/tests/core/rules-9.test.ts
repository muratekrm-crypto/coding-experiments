import { describe, expect, it } from 'vitest'
import { clone, newRun, register, startHaggle } from '../../src/core/index.ts'
import type { Hand } from '../../src/core/index.ts'
import { table } from '../kit.ts'
import { everyday } from './fixtures/everyday.ts'
import { customer, goods, regular, ribbon, season, trick } from './fixtures/probe.ts'

register(everyday)
const said: string[] = []
const says = (who: string) => ({ bead() { said.push(who) }, afterTrick() { said.push(who) } })
trick('lasting1', { quick: true, play(t) { t.stays() }, rule: { afterTrick: says('first trick').afterTrick } })
trick('lasting2', { quick: true, play(t) { t.stays() }, rule: { afterTrick: says('second trick').afterTrick } })
trick('back5', { quick: true, play(t) { t.back(5) } })

describe('9 Order', () => {
  it('the customer, the goods, the keeper, stools from left to right, the season, lasting tricks, the ribbon', () => {
    customer('says', { afterTrick: says('customer').afterTrick })
    goods('says', { afterTrick: says('goods').afterTrick })
    regular('left', { afterTrick: says('left stool').afterTrick })
    regular('right', { afterTrick: says('right stool').afterTrick })
    season('says', { afterTrick: says('season').afterTrick })
    ribbon('says', { rule: { afterTrick: says('ribbon').afterTrick } })
    register({ keepers: { says: { id: 'says', name: '', shop: '', signature: '', text: '', rule: { afterTrick: says('keeper').afterTrick } } } })
    const t = table({ cust: 'says', goods: 'says', keeper: 'says', stools: ['left', 'right'], seasons: ['says'], hand: ['lasting2', 'lasting1', 'nod+says'] })
    t.play('lasting1').play('lasting2')
    said.length = 0
    t.play('nod+says')
    expect(said).toEqual(['customer', 'goods', 'keeper', 'left stool', 'right stool', 'season', 'first trick', 'second trick', 'ribbon'])
  })

  it('if two want to stop the same thing, the first one does and the second one is not used up', () => {
    const t = table({ stools: ['looker', 'second'], hand: ['back5', 'back5', 'back5'], tile: 5 })
    regular('second', { leave(h) { if (h.mem.used) return false; h.mem.used = true; return true } })
    const both = table({ stools: ['looker', 'second'], hand: ['back5', 'back5', 'back5'], tile: 5 }).play('back5')
    expect(both.saw({ e: 'blocked', by: 'gift:looker' })).toBe(true)
    expect(both.all('blocked')).toHaveLength(1)
    expect(both.play('back5').saw({ e: 'blocked', by: 'gift:second' })).toBe(true)
    expect(both.play('back5').phase).toBe('last')
    expect(t.phase).toBe('talk')
  })

  it('a rule has its own memory for this customer, and one for the whole run', () => {
    goods('counting', { bead(h) { h.mem.n = (h.mem.n ?? 0) + 1; h.keep.n = (h.keep.n ?? 0) + 1 } })
    const run = newRun({ seed: 1, deck: ['nod'], queue: [] })
    for (let i = 0; i < 2; i++) {
      startHaggle(run, 'nobody', 'counting')
      const copy = clone(run)
      expect(copy).toEqual(run)
      const t = table({ goods: 'counting', hand: ['nod'] }).play('nod')
      expect(t.s.actors.find((a) => a.by === 'goods:counting')!.mem.n).toBe(1)
      expect(t.run.mem['goods:counting']!.n).toBe(1)
    }
  })
})

describe('10 Chance', () => {
  it('five streams; one never moves another', () => {
    const t = table({ hand: ['nod'], pile: [] })
    const { chance } = t.run
    expect(Object.keys(chance).sort()).toEqual(['goods', 'night', 'offers', 'street', 'table'])
    const before = { ...chance }
    goods('dicey', { bead(h: Hand) { h.dice(6) } })
    const d = table({ goods: 'dicey', hand: ['nod', 'nod', 'nod', 'nod', 'nod'], pile: ['nod'] })
    const at = { ...d.run.chance }
    d.play('nod')
    expect(d.run.chance.table).not.toBe(at.table)
    expect({ ...d.run.chance, table: 0 }).toEqual({ ...at, table: 0 })
    expect({ ...before, table: 0 }).toEqual({ ...at, table: 0 })
  })

  it('the same seed and the same actions make the same run, also from a saved copy', () => {
    const play = (run: ReturnType<typeof table>): string => {
      run.play('silly').swallow('nod').play('tea').takeHand()
      while (run.phase === 'shake') run.shake()
      return JSON.stringify(run.run)
    }
    const setup = { seed: 7, hand: ['silly', 'nod', 'tea', 'silly', 'tea'], pile: ['silly', 'tea', 'nod', 'sit', 'go', 'loss'] }
    const a = table(setup)
    const b = table(setup)
    Object.assign(b.run, JSON.parse(JSON.stringify(b.run)))
    expect(play(a)).toBe(play(b))
  })

  it('looking at what may happen never changes what will', () => {
    const t = table({ hand: ['silly', 'tea'] })
    const before = JSON.stringify(t.run)
    t.legal()
    t.fork()
    expect(JSON.stringify(t.run)).toBe(before)
  })
})
