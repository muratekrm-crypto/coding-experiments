// Light that passes over the glaze for the feedback table (src/content/feedback.ts; job M6-21):
//   - a tile finished: "a gloss wipe crosses the tile in 300 ms" (JUICE-007), a bright band from the corner
//     nearest the eye to the far one, lighting only finished tiles;
//   - a zone finished: "a gloss wipe across the whole zone" (JUICE-011), a band rolling out from the player
//     over every tile of the zone, from the nearest of it to the farthest;
//   - a zone certified: "a colour wave rolls once across the new zone" (JUICE-010), a band of the diner's
//     butter light rolling the same way over the glaze and the pieces of the zone.
// The shaders draw them (glsl.ts SHEEN: donut.ts on the glaze, field.ts on the near pieces); this keeps the
// slots. They are light, added to the colour as drawn, never paint: nothing of the grid changes, and nothing
// is written into the textures the pieces are drawn from.
//
// Caps (FEEDBACK_CAPS): eight slots at once. Tiles finished close together within a frame (the Glazier, the
// crew, a drip) make one wipe across all of them, up to six tiles each way; with no slot free a new wipe
// joins the youngest one it fits with within those six (which starts over across the union), and if it fits
// with none it waits for a slot, a frame or a few: never dropped, and never wider than six tiles (job M6-16b).
// A merged wipe lights only the finished tiles in its rect, so it never brightens ground that still holds
// sprinkles. A tile's wipe is drawn only within 40 m of the eye (as candy's sparks), where it is more than a
// speck. The rolling kinds wait for a slot if none is free (never dropped), and two slots are kept for them.

import { Vector3, Vector4, type IUniform } from 'three';
import { FEEDBACK_CAPS, FEEDBACK_TIMES } from '../content/feedback.ts';
import { saw } from '../platform/sights.ts';
import { wrapPi } from '../sim/dmath.ts';
import { DU, DV, TILES, TU, TU_SHIFT, V_MAX, surfDist } from '../sim/geom.ts';

export const SHEEN_RECT = 1;
export const SHEEN_ZONE = 2;
export const SHEEN_WAVE = 3;

/**
 * Linear light added at the band's brightest: the gloss's (warm white) and the wave's (butter), and their
 * strengths. The rolling ones keep a pixel's swing under a tenth of full relative luminance (tools/flash.ts
 * FLASH_SWING), so that neither is a flash however much of the view it crosses; a tile's wipe is brighter, as
 * a gloss on a small patch is, and crosses it as a band, so that a third of it at most is lit at once. With
 * reduced flashing they are all fainter (SHEEN_CALM).
 */
export const GLOSS_COLOUR: readonly [number, number, number] = [1, 0.95, 0.84];
export const WAVE_COLOUR: readonly [number, number, number] = [1, 0.78, 0.36];
export const TILE_GLOSS = 0.22;
export const ZONE_GLOSS = 0.08;
export const WAVE_LIGHT = 0.09;
export const SHEEN_CALM = 0.6;

/** Slots kept free of tile wipes for the rolling kinds. */
const ROLL_KEEP = 2;
/** Clusters of tiles a frame can start (or keep waiting): far more than a 40 m disc holds at six tiles each way. */
const CLUSTERS = 1024;

interface Slot {
  kind: number;
  age: number;
  secs: number;
  // a rect wipe: first tile along u and v, tiles across each way, the corner it starts at
  ti: number;
  tj: number;
  ni: number;
  nj: number;
  corner: number;
  // a rolling one: its centre (cells), the nearest and farthest of the zone (metres), the zone
  cx: number;
  cy: number;
  r0: number;
  r1: number;
  zone: number;
  strength: number;
}

interface Roll {
  kind: number;
  zone: number;
  u: number;
  v: number;
}

const newSlot = (): Slot => ({ kind: 0, age: 0, secs: 0, ti: 0, tj: 0, ni: 0, nj: 0, corner: 0, cx: 0, cy: 0, r0: 0, r1: 0, zone: 0, strength: 0 });

const _arc = new Int32Array(2);

