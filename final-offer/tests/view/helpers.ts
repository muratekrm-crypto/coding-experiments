import { createClock, type Clock } from '../../src/view/engine/clock.ts'
import { createMotions, type MotionsRoot } from '../../src/view/engine/motion.ts'

export const failures: unknown[] = []

export function rig(): { clock: Clock; motions: MotionsRoot } {
  failures.length = 0
  const clock = createClock({ render: () => undefined })
  const motions = createMotions((error) => failures.push(error))
  clock.onFrame(({ game }) => motions.tick(game))
  clock.manual()
  return { clock, motions }
}
