import { takeBeads } from './beads.ts'
import { newHand } from './cards.ts'
import type { Emit } from './events.ts'
import type { Hand } from './hand.ts'
import { plainHand } from './hooks.ts'
import { callFull, callHalf, lastCall } from './last.ts'
import { favourCost, mayReach, maySell, picks, usable } from './legal.ts'
import { lookedAt, play, swallow, take, yourTurn } from './play.ts'
import { endRun, giveSeat, lose, sell, thank } from './sale.ts'
import { meet, shake, shakeOn } from './shake.ts'
import { startHaggle } from './state.ts'
import type { Action, Haggle, RunState } from './types.ts'
import { actBetween, isBetween } from './week.ts'

/** Does it, or throws if it is not legal. Changes `run`; whoever wants to look ahead works on a `clone`. */
export function act(run: RunState, action: Action, emit?: Emit): void {
  if (run.phase === 'end') throw illegal(run, action)
  if (isBetween(run)) {
    if (!actBetween(run, action, emit)) throw illegal(run, action)
    return
  }
  if (action.a === 'go' && !run.week) return go(run, action, emit)
  if (!run.haggle) throw illegal(run, action)
  const h = plainHand(run, emit)
  const { s } = h
  s.happened = 0
  const done = run.phase === 'seat' ? seat(h, action) : perform(h, action)
  if (!done) throw illegal(run, action)
  if (s.dizzy) sell(h, 'dizzy')
  else if (s.out) lastCall(h, 'door')
  else if (s.phase === 'talk') yourTurn(h)
}

/** Returns false if this is not the time for it. */
function perform(h: Hand, action: Action): boolean {
  const { s } = h
  switch (s.phase) {
    case 'talk': return talk(h, action)
    case 'look':
      if (action.a !== 'take' || !lookedAt(s).includes(action.uid)) return false
      take(h, action.uid)
      return true
    case 'shake': return shaking(h, action)
    case 'last': return leaving(h, action)
    case 'done': return false
  }
}

function talk(h: Hand, action: Action): boolean {
  const { s } = h
  switch (action.a) {
    case 'play': {
      const pick = action.pick ?? []
      if (!s.hand.includes(action.uid) || !fits(s, action.uid, pick)) return false
      play(h, action.uid, pick)
      return true
    }
    case 'swallow':
      if (!s.hand.includes(action.uid)) return false
      swallow(h, action.uid)
      return true
    case 'wait':
      if (s.hand.length) return false
      s.waiting = h.onDoorstep
      takeBeads(h, 1, true)
      return true
    case 'use': {
      const gift = usable(h, action.i)
      if (!gift) return false
      gift.acts()
      gift.rule.use!(gift)
      return true
    }
    case 'hand':
      if (!mayReach(h)) return false
      meet(h)
      return true
    case 'again':
      if (!payFavours(h)) return false
      newHand(h)
      return true
    default: return false
  }
}

function shaking(h: Hand, action: Action): boolean {
  if (action.a === 'shake') {
    shake(h)
    shakeOn(h)
    return true
  }
  if (action.a !== 'sold' || !maySell(h)) return false
  sell(h, 'hand')
  return true
}

function leaving(h: Hand, action: Action): boolean {
  const { s } = h
  const first = s.last!.flips === 0
  if (action.a === 'call' && first && (action.for === 'half' || s.pile.length)) {
    if (action.for === 'half') callHalf(h)
    else callFull(h)
    return true
  }
  if (action.a === 'letgo' && !first) {
    lose(h)
    return true
  }
  if (action.a !== 'again' || first || !s.pile.length || !payFavours(h)) return false
  callFull(h)
  return true
}

function seat(h: Hand, action: Action): boolean {
  if (action.a === 'thank') thank(h)
  else if (action.a === 'seat' && h.run.stools[action.i]) giveSeat(h, action.i)
  else return false
  return true
}

/** The same choice, in whatever order the tricks were picked. */
function fits(s: Haggle, uid: number, pick: readonly number[]): boolean {
  return picks(s, uid).some((other) => other.length === pick.length && other.every((n) => pick.includes(n)))
}

/** A favour deals it again; on one customer every further one costs twice as much. */
function payFavours(h: Hand): boolean {
  const cost = favourCost(h.s)
  if (h.run.favours < cost) return false
  h.s.spent++
  h.as('again').favours(-cost)
  return true
}

/** The next customer of the list, or the end of the week. */
function go(run: RunState, action: Action, emit?: Emit): void {
  if (run.phase !== 'haggle' || (run.haggle && run.haggle.phase !== 'done')) throw illegal(run, action)
  if (run.haggle && ++run.slot === 3) {
    run.slot = 0
    run.day++
  }
  const next = run.queue.shift()
  if (next) startHaggle(run, next.cust, next.goods, emit)
  else endRun(plainHand(run, emit), 'week')
}

function illegal(run: RunState, action: Action): Error {
  return new Error(`illegal: ${JSON.stringify(action)} in phase ${run.phase}/${run.haggle?.phase ?? 'street'}`)
}