/**
 * The shortest arc of TU tiles round the ring that covers both arcs [a, a + an) and [b, b + bn): its start and
 * length, in a pair that the next call writes over (read it at once; nothing is allocated).
 */
export function arcUnion(a: number, an: number, b: number, bn: number): Int32Array {
  const ab = (((b - a) % TU) + TU) % TU;
  const ba = (((a - b) % TU) + TU) % TU;
  const fromA = Math.max(an, ab + bn);
  const fromB = Math.max(bn, ba + an);
  if (fromA <= fromB) {
    _arc[0] = a;
    _arc[1] = fromA;
  } else {
    _arc[0] = b;
    _arc[1] = fromB;
  }
  return _arc;
}

/** The band of a rolling sheen whose front is `front` metres out: wider far off, so it still reads there. */
export function rollBand(front: number): number {
  return 4 + 0.12 * Math.max(0, front);
}

/** Where a rolling sheen's front is, metres, `x` of the way through (0..1), from r0 to r1 and past by its band. */
export function rollFront(r0: number, r1: number, x: number): number {
  const e = Math.pow(Math.min(1, Math.max(0, x)), 1.5);
  const start = Math.max(0, r0 - 2);
  const end = r1 + rollBand(r1) + 2;
  return start + (end - start) * e;
}

export class Sheens {
  readonly uSheen: IUniform<Vector4[]> = { value: Array.from({ length: FEEDBACK_CAPS.sheens }, () => new Vector4()) };
  readonly uSheenK: IUniform<Vector4[]> = { value: Array.from({ length: FEEDBACK_CAPS.sheens }, () => new Vector4()) };
  readonly uSheenN: IUniform<number> = { value: 0 };
  readonly uSheenGloss: IUniform<Vector3> = { value: new Vector3(...GLOSS_COLOUR) };
  readonly uSheenWave: IUniform<Vector3> = { value: new Vector3(...WAVE_COLOUR) };
  /**
   * For tests: tiles whose wipe started, tiles whose wipe was another's (merged into a cluster, or a cluster into
   * a wipe in flight), and tiles left out as too far; zone wipes and waves started; and the frames a cluster of
   * tiles waited for a slot.
   */
  readonly fired = { rect: 0, merged: 0, far: 0, zone: 0, wave: 0, waited: 0 };
  /** Fainter with reduced flashing. */
  calm = false;
  private readonly slots: Slot[] = Array.from({ length: FEEDBACK_CAPS.sheens }, newSlot);
  /**
   * Tiles finished since the last frame, and the tiles of clusters still waiting for a slot (a tile is finished
   * once a shift, so there is room for every one).
   */
  private readonly pending = new Int32Array(TILES);
  private nPending = 0;
  private readonly waiting = new Int32Array(TILES);
  private nWaiting = 0;
  /** This frame's clusters of them: first tile and span each way; and for each tile taken this frame, its cluster. */
  private readonly clusters = new Int32Array(CLUSTERS * 4);
  private readonly members = new Int32Array(TILES);
  private readonly memberOf = new Int32Array(TILES);
  /** Per cluster this frame: its tiles, and whether it started (or joined) a wipe. */
  private readonly size = new Int32Array(CLUSTERS);
  private readonly started = new Uint8Array(CLUSTERS);
  private readonly rolls: Roll[] = [];

  /** A tile was finished (its Clean Sweep). */
  tile(tile: number): void {
    if (this.nPending < this.pending.length) this.pending[this.nPending++] = tile;
  }

  /** A zone finished (SHEEN_ZONE) or certified (SHEEN_WAVE), seen from (u, v): it rolls out from there over the zone. */
  roll(kind: number, zone: number, u: number, v: number): void {
    if (this.rolls.length < 16) this.rolls.push({ kind, zone, u, v });
  }

  /** Everything off at once (a new shift). */
  clear(): void {
    for (const s of this.slots) s.kind = 0;
    this.nPending = 0;
    this.nWaiting = 0;
    this.rolls.length = 0;
    this.uSheenN.value = 0;
  }

