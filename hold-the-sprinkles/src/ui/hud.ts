// The heads-up display. It reads the simulation each frame and touches the DOM
// only when something it shows has changed. It never changes the game.

import { fmtFixed, fmtInt, fmtMoney, fmtPercent, getLocale, t, toolNameKey, type StrKey } from '../i18n/index.ts';
import { TOTAL_SPRINKLES } from '../sim/geom.ts';
import type { Sim, SimEvent } from '../sim/state.ts';
import { RollingCounter } from './counter.ts';
import { POUCH, TWEEZERS, keycap } from './icons.ts';

export interface HudFrame {
  sim: Sim;
  dt: number;
  /** Index of the inlet the player stands at, or -1. */
  atInlet: number;
  autoPour: boolean;
  /** Label of the interact binding on the device in use ("E", "A"). */
  interactGlyph: string;
  /** Steady Hands reticle offset from the centre of the screen, in CSS pixels. */
  reticleX: number;
  reticleY: number;
  reducedMotion: boolean;
  centreDot: boolean;
  highContrast: boolean;
}

export type OverlayMode = 'start' | 'resume' | 'none';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent?: HTMLElement): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  e.className = cls;
  if (parent) parent.appendChild(e);
  return e;
};

/** Money earned per minute over the last minute, on the presentation clock. */
class RateMeter {
  private readonly times: number[] = [];
  private readonly values: number[] = [];
  private clock = 0;
  private nextSample = 0;
  rate = 0;
  ready = false;

  update(dt: number, earned: number): void {
    this.clock += dt;
    if (this.clock < this.nextSample) return;
    this.nextSample = this.clock + 1;
    this.times.push(this.clock);
    this.values.push(earned);
    while (this.times.length > 2 && this.clock - this.times[0] > 60) {
      this.times.shift();
      this.values.shift();
    }
    const span = this.clock - this.times[0];
    this.ready = span >= 5;
    this.rate = span > 0 ? ((earned - this.values[0]) / span) * 60 : 0;
  }
}

export class Hud {
  readonly root: HTMLElement;
  readonly counter = new RollingCounter();
  private readonly caption: HTMLElement;
  private readonly pct: HTMLElement;
  private readonly moneyLabel: HTMLElement;
  private readonly moneyValue: HTMLElement;
  private readonly moneyRate: HTMLElement;
  private readonly moneyPop: HTMLElement;
  private readonly pouch: HTMLElement;
  private readonly pouchFill: SVGRectElement;
  private readonly pouchLabel: HTMLElement;
  private readonly pouchCount: HTMLElement;
  private readonly toolName: HTMLElement;
  private readonly toolFoot: HTMLElement;
  private readonly reticle: HTMLElement;
  private readonly prompt: HTMLElement;
  private readonly hint: HTMLElement;
  readonly overlay: HTMLElement;
  private readonly overlayTitle: HTMLElement;
  private readonly overlaySub: HTMLElement;
  private readonly overlayBtn: HTMLButtonElement;
  private overlayMode: OverlayMode = 'start';
  private readonly rate = new RateMeter();
  private shown = { remaining: -1, money: -1, rate: '', pouch: '', tool: -1, prompt: '', reticle: '', fill: -1, foot: '' };
  private popTimer = 0;
  private hintTimer = 0;
  private edgeTimer = 0;
  private first = true;
  private readonly counterValue: HTMLSpanElement;

