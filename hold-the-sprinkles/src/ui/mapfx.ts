// The map's share of the feedback table (src/content/feedback.ts; job M6-21): a zone certified, "its outline
// draws itself on the map" (JUICE-010), and a zone finished, "a gloss wipe across the whole zone, visible on the
// map" (JUICE-011). News that comes while the map is shut waits for it to open and plays then; the map's own
// clock runs it, so it is seen however long after it came.
//
// Caps (FEEDBACK_CAPS.mapNews): that many at once, half of each kind; another of a kind with no room joins the
// youngest of its kind, which starts over for every zone it now holds (one outline drawing itself round two
// zones, one wipe over two), so nothing is dropped. It draws over the coverage, never into it: the base image
// (what is left, tile by tile) is the same before, during and after.

import { FEEDBACK_CAPS, FEEDBACK_TIMES } from '../content/feedback.ts';
import { saw } from '../platform/sights.ts';
import type { SimEvent } from '../sim/state.ts';

export type MapNewsKind = 'outline' | 'wipe';

interface News {
  kind: MapNewsKind;
  /** The zones it stands for (bit z for zone z). */
  zones: number;
  /** Seconds shown so far; below 0 while it waits for the map. */
  t: number;
}

/** A zone's area and outline as masks over its bounding box (map pixels), and where its outline starts drawing from. */
interface ZoneMask {
  x0: number;
  y0: number;
  area: HTMLCanvasElement;
  outline: HTMLCanvasElement;
  cx: number;
  cy: number;
  r: number;
}

/** The outline's colour (the cherry of the diner's ink) and the gloss's. */
const OUTLINE = '#d7263d';
const GLOSS = '255, 250, 236';
/** The outline draws itself over the first part of its time and fades over the rest. */
const DRAW_SHARE = 0.65;
/** The wipe's band, as a share of the zone's diagonal. */
const BAND = 0.35;

export interface MapNewsPeek {
  waiting: number;
  playing: { kind: MapNewsKind; zones: number[]; t: number }[];
  seen: { queued: number; merged: number; played: number; drawn: number };
}

export class MapFx {
  private readonly news: News[] = [];
  /** For tests: news queued, joined to another of its kind, played to the end, and frames drawn with news on. */
  readonly seen = { queued: 0, merged: 0, played: 0, drawn: 0 };
  private readonly masks = new Map<number, ZoneMask>();
  private maskFor: unknown = null;
  private last = Number.NaN;
  private scratch: HTMLCanvasElement | null = null;

  /** Every event of the rules, the map open or not. */
  event(ev: SimEvent): void {
    if (ev.t === 'cert') this.add('outline', ev.zone);
    else if (ev.t === 'zoneDone') this.add('wipe', ev.zone);
  }

  private add(kind: MapNewsKind, zone: number): void {
    this.seen.queued++;
    let youngest: News | null = null;
    let count = 0;
    for (const n of this.news) {
      if (n.kind !== kind) continue;
      count++;
      youngest = n;
    }
    if (youngest && count >= FEEDBACK_CAPS.mapNews / 2) {
      youngest.zones |= 1 << zone;
      youngest.t = Math.min(youngest.t, -1);
      this.seen.merged++;
      return;
    }
    this.news.push({ kind, zones: 1 << zone, t: -1 });
  }

  /** A new shift: nothing carries over. */
  clear(): void {
    this.news.length = 0;
  }

  peek(): MapNewsPeek {
    const zonesOf = (m: number): number[] => Array.from({ length: 31 }, (_, z) => z).filter((z) => (m & (1 << z)) !== 0);
    return {
      waiting: this.news.filter((n) => n.t < 0).length,
      playing: this.news.filter((n) => n.t >= 0).map((n) => ({ kind: n.kind, zones: zonesOf(n.zones), t: n.t })),
      seen: { ...this.seen },
    };
  }

  /**
   * Draw the news over the map, in map pixels (`ctx` already carries the view's transform), at the map's own
   * `clock` (seconds it has been open); `world` names the zones' layout (the masks are made again for another),
   * `pixTile` is the tile under each map pixel and `tileZone` each tile's zone.
   */
  draw(ctx: CanvasRenderingContext2D, clock: number, world: unknown, pixTile: Int32Array, tileZone: Uint8Array, size: number): void {
    const dt = Number.isNaN(this.last) ? 0 : Math.max(0, Math.min(0.1, clock - this.last));
    this.last = clock;
    if (this.news.length === 0) return;
    if (this.maskFor !== world) {
      this.masks.clear();
      this.maskFor = world;
    }
    this.seen.drawn++;
    for (let i = this.news.length - 1; i >= 0; i--) {
      const n = this.news[i];
      const secs = n.kind === 'outline' ? FEEDBACK_TIMES.mapOutline : FEEDBACK_TIMES.mapWipe;
      if (n.t < 0) saw(n.kind === 'outline' ? 'mapOutline' : 'mapWipe');
      n.t = n.t < 0 ? 0 : n.t + dt;
      if (n.t >= secs) {
        this.news.splice(i, 1);
        this.seen.played++;
        continue;
      }
      for (let z = 0; z < 31; z++) {
        if ((n.zones & (1 << z)) === 0) continue;
        const m = this.mask(z, pixTile, tileZone, size);
        if (!m) continue;
        if (n.kind === 'outline') this.outline(ctx, m, n.t / secs);
        else this.wipe(ctx, m, n.t / secs);
      }
    }
  }

