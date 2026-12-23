// Every colour of the game. Dyes are what the lamp leaves of white: strong, clean, never grey.
import type { Dye } from './types.ts'

export const ink = '#1a0b12'
/** What a hole looks like: nothing but lamp. */
export const light = '#fffdf3'

export const dyes = {
  madder: ['#d8304a', '#941338'],
  saffron: ['#f6b01e', '#d87a0c'],
  turquoise: ['#1fa3ae', '#0c5d78'],
  indigo: ['#4a55c4', '#28296f'],
  violet: ['#7a4cc2', '#452a83'],
  leaf: ['#4fae55', '#1f7040'],
  rose: ['#ee7fa0', '#b93a6b'],
  walnut: ['#a8633a', '#6b3220'],
  bone: ['#fff0cf', '#efc98d'],
  ink: ['#2a1220', '#1a0b12'],
  copper: ['#e88a4a', '#a8452a'],
  tea: ['#e2521e', '#a81f1c'],
  steam: ['#ffffff', '#ffe9c4'],
  skin1: ['#f8c096', '#e79a72'],
  skin2: ['#e8a56e', '#cc7c50'],
  skin3: ['#cc8050', '#a55c38'],
  skin4: ['#a4623c', '#7b412a'],
  skin5: ['#82492f', '#59291f'],
} as const satisfies Record<string, readonly [string, string]>
export type DyeName = keyof typeof dyes

export const coloursOf = (dye: Dye): readonly [string, string] => (typeof dye === 'string' ? dyes[dye] : dye)

/** What the lamp makes of the cloth: heart, middle, rim, far rim. */
export const lamps = {
  mon: ['#fffef2', '#ffe9a3', '#f08f7a', '#8d4a86'],
  tue: ['#fbffff', '#a9ecdf', '#2aa7ac', '#155a74'],
  wed: ['#fff4ec', '#ffb59a', '#e8476a', '#6b1f5c'],
  thu: ['#f2fff4', '#7fd6c2', '#1f6d86', '#1b2358'],
  fri: ['#f4f6f6', '#c6d0d4', '#8695a0', '#46525f'],
  night: ['#fff6d8', '#ffc65c', '#a23b6b', '#23124a'],
} as const satisfies Record<string, readonly [string, string, string, string]>
export type Lamp = keyof typeof lamps

export type CardType = 'PRICE' | 'CHARM' | 'SCHEME'
export const typeDye: Record<CardType, DyeName> = { PRICE: 'madder', CHARM: 'turquoise', SCHEME: 'violet' }

export const house = ['#1c0d1f', '#341a35'] as const

/** Mixes two `#rrggbb` colours. */
export function mix(a: string, b: string, t: number): string {
  const part = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)
  return `#${[0, 1, 2].map((i) => Math.round(part(a, i) + (part(b, i) - part(a, i)) * t).toString(16).padStart(2, '0')).join('')}`
}

/** `#rrggbb` with an alpha. */
export const veil = (hex: string, alpha: number): string => hex + Math.round(Math.min(1, Math.max(0, alpha)) * 255).toString(16).padStart(2, '0')
