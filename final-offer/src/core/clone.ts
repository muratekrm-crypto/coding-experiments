import type { Actor, Card, Haggle, Mem, RunState, Tally, Tile } from './types.ts'

/** A copy that shares nothing that ever changes. Written by hand because bots call it all the time. */
export function clone(run: RunState): RunState {
  const { street, goods, offers, table, night } = run.chance
  return {
    phase: run.phase, seed: run.seed, chance: { street, goods, offers, table, night },
    day: run.day, slot: run.slot, keeper: run.keeper, seasons: run.seasons.slice(), themes: run.themes.slice(),
    favours: run.favours, biscuits: run.biscuits, deck: run.deck.slice(), nextUid: run.nextUid,
    stools: run.stools.slice(), stoolRoom: run.stoolRoom, guest: run.guest, takings: run.takings,
    sales: run.sales.slice(), mem: copyMem(run.mem), queue: run.queue.slice(),
    haggle: run.haggle && cloneHaggle(run.haggle), week: run.week && { ...run.week }, end: run.end,
  }
}

function cloneHaggle(s: Haggle): Haggle {
  const { marks } = s
  return {
    cust: s.cust, goods: s.goods, phase: s.phase, worth: s.worth, rent: s.rent, coins: s.coins, mult: s.mult, cap: s.cap,
    runner: s.runner.map(copyTile), sill: s.sill, carpets: s.carpets, tile: s.tile, other: s.other, who: s.who,
    carried: s.carried, reach: s.reach,
    strings: s.strings.slice(), string: s.string, bead: s.bead, waiting: s.waiting,
    cards: s.cards.map(copyCard), pile: s.pile.slice(), hand: s.hand.slice(), discard: s.discard.slice(), gone: s.gone.slice(),
    pocket: s.pocket.slice(), inPlay: s.inPlay, takes: s.takes, handSize: s.handSize, freeSwallows: s.freeSwallows,
    glasses: s.glasses, empties: s.empties, onlookers: s.onlookers, extras: s.extras,
    actors: s.actors.map(copyActor),
    marks: {
      skip: marks.skip, stay: marks.stay, quick: marks.quick, more: marks.more.length ? marks.more.map((mark) => ({ ...mark })) : [],
      farther: marks.farther, twice: marks.twice,
    },
    held: s.held.slice(), history: s.history.slice(), all: copyTally(s.all), on: copyTally(s.on),
    soft: { now: s.soft.now, goal: s.soft.goal }, looks: s.looks.slice(), grab: s.grab,
    shook: s.shook && { ...s.shook }, last: s.last && { ...s.last }, lastPays: s.lastPays, spent: s.spent,
    out: s.out, dizzy: s.dizzy, homesFrom: s.homesFrom, happened: s.happened, result: s.result && { ...s.result },
  }
}

const copyTile = (t: Tile): Tile => ({ x: t.x, here: t.here, passed: t.passed })
const copyActor = (a: Actor): Actor => ({ by: a.by, mem: copyMem(a.mem), until: a.until })
const copyCard = (c: Card): Card => ({
  uid: c.uid, id: c.id, ribbon: c.ribbon, also: c.also, deck: c.deck, copy: c.copy, grown: c.grown,
})
const copyTally = (t: Tally): Tally => ({
  beads: t.beads, played: t.played, swallowed: t.swallowed, silent: t.silent, homes: t.homes, falls: t.falls, copies: t.copies,
})

function copyMem(mem: Mem): Mem {
  const copy: Mem = {}
  for (const key in mem) copy[key] = copyValue(mem[key])
  return copy
}

function copyValue(value: unknown): unknown {
  if (typeof value !== 'object' || value === null) return value
  return Array.isArray(value) ? value.map(copyValue) : copyMem(value)
}
