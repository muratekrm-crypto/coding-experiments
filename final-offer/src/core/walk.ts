import type { BringBend, GoBend, StepBend } from './defs.ts'
import type { WalkWhy } from './events.ts'
import type { Hand } from './hand.ts'
import { owners } from './hooks.ts'
import { emptyGlass } from './piles.ts'
import { add, change } from './price.ts'
import { customerDef } from './registry.ts'
import { carryBest, fartherValue, goodCarpet, lastTile } from './runner.ts'
import { EXTRA } from './tune.ts'

/** So many steps back (`dir` 1) or closer (−1), bent by the rules, held by glasses. */
export function step(h: Hand, n: number, dir: 1 | -1, why: StepBend['why']): void {
  if (n <= 0) return
  const bent = bentSteps(h, n, dir, why)
  if (bent.n <= 0) return
  if (bent.dir === 1) back(h, bent.n, why)
  else walkTo(h, Math.max(0, h.s.tile - bent.n), why)
}

/** What the rules make of so many steps. */
export function bentSteps(h: Hand, n: number, dir: 1 | -1, why: StepBend['why']): StepBend {
  const bend: StepBend = { n, dir, why, types: h.now?.types ?? [] }
  for (const owner of owners(h, 'steps')) owner.rule.steps!(owner, bend)
  bend.n = Math.ceil(bend.n)
  return bend
}

function back(h: Hand, n: number, why: WalkWhy): void {
  const { s } = h
  const left = n - glassesHold(h, n)
  if (left <= 0) return
  const last = lastTile(s)
  const past = s.tile + left > last
  walkTo(h, Math.min(last, s.tile + left), why)
  // A rule about the last tile may have moved them on the way.
  if (past && s.tile === last) leave(h, 'step')
}

/** Full glasses hold one step each. Returns how many steps are held. */
function glassesHold(h: Hand, n: number): number {
  const { s } = h
  const held = Math.min(n, s.glasses)
  if (!held) return 0
  if (h.emit) h.emit({ e: 'blocked', tile: s.tile, by: 'glass' })
  let stay = false
  for (const owner of owners(h, 'glassStays')) stay ||= owner.rule.glassStays!(owner)
  if (!stay) for (let i = 0; i < held; i++) emptyGlass(h)
  return held
}

/** One step off the doorstep, with everybody who could still stop it (rules.md 5.1). */
export function stepOut(h: Hand): void {
  // Customers made of two may have changed turns since: it is the one on the doorstep who has waited.
  const turned = h.s.tile < h.s.sill
  if (turned) h.turn()
  if (!glassesHold(h, 1)) leave(h, 'beads')
  if (turned && h.live) h.turn()
}

/** To a tile from wherever they are, or past the last one out of the door; a rule may have them go elsewhere, or not at all. */
export function send(h: Hand, to: number, why: GoBend['why']): void {
  const bend: GoBend = { to, why, types: h.now?.types ?? [] }
  for (const owner of owners(h, 'goes')) owner.rule.goes!(owner, bend)
  if (bend.to > lastTile(h.s)) goOut(h, 'trick')
  else walkTo(h, Math.max(0, bend.to), why)
}

/** They are about to be out of the door. */
export function leave(h: Hand, why: 'step' | 'beads'): void {
  const { s } = h
  if (s.marks.stay) {
    if (h.emit) h.emit({ e: 'blocked', tile: s.tile, by: 'stay' })
    return
  }
  for (const owner of owners(h, 'leave')) {
    const stop = owner.rule.leave!(owner)
    if (stop === false) continue
    if (h.emit) h.emit({ e: 'blocked', tile: s.tile, by: owner.by })
    if (stop !== true) walkTo(owner, stop, 'rule')
    return
  }
  goOut(h, why)
}

/** Out of the door; nobody can stop it any more. */
export function goOut(h: Hand, why: 'step' | 'beads' | 'trick' | 'end'): void {
  h.s.out = true
  if (h.emit) h.emit({ e: 'leave', from: h.s.tile, why, by: h.by })
}

/** A walk in one go, however long. */
export function walkTo(h: Hand, to: number, why: WalkWhy): void {
  const { s } = h
  const from = s.tile
  if (to === from) return
  const dir = to > from ? 1 : -1
  s.tile = to
  s.waiting = false
  if (h.emit) h.emit({ e: 'walk', from, to, who: s.who, why, by: h.by })
  for (let i = from + dir; i !== to + dir; i += dir) s.runner[i]!.passed = true
  carryBest(h)
  const passed = owners(h, 'pass')
  if (passed.length) for (let i = from + dir; i !== to + dir; i += dir) for (const owner of passed) owner.rule.pass!(owner, i)
  if (to === 0 && s.tile === 0 && isHome(h)) comeHome(h)
  for (const owner of owners(h, 'tile')) owner.rule.tile!(owner, to, from)
}

/** Customers made of two: the one who is not being moved goes somewhere. Nothing but their passing counts. */
export function moveOther(h: Hand, to: number): void {
  const { s } = h
  const from = s.other
  if (to === from) return
  s.other = to
  if (h.emit) h.emit({ e: 'walk', from, to, who: s.who ? 0 : 1, why: 'rule', by: h.by })
  const dir = to > from ? 1 : -1
  for (let i = from + dir; i !== to + dir; i += dir) s.runner[i]!.passed = true
  carryBest(h)
}

/** Customers made of two may have to be home together. */
function isHome(h: Hand): boolean {
  return customerDef(h.s.cust).two?.home !== 'both' || h.s.other === 0
}

function comeHome(h: Hand): void {
  const { s } = h
  if (s.extras) add(h.as('extras'), EXTRA * s.extras)
  const bend: BringBend = { tile: s.carried, farther: s.marks.farther, twice: s.marks.twice, plus: 0, times: 1, nothing: false }
  s.marks.farther = 0
  s.marks.twice = 0
  for (const owner of owners(h, 'bring')) owner.rule.bring!(owner, bend)
  const brings = s.carried > 0 && !bend.nothing
  const x = brings ? (fartherValue(s, s.carried, bend.farther) + bend.plus) ** (1 + bend.twice) * bend.times : 1
  const tile = brings ? s.carried : 0
  s.all.homes++
  s.on.homes++
  s.homesFrom = s.runner.map((_, i) => (s.homesFrom[i] ?? 0) + (i === tile ? 1 : 0))
  if (brings) s.runner[tile]!.here = false
  for (const t of s.runner) t.passed = false
  s.carried = 0
  change(h, s.coins, s.mult * x, (from, to) => ({ e: 'home', tile, x, from, to, n: s.all.homes, by: h.by }))
  for (const owner of owners(h, 'home')) owner.rule.home!(owner, tile, h.now?.types ?? [])
  goodCarpet(h)
}