  /** Slots in use now, by kind, the widest rect wipe's tiles across (either way), and the tiles waiting for a slot, for tests. */
  active(): { rect: number; zone: number; wave: number; span: number; waiting: number } {
    const r = { rect: 0, zone: 0, wave: 0, span: 0, waiting: this.nWaiting };
    for (const s of this.slots) {
      if (s.kind === SHEEN_RECT) {
        r.rect++;
        r.span = Math.max(r.span, s.ni, s.nj);
      } else if (s.kind === SHEEN_ZONE) r.zone++;
      else if (s.kind === SHEEN_WAVE) r.wave++;
    }
    return r;
  }

  /** Once a display frame, with the eye at (u, v): age the slots, start what is new, and hand them to the shaders. */
  update(dt: number, u: number, v: number, tileZone: ArrayLike<number>): void {
    for (const s of this.slots) {
      if (s.kind === 0) continue;
      s.age += dt;
      if (s.age >= s.secs) s.kind = 0;
    }
    if (this.rolls.length > 0) this.startRolls(tileZone);
    if (this.nPending > 0 || this.nWaiting > 0) this.startWipes(u, v);
    this.upload();
  }

  private free(maxUsed: number): Slot | null {
    let used = 0;
    let free: Slot | null = null;
    for (const s of this.slots) {
      if (s.kind !== 0) used++;
      else if (!free) free = s;
    }
    return used < maxUsed ? free : null;
  }

  private startRolls(tileZone: ArrayLike<number>): void {
    while (this.rolls.length > 0) {
      const slot = this.free(FEEDBACK_CAPS.sheens);
      if (!slot) return; // it waits for a slot: never dropped
      const r = this.rolls.shift()!;
      let r0 = Infinity;
      let r1 = 0;
      for (let t = 0; t < TILES; t++) {
        if (tileZone[t] !== r.zone) continue;
        const tu = ((t & (TU - 1)) * 8 + 4) * DU;
        const tv = -V_MAX + ((t >> TU_SHIFT) * 8 + 4) * DV;
        const d = surfDist(r.u, r.v, tu, tv);
        if (d < r0) r0 = d;
        if (d > r1) r1 = d;
      }
      if (r1 === 0) continue;
      // a tile's corners lie up to about two metres from its middle
      r0 = Math.max(0, r0 - 2);
      r1 += 2;
      slot.kind = r.kind;
      slot.age = 0;
      slot.secs = r.kind === SHEEN_WAVE ? FEEDBACK_TIMES.wave : FEEDBACK_TIMES.zoneWipe;
      slot.cx = r.u / DU;
      slot.cy = (r.v + V_MAX) / DV;
      slot.r0 = r0;
      slot.r1 = r1;
      slot.zone = r.zone;
      slot.strength = r.kind === SHEEN_WAVE ? WAVE_LIGHT : ZONE_GLOSS;
      if (r.kind === SHEEN_WAVE) this.fired.wave++;
      else this.fired.zone++;
      saw(r.kind === SHEEN_WAVE ? 'wave' : 'zoneWipe');
    }
  }

