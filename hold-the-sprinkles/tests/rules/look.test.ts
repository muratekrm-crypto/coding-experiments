// The look (docs/SPEC.md, "Look.", "Readable work" and "Palette"; M6-17): the light the glaze actually
// gets in each time of day, measured with the shader's own lighting (src/render/rig.ts, lightOn), and the
// colours that have to read against each other in every zone: on the tables, as the map shows them, and as
// lit, through the exposure and the tone curve as the screen shows them (src/render/tone.ts; M6-32); and the
// colour-blind palette and its patterns, as lit and as seen with each common kind of colour blindness (M6-13).
// Where the frosting blends from one zone's colour to the next (src/render/zoneblend.ts; M6-7), the same
// margins hold wherever a piece can lie on the blend: up to its zone's blendCap each way.
// Everything about colours holds for each plate (src/content/plates.ts), the donut's and the bagel's, by the same margins.

import { describe, expect, it } from 'vitest';
import { DAYLIGHT } from '../../src/content/daylight.ts';
import { PLATES, PLATE_DONUT, type PlateDef } from '../../src/content/plates.ts';
import { TOPPINGS } from '../../src/content/toppings.ts';
import { ZONES, type ZoneDef } from '../../src/content/zones.ts';
import { STAGE_LIGHT, blankLight, hexLinear, mixLight, type Light } from '../../src/render/daylight.ts';
import { PAINT } from '../../src/render/diner.ts';
import { lightOn } from '../../src/render/rig.ts';
import { MARK_K, MARK_K_HC, MARK_OF, markSides } from '../../src/render/marks.ts';
import { PATTERNS, patternCover, patternMark } from '../../src/render/pattern.ts';
import { toneMap } from '../../src/render/tone.ts';
import { blendFrosting, blendTint } from '../../src/render/zoneblend.ts';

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
  const out = blankLight();
  mixLight(a, b, t, out);
  return out;
}

/**
 * A colour as the screen shows it on glaze facing up in light `l`: lit by the rig's key, fill and room, then
 * exposed and tone-mapped. Left out: the neon and the glaze's inner scatter (put in, they move the lowest
 * contrast of each kind below by 0.7 ΔE at most), and the reflections, which depend on where the eye is.
 */
function litLab(hex: string, l: Light): [number, number, number] {
  return seenLab(hexLinear(hex), l, NORMAL);
}

/** Vision as a matrix on linear RGB: normal sight, and the dichromacies at full severity. */
type Vision = readonly (readonly [number, number, number])[];
const NORMAL: Vision = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
/**
 * Machado, Oliveira and Fernandes, "A Physiologically-based Model for Simulation of Color Vision Deficiency"
 * (IEEE TVCG 15(6), 2009), severity 1.0: protanopia, deuteranopia and tritanopia. Applied to the linear RGB
 * the screen shows (after the tone curve), clamped to the screen's range. The anomalous trichromacies, by far
 * the commoner, lie between normal sight and these.
 */
