import type { Drawer, Kind } from './document.ts'

export type Bus = 'master' | 'music' | 'effects' | 'voices'

/** How fast the theatre plays. `skip` shows only how everything ends. */
export type Speed = 1 | 2 | 4 | 'skip'
export const speeds: readonly Speed[] = [1, 2, 4, 'skip']

export interface Choices {
  /** 0 to 1. */
  volumes: Record<Bus, number>
  speed: Speed
  /** null: whatever the player told their system. */
  calm: boolean | null
  noFlash: boolean | null
  largeText: boolean
}

export const defaults: Choices = {
  volumes: { master: 0.8, music: 0.8, effects: 0.8, voices: 0.8 },
  speed: 1, calm: null, noFlash: null, largeText: false,
}

/** Settings that are new since they were written, or make no sense, get their default. */
export const settingsKind: Kind<Choices> = {
  key: 'fo.settings',
  version: 1,
  accept(data) {
    const found = data as Partial<Choices>
    const volumes = { ...defaults.volumes }
    for (const bus of Object.keys(volumes) as Bus[]) {
      const value = found.volumes?.[bus]
      if (typeof value === 'number' && value >= 0 && value <= 1) volumes[bus] = value
    }
    return {
      volumes,
      speed: speeds.find((speed) => speed === found.speed) ?? defaults.speed,
      calm: typeof found.calm === 'boolean' ? found.calm : null,
      noFlash: typeof found.noFlash === 'boolean' ? found.noFlash : null,
      largeText: found.largeText === true,
    }
  },
}

/** The part of the world that the settings change. */
export interface Equipment {
  engine: { calm: boolean; noFlash: boolean; largeText: boolean }
  clock: { speed: number }
  game: { skip: boolean }
  audio: { volume(bus: Bus, value: number): void }
  systemCalm(): boolean
}

export interface SettingsDesk {
  readonly choices: Readonly<Choices>
  /** At once, and for the next time. */
  change(wish: Partial<Omit<Choices, 'volumes'>> & { volumes?: Partial<Choices['volumes']> }): void
  /** Again from the start, when the system has changed its mind. */
  apply(): void
}

export function createSettings(drawer: Drawer<Choices>, equipment: Equipment, kept: readonly unknown[] = []): SettingsDesk {
  let choices: Choices = drawer.read(kept) ?? defaults

  function apply(): void {
    const { engine, clock, game, audio, systemCalm } = equipment
    engine.calm = choices.calm ?? systemCalm()
    engine.noFlash = choices.noFlash ?? systemCalm()
    engine.largeText = choices.largeText
    clock.speed = choices.speed === 'skip' ? 4 : choices.speed
    game.skip = choices.speed === 'skip'
    for (const [bus, value] of Object.entries(choices.volumes)) audio.volume(bus as Bus, value)
  }

  apply()
  return {
    get choices() { return choices },
    apply,
    change({ volumes, ...wish }) {
      choices = { ...choices, ...wish, volumes: { ...choices.volumes, ...volumes } }
      apply()
      drawer.write(choices)
    },
  }
}
