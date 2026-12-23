// Time of day follows progress, not the clock (docs/SPEC.md, "The world";
// src/content/daylight.ts). The stage is read from the share of the donut
// removed; when a step is crossed the light eases into the new stage over
// STAGE_EASE display seconds, and a shift that is loaded or begun starts in its
// stage at once. Nothing here touches three.js: the renderer copies `now` into
// its light uniforms (tests/rules/daylight.test.ts).

import { DAYLIGHT, type DaylightStage } from '../content/daylight.ts';
import { TOTAL_SPRINKLES } from '../sim/geom.ts';
import { MILESTONE_ORDER } from '../sim/stars.ts';
import type { Sim } from '../sim/state.ts';

/** Display seconds over which the light eases into a newly crossed stage. */
export const STAGE_EASE = 6;

/**
 * The share of the donut the time of day follows: the share at the last milestone reached (0 before the first),
 * so that the light shifts at a milestone's ceremony when a time-of-day step was crossed (the feedback table's
 * milestone row; job M6-21). The steps at 10% and 50% are milestones of their own; the one at 1% comes with the
 * first milestone past it (500,000 sprinkles, 1.6%).
 */
export function lightShare(sim: Sim): number {
  const m = sim.s.milestone;
  return m <= 0 ? 0 : MILESTONE_ORDER[Math.min(m, MILESTONE_ORDER.length) - 1].at / TOTAL_SPRINKLES;
}

/** One stage's light, ready for the shaders: linear RGB times strength, and the scalars. */
export interface Light {
  key: [number, number, number];
  fill: [number, number, number];
  sky: [number, number, number];
  fog: [number, number, number];
  /** The fog's own colour (no strength): what the screen is cleared to. */
  clear: [number, number, number];
  /** How thick the fog is (per metre). */
  fogDensity: number;
  /** The sun through the window onto the far side of the room (room.ts). */
  sun: [number, number, number];
  /** The street through the window, and the tint of the room's walls and booths. */
  window: [number, number, number];
  room: [number, number, number];
  neon: number;
  exposure: number;
}

/** sRGB channel (0..1) to linear: the same curve three.js uses for colours given as hex. */
function srgbToLinear(c: number): number {
  return c < 0.04045 ? c * 0.0773993808 : Math.pow(c * 0.9478672986 + 0.0521327014, 2.4);
}

/** '#RRGGBB' and a strength to linear RGB. */
export function hexLinear(hex: string, k = 1): [number, number, number] {
  const ch = (i: number): number => srgbToLinear(parseInt(hex.slice(i, i + 2), 16) / 255) * k;
  return [ch(1), ch(3), ch(5)];
}

function lightOf(d: DaylightStage): Light {
  return {
    key: hexLinear(...d.key),
    fill: hexLinear(...d.fill),
    sky: hexLinear(...d.sky),
    fog: hexLinear(...d.fog),
    clear: hexLinear(d.fog[0]),
    fogDensity: d.fogDensity,
    sun: hexLinear(...d.sun),
    window: hexLinear(d.window),
    room: hexLinear(d.room),
    neon: d.neon,
    exposure: d.exposure,
  };
}

/** Every stage's light, in the table's order. */
export const STAGE_LIGHT: readonly Light[] = DAYLIGHT.map(lightOf);

/** The stage (an index into DAYLIGHT) for a share of the donut removed, 0 to 1. */
export function stageAt(share: number): number {
  for (let i = 0; i < DAYLIGHT.length - 1; i++) if (share < DAYLIGHT[i].until) return i;
  return DAYLIGHT.length - 1;
}

/** A light with nothing in it yet, for mixLight to fill. */
export function blankLight(): Light {
  return { key: [0, 0, 0], fill: [0, 0, 0], sky: [0, 0, 0], fog: [0, 0, 0], clear: [0, 0, 0], fogDensity: 0, sun: [0, 0, 0], window: [0, 0, 0], room: [0, 0, 0], neon: 0, exposure: 1 };
}

const TRIPLES = ['key', 'fill', 'sky', 'fog', 'clear', 'sun', 'window', 'room'] as const;

/** The light w of the way from a to b, every part of it in proportion, into `out`. */
export function mixLight(a: Light, b: Light, w: number, out: Light): void {
  for (let n = 0; n < TRIPLES.length; n++) {
    const f = TRIPLES[n];
    for (let i = 0; i < 3; i++) out[f][i] = a[f][i] + (b[f][i] - a[f][i]) * w;
  }
  out.neon = a.neon + (b.neon - a.neon) * w;
  out.fogDensity = a.fogDensity + (b.fogDensity - a.fogDensity) * w;
  out.exposure = a.exposure + (b.exposure - a.exposure) * w;
}

/** The light the world is drawn in, following the share removed. */
export class DaylightClock {
  /** The stage shown, or being eased into. */
  stage = 0;
  /** What is drawn this frame. */
  readonly now: Light = blankLight();
  /** What the light eases from (the light it was in when the step was crossed); at rest nobody reads it. */
  readonly from: Light = blankLight();
  /** How far it has eased from there into `stage`'s own light: `now` is that far between the two. 1 at rest. */
  eased = 1;
  /** Counts up whenever an ease begins or the light is set at once: `from` and `to` are the same lights as long as it stays. */
  turn = 0;
  /** Progress of the ease into `stage`, 0 to 1. */
  private k = 1;

  constructor() {
    this.snap(0);
  }

  /** What the light eases into, or is. */
  get to(): Light {
    return STAGE_LIGHT[this.stage];
  }

  /** Start in the stage for this share at once (a shift loaded or begun). */
  snap(share: number): void {
    this.stage = stageAt(share);
    this.k = 1;
    this.eased = 1;
    this.turn++;
    mixLight(STAGE_LIGHT[this.stage], STAGE_LIGHT[this.stage], 0, this.now);
  }

  /**
   * Follow the share removed over dt display seconds; true when the light changed this frame, the frame that
   * finishes the ease included (so that the stage's own light is handed over), false once it is at rest.
   */
  update(share: number, dt: number): boolean {
    const want = stageAt(share);
    if (want !== this.stage) {
      // a step crossed: ease from whatever is drawn now
      mixLight(this.now, this.now, 0, this.from);
      this.stage = want;
      this.k = 0;
      this.turn++;
    }
    if (this.k >= 1) return false;
    this.k = Math.min(1, this.k + dt / STAGE_EASE);
    const to = STAGE_LIGHT[this.stage];
    // at the end of the ease the light is the stage's own, to the last bit
    this.eased = this.k >= 1 ? 1 : this.k * this.k * (3 - 2 * this.k);
    if (this.k >= 1) mixLight(to, to, 0, this.now);
    else mixLight(this.from, to, this.eased, this.now);
    return true;
  }
}
