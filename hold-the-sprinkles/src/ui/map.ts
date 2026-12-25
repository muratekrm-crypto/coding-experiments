// The map (docs/SPEC.md, "Interface"): a paper placemat with the donut drawn as
// a ring, the frosting unrolled (see mapgeom.ts). It shows real coverage tile
// by tile, zone outlines, the Pass, inlets, posts and colonies with their
// reach, busbots with their blocks, the zipline, the waypoint and the player.
// From it the player moves what has been placed (free, as in the world), gives
// busbots their blocks, sets and clears the waypoint, and rides the tube when
// standing at an inlet with the tube pass. Nothing here decides: what it offers
// is checked with the rules' own functions, and commands go through the queue.

import { FLY_TUNING } from '../content/crew.ts';
import { placeRadius } from '../app/interact.ts';
import { PLATES, PLATE_DONUT } from '../content/plates.ts';
import { FONT_STACK } from '../content/type.ts';
import { ZONES } from '../content/zones.ts';
import { fmtDuration, fmtInt, fmtRate, fmtShare, t, zoneNameKey, type StrKey } from '../i18n/index.ts';
import type { Action, Device, UiNav } from '../platform/input.ts';
import { saw } from '../platform/sights.ts';
import { BLOCK_CELLS, blockCenterU, blockCenterV, blockOfTile, blockWorkable, botRate, botTripSecs } from '../sim/crew.ts';
import { DU, DV, GU_MASK, GU_SHIFT, TILES, V_MAX, surfDist, tileAt } from '../sim/geom.ts';
import { spotRefusal, type PlaceKind } from '../sim/place.ts';
import { findU, findV } from '../sim/finds.ts';
import { FIND_TAKEN, MARK_NONE, type RefuseReason, type Sim, type SimEvent } from '../sim/state.ts';
import type { Command } from '../sim/step.ts';
import { boardingInlet, travelling, zipAnchor } from '../sim/travel.ts';
import { el, fillRich, keyMark, padMark, setText } from './dom.ts';
import { leftList, type LeftList, type LeftRow } from './lastcalldata.ts';
import { blockBounds, fromMap, mapAngle, mapCircle, mapHeading, mapProj, mapRadius, pixelTiles, toMap, zoomKey } from './mapgeom.ts';
import { MapFx } from './mapfx.ts';

/** Side of the drawn map in its own pixels (the screen scales it to fit). */
export const MAP_BASE = 1024;
/** Zoom runs from the whole placemat (1) to this, doubling each step. */
export const MAP_ZOOM_MAX = 8;
/** The cursor pushes the view along when it comes this close to the sheet's edge (share of the sheet). */
const EDGE_PAN = 0.12;
/** Wheel travel (pixels) for one zoom step. */
const WHEEL_STEP = 80;
/** A press that moves further than this (CSS pixels) is a drag, not a click. */
const DRAG_SLOP = 5;
/** Closer than this (metres) to the waypoint and it has been reached. */
export const WAYPOINT_REACHED = 3;
/** How near the cursor a thing must be to be picked, CSS pixels. */
const SNAP_CSS = 13;
/** Cursor speed at full tilt, map pixels a second (doubled with sprint). */
const CURSOR_SPEED = 300;
/** Pixels a second the gamepad's right stick, pushed all the way, scrolls the panel beside the map. */
const SIDE_SPEED = 900;
/** One d-pad press moves the cursor this far, map pixels. */
const STEP = 14;
/** Seconds between repaints of the coverage while the map is open. */
const REFRESH = 0.25;
const MESSAGE_SECS = 4;
/** Share of an untouched tile's pixels drawn as sprinkles. */
const SPECKLE = 0.46;
/** Map pixels from a zone's number to its outline, at least. */
/** A zone's number needs this much room (base pixels) to be placed at all; whether it shows depends on the zoom. */
const LABEL_MIN = 4;
/** The numbered zone badge's radius, and the Pass marker's reach, in CSS pixels. */
const BADGE_R = 8.5;
const PASS_REACH = 10;
/** Base pixels kept clear round the Pass when a zone's number is placed: the Pass sits over its zone's middle. */
const PASS_CLEAR = 6;
/** At Last Call: rows in the list of what is left (the nearest); every tile left is marked on the map. */
const LEFT_ROWS = 6;
/** A Last Call mark: a ring this big round the tile's middle, an ink line under a butter one (CSS pixels). */
const MARK_R = 5.25;
const MARK_INK = 3.5;
const MARK_BUTTER = 2;

