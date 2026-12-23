import { describe, expect, it } from 'vitest'
import { readAddress, seedOf } from '../../src/app/address.ts'
import { createDrawer, seal } from '../../src/app/document.ts'
import { createProfile, profileKind } from '../../src/app/profile.ts'
import { createSettings, defaults, settingsKind, type Equipment } from '../../src/app/settings.ts'
import { createStore } from '../../src/app/store.ts'
import { open, playOn, storage } from './kit.ts'

function room(calm = false) {
  const heard: Record<string, number> = {}
  const equipment: Equipment = {
    engine: { calm: false, noFlash: false, largeText: false }, clock: { speed: 1 }, game: { skip: false },
    audio: { volume: (bus, value) => { heard[bus] = value } },
    systemCalm: () => calm,
  }
  return { equipment, heard }
}

describe('settings', () => {
  it('work at once and are there the next time', () => {
    const drawer = storage()
    const store = createStore(() => drawer)
    const { equipment, heard } = room()
    const desk = createSettings(createDrawer(store, settingsKind), equipment)
    expect(heard).toEqual(defaults.volumes)
    desk.change({ speed: 2, largeText: true, noFlash: true, volumes: { music: 0 } })
    expect(equipment).toMatchObject({ engine: { calm: false, noFlash: true, largeText: true }, clock: { speed: 2 }, game: { skip: false } })
    expect(heard).toEqual({ ...defaults.volumes, music: 0 })
    desk.change({ speed: 'skip' })
    expect(equipment.game.skip).toBe(true)

    const next = room()
    const again = createSettings(createDrawer(createStore(() => drawer), settingsKind), next.equipment)
    expect(again.choices).toEqual(desk.choices)
    expect(next.equipment.game.skip).toBe(true)
    expect(next.heard.music).toBe(0)
  })

  it('follow the system until the player says otherwise', () => {
    const { equipment } = room(true)
    const desk = createSettings(createDrawer(createStore(() => undefined), settingsKind), equipment)
    expect(equipment.engine).toMatchObject({ calm: true, noFlash: true })
    desk.change({ calm: false })
    expect(equipment.engine).toMatchObject({ calm: false, noFlash: true })
  })

  it('take what makes sense from strange or older ones', () => {
    const { equipment } = room()
    const odd = seal({ key: 'fo.settings', version: 1, accept: (data) => data }, { speed: 99, volumes: { music: 0.3, voices: 'loud' }, calm: 'yes', largeText: true })
    const desk = createSettings(createDrawer(createStore(() => undefined), settingsKind), equipment, [odd])
    expect(desk.choices).toEqual({ ...defaults, largeText: true, volumes: { ...defaults.volumes, music: 0.3 } })
  })
})

describe('the profile', () => {
  it('counts sales and keeps the best one, apart from the run', () => {
    const drawer = storage()
    const { game } = open(() => drawer)
    const desk = createProfile(createDrawer(createStore(() => drawer), profileKind))
    game.listen(desk.hear)
    playOn(game, 300)
    const sold = game.run.sales.filter((sale) => sale.way !== 'lost')
    expect(sold.length).toBeGreaterThan(0)
    expect(desk.profile).toEqual({ sales: sold.length, bestPrice: Math.max(...sold.map((sale) => sale.price)) })
    game.again()
    expect(createProfile(createDrawer(createStore(() => drawer), profileKind)).profile).toEqual(desk.profile)
  })
})

describe('the address', () => {
  it('is read', () => {
    expect(readAddress('?seed=abc&speed=8&scene=settings&mute&clock=manual')).toEqual({ seed: seedOf('abc'), speed: 8, scene: 'settings', mute: true, manual: true })
    expect(readAddress('?speed=fast&seed=')).toEqual({ mute: false, manual: false })
    expect(readAddress('?seed=0').seed).toBe(0)
  })

  it('makes a number of every word', () => {
    expect(seedOf('41')).toBe(41)
    expect(seedOf('Abc')).toBe(seedOf('abc'))
    expect(seedOf('çay')).not.toBe(seedOf('kahve'))
    expect(seedOf('99999999999999')).toBeLessThan(1e9)
  })
})