  private startWipes(u: number, v: number): void {
    const span = FEEDBACK_CAPS.wipeSpan;
    const cl = this.clusters;
    let nc = 0;
    let nm = 0;
    // the tiles still waiting for a slot first (they were in range when they were finished), then this frame's
    const nw = this.nWaiting;
    const n = nw + this.nPending;
    let keep = 0;
    for (let k = 0; k < n; k++) {
      const t = k < nw ? this.waiting[k] : this.pending[k - nw];
      const ti = t & (TU - 1);
      const tj = t >> TU_SHIFT;
      if (k >= nw && surfDist(u, v, (ti * 8 + 4) * DU, -V_MAX + (tj * 8 + 4) * DV) > FEEDBACK_CAPS.sheenRange) {
        this.fired.far++;
        continue;
      }
      // the first cluster it fits in within the span each way, or a new one
      let c = 0;
      for (; c < nc; c++) {
        const arc = arcUnion(cl[c * 4], cl[c * 4 + 2], ti, 1);
        const i0 = arc[0];
        const ni = arc[1];
        const j0 = Math.min(cl[c * 4 + 1], tj);
        const nj = Math.max(cl[c * 4 + 1] + cl[c * 4 + 3], tj + 1) - j0;
        if (ni <= span && nj <= span) {
          cl[c * 4] = i0;
          cl[c * 4 + 1] = j0;
          cl[c * 4 + 2] = ni;
          cl[c * 4 + 3] = nj;
          break;
        }
      }
      if (c === nc) {
        if (nc === CLUSTERS) {
          // (more clusters in a frame than are kept: it waits for the next frame)
          this.waiting[keep++] = t;
          continue;
        }
        cl[nc * 4] = ti;
        cl[nc * 4 + 1] = tj;
        cl[nc * 4 + 2] = 1;
        cl[nc * 4 + 3] = 1;
        this.size[nc] = 0;
        nc++;
      }
      this.size[c]++;
      this.members[nm] = t;
      this.memberOf[nm] = c;
      nm++;
    }
    this.nPending = 0;
    const ecx = u / DU;
    const ecy = (v + V_MAX) / DV;
    for (let c = 0; c < nc; c++) {
      let ti = cl[c * 4];
      let tj = cl[c * 4 + 1];
      let ni = cl[c * 4 + 2];
      let nj = cl[c * 4 + 3];
      let slot = this.free(FEEDBACK_CAPS.sheens - ROLL_KEEP);
      this.started[c] = 1;
      if (slot) this.fired.merged += this.size[c] - 1;
      else {
        // no slot: it joins the youngest wipe it fits with within the span, which starts over across both
        let best: Slot | null = null;
        let bi = 0;
        let bni = 0;
        let bj = 0;
        let bnj = 0;
        for (const s of this.slots) {
          if (s.kind !== SHEEN_RECT || (best && s.age >= best.age)) continue;
          const arc = arcUnion(s.ti, s.ni, ti, ni);
          const i0 = arc[0];
          const n0 = arc[1];
          const j0 = Math.min(s.tj, tj);
          const n1 = Math.max(s.tj + s.nj, tj + nj) - j0;
          if (n0 > span || n1 > span) continue;
          best = s;
          bi = i0;
          bni = n0;
          bj = j0;
          bnj = n1;
        }
        if (!best) {
          // it fits with none: it waits for a slot (never dropped, never wider than the span)
          this.started[c] = 0;
          this.fired.waited++;
          continue;
        }
        ti = bi;
        ni = bni;
        tj = bj;
        nj = bnj;
        slot = best;
        this.fired.merged += this.size[c];
      }
      slot.kind = SHEEN_RECT;
      slot.age = 0;
      slot.secs = FEEDBACK_TIMES.tileWipe;
      slot.ti = ti;
      slot.tj = tj;
      slot.ni = ni;
      slot.nj = nj;
      slot.strength = TILE_GLOSS;
      // it starts at the corner nearest the eye and runs away from it
      const mx = (ti + ni / 2) * 8;
      const my = (tj + nj / 2) * 8;
      const dx = wrapPi((ecx - mx) * DU);
      slot.corner = (dx > 0 ? 1 : 0) | (ecy > my ? 2 : 0);
    }
    // each tile is recorded once, as its wipe starts; the tiles of a cluster that found no slot wait
    for (let m = 0; m < nm; m++) {
      if (this.started[this.memberOf[m]] !== 0) {
        this.fired.rect++;
        saw('wipe');
      } else this.waiting[keep++] = this.members[m];
    }
    this.nWaiting = keep;
  }

  private upload(): void {
    const a = this.uSheen.value;
    const k = this.uSheenK.value;
    const calm = this.calm ? SHEEN_CALM : 1;
    let n = 0;
    for (const s of this.slots) {
      if (s.kind === 0) continue;
      const x = s.age / s.secs;
      if (s.kind === SHEEN_RECT) {
        a[n].set(s.ti * 8, s.tj * 8, s.ni * 8, s.nj * 8);
        k[n].set(SHEEN_RECT, x, s.strength * calm, s.corner);
      } else {
        const front = rollFront(s.r0, s.r1, x);
        a[n].set(s.cx, s.cy, front, rollBand(front));
        k[n].set(s.kind, x, s.strength * calm, s.zone);
      }
      n++;
    }
    this.uSheenN.value = n;
  }
}