type RGB = readonly [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const PAPER = hex('#FFF6E4');
const INK = hex('#3B2218');
const COL = {
  ink: '#3b2218',
  paper: '#fff6e4',
  teal: '#1f7a78',
  butter: '#ffd25a',
  butterDark: '#b8860b',
  cherry: '#d7263d',
  aqua: '#3fe0d0',
  ant: '#8a5536',
  ok: '#2e8b57',
  manila: '#ecd2a6',
};

export interface MapHost {
  sim(): Sim;
  send(cmd: Command): void;
  close(): void;
  device(): Device;
  /** The key or button an action is bound to, as the prompts show it. */
  glyph(a: Action): string;
  /** The label of a key by its position code ('key:KeyR'), from the keyboard's own layout. */
  codeLabel(code: string): string;
  /** True when a binding code ('key:KeyE') is bound to Interact and arrives as that action here (Enter does not, D547). */
  interactKey(code: string): boolean;
  /** An action's analog value in the menu context, 0..1 (moves the cursor). */
  value(a: Action): number;
  /** The heading the camera looks along (yaw 0 is +u, pi/2 is +v). */
  yaw(): number;
  waypoint(): { u: number; v: number } | null;
  setWaypoint(w: { u: number; v: number } | null): void;
  colourBlind(): boolean;
}

type Mode = { m: 'look' } | { m: 'move'; kind: PlaceKind; index: number } | { m: 'assign'; bot: number };
export type PoiKind = 'pass' | 'inlet' | 'post' | 'colony' | 'flag' | 'bot' | 'anchor' | 'find' | 'waypoint' | 'you';
interface Poi {
  kind: PoiKind;
  index: number;
  u: number;
  v: number;
  x: number;
  y: number;
}

/** What a press would do where the cursor is. */
type Intent =
  | { a: 'none' }
  | { a: 'ride'; to: number }
  | { a: 'pick'; kind: PlaceKind; index: number }
  | { a: 'put'; u: number; v: number; why: RefuseReason | null }
  | { a: 'select'; bot: number }
  | { a: 'assign'; block: number; ok: boolean }
  | { a: 'waypoint'; u: number; v: number; ok: boolean }
  | { a: 'clear' }
  | { a: 'cancel' }
  | { a: 'close' };

const AT_KEYS: Record<PoiKind, StrKey> = {
  pass: 'map.at.pass',
  inlet: 'map.at.inlet',
  post: 'map.at.post',
  colony: 'map.at.colony',
  flag: 'map.at.flag',
  bot: 'map.at.bot',
  anchor: 'map.at.anchor',
  find: 'map.at.find',
  waypoint: 'map.at.waypoint',
  you: 'map.at.you',
};
const THING_KEYS: Record<PlaceKind, StrKey> = { inlet: 'map.thing.inlet', post: 'map.thing.post', colony: 'map.thing.colony', flag: 'map.thing.flag' };
const WHY_KEYS: Partial<Record<RefuseReason, StrKey>> = {
  pad: 'hud.place.bad.pad',
  edge: 'hud.place.bad.edge',
  crowded: 'hud.place.bad.crowded',
};
const LEGEND: readonly { kind: PoiKind | 'clean' | 'sprinkled' | 'locked' | 'range'; key: StrKey }[] = [
  { kind: 'you', key: 'map.at.you' },
  { kind: 'pass', key: 'map.at.pass' },
  { kind: 'inlet', key: 'map.at.inlet' },
  { kind: 'post', key: 'map.at.post' },
  { kind: 'colony', key: 'map.at.colony' },
  { kind: 'flag', key: 'map.legend.flag' },
  { kind: 'bot', key: 'map.legend.bot' },
  { kind: 'find', key: 'map.legend.find' },
  { kind: 'waypoint', key: 'map.at.waypoint' },
  { kind: 'range', key: 'map.legend.range' },
  { kind: 'clean', key: 'map.legend.clean' },
  { kind: 'sprinkled', key: 'map.legend.sprinkled' },
  { kind: 'locked', key: 'map.legend.locked' },
];

/** A well-mixed 32-bit hash of a pixel (the sprinkle stipple). */
function hash2(x: number, y: number): number {
  let h = Math.imul(x + 0x9e37, 0x27d4eb2d) ^ Math.imul(y + 0x79b9, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

function mix(c: ArrayLike<number>, d: RGB, a: number, out: number[]): void {
  out[0] = c[0] + (d[0] - c[0]) * a;
  out[1] = c[1] + (d[1] - c[1]) * a;
  out[2] = c[2] + (d[2] - c[2]) * a;
}

function sameList(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/**
 * Draw one map marker at (x, y); `s` is map pixels per CSS pixel, so markers
 * keep their size whatever the map's. Shared by the map and its key.
 */
export function drawMarker(ctx: CanvasRenderingContext2D, kind: PoiKind, x: number, y: number, s: number, opts: { n?: number; heading?: number; dim?: boolean } = {}): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = COL.ink;
  if (opts.dim) ctx.globalAlpha *= 0.45;
  switch (kind) {
    case 'pass':
      ctx.fillStyle = COL.butter;
      ctx.beginPath();
      ctx.moveTo(-8, 5);
      ctx.lineTo(-8, -3);
      ctx.lineTo(0, -9);
      ctx.lineTo(8, -3);
      ctx.lineTo(8, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = COL.cherry;
      ctx.fillRect(-2.5, -1, 5, 6);
      break;
    case 'inlet':
      ctx.fillStyle = COL.teal;
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = COL.ink;
      ctx.beginPath();
      ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'post':
      ctx.fillStyle = COL.teal;
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = COL.paper;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
      ctx.moveTo(0, -3.6);
      ctx.lineTo(0, 3.6);
      ctx.stroke();
      break;
    case 'colony':
      ctx.fillStyle = COL.ant;
      ctx.beginPath();
      ctx.moveTo(-7, 5);
      ctx.quadraticCurveTo(0, -12, 7, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = COL.ink;
      ctx.beginPath();
      ctx.arc(0, 0.5, 1.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'flag':
      // a pennant on a toothpick, as planted on the glaze
      ctx.beginPath();
      ctx.moveTo(-4, 8);
      ctx.lineTo(-4, -8);
      ctx.stroke();
      ctx.fillStyle = COL.cherry;
      ctx.beginPath();
      ctx.moveTo(-4, -8);
      ctx.lineTo(8, -4);
      ctx.lineTo(-4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'bot':
      ctx.fillStyle = COL.butter;
      ctx.beginPath();
      ctx.roundRect(-7, -6, 14, 12, 3);
      ctx.fill();
      ctx.stroke();
      if (opts.n !== undefined) {
        ctx.fillStyle = COL.ink;
        ctx.font = `700 9px ${FONT_STACK.display}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(opts.n), 0, 0.5);
      }
      break;
    case 'anchor':
      ctx.fillStyle = COL.ink;
      ctx.fillRect(-3.5, -3.5, 7, 7);
      ctx.fillStyle = COL.paper;
      ctx.fillRect(-1.2, -1.2, 2.4, 2.4);
      break;
    case 'find':
      // a luggage tag, as on the Lost & Found shelf, with its eyelet and a question mark
      ctx.fillStyle = COL.manila;
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(-4.5, -5.5);
      ctx.lineTo(8, -5.5);
      ctx.lineTo(8, 5.5);
      ctx.lineTo(-4.5, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = COL.ink;
      ctx.beginPath();
      ctx.arc(-4, 0, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = `800 9px ${FONT_STACK.display}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', 2.5, 0.5);
      break;
    case 'waypoint':
      ctx.fillStyle = COL.cherry;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-4.5, -9);
      ctx.arc(0, -11, 5, Math.PI * 0.86, Math.PI * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = COL.paper;
      ctx.beginPath();
      ctx.arc(0, -11, 1.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'you': {
      ctx.rotate(opts.heading ?? -Math.PI / 2);
      ctx.fillStyle = COL.aqua;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-6, -6.5);
      ctx.lineTo(-2.5, 0);
      ctx.lineTo(-6, 6.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

export class MapScreen {
  readonly root: HTMLElement;
  /**
   * The gamepad works the map with its cursor, not the page's focus (A and X act where the cursor is): no button of the
   * panel is given the focus and its ring, which A would not press (job M6-24).
   */
  readonly ownFocus = true;
  private readonly host: MapHost;
  private readonly sheet: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  /** The coverage, painted a tile at a time into an image the size of the map. */
  private readonly base: HTMLCanvasElement;
  private readonly baseCtx: CanvasRenderingContext2D;
  private img: ImageData | null = null;
  private readonly proj = mapProj(MAP_BASE);
  /** The tile under each map pixel, and each tile's pixels (built once). */
  private pixTile: Int32Array | null = null;
  private tileFirst: Int32Array | null = null;
  private tilePix: Int32Array | null = null;
  /** Per world: zone-outline pixels and where each zone's number goes. */
  private world: unknown = null;
  private edge: Uint8Array | null = null;
  private labels: { zone: number; x: number; y: number; room: number }[] = [];
  /** A zone's outline drawing itself when certified, its wipe when finished (mapfx.ts): news waits for the map. */
  readonly fx = new MapFx();
  /** Where the Pass is on the base image (its zone's number keeps off it). */
  private passAt: [number, number] | null = null;
  /** What each tile was last painted as (0 = not yet). */
  private readonly tileKey = new Uint8Array(TILES);
  /** The plate the map is painted of (content/plates.ts) and its colours, the display's or the colour-blind ones. */
  private plate = PLATES[PLATE_DONUT];
  private safe = -1;
  private speckles: RGB[][] = [];
  private frost: RGB[] = [];
  private glaze: RGB[] = [];

  private readonly side: HTMLElement;
  private readonly status: HTMLElement;
  private readonly readTitle: HTMLElement;
  private readonly readInfo: HTMLElement;
  private readonly hintA: HTMLElement;
  private readonly hintB: HTMLElement;
  private readonly message: HTMLElement;
  private readonly help: HTMLElement;
  private readonly botsBox: HTMLElement;
  private readonly botsList: HTMLElement;
  private readonly botsNote: HTMLElement;
  private readonly clearBtn: HTMLButtonElement;
  private readonly cancelBtn: HTMLButtonElement;
  private readonly legendIcons: { canvas: HTMLCanvasElement; kind: (typeof LEGEND)[number]['kind'] }[] = [];
  private botRows: { name: HTMLElement; state: HTMLElement; btn: HTMLButtonElement }[] = [];
  /** Last Call: what is left, nearest first (a list beside the map, a ring on the map for each tile). */
  private readonly leftBox: HTMLElement;
  private readonly leftListEl: HTMLElement;
  private readonly leftNote: HTMLElement;
  private leftRows: { btn: HTMLButtonElement; zone: HTMLElement; info: HTMLElement }[] = [];
  private left: LeftList = { rows: [], tiles: 0, left: 0 };
  /**
   * Last Call's marks, a ring on every tile left (there can be thousands): drawn into a layer of their
   * own at the sheet's size when the tiles marked or the view change, and copied onto the sheet every
   * frame. One ring is drawn once into the stamp and copied onto every tile in view.
   */
  private markLayer: HTMLCanvasElement | null = null;
  private markStamp: HTMLCanvasElement | null = null;
  private stampDpr = 0;
  /** The tiles on the layer (ascending), the ones listed now, and the view it was drawn for. */
  private readonly markTiles: number[] = [];
  private readonly listTiles: number[] = [];
  private readonly markView = [0, 0, 0, 0];
  private marksStale = true;
  /** For tests: marks on the layer as last drawn. */
  private marksDrawn = 0;

  private isOpen = false;
  private mode: Mode = { m: 'look' };
  /** The cursor, in map pixels. */
  private cx = MAP_BASE / 2;
  private cy = MAP_BASE / 2;
  /** The mouse moves the cursor (no drawn crosshair: the pointer is the cursor). */
  private pointerDriven = false;
  private readonly pois: Poi[] = [];
  /** Finds marked since the map last showed them: the first time it does is the feedback table's 'findPin'. */
  private readonly newPins = new Set<number>();
  private nPois = 0;
  private hover: Poi | null = null;
  private refreshIn = 0;
  private messageFor = 0;
  private sentAt = -10;
  private clock = 0;
  private dpr = 1;
  private W = 0;
  private H = 0;
  /** Zoom, and the map pixel at the middle of the sheet (kept between openings). */
  private zoom = 1;
  private vx = MAP_BASE / 2;
  private vy = MAP_BASE / 2;
  private wheelAcc = 0;
  private drag: { x: number; y: number; vx: number; vy: number } | null = null;
  private dragged = false;
  private sizeDirty = true;
  private helpKey = '';
  private readonly uv = [0, 0];
  private readonly q = [0, 0];
  private readonly ring: number[] = [];
  private readonly rgb = [0, 0, 0];

  constructor(parent: HTMLElement, host: MapHost) {
    this.host = host;
    this.root = el('div', 'screen map hidden', parent);
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'false');
    const menu = el('div', 'menu map-menu', this.root);
    const head = el('div', 'menu-head', menu);
    el('div', 'menu-title', head).dataset.key = 'map.title';
    el('div', 'map-flavour', head).dataset.key = 'map.flavour';
    const body = el('div', 'map-body', menu);
    this.sheet = el('div', 'map-sheet', body);
    this.canvas = el('canvas', 'map-canvas', this.sheet);
    this.canvas.setAttribute('role', 'img');
    this.ctx = this.canvas.getContext('2d')!;
    this.base = document.createElement('canvas');
    this.base.width = MAP_BASE;
    this.base.height = MAP_BASE;
    this.baseCtx = this.base.getContext('2d', { willReadFrequently: false })!;

    const side = el('div', 'map-side', body);
    this.side = side;
    this.status = el('p', 'map-status', side);
    this.leftBox = el('section', 'map-card map-left hidden', side);
    el('h3', 'group-title', this.leftBox).dataset.key = 'map.left';
    this.leftListEl = el('div', 'map-left-list', this.leftBox);
    this.leftNote = el('p', 'map-note', this.leftBox);
    const read = el('section', 'map-card map-read', side);
    this.readTitle = el('h3', 'group-title', read);
    this.readInfo = el('p', 'map-info', read);
    this.hintA = el('p', 'map-hint', read);
    this.hintB = el('p', 'map-hint', read);
    this.message = el('p', 'map-message', read);
    this.message.setAttribute('role', 'status');
    this.botsBox = el('section', 'map-card map-bots hidden', side);
    el('h3', 'group-title', this.botsBox).dataset.key = 'map.bots';
    this.botsList = el('div', 'map-bot-list', this.botsBox);
    this.botsNote = el('p', 'map-note', this.botsBox);
    const legend = el('section', 'map-card map-legend', side);
    el('h3', 'group-title', legend).dataset.key = 'map.legend';
    const grid = el('div', 'map-legend-grid', legend);
    for (const item of LEGEND) {
      const row = el('div', 'map-legend-row', grid);
      const icon = el('canvas', 'map-legend-icon', row);
      this.legendIcons.push({ canvas: icon, kind: item.kind });
      el('span', '', row).dataset.key = item.key;
    }
    el('p', 'map-note', legend).dataset.key = 'map.legend.ring';

    const foot = el('div', 'menu-foot', menu);
    this.help = el('div', 'menu-help', foot);
    this.cancelBtn = el('button', 'menu-link', foot);
    this.cancelBtn.type = 'button';
    this.cancelBtn.dataset.key = 'map.cancel';
    this.cancelBtn.addEventListener('click', () => this.setMode({ m: 'look' }));
    this.clearBtn = el('button', 'menu-link', foot);
    this.clearBtn.type = 'button';
    this.clearBtn.dataset.key = 'map.clearWaypoint';
    this.clearBtn.addEventListener('click', () => this.apply({ a: 'clear' }));
    const close = el('button', 'menu-close tag', foot);
    close.type = 'button';
    close.addEventListener('click', () => host.close());

    // the mouse: hover points, a click acts, a drag pans, the wheel zooms about the pointer
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.drag = { x: e.clientX, y: e.clientY, vx: this.vx, vy: this.vy };
      this.dragged = false;
    });
    this.canvas.addEventListener('pointermove', (e) => {
      const d = this.drag;
      if (d && (e.buttons & 1) !== 0) {
        const dx = e.clientX - d.x;
        const dy = e.clientY - d.y;
        if (!this.dragged && Math.hypot(dx, dy) > DRAG_SLOP) this.dragged = true;
        if (this.dragged) {
          const kz = this.kz();
          this.vx = d.vx - (dx * this.dpr) / kz;
          this.vy = d.vy - (dy * this.dpr) / kz;
          this.clampView();
        }
      }
      this.pointerAt(e);
    });
    window.addEventListener('pointerup', () => (this.drag = null));
    this.canvas.addEventListener('click', (e) => {
      if (this.dragged) {
        this.dragged = false;
        return;
      }
      this.pointerAt(e);
      this.press(false);
    });
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.pointerAt(e);
        this.wheelAcc += e.deltaMode === 1 ? e.deltaY * 40 : e.deltaY;
        while (this.wheelAcc <= -WHEEL_STEP) {
          this.wheelAcc += WHEEL_STEP;
          this.zoomBy(2, this.cx, this.cy);
        }
        while (this.wheelAcc >= WHEEL_STEP) {
          this.wheelAcc -= WHEEL_STEP;
          this.zoomBy(0.5, this.cx, this.cy);
        }
      },
      { passive: false },
    );
    this.canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.pointerAt(e);
      this.press(true);
    });
    window.addEventListener('keydown', (e) => this.onKey(e));
    if (typeof ResizeObserver === 'function') new ResizeObserver(() => (this.sizeDirty = true)).observe(this.sheet);
    window.addEventListener('resize', () => (this.sizeDirty = true));
    this.relabel();
  }

  get open(): boolean {
    return this.isOpen;
  }

  relabel(): void {
    for (const e of this.root.querySelectorAll<HTMLElement>('[data-key]')) e.textContent = t(e.dataset.key as StrKey);
    setText(this.root.querySelector('.menu-close') as HTMLElement, t('cat.close'));
    this.canvas.setAttribute('aria-label', t('map.title'));
    this.helpKey = '';
    this.botRows = [];
    this.botsList.textContent = '';
    this.refreshIn = 0;
  }

  /** Build the map's lookup tables ahead of the first opening (a tenth of a second or so). */
  prepare(sim: Sim): void {
    this.ensureWorld(sim);
  }

  show(): void {
    this.isOpen = true;
    this.root.classList.remove('hidden');
    this.mode = { m: 'look' };
    this.pointerDriven = false;
    const sim = this.host.sim();
    this.ensureWorld(sim);
    this.resize();
    // the cursor starts on the player, in the middle of the view (at the zoom last used)
    toMap(this.proj, sim.s.p.u, sim.s.p.v, this.q);
    this.cx = this.q[0];
    this.cy = this.q[1];
    this.vx = this.cx;
    this.vy = this.cy;
    this.clampView();
    this.drag = null;
    this.dragged = false;
    this.messageFor = 0;
    setText(this.message, '');
    this.refreshIn = 0;
    this.frame(0);
  }

  hide(): void {
    this.isOpen = false;
    this.root.classList.add('hidden');
    this.mode = { m: 'look' };
    this.dropMarks();
    (document.activeElement as HTMLElement | null)?.blur?.();
  }

  /** Actions while the map is open (the screen manager asks first): Interact does what the cursor offers. */
  action(a: Action): boolean {
    if (!this.isOpen) return false;
    // the pad's A arrives as navigation too ('accept'): only the keyboard's Interact is taken here
    if (a === 'interact' && this.host.device() === 'kbm') {
      this.press(false);
      return true;
    }
    // the pad's triggers zoom about the cursor
    if ((a === 'use' || a === 'steady') && this.host.device() === 'pad') {
      this.zoomBy(a === 'use' ? 2 : 0.5, this.cx, this.cy);
      this.follow();
      return true;
    }
    return false;
  }

  nav(n: UiNav): void {
    if (!this.isOpen) return;
    switch (n) {
      case 'accept':
        this.press(false);
        return;
      case 'alt':
        this.press(true);
        return;
      case 'tabNext':
      case 'tabPrev':
        this.cycle(n === 'tabNext' ? 1 : -1);
        return;
      default:
        break;
    }
    // the stick and the movement keys move the cursor smoothly (frame); the d-pad steps it
    if (this.stick(this.q)) return;
    this.pointerDriven = false;
    const step = STEP / this.zoom;
    if (n === 'up') this.cy -= step;
    else if (n === 'down') this.cy += step;
    else if (n === 'left') this.cx -= step;
    else if (n === 'right') this.cx += step;
    this.clampCursor();
    this.follow();
  }

  /** Events from the rules: confirm what the map asked for, or say why not. */
  event(ev: SimEvent): void {
    this.fx.event(ev);
    if (ev.t === 'findMarked') this.newPins.add(ev.find);
    if (!this.isOpen || this.clock - this.sentAt > 1) return;
    if (ev.t === 'move') {
      this.say(t('map.done.moved'));
      saw('mapSays');
    } else if (ev.t === 'assign' && !ev.planner) {
      this.say(t('map.done.assigned', { n: ev.bot + 1 }));
      saw('mapSays');
    } else if (ev.t === 'refused') {
      this.say(t(WHY_KEYS[ev.why] ?? 'map.bad.spot'));
      saw('refusal');
    }
  }

  /** Once per display frame; the coverage is repainted a few times a second while the map is open. */
  frame(dt: number): void {
    if (!this.isOpen) return;
    this.clock += dt;
    const sim = this.host.sim();
    this.ensureWorld(sim);
    // the gamepad's right stick reads the panel beside the map on, up and down (the left stick has the cursor)
    if (this.host.device() === 'pad') {
      const read = this.host.value('lookD') - this.host.value('lookU');
      if (Math.abs(read) > 0.05) this.side.scrollTop += read * SIDE_SPEED * dt;
    }
    if (this.stick(this.q)) {
      this.pointerDriven = false;
      // the same speed on the sheet at every zoom
      const speed = (CURSOR_SPEED * (this.host.value('sprint') > 0.5 ? 2 : 1)) / this.zoom;
      this.cx += this.q[0] * speed * dt;
      this.cy += this.q[1] * speed * dt;
      this.clampCursor();
      this.follow();
    }
    this.refreshIn -= dt;
    if (this.refreshIn <= 0) {
      this.refreshIn = REFRESH;
      this.paint(sim);
      this.drawBots(sim);
      this.drawLeft(sim);
    }
    this.validateMode(sim);
    this.collect(sim);
    this.hover = this.nearest();
    if (this.sizeDirty) this.resize();
    this.draw(sim);
    this.panel(sim);
    if (this.messageFor > 0) {
      this.messageFor -= dt;
      if (this.messageFor <= 0) setText(this.message, '');
    }
  }

  // --- input ---------------------------------------------------------------------

  /**
   * Continuous cursor input from the sticks and the movement keys, into out; false when there is none. On the gamepad
   * the left stick alone moves the cursor, and the right one scrolls the panel beside the map (job M6-24).
   */
  private stick(out: number[]): boolean {
    const v = (a: Action): number => this.host.value(a);
    const look = this.host.device() === 'pad' ? 0 : 1;
    let x = v('moveR') - v('moveL') + look * (v('lookR') - v('lookL'));
    let y = v('moveB') - v('moveF') + look * (v('lookD') - v('lookU'));
    const m = Math.hypot(x, y);
    if (m > 1) {
      x /= m;
      y /= m;
    }
    out[0] = x;
    out[1] = y;
    return m > 0.05;
  }

  private clampCursor(): void {
    this.cx = Math.max(0, Math.min(MAP_BASE, this.cx));
    this.cy = Math.max(0, Math.min(MAP_BASE, this.cy));
  }

  private pointerAt(e: MouseEvent): void {
    const r = this.canvas.getBoundingClientRect();
    const k = this.kz();
    const x = ((e.clientX - r.left) * this.dpr - this.tx()) / k;
    const y = ((e.clientY - r.top) * this.dpr - this.ty()) / k;
    this.cx = x;
    this.cy = y;
    this.clampCursor();
    this.pointerDriven = true;
  }

  private onKey(e: KeyboardEvent): void {
    if (!this.isOpen || e.repeat) return;
    const target = e.target as HTMLElement | null;
    // the footer's buttons keep their own keyboard behaviour
    if (target && target.tagName === 'BUTTON') return;
    // a key bound to Interact arrives as that action already
    if (this.host.interactKey('key:' + e.code)) return;
    if (e.code === 'Enter' || e.code === 'NumpadEnter') {
      e.preventDefault();
      this.press(false);
    } else if (e.code === 'KeyR' || e.code === 'Backspace' || e.code === 'Delete') {
      // by position, and labelled from the layout (the help asks codeLabel)
      e.preventDefault();
      this.press(true);
    } else if (zoomKey(e.key, e.code) !== 0) {
      // zoom by the character, wherever the layout puts it: the help prints + and −
      e.preventDefault();
      this.zoomBy(zoomKey(e.key, e.code), this.cx, this.cy);
      this.follow();
    }
  }

  /** Jump the cursor to the next (or previous) thing on the map. */
  private cycle(dir: number): void {
    if (this.nPois === 0) return;
    let at = -1;
    if (this.hover) {
      for (let i = 0; i < this.nPois; i++) {
        const p = this.pois[i];
        if (p.kind === this.hover.kind && p.index === this.hover.index) at = i;
      }
    }
    const next = at < 0 ? (dir > 0 ? 0 : this.nPois - 1) : (at + dir + this.nPois) % this.nPois;
    const p = this.pois[next];
    this.cx = p.x;
    this.cy = p.y;
    this.pointerDriven = false;
    this.hover = p;
    this.follow();
  }

  private press(alt: boolean): void {
    if (!this.isOpen) return;
    const sim = this.host.sim();
    this.collect(sim);
    this.hover = this.nearest();
    this.apply(this.intent(sim, alt));
  }

  private setMode(m: Mode): void {
    this.mode = m;
  }

  // --- what a press does -------------------------------------------------------------

  /** Standing at an inlet with the tube pass: the inlet boarded from, else -1. */
  private boarding(sim: Sim): number {
    if (sim.d.tubePass < 1 || travelling(sim) || sim.s.inlets.length < 2) return -1;
    return boardingInlet(sim);
  }

  private cursorUv(): boolean {
    return fromMap(this.proj, this.cx, this.cy, this.uv);
  }

  private intent(sim: Sim, alt: boolean): Intent {
    const h = this.hover;
    const mode = this.mode;
    if (alt) {
      if (mode.m !== 'look') return { a: 'cancel' };
      if (h && (h.kind === 'inlet' || h.kind === 'post' || h.kind === 'colony' || h.kind === 'flag')) return { a: 'pick', kind: h.kind, index: h.index };
      if (this.host.waypoint()) return { a: 'clear' };
      return { a: 'none' };
    }
    if (mode.m === 'move') {
      if (!this.cursorUv()) return { a: 'none' };
      const [u, v] = this.uv;
      return { a: 'put', u, v, why: spotRefusal(sim, mode.kind, u, v, mode.index) };
    }
    if (mode.m === 'assign') {
      if (h && h.kind === 'bot') return { a: 'select', bot: h.index };
      if (!this.cursorUv()) return { a: 'none' };
      const block = blockOfTile(tileAt(this.uv[0], Math.min(this.uv[1], V_MAX - 1e-9)));
      return { a: 'assign', block, ok: blockWorkable(sim, block) };
    }
    const from = this.boarding(sim);
    if (h) {
      switch (h.kind) {
        case 'pass':
        case 'inlet':
        case 'post':
          if (from >= 0 && h.index !== from) return { a: 'ride', to: h.index };
          if (h.kind === 'pass') return this.waypointAt(sim, h.u, h.v);
          return { a: 'pick', kind: h.kind, index: h.index };
        case 'colony':
        case 'flag':
          return { a: 'pick', kind: h.kind, index: h.index };
        case 'bot':
          return { a: 'select', bot: h.index };
        case 'waypoint':
          return { a: 'clear' };
        case 'anchor':
        case 'find':
          return this.waypointAt(sim, h.u, h.v);
        case 'you':
          // the cursor starts here: Interact on yourself closes the map, so the key that
          // opened it (Interact at an inlet) also closes it (D124)
          return { a: 'close' };
      }
    }
    if (!this.cursorUv()) return { a: 'none' };
    return this.waypointAt(sim, this.uv[0], this.uv[1]);
  }

  private waypointAt(sim: Sim, u: number, v: number): Intent {
    const p = sim.s.p;
    return { a: 'waypoint', u, v, ok: surfDist(p.u, p.v, u, v) > WAYPOINT_REACHED };
  }

  private apply(it: Intent): void {
    const host = this.host;
    switch (it.a) {
      case 'none':
        return;
      case 'close':
        host.close();
        return;
      case 'cancel':
        this.setMode({ m: 'look' });
        return;
      case 'ride':
        host.send({ t: 'tube', to: it.to });
        host.close();
        return;
      case 'pick':
        this.setMode({ m: 'move', kind: it.kind, index: it.index });
        return;
      case 'put':
        if (this.mode.m !== 'move') return;
        if (it.why) {
          this.say(t(WHY_KEYS[it.why] ?? 'map.bad.spot'));
          return;
        }
        host.send({ t: 'move', kind: this.mode.kind, index: this.mode.index, u: it.u, v: it.v });
        this.sentAt = this.clock;
        this.setMode({ m: 'look' });
        return;
      case 'select':
        this.setMode({ m: 'assign', bot: it.bot });
        return;
      case 'assign':
        if (this.mode.m !== 'assign') return;
        if (!it.ok) {
          this.say(t('map.bad.nothing'));
          return;
        }
        host.send({ t: 'assign', bot: this.mode.bot, block: it.block });
        this.sentAt = this.clock;
        this.setMode({ m: 'look' });
        return;
      case 'waypoint':
        if (!it.ok) {
          this.say(t('map.bad.here'));
          return;
        }
        host.setWaypoint({ u: it.u, v: it.v });
        this.say(t('map.done.waypoint'));
        return;
      case 'clear':
        if (!host.waypoint()) return;
        host.setWaypoint(null);
        this.say(t('map.done.cleared'));
        return;
    }
  }

  private say(text: string): void {
    setText(this.message, text);
    this.messageFor = MESSAGE_SECS;
  }

  /** A move or an assignment whose thing has gone (picked up in the world, say) ends. */
  private validateMode(sim: Sim): void {
    const m = this.mode;
    const s = sim.s;
    if (m.m === 'move') {
      const ok = m.kind === 'colony' ? m.index < s.colonies.length : m.kind === 'flag' ? s.flag !== null : s.inlets[m.index]?.kind === (m.kind === 'inlet' ? 1 : 2);
      if (!ok) this.mode = { m: 'look' };
    } else if (m.m === 'assign' && m.bot >= s.bots.length) this.mode = { m: 'look' };
  }

  // --- things on the map ---------------------------------------------------------------

  private poi(kind: PoiKind, index: number, u: number, v: number): Poi {
    let p = this.pois[this.nPois];
    if (!p) {
      p = { kind, index, u, v, x: 0, y: 0 };
      this.pois.push(p);
    }
    this.nPois++;
    p.kind = kind;
    p.index = index;
    p.u = u;
    p.v = v;
    toMap(this.proj, u, v, this.q);
    p.x = this.q[0];
    p.y = this.q[1];
    return p;
  }

  /** Everything the cursor can land on, in the order the shoulder buttons step through it. */
  private collect(sim: Sim): void {
    const s = sim.s;
    this.nPois = 0;
    let passU = 0;
    let passV = 0;
    for (let i = 0; i < s.inlets.length; i++) {
      const inl = s.inlets[i];
      if (inl.kind !== 0) continue;
      this.poi('pass', i, inl.u, inl.v);
      passU = inl.u;
      passV = inl.v;
    }
    for (let i = 0; i < s.inlets.length; i++) if (s.inlets[i].kind === 1) this.poi('inlet', i, s.inlets[i].u, s.inlets[i].v);
    for (let i = 0; i < s.inlets.length; i++) if (s.inlets[i].kind === 2) this.poi('post', i, s.inlets[i].u, s.inlets[i].v);
    for (let i = 0; i < s.colonies.length; i++) this.poi('colony', i, s.colonies[i].u, s.colonies[i].v);
    if (s.flag !== null) this.poi('flag', 0, s.flag.u, s.flag.v);
    let parked = 0;
    for (let i = 0; i < s.bots.length; i++) {
      const b = s.bots[i];
      const cell = i < sim.botCell.length ? sim.botCell[i] : -1;
      if (cell >= 0) this.poi('bot', i, ((cell & GU_MASK) + 0.5) * DU, -V_MAX + ((cell >>> GU_SHIFT) + 0.5) * DV);
      else if (b.block >= 0) this.poi('bot', i, blockCenterU(b.block), blockCenterV(b.block));
      else {
        // no block yet: they wait in a row beside the Pass
        const p = this.poi('bot', i, passU, passV);
        p.x += (parked++ - 1.5) * 16 * this.cssPx();
        p.y += 26 * this.cssPx();
      }
    }
    if (sim.d.zipline >= 1) {
      for (let k = 0; k < 2; k++) {
        const a = zipAnchor(k);
        this.poi('anchor', k, a.u, a.v);
      }
    }
    // the finds the player has come close to or pinned with the fork (the Hair is never marked)
    for (let k = 0; k < sim.world.finds.length; k++) {
      if (s.finds[k] !== FIND_TAKEN && s.findMark[k] !== MARK_NONE) {
        this.poi('find', k, findU(sim, k), findV(sim, k));
        if (this.newPins.delete(k)) saw('findPin');
      }
    }
    const w = this.host.waypoint();
    if (w) this.poi('waypoint', 0, w.u, w.v);
    this.poi('you', 0, s.p.u, s.p.v);
  }

  /**
   * The thing the cursor is on. While moving something nothing is: the spot is
   * the target, however near other things it is (the rules judge crowding);
   * while choosing a block only another busbot is.
   */
  private nearest(): Poi | null {
    const m = this.mode.m;
    if (m === 'move') return null;
    const snap = SNAP_CSS * this.cssPx();
    let best: Poi | null = null;
    let bestD = snap * snap;
    for (let i = 0; i < this.nPois; i++) {
      const p = this.pois[i];
      if (m === 'assign' && p.kind !== 'bot') continue;
      const dx = p.x - this.cx;
      const dy = p.y - this.cy;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  // --- the coverage (base image) --------------------------------------------------------

  private ensureWorld(sim: Sim): void {
    if (!this.pixTile) {
      const pt = pixelTiles(this.proj);
      const first = new Int32Array(TILES + 1);
      for (let p = 0; p < pt.length; p++) if (pt[p] >= 0) first[pt[p] + 1]++;
      for (let t = 0; t < TILES; t++) first[t + 1] += first[t];
      const fill = first.slice(0, TILES);
      const pix = new Int32Array(first[TILES]);
      for (let p = 0; p < pt.length; p++) if (pt[p] >= 0) pix[fill[pt[p]]++] = p;
      this.pixTile = pt;
      this.tileFirst = first;
      this.tilePix = pix;
      this.img = this.baseCtx.createImageData(MAP_BASE, MAP_BASE);
    }
    if (this.world === sim.world) return;
    this.world = sim.world;
    this.buildEdges(sim);
    this.tileKey.fill(0);
    this.refreshIn = 0;
  }

  /** Zone outlines (two pixels wide, one each side) and where each zone's number sits. */
  private buildEdges(sim: Sim): void {
    const pt = this.pixTile!;
    const zone = sim.world.tileZone;
    const n = MAP_BASE;
    const edge = new Uint8Array(n * n);
    const zoneAt = (p: number): number => (pt[p] >= 0 ? zone[pt[p]] : -1);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const p = y * n + x;
        const z = zoneAt(p);
        if (z < 0) continue;
        if (x + 1 < n) {
          const z2 = zoneAt(p + 1);
          if (z2 >= 0 && z2 !== z) edge[p] = edge[p + 1] = 1;
        }
        if (y + 1 < n) {
          const z2 = zoneAt(p + n);
          if (z2 >= 0 && z2 !== z) edge[p] = edge[p + n] = 1;
        }
      }
    }
    this.edge = edge;
    // a chamfer distance to the nearest outline or rim: each zone's number goes where it is largest
    const big = 1e9;
    const dist = new Float32Array(n * n);
    for (let p = 0; p < n * n; p++) dist[p] = pt[p] < 0 || edge[p] ? 0 : big;
    const pass = sim.s.inlets.find((i) => i.kind === 0);
    this.passAt = null;
    if (pass) {
      const at: [number, number] = [0, 0];
      toMap(this.proj, pass.u, pass.v, at);
      const [px, py] = at;
      this.passAt = at;
      const r = PASS_CLEAR;
      for (let y = Math.max(0, Math.floor(py - r)); y <= Math.min(n - 1, Math.ceil(py + r)); y++) {
        for (let x = Math.max(0, Math.floor(px - r)); x <= Math.min(n - 1, Math.ceil(px + r)); x++) {
          if ((x + 0.5 - px) ** 2 + (y + 0.5 - py) ** 2 <= r * r) dist[y * n + x] = 0;
        }
      }
    }
    const D = Math.SQRT2;
    for (let y = 1; y < n - 1; y++) {
      for (let x = 1; x < n - 1; x++) {
        const p = y * n + x;
        if (dist[p] === 0) continue;
        dist[p] = Math.min(dist[p], dist[p - 1] + 1, dist[p - n] + 1, dist[p - n - 1] + D, dist[p - n + 1] + D);
      }
    }
    for (let y = n - 2; y > 0; y--) {
      for (let x = n - 2; x > 0; x--) {
        const p = y * n + x;
        if (dist[p] === 0) continue;
        dist[p] = Math.min(dist[p], dist[p + 1] + 1, dist[p + n] + 1, dist[p + n + 1] + D, dist[p + n - 1] + D);
      }
    }
    const best = new Float32Array(ZONES.length + 1);
    const at = new Int32Array(ZONES.length + 1).fill(-1);
    for (let p = 0; p < n * n; p++) {
      const z = zoneAt(p);
      if (z < 1 || z > ZONES.length) continue;
      if (dist[p] > best[z]) {
        best[z] = dist[p];
        at[z] = p;
      }
    }
    this.labels = [];
    for (let z = 1; z <= ZONES.length; z++) {
      if (at[z] >= 0 && best[z] >= LABEL_MIN) this.labels.push({ zone: z, x: (at[z] % n) + 0.5, y: Math.floor(at[z] / n) + 0.5, room: best[z] });
    }
  }

  /** Repaint the tiles whose state changed since they were last painted. */
  private paint(sim: Sim): void {
    const s = sim.s;
    const w = sim.world;
    const cb = this.host.colourBlind() ? 1 : 0;
    const plate = PLATES[s.plate];
    if (cb !== this.safe || plate !== this.plate) {
      this.safe = cb;
      this.speckles = plate.zones.map((z) => plate.toppings[z.topping].variants.map((v) => hex(cb ? v.safeColor : v.color)));
      this.frost = plate.zones.map((z) => hex(z.frosting));
      this.glaze = plate.zones.map((z) => hex(z.glazeTint));
      this.tileKey.fill(0);
      if (plate !== this.plate) {
        this.plate = plate;
        for (const icon of this.legendIcons) this.drawLegendIcon(icon.canvas, icon.kind);
      }
    }
    const first = this.tileFirst!;
    const key = this.tileKey;
    let x0 = MAP_BASE;
    let y0 = MAP_BASE;
    let x1 = -1;
    let y1 = -1;
    const n = MAP_BASE;
    const pix = this.tilePix!;
    for (let t = 0; t < TILES; t++) {
      if (first[t] === first[t + 1]) continue;
      const z = w.tileZone[t];
      const locked = s.zoneCert[z] !== 1;
      const start = w.tileStart[t];
      const done = s.tileDone[t] === 1 || start === 0;
      const bucket = done ? 1 : 2 + Math.min(15, Math.floor((s.tileRem[t] / start) * 16));
      const k = bucket + (locked ? 32 : 0);
      if (k === key[t]) continue;
      key[t] = k;
      this.paintTile(t, z, bucket, locked);
      for (let i = first[t]; i < first[t + 1]; i++) {
        const p = pix[i];
        const x = p % n;
        const y = (p - x) / n;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
    if (x1 >= 0) this.baseCtx.putImageData(this.img!, 0, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
  }

  private paintTile(t: number, zone: number, bucket: number, locked: boolean): void {
    const zi = Math.max(1, Math.min(ZONES.length, zone)) - 1;
    const data = this.img!.data;
    const first = this.tileFirst!;
    const pix = this.tilePix!;
    const edge = this.edge!;
    const sp = this.speckles[zi];
    const frost = this.frost[zi];
    const glaze = this.glaze[zi];
    const done = bucket === 1;
    // the stipple's density follows what is left (quantised as the key is)
    const cut = done ? 0 : ((bucket - 1) / 16) * SPECKLE * 65536;
    const c = this.rgb;
    const n = MAP_BASE;
    for (let i = first[t]; i < first[t + 1]; i++) {
      const p = pix[i];
      const x = p % n;
      const y = (p - x) / n;
      const h = hash2(x, y);
      if (done) {
        // clean glaze: flat, so that only an uncertified zone is hatched
        c[0] = glaze[0];
        c[1] = glaze[1];
        c[2] = glaze[2];
      } else if ((h & 0xffff) < cut) {
        const s = sp[(h >>> 16) % sp.length];
        c[0] = s[0];
        c[1] = s[1];
        c[2] = s[2];
      } else {
        c[0] = frost[0];
        c[1] = frost[1];
        c[2] = frost[2];
      }
      if (locked) {
        // not certified: washed out and hatched, like a part of the menu that is not served yet
        mix(c, PAPER, 0.62, c);
        if ((x + y) % 7 === 0) mix(c, INK, 0.3, c);
      }
      if (edge[p]) mix(c, INK, 0.78, c);
      const o = p * 4;
      data[o] = c[0];
      data[o + 1] = c[1];
      data[o + 2] = c[2];
      data[o + 3] = 255;
    }
  }

  // --- drawing ---------------------------------------------------------------------------

  private resize(): void {
    this.sizeDirty = false;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(this.sheet.clientWidth * this.dpr));
    const h = Math.max(1, Math.round(this.sheet.clientHeight * this.dpr));
    if (w !== this.W || h !== this.H) {
      this.W = this.canvas.width = w;
      this.H = this.canvas.height = h;
    }
    for (const icon of this.legendIcons) {
      const size = Math.round(20 * this.dpr);
      if (icon.canvas.width !== size) {
        icon.canvas.width = size;
        icon.canvas.height = size;
      }
      this.drawLegendIcon(icon.canvas, icon.kind);
    }
  }

  /** Display pixels per map pixel with the whole placemat in view. */
  private fit(): number {
    return Math.min(this.W, this.H) / MAP_BASE || 1;
  }
  /** Display pixels per map pixel at the current zoom. */
  private kz(): number {
    return this.fit() * this.zoom;
  }
  /** Where map pixel 0 lands on the sheet, in display pixels. */
  private tx(): number {
    return this.W / 2 - this.vx * this.kz();
  }
  private ty(): number {
    return this.H / 2 - this.vy * this.kz();
  }
  /** Map pixels per CSS pixel (markers and text keep their size at every zoom). */
  private cssPx(): number {
    return this.dpr / this.kz();
  }

  /** Keep the view on the placemat: centred while it all fits, never past its edges once zoomed in. */
  private clampView(): void {
    const kz = this.kz();
    const hw = this.W / 2 / kz;
    const hh = this.H / 2 / kz;
    this.vx = 2 * hw >= MAP_BASE ? MAP_BASE / 2 : Math.max(hw, Math.min(MAP_BASE - hw, this.vx));
    this.vy = 2 * hh >= MAP_BASE ? MAP_BASE / 2 : Math.max(hh, Math.min(MAP_BASE - hh, this.vy));
  }

  /** Zoom by a factor about map pixel (ax, ay), which stays where it is on the sheet. */
  private zoomBy(f: number, ax: number, ay: number): void {
    const z = Math.max(1, Math.min(MAP_ZOOM_MAX, this.zoom * f));
    if (z === this.zoom) return;
    this.vx = ax - ((ax - this.vx) * this.zoom) / z;
    this.vy = ay - ((ay - this.vy) * this.zoom) / z;
    this.zoom = z;
    this.clampView();
  }

  /** The cursor moved by stick, key or jump: pan so that it stays clear of the sheet's edges. */
  private follow(): void {
    const kz = this.kz();
    const m = EDGE_PAN * Math.min(this.W, this.H);
    const sx = this.tx() + this.cx * kz;
    const sy = this.ty() + this.cy * kz;
    if (sx < m) this.vx -= (m - sx) / kz;
    else if (sx > this.W - m) this.vx += (sx - (this.W - m)) / kz;
    if (sy < m) this.vy -= (m - sy) / kz;
    else if (sy > this.H - m) this.vy += (sy - (this.H - m)) / kz;
    this.clampView();
  }

  private draw(sim: Sim): void {
    const ctx = this.ctx;
    const k = this.kz();
    const s1 = this.cssPx();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.W, this.H);
    ctx.setTransform(k, 0, 0, k, this.tx(), this.ty());
    // shrunk, the coverage is smoothed; enlarged, its pixels stay sharp, a dot per speck
    ctx.imageSmoothingEnabled = k < 1.5;
    ctx.drawImage(this.base, 0, 0);
    this.drawGuides(ctx, s1);
    this.fx.draw(ctx, this.clock, this.world, this.pixTile!, sim.world.tileZone, MAP_BASE);
    this.drawZones(ctx, sim, s1);
    this.drawBlocks(ctx, sim, s1);
    this.drawRanges(ctx, sim, s1);
    this.drawZip(ctx, sim, s1);
    this.drawLeftMarks(ctx);
    const s = sim.s;
    const m = this.mode;
    for (let i = 0; i < this.nPois; i++) {
      const p = this.pois[i];
      const moving = m.m === 'move' && p.kind === m.kind && p.index === m.index;
      if (p.kind === 'you') continue;
      drawMarker(ctx, p.kind, p.x, p.y, s1, { n: p.kind === 'bot' ? p.index + 1 : undefined, dim: moving });
    }
    toMap(this.proj, s.p.u, s.p.v, this.q);
    drawMarker(ctx, 'you', this.q[0], this.q[1], s1, { heading: mapHeading(this.proj, s.p.u, s.p.v, this.host.yaw()) });
    this.drawCursor(ctx, sim, s1);
  }

  private drawGuides(ctx: CanvasRenderingContext2D, s1: number): void {
    const pr = this.proj;
    ctx.save();
    ctx.strokeStyle = COL.ink;
    ctx.lineWidth = 2 * s1;
    for (const v of [-V_MAX, V_MAX]) {
      ctx.beginPath();
      ctx.arc(pr.c, pr.c, mapRadius(pr, v), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.lineWidth = 1 * s1;
    ctx.globalAlpha = 0.45;
    ctx.setLineDash([2 * s1, 4 * s1]);
    ctx.beginPath();
    ctx.arc(pr.c, pr.c, mapRadius(pr, 0), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawZones(ctx: CanvasRenderingContext2D, sim: Sim, s1: number): void {
    ctx.save();
    ctx.font = `800 ${11 * s1}px ${FONT_STACK.display}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const pass = this.passAt;
    const clear = (BADGE_R + PASS_REACH + 2) * s1;
    for (const l of this.labels) {
      // a zone too small, at this zoom, to hold its number goes without (it shows closer in), and so does one under the Pass
      if (l.room < (BADGE_R + 1) * s1) continue;
      if (pass && (l.x - pass[0]) ** 2 + (l.y - pass[1]) ** 2 < clear * clear) continue;
      const locked = sim.s.zoneCert[l.zone] !== 1;
      ctx.globalAlpha = locked ? 0.7 : 1;
      ctx.fillStyle = COL.paper;
      ctx.strokeStyle = COL.ink;
      ctx.lineWidth = 1.5 * s1;
      ctx.setLineDash(locked ? [2 * s1, 2 * s1] : []);
      ctx.beginPath();
      ctx.arc(l.x, l.y, BADGE_R * s1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = COL.ink;
      ctx.fillText(String(l.zone), l.x, l.y + 0.5 * s1);
    }
    ctx.restore();
  }

  /** An annular sector: a busbot block as it lies on the ring. */
  private sector(ctx: CanvasRenderingContext2D, block: number): void {
    const pr = this.proj;
    const b = blockBounds(block);
    const a0 = mapAngle(pr, b.u0);
    const a1 = mapAngle(pr, b.u1);
    ctx.beginPath();
    ctx.arc(pr.c, pr.c, mapRadius(pr, b.v0), a0, a1, false);
    ctx.arc(pr.c, pr.c, mapRadius(pr, b.v1), a1, a0, true);
    ctx.closePath();
  }

  private drawBlocks(ctx: CanvasRenderingContext2D, sim: Sim, s1: number): void {
    const bots = sim.s.bots;
    const m = this.mode;
    ctx.save();
    for (let i = 0; i < bots.length; i++) {
      const b = bots[i];
      if (b.block < 0) continue;
      const chosen = m.m === 'assign' && m.bot === i;
      this.sector(ctx, b.block);
      ctx.fillStyle = 'rgba(255, 210, 90, 0.28)';
      ctx.fill();
      ctx.strokeStyle = COL.butterDark;
      ctx.lineWidth = (chosen ? 3 : 1.6) * s1;
      ctx.stroke();
    }
    if (m.m === 'assign' && this.cursorUv()) {
      const block = blockOfTile(tileAt(this.uv[0], Math.min(this.uv[1], V_MAX - 1e-9)));
      const ok = blockWorkable(sim, block);
      this.sector(ctx, block);
      ctx.fillStyle = ok ? 'rgba(46, 139, 87, 0.35)' : 'rgba(215, 38, 61, 0.3)';
      ctx.fill();
      ctx.strokeStyle = ok ? COL.ok : COL.cherry;
      ctx.lineWidth = 2.4 * s1;
      ctx.stroke();
    }
    ctx.restore();
  }

  private circlePath(ctx: CanvasRenderingContext2D, u: number, v: number, metres: number): void {
    const pts = mapCircle(this.proj, u, v, metres, 40, this.ring);
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath();
  }

  private drawRanges(ctx: CanvasRenderingContext2D, sim: Sim, s1: number): void {
    const s = sim.s;
    const m = this.mode;
    ctx.save();
    ctx.lineWidth = 1.4 * s1;
    ctx.setLineDash([4 * s1, 3 * s1]);
    ctx.strokeStyle = COL.ant;
    for (let i = 0; i < s.colonies.length; i++) {
      if (m.m === 'move' && m.kind === 'colony' && m.index === i) continue;
      this.circlePath(ctx, s.colonies[i].u, s.colonies[i].v, sim.d.antRange);
      ctx.stroke();
    }
    ctx.strokeStyle = COL.teal;
    for (let i = 0; i < s.inlets.length; i++) {
      if (s.inlets[i].kind !== 2 || (m.m === 'move' && m.kind === 'post' && m.index === i)) continue;
      this.circlePath(ctx, s.inlets[i].u, s.inlets[i].v, sim.d.postRadius);
      ctx.stroke();
    }
    if (s.flag !== null && !(m.m === 'move' && m.kind === 'flag')) {
      ctx.strokeStyle = COL.cherry;
      this.circlePath(ctx, s.flag.u, s.flag.v, FLY_TUNING.flagRange);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawZip(ctx: CanvasRenderingContext2D, sim: Sim, s1: number): void {
    if (sim.d.zipline < 1) return;
    const a = zipAnchor(0);
    const b = zipAnchor(1);
    toMap(this.proj, a.u, a.v, this.q);
    const x0 = this.q[0];
    const y0 = this.q[1];
    toMap(this.proj, b.u, b.v, this.q);
    ctx.save();
    ctx.strokeStyle = COL.ink;
    ctx.lineWidth = 1.4 * s1;
    ctx.setLineDash([6 * s1, 4 * s1]);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(this.q[0], this.q[1]);
    ctx.stroke();
    ctx.restore();
  }

  private drawCursor(ctx: CanvasRenderingContext2D, sim: Sim, s1: number): void {
    const m = this.mode;
    ctx.save();
    if (m.m === 'move' && this.cursorUv()) {
      // the thing being moved, at the cursor, with what it would cover
      const [u, v] = this.uv;
      const ok = spotRefusal(sim, m.kind, u, v, m.index) === null;
      this.circlePath(ctx, u, v, placeRadius(sim, m.kind));
      ctx.fillStyle = ok ? 'rgba(46, 139, 87, 0.18)' : 'rgba(215, 38, 61, 0.16)';
      ctx.fill();
      ctx.strokeStyle = ok ? COL.ok : COL.cherry;
      ctx.lineWidth = 2 * s1;
      ctx.setLineDash([4 * s1, 3 * s1]);
      ctx.stroke();
      ctx.setLineDash([]);
      toMap(this.proj, u, v, this.q);
      drawMarker(ctx, m.kind, this.q[0], this.q[1], s1);
    }
    const h = this.hover;
    if (h) {
      ctx.strokeStyle = COL.aqua;
      ctx.lineWidth = 2.5 * s1;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(h.x, h.y - (h.kind === 'waypoint' ? 9 * s1 : 0), 12 * s1, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (!this.pointerDriven) {
      const x = this.cx;
      const y = this.cy;
      ctx.strokeStyle = COL.ink;
      ctx.lineWidth = 2 * s1;
      ctx.beginPath();
      ctx.arc(x, y, 6 * s1, 0, Math.PI * 2);
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        ctx.moveTo(x + dx * 9 * s1, y + dy * 9 * s1);
        ctx.lineTo(x + dx * 14 * s1, y + dy * 14 * s1);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawLegendIcon(c: HTMLCanvasElement, kind: (typeof LEGEND)[number]['kind']): void {
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const s = c.width / 22;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    const mid = c.width / 2;
    const swatch = (fill: string, hatch: boolean, dots: boolean): void => {
      ctx.fillStyle = fill;
      ctx.fillRect(3 * s, 4 * s, 16 * s, 14 * s);
      if (dots) {
        ctx.fillStyle = this.plate.toppings[0].variants[0].color;
        for (const [x, y] of [
          [6, 7],
          [12, 9],
          [9, 14],
          [15, 15],
          [16, 6],
        ]) {
          ctx.fillRect(x * s, y * s, 2 * s, 2 * s);
        }
      }
      if (hatch) {
        ctx.strokeStyle = 'rgba(59, 34, 24, 0.45)';
        ctx.lineWidth = s;
        ctx.beginPath();
        for (let d = -10; d < 20; d += 5) {
          ctx.moveTo((3 + Math.max(0, d)) * s, (4 + Math.max(0, -d)) * s);
          ctx.lineTo((3 + Math.min(16, d + 14)) * s, (4 + Math.min(14, 14 - d)) * s);
        }
        ctx.stroke();
      }
      ctx.strokeStyle = COL.ink;
      ctx.lineWidth = 1.2 * s;
      ctx.strokeRect(3 * s, 4 * s, 16 * s, 14 * s);
    };
    switch (kind) {
      case 'clean':
        swatch(this.plate.zones[0].glazeTint, false, false);
        return;
      case 'sprinkled':
        swatch(this.plate.zones[0].frosting, false, true);
        return;
      case 'locked':
        swatch('#F7E9DA', true, false);
        return;
      case 'range':
        ctx.strokeStyle = COL.teal;
        ctx.lineWidth = 1.6 * s;
        ctx.setLineDash([3 * s, 2.4 * s]);
        ctx.beginPath();
        ctx.arc(mid, mid, 8 * s, 0, Math.PI * 2);
        ctx.stroke();
        return;
      case 'bot':
        ctx.fillStyle = 'rgba(255, 210, 90, 0.4)';
        ctx.strokeStyle = COL.butterDark;
        ctx.lineWidth = 1.4 * s;
        ctx.fillRect(1.5 * s, 1.5 * s, 19 * s, 19 * s);
        ctx.strokeRect(1.5 * s, 1.5 * s, 19 * s, 19 * s);
        drawMarker(ctx, 'bot', mid, mid, s * 0.9, { n: 1 });
        return;
      case 'waypoint':
        drawMarker(ctx, 'waypoint', mid, mid + 7 * s, s);
        return;
      default:
        drawMarker(ctx, kind, mid, mid + (kind === 'pass' ? 1.5 * s : 0), s);
    }
  }

  // --- the side panel ----------------------------------------------------------------------

  private panel(sim: Sim): void {
    const s = sim.s;
    const m = this.mode;
    const from = this.boarding(sim);
    let status: string;
    if (m.m === 'move') status = t('map.status.move', { thing: t(THING_KEYS[m.kind]) });
    else if (m.m === 'assign') status = t('map.status.assign', { n: m.bot + 1 });
    else if (from >= 0) status = t('map.status.ride');
    else status = t('map.status.look');
    setText(this.status, status);
    this.cancelBtn.classList.toggle('hidden', m.m === 'look');
    this.clearBtn.classList.toggle('hidden', !this.host.waypoint());

    // what is under the cursor
    const h = this.hover;
    const p = s.p;
    let title: string;
    const info: string[] = [];
    const onRing = this.cursorUv();
    const u = this.uv[0];
    const v = Math.min(this.uv[1], V_MAX - 1e-9);
    if (h && !(m.m !== 'look' && h.kind !== 'bot')) {
      title = h.kind === 'bot' ? t('map.at.bot', { n: h.index + 1 }) : t(AT_KEYS[h.kind]);
      if (h.kind === 'bot') info.push(this.botState(sim, h.index));
      if (h.kind !== 'you') info.push(t('map.at.dist', { m: fmtInt(Math.round(surfDist(p.u, p.v, h.u, h.v))) }));
    } else if (onRing) {
      const tile = tileAt(u, v);
      const z = sim.world.tileZone[tile];
      title = t(zoneNameKey(z));
      if (s.zoneCert[z] !== 1) info.push(t('map.at.locked'));
      else {
        const start = sim.world.tileStart[tile];
        const clear = start > 0 ? 1 - s.tileRem[tile] / start : 1;
        info.push(t('map.at.tile', { pct: fmtShare(clear) }));
      }
      if (m.m === 'assign') {
        const block = blockOfTile(tile);
        if (blockWorkable(sim, block)) info.push(t('map.at.block', { rate: fmtRate(botRate(sim, block)), s: fmtDuration(Math.round(botTripSecs(sim, block))) }));
      }
      info.push(t('map.at.dist', { m: fmtInt(Math.round(surfDist(p.u, p.v, u, v))) }));
    } else {
      const r = Math.hypot(this.cx - this.proj.c, this.cy - this.proj.c);
      title = r < this.proj.rIn ? t('map.at.hole') : t('map.at.table');
    }
    setText(this.readTitle, title);
    // each fact is a whole string of its own, set side by side; the dot between them is drawn by the style
    const shownInfo = info.join('\n');
    if (this.readInfo.dataset.shown !== shownInfo) {
      this.readInfo.dataset.shown = shownInfo;
      this.readInfo.textContent = '';
      for (const fact of info) el('span', 'map-fact', this.readInfo).textContent = fact;
    }

    // what the two presses would do
    const pad = this.host.device() === 'pad';
    this.hint(this.hintA, this.intent(sim, false), pad ? padMark('A') : keyMark(t('key.lmb')));
    this.hint(this.hintB, this.intent(sim, true), pad ? padMark('X') : keyMark(t('key.rmb')));
    const helpKey = pad ? 'pad' : `kbm:${this.host.glyph('interact')}:${this.host.glyph('map')}`;
    if (helpKey !== this.helpKey) {
      this.helpKey = helpKey;
      fillRich(
        this.help,
        pad
          ? t('map.help.pad', { act: padMark('A'), alt: padMark('X'), zin: padMark('RT'), zout: padMark('LT'), prev: padMark('LB'), next: padMark('RB'), rup: padMark('R↑'), rdown: padMark('R↓'), back: padMark('B') })
          : t('map.help.kbm', { act: keyMark(this.host.glyph('interact')), alt: keyMark(this.host.codeLabel('key:KeyR')), zin: keyMark('+'), zout: keyMark('−'), map: keyMark(this.host.glyph('map')) }),
      );
    }
  }

  private hint(e: HTMLElement, it: Intent, key: string): void {
    let k: StrKey | null = null;
    let bad = false;
    switch (it.a) {
      case 'ride':
        k = 'map.do.ride';
        break;
      case 'pick':
        k = 'map.do.move';
        break;
      case 'put':
        bad = it.why !== null;
        k = it.why ? (WHY_KEYS[it.why] ?? 'map.bad.spot') : 'map.do.put';
        break;
      case 'select':
        k = 'map.do.select';
        break;
      case 'assign':
        bad = !it.ok;
        k = it.ok ? 'map.do.assign' : 'map.bad.nothing';
        break;
      case 'waypoint':
        k = it.ok ? 'map.do.waypoint' : null;
        break;
      case 'clear':
        k = 'map.do.clear';
        break;
      case 'cancel':
        k = 'map.do.cancel';
        break;
      case 'close':
        k = 'map.do.close';
        break;
      case 'none':
        break;
    }
    const text = k ? t(k, { key }) : '';
    if (e.dataset.text === text) return;
    e.dataset.text = text;
    e.classList.toggle('bad', bad);
    fillRich(e, text);
  }

  private botState(sim: Sim, i: number): string {
    const b = sim.s.bots[i];
    if (b.block < 0) return t('map.bot.idle');
    if (b.trip > 0) return t('map.bot.trip');
    if (b.k >= BLOCK_CELLS || !blockWorkable(sim, b.block)) return t('map.bot.done');
    return t('map.bot.sweeping', { pct: fmtShare(b.k / BLOCK_CELLS) });
  }

  /**
   * Last Call: the nearest tiles with something left, each a button that sets a
   * waypoint there (and brings it into view); how many more, and how much in all.
   */
  private drawLeft(sim: Sim): void {
    const p = sim.s.p;
    this.left = leftList(sim, p.u, p.v);
    const L = this.left;
    // the marks are drawn again when the tiles left change (the list's order follows the player; the marks do not)
    const ids = this.listTiles;
    ids.length = 0;
    for (const r of L.rows) ids.push(r.tile);
    ids.sort((a, b) => a - b);
    if (!sameList(ids, this.markTiles)) {
      this.markTiles.length = 0;
      for (const t of ids) this.markTiles.push(t);
      this.marksStale = true;
    }
    this.leftBox.classList.toggle('hidden', L.tiles === 0);
    if (L.tiles === 0) return;
    const shown = Math.min(LEFT_ROWS, L.rows.length);
    while (this.leftRows.length < shown) {
      const i = this.leftRows.length;
      const btn = el('button', 'menu-link map-left-row', this.leftListEl);
      btn.type = 'button';
      const zone = el('span', 'map-left-zone', btn);
      const info = el('span', 'map-left-info', btn);
      btn.addEventListener('click', () => {
        const row = this.left.rows[i];
        if (!row) return;
        this.host.setWaypoint({ u: row.u, v: row.v });
        this.say(t('map.done.waypoint'));
        toMap(this.proj, row.u, row.v, this.q);
        this.cx = this.q[0];
        this.cy = this.q[1];
        this.follow();
      });
      this.leftRows.push({ btn, zone, info });
    }
    for (let i = 0; i < this.leftRows.length; i++) {
      const r = this.leftRows[i];
      const row = i < shown ? L.rows[i] : null;
      r.btn.classList.toggle('hidden', row === null);
      if (!row) continue;
      setText(r.zone, t(zoneNameKey(row.zone)));
      setText(r.info, t('map.left.row', { n: fmtInt(row.left), m: fmtInt(Math.round(row.dist)) }));
    }
    setText(this.leftNote, L.tiles > shown ? t('map.left.more', { n: fmtInt(L.tiles - shown), total: fmtInt(L.left) }) : t('map.left.all', { total: fmtInt(L.left) }));
  }

  /**
   * Last Call: a ring round every tile with something left, the same size at every zoom. Drawn one by one
   * every frame, a thousand rings cost tens of milliseconds a frame in a software-drawn browser, so they
   * are drawn into their own layer when the tiles or the view change, and the layer is copied onto the
   * sheet (the marks stand still: the placemat is paper).
   */
  private drawLeftMarks(ctx: CanvasRenderingContext2D): void {
    const rows = this.left.rows;
    if (rows.length === 0) {
      this.dropMarks();
      return;
    }
    const layer = this.markLayer ?? (this.markLayer = document.createElement('canvas'));
    if (layer.width !== this.W || layer.height !== this.H) {
      layer.width = this.W;
      layer.height = this.H;
      this.marksStale = true;
    }
    const v = this.markView;
    if (v[0] !== this.vx || v[1] !== this.vy || v[2] !== this.zoom || v[3] !== this.dpr) {
      v[0] = this.vx;
      v[1] = this.vy;
      v[2] = this.zoom;
      v[3] = this.dpr;
      this.marksStale = true;
    }
    if (this.marksStale) this.paintMarks(layer, rows);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(layer, 0, 0);
    ctx.restore();
  }

  /** Draw the marks' layer: the ring stamped on every tile left that is in view, the farthest first, so the nearest lie on top. */
  private paintMarks(layer: HTMLCanvasElement, rows: readonly LeftRow[]): void {
    this.marksStale = false;
    const lc = layer.getContext('2d')!;
    lc.setTransform(1, 0, 0, 1, 0, 0);
    lc.clearRect(0, 0, layer.width, layer.height);
    const d = this.dpr;
    const half = Math.ceil((MARK_R + MARK_INK / 2 + 1) * d);
    const stamp = this.markStamp ?? (this.markStamp = document.createElement('canvas'));
    if (this.stampDpr !== d) {
      this.stampDpr = d;
      stamp.width = stamp.height = 2 * half;
      const sc = stamp.getContext('2d')!;
      sc.beginPath();
      sc.arc(half, half, MARK_R * d, 0, Math.PI * 2);
      sc.strokeStyle = COL.ink;
      sc.lineWidth = MARK_INK * d;
      sc.stroke();
      sc.strokeStyle = COL.butter;
      sc.lineWidth = MARK_BUTTER * d;
      sc.stroke();
    }
    const k = this.kz();
    const ox = this.tx() - half;
    const oy = this.ty() - half;
    let n = 0;
    for (let i = rows.length - 1; i >= 0; i--) {
      toMap(this.proj, rows[i].u, rows[i].v, this.q);
      const x = Math.round(ox + this.q[0] * k);
      const y = Math.round(oy + this.q[1] * k);
      if (x >= layer.width || y >= layer.height || x <= -2 * half || y <= -2 * half) continue;
      lc.drawImage(stamp, x, y);
      n++;
    }
    this.marksDrawn = n;
  }

  /** Nothing to mark, or the map put away: give the layer's pixels back (it is drawn again when needed). */
  private dropMarks(): void {
    this.marksDrawn = 0;
    this.marksStale = true;
    this.markTiles.length = 0;
    if (this.markLayer && this.markLayer.width > 1) {
      this.markLayer.width = 1;
      this.markLayer.height = 1;
    }
  }

  /** The busbot list beside the map: what each is doing, and a button to give it a block. */
  private drawBots(sim: Sim): void {
    const bots = sim.s.bots;
    this.botsBox.classList.toggle('hidden', bots.length === 0);
    if (this.botRows.length !== bots.length) {
      this.botsList.textContent = '';
      this.botRows = [];
      for (let i = 0; i < bots.length; i++) {
        const row = el('div', 'map-bot', this.botsList);
        // the same numbered badge the map draws the bot with; its name is for screen readers
        const name = el('span', 'map-bot-name', row);
        const state = el('span', 'map-bot-state', row);
        const btn = el('button', 'menu-link map-bot-btn', row);
        btn.type = 'button';
        btn.textContent = t('map.bot.choose');
        btn.addEventListener('click', () => {
          this.setMode({ m: 'assign', bot: i });
          const b = this.host.sim().s.bots[i];
          if (b && b.block >= 0) {
            toMap(this.proj, blockCenterU(b.block), blockCenterV(b.block), this.q);
            this.cx = this.q[0];
            this.cy = this.q[1];
          }
        });
        this.botRows.push({ name, state, btn });
      }
    }
    for (let i = 0; i < bots.length; i++) {
      const r = this.botRows[i];
      setText(r.name, String(i + 1));
      const label = t('map.bot.name', { n: i + 1 });
      if (r.name.getAttribute('aria-label') !== label) r.name.setAttribute('aria-label', label);
      setText(r.state, this.botState(sim, i));
    }
    setText(this.botsNote, sim.d.botPlanner >= 1 ? t('map.bot.planner') : '');
  }

  // --- for the test hooks ------------------------------------------------------------------

  /** What the map is doing and what a press would do (test builds read this). */
  peek(): { mode: string; cursor: [number, number]; hover: string | null; act: string; base: number; zoom: number; marks: number } {
    const sim = this.host.sim();
    this.collect(sim);
    this.hover = this.nearest();
    const h = this.hover;
    const it = this.intent(sim, false);
    const ok = it.a === 'put' ? it.why === null : it.a === 'assign' || it.a === 'waypoint' ? it.ok : true;
    return { mode: this.mode.m, cursor: [this.cx, this.cy], hover: h ? `${h.kind}:${h.index}` : null, act: `${it.a}:${ok ? 'ok' : 'no'}`, base: MAP_BASE, zoom: this.zoom, marks: this.marksDrawn };
  }

  /** Put the cursor on map pixel (x, y), as a stick would. */
  pointTo(x: number, y: number): void {
    this.cx = x;
    this.cy = y;
    this.clampCursor();
    this.pointerDriven = false;
  }

  /** Where a thing is drawn (map pixels) and where it lies (u, v), or null. */
  find(kind: PoiKind, index: number): { x: number; y: number; u: number; v: number } | null {
    this.collect(this.host.sim());
    for (let i = 0; i < this.nPois; i++) {
      const p = this.pois[i];
      if (p.kind === kind && p.index === index) return { x: p.x, y: p.y, u: p.u, v: p.v };
    }
    return null;
  }

  /** The map pixel a point of the frosting is drawn at. */
  pixelOf(u: number, v: number): [number, number] {
    toMap(this.proj, u, v, this.q);
    return [this.q[0], this.q[1]];
  }

  /** Page coordinates (CSS pixels) of map pixel (x, y), for clicking it. */
  client(x: number, y: number): [number, number] {
    if (this.sizeDirty) this.resize();
    const r = this.canvas.getBoundingClientRect();
    const k = this.kz();
    return [r.left + (this.tx() + x * k) / this.dpr, r.top + (this.ty() + y * k) / this.dpr];
  }

  /** A press at the cursor, as the pad's A (or X with alt) would make. */
  poke(alt: boolean): void {
    this.press(alt);
  }

  /** Zoom to a level (1 to MAP_ZOOM_MAX) about the cursor. */
  zoomTo(z: number): void {
    this.zoomBy(z / this.zoom, this.cx, this.cy);
    this.follow();
  }
}
