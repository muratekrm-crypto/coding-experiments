/** Quality 'auto' against machines that are played by a few lines. */
import { describe, expect, it } from 'vitest';
import { createGovernor, STEPS, type Governor, type Step } from '../../src/render/governor';

/** Milliseconds a picture takes on a machine that needs `work` for the best one, on a screen that shows sixty a second. */
const machine = (work: number) => ({ level, scale }: Step) => {
  const extras = { high: 1, medium: 0.7, low: 0.45 }[level];
  return Math.ceil((work * extras * (0.25 + 0.75 * scale ** 2)) / 16.7) * 16.7;
};

/** Plays this many seconds and returns the steps it stood on, one after the other. */
function play(governor: Governor, takes: (step: Step) => number, seconds: number): Step[] {
  const steps = [governor.step];
  for (let time = 0; time < seconds * 1000;) {
    const spent = takes(governor.step);
    time += spent;
    if (governor.add(spent)) steps.push(governor.step);
  }
  return steps;
}

describe('the governor', () => {
  it('climbs to the best picture on a fast machine and stays there', () => {
    const governor = createGovernor();
    play(governor, machine(9), 60);
    expect(governor.step).toEqual(STEPS[0]);
    expect(play(governor, machine(9), 120)).toHaveLength(1);
  });

  it('finds what a slow machine can do within five seconds, fewer pixels before fewer extras', () => {
    const governor = createGovernor();
    const steps = play(governor, machine(26), 5);
    expect(governor.step).toEqual({ level: 'high', scale: 0.72 });
    expect(steps.map(({ level }) => level)).not.toContain('low');
    const weak = createGovernor();
    play(weak, machine(60), 5);
    expect(weak.step.level).toBe('low');
  });

  it('tries more less and less often when more was too much', () => {
    const governor = createGovernor();
    const tries = play(governor, machine(26), 600).length;
    expect(tries).toBeGreaterThan(4);
    expect(tries).toBeLessThan(16);
  });

  it('does not let a single hitch or a hidden page count', () => {
    const governor = createGovernor(0);
    for (let i = 0; i < 2000; i++) governor.add(i % 50 === 7 ? 90 : i % 333 === 0 ? 4000 : 16.7);
    expect(governor.step).toEqual(STEPS[0]);
  });

  it('gives the pixels back when they were not the reason', () => {
    const governor = createGovernor(1);
    play(governor, () => 33.4, 60);
    expect(STEPS.indexOf(governor.step)).toBeLessThan(4);
  });
});
