// The heads-up display. It reads the simulation each frame and touches the DOM
// only when something it shows has changed. It never changes the game.

import { CATALOG, findItem } from '../content/catalog.ts';
import { TOOLS, TOOL_FAN, TOOL_RIDE, TOOL_TUNING } from '../content/tools.ts';
import { moneyStep } from '../i18n/format.ts';
import { catKey, fmtInt, fmtMoney, fmtMoneyShort, fmtPercent, fmtRate, getLocale, partyKey, t, toolNameKey, zoneNameKey, type Params, type StrKey } from '../i18n/index.ts';
import { aCentOrMore } from '../i18n/format.ts';
import { saw } from '../platform/sights.ts';
import { R_MAJOR, R_TUBE, TOTAL_SPRINKLES, surfDist } from '../sim/geom.ts';
import { SPAWN } from '../content/pass.ts';
import type { GustPlan } from '../sim/fan.ts';
import type { PlaceKind } from '../sim/place.ts';
import type { RefuseReason, Sim, SimEvent } from '../sim/state.ts';
import { starsEarned, starsFree } from '../sim/stars.ts';
import { MOMENT_FLY, MOMENT_MUG } from '../sim/moments.ts';
import type { Target } from '../app/interact.ts';
import { RATE_MIN_SECS, rateSnapshot, type RateRow, type RateSnapshot, type Who } from './clockdata.ts';
import { COMPASS_HALF, compassAngle, compassX } from './compassdata.ts';
import { RollingCounter } from './counter.ts';
import type { Action } from '../platform/input.ts';
import { el, fillRich, fillSlots, keyMark, padMark } from './dom.ts';
import { HintLine, type HintKind } from './hintqueue.ts';
import { BotLine } from './botline.ts';
import { FORK, POUCH, SKIP, STAR, TOOL_ICONS, TWEEZERS, arrow } from './icons.ts';
import { FindCard } from './findcard.ts';
import { intakeHolds } from './pourdata.ts';
import { PlaqueCard } from './plaquecard.ts';
import { PARTY, partyMc } from '../content/party.ts';
import { LOOK_UP } from '../content/ending.ts';
import { choiceNameKey } from '../content/music.ts';
import { ForkGauge } from './forkgauge.ts';
import { findsTaken } from './finddata.ts';
import { mergePop, stackStat, statText, type MoneyPop, type StatLine } from './hudmerge.ts';
import type { LastPrompt } from './lastonedata.ts';
import { milestoneText, type CeremonyKind } from './milestonedata.ts';
import { TicketRail } from './rail.ts';
import { NAME_QUIET, reticleNameKey } from './reticledata.ts';
import { SLIP_STAY, addSale, slipText, type Sale, type SlipCredit } from './slipdata.ts';
import { ticketPlace, ticketTarget, tutorialFirst, tutorialPrompt, type TutorialPrompt } from './ticketdata.ts';
import { TICKETS } from '../content/tickets.ts';
import { footStats, toolFoot } from './tooldata.ts';
import { itemValues } from './values.ts';
import { fmtClock } from '../i18n/format.ts';
import { PerfOverlay, type PerfReading } from './perf.ts';
import type { PictureState } from './picture.ts';

/**
 * The caps of the device used last, for words made after the frame that asked for them: a hint waiting its turn, and
 * every line made again when the device changes (main.ts gives the input's; job M6-24).
 */
export interface HudKeys {
  /** The cap of an action's binding on the device used last, marked for fillRich() (dom.ts actionMark). */
  mark(a: Action): string;
  /** The gamepad was used last. */
  pad(): boolean;
}

export interface HudFrame {
  sim: Sim;
  dt: number;
  /** Index of the inlet the player stands at, or -1. */
  atInlet: number;
  autoPour: boolean;
  /**
   * The gamepad is the device used last: the prompts name its buttons. The glyphs below are its caps then, a key's
   * otherwise, marked for fillRich() (dom.ts actionMark): they follow the device used last (CMF-011).
   */
  pad: boolean;
  /** The cap of the interact binding on the device in use ("E", "A"). */
  interactGlyph: string;
  /** The cap of the fork's binding ("F", "D-pad up"). */
  forkGlyph: string;
  /** The cap of the gust's binding, or '' on a gamepad (there the use button calls a gust, the remote in hand). */
  gustGlyph: string;
  /** Steady Hands reticle offset from the centre of the screen, in CSS pixels. */
  reticleX: number;
  reticleY: number;
  reducedMotion: boolean;
  /** The centre dot: always at the middle of the view while it is on, wherever Steady Hands puts the reticle. */
  centreDot: boolean;
  highContrast: boolean;
  /** The shift clock on screen (a setting, off by default): its seconds, or null when it is off. */
  shiftClock: number | null;
  /** The performance overlay (a setting, off by default): this frame's reading, or null when it is off. */
  perf: PerfReading | null;
  /** Caps of the bindings the prompts name, on the device in use. */
  useGlyph: string;
  catalogGlyph: string;
  /** ... and of the one that takes the tweezers in hand (on a pad, which has no button for them, the one that steps back through the tools). */
  tweezersGlyph: string;
  /** Placing: what sets the thing down, and what puts it away (Use and Interact; the South and East buttons on a pad). */
  placeGlyph: string;
  putAwayGlyph: string;
  /** What the prompt says by the last sprinkle, while it is the only one left (lastonedata.ts). */
  last: LastPrompt;
  /** What Interact would do here (app/interact.ts), and placement mode. */
  target: Target;
  /** Whether that target is a prop of the Pass the player looks at (app/interact.ts). */
  looked: boolean;
  placing: PlaceKind | null;
  placeWhy: RefuseReason | 'far' | null;
  /** The player stands where the catalog can be opened. */
  atCatalog: boolean;
  laneLocked: boolean;
  /** The camera is behind the Glazier (no reticle, unless the Fan Remote is aimed from the seat). */
  third: boolean;
  /** The Fan Remote, aimed (in hand, or from the Glazier's seat): where a gust would land now; null when it is not aimed. */
  fan: GustPlan | null;
  /** A trip under way (View.trip: 1 tube, 2 zipline, 3 a plain fade) and how far along, 0..1. */
  trip: number;
  tripT: number;
  /** Camera heading, for the compass. */
  yaw: number;
  /** The waypoint set on the map, or null. */
  waypoint: { u: number; v: number } | null;
  /** The silence after the last pluck is running (app/finale.ts): nothing is offered meanwhile. */
  hush: boolean;
  /** The donut is clean and the bell has not been rung yet. */
  bellDue: boolean;
  /** The ending is being played (app/ending.ts): no prompt stands under it; the keys do what they always do. */
  staging: boolean;
  /** The giant hand holds off until the player looks up from the bell (app/ending.ts). */
  lookUp: boolean;
  /** The music chosen at the jukebox (the settings' value), for its prompt. */
  music: string;
  /** After the bell: the last ticket has printed and hangs on the rail (app/ending.ts). */
  lastTicket: boolean;
  /**
   * A new shift's cold open, playing (app/coldopen.ts): the number the counter rolls up through and
   * whether it is up yet, how much of the view is faded to dark (0..1), and the glyph of the key that
   * skips it. Null otherwise.
   */
  cold?: { count: number; counter: boolean; fade: number; skip: string } | null;
}

/** A mark's place on the compass strip, in twentieths of a percent of its width (a quarter of a pixel), written out once each. */
const STRIP_STEPS = 20;
const lefts: string[] = [];
const leftAt = (step: number): string => (lefts[step] ??= `${step / STRIP_STEPS}%`);

/** Labels on the compass strip keep at least this far apart (CSS pixels); one that cannot shows its mark alone. */
const LABEL_GAP = 6;
/** ... and at least this far from another mark's icon (CSS pixels). */
const ICON_GAP = 2;
/** Seconds between two searches for where the tickets want the player (the nearest unfinished tile of a zone, a marked find, ...). */
const TARGET_EVERY = 0.5;
/** How long a milestone's ticket banner hangs under the counter, seconds. */
const BANNER_SECONDS = 4.5;
/** Last Call's banner stays longer: it says where to look (and so does the call home when one is left). */
const LAST_CALL_SECONDS = 7;
type BannerKind = 'milestone' | 'lastCall' | 'lastOne';
/** Which banner gives way to which while it is up: a higher rank is not replaced by a lower one. */
const BANNER_RANK: Record<BannerKind, number> = { milestone: 0, lastCall: 1, lastOne: 2 };

/**
 * The heights, in root ems, under which the display is short (hud.css, "the layout"). Under the first there
 * is no room for a hint line under a milestone's banner (it would come down to the middle): it waits, its time
 * held, until the banner goes. Under the second the banner hangs in the rail's place instead, and the hint
 * line is free again.
 */
const HINT_UNDER_BANNER_REM = 46;
const BANNER_AT_RAIL_REM = 40;
/** The width under which it is narrow (hud.css): two columns, and the prompt and the hint line over the bottom tags across the window. */
const NARROW_REM = 53.25;
/** The gap between neighbouring pieces, rem (hud.css, --gap). */
const GAP_REM = 0.6;

/** How long the call to ring the bell stays up when the player is not at it, seconds. */
const RING_HINT_SECONDS = 8;

/** What the tool card shows while the dowsing fork is held out, in place of a tool's index. */
const FORK_CARD = -2;

/** A thing on the compass strip; `label` names it (with its distance, and `n` if it has one) or is null for a plain mark. */
interface CompassMark {
  kind: string;
  u: number;
  v: number;
  label: StrKey | null;
  n: number;
}

/** Where one ticket on the rail wants the player, if anywhere, and the table that ordered it. */
interface TicketPlace {
  on: boolean;
  u: number;
  v: number;
  table: number;
}

/**
 * What the display shows now, to tell without making any words whether it changed: numbers are compared as numbers
 * (job M7-10), and the words made only for what is drawn again. -1, NaN and '' stand for nothing drawn yet.
 */
interface Shown {
  remaining: number;
  /** The share done, in hundredths of a percent once it is over one (below that, the count: every sprinkle shows). */
  done: number;
  caption: boolean;
  /** The money as far as it is written out (format.ts moneyStep). */
  money: number;
  rate: string;
  debt: number;
  pouchN: number;
  pouchCap: number;
  pouchMode: string;
  tool: number;
  prompt: string;
  reticle: number;
  fill: number;
  /** The tool's line: whose it is, its numbers (tooldata.ts footStats) and the fork's key. */
  foot: number;
  footStats: Float64Array;
  footKey: string;
  /** The lane lock's sign under the tool's picture. */
  lane: boolean;
  slots: number;
  label: string;
  /** The Staff Party's next decoration named under the money (-1: none is). */
  fund: number;
  name: string;
}

function nothingShown(): Shown {
  return { remaining: -1, done: NaN, caption: false, money: -1, rate: '', debt: NaN, pouchN: -1, pouchCap: -1, pouchMode: '', tool: -1, prompt: '', reticle: -1, fill: -1, foot: NaN, footStats: new Float64Array(3), footKey: '', lane: false, slots: -1, label: '', fund: NaN, name: '' };
}

/** Placement refusals the prompt explains. */
const PLACE_WHY: Partial<Record<RefuseReason | 'far', StrKey>> = {
  pad: 'hud.place.bad.pad',
  edge: 'hud.place.bad.edge',
  crowded: 'hud.place.bad.crowded',
  far: 'hud.place.bad.far',
  spot: 'hud.place.bad.far',
};

