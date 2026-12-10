// The dowsing fork's gauge on the heads-up display, shown while the fork is
// held: a word and a bar for how warm it is; with the needle, a dial whose arrow
// points the way; with the readout, the distance. It reads the fork signal the
// rules work out (sim.fork) and decides nothing.

import type { Sim } from '../sim/state.ts';
import { el, setText } from './dom.ts';
import { FORK_BAR, forkReading, type ForkWord } from './forkdata.ts';

const DIAL =
  '<svg viewBox="-20 -20 40 40" aria-hidden="true"><circle r="17" class="dial-face"/><circle r="2.2" class="dial-pin"/>' +
  '<g class="dial-needle"><path d="M0 -15 L5.5 -3 L1.8 -3 L1.8 9 L-1.8 9 L-1.8 -3 L-5.5 -3 Z"/></g></svg>';

export interface ForkShown {
  on: boolean;
  word: ForkWord | null;
  level: number;
  bearing: number | null;
  dist: string | null;
}

export class ForkGauge {
  readonly root: HTMLElement;
  private readonly dial: HTMLElement;
  private readonly needle: SVGGElement;
  private readonly word: HTMLElement;
  private readonly segs: HTMLElement[] = [];
  private readonly dist: HTMLElement;
  /** What it showed last (for the tests). */
  shown: ForkShown = { on: false, word: null, level: 0, bearing: null, dist: null };

  constructor(parent: HTMLElement) {
    this.root = el('div', 'hud-fork tag', parent);
    // it changes every frame: a screen reader would read nothing else
    this.root.setAttribute('aria-hidden', 'true');
    this.dial = el('div', 'fork-dial hidden', this.root);
    this.dial.innerHTML = DIAL;
    this.needle = this.dial.querySelector<SVGGElement>('.dial-needle')!;
    const text = el('div', 'fork-text', this.root);
    this.word = el('div', 'fork-word', text);
    const bar = el('div', 'fork-bar', text);
    for (let i = 0; i < FORK_BAR; i++) this.segs.push(el('span', `fork-seg s${i}`, bar));
    this.dist = el('div', 'fork-dist hidden', this.root);
  }

  /** Every display frame. */
  update(sim: Sim): void {
    const on = sim.fork.out;
    this.root.classList.toggle('show', on);
    if (!on) {
      this.shown.on = false;
      return;
    }
    const r = forkReading(sim);
    setText(this.word, r.text);
    this.root.dataset.word = r.word;
    for (let i = 0; i < FORK_BAR; i++) this.segs[i].classList.toggle('lit', i < r.level);
    this.dial.classList.toggle('hidden', sim.d.forkNeedle < 1);
    this.needle.style.opacity = r.bearing === null ? '0' : '1';
    // the arrow points up for straight ahead; the bearing is positive to the right, as a clockwise turn
    if (r.bearing !== null) this.needle.setAttribute('transform', `rotate(${((r.bearing * 180) / Math.PI).toFixed(1)})`);
    this.dist.classList.toggle('hidden', sim.d.forkReadout < 1);
    setText(this.dist, r.dist ?? '–');
    this.shown = { on, word: r.word, level: r.level, bearing: r.bearing, dist: r.dist };
  }
}
