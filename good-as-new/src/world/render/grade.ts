/**
 * From light to the colours of a screen: film curve and grade, worked out here once and handed to
 * the graphics card as a small table (32³). A new week or another look is a new table, not a shader.
 */
import { ClampToEdgeWrapping, Data3DTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat } from 'three';
import type { Rgb } from './palette.ts';

export interface ToneCurve {
  /** Steepness in the middle. */
  contrast: number;
  /** Where the straight part begins, as light and as display value. */
  middle: number;
  /** How long the straight part is before highlights start to roll off, 0..1. */
  straight: number;
  /** How gently darkness closes: 1 straight into black, 1.4 a soft film toe. */
  toe: number;
  /** 0 bends each colour channel on its own (paint goes pale in bright light), 1 keeps the hue. */
  keepHue: number;
  /** Light this many times white starts to bleach towards white, as film does. */
  bleachFrom: number;
}

export interface Grade {
  /** Added in the shadows, multiplied in the lights, both small. 0 and 1 are neutral. */
  shadows: Rgb;
  lights: Rgb;
  /** Below 1 opens the middle tones. */
  gamma: number;
  saturation: number;
}

export const GRADES = {
  neutral: { shadows: [0, 0, 0], lights: [1, 1, 1], gamma: 1, saturation: 1 },
  /** Week 1: amber air, shadows that lean to the blue-green of the tiles. */
  heat: { shadows: [-0.002, 0.004, 0.009], lights: [1.04, 1.0, 0.92], gamma: 0.97, saturation: 1.06 },
  /** Week 2: grey-blue, a little less of everything but the neon. */
  rain: { shadows: [-0.002, 0.003, 0.01], lights: [0.95, 0.99, 1.04], gamma: 1, saturation: 0.9 },
  /** Week 3: pale fog, warm things stand out. */
  cold: { shadows: [0.002, 0.004, 0.009], lights: [0.98, 1.0, 1.03], gamma: 0.96, saturation: 0.92 },
  /** Week 4: clean whites, blue shadows. */
  snow: { shadows: [-0.001, 0.003, 0.014], lights: [1.0, 1.0, 1.03], gamma: 0.94, saturation: 1.02 },
  evening: { shadows: [0.001, 0.002, 0.008], lights: [1.03, 0.99, 0.94], gamma: 1, saturation: 1.04 },
} as const satisfies Record<string, Grade>;

export const LUT_SIZE = 32;
/** The table covers light from 0 to this, on a scale that gives the dark most of the room. */
export const LUT_REACH = 24;
export const LUT_DETAIL = 100;

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const step01 = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** One channel of light to one channel of display light: toe, straight middle, shoulder. */
export function film(x: number, { contrast: a, middle: m, straight: l, toe: c }: ToneCurve): number {
  const l0 = ((1 - m) * l) / a;
  const s1 = m + a * l0;
  const c2 = a / (1 - s1);
  const dark = 1 - step01(0, m, x);
  const bright = x > m + l0 ? 1 : 0;
  const toe = m * (Math.max(x, 0) / m) ** c;
  const straight = m + a * (x - m);
  const shoulder = 1 - (1 - s1) * Math.exp(-c2 * (x - (m + l0)));
  return toe * dark + straight * (1 - dark - bright) + shoulder * bright;
}

/** Light to display light, still linear. */
export function develop(light: Rgb, curve: ToneCurve): Rgb {
  const [r, g, b] = light;
  const most = Math.max(r, g, b, 1e-6);
  const top = film(most, curve);
  const bleach = most > curve.bleachFrom ? 1 - Math.exp(-(most - curve.bleachFrom) / (curve.bleachFrom * 2.2)) : 0;
  const channel = (c: number) => mix(film(c, curve), mix((c / most) * top, top, bleach), curve.keepHue);
  return [channel(r), channel(g), channel(b)];
}

export function applyGrade(colour: Rgb, grade: Grade): Rgb {
  const grey = colour[0] * 0.2126 + colour[1] * 0.7152 + colour[2] * 0.0722;
  const channel = (i: 0 | 1 | 2) => {
    const saturated = grey + (colour[i] - grey) * grade.saturation;
    const lifted = saturated * grade.lights[i] + grade.shadows[i] * (1 - clamp01(grey)) ** 3;
    return clamp01(Math.max(0, lifted) ** grade.gamma);
  };
  return [channel(0), channel(1), channel(2)];
}

export function mixGrades(a: Grade, b: Grade, t: number): Grade {
  const three = (p: Rgb, q: Rgb): Rgb => [mix(p[0], q[0], t), mix(p[1], q[1], t), mix(p[2], q[2], t)];
  return {
    shadows: three(a.shadows, b.shadows), lights: three(a.lights, b.lights),
    gamma: mix(a.gamma, b.gamma, t), saturation: mix(a.saturation, b.saturation, t),
  };
}

const encode = (c: number): number => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const scale = Math.log2(LUT_REACH * LUT_DETAIL + 1);

/** The light behind a place 0..1 of the table; the shader does the opposite. */
export const lutLight = (t: number): number => (2 ** (t * scale) - 1) / LUT_DETAIL;
export const lutPlace = (light: number): number => clamp01(Math.log2(light * LUT_DETAIL + 1) / scale);

export class GradeTable {
  readonly texture: Data3DTexture;
  readonly #data = new Uint16Array(LUT_SIZE ** 3 * 4);

  constructor() {
    this.texture = new Data3DTexture(this.#data, LUT_SIZE, LUT_SIZE, LUT_SIZE);
    this.texture.format = RGBAFormat;
    this.texture.type = HalfFloatType;
    this.texture.minFilter = this.texture.magFilter = LinearFilter;
    this.texture.wrapS = this.texture.wrapT = this.texture.wrapR = ClampToEdgeWrapping;
  }

  set(curve: ToneCurve, grade: Grade): void {
    const lights = Array.from({ length: LUT_SIZE }, (_, i) => lutLight(i / (LUT_SIZE - 1)));
    const one = DataUtils.toHalfFloat(1);
    let at = 0;
    for (const b of lights) {
      for (const g of lights) {
        for (const r of lights) {
          for (const channel of applyGrade(develop([r, g, b], curve), grade)) {
            this.#data[at++] = DataUtils.toHalfFloat(encode(channel));
          }
          this.#data[at++] = one;
        }
      }
    }
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}