  constructor(parent: HTMLElement) {
    this.root = el('div', 'hud', parent);

    // The wheels are decoration for assistive technology; the plain number sits beside them.
    // No live region: the count changes several times a second and would drown everything else.
    const counter = el('div', 'hud-counter', this.root);
    this.counterValue = el('span', 'sr-only', counter);
    counter.appendChild(this.counter.el);
    this.caption = el('div', 'counter-caption', counter);
    this.pct = el('span', 'pct');

    const money = el('div', 'hud-money tag', this.root);
    this.moneyLabel = el('div', 'money-label', money);
    this.moneyValue = el('div', 'money-value', money);
    this.moneyRate = el('div', 'money-rate', money);
    this.moneyPop = el('div', 'money-pop', money);

    this.pouch = el('div', 'hud-pouch tag', this.root);
    this.pouch.innerHTML = POUCH;
    this.pouchFill = this.pouch.querySelector('.pouch-fill') as SVGRectElement;
    const ptext = el('div', 'pouch-text', this.pouch);
    this.pouchLabel = el('div', 'pouch-label', ptext);
    this.pouchCount = el('div', 'pouch-count', ptext);
    this.pouch.addEventListener('animationend', () => this.pouch.classList.remove('bounce'));

    const tool = el('div', 'hud-tool tag', this.root);
    tool.innerHTML = TWEEZERS;
    const ttext = el('div', 'tool-text', tool);
    this.toolName = el('div', 'tool-name', ttext);
    this.toolFoot = el('div', 'tool-foot', ttext);

    this.reticle = el('div', 'reticle', this.root);
    this.reticle.innerHTML = '<svg viewBox="-16 -16 32 32"><circle class="ring-out" r="8"/><circle class="ring-in" r="8"/><circle class="dot" r="2.2"/></svg>';
    this.reticle.addEventListener('animationend', () => this.reticle.classList.remove('pulse'));

    this.prompt = el('div', 'hud-prompt tag', this.root);
    this.hint = el('div', 'hint tag', this.root);

    this.overlay = el('div', 'overlay', this.root);
    const card = el('div', 'overlay-card tag', this.overlay);
    this.overlayTitle = el('div', 'overlay-title', card);
    this.overlaySub = el('div', 'overlay-sub', card);
    this.overlayBtn = el('button', 'btn', card);
    this.overlayBtn.type = 'button';
    this.relabel();
  }

  /** The language changed: redo every label. */
  relabel(): void {
    this.counter.setSeparator(getLocale() === 'tr' ? '.' : ',');
    this.moneyLabel.textContent = t('hud.money');
    this.pouchLabel.textContent = t('hud.pouch');
    this.overlayTitle.textContent = t('app.title');
    this.overlaySub.textContent = t('app.diner');
    this.setOverlay(this.overlayMode);
    this.shown = { remaining: -1, money: -1, rate: '', pouch: '', tool: -1, prompt: '', reticle: '', fill: -1, foot: '' };
  }

  setOverlay(mode: OverlayMode): void {
    this.overlayMode = mode;
    this.overlay.classList.toggle('hidden', mode === 'none');
    this.overlay.classList.toggle('resume', mode === 'resume');
    this.overlayBtn.textContent = t(mode === 'resume' ? 'hud.clickToResume' : 'hud.clickToStart');
  }

  get overlayShown(): OverlayMode {
    return this.overlayMode;
  }

  /** A short hint under the counter, gone after a few seconds. */
  showHint(key: StrKey, seconds = 5): void {
    this.hint.textContent = t(key);
    this.hint.classList.add('show');
    this.hintTimer = seconds;
  }

  event(ev: SimEvent): void {
    switch (ev.t) {
      case 'pluck':
        if (ev.index === 0) {
          this.reticle.classList.remove('pulse');
          void this.reticle.offsetWidth;
          this.reticle.classList.add('pulse');
        }
        break;
      case 'pouchFull':
        this.pouch.classList.remove('bounce');
        void this.pouch.offsetWidth;
        this.pouch.classList.add('bounce');
        break;
      case 'pourEnd':
        this.moneyPop.textContent = '+' + fmtMoney(ev.mc);
        this.moneyPop.classList.add('show');
        this.popTimer = 2;
        break;
      case 'edge':
        this.edgeTimer = 2.5;
        break;
      case 'blocked':
        if (ev.why === 'cert') this.showHint('hud.notCertified', 4);
        break;
      default:
        break;
    }
  }

