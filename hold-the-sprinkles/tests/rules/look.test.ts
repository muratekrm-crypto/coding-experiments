// The look (docs/SPEC.md, "Look.", "Readable work" and "Palette"; M6-17): the light the glaze actually
// gets in each time of day, measured with the shader's own lighting (src/render/rig.ts, lightOn), and the
// colours that have to read against each other in every zone: on the tables, as the map shows them, and as
// lit, through the exposure and the tone curve as the screen shows them (src/render/tone.ts; M6-32).

import { describe, expect, it } from 'vitest';
import { DAYLIGHT } from '../../src/content/daylight.ts';
import { TOPPINGS } from '../../src/content/toppings.ts';
import { ZONES } from '../../src/content/zones.ts';
import { STAGE_LIGHT, hexLinear, type Light } from '../../src/render/daylight.ts';
import { GROUND_ALBEDO, lightOn } from '../../src/render/rig.ts';
import { toneMap } from '../../src/render/tone.ts';

const lum = (c: readonly number[]): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** CIE L*a*b* (D65) of a linear RGB colour. */
function lab(c: readonly number[]): [number, number, number] {
  const [r, g, b] = c;
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089;
  const f = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
const dE = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const labHex = (hex: string): [number, number, number] => lab(hexLinear(hex));

/** Where the player looks: the glaze facing up, and tilted 45 degrees four ways (the donut's curve, a slope). */
const UP: [number, number, number] = [0, 1, 0];
const S = Math.SQRT1_2;
const TILTED: [number, number, number][] = [
  [S, S, 0],
  [-S, S, 0],
  [0, S, S],
  [0, S, -S],
];
const onUp = (l: Light): number => lum(lightOn(l, UP));
const onTilted = (l: Light): number => TILTED.reduce((s, n) => s + lum(lightOn(l, n)), 0) / TILTED.length;

/** A step of the ease between two stages, as the clock blends them: every field in proportion. */
function blend(a: Light, b: Light, t: number): Light {
  const m3 = (x: readonly number[], y: readonly number[]): [number, number, number] => [0, 1, 2].map((i) => x[i] + (y[i] - x[i]) * t) as [number, number, number];
  return { ...a, key: m3(a.key, b.key), fill: m3(a.fill, b.fill), sky: m3(a.sky, b.sky), exposure: a.exposure + (b.exposure - a.exposure) * t };
}

/**
 * A colour as the screen shows it on glaze facing up in light `l`: lit by the rig's key, fill and room, then
 * exposed and tone-mapped. Left out: the neon and the glaze's inner scatter (put in, they move the lowest
 * contrast of each kind below by 0.7 ΔE at most), and the reflections, which depend on where the eye is.
 */
function litLab(hex: string, l: Light): [number, number, number] {
  const a = hexLinear(hex);
  const c = lightOn(l, UP);
  return lab(toneMap([a[0] * c[0], a[1] * c[1], a[2] * c[2]]));
}

describe('the light on the glaze', () => {
  it('stays at nine tenths of the morning\'s or more, facing up and tilted, in every stage and on the way between (D168)', () => {
    const up0 = onUp(STAGE_LIGHT[0]);
    const tilted0 = onTilted(STAGE_LIGHT[0]);
    for (let i = 1; i < STAGE_LIGHT.length; i++) {
      for (let k = 0; k <= 24; k++) {
        const l = blend(STAGE_LIGHT[i - 1], STAGE_LIGHT[i], k / 24);
        expect(onUp(l) / up0, `${DAYLIGHT[i].id} ${k}/24 up`).toBeGreaterThanOrEqual(0.9);
        expect(onTilted(l) / tilted0, `${DAYLIGHT[i].id} ${k}/24 tilted`).toBeGreaterThanOrEqual(0.9);
      }
    }
  });

  it('makes each time of day plainly different from the one before it: the window, and the light\'s colour or strength', () => {
    // the colour of the light on the glaze, brought to one brightness so that only its hue counts
    const hue = (l: Light): [number, number, number] => {
      const c = lightOn(l, UP);
      const y = lum(c);
      return lab(c.map((x) => (x / y) * 0.5));
    };
    for (let i = 1; i < DAYLIGHT.length; i++) {
      const a = STAGE_LIGHT[i - 1];
      const b = STAGE_LIGHT[i];
      const id = `${DAYLIGHT[i - 1].id} to ${DAYLIGHT[i].id}`;
      expect(dE(labHex(DAYLIGHT[i - 1].window), labHex(DAYLIGHT[i].window)), `${id} window`).toBeGreaterThanOrEqual(12);
      const hueStep = dE(hue(a), hue(b));
      const strengthStep = Math.abs(onUp(b) / onUp(a) - 1);
      expect(hueStep >= 3 || strengthStep >= 0.1, `${id}: hue ${hueStep.toFixed(1)}, strength ${strengthStep.toFixed(2)}`).toBe(true);
    }
    // review B, finding 8: morning and lunch were all but the same picture
    expect(Math.abs(onUp(STAGE_LIGHT[1]) / onUp(STAGE_LIGHT[0]) - 1)).toBeGreaterThanOrEqual(0.1);
  });

  it('lights the room with fog of its own density in each time of day, light enough to keep the far donut', () => {
    for (const d of DAYLIGHT) {
      expect(d.fogDensity, d.id).toBeGreaterThan(0);
      // at 100 m, more of the donut's own colour is left than fog laid over it
      expect(Math.exp(-d.fogDensity * 100), d.id).toBeGreaterThan(0.5);
    }
  });
});

describe('the palette', () => {
  it('uses the brief\'s starting values where they belong', () => {
    expect(ZONES[0].frosting).toBe('#FF9EC0');
    expect(TOPPINGS[0].variants.map((v) => v.color)).toEqual(['#E8364F', '#FF8A2B', '#FFD23F', '#3DBE6C', '#3D8BFF', '#9B5DE5']);
    const mint = hexLinear('#BFE3D0');
    for (let i = 0; i < 3; i++) expect(GROUND_ALBEDO[i]).toBeCloseTo(mint[i], 3);
  });

  it('gives every zone a frosting of its own', () => {
    for (const a of ZONES) {
      for (const b of ZONES) {
        if (b.id <= a.id) continue;
        expect(dE(labHex(a.frosting), labHex(b.frosting)), `zones ${a.id} and ${b.id}`).toBeGreaterThanOrEqual(20);
      }
    }
  });

  it('lets every kind of piece in every zone stand out from its frosting, and the cleaned glaze from the covered, on the tables', () => {
    for (const z of ZONES) {
      const f = labHex(z.frosting);
      const d = TOPPINGS[z.topping].variants.map((v) => dE(labHex(v.color), f));
      for (const [i, v] of TOPPINGS[z.topping].variants.entries()) expect(d[i], `zone ${z.id} ${v.key}`).toBeGreaterThanOrEqual(20);
      expect(d.reduce((s, x) => s + x, 0) / d.length, `zone ${z.id} mean`).toBeGreaterThanOrEqual(30);
      // the cleaned glaze's sheen is its own shade (the map shows cleaned tiles in it, too)
      expect(dE(labHex(z.glazeTint), f), `zone ${z.id} glaze tint`).toBeGreaterThanOrEqual(10);
    }
  });

  it('lets them stand out as lit too, by the same margins: in every time of day and on the way between, after the exposure and the tone curve', () => {
    // The light takes some of the contrast away, golden hour's amber and the tone curve's shoulder most
    // (zone 1's orange jimmies go from 68 to 31 on its pink). What is seen is what has to stand out, so the
    // margins are the tables' own (D276: at 13 the raw almond all but vanished on zone 7's cream).
    for (let i = 0; i < STAGE_LIGHT.length; i++) {
      for (let k = i === 0 ? 24 : 1; k <= 24; k++) {
        const l = i === 0 ? STAGE_LIGHT[0] : blend(STAGE_LIGHT[i - 1], STAGE_LIGHT[i], k / 24);
        const when = k === 24 ? DAYLIGHT[i].id : `${DAYLIGHT[i - 1].id} to ${DAYLIGHT[i].id}, ${k}/24`;
        for (const z of ZONES) {
          const f = litLab(z.frosting, l);
          const kinds = TOPPINGS[z.topping].variants;
          const d = kinds.map((v) => dE(litLab(v.color, l), f));
          for (const [j, v] of kinds.entries()) expect(d[j], `${when}: zone ${z.id} ${v.key}`).toBeGreaterThanOrEqual(20);
          expect(d.reduce((s, x) => s + x, 0) / d.length, `${when}: zone ${z.id} mean`).toBeGreaterThanOrEqual(30);
          expect(dE(litLab(z.glazeTint, l), f), `${when}: zone ${z.id} glaze tint`).toBeGreaterThanOrEqual(10);
        }
      }
    }
  });
});