const PLACE_PROMPT: Record<PlaceKind, StrKey> = { inlet: 'hud.place.inlet', colony: 'hud.place.colony', post: 'hud.place.post', flag: 'hud.place.flag' };
const READY_PROMPT: Record<PlaceKind, StrKey> = { inlet: 'hud.place.ready.inlet', colony: 'hud.place.ready.colony', post: 'hud.place.ready.post', flag: 'hud.place.ready.flag' };
const PICKUP_PROMPT: Record<PlaceKind, StrKey> = { inlet: 'hud.pickup.inlet', colony: 'hud.pickup.colony', post: 'hud.pickup.post', flag: 'hud.pickup.flag' };
const PANEL_KEYS: Record<Who, StrKey> = {
  you: 'hud.panel.you',
  ants: 'hud.panel.ants',
  bots: 'hud.panel.bots',
  posts: 'hud.panel.posts',
  flies: 'hud.panel.flies',
  other: 'hud.panel.other',
};

/**
 * The cards over play: 'start' the clock-in card (test builds), 'resume' the
 * break card, which is the pause menu (the world stands still under it), and
 * 'prompt' a click-to-resume prompt alone (the pointer was lost some other way;
 * the world keeps running). The card itself does not stop anything: main.ts does.
 */
export type OverlayMode = 'start' | 'resume' | 'prompt' | 'none';

