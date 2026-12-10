// The heads-up display. It reads the simulation each frame and touches the DOM
// only when something it shows has changed. It never changes the game.

import { CATALOG, findItem } from '../content/catalog.ts';
import { TOOLS, TOOL_BRUSH, TOOL_RIDE, TOOL_SCRAPER, TOOL_VAC } from '../content/tools.ts';
import { catKey, fmtInt, fmtMoney, fmtPercent, fmtRate, getLocale, t, toolNameKey, zoneNameKey, type StrKey } from '../i18n/index.ts';
import { R_MAJOR, R_TUBE, TOTAL_SPRINKLES, ringAt } from '../sim/geom.ts';
import { wrapPi } from '../sim/dmath.ts';
import { SPAWN } from '../content/pass.ts';
import type { PlaceKind } from '../sim/place.ts';
import type { RefuseReason, Sim, SimEvent } from '../sim/state.ts';
import type { Target } from '../app/interact.ts';
import { RATE_MIN_SECS, earnRate, rateRows, type Who } from './clockdata.ts';
import { RollingCounter } from './counter.ts';
import { el, fillRich, keyMark } from './dom.ts';
import { POUCH, TOOL_ICONS, TWEEZERS, arrow } from './icons.ts';
import { fmtNum, itemValues } from './values.ts';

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
  /** Labels of the bindings the prompts name, on the device in use. */
  useGlyph: string;
  catalogGlyph: string;
  /** What Interact would do here (app/interact.ts), and placement mode. */
  target: Target;
  placing: PlaceKind | null;
  placeWhy: RefuseReason | 'far' | null;
  /** The player stands where the catalog can be opened. */
  atCatalog: boolean;
  laneLocked: boolean;
  /** The camera is behind the Glazier (no reticle). */
  third: boolean;
  /** A trip under way (View.trip: 1 tube, 2 zipline, 3 a plain fade) and how far along, 0..1. */
  trip: number;
  tripT: number;
  /** Camera heading, for the compass. */
  yaw: number;
  /** The waypoint set on the map, or null. */
  waypoint: { u: number; v: number } | null;
}

/** The compass strip shows this much of the horizon either side of the heading, radians. */
const COMPASS_HALF = (75 * Math.PI) / 180;

/** Placement refusals the prompt explains. */
const PLACE_WHY: Partial<Record<RefuseReason | 'far', StrKey>> = {
  pad: 'hud.place.bad.pad',
  edge: 'hud.place.bad.edge',
  crowded: 'hud.place.bad.crowded',
  far: 'hud.place.bad.far',
  spot: 'hud.place.bad.far',
};

const PLACE_PROMPT: Record<PlaceKind, StrKey> = { inlet: 'hud.place.inlet', colony: 'hud.place.colony', post: 'hud.place.post' };
const READY_PROMPT: Record<PlaceKind, StrKey> = { inlet: 'hud.place.ready.inlet', colony: 'hud.place.ready.colony', post: 'hud.place.ready.post' };
const PICKUP_PROMPT: Record<PlaceKind, StrKey> = { inlet: 'hud.pickup.inlet', colony: 'hud.pickup.colony', post: 'hud.pickup.post' };
const PANEL_KEYS: Record<Who, StrKey> = { you: 'hud.panel.you', ants: 'hud.panel.ants', bots: 'hud.panel.bots', posts: 'hud.panel.posts' };

export type OverlayMode = 'start' | 'resume' | 'none';
/** What the break card offers besides getting back to work. */
export type PauseAction = 'settings' | 'export' | 'leave';
const PAUSE_KEYS: Record<PauseAction, StrKey> = { settings: 'pause.settings', export: 'pause.export', leave: 'pause.leave' };

/** The rate under the wages is worked out again every this many ticks (and at once for another game). */
const RATE_EVERY = 30;

/** An amount owed, to the cent, rounded up: the line never says $0.00 while something is owed. */
function owedText(mc: number): string {
  return fmtMoney(Math.ceil(mc / 1000) * 1000);
}

