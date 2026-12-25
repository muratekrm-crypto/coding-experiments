/** How long things take for somebody with two hands who has to think as well. Seconds of the player's life, not of the clock on the wall. */
import type { Command, Test } from '../../src/sim/index.ts';

const TESTS: Partial<Record<Test['kind'], number>> = {
  look: 2, stand: 1, listen: 4, rod: 5, strip: 6, tea: 5, heat: 2, buzz: 2, wet: 2, play: 2, smell: 2, wipe: 8, splash: 3, mist: 4, pull: 9, swap: 14, press: 2, beltoff: 8,
  spin: 5, squeeze: 3, rev: 5, dip: 5, clutch: 4, key: 3, lights: 3, feeler: 12, drive: 30, shake: 3, warm: 12, wait: 12, overnight: 6,
};
const DOES: Partial<Record<Command['type'], number>> = {
  'bolt.turn': 3, 'bolt.fit': 3, 'part.off': 3, 'part.on': 3, 'part.fit': 4, 'part.swap': 5, 'part.clean': 7, 'part.adjust': 4, 'patch.put': 8, 'patch.off': 4, 'fluid.pour': 6, 'fluid.drain': 6,
  'car.wipe': 4, 'car.splash': 2, 'job.ask': 4, 'job.wipe': 5, 'job.tea': 2, 'tool.take': 6, 'job.claim': 4, 'job.shake': 2, 'job.show': 3, 'job.hand': 2, 'job.own': 3, 'job.old_part': 2, 'job.amends': 3, 'echo.answer': 1,
};

export const costs = (command: Command): number =>
  (command.type === 'car.test' ? TESTS[command.test.kind] ?? 3 : command.type === 'clock.wait' ? Math.min(12, command.minutes) : DOES[command.type] ?? 0);