/** What the break card offers besides getting back to work. */
export type PauseAction = 'handbook' | 'photo' | 'settings' | 'export' | 'reload' | 'leave';
/** How saving stands: it works, there is no storage, or the last save failed. */
export type SavingState = 'ok' | 'off' | 'full' | 'failed';
/** What the break card says of it. */
const SAVING_KEYS = { off: 'pause.savesOff', full: 'pause.savesFull', failed: 'pause.savesFailed' } as const;
const PAUSE_KEYS: Record<PauseAction, StrKey> = { handbook: 'pause.handbook', photo: 'pause.photo', settings: 'pause.settings', export: 'pause.export', reload: 'pause.reload', leave: 'pause.leave' };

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
  /** Once the catalog is bought out: when the Staff Party Fund's next decoration goes up. */
  private readonly moneyFund: HTMLElement;
  private readonly moneyPop: HTMLElement;
  /** Gold Stars to spend, left of the wages; there from the first star on. */
  private readonly stars: HTMLElement;
  private readonly starsValue: HTMLElement;
  private readonly starsLabel: HTMLElement;
  private readonly starsPop: HTMLElement;
  private starsPopN = 0;
  private starsPopTimer = 0;
  /** The stars last shown, and in which game (the first star earned in a game brings a hint). */
  private readonly starsShown = { sim: null as Sim | null, earned: -1, free: -1, lang: '' };
  /** A milestone's ticket banner under the counter. */
  private readonly banner: HTMLElement;
  private readonly bannerHead: HTMLElement;
  private readonly bannerStars: HTMLElement;
  private readonly bannerTitle: HTMLElement;
  private readonly bannerLine: HTMLElement;
  private bannerTimer = 0;
  /** Draws the banner's words, again in a new language while it hangs. */
  private bannerWords: (() => void) | null = null;
  /** Draws the stat that flashed after a purchase. */
  private statWords: (() => void) | null = null;
  /** Draws the money that popped on the wages, with its note. */
  private popWords: (() => void) | null = null;
  /** A find's card, while one shows. */
  readonly findCard: FindCard;
  /** A plaque or badge earned slides in at the top right. */
  readonly plaqueCard: PlaqueCard;
  private readonly pouch: HTMLElement;
  /**
   * The sales slip over the pouch (slipdata.ts): its lines, what it adds up while it is up, the seconds it has
   * left, and what a credit has of the pour and the unload being paid now (read as each starts).
   */
  private readonly slip: HTMLElement;
  private readonly slipHead: HTMLElement;
  private readonly slipQty: HTMLElement;
  private readonly slipEach: HTMLElement;
  private readonly slipTotalLabel: HTMLElement;
  private readonly slipTotal: HTMLElement;
  private readonly slipCredit: HTMLElement;
  private slipSale: Sale | null = null;
  private slipTimer = 0;
  private pourOwed = false;
  private unloadOwed = false;
  private readonly pouchFill: SVGRectElement;
  private readonly pouchLabel: HTMLElement;
  private readonly pouchHeld: HTMLElement;
  private readonly pouchCap: HTMLElement;
  private readonly tool: HTMLElement;
  private readonly toolPic: HTMLElement;
  private readonly toolLane: HTMLElement;
  private readonly toolName: HTMLElement;
  private readonly toolFoot: HTMLElement;
  private readonly toolSlots: HTMLElement;
  /** The fan's key among the tool slots, while shown, and the charge it last showed (in 2% steps). */
  private fanSlot: HTMLElement | null = null;
  private fanCharge = -1;
  private readonly statFlash: HTMLElement;
  private statTimer = 0;
  /** The stat flash's lines while it is up, the newest first (hudmerge.ts). */
  private statLines: StatLine[] = [];
  private readonly panel: HTMLElement;
  private panelKey = '';
  /** The cards at the right, numbered as they come: the later one stacks under the earlier. */
  private cardOrder = 0;
  /** The hint line waits under a milestone's banner (a short display). */
  private hintHeld = false;
  /** The right-hand column, and the pouch under it: a card there takes the rate panel's place when crowded. */
  private readonly right: HTMLElement;
  private crowded = false;
  private readonly reticle: HTMLElement;
  /** The centre dot, apart from the reticle: it stays at the middle of the view when Steady Hands moves the reticle. */
  private readonly centreDot: HTMLElement;
  /** The shift clock, under the prompt line at the bottom: its label and its time as last drawn. */
  private readonly clock: HTMLElement;
  private readonly clockLabel: HTMLElement;
  private readonly clockValue: HTMLElement;
  /** ... in whole seconds (-1: it is off). */
  private clockShown = -1;
  private readonly perf: PerfOverlay;
  /** The name of the piece under the reticle (reticledata.ts), and seconds since the player's last pluck. */
  private readonly reticleName: HTMLElement;
  private sincePluck = NAME_QUIET;
  private readonly travel: HTMLElement;
  private readonly travelText: HTMLElement;
  private readonly compass: HTMLElement;
  private readonly compassMarks: HTMLElement[] = [];
  /** What each compass mark is this frame (reused, so the strip makes no garbage) and what each element shows. */
  private readonly marks: CompassMark[] = [];
  /**
   * What each compass element shows: its kind, whole metres and number as written, whether it is on the
   * strip this frame, where (leftAt's step, as written; percent of the strip), how far the thing is, its width with its label
   * (CSS pixels, -1 until measured; measured again only when its text changes), and the side its label
   * took last (0 none, 1 right of the icon, 2 left of it).
   */
  private readonly marksShown: { kind: string; d: number; n: number; on: boolean; left: number; x: number; dist: number; w: number; side: number }[] = [];
  private readonly compassIcons: HTMLElement[] = [];
  private readonly compassLabels: HTMLElement[] = [];
  /** The strip's width and half an icon's (CSS pixels, -1 until measured) and the window and text size they were measured at. */
  private stripW = -1;
  private iconHalf = -1;
  private readonly stripFor = { w: -1, h: -1, size: '' };
  /** Scratch for laying out the labels: marks by their claim to a label, the spans taken, whose each is, and whether it is an icon. */
  private readonly labelOrder: number[] = [];
  private readonly labelSpans: number[] = [];
  private readonly spanOwner: number[] = [];
  private readonly spanIcon: boolean[] = [];
  private readonly prompt: HTMLElement;
  private readonly hint: HTMLElement;
  /** The ticket rail, mirrored at the top left. */
  readonly rail: TicketRail;
  /**
   * Where the tickets on the rail want the player (searched twice a second), in which game, with or
   * without the ticket radar, for which tickets: without the radar only the first ticket with a target
   * has its place on; with it, every ticket that has a place.
   */
  private readonly target = { in: 0, sim: null as Sim | null, radar: false, ks: [] as number[], places: [] as TicketPlace[] };
  readonly overlay: HTMLElement;
  private readonly overlayTitle: HTMLElement;
  private readonly overlaySub: HTMLElement;
  private readonly overlayNote: HTMLElement;
  private readonly overlayBtn: HTMLButtonElement;
  private readonly pauseBtns = new Map<PauseAction, HTMLButtonElement>();
  /** The break card's buttons (settings, export, save and clock out; save and reload while the picture is not back). */
  onPause: ((a: PauseAction) => void) | null = null;
  private overlayMode: OverlayMode = 'start';
  /** The picture (the WebGL context): while it is lost the break card says so in its second line (job M7-1). */
  private picture: PictureState = 'ok';
  /** Save and reload found that the shift could not be saved: the card says so instead, and what to do. */
  private pictureNotSaved = false;
  private saving: SavingState = 'ok';
  /** The caps of the device used last (main.ts sets the input's); a key's labels until then. */
  keys: HudKeys = { mark: (a) => keyMark(a), pad: () => false };
  /** The marked words the hint line was last drawn with. */
  private hintDrawn = '';
  /** The rates last shown under the wages and in the panel (one reading for both, D122). */
  private rates: RateSnapshot | null = null;
  /** The debt last seen, and in which game: when it reaches zero the HUD says so. */
  private debtSim: Sim | null = null;
  private lastDebt = 0;
  private shown = nothingShown();
  /** The prompt's words made last, and from what (words()). */
  private readonly said = { key: '' as StrKey | '', a: '', b: '', n: -1, text: '' };
  private readonly foot = new Float64Array(3);
  /** Where the reticle was put last (Steady Hands moves it), CSS pixels from the middle. */
  private retX = 0;
  private retY = 0;
  private popTimer = 0;
  /** What the money pop says while it is up: money paid meanwhile is added to it (hudmerge.ts). */
  private popOpen: MoneyPop | null = null;
  /** The hint line under the counter, and the hints and notices waiting for it (hintqueue.ts). */
  private readonly line = new HintLine();
  /** The line on it for busbots done with their blocks, which their beep alone would say (botline.ts; CMF-038). */
  private readonly botLine = new BotLine(this.line, () => saw('hint'));
  /** Whether the hint line is drawn showing words. */
  private hintOn = false;
  /** The fork was just bought: how to use it is said at the end of the frame, with its key. */
  private forkHintDue = false;
  private fanHintDue = false;
  /** The first housefly's hint has been shown (once a session). */
  private flyHinted = false;
  /** The first colony to move itself this sitting has been explained. */
  private colonyHinted = false;
  readonly forkGauge: ForkGauge;
  private edgeTimer = 0;
  /** The call to ring the bell has been made for this clean donut. */
  private bellCalled = false;
  /** The hint line asks the player to look up (the giant's hand waits to be seen). */
  private lookUp = false;
  private first = true;
  private readonly counterValue: HTMLSpanElement;
  /** A new shift's cold open: the dark it fades in from (and, with reduced motion, cuts through), and the skip mark. */
  private readonly coldFade: HTMLElement;
  private readonly coldSkip: HTMLElement;
  private readonly coldSkipKey: HTMLElement;
  private readonly coldSkipLabel: HTMLElement;
  private coldOn = false;
  private coldGlyph = '';

  constructor(parent: HTMLElement) {
    this.root = el('div', 'hud', parent);

    // The wheels are decoration for assistive technology; the plain number sits beside them.
    // No live region: the count changes several times a second and would drown everything else.
    const counter = el('div', 'hud-counter', this.root);
    this.counterValue = el('span', 'sr-only', counter);
    counter.appendChild(this.counter.el);
    this.caption = el('div', 'counter-caption', counter);
    this.pct = el('span', 'pct');

    // The right-hand column, top down (hud.css, "the layout"): the wages with the stars beside them, what is
    // owed on credit, the rate panel, the performance lines, then a plaque's or a find's card while one is up.
    // Each stacks under the one before.
    const right = el('div', 'hud-right', this.root);
    this.right = right;
    const purse = el('div', 'hud-purse', right);
    const money = el('div', 'hud-money tag', purse);
    this.moneyLabel = el('div', 'money-label', money);
    this.moneyValue = el('div', 'money-value', money);
    this.moneyRate = el('div', 'money-rate', money);
    this.moneyFund = el('div', 'money-fund hidden', money);
    this.moneyPop = el('div', 'money-pop', money);
    this.stars = el('div', 'hud-stars tag hidden', purse);
    el('span', 'stars-icon', this.stars).innerHTML = STAR;
    this.starsValue = el('span', 'stars-value', this.stars);
    this.starsValue.setAttribute('aria-hidden', 'true');
    this.starsLabel = el('span', 'sr-only', this.stars);
    this.starsPop = el('div', 'stars-pop', this.stars);

    this.pouch = el('div', 'hud-pouch tag', this.root);
    this.pouch.innerHTML = POUCH;
    this.pouchFill = this.pouch.querySelector('.pouch-fill') as SVGRectElement;
    const ptext = el('div', 'pouch-text', this.pouch);
    this.pouchLabel = el('div', 'pouch-label', ptext);
    // what it holds, and in smaller type what it can hold
    const count = el('div', 'pouch-count', ptext);
    this.pouchHeld = el('span', 'pouch-held', count);
    count.append(' ');
    this.pouchCap = el('span', 'pouch-cap', count);
    this.pouch.addEventListener('animationend', () => this.pouch.classList.remove('bounce'));
    // the slip stands over the pouch, however tall the pouch's words make it (hud.css, --pouch-h)
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => this.root.style.setProperty('--pouch-h', `${this.pouch.offsetHeight}px`)).observe(this.pouch);

    // A pour paid (or a hopper unloaded): a thermal slip prints over the pouch the sprinkles came out of.
    this.slip = el('div', 'hud-slip', this.root);
    const paper = el('div', 'slip-paper', this.slip);
    this.slipHead = el('div', 'slip-head', paper);
    el('div', 'slip-rule', paper);
    this.slipQty = el('div', 'slip-qty', paper);
    this.slipEach = el('div', 'slip-each', paper);
    el('div', 'slip-rule', paper);
    const total = el('div', 'slip-total', paper);
    this.slipTotalLabel = el('span', 'slip-total-label', total);
    this.slipTotal = el('span', 'slip-total-value', total);
    this.slipCredit = el('div', 'slip-credit', paper);

    // a sentence, so a line of its own under the wages rather than more lines on their plate
    this.moneyDebt = el('div', 'money-debt tag hidden', right);
    this.panel = el('div', 'hud-panel tag hidden', right);
    this.perf = new PerfOverlay(right);

    // The bottom of the left-hand column, bottom up: the tool card, and a purchase's stat over it.
    const dock = el('div', 'hud-dock', this.root);
    // where the display is short the fork's gauge stands over it (hud.css)
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => this.root.style.setProperty('--dock-h', `${dock.offsetHeight}px`)).observe(dock);
    this.tool = el('div', 'hud-tool tag', dock);
    // its picture, and under it the lane lock's sign while the lock is on
    const side = el('div', 'tool-side', this.tool);
    this.toolPic = el('div', 'tool-pic', side);
    this.toolPic.innerHTML = TWEEZERS;
    this.toolLane = el('div', 'tool-lane hidden', side);
    const ttext = el('div', 'tool-text', this.tool);
    this.toolName = el('div', 'tool-name', ttext);
    this.toolFoot = el('div', 'tool-foot', ttext);
    this.toolSlots = el('div', 'tool-slots', ttext);
    this.statFlash = el('div', 'stat-flash tag', dock);
    this.statFlash.setAttribute('role', 'status');

    this.reticle = el('div', 'reticle', this.root);
    this.reticle.innerHTML = '<svg viewBox="-16 -16 32 32"><circle class="ring-out" r="8"/><circle class="ring-in" r="8"/><circle class="hc-out" r="9.4"/><circle class="hc-in" r="9.4"/></svg>';
    this.reticle.addEventListener('animationend', () => this.reticle.classList.remove('pulse'));
    this.reticleName = el('div', 'reticle-name', this.root);

    this.prompt = el('div', 'hud-prompt tag', this.root);
    // the fork's gauge stands over the prompt line, however many lines its words take (hud.css, --fork-at)
    if (typeof ResizeObserver !== 'undefined')
      new ResizeObserver(() => this.root.style.setProperty('--prompt-h', `${this.prompt.offsetHeight}px`)).observe(this.prompt);
    this.hint = el('div', 'hint tag', this.root);
    this.rail = new TicketRail(this.root);

    // A milestone: a guest check drops from under the counter and hangs there a few seconds.
    this.banner = el('div', 'hud-banner', this.root);
    this.banner.setAttribute('role', 'status');
    const bh = el('div', 'banner-head', this.banner);
    this.bannerHead = el('span', 'banner-kind', bh);
    this.bannerStars = el('span', 'banner-stars check-stars', bh);
    this.bannerTitle = el('div', 'banner-title', this.banner);
    this.bannerLine = el('div', 'banner-line', this.banner);
    // the hint line hangs under the banner: measured again when the banner's height changes while it hangs (the
    // window or the text size changed, its words said again in another language; job M6-15)
    if (typeof ResizeObserver !== 'undefined')
      new ResizeObserver(() => {
        if (this.banner.offsetHeight > 0) this.root.style.setProperty('--banner-h', `${this.banner.offsetHeight}px`);
      }).observe(this.banner);
    // A find picked up: its lost-property tag slides in at the side.
    // Both go under the rate panel; the one that comes later goes under the other. Where the column would
    // reach the pouch they take the panel's place, and if there is room for one only, a plaque waits while
    // a find's tag is up, and gives way to one (fitRight).
    this.findCard = new FindCard(right);
    this.plaqueCard = new PlaqueCard(right);
    this.findCard.onShow = () => this.stackCard(this.findCard.el);
    this.plaqueCard.onShow = () => this.stackCard(this.plaqueCard.el);
    this.plaqueCard.wait = () => this.findCard.find >= 0 && this.crowded;
    this.forkGauge = new ForkGauge(this.root);

    // A strip under the counter: where the Pass, the inlets and posts, and the waypoint lie.
    this.compass = el('div', 'hud-compass empty', this.root);
    this.compass.setAttribute('aria-hidden', 'true');
    el('div', 'compass-tick', this.compass);

    // A new shift's cold open: wordless, so only the counter shows, over a dark it fades in from; a key cap
    // and a fast-forward mark in the corner say how to skip it (any key, click or button does).
    this.coldFade = el('div', 'cold-fade', this.root);
    this.coldFade.setAttribute('aria-hidden', 'true');
    this.coldSkip = el('div', 'cold-skip', this.root);
    this.coldSkipKey = el('span', 'cold-skip-key', this.coldSkip);
    el('span', 'cold-skip-icon', this.coldSkip).innerHTML = SKIP;
    this.coldSkipLabel = el('span', 'sr-only', this.coldSkip);

    // Tube rides: a short ride down the tube, or a plain fade.
    this.travel = el('div', 'hud-travel hidden', this.root);
    this.travelText = el('div', 'travel-text', this.travel);

    // The centre dot (a comfort option): over the tube ride too, which is when a still point helps most.
    this.centreDot = el('div', 'centre-dot hidden', this.root);
    this.centreDot.setAttribute('aria-hidden', 'true');
    this.centreDot.innerHTML = '<svg viewBox="-4 -4 8 8"><circle r="2.2"/></svg>';
    // The shift clock (a comfort option, off by default): time played plus credited away time.
    this.clock = el('div', 'hud-clock tag hidden', this.root);
    this.clockLabel = el('span', 'clock-label', this.clock);
    this.clockValue = el('span', 'clock-value', this.clock);

    this.overlay = el('div', 'overlay', this.root);
    const card = el('div', 'overlay-card tag', this.overlay);
    this.overlayTitle = el('div', 'overlay-title', card);
    this.overlaySub = el('div', 'overlay-sub', card);
    this.overlayNote = el('div', 'overlay-note hidden', card);
    this.overlayBtn = el('button', 'btn', card);
    this.overlayBtn.type = 'button';
    // The break card: a click anywhere else gets back to work; these do not.
    const row = el('div', 'overlay-actions', card);
    for (const a of ['handbook', 'photo', 'settings', 'export', 'reload', 'leave'] as const) {
      const b = el('button', a === 'reload' ? 'overlay-action hidden' : 'overlay-action', row);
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
    this.toolLane.textContent = t('hud.lane');
    this.toolLane.classList.add('hidden');
    this.coldSkipLabel.textContent = t('hud.skip');
    this.clockLabel.textContent = t('hud.shiftClock');
    this.clockShown = NaN;
    this.perf.relabel();
    this.labelPause();
    this.setOverlay(this.overlayMode);
    this.shown = nothingShown();
    this.said.key = '';
    this.rates = null;
    this.starsShown.lang = '';
    this.panelKey = '';
    for (const sh of this.marksShown) sh.kind = '';
    this.rail.relabel();
    // what was drawn once and is still up says it again in the new language (M6-14): the hint line and what
    // waits to come back to it, the stat that flashed, the banner, the money's note, a find's tag, a plaque
    this.line.relabel();
    this.drawHint();
    if (this.statTimer > 0) this.statWords?.();
    if (this.bannerTimer > 0) this.bannerWords?.();
    if (this.popTimer > 0) this.popWords?.();
    if (this.slipSale) this.drawSlip(this.slipSale);
    this.findCard.relabel();
    this.plaqueCard.relabel();
  }

  setOverlay(mode: OverlayMode): void {
    this.overlayMode = mode;
    this.overlay.classList.toggle('hidden', mode === 'none');
    this.overlay.classList.toggle('start', mode === 'start');
    this.overlay.classList.toggle('resume', mode === 'resume');
    this.overlay.classList.toggle('prompt', mode === 'prompt');
    // no play key works under a card or a prompt: what would invite one steps aside
    this.root.classList.toggle('card-up', mode !== 'none');
    const onBreak = mode === 'resume';
    this.overlayTitle.textContent = t(onBreak ? 'pause.title' : 'app.title');
    // on a break while the picture is lost, the card says so where it says the sprinkles will wait
    const picture = onBreak && this.picture !== 'ok';
    const sub: StrKey = !onBreak ? 'app.diner' : !picture ? 'pause.sub' : this.picture === 'lost' ? 'picture.lost' : this.pictureNotSaved ? 'picture.notSaved' : 'picture.gone';
    this.overlaySub.textContent = t(sub);
    this.overlaySub.classList.toggle('picture', picture);
    // while the shift is not being saved the card says so (unless the line above has just said it)
    const note = onBreak && this.saving !== 'ok' && !(picture && this.pictureNotSaved);
    this.overlayNote.classList.toggle('hidden', !note);
    this.overlayNote.textContent = note && this.saving !== 'ok' ? t(SAVING_KEYS[this.saving]) : '';
    // the card's button says how to go on with the device used last: a click, or the pad's A (start) or B (back)
    if (this.keys.pad()) fillRich(this.overlayBtn, t(mode === 'start' ? 'hud.padStart' : 'hud.padResume', { key: padMark(mode === 'start' ? 'A' : 'B') }));
    else this.overlayBtn.textContent = t(mode === 'start' ? 'hud.clickToStart' : 'hud.clickToResume');
  }

  /** A banner is up under the counter: a milestone's, or Last Call's. */
  get bannerUp(): boolean {
    return this.bannerTimer > 0;
  }

  get overlayShown(): OverlayMode {
    return this.overlayMode;
  }

  /**
   * The picture lost, not back after the wait, or drawn: the break card's words, and Save and reload once it is not
   * back. `notSaved`: Save and reload was pressed and the shift could not be saved, so the page was not reloaded.
   */
  setPicture(state: PictureState, notSaved = false): void {
    if (state === this.picture && notSaved === this.pictureNotSaved) return;
    this.picture = state;
    this.pictureNotSaved = notSaved;
    this.pauseBtns.get('reload')?.classList.toggle('hidden', state !== 'gone');
    this.setOverlay(this.overlayMode);
  }

  /** The break card's buttons; with no storage, clocking out does not offer to save. */
  private labelPause(): void {
    for (const [a, b] of this.pauseBtns) b.textContent = t(a === 'leave' && this.saving === 'off' ? 'pause.leaveOff' : PAUSE_KEYS[a]);
  }

  /** Whether the shift is being saved: the break card says when it is not, for as long as it is so (D534). */
  setSaving(state: SavingState): void {
    if (state === this.saving) return;
    this.saving = state;
    this.labelPause();
    this.setOverlay(this.overlayMode);
  }

  /** A break card button that cannot be used now (photo mode while something is being put down). */
  setPauseOff(a: PauseAction, off: boolean): void {
    const b = this.pauseBtns.get(a);
    if (b && b.disabled !== off) b.disabled = off;
  }

  /** A dot on a break card button: the handbook has a page not yet opened. */
  setPauseNew(a: PauseAction, on: boolean): void {
    this.pauseBtns.get(a)?.classList.toggle('has-new', on);
  }

  /**
   * A short hint under the counter, shown at once and gone after a few seconds. A hint it covers comes back
   * after it with the time it had left, unless that one was `passing` (the answer to what the player just
   * did: a refusal, a toggle, a confirmation), or had under a second left, or says the same.
   */
  showHint(key: StrKey, seconds = 5, kind: HintKind = 'lasting'): void {
    this.showText(() => t(key), seconds, kind, key);
  }

  /**
   * As showHint, with words filled in by `words` (made again if the language changes while they are up; words
   * given as a plain string stay as they are); `id` names it for dropHint.
   */
  showText(words: string | (() => string), seconds = 5, kind: HintKind = 'lasting', id?: string): void {
    this.line.show(words, seconds, id, kind);
    saw('hint');
    this.drawHint();
  }

  /** The hint shown or waiting under `id` (a key, for showHint) no longer holds: off the line, and out of the queue. */
  dropHint(id: string): void {
    this.line.drop(id);
    this.drawHint();
  }

  /** What the hint under `id` says is known: it keeps its time on the line, and does not come back from under another. */
  spendHint(id: string): void {
    this.line.spend(id);
  }

  /**
   * A hint that waits its turn: shown at the end of this frame if nothing else
   * is on screen by then, or once what is there has gone (the first find's
   * hint must not be lost under the first star's, which comes with it). Queued
   * hints show one after another in the order they came, ahead of any notice
   * still waiting (queueNotice); one already waiting is not queued twice.
   */
  queueHint(key: StrKey, seconds = 5, params?: Params): void {
    this.line.wait({ id: key, secs: seconds, kind: 'lasting', low: false, make: () => () => t(key, params) });
  }

  /**
   * As queueHint, with words made by `words` when it shows, and made again whenever the language or the device
   * changes while it is up (a hint that names a key names the cap of the device used last). `holds`: whether there
   * is still something to say when its turn comes.
   */
  queueText(id: string, seconds: number, words: () => string, holds: () => boolean = () => true): void {
    this.line.wait({ id, secs: seconds, kind: 'lasting', low: false, make: () => (holds() ? words : null) });
  }

  /**
   * A notice that can wait (a new page in the Employee Handbook): queued like a
   * hint, but a hint queued after it while it waits still goes first, as that
   * one belongs to what just happened. Its words are made when it shows
   * (`make`; null when there is nothing left to say), so the one notice waiting
   * under `id` covers whatever happened meanwhile: it is not queued twice. One
   * covered on the line comes back with the words it showed, so a notice queued
   * after that waits behind it. What `make` returns makes the words, in the language of the moment, and makes
   * them again if the language changes while they are up.
   */
  queueNotice(id: string, seconds: number, make: () => (() => { key: StrKey; params?: Params }) | null): void {
    const words = (): (() => string) | null => {
      const said = make();
      if (!said) return null;
      return () => {
        const w = said();
        return t(w.key, w.params);
      };
    };
    this.line.wait({ id, secs: seconds, kind: 'lasting', low: true, make: words });
  }

  /**
   * Another game on screen (app/game.ts setSim: a new shift, a save loaded, a Second Helping): what the last one
   * had to say, showing or waiting, belongs to it, so it goes: its hints and notices, cards and banner, its sales
   * slip, the money, the stars and the stat that popped, the word at the edge. The counter stands on this game's
   * count at once, as on a page just opened: it does not roll there from the last one's.
   */
  newShift(): void {
    this.plaqueCard.clear();
    this.findCard.clear();
    this.line.clear();
    this.drawHint();
    this.endBanner();
    this.endSlip();
    this.popTimer = this.statTimer = this.starsPopTimer = this.edgeTimer = 0;
    this.starsPopN = 0;
    for (const e of [this.moneyPop, this.statFlash, this.starsPop, this.prompt, this.reticleName]) e.classList.remove('show');
    this.shown.prompt = this.shown.name = '';
    this.pouch.classList.remove('bounce');
    this.reticle.classList.remove('pulse');
    this.counter.el.classList.remove('glow');
    // hidden here, the tunnel starts its rings again if this game is in the middle of a ride
    this.travel.classList.add('hidden');
    this.sincePluck = NAME_QUIET;
    this.pourOwed = this.unloadOwed = false;
    this.bellCalled = false;
    this.lookUp = false;
    this.forkHintDue = false;
    this.fanHintDue = false;
    this.first = true;
    this.shown.remaining = -1;
    // at once: what was fading or moving to its end does not go on over this game
    for (const a of this.root.getAnimations({ subtree: true })) a.cancel();
  }

  /**
   * A new shift's cold open: only the counter shows, rolling up to the full count, over the dark it fades
   * in from. When it ends (or is skipped) the counter stands on the true count at once and the rest of
   * the heads-up display is back.
   */
  private drawCold(f: HudFrame): void {
    const c = f.cold ?? null;
    if (!c && !this.coldOn) return;
    if (c) {
      if (!this.coldOn) {
        this.coldOn = true;
        this.root.classList.add('cold-open');
        this.counter.set(0, true);
        // the plain number beside the wheels is this shift's while they roll up to it, not the last one's
        this.counterValue.textContent = fmtInt(f.sim.s.remaining);
      }
      this.root.classList.toggle('cold-quiet', !c.counter);
      this.counter.set(c.count, f.reducedMotion);
      this.coldFade.style.opacity = c.fade > 0 ? c.fade.toFixed(3) : '0';
      if (c.skip !== this.coldGlyph) {
        this.coldGlyph = c.skip;
        fillRich(this.coldSkipKey, c.skip);
      }
      return;
    }
    this.coldOn = false;
    this.root.classList.remove('cold-open', 'cold-quiet');
    this.coldFade.style.opacity = '0';
    this.counter.set(f.sim.s.remaining, true);
    this.shown.remaining = -1;
  }

  /** The hint line drawn as it stands: its words while it holds any (they stay while it fades). */
  private drawHint(): void {
    const on = this.line.on && !this.hintHeld;
    // a key a hint names is drawn as the cap of its device (dom.ts)
    if (on && this.hintDrawn !== this.line.text) {
      this.hintDrawn = this.line.text;
      fillRich(this.hint, this.line.text);
    }
    if (on !== this.hintOn) {
      this.hintOn = on;
      this.hint.classList.toggle('show', on);
    }
  }

  /**
   * A card about to slide in at the right (a find's tag, a plaque) goes under the rate panel, and under the
   * other card if that one is up (the first find also earns a plaque, so the two can come together): the
   * right-hand column stacks them in the order they came, so the one already up stays where it is.
   */
  private stackCard(card: HTMLElement): void {
    card.style.order = String(++this.cardOrder);
  }

  /**
   * While a card is up at the right, the column must stop short of the pouch: if it reaches it, what is owed,
   * the rate panel and the performance lines step aside until no card is up (measured again the next frame), and if that is
   * not room enough for two cards, the plaque gives way to the find's tag and waits for it to go. Where the display is narrow
   * the column stops short of the prompt line, which stands over the pouch there. Every frame, and by a test that has
   * put pieces up by hand.
   */
  fitRight(): void {
    const up = this.plaqueCard.index >= 0 || this.findCard.find >= 0;
    if (!up) {
      if (this.crowded) {
        this.crowded = false;
        this.right.classList.remove('crowded');
      }
      return;
    }
    const gap = GAP_REM * (parseFloat(document.documentElement.style.fontSize) || 16);
    const under = this.narrow() && this.prompt.classList.contains('show') ? this.prompt : this.pouch;
    if (this.right.offsetTop + this.right.offsetHeight + gap <= under.offsetTop) return;
    if (!this.crowded) {
      this.crowded = true;
      this.right.classList.add('crowded');
    } else if (this.plaqueCard.index >= 0 && this.findCard.find >= 0) this.plaqueCard.giveWay();
  }

  /** The display is too narrow for three columns (a narrow window, or a large text size): hud.css's own rule, read here. */
  private narrow(): boolean {
    const px = parseFloat(document.documentElement.style.fontSize) || 16;
    return this.root.clientWidth <= NARROW_REM * px;
  }

  /** The display is shorter than `rem` root ems (a short window, or a large text size): less room at the sides. */
  private short(rem: number): boolean {
    const px = parseFloat(document.documentElement.style.fontSize) || 16;
    return this.root.clientHeight < rem * px;
  }

  /**
   * After a purchase, the stat it changed shows its new value for two seconds (`words` makes it, in the language
   * of the moment); bought while the flash is up, `item` takes a line of it (hudmerge.ts).
   */
  flashStat(words: () => string, item = ''): void {
    this.statLines = stackStat(this.statTimer > 0 ? this.statLines : [], item, words);
    this.statWords = () => {
      const lines = statText(this.statLines);
      this.statFlash.textContent = lines[0];
      for (let i = 1; i < lines.length; i++) el('div', 'stat-line', this.statFlash).textContent = lines[i];
    };
    this.statWords();
    this.statFlash.classList.remove('show');
    void this.statFlash.offsetWidth;
    this.statFlash.classList.add('show');
    this.statTimer = 2;
    saw('statFlash');
  }

  /**
   * A milestone, with the ceremony the game decided for it: the counter's
   * wheels flip either way; the full ceremony also drops a ticket
   * banner under the counter (the fanfare and the hit-pause are the game's).
   * Reduced motion comes with it, as the game read it for the hit-pause, so
   * a setting changed since the last frame cannot split the ceremony.
   */
  milestone(index: number, kind: CeremonyKind, reducedMotion: boolean): void {
    this.root.classList.toggle('reduced-motion', reducedMotion);
    this.counter.flourish(reducedMotion);
    saw('flip');
    if (kind !== 'full') return;
    this.showBanner(() => {
      const tx = milestoneText(index);
      return [tx.head, tx.stars, tx.title, tx.line];
    }, 'milestone');
  }

  /**
   * The ticket banner under the counter: a milestone's, or Last Call's or the call home's (no stars).
   * While the end's banners are up a milestone's does not replace them: a countdown milestone can land
   * in the same tick as the call home, and the call says where to go (its stars are paid all the same).
   */
  private showBanner(words: () => [head: string, stars: number | null, title: string, line: string], kind: BannerKind): void {
    const up = this.banner.dataset.kind as BannerKind | undefined;
    if (this.bannerTimer > 0 && up && BANNER_RANK[up] > BANNER_RANK[kind]) return;
    saw('banner');
    // drawn now, and again in another language while it hangs (relabel)
    this.bannerWords = () => {
      const [head, stars, title, line] = words();
      this.bannerHead.textContent = head;
      if (stars === null) this.bannerStars.textContent = '';
      else this.bannerStars.innerHTML = `${STAR}<b>+${fmtInt(stars)}</b>`;
      this.bannerTitle.textContent = title;
      this.bannerLine.textContent = line;
    };
    this.bannerWords();
    this.banner.dataset.kind = kind;
    // the hint line hangs under it, however many lines its words took
    this.root.style.setProperty('--banner-h', `${this.banner.offsetHeight}px`);
    this.banner.classList.remove('show');
    void this.banner.offsetWidth;
    this.banner.classList.add('show');
    this.root.classList.add('banner-up');
    this.bannerTimer = kind === 'milestone' ? BANNER_SECONDS : LAST_CALL_SECONDS;
  }

  private endBanner(): void {
    this.bannerTimer = 0;
    this.banner.classList.remove('show');
    this.root.classList.remove('banner-up');
  }

  /** Money paid pops on the foot of the wages' plate (hud.css) for two seconds, with a note on what it was (in the language of the moment). */
  private popMoney(paid: number, also: StrKey | null): void {
    const { mc, note } = (this.popOpen = mergePop(this.popTimer > 0 ? this.popOpen : null, paid, also));
    this.popWords = () => {
      this.moneyPop.textContent = '+' + fmtMoney(mc);
      if (note) el('div', 'pop-note', this.moneyPop).textContent = t(note);
    };
    this.popWords();
    this.moneyPop.classList.add('show');
    this.popTimer = 2;
    saw('moneyPop');
  }

  /**
   * A pour paid, or a hopper unloaded: `n` sprinkles for `mc`, and what a credit had of it. It prints a sales
   * slip over the pouch, or is added to the slip still up there (merged: a run of quick pours makes one slip,
   * which stays SLIP_STAY seconds after the last). The slip takes the money pop's place; where the right-hand
   * column leaves it no room, the pop says it as before (fitRight: the cards at the right come first).
   */
  sale(n: number, mc: number, credit: SlipCredit): void {
    if (n <= 0) return;
    const open = this.slipTimer > 0 ? this.slipSale : null;
    const next = addSale(open, n, mc, credit);
    this.drawSlip(next);
    if (!this.slipRoom()) {
      this.endSlip();
      this.popMoney(mc, credit === 'none' ? null : 'hud.popCredit');
      return;
    }
    this.slipSale = next;
    this.slipTimer = SLIP_STAY;
    saw('slip');
    if (open) return;
    this.slip.classList.remove('show');
    void this.slip.offsetWidth;
    this.slip.classList.add('show');
  }

  /** The slip's lines for a sale, in the language of the moment (again on a change of language). */
  private drawSlip(sale: Sale): void {
    const tx = slipText(sale);
    this.slipHead.textContent = tx.head;
    this.slipQty.textContent = tx.qty;
    this.slipEach.textContent = tx.each;
    this.slipTotalLabel.textContent = tx.totalLabel;
    this.slipTotal.textContent = tx.total;
    this.slipCredit.textContent = tx.credit ?? '';
    this.slipCredit.classList.toggle('hidden', tx.credit === null);
  }

  /** Whether the right-hand column stops short of the slip (a gap between). In a narrow display the prompt line stands there. */
  private slipRoom(): boolean {
    if (this.narrow()) return false;
    const gap = GAP_REM * (parseFloat(document.documentElement.style.fontSize) || 16);
    return this.right.offsetTop + this.right.offsetHeight + gap <= this.slip.offsetTop;
  }

  private endSlip(): void {
    this.slipTimer = 0;
    this.slipSale = null;
    this.slip.classList.remove('show');
  }

  /** What a credit has of a payment starting now: half while one is owed (as this tick or the last frame saw it). */
  private owed(sim?: Sim): boolean {
    return (sim !== undefined && sim.s.debt > 0) || (sim === this.debtSim && this.lastDebt > 0);
  }

  /** What a credit had of a pour or an unload that just ended, owed at its start or not. */
  private creditOf(owedAtStart: boolean, sim?: Sim): SlipCredit {
    const owedNow = sim !== undefined && sim.s.debt > 0;
    return owedNow ? 'half' : owedAtStart ? 'paid' : 'none';
  }

  event(ev: SimEvent, sim?: Sim): void {
    switch (ev.t) {
      case 'stars':
        this.starsPopN += ev.n;
        this.starsPop.textContent = '+' + fmtInt(this.starsPopN);
        this.starsPop.classList.add('show');
        this.starsPopTimer = 2;
        saw('starsPop');
        break;
      case 'lastCall':
        this.showBanner(() => [t('lastCall.head'), null, t('lastCall.title'), t('lastCall.line')], 'lastCall');
        break;
      case 'lastOne':
        // everything else has stopped: the call home, and what the pouch and the hopper held, paid
        this.showBanner(() => [t('lastOne.head'), null, t('lastOne.title'), t('lastOne.line')], 'lastOne');
        if (ev.mc > 0) this.popMoney(ev.mc, null);
        // the crew with it: no busbot waits for a block any more (botline.ts)
        if (this.botLine.clear()) this.drawHint();
        break;
      case 'pluck':
        this.sincePluck = 0;
        if (ev.index === 0) {
          this.reticle.classList.remove('pulse');
          void this.reticle.offsetWidth;
          this.reticle.classList.add('pulse');
          saw('reticle');
        }
        break;
      case 'pouchFull':
        this.pouch.classList.remove('bounce');
        void this.pouch.offsetWidth;
        this.pouch.classList.add('bounce');
        saw('bounce');
        break;
      case 'pourStart':
        this.pourOwed = this.owed(sim);
        break;
      case 'pourEnd':
        // the slip says what a credit had of it: half, or what was left of it
        this.sale(ev.n, ev.mc, this.creditOf(this.pourOwed, sim));
        this.pourOwed = false;
        break;
      case 'edge':
        if (this.edgeTimer <= 0) saw('prompt');
        this.edgeTimer = 2.5;
        break;
      case 'blocked':
        // a refusal answers the press that met it: covered, it does not come back
        if (ev.why === 'cert') this.showHint('hud.notCertified', 4, 'passing');
        else if (ev.why === 'cooldown') this.showHint('hud.fanCooling', 2, 'passing');
        else if (ev.why === 'edge') this.showHint('hud.fanEdge', 3, 'passing');
        else if (ev.why === 'far') this.showText(() => t('hud.fanFar', { m: fmtInt(TOOL_TUNING.gustReach) }), 3, 'passing', 'hud.fanFar');
        else if (ev.why === 'aim') this.showHint('hud.fanAim', 3, 'passing');
        else if (ev.why === 'last') this.showHint('hud.tweezersOnly', 4, 'passing');
        break;
      case 'buy': {
        if (ev.item === 'fork.unlock') this.forkHintDue = true;
        if (ev.item === 'fan.unlock') this.fanHintDue = true;
        const idx = findItem(ev.item);
        if (!sim || idx < 0 || CATALOG[idx].zones) break;
        // its new value, said again in another language while it shows
        this.flashStat(() => t('hud.stat', { item: t(catKey(CATALOG[idx], 'name')), v: itemValues(sim, idx).cur ?? t('cat.new') }), ev.item);
        break;
      }
      case 'cert':
        // on credit, the terms; bought, a word that it went through (the catalog row says so too)
        if (ev.credit) this.showText(() => t('hud.credit'), 7, 'lasting', 'hud.credit');
        else this.showText(() => t('hud.certified', { zone: t(zoneNameKey(ev.zone)) }), 4, 'passing', 'hud.certified');
        break;
      case 'zoneDone':
        this.showText(() => (ev.bonus > 0 ? t('hud.zoneDone', { zone: t(zoneNameKey(ev.zone)), v: fmtMoney(ev.bonus) }) : t('hud.zoneDoneNoBonus', { zone: t(zoneNameKey(ev.zone)) })), 5, 'lasting', `hud.zoneDone.${ev.zone}`);
        break;
      case 'place':
        // what the player just put down, said as it lands
        this.showHint(ev.kind === 'inlet' ? 'hud.placed.inlet' : ev.kind === 'post' ? 'hud.placed.post' : ev.kind === 'flag' ? 'hud.placed.flag' : 'hud.placed.colony', 3, 'passing');
        break;
      case 'unloadStart':
        this.unloadOwed = this.owed(sim);
        break;
      case 'unloadEnd':
        this.sale(ev.n, ev.mc, this.creditOf(this.unloadOwed, sim));
        this.unloadOwed = false;
        break;
      case 'hopperFull':
        this.pouch.classList.remove('bounce');
        void this.pouch.offsetWidth;
        this.pouch.classList.add('bounce');
        saw('bounce');
        break;
      case 'tool':
        // climbing on: how to get off, while it is news
        if (ev.tool === TOOL_RIDE) this.showHint('hud.rideOn', 3, 'passing');
        break;
      case 'ticketDone':
        // money is shown rounded down to the cent: a tip under a cent (an early ticket, printed when
        // the last ten minutes had earned next to nothing) would pop as +$0.00, so it is paid quietly
        if (aCentOrMore(ev.mc)) {
          this.popMoney(ev.mc, 'hud.popTip');
        }
        break;
      case 'ticketGone':
        this.showHint('hud.ticketGone', 5);
        break;
      case 'ticketBack':
        this.showHint('hud.ticketBack', 5);
        break;
      case 'findMarked':
        // the fork pinned one (the player's own doing), or (with the house rule) the crew turned one up
        // (news, so it comes back if covered): it is on the map now
        if (ev.why === 'pinned') this.showHint('hud.pinned', 4, 'passing');
        else if (ev.why === 'reported') this.showHint('hud.reported', 5);
        break;
      case 'find':
        // its card slides in at the side; any dollars it paid also pop on the wages
        this.findCard.show(ev.find, ev.stars, ev.mc);
        if (aCentOrMore(ev.mc)) {
          this.popMoney(ev.mc, null);
        }
        if (sim && findsTaken(sim) === 1) this.queueHint('hint.firstFind', 6);
        break;
      case 'reviewAmended':
        this.showHint('hud.reviewAmended', 6);
        break;
      case 'achievement':
        this.plaqueCard.add(ev.index);
        break;
      case 'fundOpen':
        this.showText(() => t('party.open'), 7, 'lasting', 'party.open');
        break;
      case 'party':
        this.showText(() => t('party.up', { name: t(partyKey(ev.index, 'name')) }), 5, 'lasting', `party.up.${ev.index}`);
        break;
      case 'ending':
        // the bell has been rung: the call to ring it is done with, and what it or another covered before
        // (the last zone's bonus, say) does not come back into the ending (hints queued show as before)
        this.line.dropCovered();
        this.dropHint('hud.ringBell');
        break;
      case 'lunchRush':
        this.showHint('hud.lunchRush', 5);
        break;
      case 'botDone':
        // a busbot done with its block: its beep is heard wherever the player is, so the hint line says it too,
        // waiting its turn (botline.ts); not in the tick of the last one, whose banner says everything has stopped
        if (sim !== undefined && sim.s.lastOne >= 0) break;
        if (this.botLine.done(ev.bot)) this.drawHint();
        break;
      case 'assign':
        // given a block, on the map or by the planner: that busbot is no longer waiting for one
        if (this.botLine.given(ev.bot)) this.drawHint();
        break;
      case 'colonyMoved':
        // the house rule at work, said once a sitting: after that the boxes just go
        if (!this.colonyHinted) {
          this.colonyHinted = true;
          this.queueHint('hint.colonyMoved', 6);
        }
        break;
      case 'flyLanded':
        // the first fly of the shift: what it is for
        if (sim && sim.s.momentN[MOMENT_FLY] === 0 && !this.flyHinted) {
          this.flyHinted = true;
          this.queueHint('hint.firstFly', 6);
        }
        break;
      case 'flyShooed':
        if (aCentOrMore(ev.mc)) {
          this.popMoney(ev.mc, 'hud.popTip');
        }
        break;
      case 'drip':
        if (aCentOrMore(ev.mc)) {
          this.popMoney(ev.mc, 'hud.popDrip');
        }
        if (sim && sim.s.momentN[MOMENT_MUG] === 1 && ev.n > 0) this.queueHint('hint.firstDrip', 6);
        break;
      case 'rushServed':
        if (sim) this.rail.event(ev, sim);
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
    this.root.classList.toggle('ending-on', f.staging);
    this.drawCold(f);

    if (!this.coldOn && s.remaining !== sh.remaining) {
      this.counter.set(s.remaining, this.first || f.reducedMotion);
      sh.remaining = s.remaining;
      const done = (TOTAL_SPRINKLES - s.remaining) / TOTAL_SPRINKLES;
      // written to two decimals at most from one percent on (fmtPercent): the words are made again only as they change
      const step = done >= 0.01 ? Math.floor(done * 1e4 + 1e-9) : -s.remaining;
      if (step !== sh.done) {
        sh.done = step;
        this.pct.textContent = t('hud.done', { pct: fmtPercent(done) });
      }
      if (!sh.caption) {
        sh.caption = true;
        fillSlots(this.caption, t('hud.caption'), { done: this.pct });
      }
      this.counterValue.textContent = fmtInt(s.remaining);
    }
    this.counter.frame(f.dt);
    this.first = false;

    // once the catalog is bought out, nothing is left to spend on: the box shows the Staff Party Fund,
    // where the spare wages go, and the next decoration is in view
    const fund = s.fundAt >= 0;
    const shown = fund ? s.fund : s.money;
    const dollars = moneyStep(shown);
    if (dollars !== sh.money) {
      this.moneyValue.textContent = fmtMoney(shown);
      sh.money = dollars;
    }
    const label = t(fund ? 'hud.fund' : 'hud.money');
    if (label !== sh.label) {
      this.moneyLabel.textContent = label;
      sh.label = label;
    }
    const next = fund && s.party < PARTY.length ? s.party : -1;
    if (next !== sh.fund) {
      this.moneyFund.textContent = next >= 0 ? t('party.next', { money: fmtMoney(partyMc(next)) }) : '';
      this.moneyFund.classList.toggle('hidden', next < 0);
      sh.fund = next;
    }
    // Earnings a minute and the panel's rows, from one reading of the shift's
    // own history (saved with it): a loaded or new shift shows its real rate at
    // once, and the wages, the panel and the Time Clock always agree (D122).
    const rates = rateSnapshot(f.sim);
    if (rates !== this.rates) {
      this.rates = rates;
      const rateText = rates.secs >= RATE_MIN_SECS ? t('fmt.perMin', { v: fmtMoney(Math.floor(rates.mcPerMin)) }) : '—';
      if (rateText !== sh.rate) {
        this.moneyRate.textContent = rateText;
        sh.rate = rateText;
      }
      this.drawPanel(rates.rows);
    }
    // A certificate on credit: what is still owed stays in view until it is paid off.
    if (s.debt !== sh.debt) {
      this.moneyDebt.textContent = s.debt > 0 ? t('hud.debt', { v: owedText(s.debt) }) : '';
      this.moneyDebt.classList.toggle('hidden', s.debt <= 0);
      sh.debt = s.debt;
    }
    if (f.sim === this.debtSim && this.lastDebt > 0 && s.debt === 0) this.showHint('hud.creditPaid', 4);
    // a game saved in the middle of a pour or an unload goes on with it: no start of it is heard here, so what was owed is read now
    if (f.sim !== this.debtSim) this.pourOwed = this.unloadOwed = s.debt > 0;
    this.debtSim = f.sim;
    this.lastDebt = s.debt;
    if (this.popTimer > 0) {
      this.popTimer -= f.dt;
      if (this.popTimer <= 0) this.moneyPop.classList.remove('show');
    }
    this.updateStars(f.sim, f.dt);
    this.findCard.update(f.dt);
    this.plaqueCard.update(f.dt);
    this.fitRight();
    // the slip goes when its time is up, or early if the column at the right grows down to it (a card came)
    if (this.slipTimer > 0) {
      this.slipTimer -= f.dt;
      if (this.slipTimer <= 0 || !this.slipRoom()) this.endSlip();
    }
    this.forkGauge.update(f.sim);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= f.dt;
      if (this.bannerTimer <= 0) this.endBanner();
    }

    const cap = Math.max(1, Math.round(d.pouchCap));
    // On the Glazier the meter shows its hopper; hooked up, what is collected goes straight down the tube.
    const riding = s.p.tool === TOOL_RIDE;
    const hooked = !riding && f.sim.hooked >= 0;
    const meterN = riding ? s.hopperN : s.pouchN;
    const meterCap = riding ? Math.max(1, Math.round(d.hopperCap)) : cap;
    const pouchMode = riding ? 'r' : hooked ? 'h' : 'p';
    if (pouchMode !== sh.pouchMode) {
      sh.pouchMode = pouchMode;
      this.pouchLabel.textContent = t(riding ? 'hud.hopper' : hooked ? 'hud.hooked' : 'hud.pouch');
      this.pouch.classList.toggle('hooked', hooked);
    }
    if (meterN !== sh.pouchN) {
      sh.pouchN = meterN;
      this.pouchHeld.textContent = fmtInt(meterN);
    }
    if (meterCap !== sh.pouchCap) {
      sh.pouchCap = meterCap;
      this.pouchCap.textContent = t('hud.pouchCap', { cap: fmtInt(meterCap) });
    }
    const fill = Math.min(1, meterN / meterCap);
    if (fill !== sh.fill) {
      sh.fill = fill;
      // the bag spans y = 14..36 in the icon
      const h = 22 * fill;
      this.pouchFill.setAttribute('y', String(36 - h));
      this.pouchFill.setAttribute('height', String(h));
      if (fill >= 0.8 && fill < 1 && !this.pouch.classList.contains('near')) saw('swell');
      this.pouch.classList.toggle('near', fill >= 0.8);
      this.pouch.classList.toggle('full', fill >= 1);
    }

    // The tool card names what is in the hand: the tool chosen, or the dowsing fork while it is held out.
    // The fork puts the hand tools away; on the Glazier's seat it comes out as the deck drives on, and the
    // hand shows it there too (render/hand.ts). The fork has no number key: its line says what its key does.
    const tool = s.p.tool;
    const forkOut = f.sim.fork.out;
    const card = forkOut ? FORK_CARD : tool;
    if (card !== sh.tool) {
      sh.tool = card;
      this.toolName.textContent = t(forkOut ? 'tool.fork.name' : toolNameKey(tool));
      this.toolPic.innerHTML = forkOut ? FORK : (TOOL_ICONS[tool] ?? TWEEZERS);
      if (forkOut) this.tool.style.removeProperty('--accent');
      else this.tool.style.setProperty('--accent', TOOLS[tool].accent);
    }
    footStats(tool, d, this.foot);
    const footKey = forkOut ? f.forkGlyph : '';
    if (sh.foot !== card || sh.footKey !== footKey || sh.footStats[0] !== this.foot[0] || sh.footStats[1] !== this.foot[1] || sh.footStats[2] !== this.foot[2]) {
      sh.foot = card;
      sh.footKey = footKey;
      sh.footStats.set(this.foot);
      // a key named in the line is drawn as a key cap
      fillRich(this.toolFoot, forkOut ? t('hud.foot.fork', { key: footKey }) : toolFoot(tool, d));
    }
    if (sh.lane !== f.laneLocked) {
      sh.lane = f.laneLocked;
      this.toolLane.classList.toggle('hidden', !f.laneLocked);
    }
    // The tools the player owns, by their number key; the one chosen is marked, also while the fork is out
    // (it comes back to the hand when the fork is put away).
    let owned = 0;
    let count = 0;
    for (let i = 0; i < TOOLS.length; i++) {
      const u = TOOLS[i].unlock;
      if (u !== null && d[u] < 1) continue;
      owned |= 1 << i;
      count++;
    }
    // (which are owned, and which of them is chosen)
    const slots = (owned << 5) | tool;
    if (slots !== sh.slots) {
      sh.slots = slots;
      this.toolSlots.textContent = '';
      this.fanSlot = null;
      this.fanCharge = -1;
      if (count > 1) {
        for (let i = 0; i < TOOLS.length; i++) {
          if (((owned >> i) & 1) === 0) continue;
          const k = el('span', i === tool ? 'slot current' : 'slot', this.toolSlots);
          k.textContent = String(i + 1);
          if (i === TOOL_FAN) {
            k.classList.add('fan');
            this.fanSlot = k;
          }
        }
      }
    }
    // the fan's key fills as the fan comes round (in 2% steps, so the style is not rewritten every frame)
    if (this.fanSlot) {
      const charge = s.fanCd > 0 ? Math.min(49, Math.floor((1 - s.fanCd / Math.max(1e-6, d.fanCooldown)) * 50)) : 50;
      if (charge !== this.fanCharge) {
        this.fanCharge = charge;
        this.fanSlot.style.setProperty('--charge', `${charge * 2}%`);
        this.fanSlot.classList.toggle('ready', charge === 50);
      }
    }

    // Contextual prompt: the most useful single line, or nothing.
    const key = f.interactGlyph;
    let prompt = '';
    // the tutorial ticket's one line, until its action has been done once
    const tp = tutorialPrompt(f.sim, f.autoPour);
    if (this.edgeTimer > 0) this.edgeTimer -= f.dt;
    // the bell is due: said once, where the player stands away from it (at it, its prompt says it)
    if (f.bellDue && !this.bellCalled) {
      this.bellCalled = true;
      if (f.target?.t !== 'bell') this.showHint('hud.ringBell', RING_HINT_SECONDS);
    } else if (!f.bellDue) this.bellCalled = false;
    // the giant's hand comes from above, and waits a while for whoever still looks at the bell
    if (f.lookUp !== this.lookUp) {
      this.lookUp = f.lookUp;
      if (f.lookUp) this.showHint('hud.lookUp', LOOK_UP.most, 'passing');
      else this.dropHint('hud.lookUp');
    }
    if (f.trip > 0 || f.hush || (f.staging && !f.placing)) prompt = '';
    else if (f.placing) {
      const why = f.placeWhy ? PLACE_WHY[f.placeWhy] : undefined;
      prompt = why ? t(why) : this.words(PLACE_PROMPT[f.placing], f.placeGlyph, f.putAwayGlyph);
    } else if (this.edgeTimer > 0) prompt = t('hud.edge');
    else if (s.pourInlet >= 0) prompt = t(intakeHolds(f.sim) ? 'hud.pouringSlow' : 'hud.pouring');
    else if (s.unloadInlet >= 0) prompt = t('hud.unloading');
    else if (s.pouchN > 0 && f.atInlet >= 0 && !f.autoPour) prompt = this.words('hud.pourHold', key);
    else if (riding && s.hopperN >= d.hopperCap) prompt = t('hud.hopperFull');
    else if (!riding && s.pouchN >= cap) prompt = t('hud.pouchFull');
    // by the last one, or with the reticle on it, how it goes comes before what Interact would do there:
    // the Time Clock stands a step from it, and just past the Pass the ride home is on offer
    else if (f.last === 'pluck') prompt = this.words('hud.pluckLast', f.useGlyph);
    else if (f.last === 'switch') prompt = this.words('hud.pluckLastSwitch', f.tweezersGlyph);
    else if (f.target?.t === 'home') prompt = this.words('hud.home', key);
    else if (f.target?.t === 'bell') prompt = this.words(f.bellDue ? 'hud.bellEnd' : 'hud.bell', key);
    // what the tutorial's ticket asks for goes before what the Pass's props open, unless one is looked at: some prop
    // is in reach nearly everywhere there
    else if (tp && tutorialFirst(tp, f.target?.t ?? null, f.looked)) prompt = this.tutorial(tp, f);
    else if (f.target?.t === 'catalog') prompt = this.words('hud.openCatalog', key);
    else if (f.target?.t === 'clock') prompt = this.words('hud.openClock', key);
    else if (f.target?.t === 'zip') prompt = this.words('hud.zip', key);
    else if (f.target?.t === 'find') prompt = this.words('hud.find', key);
    else if (f.target?.t === 'pickup') prompt = this.words(PICKUP_PROMPT[f.target.kind], key);
    else if (f.target?.t === 'tube') prompt = this.words('hud.tube', key);
    else if (f.target?.t === 'tickets') prompt = this.words('hud.openTickets', key);
    else if (f.target?.t === 'perks') prompt = this.words('hud.openPerks', key);
    else if (f.target?.t === 'finds') prompt = this.words('hud.openLostFound', key);
    else if (f.target?.t === 'plaques') prompt = this.words('hud.openPlaques', key);
    else if (f.target?.t === 'jukebox') prompt = this.words('hud.jukebox', key, t(choiceNameKey(f.music) as StrKey));
    // at the end the Supply Locker's reminder would only stand in the way of the last one and the bell
    else if (f.atCatalog && s.lastOne < 0) prompt = this.words('hud.openCatalog', f.catalogGlyph);
    else if (f.target?.t === 'place') prompt = this.words(READY_PROMPT[f.target.kind], key, '', f.target.free);
    if (prompt !== sh.prompt) {
      sh.prompt = prompt;
      if (prompt) fillRich(this.prompt, prompt);
      this.prompt.classList.toggle('show', prompt !== '');
    }

    if (this.statTimer > 0) {
      this.statTimer -= f.dt;
      if (this.statTimer <= 0) this.statFlash.classList.remove('show');
    }

    const aim = f.sim.aim;
    // with the Fan Remote aimed, the reticle says whether a gust can land where it points
    const ok = f.fan !== null ? f.fan.why === '' : aim.ok;
    const ret = (ok ? 1 : 0) | (aim.ok && aim.n > 0 ? 2 : 0) | (f.centreDot ? 4 : 0) | (f.highContrast ? 8 : 0);
    if (ret !== sh.reticle) {
      sh.reticle = ret;
      this.reticle.classList.toggle('far', !ok);
      this.reticle.classList.toggle('target', aim.ok && aim.n > 0);
      this.reticle.classList.toggle('contrast', f.highContrast);
      this.reticleName.classList.toggle('contrast', f.highContrast);
      this.centreDot.classList.toggle('hidden', !f.centreDot);
      this.centreDot.classList.toggle('contrast', f.highContrast);
    }
    if (f.reticleX !== this.retX || f.reticleY !== this.retY) {
      this.retX = f.reticleX;
      this.retY = f.reticleY;
      const off = f.reticleX !== 0 || f.reticleY !== 0;
      this.reticle.style.transform = off ? `translate(${f.reticleX}px, ${f.reticleY}px)` : '';
      this.reticleName.style.translate = off ? `${f.reticleX}px ${f.reticleY}px` : '';
    }
    // no reticle behind the Glazier (unless the Fan Remote is aimed from the seat) or on the way somewhere
    this.reticle.classList.toggle('hidden', (f.third && f.fan === null) || f.trip > 0);
    // under it, the name of the piece the tweezers are on, once the player has stopped plucking for a moment
    this.sincePluck += f.dt;
    const nameKey = f.third || f.trip > 0 || f.hush || f.placing !== null || f.fan !== null || this.sincePluck < NAME_QUIET ? null : reticleNameKey(f.sim);
    const name = nameKey ? t(nameKey) : '';
    if (name !== sh.name) {
      sh.name = name;
      if (name) this.reticleName.textContent = name;
      this.reticleName.classList.toggle('show', name !== '');
    }

    // the shift clock: the rules' own clock, so it stands still whenever the world does
    const secs = f.shiftClock === null ? -1 : Math.max(0, Math.floor(f.shiftClock));
    if (secs !== this.clockShown) {
      this.clockShown = secs;
      this.clock.classList.toggle('hidden', secs < 0);
      if (secs >= 0) this.clockValue.textContent = fmtClock(secs);
    }
    this.perf.update(f.dt, f.perf);

    this.updateTravel(f);
    this.updateCompass(f);
    this.rail.update(f.sim, f.dt, f.reducedMotion, f.lastTicket);

    // the fork bought: how to hold it, once whatever hint the purchase brought has had its turn
    if (this.forkHintDue) {
      this.forkHintDue = false;
      this.queueText('hint.fork', 8, () => t('hint.fork', { key: this.keys.mark('fork') }));
    }
    // the remote bought: how to call a gust
    if (this.fanHintDue) {
      this.fanHintDue = false;
      // with the keys: the gust's own key; on a pad (no button of its own) the use trigger, the remote in hand
      this.queueText('hint.fan', 8, () => (this.keys.pad() ? t('hint.fanPad', { use: this.keys.mark('use') }) : t('hint.fan', { key: this.keys.mark('gust') })));
    }
    // the hint on the line counts down; a hint that waits for its turn (or one covered, to come back) shows
    // once the line is free (a notice with nothing left to say by then is passed over)
    // where the display is short, the hint line waits while a milestone's banner hangs where it would go; where it is
    // narrow, while a card is up at the right, which comes down to where the line stands there
    const tagUp = this.plaqueCard.index >= 0 || this.findCard.find >= 0;
    const held = (tagUp && this.narrow()) || (this.bannerTimer > 0 && this.short(HINT_UNDER_BANNER_REM) && !this.short(BANNER_AT_RAIL_REM));
    if (held !== this.hintHeld) {
      this.hintHeld = held;
      this.drawHint();
    }
    if (!held) this.line.frame(f.dt);
    this.drawHint();
  }

  /**
   * A prompt's words: t() with a key's cap `a`, a second one or a name `b`, and a number `n` put in, whatever the
   * line calls them. Kept from the last time, so that a prompt that stands makes no words in every frame.
   */
  private words(key: StrKey, a: string, b = '', n = -1): string {
    const w = this.said;
    if (w.key !== key || w.a !== a || w.b !== b || w.n !== n) {
      w.key = key;
      w.a = a;
      w.b = b;
      w.n = n;
      w.text = t(key, { key: a, use: a, back: b, name: b, n: fmtInt(n) });
    }
    return w.text;
  }

  /** The tutorial ticket's one line, with the key it names. */
  private tutorial(tp: TutorialPrompt, f: HudFrame): string {
    return this.words(tp.key, tp.glyph === 'use' ? f.useGlyph : tp.glyph === 'catalog' ? f.catalogGlyph : f.interactGlyph);
  }

  /** The stars tag: free stars, shown from the first star on; the first star earned in a game says where to spend it. */
  private updateStars(sim: Sim, dt: number): void {
    const s = sim.s;
    const st = this.starsShown;
    const earned = starsEarned(s);
    const free = starsFree(s);
    const lang = getLocale();
    if (st.sim === sim && st.earned === 0 && earned > 0) this.showHint('hint.firstStar', 7);
    if (st.sim !== sim || earned !== st.earned || free !== st.free || lang !== st.lang) {
      st.sim = sim;
      st.earned = earned;
      st.free = free;
      st.lang = lang;
      this.stars.classList.toggle('hidden', earned === 0);
      this.starsValue.textContent = fmtInt(free);
      this.starsLabel.textContent = t('hud.stars', { n: fmtInt(free) });
    }
    if (this.starsPopTimer > 0) {
      this.starsPopTimer -= dt;
      if (this.starsPopTimer <= 0) {
        this.starsPop.classList.remove('show');
        this.starsPopN = 0;
      }
    }
  }

  /** A tube ride: its words over the picture of the pipe (render/tunnel.ts); or a plain fade, over the whole view. */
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

  /** The next reused compass mark, filled in. */
  private mark(n: number, kind: string, u: number, v: number, label: StrKey | null, num = 0): number {
    const m = this.marks[n] ?? (this.marks[n] = { kind, u, v, label, n: num });
    m.kind = kind;
    m.u = u;
    m.v = v;
    m.label = label;
    m.n = num;
    return n + 1;
  }

  /** Look again for where the tickets on the rail want the player (see `target`). */
  private findTargets(sim: Sim, radar: boolean): void {
    const tg = this.target;
    const rail = sim.s.rail;
    tg.in = TARGET_EVERY;
    tg.sim = sim;
    tg.radar = radar;
    tg.ks.length = 0;
    for (let i = 0; i < rail.length; i++) {
      tg.ks.push(rail[i].k);
      const pl = tg.places[i] ?? (tg.places[i] = { on: false, u: 0, v: 0, table: 0 });
      pl.on = false;
      pl.table = TICKETS[rail[i].k].table;
    }
    if (radar) for (let i = 0; i < rail.length; i++) tg.places[i].on = ticketPlace(sim, rail[i], tg.places[i]);
    else for (let i = 0; i < rail.length; i++) if ((tg.places[i].on = ticketTarget(sim, rail[i], tg.places[i]))) break;
  }

  /**
   * The compass strip: the Pass, every inlet and post, the waypoint, and where
   * the tickets want the player (the first ticket with a target; with the
   * ticket radar, every ticket that has a place, named by its table), placed
   * by their bearing from where the camera looks: where each lies as seen
   * from the player (compassdata.ts). The Pass, the waypoint and the tickets
   * carry a name and a distance (the walk on the frosting unrolled, as the
   * map measures it), written again only when the whole metres change. With
   * nothing on it the strip is not shown: a new hire at the Pass has nowhere
   * to be pointed to yet.
   */
  private updateCompass(f: HudFrame): void {
    const s = f.sim.s;
    const p = s.p;
    let n = this.mark(0, 'pass', SPAWN.x / R_MAJOR, SPAWN.y / R_TUBE, 'hud.compass.pass');
    for (let i = 1; i < s.inlets.length; i++) n = this.mark(n, s.inlets[i].kind === 2 ? 'post' : 'inlet', s.inlets[i].u, s.inlets[i].v, null);
    if (f.waypoint) n = this.mark(n, 'waypoint', f.waypoint.u, f.waypoint.v, 'hud.compass.waypoint');
    const tg = this.target;
    const radar = f.sim.d.ticketRadar >= 1;
    tg.in -= f.dt;
    let same = tg.ks.length === s.rail.length;
    for (let i = 0; same && i < s.rail.length; i++) same = tg.ks[i] === s.rail[i].k;
    if (tg.in <= 0 || tg.sim !== f.sim || tg.radar !== radar || !same) this.findTargets(f.sim, radar);
    for (let i = 0; i < tg.ks.length; i++) {
      const pl = tg.places[i];
      if (!pl.on) continue;
      if (!radar) n = this.mark(n, 'ticket', pl.u, pl.v, 'hud.compass.ticket');
      else n = this.mark(n, 'ticket', pl.u, pl.v, pl.table === 0 ? 'hud.compass.mgmt' : 'hud.compass.table', pl.table);
    }
    const hide = f.trip > 0;
    this.compass.classList.toggle('hidden', hide);
    if (hide) return;
    while (this.compassMarks.length < n) {
      const m = el('div', 'compass-mark', this.compass);
      this.compassMarks.push(m);
      this.compassIcons.push(el('span', 'compass-icon', m));
      this.compassLabels.push(el('span', 'compass-label', m));
      this.marksShown.push({ kind: '', d: -1, n: -1, on: false, left: NaN, x: 0, dist: 0, w: -1, side: 0 });
    }
    // the strip's width and the labels' widths are measured again when the window or the text size changes
    const wide = window.innerWidth;
    const high = window.innerHeight;
    const size = document.documentElement.style.fontSize;
    if (wide !== this.stripFor.w || high !== this.stripFor.h || size !== this.stripFor.size) {
      this.stripFor.w = wide;
      this.stripFor.h = high;
      this.stripFor.size = size;
      this.stripW = -1;
      this.iconHalf = -1;
      for (const sh of this.marksShown) sh.w = -1;
    }
    let seen = 0;
    for (let i = 0; i < this.compassMarks.length; i++) {
      const m = this.compassMarks[i];
      this.marksShown[i].on = false;
      if (i >= n) {
        m.classList.add('hidden');
        continue;
      }
      const mk = this.marks[i];
      // how far: the walk on the frosting unrolled, as the map measures it
      const dist = surfDist(p.u, p.v, mk.u, mk.v);
      // which way: where it lies as seen from the player, from the view's heading (positive to the left)
      const rel = compassAngle(p.u, p.v, f.yaw, mk.u, mk.v);
      const show = dist > 2 && Math.abs(rel) <= COMPASS_HALF;
      m.classList.toggle('hidden', !show);
      if (!show) continue;
      seen++;
      // turning left (positive yaw) moves things to the right of the strip
      const x = compassX(rel);
      const d = mk.label ? Math.round(dist) : -1;
      const shown = this.marksShown[i];
      const left = Math.round(x * STRIP_STEPS);
      if (left !== shown.left) {
        shown.left = left;
        m.style.left = leftAt(left);
      }
      shown.on = true;
      shown.x = x;
      shown.dist = dist;
      if (shown.kind !== mk.kind || shown.d !== d || shown.n !== mk.n) {
        shown.kind = mk.kind;
        shown.d = d;
        shown.n = mk.n;
        shown.w = -1;
        m.className = `compass-mark ${mk.kind}${mk.label ? '' : ' plain'}`;
        this.compassLabels[i].textContent = mk.label ? t(mk.label, { d: t('unit.m', { v: fmtInt(d) }), n: fmtInt(mk.n) }) : '';
      }
    }
    this.compass.classList.toggle('empty', seen === 0);
    this.layoutLabels(n);
  }

  /** A compass mark's claim to its label: lower goes first (the waypoint, then by distance). */
  private claim(i: number): number {
    return this.marks[i].kind === 'waypoint' ? -1 : this.marksShown[i].dist;
  }

  /**
   * Keep the compass labels clear of each other and of every mark: each icon sits on its bearing, and its
   * label reads to the right of it, or to the left when the right is taken. Every icon on the strip is
   * placed first; then, in order of their claim (the waypoint's first, the player's own choice, then the
   * nearest thing's), each label takes the side it had last (the right, at first) or else the other, and
   * one that fits on neither side, or would run off the strip, shows its mark alone. Widths are read only
   * for labels whose text changed, all after the writes, so a frame lays the page out at most once more.
   */
  private layoutLabels(n: number): void {
    const order = this.labelOrder;
    let no = 0;
    let first = -1;
    for (let i = 0; i < n; i++) {
      const sh = this.marksShown[i];
      if (!sh.on) continue;
      if (first < 0) first = i;
      if (this.marks[i].label === null) continue;
      if (sh.w < 0) this.compassMarks[i].classList.remove('bare');
      order[no++] = i;
    }
    if (first < 0) return;
    if (this.stripW < 0) this.stripW = this.compass.clientWidth;
    if (this.iconHalf < 0) this.iconHalf = this.compassIcons[first].offsetWidth / 2;
    for (let a = 0; a < no; a++) {
      const sh = this.marksShown[order[a]];
      if (sh.w < 0) sh.w = this.compassMarks[order[a]].offsetWidth;
    }
    // insertion sort: a handful of marks, and no garbage
    for (let a = 1; a < no; a++) {
      const i = order[a];
      let b = a - 1;
      while (b >= 0 && this.claim(order[b]) > this.claim(i)) {
        order[b + 1] = order[b];
        b--;
      }
      order[b + 1] = i;
    }
    const spans = this.labelSpans;
    let taken = 0;
    for (let i = 0; i < n; i++) {
      const sh = this.marksShown[i];
      if (!sh.on) continue;
      // the waypoint's square is turned into a diamond, a little wider
      const hw = this.marks[i].kind === 'waypoint' ? this.iconHalf * Math.SQRT2 : this.iconHalf;
      const cx = (sh.x / 100) * this.stripW;
      spans[2 * taken] = cx - hw;
      spans[2 * taken + 1] = cx + hw;
      this.spanOwner[taken] = i;
      this.spanIcon[taken] = true;
      taken++;
    }
    const h = this.iconHalf;
    for (let a = 0; a < no; a++) {
      const i = order[a];
      const sh = this.marksShown[i];
      const cx = (sh.x / 100) * this.stripW;
      // the whole mark, icon and label: from the icon rightwards, or leftwards to it
      const pref = sh.side === 2 ? 2 : 1;
      let side = 0;
      for (let k = 0; k < 2 && side === 0; k++) {
        const tryS = k === 0 ? pref : 3 - pref;
        const l = tryS === 1 ? cx - h : cx + h - sh.w;
        if (this.fits(i, l, l + sh.w, taken)) side = tryS;
      }
      sh.side = side;
      const m = this.compassMarks[i];
      m.classList.toggle('bare', side === 0);
      m.classList.toggle('flip', side === 2);
      if (side === 0) continue;
      spans[2 * taken] = side === 1 ? cx - h : cx + h - sh.w;
      spans[2 * taken + 1] = spans[2 * taken] + sh.w;
      this.spanOwner[taken] = i;
      this.spanIcon[taken] = false;
      taken++;
    }
  }

  /** Whether mark `i`, laid over [l, r] of the strip, stays on it and clear of the first `taken` spans but its own. */
  private fits(i: number, l: number, r: number, taken: number): boolean {
    if (l < 0 || r > this.stripW) return false;
    const spans = this.labelSpans;
    for (let j = 0; j < taken; j++) {
      if (this.spanOwner[j] === i) continue;
      const gap = this.spanIcon[j] ? ICON_GAP : LABEL_GAP;
      if (l - gap < spans[2 * j + 1] && r + gap > spans[2 * j]) return false;
    }
    return true;
  }

  /**
   * The small Time Clock panel: sprinkles a second and dollars a minute for
   * the player and each crew type, with a trend arrow. Shown once there is a
   * crew to compare with; drawn with each new reading of the rates.
   */
  private drawPanel(rows: readonly RateRow[]): void {
    const show = rows.length > 1;
    this.panel.classList.toggle('hidden', !show);
    if (show) this.fillPanel(rows);
  }

  private fillPanel(rows: readonly RateRow[]): void {
    const key = rows.map((r) => `${r.who}${fmtRate(r.perSec)}${r.trend}${fmtMoneyShort(r.mcPerMin)}`).join('|');
    if (key === this.panelKey) return;
    this.panelKey = key;
    this.panel.textContent = '';
    for (const r of rows) {
      const line = el('div', 'panel-row', this.panel);
      line.dataset.who = r.who;
      el('span', 'panel-who', line).textContent = t(PANEL_KEYS[r.who]);
      el('span', 'panel-rate', line).textContent = t('unit.perSec', { v: fmtRate(r.perSec) });
      const tr = el('span', `panel-trend trend-${r.trend > 0 ? 'up' : r.trend < 0 ? 'down' : 'flat'}`, line);
      if (r.trend !== 0) tr.innerHTML = arrow(r.trend > 0 ? 'up' : 'down');
      el('span', 'panel-money', line).textContent = t('fmt.perMin', { v: fmtMoneyShort(r.mcPerMin) });
    }
  }
}
