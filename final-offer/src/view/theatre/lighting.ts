// What the lamp does over time: the colour of the day, the mood of the moment, flares, waves in the cloth, and a flame that is never still.
import { lamps, type Lamp } from '../../art/palette.ts'
import { wander } from '../../art/noise.ts'
import type { Motion, Motions, Settings } from '../engine/index.ts'
import type { Look, Rgb } from './light.ts'
import { doorBox } from './place.ts'

export type LightMood = 'full' | 'shake' | 'lastcall' | 'gone' | 'half' | 'dark'

/** All numbers of a moment, so that one moment can melt into the next. */
interface Setting {
  x: number
  y: number
  reach: number
  strength: number
  /** Light from the street: a share of what the day gives, and the least there must be. */
  street: number
  least: number
  /** How far the light of the street reaches into the shop. */
  spill: number
  vignette: number
  beams: number
  /** The row of small lights on the front edge, and with it the runner. */
  front: number
}

const full: Setting = { x: 610, y: 205, reach: 545, spill: 190, strength: 1.06, street: 1, least: 0, vignette: 0.62, beams: 0.14, front: 1 }
const moods: Record<LightMood, Setting> = {
  full,
  /** Two of them, and the dark. */
  shake: { x: 640, y: 262, reach: 330, spill: 160, strength: 1, street: 0.04, least: 0, vignette: 1, beams: 0.3, front: 0.24 },
  /** Only the door is left. */
  lastcall: { x: 520, y: 452, reach: 700, spill: 340, strength: 0.18, street: 1.5, least: 1, vignette: 0.5, beams: 0.3, front: 0.13 },
  gone: { x: 610, y: 440, reach: 620, spill: 120, strength: 0.32, street: 0.12, least: 0, vignette: 0.7, beams: 0.2, front: 0.1 },
  half: { ...full, y: 250, reach: 610, strength: 0.66, vignette: 0.7, front: 0.6 },
  dark: { x: 610, y: 520, reach: 500, spill: 120, strength: 0, street: 0, least: 0, vignette: 1, beams: 0, front: 0 },
}

/** What stands in the street: morning sun, white noon, dusk, night, fog, lanterns. And how bright the lamp over the counter has to be. */
const outside: Record<Lamp, { colour: string; strength: number; counter: number }> = {
  mon: { colour: '#fff0b8', strength: 0.95, counter: 0.3 },
  tue: { colour: '#ffffff', strength: 1.25, counter: 0.42 },
  wed: { colour: '#ff9a5e', strength: 0.95, counter: 0.3 },
  thu: { colour: '#6f8fe0', strength: 0.5, counter: 0.62 },
  fri: { colour: '#e6edf0', strength: 0.9, counter: 0.3 },
  night: { colour: '#ff9b3d', strength: 0.8, counter: 0.34 },
}

