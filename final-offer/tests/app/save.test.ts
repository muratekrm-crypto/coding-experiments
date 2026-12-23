import { describe, expect, it } from 'vitest'
import { checksum, createDrawer, seal, unseal, type Kind } from '../../src/app/document.ts'
import { savedRun } from '../../src/app/savedrun.ts'
import { createStore } from '../../src/app/store.ts'
import { open, playOn, storage } from './kit.ts'

describe('a run in the drawer', () => {
  it('is there again after every single action', () => {
    const drawer = storage()
    let { game } = open(() => drawer)
    for (let i = 0; i < 60; i++) {
      playOn(game, 1)
      const again = open(() => drawer, 99).game
      expect(again.run).toEqual(game.run)
      expect(again.actions).toEqual(game.actions)
      expect(again.setup.seed).toBe(382)
      game = again
    }
  })

  it('goes on from the copy before it when the newest one is damaged', () => {
    for (const hurt of [(text: string) => text.slice(0, -40), (text: string) => text.replace('"coins":', '"coins":9'), () => '', () => 'null', () => '{}']) {
      const drawer = storage()
      const { game } = open(() => drawer)
      playOn(game, 9)
      const before = game.run
      playOn(game, 1)
      drawer.all.set('fo.run', hurt(drawer.all.get('fo.run')!))
      const page = open(() => drawer, 99)
      expect(page.game.run).toEqual(before)
      expect(page.drawer.lost).toBe(false)
      // The good copy is not replaced by the damaged one.
      playOn(page.game, 1)
      expect(unseal(savedRun, drawer.all.get('fo.run.bak')!).state).toEqual(before)
    }
  })

  it('is put aside, not thrown away, when no copy can be read', () => {
    const drawer = storage()
    playOn(open(() => drawer).game, 5)
    const torn = drawer.all.get('fo.run')!.slice(1)
    drawer.all.set('fo.run', torn)
    drawer.all.set('fo.run.bak', 'also torn')
    const page = open(() => drawer, 99)
    expect(page.game.setup.seed).toBe(99)
    expect(page.drawer.lost).toBe(true)
    playOn(page.game, 3)
    expect(drawer.all.get('fo.run.lost')).toBe(torn)
  })

  it('is refused when it holds something this game does not know', () => {
    const drawer = storage()
    const { game } = open(() => drawer)
    playOn(game, 3)
    const { setup, actions, state } = game.run.haggle ? { setup: game.setup, actions: [...game.actions], state: structuredClone(game.run) } : expect.fail()
    state.haggle!.cards.forEach((card) => { card.id = 'forgotten' })
    expect(() => unseal(savedRun, seal(savedRun, { setup, actions, state }))).toThrow('no trick "forgotten"')
  })

  it('comes from the page before a republish first', () => {
    const drawer = storage()
    const old = open(() => drawer).game
    playOn(old, 4)
    const inHand = open(() => undefined).game
    playOn(inHand, 8)
    const kept = seal(savedRun, { setup: inHand.setup, actions: [...inHand.actions], state: inHand.run })
    expect(open(() => drawer, 99, [undefined, 5, 'nonsense']).game.run).toEqual(old.run)
    expect(open(() => drawer, 99, [kept]).game.run).toEqual(inHand.run)
  })
})

describe('a browser that keeps nothing', () => {
  const refusals: [string, () => Storage | undefined][] = [
    ['is without a drawer', () => undefined],
    ['throws at the word', () => { throw new Error('SecurityError') }],
    ['throws at every use', () => new Proxy({} as Storage, { get() { throw new Error('denied') } })],
  ]
  it.each(refusals)('%s: the game goes on and says so once', (_, from) => {
    const page = open(from)
    playOn(page.game, 20)
    expect(page.game.actions).toHaveLength(20)
    expect(page.troubles).toEqual(['missing'])
    expect(page.errors).toEqual([])
    expect(unseal(savedRun, page.drawer.text).state).toEqual(page.game.run)
  })

  it('has no room left: the last whole copy stays, and the page knows the newest', () => {
    const drawer = storage(8_000)
    const page = open(() => drawer)
    playOn(page.game, 120)
    expect(page.game.actions.length).toBeGreaterThan(60)
    expect(page.troubles).toEqual(['full'])
    expect(unseal(savedRun, page.drawer.text).state).toEqual(page.game.run)
    expect(open(() => drawer, 99).game.setup.seed).toBe(382)
  })

  it('finds room again later', () => {
    const drawer = storage(10)
    const store = createStore(() => drawer)
    expect(store.set('a', 'much too long')).toBe(false)
    expect(store.get('a')).toBe('much too long')
    expect(store.set('a', 'short')).toBe(true)
    expect(drawer.all.get('a')).toBe('short')
  })
})

describe('older and newer versions', () => {
  interface Purse { coins: number; owner: string }
  const today: Kind<Purse> = {
    key: 'purse', version: 3,
    steps: { 1: (old) => ({ coins: old }), 2: (old) => ({ ...(old as object), owner: 'Rifat' }) },
    accept(data) {
      if (typeof (data as Purse).coins !== 'number') throw new Error('not coins')
      return data as Purse
    },
  }
  const older = (version: number): Kind<unknown> => ({ key: 'purse', version, accept: (data) => data })

  it('takes every step from the version it was written in', () => {
    expect(unseal(today, seal(older(1), 5))).toEqual({ coins: 5, owner: 'Rifat' })
    expect(unseal(today, seal(older(2), { coins: 6 }))).toEqual({ coins: 6, owner: 'Rifat' })
    expect(unseal(today, seal(today, { coins: 7, owner: 'Nazli' }))).toEqual({ coins: 7, owner: 'Nazli' })
  })

  it('leaves alone what it cannot understand', () => {
    expect(() => unseal(today, seal(older(4), { coins: 1 }))).toThrow('newer')
    expect(() => unseal(today, seal(older(0), 1))).toThrow('no way from version 0')
    expect(() => unseal(today, seal(older(3), { coins: 'many' }))).toThrow('not coins')
    expect(() => unseal(today, seal({ ...older(3), key: 'hat' }, 1))).toThrow('not a purse')
    const drawer = storage()
    const text = seal(older(4), { coins: 1 })
    drawer.all.set('purse', text)
    const kept = createDrawer(createStore(() => drawer), today)
    expect(kept.read()).toBeUndefined()
    kept.write({ coins: 0, owner: '' })
    expect(drawer.all.get('purse.lost')).toBe(text)
  })

  it('notices one changed letter', () => expect(checksum('a tea')).not.toBe(checksum('a sea')))
})