export class Hud {
  readonly root: HTMLElement;
  readonly counter = new RollingCounter();
  private readonly caption: HTMLElement;
  private readonly pct: HTMLElement;
  private readonly moneyLabel: HTMLElement;
  private readonly moneyValue: HTMLElement;
  private readonly moneyRate: HTMLElement;
  private readonly moneyDebt: HTMLElement;
  private readonly moneyPop: HTMLElement;
  private readonly pouch: HTMLElement;
  private readonly pouchFill: SVGRectElement;
  private readonly pouchLabel: HTMLElement;
  private readonly pouchCount: HTMLElement;
  private readonly tool: HTMLElement;
  private readonly toolPic: HTMLElement;
  private readonly toolName: HTMLElement;
  private readonly toolFoot: HTMLElement;
  private readonly toolSlots: HTMLElement;
  private readonly statFlash: HTMLElement;
  private statTimer = 0;
  private readonly panel: HTMLElement;
  private panelIn = 0;
  private panelKey = '';
  private readonly reticle: HTMLElement;
  private readonly travel: HTMLElement;
  private readonly travelText: HTMLElement;
  private readonly compass: HTMLElement;
  private readonly compassMarks: HTMLElement[] = [];
  private readonly prompt: HTMLElement;
  private readonly hint: HTMLElement;
  readonly overlay: HTMLElement;
  private readonly overlayTitle: HTMLElement;
  private readonly overlaySub: HTMLElement;
  private readonly overlayBtn: HTMLButtonElement;
  private readonly pauseBtns = new Map<PauseAction, HTMLButtonElement>();
  /** The break card's buttons (settings, export, save and clock out). */
  onPause: ((a: PauseAction) => void) | null = null;
  private overlayMode: OverlayMode = 'start';
  /** The game and tick the rate was last worked out for. */
  private rateSim: Sim | null = null;
  private rateTick = 0;
  /** The debt last seen, and in which game: when it reaches zero the HUD says so. */
  private debtSim: Sim | null = null;
  private lastDebt = 0;
  private shown = { remaining: -1, money: -1, rate: '', debt: '', pouch: '', tool: -1, prompt: '', reticle: '', fill: -1, foot: '', slots: '' };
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
    this.moneyDebt = el('div', 'money-debt hidden', money);
    this.moneyPop = el('div', 'money-pop', money);

    this.pouch = el('div', 'hud-pouch tag', this.root);
    this.pouch.innerHTML = POUCH;
    this.pouchFill = this.pouch.querySelector('.pouch-fill') as SVGRectElement;
    const ptext = el('div', 'pouch-text', this.pouch);
    this.pouchLabel = el('div', 'pouch-label', ptext);
    this.pouchCount = el('div', 'pouch-count', ptext);
    this.pouch.addEventListener('animationend', () => this.pouch.classList.remove('bounce'));

    this.statFlash = el('div', 'stat-flash tag', this.root);
    this.statFlash.setAttribute('role', 'status');
    this.panel = el('div', 'hud-panel tag hidden', this.root);

    this.tool = el('div', 'hud-tool tag', this.root);
    this.toolPic = el('div', 'tool-pic', this.tool);
    this.toolPic.innerHTML = TWEEZERS;
    const ttext = el('div', 'tool-text', this.tool);
    this.toolName = el('div', 'tool-name', ttext);
    this.toolFoot = el('div', 'tool-foot', ttext);
    this.toolSlots = el('div', 'tool-slots', ttext);

    this.reticle = el('div', 'reticle', this.root);
    this.reticle.innerHTML = '<svg viewBox="-16 -16 32 32"><circle class="ring-out" r="8"/><circle class="ring-in" r="8"/><circle class="dot" r="2.2"/></svg>';
    this.reticle.addEventListener('animationend', () => this.reticle.classList.remove('pulse'));

    this.prompt = el('div', 'hud-prompt tag', this.root);
    this.hint = el('div', 'hint tag', this.root);

    // A strip under the counter: where the Pass, the inlets and posts, and the waypoint lie.
    this.compass = el('div', 'hud-compass', this.root);
    this.compass.setAttribute('aria-hidden', 'true');
    el('div', 'compass-tick', this.compass);

