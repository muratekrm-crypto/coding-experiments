import { at, merge, seat } from '../../art/figures/landlord.ts'
import type { Lamp } from '../../art/palette.ts'
import { box as parts } from '../../art/sets/box.ts'
import type { Pose } from '../../art/types.ts'
import type { Motion, Motions } from '../engine/index.ts'
import { createBox, type Box, type BoxContext } from './landlordbox.ts'
import { createWhims } from './landlordwhims.ts'

/** What he makes heard. He never says a word. */
export type LandlordCue = 'crunch' | 'snap' | 'plate' | 'paper' | 'keys' | 'mm' | 'coins'

/** What the price is to him. */
export type Attitude = 'idle' | 'waiting' | 'nearly' | 'paid'
export function attitude(price: number, rent: number): Attitude {
  if (rent <= 0) return 'idle'
  if (price >= rent) return 'paid'
  return price >= rent / 2 ? 'nearly' : 'waiting'
}

/** From the left: whole ones, then the half. */
const spread = (count: number): number[] => parts.places.map((_, i) => Math.min(1, Math.max(0, count - i)))

/** From this many rents on he looks over the edge of his newspaper, and from the second on he does not believe his eyes. */
const peeksAt = 4
const agogAt = 16

export interface LandlordOptions {
  /** Plays a sound. */
  cue?(name: LandlordCue, params?: { size: number }): void
  day?: Lamp
}

/**
 * The meter of the game: what he wants, whether he has got it, and how many biscuits are left.
 * Stories return a motion: wait for it, hurry it, or do neither; a new story hurries the one before.
 */
export interface Landlord {
  /** The box, 216 × 216 with the corner at 0,0. Belongs at 16, 492. */
  readonly view: Box['view']
  /** A new customer and what he wants from them; 0 if nothing. */
  rent(rent: number): Motion
  /** What lies on the plate, without a story; halves count, as in 2.5. `eaten`: crumbs of a run that goes on. */
  biscuits(count: number, eaten?: number): void
  /** The price has changed. He knows what to think of it. */
  price(price: number): void
  /** What the choice you are looking at would cost: nothing, half a biscuit or a whole one. */
  threaten(cost: 0 | 0.5 | 1): void
  /** The money of a sale arrives. If it is short of the rent it stops early; `bite()` or `crunch()` comes next. */
  collect(price: number): Motion
  /** He eats half a biscuit and puts the other half back. If a half lies there, he takes that. */
  bite(): Motion
  /** He eats a whole one, or the last half. */
  crunch(): Motion
  /** The evening: he takes his keys and his chair and goes. The next rent brings him back. */
  leave(): Motion
  /** Friday: he wants nothing and watches. */
  watch(): Motion
  /** Friday: he gets up and holds out the plate, until `watch()`. */
  offer(): Motion
  day(lamp: Lamp): void
  /** Where the coins of a sale should land, in the space of `view`. */
  palm(): { x: number; y: number }
}