const VISIONS: Record<string, Vision> = {
  normal: NORMAL,
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

/** A linear colour on glaze facing up in light `l`, exposed and tone-mapped as litLab, then seen with `v`. */
function seenLab(a: readonly number[], l: Light, v: Vision): [number, number, number] {
  const c = lightOn(l, UP);
  const s = toneMap([a[0] * c[0], a[1] * c[1], a[2] * c[2]]);
  return lab(v.map((r) => Math.min(1, Math.max(0, r[0] * s[0] + r[1] * s[1] + r[2] * s[2]))));
}

/** Every time of day, and every 24th of each ease between two (as the as-lit test of the palette below). */
const LIGHTS: { when: string; l: Light }[] = [{ when: DAYLIGHT[0].id, l: STAGE_LIGHT[0] }];
for (let i = 1; i < STAGE_LIGHT.length; i++) {
  for (let k = 1; k <= 24; k++) LIGHTS.push({ when: k === 24 ? DAYLIGHT[i].id : `${DAYLIGHT[i - 1].id} to ${DAYLIGHT[i].id}, ${k}/24`, l: blend(STAGE_LIGHT[i - 1], STAGE_LIGHT[i], k / 24) });
}

/**
 * The frosting a zone's pieces can lie on where it blends toward a neighbour (zoneblend.ts): its own colour
 * mixed toward the zone before (`dir` -1) or after (+1), every hundredth of the way up to `cap`, as the shader
 * mixes it. Linear colours.
 */
function blendsUpTo(zones: readonly ZoneDef[], zone: number, dir: -1 | 1, cap: number): { t: number; frost: [number, number, number] }[] {
  const out: { t: number; frost: [number, number, number] }[] = [];
  for (let k = 1; k <= Math.round(cap * 100); k++) out.push({ t: k / 100, frost: blendFrosting(zone + (dir * k) / 100, zones) });
  return out;
}

/** The zones each zone blends toward, with its cap that way. */
const neighbours = (zones: readonly ZoneDef[]) =>
  zones.flatMap((z) =>
    ([
      [-1, z.blendCap[0]],
      [1, z.blendCap[1]],
    ] as const)
      .filter(([dir]) => z.id + dir >= 1 && z.id + dir <= zones.length)
      .map(([dir, cap]) => ({ z, dir: dir as -1 | 1, cap })),
  );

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

  it('lays haze of its own on the donut in each time of day, thin enough to keep the far side\'s colour: a quarter of the view at 400 m, no more', () => {
    for (const d of DAYLIGHT) {
      expect(d.fogDensity, d.id).toBeGreaterThan(0);
      // (400 m is across the hole: the far side went to milk when the haze took half the view and more there, M7-20)
      expect(1 - Math.exp(-d.fogDensity * 400), d.id).toBeLessThanOrEqual(0.25);
    }
  });
});

describe('the donut\'s palette', () => {
  it('uses the brief\'s starting values where they belong', () => {
    expect(ZONES[0].frosting).toBe('#FF9EC0');
    expect(TOPPINGS[0].variants.map((v) => v.color)).toEqual(['#E8364F', '#FF8A2B', '#FFD23F', '#3DBE6C', '#3D8BFF', '#9B5DE5']);
    // the diner's own (render/diner.ts): the counter's mint, the booths' teal, cherry, butter, chrome, the neon's aqua and pink
    expect([PAINT.counter, PAINT.booth, PAINT.cherry, PAINT.butter, PAINT.chrome, PAINT.aquaTube, PAINT.pinkTube]).toEqual(['#BFE3D0', '#1F7A78', '#D7263D', '#FFD25A', '#C9CED6', '#3FE0D0', '#FF4FA3']);
  });
});