  /** The zone's outline drawn round from the top, then fading back into the map's own ink line. */
  private outline(ctx: CanvasRenderingContext2D, m: ZoneMask, x: number): void {
    const sc = this.scratchFor(m.area.width, m.area.height);
    const g = sc.getContext('2d')!;
    g.globalCompositeOperation = 'copy';
    g.drawImage(m.outline, 0, 0);
    g.globalCompositeOperation = 'destination-in';
    const p = Math.min(1, x / DRAW_SHARE);
    g.beginPath();
    g.moveTo(m.cx - m.x0, m.cy - m.y0);
    g.arc(m.cx - m.x0, m.cy - m.y0, m.r, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
    g.closePath();
    g.fill();
    ctx.save();
    ctx.globalAlpha = x < DRAW_SHARE ? 1 : Math.max(0, 1 - (x - DRAW_SHARE) / (1 - DRAW_SHARE));
    ctx.drawImage(sc, 0, 0, m.area.width, m.area.height, m.x0, m.y0, m.area.width, m.area.height);
    ctx.restore();
  }

  /** A band of light across the zone, corner to corner, over the coverage. */
  private wipe(ctx: CanvasRenderingContext2D, m: ZoneMask, x: number): void {
    const w = m.area.width;
    const h = m.area.height;
    const sc = this.scratchFor(w, h);
    const g = sc.getContext('2d')!;
    g.globalCompositeOperation = 'copy';
    g.drawImage(m.area, 0, 0);
    g.globalCompositeOperation = 'source-in';
    const d = Math.hypot(w, h);
    const band = BAND * d;
    const at = -band + (d + 2 * band) * (1 - (1 - x) * (1 - x));
    const ux = w / d;
    const uy = h / d;
    const grad = g.createLinearGradient(ux * (at - band), uy * (at - band), ux * (at + band * 0.4), uy * (at + band * 0.4));
    grad.addColorStop(0, `rgba(${GLOSS}, 0)`);
    grad.addColorStop(0.75, `rgba(${GLOSS}, 0.8)`);
    grad.addColorStop(1, `rgba(${GLOSS}, 0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    ctx.drawImage(sc, 0, 0, w, h, m.x0, m.y0, w, h);
  }

  private scratchFor(w: number, h: number): HTMLCanvasElement {
    if (!this.scratch) this.scratch = document.createElement('canvas');
    const sc = this.scratch;
    if (sc.width < w) sc.width = w;
    if (sc.height < h) sc.height = h;
    return sc;
  }

  /** The zone's masks, made the first time it has news (a scan of the map's pixels). */
  private mask(zone: number, pixTile: Int32Array, tileZone: Uint8Array, n: number): ZoneMask | null {
    const had = this.masks.get(zone);
    if (had) return had;
    const inZone = (p: number): boolean => pixTile[p] >= 0 && tileZone[pixTile[p]] === zone;
    let x0 = n;
    let y0 = n;
    let x1 = -1;
    let y1 = -1;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (!inZone(y * n + x)) continue;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
    if (x1 < 0) return null;
    // a pixel round the box, for the outline's width
    x0 = Math.max(0, x0 - 2);
    y0 = Math.max(0, y0 - 2);
    x1 = Math.min(n - 1, x1 + 2);
    y1 = Math.min(n - 1, y1 + 2);
    const w = x1 - x0 + 1;
    const h = y1 - y0 + 1;
    const area = document.createElement('canvas');
    const outline = document.createElement('canvas');
    area.width = outline.width = w;
    area.height = outline.height = h;
    const ai = area.getContext('2d')!.createImageData(w, h);
    const oi = outline.getContext('2d')!.createImageData(w, h);
    const [or, og, ob] = [parseInt(OUTLINE.slice(1, 3), 16), parseInt(OUTLINE.slice(3, 5), 16), parseInt(OUTLINE.slice(5, 7), 16)];
    let sx = 0;
    let sy = 0;
    let k = 0;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const p = y * n + x;
        const o = ((y - y0) * w + (x - x0)) * 4;
        const mine = inZone(p);
        if (mine) {
          ai.data[o] = ai.data[o + 1] = ai.data[o + 2] = ai.data[o + 3] = 255;
          sx += x;
          sy += y;
          k++;
        }
        // the outline straddles the zone's edge: its own pixels next to another's (or to the rim), and the
        // pixels just outside them
        let edge = false;
        for (let dy = -1; dy <= 1 && !edge; dy++) {
          for (let dx = -1; dx <= 1 && !edge; dx++) {
            if ((dx === 0 && dy === 0) || (!mine && dx !== 0 && dy !== 0)) continue;
            const qx = x + dx;
            const qy = y + dy;
            const q = qx >= 0 && qy >= 0 && qx < n && qy < n && inZone(qy * n + qx);
            if (q !== mine) edge = true;
          }
        }
        if (edge) {
          oi.data[o] = or;
          oi.data[o + 1] = og;
          oi.data[o + 2] = ob;
          oi.data[o + 3] = 255;
        }
      }
    }
    area.getContext('2d')!.putImageData(ai, 0, 0);
    outline.getContext('2d')!.putImageData(oi, 0, 0);
    const cx = sx / k;
    const cy = sy / k;
    const r = Math.hypot(Math.max(cx - x0, x1 - cx), Math.max(cy - y0, y1 - cy)) + 4;
    const m: ZoneMask = { x0, y0, area, outline, cx, cy, r };
    this.masks.set(zone, m);
    return m;
  }
}