    // Tube rides: a short ride down the tube, or a plain fade.
    this.travel = el('div', 'hud-travel hidden', this.root);
    const tunnel = el('div', 'travel-tunnel', this.travel);
    for (let i = 0; i < 6; i++) el('div', 'travel-ring', tunnel).style.setProperty('--k', String(i));
    this.travelText = el('div', 'travel-text', this.travel);

    this.overlay = el('div', 'overlay', this.root);
    const card = el('div', 'overlay-card tag', this.overlay);
    this.overlayTitle = el('div', 'overlay-title', card);
    this.overlaySub = el('div', 'overlay-sub', card);
    this.overlayBtn = el('button', 'btn', card);
    this.overlayBtn.type = 'button';
    // The break card: a click anywhere else gets back to work; these do not.
    const row = el('div', 'overlay-actions', card);
    for (const a of ['settings', 'export', 'leave'] as const) {
      const b = el('button', 'overlay-action', row);
      b.type = 'button';
      b.dataset.pause = a;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        this.onPause?.(a);
      });
      this.pauseBtns.set(a, b);
    }
    this.relabel();
  }

  /** The language changed: redo every label. */
  relabel(): void {
    this.counter.setSeparator(getLocale() === 'tr' ? '.' : ',');
    this.moneyLabel.textContent = t('hud.money');
    this.pouchLabel.textContent = t('hud.pouch');
    this.overlayTitle.textContent = t('app.title');
    this.overlaySub.textContent = t('app.diner');
    for (const [a, b] of this.pauseBtns) b.textContent = t(PAUSE_KEYS[a]);
    this.setOverlay(this.overlayMode);
    this.shown = { remaining: -1, money: -1, rate: '', debt: '', pouch: '', tool: -1, prompt: '', reticle: '', fill: -1, foot: '', slots: '' };
    this.rateSim = null;
    this.panelIn = 0;
    this.panelKey = '';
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
    this.showText(t(key), seconds);
  }

  /** As showHint, with text that is already filled in. */
  showText(text: string, seconds = 5): void {
    this.hint.textContent = text;
    this.hint.classList.add('show');
    this.hintTimer = seconds;
  }

  /** After a purchase, the stat it changed shows its new value for two seconds. */
  flashStat(text: string): void {
    this.statFlash.textContent = text;
    this.statFlash.classList.remove('show');
    void this.statFlash.offsetWidth;
    this.statFlash.classList.add('show');
    this.statTimer = 2;
  }

  event(ev: SimEvent, sim?: Sim): void {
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
        // still paying off a credit: half of what was just earned went to it
        if (sim && sim.s.debt > 0) el('div', 'pop-note', this.moneyPop).textContent = t('hud.popCredit');
        this.moneyPop.classList.add('show');
        this.popTimer = 2;
        break;
      case 'edge':
        this.edgeTimer = 2.5;
        break;
      case 'blocked':
        if (ev.why === 'cert') this.showHint('hud.notCertified', 4);
        break;
      case 'buy': {
        const idx = findItem(ev.item);
        if (!sim || idx < 0 || CATALOG[idx].zones) break;
        const v = itemValues(sim, idx);
        this.flashStat(t('hud.stat', { item: t(catKey(CATALOG[idx], 'name')), v: v.cur ?? t('cat.new') }));
        break;
      }
      case 'cert':
        if (ev.credit) this.showText(t('hud.credit'), 7);
        else this.showText(t('hud.certified', { zone: t(zoneNameKey(ev.zone)) }), 4);
        break;
      case 'zoneDone':
        this.showText(ev.bonus > 0 ? t('hud.zoneDone', { zone: t(zoneNameKey(ev.zone)), v: fmtMoney(ev.bonus) }) : t('hud.zoneDoneNoBonus', { zone: t(zoneNameKey(ev.zone)) }), 5);
        break;
      case 'place':
        this.showHint(ev.kind === 'inlet' ? 'hud.placed.inlet' : ev.kind === 'post' ? 'hud.placed.post' : 'hud.placed.colony', 3);
        break;
      case 'unloadEnd':
        this.moneyPop.textContent = '+' + fmtMoney(ev.mc);
        if (sim && sim.s.debt > 0) el('div', 'pop-note', this.moneyPop).textContent = t('hud.popCredit');
        this.moneyPop.classList.add('show');
        this.popTimer = 2;
        break;
      case 'hopperFull':
        this.pouch.classList.remove('bounce');
        void this.pouch.offsetWidth;
        this.pouch.classList.add('bounce');
        break;
      case 'tool':
        if (ev.tool === TOOL_RIDE) this.showHint('hud.rideOn', 3);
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
    // Earnings a minute, from the shift's own history (saved with it), so a
    // loaded or new shift shows its real rate at once.
    if (f.sim !== this.rateSim || s.tick < this.rateTick || s.tick - this.rateTick >= RATE_EVERY) {
      this.rateSim = f.sim;
      this.rateTick = s.tick;
      const r = earnRate(f.sim);
      const rateText = r.secs >= RATE_MIN_SECS ? t('fmt.perMin', { v: fmtMoney(Math.floor(r.mcPerMin)) }) : '—';
      if (rateText !== sh.rate) {
        this.moneyRate.textContent = rateText;
        sh.rate = rateText;
      }
    }
    // A certificate on credit: what is still owed stays in view until it is paid off.
    const debtText = s.debt > 0 ? t('hud.debt', { v: owedText(s.debt) }) : '';
    if (debtText !== sh.debt) {
      this.moneyDebt.textContent = debtText;
      this.moneyDebt.classList.toggle('hidden', debtText === '');
      sh.debt = debtText;
    }
    if (f.sim === this.debtSim && this.lastDebt > 0 && s.debt === 0) this.showHint('hud.creditPaid', 4);
    this.debtSim = f.sim;
    this.lastDebt = s.debt;
    if (this.popTimer > 0) {
      this.popTimer -= f.dt;
      if (this.popTimer <= 0) this.moneyPop.classList.remove('show');
    }

    const cap = Math.max(1, Math.round(d.pouchCap));
    // On the Glazier the meter shows its hopper; hooked up, what is collected goes straight down the tube.
    const riding = s.p.tool === TOOL_RIDE;
    const hooked = !riding && f.sim.hooked >= 0;
    const meterN = riding ? s.hopperN : s.pouchN;
    const meterCap = riding ? Math.max(1, Math.round(d.hopperCap)) : cap;
    const pouchText = `${riding ? 'r' : hooked ? 'h' : 'p'}${t('hud.pouchCount', { n: fmtInt(meterN), cap: fmtInt(meterCap) })}`;
    if (pouchText !== sh.pouch) {
      this.pouchLabel.textContent = t(riding ? 'hud.hopper' : hooked ? 'hud.hooked' : 'hud.pouch');
      this.pouchCount.textContent = pouchText.slice(1);
      this.pouch.classList.toggle('hooked', hooked);
      sh.pouch = pouchText;
    }
    const fill = Math.min(1, meterN / meterCap);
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
      this.toolPic.innerHTML = TOOL_ICONS[tool] ?? TWEEZERS;
      this.tool.style.setProperty('--accent', TOOLS[tool].accent);
    }
    let foot: string;
    if (tool === TOOL_BRUSH) foot = t('hud.foot.brush', { r: fmtNum(d.brushRadius * 100, 1), n: fmtNum(d.brushRate, 2) });
    else if (tool === TOOL_SCRAPER) foot = t('hud.foot.scraper', { w: fmtNum(d.bladeWidth, 2), s: fmtNum(d.pushSpeed, 2) });
    else if (tool === TOOL_VAC) foot = t('hud.foot.vac', { r: fmtNum(d.vacRange, 2), a: fmtInt(Math.round(d.vacCone * 2)), n: fmtInt(Math.round(d.vacSuction)) });
    else if (tool === TOOL_RIDE) foot = t('hud.foot.ride', { w: fmtNum(d.deckWidth, 2), s: fmtNum(d.rideSpeed, 2) });
    else foot = t('hud.foot.tweezers', { n: fmtInt(Math.max(1, Math.round(d.multiPluck))), r: fmtNum(d.snapRadius * 100, 1) });
    if (f.laneLocked) foot = t('hud.foot.laneLock', { foot });
    if (foot !== sh.foot) {
      sh.foot = foot;
      this.toolFoot.textContent = foot;
    }
    // The tools the player owns, by their number key; the one in hand is marked.
    let slots = '';
    for (let i = 0; i < TOOLS.length; i++) {
      const u = TOOLS[i].unlock;
      if (u === null || d[u] >= 1) slots += `${i}${i === tool ? '*' : ''},`;
    }
    if (slots !== sh.slots) {
      sh.slots = slots;
      this.toolSlots.textContent = '';
      const owned = slots.split(',').filter(Boolean);
      if (owned.length > 1) {
        for (const o of owned) {
          const k = el('span', o.endsWith('*') ? 'slot current' : 'slot', this.toolSlots);
          k.textContent = String(Number.parseInt(o, 10) + 1);
        }
      }
    }

    // Contextual prompt: the most useful single line, or nothing.
    const key = keyMark(f.interactGlyph);
    let prompt = '';
    if (this.edgeTimer > 0) this.edgeTimer -= f.dt;
    if (f.trip > 0) prompt = '';
    else if (f.placing) {
      const why = f.placeWhy ? PLACE_WHY[f.placeWhy] : undefined;
      prompt = why ? t(why) : t(PLACE_PROMPT[f.placing], { use: keyMark(f.useGlyph), back: key });
    } else if (this.edgeTimer > 0) prompt = t('hud.edge');
    else if (s.pourInlet >= 0) prompt = t('hud.pouring');
    else if (s.unloadInlet >= 0) prompt = t('hud.unloading');
    else if (s.pouchN > 0 && f.atInlet >= 0 && !f.autoPour) prompt = t('hud.pourHold', { key });
    else if (riding && s.hopperN >= d.hopperCap) prompt = t('hud.hopperFull');
    else if (!riding && s.pouchN >= cap) prompt = t('hud.pouchFull');
    else if (f.target?.t === 'catalog') prompt = t('hud.openCatalog', { key });
    else if (f.target?.t === 'clock') prompt = t('hud.openClock', { key });
    else if (f.target?.t === 'zip') prompt = t('hud.zip', { key });
    else if (f.target?.t === 'pickup') prompt = t(PICKUP_PROMPT[f.target.kind], { key });
    else if (f.target?.t === 'tube') prompt = t('hud.tube', { key });
    else if (f.atCatalog) prompt = t('hud.openCatalog', { key: keyMark(f.catalogGlyph) });
    else if (f.target?.t === 'place') prompt = t(READY_PROMPT[f.target.kind], { key, n: fmtInt(f.target.free) });
    if (prompt !== sh.prompt) {
      sh.prompt = prompt;
      if (prompt) fillRich(this.prompt, prompt);
      this.prompt.classList.toggle('show', prompt !== '');
    }

    if (this.statTimer > 0) {
      this.statTimer -= f.dt;
      if (this.statTimer <= 0) this.statFlash.classList.remove('show');
    }
    this.updatePanel(f);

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
    // no reticle behind the Glazier (nothing is aimed from the seat) or on the way somewhere
    this.reticle.classList.toggle('hidden', f.third || f.trip > 0);

    this.updateTravel(f);
    this.updateCompass(f);

    if (this.hintTimer > 0) {
      this.hintTimer -= f.dt;
      if (this.hintTimer <= 0) this.hint.classList.remove('show');
    }
  }

  /** A tube ride (or a plain fade): the view goes dark into the tube and comes up at the other end. */
  private updateTravel(f: HudFrame): void {
    const covered = f.trip === 1 || f.trip === 3;
    this.travel.classList.toggle('hidden', !covered);
    if (!covered) return;
    this.travel.classList.toggle('fade', f.trip === 3);
    const tt = f.tripT;
    // in over the first quarter, out over the last
    const a = tt < 0.25 ? tt / 0.25 : tt > 0.75 ? (1 - tt) / 0.25 : 1;
    this.travel.style.opacity = a.toFixed(3);
    const text = t(f.sim.s.p.travelKind === 0 ? 'hud.travel.tube' : 'hud.travel.zip');
    if (this.travelText.textContent !== text) this.travelText.textContent = text;
  }

  /**
   * The compass strip: the Pass, every inlet and post, the zipline's anchors
   * and the waypoint, placed by their bearing from where the camera looks.
   * Bearings are taken on the frosting unrolled, as the map draws it.
   */
  private updateCompass(f: HudFrame): void {
    const s = f.sim.s;
    const p = s.p;
    const marks: { kind: string; u: number; v: number; label?: string }[] = [];
    marks.push({ kind: 'pass', u: SPAWN.x / R_MAJOR, v: SPAWN.y / R_TUBE, label: t('hud.compass.pass') });
    for (let i = 1; i < s.inlets.length; i++) marks.push({ kind: s.inlets[i].kind === 2 ? 'post' : 'inlet', u: s.inlets[i].u, v: s.inlets[i].v });
    if (f.waypoint) marks.push({ kind: 'waypoint', u: f.waypoint.u, v: f.waypoint.v, label: t('hud.compass.waypoint') });
    const hide = f.trip > 0;
    this.compass.classList.toggle('hidden', hide);
    if (hide) return;
    while (this.compassMarks.length < marks.length) this.compassMarks.push(el('div', 'compass-mark', this.compass));
    for (let i = 0; i < this.compassMarks.length; i++) {
      const m = this.compassMarks[i];
      const mk = marks[i];
      if (!mk) {
        m.classList.add('hidden');
        continue;
      }
      const ring = ringAt(0.5 * (p.v + mk.v));
      const dx = wrapPi(mk.u - p.u) * ring;
      const dy = (mk.v - p.v) * R_TUBE;
      const dist = Math.hypot(dx, dy);
      // bearing in the tangent frame, as the camera's yaw measures it (+u is 0, +v is a quarter turn)
      const rel = wrapPi(Math.atan2(dy, dx) - f.yaw);
      const show = dist > 2 && Math.abs(rel) <= COMPASS_HALF;
      m.classList.toggle('hidden', !show);
      if (!show) continue;
      // turning left (positive yaw) moves things to the right of the strip
      const x = (-rel / COMPASS_HALF) * 50 + 50;
      m.style.left = `${x.toFixed(2)}%`;
      const text = mk.label ? `${mk.label} ${fmtInt(Math.round(dist))} m` : '';
      const k = `${mk.kind}|${text}`;
      if (m.dataset.k !== k) {
        m.dataset.k = k;
        m.className = `compass-mark ${mk.kind}`;
        m.textContent = text;
      }
    }
  }

  /**
   * The small Time Clock panel: sprinkles a second and dollars a minute for
   * the player and each crew type, with a trend arrow. Shown once there is a
   * crew to compare with; refreshed once a second.
   */
  private updatePanel(f: HudFrame): void {
    this.panelIn -= f.dt;
    if (this.panelIn > 0) return;
    this.panelIn = 1;
    const rows = rateRows(f.sim);
    const show = rows.length > 1;
    this.panel.classList.toggle('hidden', !show);
    if (!show) return;
    const key = rows.map((r) => `${r.who}${fmtRate(r.perSec)}${r.trend}${fmtMoney(r.mcPerMin)}`).join('|');
    if (key === this.panelKey) return;
    this.panelKey = key;
    this.panel.textContent = '';
    for (const r of rows) {
      const line = el('div', 'panel-row', this.panel);
      el('span', 'panel-who', line).textContent = t(PANEL_KEYS[r.who]);
      el('span', 'panel-rate', line).textContent = t('unit.perSec', { v: fmtRate(r.perSec) });
      const tr = el('span', `panel-trend trend-${r.trend > 0 ? 'up' : r.trend < 0 ? 'down' : 'flat'}`, line);
      if (r.trend !== 0) tr.innerHTML = arrow(r.trend > 0 ? 'up' : 'down');
      el('span', 'panel-money', line).textContent = t('fmt.perMin', { v: fmtMoney(r.mcPerMin) });
    }
  }

  /** A message pinned to the screen; with seconds, it removes itself. */
  static notice(parent: HTMLElement, text: string, seconds = 0): HTMLElement {
    const n = el('div', 'notice tag', parent);
    n.textContent = text;
    if (seconds > 0) setTimeout(() => n.remove(), seconds * 1000);
    return n;
  }
}