describe.each(PLATES.map((p) => [p.id, p] as const))('the palette of the %s', (_, plate) => {
  const { zones: ZONES, toppings: TOPPINGS } = plate;
  const NEIGHBOURS = neighbours(ZONES);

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

  it('tells every zone\'s cleaned ground from every other\'s, as lit: 11 or more apart, and 14 from the next zone\'s', () => {
    let low = { d: 1e9, at: '' };
    for (const { when, l } of LIGHTS) {
      const seen = ZONES.map((z) => litLab(z.glazeTint, l));
      for (const [i, a] of seen.entries()) {
        for (const [j, b] of seen.entries()) {
          if (j <= i) continue;
          const d = dE(a, b);
          const at = `${when}: zones ${i + 1} and ${j + 1}`;
          expect(d, at).toBeGreaterThanOrEqual(j === i + 1 ? 14 : 11);
          if (d < low.d) low = { d, at };
        }
      }
    }
    console.log(`two cleaned grounds, nearest as lit: ${low.d.toFixed(1)} (${low.at})`);
  });

  it('lets every aim mark stand 12 or more from every frosting and from its cleaned glaze, in every time of day and on the way between, whichever way its rim is turned; more with the high-contrast reticle', () => {
    const shown = (c: readonly number[]): [number, number, number] => lab(toneMap([c[0], c[1], c[2]]).map((x) => Math.min(1, Math.max(0, x))));
    const least = Math.min(...Object.values(MARK_OF));
    for (const { when, l } of LIGHTS) {
      const light = lightOn(l, UP);
      for (const z of ZONES) {
        const under = [hexLinear(z.frosting), hexLinear(z.glazeTint), ...NEIGHBOURS.filter((n) => n.z === z).map((n) => blendFrosting(z.id + n.dir * n.cap, ZONES))];
        for (const [i, a] of under.entries()) {
          const lit = [a[0] * light[0], a[1] * light[1], a[2] * light[2]];
          const bare = shown(lit);
          for (const turned of [-1, 0, 1]) {
            // the better of its two sides: the dark one or the lit lip
            const far = (k: number): number => Math.max(...markSides(lit, k, turned).map((s) => dE(shown(s), bare)));
            const plain = far(least * MARK_K);
            expect(plain, `${when}: zone ${z.id}, ground ${i}, turned ${turned}`).toBeGreaterThanOrEqual(12);
            expect(far(least * MARK_K_HC), `${when}: zone ${z.id}, ground ${i}, high contrast`).toBeGreaterThan(plain + 2);
          }
        }
      }
    }
  });

  // Every piece lies on an unfinished tile of its zone, where the frosting blends toward a neighbour at most as far
  // as the zone's blendCap (finished tiles hold no pieces and blend all the way).
  it('lets every kind of piece stand out from the frosting where it blends toward the next zone, as far as the zone\'s cap, as lit, by the same margins', () => {
    let low = { d: 1e9, at: '' };
    let lowMean = { d: 1e9, at: '' };
    for (const { z, dir, cap } of NEIGHBOURS) {
      const kinds = TOPPINGS[z.topping].variants;
      for (const { t, frost } of blendsUpTo(ZONES, z.id, dir, cap)) {
        for (const { when, l } of LIGHTS) {
          const f = seenLab(frost, l, NORMAL);
          const d = kinds.map((v) => dE(litLab(v.color, l), f));
          const at = `${when}: zone ${z.id}, ${t.toFixed(2)} of the way to zone ${z.id + dir}`;
          for (const [j, v] of kinds.entries()) {
            expect(d[j], `${at}: ${v.key}`).toBeGreaterThanOrEqual(20);
            if (d[j] < low.d) low = { d: d[j], at: `${at}: ${v.key}` };
          }
          const mean = d.reduce((s, x) => s + x, 0) / d.length;
          expect(mean, `${at}: mean`).toBeGreaterThanOrEqual(30);
          if (mean < lowMean.d) lowMean = { d: mean, at };
        }
      }
    }
    console.log(`on the blends, lowest piece: ${low.d.toFixed(1)} (${low.at}); lowest mean: ${lowMean.d.toFixed(1)} (${lowMean.at})`);
  });

  it('keeps the cleaned glaze\'s tint its own shade all the way across every blend between two zones, on the tables and as lit', () => {
    let low = { d: 1e9, at: '' };
    for (let z = 1; z < ZONES.length; z++) {
      for (let k = 0; k <= 100; k++) {
        const zb = z + k / 100;
        const f = blendFrosting(zb, ZONES);
        const g = blendTint(zb, ZONES);
        expect(dE(lab(g), lab(f)), `zone ${zb.toFixed(2)} on the tables`).toBeGreaterThanOrEqual(10);
        for (const { when, l } of LIGHTS) {
          const d = dE(seenLab(g, l, NORMAL), seenLab(f, l, NORMAL));
          expect(d, `${when}: zone ${zb.toFixed(2)}`).toBeGreaterThanOrEqual(10);
          if (d < low.d) low = { d, at: `${when}: zone ${zb.toFixed(2)}` };
        }
      }
    }
    console.log(`the cleaned glaze's tint on the blends, lowest as lit: ${low.d.toFixed(1)} (${low.at})`);
  });

  it('blends each way from a zone as far as the largest step of 0.05 its pieces allow, so the caps soften all they can', () => {
    // a cap one step further fails a margin above (display colours or the colour-blind palette), or is the whole way
    for (const { z, dir, cap } of NEIGHBOURS) {
      if (cap >= 1) continue;
      const next = Math.round((cap + 0.05) * 100) / 100;
      const frost = blendFrosting(z.id + dir * next, ZONES);
      const kinds = TOPPINGS[z.topping].variants;
      const fails = LIGHTS.some(({ l }) => {
        const d = kinds.map((v) => dE(litLab(v.color, l), seenLab(frost, l, NORMAL)));
        if (Math.min(...d) < 20 || d.reduce((s, x) => s + x, 0) / d.length < 30) return true;
        return Object.values(VISIONS).some((vis) => {
          const f = seenLab(frost, l, vis);
          return kinds.some((v) => {
            const b = hexLinear(v.safeColor);
            if (dE(seenLab(b, l, vis), f) >= 20) return false;
            return patternCover(v.pattern) < 0.3 || dE(seenLab(patternMark(b), l, vis), f) < 20;
          });
        });
      });
      expect(fails, `zone ${z.id} toward zone ${z.id + dir}: ${next} would do`).toBe(true);
    }
  });
});

