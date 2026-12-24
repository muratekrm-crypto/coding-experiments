/** Somebody who has read nothing and does the bench with a mouse. `slow` is 1 for the first evening and less later on. */
import type { rig } from './rig.ts';

type Rig = Awaited<ReturnType<typeof rig>>;

export function person(r: Rig, slow = 1) {
  const go = (name: string, seconds: number) => {
    const { x, y } = r.seen(r.hands.point(name)!);
    r.moveTo(x, y, seconds * slow);
  };
  const by = (x: number, y: number, seconds: number) => r.moveTo(r.browser.x + x, r.browser.y + y, seconds * slow);
  const until = (done: () => boolean, most: number) => {
    const from = r.time;
    while (!done() && r.time - from < most) r.frame();
    return done();
  };
  /** Round the bolt from one angle of the handle to another. */
  const round = (id: string, from: number, to: number, seconds: number, done = () => false) => {
    const n = Math.round(seconds * slow * 60);
    for (let i = 1; i <= n && !done(); i++) {
      const { x, y } = r.seen(r.hands.point(`${id}@${from + ((to - from) * i) / n}`)!);
      r.move(x, y);
      r.frame();
    }
  };
  /** Out, or as far out as it comes while the belt still pulls at it. */
  const loose = (id: string) => r.bolt(id).where !== 'hole' || (r.hands.work.holds(r.bolt(id)) && r.bolt(id).thread.turn < 0.5);

  return {
    go, by, until, round,

    /** Loosens a bolt; most of them come out in the same pull. */
    undo(id: string): void {
      go(id, 0.35);
      r.browser.down();
      if (r.hands.ways.way === 'pull') {
        r.frame();
        go(`${id}+0.15`, 0.45);
        until(() => loose(id), 1.2);
      } else {
        const start = r.hands.work.gripOn(r.bolt(id)).arc[0] + 5;
        go(`${id}@${start}`, 0.12);
        round(id, start, start + 200, 1.1, () => loose(id));
      }
      r.browser.up();
    },

    /** Puts one back in, or takes one that is loose, and tightens it by feel. */
    doUp(id: string, metres = 0.06, holds = 0.22): void {
      go(id, 0.35);
      r.browser.down();
      until(() => r.bolt(id).where === 'hole', 2.5);
      if (r.hands.ways.way === 'pull') go(`${id}-${metres}`, 0.3);
      else {
        const start = r.hands.work.gripOn(r.bolt(id)).arc[1] - 10;
        go(`${id}@${start}`, 0.12);
        round(id, start, start - 45, 0.6, () => r.bolt(id).thread.load < -0.92);
      }
      r.step(holds);
      r.browser.up();
      r.step(0.15);
      // Whoever was quicker than the ring still gets what they pulled.
      until(() => !r.hands.work.busy, 0.3);
    },

    /**
     * Pulls the first one and draws on over the others without letting go. Gives the seconds it took
     * to draw, and until the hands were done.
     */
    line(ids: readonly string[], sense: 'undo' | 'do up' = 'undo', seconds = 0.22): { drawn: number; done: number } {
      go(ids[0]!, 0.35);
      const from = r.time;
      r.browser.down();
      r.frame();
      go(`${ids[0]!}${sense === 'undo' ? '+0.09' : '-0.05'}`, 0.2);
      for (const id of ids.slice(1)) go(id, seconds);
      r.browser.up();
      const drawn = r.time - from;
      until(() => !r.hands.work.busy, 12);
      return { drawn, done: r.time - from };
    },

    /** Takes hold of a thing and moves the hand by so many pixels. */
    drag(name: string, x: number, y: number, seconds = 0.4): void {
      go(name, 0.35);
      r.step(0.15);
      r.browser.down();
      r.step(0.25);
      by(x, y, seconds);
      r.step(0.15);
      r.browser.up();
      r.step(0.4);
    },
  };
}