export function createLandlord(context: BoxContext, { cue = () => undefined, day = 'mon' }: LandlordOptions = {}, box: Box = createBox(context)): Landlord {
  const { motion, random } = context
  const { rig } = box
  let plate = spread(3)
  let rent = 0, price = 0
  let threat: 0 | 0.5 | 1 = 0
  let place: 'seat' | 'away' | 'friday' | 'offering' | 'owner' = 'seat'
  /** How far over the edge of the paper he looks, and until when. */
  let peek = { times: 0, until: 0 }
  let story: Motion | undefined
  let time = 0

  const mind = (): Attitude => attitude(price, rent)
  /** The place he takes it from: what fits, or whatever is there. -1 if the plate is empty. */
  const target = (cost: 0.5 | 1): number => plate.lastIndexOf(plate.includes(cost) ? cost : cost === 1 ? 0.5 : 1)
  /** The place his hand waits over. */
  const threatened = (): number | undefined => (threat && plate.some(Boolean) ? target(threat) : undefined)

  function usual(): Pose {
    if (place === 'away') return seat.going
    if (place === 'friday') return seat.watching
    if (place === 'offering') return seat.offering
    if (place === 'owner') return seat.measuring(at.shop, -3)
    const over = threatened()
    if (over !== undefined) return seat[threat === 1 ? 'threat' : 'sizing'](parts.places[over]!)
    const now = mind()
    if (now !== 'paid') return seat[now]
    if (time > peek.until) return seat.reading
    return peek.times >= agogAt ? seat.agog : seat.peeking
  }

  /** Back to whatever his face says about the state of things. */
  function settle(): void {
    box.threatened = place === 'seat' ? threatened() : undefined
    rig.strike(merge(usual(), whims.pose))
  }

  const whims = createWhims(() => {
    if (story || place === 'away' || place === 'offering') return undefined
    if (place === 'friday' || place === 'owner') return 'watching'
    return threatened() === undefined ? mind() : 'threat'
  }, { rig, random, cue, changed: settle })

  /** One thing after the other: a new story first brings the one before to its end. */
  function tell(play: (m: Motions) => Promise<void>): Motion {
    const before = story
    const mine = motion.script(async (m) => {
      before?.hurry()
      await before
      whims.stop()
      box.threatened = undefined
      await play(m)
      if (story !== mine) return
      story = undefined
      settle()
    })
    story = mine
    return mine
  }

  const mm = (): void => {
    rig.kick('nod')
    cue('mm')
  }

  async function sitDown(m: Motions): Promise<void> {
    if (place !== 'away') return
    place = 'seat'
    box.enter()
    rig.strike(seat.going)
    void m.tween(700, (t) => { box.light = 0.2 + 0.8 * t })
    rig.travel(0, 0.9)
    await m.wait(950)
    rig.strike(seat.standing)
    cue('keys', { size: 0.6 })
    rig.kick('jingle')
    await m.wait(300)
    rig.strike(seat.idle)
    rig.kick('heavy')
    await m.wait(300)
  }

  async function putDown(m: Motions): Promise<void> {
    if (!box.carried) return
    rig.strike(seat.lifting)
    await m.wait(330)
    box.carried = false
    cue('plate', { size: 0.4 })
  }

  /** Eyes on you, no hurry, and then very loud. */
  async function eatWhole(m: Motions, x: number): Promise<void> {
    rig.strike(seat.taken(x))
    cue('plate', { size: 0.3 })
    await m.wait(200)
    rig.strike(seat.before)
    await m.wait(760)
    rig.strike(seat.bitten)
    rig.kick('bite')
    box.jolt()
    cue('crunch', { size: 1 })
    box.crumble([2, -84], 14, m)
    await m.wait(640)
    rig.strike(seat.chewing)
    await chew(m, 4)
    rig.strike(merge(seat.chewing, { show: { biscuit: '' } }))
    box.crumble([2, -70], 3, m)
    cue('crunch', { size: 0.3 })
    await m.wait(380)
    await lastOne(m)
  }

  /** The half that was left goes in one bite. */
  async function eatHalf(m: Motions, x: number): Promise<void> {
    const half: Pose = { show: { biscuit: 'half' } }
    rig.strike(merge(seat.taken(x), half))
    await m.wait(180)
    rig.strike(merge(seat.before, half))
    await m.wait(420)
    rig.strike(merge(seat.bitten, { show: { biscuit: '' } }))
    nibble(m)
    await m.wait(260)
    await chew(m, 2)
    await lastOne(m)
  }

  /** He breaks it, looks which half is bigger, and is fair about the other one. */
  async function share(m: Motions, x: number): Promise<void> {
    rig.strike(seat.taken(x))
    await m.wait(180)
    rig.strike(seat.holding)
    await m.wait(420)
    rig.strike(seat.comparing('B'))
    rig.kick('snap')
    cue('snap', { size: 1 })
    box.crumble([48, -72], 3, m)
    await m.wait(440)
    rig.strike(seat.comparing('A'))
    await m.wait(400)
    rig.strike(seat.comparing('B'))
    await m.wait(360)
    rig.strike(seat.nibbling)
    await m.wait(320)
    rig.strike(seat.nibbled)
    nibble(m)
    await m.wait(340)
    rig.strike(seat.laying(x, 34))
    await m.wait(260)
    rig.strike(seat.laying(x))
    await m.wait(240)
    box.plate(plate)
    cue('plate', { size: 0.2 })
    rig.strike(seat.patting(x))
    await m.wait(240)
    rig.kick('pat')
    await m.wait(480)
  }

  function nibble(m: Motions): void {
    rig.kick('nibble')
    cue('crunch', { size: 0.4 })
    box.crumble([6, -78], 4, m)
  }

  async function chew(m: Motions, times: number): Promise<void> {
    for (let i = 0; i < times; i++) {
      rig.kick('chew')
      await m.wait(300)
    }
  }

  async function lastOne(m: Motions): Promise<void> {
    if (!plate.some(Boolean)) await shakePlate(m)
  }

  async function shakePlate(m: Motions): Promise<void> {
    rig.strike(seat.lifting)
    await m.wait(420)
    box.carried = true
    rig.strike(seat.shaking)
    await m.wait(380)
    for (const wait of [620, 560]) {
      rig.kick('rattle')
      cue('plate', { size: 1 })
      box.crumble([30, -40], 3, m)
      await m.wait(wait)
    }
    rig.look(at.you)
    await m.wait(520)
    rig.look(null)
    await putDown(m)
    for (const [to, head, wait] of [[at.shop, -4, 620], [at.back, -12, 640], [[0.6, -1], -8, 560]] as const) {
      rig.strike(seat.measuring(to, head))
      await m.wait(wait)
    }
    rig.strike(seat.measuring(at.you, 2))
    await m.wait(260)
    place = 'owner'
    mm()
    await m.wait(600)
  }

  motion.each((dt) => {
    time += dt
    if (peek.until && time > peek.until) {
      peek.until = 0
      if (!story) settle()
    }
    whims.tick(dt)
  })
  box.day(day)
  box.plate(plate)
  settle()

  return {
    view: box.view,
    rent(next) {
      rent = next
      price = 0
      threat = 0
      peek = { times: 0, until: 0 }
      return tell(async (m) => {
        await sitDown(m)
        await putDown(m)
        place = 'seat'
        rig.strike(seat.idle)
        await m.wait(260)
        if (!next) return
        box.slip(next)
        cue('paper', { size: 0.5 })
        rig.strike(seat.waiting)
        await m.wait(300)
        rig.kick('tap')
      })
    },
    biscuits(count, eaten = 0) {
      if (count !== plate.reduce((sum, there) => sum + there, 0)) plate = spread(count)
      if (count > 0 && place === 'owner') place = 'seat'
      box.plate(plate)
      box.strew(Math.round(eaten * 5))
      if (!story) settle()
    },
    price(next) {
      const was = mind(), before = price
      price = next
      const times = rent > 0 ? price / rent : 0
      if (times >= peeksAt && price > before) peek = { times, until: time + (times >= agogAt ? 4200 : 2600) }
      if (mind() === 'paid' && was !== 'paid' && place === 'seat') {
        void tell(async (m) => {
          rig.strike(merge(seat.waiting, { show: { handA: 'fist' } }))
          mm()
          await m.wait(340)
          cue('paper', { size: 1 })
        })
        return
      }
      if (story) return
      if (mind() !== was || time < peek.until) {
        whims.stop()
        rig.kick('start', time < peek.until ? 1 : 0.35)
      } else if (next !== before) whims.glance(at.price)
      settle()
    },
    threaten(cost) {
      if (cost === threat) return
      threat = cost
      if (story) return
      whims.stop()
      settle()
    },
    collect(sum) {
      const times = rent > 0 ? sum / rent : 1
      const short = times < 1
      const coins = short ? 2 : Math.min(7, 4 + Math.floor(Math.log2(Math.max(1, times))))
      return tell(async (m) => {
        rig.strike(seat.taking(0))
        await m.wait(360)
        for (let i = 1; i <= coins; i++) {
          await m.parallel(box.coin(m))
          rig.swap('coins', i > 5 ? 'heap' : i > 3 ? 'many' : i > 1 ? 'some' : 'one')
          rig.strike(seat.taking(i))
          rig.kick('heavy', 0.6)
          cue('coins', { size: i / 7 })
        }
        await m.wait(short ? 700 : 260)
        if (!short) for (let i = 0; i < 3; i++) {
          rig.kick('nod', 0.45)
          await m.wait(210)
        }
        rig.look(at.you)
        await m.wait(short ? 260 : 480)
        rig.look(null)
        rig.strike(seat.pocketing)
        await m.wait(340)
        rig.swap('coins', null)
        cue('coins', { size: 1 })
        await box.pour(m)
        rig.kick('toes', 1.3)
        await m.wait(420)
        if (!short) mm()
      })
    },
    bite() {
      const from = target(0.5), whole = plate[from] === 1
      const x = parts.places[from] ?? 0
      if (from >= 0) plate[from] = whole ? 0.5 : 0
      return tell(async (m) => {
        if (from < 0) return
        rig.strike(seat.eyeing)
        await m.wait(420)
        rig.strike(seat.sizing(x))
        box.threatened = from
        await m.wait(380)
        box.threatened = undefined
        box.plate(plate.map((there, i) => (i === from ? 0 : there)))
        if (whole) await share(m, x)
        else await eatHalf(m, x)
      })
    },
    crunch() {
      const from = target(1), whole = plate[from] === 1
      const x = parts.places[from] ?? 0
      if (from >= 0) plate[from] = 0
      return tell(async (m) => {
        if (from < 0) return
        rig.strike(seat.empty)
        await m.wait(420)
        rig.kick('beckon', 0.7)
        await m.wait(420)
        rig.strike(seat.eyeing)
        await m.wait(560)
        rig.strike(seat.threat(x))
        box.threatened = from
        await m.wait(620)
        box.threatened = undefined
        box.plate(plate)
        if (whole) await eatWhole(m, x)
        else await eatHalf(m, x)
      })
    },
    leave() {
      return tell(async (m) => {
        await putDown(m)
        rig.strike(seat.idle)
        cue('mm')
        await m.wait(260)
        rig.strike(seat.standing)
        await m.wait(480)
        rig.strike(seat.fetching)
        await m.wait(300)
        rig.strike(seat.going)
        rig.kick('jingle')
        cue('keys', { size: 1 })
        await m.wait(420)
        box.turned = true
        rig.travel(150, 1.5)
        void m.wait(500).then(() => cue('keys', { size: 0.5 }))
        await m.tween(1700, (t) => { box.light = 1 - 0.8 * t }, 'in')
        place = 'away'
      })
    },
    watch() {
      return tell(async (m) => {
        await sitDown(m)
        await putDown(m)
        place = 'friday'
      })
    },
    offer() {
      return tell(async (m) => {
        await sitDown(m)
        rig.strike(seat.standing)
        await m.wait(600)
        rig.strike(seat.lifting)
        await m.wait(420)
        box.carried = true
        cue('plate', { size: 0.6 })
        place = 'offering'
        rig.strike(seat.offering)
        await m.wait(700)
      })
    },
    day: (lamp) => box.day(lamp),
    palm: () => box.palm(),
  }
}