// The colour-blind palette (docs/SPEC.md, "Eyes": "Colour is never the only carrier of meaning. A colour-blind
// option gives every topping variant a safe palette and its own pattern"; M6-13, after D282's finding that
// zone 1's purple was 10.9 to 15.4 from its pink frosting as lit). Judged as the art test above judges the
// display colours: on glaze facing up, in every time of day and on the way between, exposed and tone-mapped;
// and then seen with normal sight and with each dichromacy (VISIONS). The margins are the art test's 20.
//
// How a pattern counts. A pattern is a mark of its own colour (patternMark: dark on a light piece, pale on a
// dark one) over a known share of the piece (patternCover). It counts only where it is seen: its mark 20 or
// more from the piece's own colour, in that light and that vision (checked for every pattern, needed or not).
//   - Against the frosting, a piece stands out by its colour (20 or more), or by its mark (20 or more) where
//     the mark covers a third of the piece or more (half, ends, stripes, side; a band is a third).
//   - Two pieces of a zone are told apart by their colours (20 or more), or by their patterns: different
//     ones, each seen (a plain piece against a patterned one counts, the plain one being its own pattern).
// With normal sight the colours alone tell every two pieces of a zone apart, as the display colours do.
describe.each(PLATES.map((p) => [p.id, p] as const))('the colour-blind palette of the %s, as lit and as seen with each kind of colour blindness', (_, plate: PlateDef) => {
  const { zones: ZONES, toppings: TOPPINGS } = plate;
  const NEIGHBOURS = neighbours(ZONES);
  const MARGIN = 20;
  const zones = ZONES.map((z) => {
    const kinds = TOPPINGS[z.topping].variants;
    return { z, kinds, base: kinds.map((v) => hexLinear(v.safeColor)), frost: hexLinear(z.frosting) };
  });

  it('shows every pattern: its mark stands 20 or more from the piece it is on', () => {
    let low = { d: 1e9, at: '' };
    for (const { z, kinds, base } of zones) {
      for (const [j, v] of kinds.entries()) {
        if (v.pattern === 0) continue;
        const mark = patternMark(base[j]);
        for (const [name, vis] of Object.entries(VISIONS)) {
          for (const { when, l } of LIGHTS) {
            const d = dE(seenLab(base[j], l, vis), seenLab(mark, l, vis));
            const at = `${when}, ${name}: zone ${z.id} ${v.key}'s ${PATTERNS[v.pattern].key}`;
            expect(d, at).toBeGreaterThanOrEqual(MARGIN);
            if (d < low.d) low = { d, at };
          }
        }
      }
    }
    console.log(`lowest mark against its piece: ${low.d.toFixed(1)} (${low.at})`);
  });

  it('lets every piece stand out from its frosting: by its colour, or by a mark over a third of it or more', () => {
    let low = { d: 1e9, at: '' };
    const byMark: string[] = [];
    for (const { z, kinds, base, frost } of zones) {
      for (const [j, v] of kinds.entries()) {
        const mark = patternMark(base[j]);
        const markCounts = patternCover(v.pattern) >= 0.3;
        for (const [name, vis] of Object.entries(VISIONS)) {
          for (const { when, l } of LIGHTS) {
            const f = seenLab(frost, l, vis);
            const d = dE(seenLab(base[j], l, vis), f);
            const at = `${when}, ${name}: zone ${z.id} ${v.key}`;
            if (d >= MARGIN) {
              if (d < low.d) low = { d, at };
              continue;
            }
            expect(markCounts, `${at}: ${d.toFixed(1)} by its colour, and its pattern (${PATTERNS[v.pattern].key}) covers too little`).toBe(true);
            expect(dE(seenLab(mark, l, vis), f), `${at}: by its mark`).toBeGreaterThanOrEqual(MARGIN);
            const who = `zone ${z.id} ${v.key} (${name})`;
            if (!byMark.includes(who)) byMark.push(who);
          }
        }
      }
    }
    console.log(`lowest piece against its frosting by colour: ${low.d.toFixed(1)} (${low.at}); by its mark where its colour falls short: ${byMark.join(', ') || 'none'}`);
  });

  it('lets every piece stand out from the frosting where it blends toward the next zone, as far as the zone\'s cap: by colour, or by its mark', () => {
    let low = { d: 1e9, at: '' };
    for (const { z, dir, cap } of NEIGHBOURS) {
      const kinds = TOPPINGS[z.topping].variants;
      const base = kinds.map((v) => hexLinear(v.safeColor));
      for (const { t, frost } of blendsUpTo(ZONES, z.id, dir, cap)) {
        for (const [name, vis] of Object.entries(VISIONS)) {
          for (const { when, l } of LIGHTS) {
            const f = seenLab(frost, l, vis);
            for (const [j, v] of kinds.entries()) {
              const d = dE(seenLab(base[j], l, vis), f);
              const at = `${when}, ${name}: zone ${z.id} ${v.key}, ${t.toFixed(2)} of the way to zone ${z.id + dir}`;
              if (d >= MARGIN) {
                if (d < low.d) low = { d, at };
                continue;
              }
              expect(patternCover(v.pattern) >= 0.3, `${at}: ${d.toFixed(1)} by its colour, and its pattern covers too little`).toBe(true);
              expect(dE(seenLab(patternMark(base[j]), l, vis), f), `${at}: by its mark`).toBeGreaterThanOrEqual(MARGIN);
            }
          }
        }
      }
    }
    console.log(`on the blends, lowest piece against the frosting by colour where its colour suffices: ${low.d.toFixed(1)} (${low.at})`);
  });

  it('tells the pieces of each zone apart: by colour, or by patterns of their own; by colour alone with normal sight', () => {
    const byPattern = new Set<string>();
    let low = { d: 1e9, at: '' };
    for (const { z, kinds, base } of zones) {
      for (const [name, vis] of Object.entries(VISIONS)) {
        for (const { when, l } of LIGHTS) {
          const seen = base.map((c) => seenLab(c, l, vis));
          for (let i = 0; i < kinds.length; i++) {
            for (let j = i + 1; j < kinds.length; j++) {
              const d = dE(seen[i], seen[j]);
              const at = `${when}, ${name}: zone ${z.id} ${kinds[i].key} and ${kinds[j].key}`;
              if (name === 'normal') expect(d, at).toBeGreaterThanOrEqual(MARGIN);
              if (d >= MARGIN) {
                if (d < low.d) low = { d, at };
                continue;
              }
              // their patterns: different, and each seen (the test above holds every mark to its piece)
              expect(kinds[i].pattern, at).not.toBe(kinds[j].pattern);
              byPattern.add(`zone ${z.id} ${kinds[i].key}/${kinds[j].key} (${name})`);
            }
          }
        }
      }
    }
    console.log(`lowest two pieces apart by colour: ${low.d.toFixed(1)} (${low.at}); by their patterns: ${[...byPattern].join(', ') || 'none'}`);
  });

  it.runIf(plate === PLATES[PLATE_DONUT])('fixes D282\'s finding: zone 1\'s purple stands 20 or more from the pink frosting by its colour alone', () => {
    const z = zones[0];
    const j = z.kinds.findIndex((v) => v.key === 'purple');
    for (const [name, vis] of Object.entries(VISIONS)) {
      for (const { when, l } of LIGHTS) expect(dE(seenLab(z.base[j], l, vis), seenLab(z.frost, l, vis)), `${when}, ${name}`).toBeGreaterThanOrEqual(MARGIN);
    }
  });
});