  update(f: HudFrame): void {
    const s = f.sim.s;
    const d = f.sim.d;
    const sh = this.shown;
    this.root.classList.toggle('reduced-motion', f.reducedMotion);

    if (s.remaining !== sh.remaining) {
      this.counter.set(s.remaining, this.first || f.reducedMotion);
      sh.remaining = s.remaining;
      const done = (TOTAL_SPRINKLES - s.remaining) / TOTAL_SPRINKLES;
      this.pct.textContent = fmtPercent(done);
      this.caption.textContent = t('hud.remaining') + ' · ';
      this.caption.appendChild(this.pct);
      this.pct.textContent = t('hud.done', { pct: fmtPercent(done) });
      this.counterValue.textContent = fmtInt(s.remaining);
    }
    this.counter.frame(f.dt);
    this.first = false;

    if (s.money !== sh.money) {
      this.moneyValue.textContent = fmtMoney(s.money);
      sh.money = s.money;
    }
    this.rate.update(f.dt, s.earned);
    const rateText = this.rate.ready ? t('fmt.perMin', { v: fmtMoney(Math.floor(this.rate.rate)) }) : '—';
    if (rateText !== sh.rate) {
      this.moneyRate.textContent = rateText;
      sh.rate = rateText;
    }
    if (this.popTimer > 0) {
      this.popTimer -= f.dt;
      if (this.popTimer <= 0) this.moneyPop.classList.remove('show');
    }

    const cap = Math.max(1, Math.round(d.pouchCap));
    const pouchText = t('hud.pouchCount', { n: fmtInt(s.pouchN), cap: fmtInt(cap) });
    if (pouchText !== sh.pouch) {
      this.pouchCount.textContent = pouchText;
      sh.pouch = pouchText;
    }
    const fill = Math.min(1, s.pouchN / cap);
    if (fill !== sh.fill) {
      sh.fill = fill;
      // the bag spans y = 14..36 in the icon
      const h = 22 * fill;
      this.pouchFill.setAttribute('y', String(36 - h));
      this.pouchFill.setAttribute('height', String(h));
      this.pouch.classList.toggle('near', fill >= 0.8);
      this.pouch.classList.toggle('full', fill >= 1);
    }

    const tool = s.p.tool;
    if (tool !== sh.tool) {
      sh.tool = tool;
      this.toolName.textContent = t(toolNameKey(tool));
    }
    const foot = t('hud.foot.tweezers', { n: fmtInt(Math.max(1, Math.round(d.multiPluck))), r: fmtFixed(d.snapRadius * 100, 0) });
    if (foot !== sh.foot) {
      sh.foot = foot;
      this.toolFoot.textContent = foot;
    }

    // Contextual prompt: the most useful single line, or nothing.
    let prompt = '';
    if (this.edgeTimer > 0) {
      this.edgeTimer -= f.dt;
      prompt = t('hud.edge');
    } else if (s.pourInlet >= 0) prompt = t('hud.pouring');
    else if (s.pouchN > 0 && f.atInlet >= 0 && !f.autoPour) prompt = t('hud.pourHold', { key: '\u0000' });
    else if (s.pouchN >= cap) prompt = t('hud.pouchFull');
    if (prompt !== sh.prompt) {
      sh.prompt = prompt;
      if (prompt.includes('\u0000')) {
        const [a, b] = prompt.split('\u0000');
        this.prompt.textContent = '';
        this.prompt.append(a);
        this.prompt.insertAdjacentHTML('beforeend', keycap(f.interactGlyph));
        this.prompt.append(b);
      } else if (prompt) this.prompt.textContent = prompt;
      this.prompt.classList.toggle('show', prompt !== '');
    }

    const aim = f.sim.aim;
    const ret = `${aim.ok ? 1 : 0}${aim.ok && aim.n > 0 ? 1 : 0}${f.centreDot ? 1 : 0}${f.highContrast ? 1 : 0}`;
    if (ret !== sh.reticle) {
      sh.reticle = ret;
      this.reticle.classList.toggle('far', !aim.ok);
      this.reticle.classList.toggle('target', aim.ok && aim.n > 0);
      this.reticle.classList.toggle('centre-dot', f.centreDot);
      this.reticle.classList.toggle('contrast', f.highContrast);
    }
    this.reticle.style.transform = f.reticleX !== 0 || f.reticleY !== 0 ? `translate(${f.reticleX}px, ${f.reticleY}px)` : '';

    if (this.hintTimer > 0) {
      this.hintTimer -= f.dt;
      if (this.hintTimer <= 0) this.hint.classList.remove('show');
    }
  }

  /** A full-screen notice (no WebGL, lost context). */
  /** A message pinned to the screen; with seconds, it removes itself. */
  static notice(parent: HTMLElement, text: string, seconds = 0): HTMLElement {
    const n = el('div', 'notice tag', parent);
    n.textContent = text;
    if (seconds > 0) setTimeout(() => n.remove(), seconds * 1000);
    return n;
  }
}
