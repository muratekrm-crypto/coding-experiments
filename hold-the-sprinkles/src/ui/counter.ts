// The mechanical sprinkle counter: eight number wheels that roll like a real
// tally counter. The motion is src/ui/counterdata.ts: one value drives every
// wheel, rolls to the count in about 400 ms with a slight overshoot, and the
// number read from the wheels only ever moves toward the true count, never past
// it. At a milestone every wheel flips toward the next digit and springs back
// past its own, the last digit first; no wheel ever shows another digit on the
// way. This file only draws it.

import { CounterMotion, DIGITS } from './counterdata.ts';

/**
 * A wheel's place in hundredths of a digit (a third of a pixel at the counter's usual size), written out once each: a
 * wheel that rolls all shift long makes no words of its own (job M7-10). At rest a wheel stands on such a step exactly.
 */
const STEPS = 100;
const places: string[] = [];
const place = (step: number): string => (places[step] ??= `translateY(${-((step / STEPS + 1) * 1.12)}em)`);

class Wheel {
  readonly el: HTMLElement;
  private readonly strip: HTMLElement;
  /** The place it was drawn at last (place()). */
  private drawn = -1;

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'wheel';
    this.strip = document.createElement('div');
    this.strip.className = 'wheel-strip';
    // entry i shows digit (i - 1) mod 10: a 9 above the 0 and a 0 below the 9, for the turn-over
    for (let i = 0; i < 12; i++) {
      const s = document.createElement('span');
      s.textContent = String((i + 9) % 10);
      this.strip.appendChild(s);
    }
    this.el.appendChild(this.strip);
    this.strip.style.transition = 'none';
  }

  /** Stand at `pos` digits (counterdata's wheel position: within half a digit of 0 to 9). */
  draw(pos: number): void {
    const step = Math.round((pos < 0 ? pos + 10 : pos) * STEPS);
    if (step === this.drawn) return;
    this.drawn = step;
    this.strip.style.transform = place(step);
  }
}

export class RollingCounter {
  readonly el: HTMLElement;
  private readonly wheels: Wheel[] = [];
  private readonly seps: HTMLElement[] = [];
  private readonly motion = new CounterMotion();
  private readonly pos: number[] = new Array<number>(DIGITS).fill(0);
  /** The number whose leading zeros are dimmed. */
  private leadFor = -1;
  private moving = false;

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'wheels';
    this.el.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < DIGITS; i++) {
      if (i === 2 || i === 5) {
        const sep = document.createElement('div');
        sep.className = 'wheel-sep';
        sep.textContent = ',';
        this.seps.push(sep);
        this.el.appendChild(sep);
      }
      const w = new Wheel();
      this.wheels.push(w);
      this.el.appendChild(w.el);
    }
    this.draw();
  }

  /** The digit-group separator of the current language. */
  setSeparator(sep: string): void {
    for (const s of this.seps) s.textContent = sep;
  }

  /** The true count: the wheels roll to it, or (the first time, and with reduced motion) stand on it at once. */
  set(value: number, instant: boolean): void {
    if (value === this.motion.target && !instant) return;
    this.motion.set(value, instant);
    this.moving = this.motion.moving;
    this.draw();
  }

  /**
   * A milestone: every wheel flips toward the next digit and springs back,
   * the last digit first. With reduced motion the wheels stay still and glow.
   */
  flourish(reducedMotion: boolean): void {
    if (reducedMotion) {
      this.el.classList.remove('glow');
      void this.el.offsetWidth;
      this.el.classList.add('glow');
      return;
    }
    this.motion.flip();
    this.moving = true;
  }

  frame(dt: number): void {
    if (!this.moving) return;
    this.moving = this.motion.step(dt);
    this.draw();
  }

  private draw(): void {
    this.motion.positions(this.pos);
    for (let i = 0; i < DIGITS; i++) this.wheels[i].draw(this.pos[i]);
    // the zeros in front of the number shown are dimmed (never the last wheel)
    const shown = this.motion.shown;
    if (shown !== this.leadFor) {
      this.leadFor = shown;
      let lead = true;
      for (let i = 0; i < DIGITS; i++) {
        const d = Math.floor(shown / 10 ** (DIGITS - 1 - i)) % 10;
        if (d !== 0 || i === DIGITS - 1) lead = false;
        this.wheels[i].el.classList.toggle('lead', lead);
      }
    }
  }

  /** The digits the wheels are turning to, as text (for tests and screen readers). */
  get text(): string {
    return String(this.motion.target).padStart(DIGITS, '0');
  }
}
