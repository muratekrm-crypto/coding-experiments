import { at, seat } from '../../art/figures/landlord.ts'
import type { Rig } from '../../art/rig.ts'
import type { Pose } from '../../art/types.ts'
import type { Random } from '../engine/index.ts'
import type { Attitude, LandlordCue } from './landlord.ts'

/** What he does while nothing happens. */
export interface Whims {
  /** Lies over his usual pose. */
  readonly pose: Pose
  tick(ms: number): void
  /** A short look somewhere. */
  glance(to: readonly [number, number]): void
  /** Something real happens. */
  stop(): void
}

type Occasion = Attitude | 'threat' | 'watching'

interface Stagehand {
  rig: Rig
  random: Random
  cue(name: LandlordCue, params?: { size: number }): void
  /** The pose is another one now. */
  changed(): void
}

/** How often he does what: weight for every occasion he does it on. */
const habits: Record<string, Partial<Record<Occasion, number>>> = {
  rub: { waiting: 5 },
  beckon: { waiting: 3 },
  tap: { waiting: 2 },
  insist: { waiting: 4 },
  doze: { waiting: 2 },
  sigh: { waiting: 1.5, idle: 1 },
  matchUp: { waiting: 2, idle: 3, paid: 2 },
  toes: { waiting: 1.5, idle: 2, paid: 4 },
  countPlate: { waiting: 2, watching: 1 },
  page: { paid: 3 },
  mumble: { paid: 1 },
  stretch: { nearly: 3 },
  swallow: { nearly: 1 },
  drum: { threat: 1 },
}

/** Where his eyes go on their own, the most usual place first. */
const eyes: Record<Occasion, (readonly [number, number])[]> = {
  idle: [at.shop, at.you, at.price],
  waiting: [at.you, at.you, at.price, at.hand],
  nearly: [at.price, at.price, at.hand],
  paid: [[0.2, 0.7], [0.9, 0.7], [0.5, 0.9]],
  threat: [at.you, at.you, at.plate],
  watching: [at.shop, [0.6, -0.2], [1, 0], at.shop, at.you],
}

/**
 * Small habits at irregular times: never the same one twice in a row, and long rests in between.
 * `occasion` is undefined while he is busy.
 */
export function createWhims(occasion: () => Occasion | undefined, { rig, random, cue, changed }: Stagehand): Whims {
  let pose: Pose = {}
  let plans: { at: number; run: () => void }[] = []
  let time = 0, next = 2200, nextLook = 1500, nextChew = 700, chews = 4
  let lastHabit = ''
  const between = (from: number, to: number) => from + random() * (to - from)

  const later = (ms: number, run: () => void) => void plans.push({ at: time + ms, run })
  const wear = (over: Pose, ms: number) => {
    pose = over
    if (over.look) rig.look(null)
    changed()
    later(ms, () => { pose = {}; changed() })
  }
  const again = (times: number, every: number, run: (i: number) => void) => { for (let i = 0; i < times; i++) later(i * every, () => run(i)) }

  const doing: Record<keyof typeof habits, () => void> = {
    rub() {
      const rounds = random() < 0.5 ? 1 : 2
      wear({ show: { handA: 'rub' } }, 640 * rounds)
      again(rounds, 640, () => rig.kick('rub', between(0.8, 1.2)))
    },
    beckon: () => rig.kick('beckon', between(0.7, 1.1)),
    tap() {
      rig.look(at.hand)
      rig.kick('tap')
      later(700, () => rig.look(null))
    },
    insist() {
      const long = between(1700, 3200)
      wear(seat.insisting, long)
      later(long * 0.5, () => rig.kick('beckon'))
    },
    doze() {
      const long = between(2600, 4600)
      wear(seat.dozing, long)
      later(long, () => rig.kick('start', 0.8))
    },
    sigh() {
      wear({ turn: { head: -9, brow: -7 }, lid: 0.85 }, between(900, 1300))
      if (random() < 0.4) cue('mm', { size: 0.4 })
    },
    matchUp: () => wear({ turn: { match: -62 } }, between(700, 2200)),
    toes: () => rig.kick('toes', between(0.7, 1.2)),
    countPlate() {
      wear({ turn: { head: 9, brow: -6 }, lid: 0.3, look: at.plate }, 900)
      later(900, () => rig.kick('nod', 0.4))
    },
    page() {
      rig.kick('turnpage')
      cue('paper', { size: 0.6 })
    },
    mumble() {
      rig.kick('nod', 0.4)
      cue('mm', { size: 0.4 })
    },
    stretch() {
      again(3, 150, (i) => rig.kick('beckon', 0.35 + i * 0.1))
    },
    swallow: () => wear({ turn: { head: 3, jaw: -3 }, show: { jaw: 'flat' } }, 420),
    drum: () => rig.kick('rub', 0.5),
  }

  function pick(now: Occasion): string {
    const open = Object.entries(habits).filter(([name, when]) => when[now] && name !== lastHabit)
    let left = random() * open.reduce((sum, [, when]) => sum + when[now]!, 0)
    return open.find(([, when]) => (left -= when[now]!) <= 0)?.[0] ?? ''
  }

  function chew(now: Occasion): void {
    nextChew = time + between(380, 520)
    if (now === 'nearly' || now === 'threat' || pose.lid !== undefined) return
    rig.kick('chew', between(0.7, 1.15))
    // A mouthful, then nothing for a while.
    if (--chews > 0) return
    chews = 3 + Math.floor(random() * 6)
    nextChew = time + between(1600, 5200)
  }

  return {
    get pose() { return pose },
    glance(to) {
      rig.look(to)
      nextLook = time + between(700, 1300)
    },
    stop() {
      plans = []
      pose = {}
      rig.look(null)
      next = time + between(1800, 3600)
      nextLook = time + between(900, 2400)
    },
    tick(ms) {
      time += ms
      const due = plans.filter((plan) => plan.at <= time)
      plans = plans.filter((plan) => plan.at > time)
      for (const { run } of due) run()
      const now = occasion()
      if (!now) return
      if (time > nextChew) chew(now)
      if (time > nextLook && pose.look === undefined) {
        const places = eyes[now]
        rig.look(places[Math.floor(random() * places.length)]!)
        nextLook = time + between(900, 3800)
      }
      if (time > next && !plans.length) {
        lastHabit = pick(now)
        doing[lastHabit]?.()
        next = time + between(2200, 6200)
      }
    },
  }
}