const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as unknown as Rgb
const colourOf = ([r, g, b]: Rgb): number => (Math.round(r * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(b * 255)
const between = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const shut: Rgb = [0.15, 0.09, 0.19]

export interface Lighting {
  readonly look: Look
  readonly day: Lamp
  readonly mood: LightMood
  /** Colour for what the small lights on the edge fall on: runner, beads, everything in front of the cloth. */
  readonly front: number
  /** The same for a number in somebody's hand, which can be read in any light. */
  readonly hand: number
  /** 0 to 1: how much light there is in front. */
  readonly brightness: number
  /** Colour and strength of what falls into the hall. */
  readonly hall: { colour: number; strength: number }
  /** Somebody takes the lamp away and comes back with another one; at once with `ms` 0. */
  setDay(day: Lamp, ms?: number): Motion
  setMood(mood: LightMood, ms?: number, at?: { x: number; reach: number }): Motion
  /** The lamp flares, 0 to 1, and a wave runs through the cloth from a point. */
  flare(size: number, at?: { x: number; y: number }): void
  wave(at: { x: number; y: number }, strength: number): void
  update(ms: number, sharpness: number): void
}

export function createLighting(motion: Motions, settings: Settings, first: Lamp = 'mon'): Lighting {
  const now: Setting = { ...full }
  const away = { aside: 0, dim: 0 }
  const look: Look = {
    lamp: { x: 0, y: 0, reach: 0, strength: 0 }, street: { x: doorBox.middle, y: 262, reach: 190, strength: 0 }, counter: { x: 120, y: 236, reach: 170, strength: 0 },
    day: lamps[first].map(rgb) as Look['day'], outside: rgb(outside[first].colour), ring: { x: 640, y: 300, radius: 0, strength: 0 },
    glow: 0.2, beams: 0, vignette: 0, time: 0, alpha: 1, sharpness: 1,
  }
  const [slow, quick, sideways] = [wander(11), wander(23), wander(37)]
  let day = first
  let mood: LightMood = 'full'
  let heat = 0
  let front = 0xffffff
  let hand = 0xffffff
  let brightness = 1
  const hall = { colour: 0xffffff, strength: 1 }

  function dress(next: Lamp): void {
    day = next
    look.day = lamps[next].map(rgb) as Look['day']
    look.outside = rgb(outside[next].colour)
  }

  const lighting: Lighting = {
    look, hall,
    get day() { return day },
    get mood() { return mood },
    get front() { return front },
    get hand() { return hand },
    get brightness() { return brightness },
    setDay(next, ms = 1100) {
      if (next === day) return motion.wait(0)
      if (ms <= 0) {
        dress(next)
        return motion.wait(0)
      }
      return motion.sequence(
        () => motion.to(away, { aside: -1, dim: 0.86 }, ms * 0.42, 'in'),
        () => {
          dress(next)
          away.aside = 1
        },
        () => motion.to(away, { aside: 0, dim: 0 }, ms * 0.58, 'out'),
      )
    },
    setMood(next, ms = 700, at) {
      mood = next
      return motion.to(now, { ...moods[next], ...at }, ms, 'inOut')
    },
    flare(size, at) {
      heat = Math.max(heat, size * (settings.noFlash ? 0.12 : 0.62))
      lighting.wave(at ?? { x: now.x, y: now.y + 60 }, 0.25 + size * 0.75)
    },
    wave({ x, y }, strength) {
      if (settings.calm) return
      const { ring } = look
      Object.assign(ring, { x, y, radius: 0, strength })
      motion.to(ring, { radius: 1150 }, 1150, 'linear')
      motion.to(ring, { strength: 0 }, 1150, 'in')
    },
    update(ms, sharpness) {
      const time = (look.time += ms / 1000)
      heat *= Math.exp(-ms / 210)
      const flicker = 1 + slow(time * 1.7) * 0.022 + quick(time * 8) * 0.012 * (1 + heat * 4)
      look.lamp.x = now.x + away.aside * 760 + sideways(time * 0.8) * 3
      look.lamp.y = now.y - Math.abs(away.aside) * 60 + slow(time * 1.1 + 5) * 2.4
      look.lamp.reach = now.reach
      look.lamp.strength = Math.max(0, now.strength * (1 - away.dim) * flicker + heat * Math.min(1, now.strength + 0.3))
      look.street.strength = Math.max(outside[day].strength * now.street, now.least) * (1 - away.dim * 0.8) * (1 + quick(time * 0.7) * 0.02)
      look.street.reach = now.spill
      look.counter.strength = outside[day].counter * Math.min(1, look.lamp.strength * 1.1) * flicker
      look.vignette = now.vignette
      look.beams = now.beams + heat * 0.35
      look.glow = 0.2 + heat * 0.25
      look.sharpness = sharpness
      brightness = Math.min(1.15, now.front * (1 - away.dim * 0.7) * flicker + heat * 0.3)
      const warm = between([1, 1, 1], look.day[1], 0.22)
      front = colourOf(between(shut, warm, Math.min(1, brightness)))
      hand = colourOf(between(shut, warm, Math.min(1, 0.72 + brightness * 0.3)))
      hall.colour = colourOf(between(look.day[1], look.day[2], 0.35))
      hall.strength = Math.min(1, 0.12 + (look.lamp.strength * 0.5 + look.street.strength * 0.12) + heat * 0.8)
    },
  }
  lighting.update(0, 1)
  return lighting
}
