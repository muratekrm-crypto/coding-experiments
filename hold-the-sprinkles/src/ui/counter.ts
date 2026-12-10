// The mechanical sprinkle counter: eight number wheels that roll like a real
// tally counter. Each wheel follows a spring toward its target so that digits
// roll in about 400 ms with a slight overshoot; counting down rolls the wheel
// backwards, so 0 turns over to 9 the short way, as on the real thing. At a
// milestone every wheel spins one whole turn and lands where it was.

const DIGITS = 8;
/** A milestone's flourish: each wheel starts its turn this long after the one to its right, seconds. */
const SPIN_STAGGER = 0.035;

class Wheel {
  readonly el: HTMLElement;
  private readonly strip: HTMLElement;
  private pos = 0;
  private vel = 0;
  private target = 0;
  /** Seconds until a flourish turns this wheel, or -1. */
  private spinIn = -1;
  digit = 0;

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

  set(d: number, instant: boolean): void {
    if (d === this.digit && !instant) return;
    const down = (this.digit - d + 10) % 10;
    const up = (d - this.digit + 10) % 10;
    // Counting down is the normal direction; a larger number (a loaded game) rolls forward.
    this.target += down <= up ? -down : up;
    this.digit = d;
    if (instant) {
      this.pos = this.target;
      this.vel = 0;
      this.render();
    }
  }

  /** One whole turn after `delay` seconds, landing on the digit it shows now. */
  spin(delay: number): void {
    this.spinIn = delay;
  }

  /** Advance the spring. Returns true while the wheel is still moving (or about to). */
  step(dt: number): boolean {
    let pending = false;
    if (this.spinIn >= 0) {
      this.spinIn -= dt;
      if (this.spinIn < 0) this.target -= 10;
      else pending = true;
    }
    const x = this.pos - this.target;
    if (Math.abs(x) < 0.002 && Math.abs(this.vel) < 0.01) {
      if (this.pos !== this.target) {
        this.pos = this.target;
        this.vel = 0;
        this.render();
      }
      return pending;
    }
    // Slightly under-damped: settles in about 0.4 s with a small overshoot.
    const k = 160;
    const c = 19;
    const n = Math.max(1, Math.ceil(dt / 0.004));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      const a = -k * (this.pos - this.target) - c * this.vel;
      this.vel += a * h;
      this.pos += this.vel * h;
    }
    this.render();
    return true;
  }

  private render(): void {
    const m = ((this.pos % 10) + 10) % 10;
    this.strip.style.transform = `translateY(${-(m + 1) * 1.12}em)`;
  }
}

export class RollingCounter {
  readonly el: HTMLElement;
  private readonly wheels: Wheel[] = [];
  private readonly seps: HTMLElement[] = [];
  private value = -1;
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
  }

  /** The digit-group separator of the current language. */
  setSeparator(sep: string): void {
    for (const s of this.seps) s.textContent = sep;
  }

  set(value: number, instant: boolean): void {
    if (value === this.value && !instant) return;
    this.value = value;
    let lead = true;
    for (let i = 0; i < DIGITS; i++) {
      const d = Math.floor(value / 10 ** (DIGITS - 1 - i)) % 10;
      if (d !== 0 || i === DIGITS - 1) lead = false;
      this.wheels[i].set(d, instant);
      this.wheels[i].el.classList.toggle('lead', lead);
    }
    this.moving = !instant;
  }

  /**
   * A milestone: every wheel spins one whole turn, the last digit first, and
   * lands where it was. With reduced motion the wheels stay still and glow.
   */
  flourish(reducedMotion: boolean): void {
    if (reducedMotion) {
      this.el.classList.remove('glow');
      void this.el.offsetWidth;
      this.el.classList.add('glow');
      return;
    }
    for (let i = 0; i < DIGITS; i++) this.wheels[i].spin((DIGITS - 1 - i) * SPIN_STAGGER);
    this.moving = true;
  }

  frame(dt: number): void {
    if (!this.moving) return;
    let any = false;
    for (const w of this.wheels) if (w.step(dt)) any = true;
    this.moving = any;
  }

  /** The digits the wheels are turning to, as text (for tests and screen readers). */
  get text(): string {
    return this.wheels.map((w) => w.digit).join('');
  }
}
