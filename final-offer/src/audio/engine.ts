// What the rest of the game sees of the sound. Every call works, and does nothing, without a sound card, without permission
// and before the first gesture. Nothing here ever throws.
import { cues, pauses, type CueName, type CueParams, type Kit } from './cues.ts'
import { desk, unpack, type Bus, type Shelf } from './desk.ts'
import { music as band, type MusicWish } from './music.ts'
import { pitchOf } from './notation.ts'
import { everybody, type PieceDef } from './types.ts'
import { mumble, warmUp, type Mumble, type MumbleHow } from './voices.ts'

export interface Sound {
  /** Unpacks the instruments. Call it early, while something else is on screen; needs no permission. */
  load(): Promise<boolean>
  /** Call it from any click or key. The first call that is allowed to starts the sound. */
  unlock(): void
  /** Unlocks at the first gesture by itself, and sleeps while the page is hidden. */
  listen(page: Window): void
  cue<K extends CueName>(name: K, ...params: Record<string, never> extends CueParams<K> ? [CueParams<K>?] : [CueParams<K>]): void
  music: { set(piece: string, wish?: MusicWish): void; stop(how?: 'bar' | 'fade' | 'dead'): void }
  /** Somebody says something of so many syllables. Returns when the mouth opens, for the puppet. */
  mumble(who: string, how?: MumbleHow): Mumble
  /** 0 to 1. */
  volume(bus: Bus | 'master', value: number): void
  mute(on: boolean): void
  /** For tests and the curious: whether anything can be heard. */
  state(): 'silent' | 'waiting' | 'playing'
}

/** How far ahead notes are written, and how often. A busy frame of 300 ms does not reach the music. */
const ahead = 0.4
const every = 70

export function sound(pieces: Record<string, PieceDef>, context: () => AudioContext = () => new AudioContext({ latencyHint: 'interactive' })): Sound {
  let shelf: Shelf | undefined
  let loading: Promise<boolean> | undefined
  let ctx: AudioContext | undefined
  let kit: Kit | undefined
  let muted = false
  let hidden = false
  const volumes = new Map<Bus | 'master', number>()
  const played = new Map<CueName, number>()
  let wanted: { piece: string; wish: MusicWish } | undefined

  /** The promise of the first lines. */
  function safely<T>(action: () => T, otherwise: T): T {
    try {
      return action()
    } catch {
      return otherwise
    }
  }

  function open(): void {
    if (kit || !shelf || !ctx) return
    const table = desk(ctx, shelf, Math.floor(ctx.currentTime * 1e6) + 1)
    kit = { desk: table, music: band(table, pieces) }
    for (const [bus, value] of volumes) table.volume(bus, value)
    if (muted) table.volume('master', 0)
    if (wanted) kit.music.set(wanted.piece, wanted.wish)
    setInterval(() => safely(() => tick(), undefined), every)
  }

  function tick(): void {
    if (!kit || ctx?.state !== 'running') return
    kit.music.run(ctx.currentTime + ahead)
    kit.desk.work(ctx.currentTime + ahead)
  }

  const api: Sound = {
    load() {
      loading ??= Promise.resolve()
        .then(() => unpack())
        .then((unpacked) => {
          shelf = unpacked
          open()
          warmUp()
          return true
        })
        .catch(() => false)
      return loading
    },
    unlock() {
      safely(() => {
        ctx ??= context()
        if (ctx.state !== 'running' && !hidden) void ctx.resume().catch(() => undefined)
        void api.load()
        open()
      }, undefined)
    },
    listen(page) {
      safely(() => {
        for (const gesture of ['pointerdown', 'keydown', 'touchend'] as const) page.addEventListener(gesture, () => api.unlock(), { capture: true, passive: true })
        page.document.addEventListener('visibilitychange', () => {
          hidden = page.document.hidden
          safely(() => void (hidden ? ctx?.suspend() : ctx?.resume())?.catch(() => undefined), undefined)
        })
      }, undefined)
    },
    cue(name, ...[params]) {
      safely(() => {
        if (name === 'meet' || name === 'shake') wanted = { piece: 'handshake', wish: {} }
        if (name === 'break' || name === 'lastcall' || name === 'sold') wanted = undefined
        if (!kit || ctx?.state !== 'running') return
        const now = ctx.currentTime
        if (now - (played.get(name) ?? -Infinity) < (pauses[name] ?? 0)) return
        played.set(name, now)
        ;(cues[name] as (kit: Kit, params: unknown) => void)(kit, params ?? {})
        tick()
      }, undefined)
    },
    music: {
      set(piece, wish = {}) {
        safely(() => {
          const { now: _, bar: __, goodbye, ...news } = wish
          const lasting: MusicWish = { ...(wanted?.piece === piece && wanted.wish), ...news }
          if (goodbye) lasting.ensemble = (lasting.ensemble ?? everybody).filter((player) => player !== goodbye)
          const before = wanted?.wish
          wanted = { piece, wish: lasting }
          kit?.music.set(piece, kit.music.playing() === piece ? wish : { ...wanted.wish, ...(goodbye && { ensemble: before?.ensemble ?? everybody }), ...wish })
        }, undefined)
      },
      stop(how) {
        wanted = undefined
        safely(() => kit?.music.stop(how), undefined)
      },
    },
    mumble(who, how) {
      const silent = (): Mumble => mumble(undefined, hum, who, how)
      if (!kit || ctx?.state !== 'running') return safely(silent, { seconds: 0, beats: [] })
      const { desk: table, music } = kit
      return safely(() => mumble(table, (n) => music.tile(n), who, how), { seconds: 0, beats: [] })
    },
    volume(bus, value) {
      volumes.set(bus, value)
      if (bus === 'master' && muted) return
      safely(() => kit?.desk.volume(bus, value), undefined)
    },
    mute(on) {
      muted = on
      safely(() => kit?.desk.volume('master', on ? 0 : (volumes.get('master') ?? 1)), undefined)
    },
    state: () => (kit && ctx?.state === 'running' ? 'playing' : ctx ? 'waiting' : 'silent'),
  }
  return api
}

const hum = (tile: number): number => pitchOf('D4') + tile
