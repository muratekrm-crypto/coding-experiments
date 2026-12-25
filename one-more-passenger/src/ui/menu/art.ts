import { Texture, type TextureSource } from 'pixi.js';
import { arc, ell, Painter, pathOf, PicAtlas, poly, put, toned, type Pic, type Pts } from '../../render/ink.ts';
import { css, INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../render/palette.ts';
import { W } from './words.ts';

/** Places on the visor, in its own units: x from its middle, y from its upper edge. */
export const V = {
  w: 1500, h: 806,
  radio: { x: -392, y: 176, w: 784, h: 264 },
  dial: { x: -176, y: 200, w: 352, h: 176 },
  knob: 70, small: 46,
  music: { x: -286, y: 288 }, effects: { x: 286, y: 288 },
  plate: { x: -392, y: 466, w: 784, h: 246 },
  shake: { x: -302, y: 588 },
  switches: [-190, -74, 42, 164, 294], lever: 586,
  photo: { x: -566, y: 232, w: 292, h: 306 },
  ticket: { x: -566, y: 588, w: 300, h: 250 },
  card: { x: 570, y: 152, w: 290, h: 164 },
  envelope: { x: 570, y: 366, w: 290, h: 164 },
  licence: { x: 570, y: 612, w: 292, h: 204 },
  /** Hangs from the visor when there is another bus in the drawer. */
  tag: { x: -412, y: 902, w: 296, h: 116 },
  /** And on the other side, once the story has ended: the way into the night. */
  moon: { x: 412, y: 902, w: 306, h: 116 },
  sign: { x: 0, y: 916, w: 470, h: 116 },
  /** A note under the title: how the game works. */
  how: { x: 311, y: 90, w: 226, h: 58 },
} as const;
/** The paper that comes out for the saves: its middle is the origin. */
export const SHEET = { w: 960, h: 600 } as const;

const VINYL = TURQUOISE;
const DEEP = mix(TURQUOISE, INK, 0.42);
const NIGHT = mix(INK, TURQUOISE, 0.14);
export const CHROME = mix(PAPER, TURQUOISE, 0.16);
const WOOD = mix(SUNFLOWER, TOMATO, 0.55);
const text = 'Tabela Text';

export interface MenuArt {
  source: TextureSource;
  texture: Texture;
  pic: Record<string, Pic>;
}

/** A rectangle with round corners that stays calm along long sides. */
export function slab(x: number, y: number, w: number, h: number, r: number): number[] {
  const out: number[] = [];
  // Points as close along the sides as in the corners: else the curve runs past the corner.
  const gap = Math.max(5, r * 0.42);
  for (const [cx, cy, a, side] of [[x + w - r, y + r, -90, h], [x + w - r, y + h - r, 0, w], [x + r, y + h - r, 90, h], [x + r, y + r, 180, w]] as const) {
    let q = 0;
    for (let i = 0; i <= 4; i++) {
      q = ((a + i * 22.5) * Math.PI) / 180;
      out.push(cx + Math.cos(q) * r, cy + Math.sin(q) * r);
    }
    const long = side - r * 2;
    const n = Math.round(long / gap);
    for (let i = 1; i < n; i++) out.push(cx + Math.cos(q) * r - Math.sin(q) * ((long * i) / n), cy + Math.sin(q) * r + Math.cos(q) * ((long * i) / n));
  }
  return out;
}

const inside = (p: Painter, shape: Pts, draw: () => void): void => {
  p.g.save();
  p.g.clip(pathOf(shape));
  draw();
  p.g.restore();
};
/** Stitches along a line. */
const stitches = (p: Painter, pts: Pts, color: number, w = 3.4, dash = 13, gap = 9, closed = true): void => {
  p.g.save();
  p.g.strokeStyle = css(color);
  p.g.lineWidth = w;
  p.g.lineCap = 'round';
  p.g.setLineDash([dash, gap]);
  p.g.stroke(pathOf(pts, closed));
  p.g.restore();
};
const screw = (p: Painter, x: number, y: number, a: number): void => {
  p.solid(ell(x, y, 8), CHROME, 3.6, { shade: 0.4, slip: 0.2 }).line([x - Math.cos(a) * 5, y - Math.sin(a) * 5, x + Math.cos(a) * 5, y + Math.sin(a) * 5], 2.6, { ends: [1, 1] });
};

export function paintMenu(): MenuArt {
  const at = new PicAtlas<string>();
  visor(at);
  controls(at);
  papers(at);
  const canvas = at.print(2048, 1);
  const texture = Texture.from(canvas);
  texture.source.autoGenerateMipmaps = true;
  return { source: texture.source, texture, pic: at.pics };
}

function visor(at: PicAtlas<string>): void {
  const { w, h } = V;
  const half = w / 2;
  at.add('visor', [-half - 24, -24, half + 26, h + 24], (p) => {
    const s = slab(-half, 0, w, h, 88);
    p.fill(s, VINYL);
    // Quilted, as every good cab is.
    inside(p, s, () => {
      const step = 92;
      const seam = mix(VINYL, INK, 0.34);
      // Plain strokes: a brush along so many lines would take seconds.
      const { g } = p;
      g.save();
      g.lineWidth = 3.8;
      for (const [dy, color] of [[4, mix(VINYL, PAPER, 0.16)], [0, seam]] as const) {
        g.strokeStyle = css(color);
        g.beginPath();
        for (let i = -14; i < 24; i++) for (const k of [-1, 1]) {
          const x = i * step;
          g.moveTo(x + k * 460, -40 + dy);
          g.quadraticCurveTo(x + 5, h / 2 + dy, x - k * 460, h + 40 + dy);
        }
        g.stroke();
      }
      g.restore();
      p.tone(s, toned(VINYL), (x, y) => 0.5 * Math.max(0, (y - h * 0.55) / (h * 0.5)) + 0.45 * Math.max(0, (x - half * 0.72) / (half * 0.35)));
      p.flecks(-half, 0, w, h, 0.5);
    });
    const hem = slab(-half + 20, 20, w - 40, h - 38, 72);
    p.line(hem, 13, { closed: true, press: 0, color: mix(VINYL, INK, 0.28) });
    stitches(p, hem, PAPER);
    p.line(s, 11, { closed: true });
    radio(p);
    plate(p);
  }, 1.2);
  // The lining of the roof over it, one repeat of 160.
  at.add('lining', [0, -30, 160, 58], (p) => {
    p.g.fillStyle = css(TOMATO);
    p.g.fillRect(-2, -30, 164, 52);
    p.tone(poly(-10, -40, 170, -40, 170, 22, -10, 22), toned(TOMATO), (_x, y) => 0.6 * Math.max(0, (6 - y) / 40), { slip: 0 });
    for (let i = 0; i < 8; i++) p.line([i * 20 + 10, 20, i * 20 + 9, 42], 11, { ends: [1, 0.8] }).line([i * 20 + 10, 20, i * 20 + 9, 41], 4.6, { ends: [1, 0.8], color: SUNFLOWER });
    p.line([-20, 18, 80, 18, 180, 18], 17, { ends: [1, 1], uneven: 0 }).line([-20, 18, 80, 18, 180, 18], 7, { ends: [1, 1], uneven: 0, color: SUNFLOWER });
  });
  // The strap that holds the papers.
  at.add('strap', [-172, -26, 172, 30], (p) => {
    p.line([-160, -2, 0, 2, 160, -2], 46, { ends: [1, 1] }).line([-157, -2, 0, 2, 157, -2], 35, { ends: [1, 1], color: DEEP });
    for (const x of [-160, 160]) screw(p, x, -2, x);
  }, 1.2);
  at.add('hinge', [-46, -70, 46, 44], (p) => {
    p.line([0, -90, 0, 0], 30, { ends: [1, 1] }).line([0, -90, 0, 0], 16, { ends: [1, 1], color: CHROME });
    p.solid(slab(-34, -16, 68, 42, 12), CHROME, 6.5, { shade: 0.5 });
    screw(p, -16, 5, 0.6);
    screw(p, 16, 5, 2.2);
  });
}

function radio(p: Painter): void {
  const { x, y, w, h } = V.radio;
  const body = slab(x, y, w, h, 40);
  p.blot(put(body, 5, 9), mix(VINYL, INK, 0.5));
  p.solid(body, SUNFLOWER, 9, { shade: 0.5 });
  p.line(slab(x + 15, y + 15, w - 30, h - 30, 28), 4, { closed: true, press: 0, color: mix(SUNFLOWER, TOMATO, 0.5) });
  for (const [sx, a] of [[x + 34, 0.4], [x + w - 34, 2]] as const) screw(p, sx, y + 34, a);
  // The dial.
  const d = V.dial;
  p.solid(slab(d.x - 14, d.y - 12, d.w + 28, d.h + 26, 26), CHROME, 6.5, { shade: 0.5 });
  const glass = slab(d.x, d.y, d.w, d.h, 16);
  p.fill(glass, mix(PAPER, SUNFLOWER, 0.3), { slip: 0 }).tone(glass, SUNFLOWER, (px, py) => 0.75 * Math.min(1, Math.hypot(px / 200, (py - d.y - d.h / 2) / 110) ** 3), { slip: 0 }).line(glass, 6, { closed: true });
  for (let i = 0; i < 9; i++) p.line([-128 + i * 32, y + h - 30, -128 + i * 32 + 18, y + h - 30], 9, { ends: [1, 1] });
  // Ticks round the knobs.
  for (const k of [V.music, V.effects]) for (let i = 0; i <= 10; i++) tick(p, k, V.knob, i / 10);
}
/** Where the pointer of a knob stands, in radians, 0 = up. */
export const turnOf = (v: number): number => (v - 0.5) * 4.7;
function tick(p: Painter, k: { x: number; y: number }, r: number, v: number): void {
  const a = turnOf(v) - Math.PI / 2;
  p.line([k.x + Math.cos(a) * (r + 13), k.y + Math.sin(a) * (r + 13), k.x + Math.cos(a) * (r + 23), k.y + Math.sin(a) * (r + 23)], 5, { ends: [1, 1] });
}

function plate(p: Painter): void {
  const { x, y, w, h } = V.plate;
  const s = slab(x, y, w, h, 30);
  p.blot(put(s, 5, 9), mix(VINYL, INK, 0.5));
  p.solid(s, mix(TOMATO, PINK, 0.12), 8, { shade: 0.55 });
  stitches(p, slab(x + 15, y + 15, w - 30, h - 30, 18), PAPER, 3, 10, 9);
  for (let i = 0; i <= 10; i++) tick(p, V.shake, V.small, i / 10);
  p.line([-226, y + 40, -226, y + h - 40], 3.6, { color: mix(TOMATO, INK, 0.45) });
  for (const sx of V.switches) {
    p.solid(slab(sx - 30, V.lever - 50, 60, 100, 26), CHROME, 6, { shade: 0.55 });
    p.blot(slab(sx - 12, V.lever - 32, 24, 64, 12));
  }
}

function controls(at: PicAtlas<string>): void {
  for (const [name, r, color] of [['knob', V.knob, INK], ['knobS', V.small, INK]] as const) {
    // The skirt stays, with the shade; the ridges turn; the cap and its light stay.
    at.add(`${name}Skirt`, [-r - 14, -r - 12, r + 16, r + 20], (p) => {
      p.blot(ell(5, 9, r + 2), mix(TOMATO, INK, 0.62)).solid(ell(0, 0, r), CHROME, 7, { shade: 0.7 });
    });
    at.add(`${name}Ridge`, [-r, -r, r, r], (p) => {
      const s: number[] = [];
      const n = 18;
      for (let i = 0; i < n * 2; i++) {
        const a = (i / (n * 2)) * Math.PI * 2;
        const q = r - (i % 2 ? 16 : 9);
        s.push(Math.sin(a) * q, -Math.cos(a) * q);
      }
      p.blot(s, color);
    });
    at.add(`${name}Cap`, [-r, -r, r, r], (p) => {
      const q = r * 0.62;
      p.fill(ell(0, 0, q), NIGHT, { slip: 0 }).tone(ell(0, 0, q), mix(INK, PINK, 0.4), (x, y) => 0.5 * Math.max(0, (-x - y) / q), { slip: 0, pitch: 6 }).line(ell(0, 0, q), 3.4, { closed: true, press: 0, color: mix(INK, PINK, 0.45) });
      p.line(arc(0, 0, q * 0.74, q * 0.74, -2.7, -1.9, 5), 5, { color: PAPER, ends: [0.2, 0.2] });
    });
    at.add(`${name}Mark`, [-12, -r, 12, 4], (p) => void p.line([0, -r + 13, 0, -r * 0.34], 12, { ends: [1, 1] }).line([0, -r + 14, 0, -r * 0.36], 7, { ends: [1, 1], color: SUNFLOWER }));
  }
  at.add('ball', [-24, -24, 26, 26], (p) => void p.solid(ell(0, 0, 17), SUNFLOWER, 5.6, { shade: 0.6, slip: 0.4 }).line(arc(0, 0, 10, 10, -2.8, -1.8, 4), 4, { color: PAPER, ends: [0.3, 0.3] }), 1.2);
  at.add('lampOn', [-34, -34, 34, 34], (p) => {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      p.line([Math.cos(a) * 20, Math.sin(a) * 20, Math.cos(a) * 29, Math.sin(a) * 29], 5, { color: SUNFLOWER, ends: [1, 0.3] });
    }
    p.solid(ell(0, 0, 13), SUNFLOWER, 5, { shade: 0, slip: 0 }).line(arc(0, 0, 6, 6, -2.8, -1.4, 4), 4, { color: PAPER, ends: [0.4, 0.4] });
  }, 1.2);
  at.add('lampOff', [-34, -34, 34, 34], (p) => void p.solid(ell(0, 0, 13), mix(TOMATO, INK, 0.62), 5, { shade: 0, slip: 0 }).line(arc(0, 0, 6, 6, -2.8, -1.8, 4), 3, { color: mix(TOMATO, PAPER, 0.4), ends: [0.4, 0.4] }), 1.2);
  // The sign to drive on, hung on two chains.
  const g = V.sign;
  for (const [name, color] of [['sign', TOMATO], ['signHot', mix(TOMATO, SUNFLOWER, 0.24)]] as const) at.add(name, [-g.w / 2 - 14, -g.h / 2 - 14, g.w / 2 + 18, g.h / 2 + 20], (p) => {
    const [a, b] = [g.w / 2, g.h / 2];
    const s = [-a + 20, -b + 3, 0, -b, a - 20, -b + 3, a, -b + 3, a, -b + 3, a - 3, 0, a, b - 3, a, b - 3, 0, b, -a, b - 3, -a, b - 3, -a + 3, 0, -a, -b + 3, -a, -b + 3];
    p.blot(put(s, 6, 9), mix(INK, TURQUOISE, 0.1)).solid(s, color, 9, { shade: 0.6 });
    p.line(poly(-a + 16, -b + 17, a - 16, -b + 17, a - 16, b - 17, -a + 16, b - 17), 4, { closed: true, press: 0, color: SUNFLOWER });
    p.text(W.resume, 0, 26, 76, PAPER, { outline: 5, shadow: 5 });
    for (const k of [-1, 1]) p.line([k * 178, -2, k * 196, -2], 9, { color: SUNFLOWER, ends: [0.6, 0.6] }).solid(ell(k * (a - 34), -b + 15, 6), CHROME, 4, { shade: 0, slip: 0 });
    p.flecks(-a, -b, g.w, g.h, 0.8);
  }, 1.15);
  const q = V.tag;
  at.add('tag', [-q.w / 2 - 12, -q.h / 2 - 40, q.w / 2 + 14, q.h / 2 + 16], (p) => {
    const [a, b] = [q.w / 2, q.h / 2];
    const s = [-a + 34, -b, -a + 34, -b, a, -b + 3, a, -b + 3, a - 2, b, a - 2, b, -a + 34, b - 2, -a + 34, b - 2, -a, b - 32, -a, b - 32, -a + 1, -b + 32, -a + 1, -b + 32];
    p.blot(put(s, 5, 8), mix(INK, TURQUOISE, 0.1)).solid(s, mix(SUNFLOWER, PAPER, 0.4), 7, { shade: 0.45 });
    p.solid(ell(-a + 26, 0, 11), TOMATO, 4.6, { shade: 0, slip: 0 }).blot(ell(-a + 26, 0, 5));
    p.line([-a + 26, 0, -a + 30, -b, -a + 58, -b - 34], 5, { ends: [1, 1] });
  }, 1.15);
  const n = V.how;
  for (const [name, color] of [['how', PAPER], ['howHot', SUNFLOWER]] as const) at.add(name, [-n.w / 2 - 10, -n.h / 2 - 10, n.w / 2 + 14, n.h / 2 + 16], (p) => {
    const [a, b] = [n.w / 2, n.h / 2];
    p.blot(put(slab(-a, -b, n.w, n.h, 16), 4, 7), mix(INK, TURQUOISE, 0.1)).solid(slab(-a, -b, n.w, n.h, 16), color, 6, { shade: 0 });
    p.solid(ell(-a + 27, 0, 16), TOMATO, 4, { shade: 0, slip: 0 }).text('?', -a + 27, 9.5, 27, PAPER);
  }, 1.15);
  const m = V.moon;
  for (const [name, color] of [['moon', NIGHT], ['moonHot', mix(NIGHT, TURQUOISE, 0.3)]] as const) at.add(name, [-m.w / 2 - 12, -m.h / 2 - 40, m.w / 2 + 14, m.h / 2 + 16], (p) => {
    const [a, b] = [m.w / 2, m.h / 2];
    p.line([-a + 34, -b + 6, -a + 26, -b - 34], 5, { ends: [1, 1] }).line([a - 34, -b + 6, a - 26, -b - 34], 5, { ends: [1, 1] });
    p.blot(put(slab(-a, -b, m.w, m.h, 20), 5, 8), mix(INK, TURQUOISE, 0.1)).solid(slab(-a, -b, m.w, m.h, 20), color, 7, { shade: 0.5 });
    p.line(slab(-a + 11, -b + 11, m.w - 22, m.h - 22, 12), 3.4, { closed: true, press: 0, color: SUNFLOWER });
    // A crescent with one eye shut.
    p.solid([...arc(-a + 58, 0, 32, 32, 0.75, Math.PI * 2 - 0.75, 18), ...arc(-a + 58 + 13.4, 0, 23.7, 23.7, Math.PI * 2 - 1.12, 1.12, 14)], SUNFLOWER, 5, { shade: 0.4, slip: 0.6 });
    p.line([-a + 32, 0, -a + 38, 3, -a + 44, 0], 4, { ends: [1, 1] });
    for (const [x, y, r] of [[-a + 74, -16, 5], [-a + 84, 6, 4], [-a + 72, 20, 3.4]] as const) p.fill(poly(x, y - r * 1.6, x + r * 0.4, y - r * 0.4, x + r * 1.6, y, x + r * 0.4, y + r * 0.4, x, y + r * 1.6, x - r * 0.4, y + r * 0.4, x - r * 1.6, y, x - r * 0.4, y - r * 0.4), PAPER);
  }, 1.15);
  at.add('link', [-12, -18, 12, 18], (p) => void p.line(ell(0, 0, 6.5, 12), 9, { closed: true, press: 0 }).line(ell(0, 0, 6.5, 12), 3.6, { closed: true, press: 0, color: CHROME }));
  at.add('esc', [-40, -26, 42, 30], (p) => void p.solid(slab(-31, -18, 62, 38, 9), PAPER, 5, { shade: 0.4, slip: 0.4 }).text('Esc', 0, 9.5, 26, INK, { font: text }), 1.2);
  // What hangs from the corners: a bead against envy, and a tassel under it.
  at.add('tassel', [-26, -6, 28, 104], (p) => {
    const s = [-9, 14, 9, 14, 17, 50, 20, 92, 20, 92, -20, 94, -20, 94, -17, 50];
    p.line([0, 0, 0, 12], 5, { ends: [1, 1] }).solid(s, TOMATO, 6, { shade: 0.6 });
    for (const x of [-9, 0, 9]) p.line([x * 0.6, 40, x, 88], 3, { ends: [0.4, 1] });
    p.line([-12, 28, 12, 28], 12, { ends: [1, 1] }).line([-11, 28, 11, 28], 5, { ends: [1, 1], color: SUNFLOWER });
  }, 1.1);
  at.add('bead', [-34, -10, 36, 66], (p) => {
    p.line([0, -8, 0, 8], 5, { ends: [1, 1] }).solid(ell(0, 32, 25), DEEP, 6.5, { shade: 0.5 }).fill(ell(0, 32, 16), PAPER, { slip: 0 }).fill(ell(0, 33, 10), TURQUOISE, { slip: 0 }).blot(ell(0, 33, 5)).line(arc(0, 32, 20, 20, -2.8, -2, 4), 3.6, { color: PAPER, ends: [0.3, 0.3] });
  }, 1.1);
  // The cat that nods on the radio: it shows how much the street may shake.
  at.add('catBody', [-56, -62, 60, 14], (p) => {
    const c = mix(SUNFLOWER, TOMATO, 0.38);
    p.line([38, -6, 54, -22, 46, -44], 17, { ends: [1, 0.7] }).line([38, -6, 54, -22, 46, -44], 8, { ends: [1, 0.7], color: c });
    p.solid([-36, 2, -34, -26, -18, -48, 0, -52, 18, -48, 34, -26, 36, 2, 36, 2, -36, 2], c, 6.5, { shade: 0.55 }).fill([-14, 0, -12, -26, 0, -34, 12, -26, 14, 0, 0, 2], PAPER, { slip: 0 });
    for (const x of [-20, 20]) p.solid(ell(x, 0, 13, 8), PAPER, 5, { shade: 0, slip: 0.2 });
  }, 1.1);
  at.add('catHead', [-58, -84, 60, 14], (p) => {
    const c = mix(SUNFLOWER, TOMATO, 0.38);
    const s = [-44, -30, -47, -56, -42, -78, -42, -78, -20, -62, 0, -65, 20, -62, 42, -78, 42, -78, 47, -56, 44, -30, 26, -4, 0, 2, -26, -4];
    p.solid(s, c, 7, { shade: 0.55 });
    for (const x of [-10, 0, 10]) p.line([x, -62, x * 0.8, -50], 5, { ends: [0.8, 0.3] });
    for (const k of [-1, 1]) {
      p.solid(ell(k * 18, -33, 12, 13), PAPER, 4, { shade: 0, slip: 0 }).blot(ell(k * 16, -31, 5));
      // Unimpressed.
      p.line([k * 5, -40, k * 18, -43, k * 32, -39], 8, { ends: [1, 1] });
      p.line([k * 34, -18, k * 55, -22], 2.6, { ends: [1, 0.3] }).line([k * 34, -12, k * 54, -10], 2.6, { ends: [1, 0.3] });
    }
    p.solid(ell(0, -19, 6, 4.5), PINK, 3, { shade: 0, slip: 0 }).line([-10, -8, -4, -10, 0, -14, 4, -10, 10, -8], 3.6, { ends: [0.4, 0.4] });
  }, 1.1);
}

/** The edge along which the licence tears. */
const RIP = [-4, -102, 8, -78, -10, -54, 6, -30, -8, -6, 9, 18, -7, 42, 7, 66, -5, 102];
const sharp = (p: Pts): number[] => poly(...p);

function papers(at: PicAtlas<string>): void {
  const card = (p: Painter, w: number, h: number, color: number): number[] => {
    const s = poly(-w / 2, -h / 2 + 2, w / 2, -h / 2, w / 2 - 1, h / 2, -w / 2 + 2, h / 2 - 2);
    p.blot(put(s, 6, 9), mix(TURQUOISE, INK, 0.5)).fill(s, color);
    return s;
  };
  // A postcard of the bus: the game to take away.
  at.add('card', [-162, -98, 168, 104], (p) => {
    const { w, h } = V.card;
    const s = card(p, w, h, PAPER);
    const sky = poly(-w / 2 + 14, -h / 2 + 14, w / 2 - 14, -h / 2 + 14, w / 2 - 14, 16, -w / 2 + 14, 16);
    p.fill(sky, SUNFLOWER, { slip: 0.5 }).tone(sky, mix(SUNFLOWER, TOMATO, 0.5), (_x, y) => 0.55 * Math.max(0, (y + 50) / 80), { slip: 0.5 });
    inside(p, sky, () => {
      p.fill(ell(84, -30, 24), PAPER, { slip: 0 }).fill([-150, 8, -90, -14, -20, 4, 60, -10, 150, 6, 150, 40, -150, 40], TURQUOISE, { slip: 0 });
      const bus = [-88, 10, -92, -20, -78, -42, -30, -50, 14, -44, 20, -26, 40, -24, 54, -4, 54, 10, 54, 10, -88, 10];
      p.solid(bus, TOMATO, 5, { shade: 0.4, slip: 0.4 }).solid([-80, -10, -76, -32, -40, -40, 6, -36, 10, -10, 10, -10], PAPER, 3.6, { shade: 0, slip: 0 });
      for (const [x, y] of [[-62, -20], [-44, -27], [-26, -19], [-8, -26], [-34, -14], [-56, -34], [-16, -34]] as const) p.solid(ell(x, y, 10), mix(PINK, PAPER, 0.35), 3, { shade: 0, slip: 0 }).blot(ell(x - 3, y, 1.8)).blot(ell(x + 3, y, 1.8));
      for (const x of [-62, 30]) p.blot(ell(x, 10, 13)).blot(ell(x, 10, 5), PAPER);
    });
    p.text(W.card, 0, 56, 25, INK, { font: text });
    p.line(sky, 3.6, { closed: true, press: 0 }).line(s, 6.5, { closed: true });
  }, 1.2);
  at.add('envelope', [-162, -98, 168, 104], (p) => {
    const { w, h } = V.envelope;
    const s = card(p, w, h, mix(PINK, PAPER, 0.3));
    p.tone(s, toned(PINK), (x, y) => 0.4 * Math.max(0, (y + x * 0.3) / 100));
    p.line([-w / 2 + 4, -h / 2 + 5, -w / 2 + 4, -h / 2 + 5, 0, 8, 0, 8, w / 2 - 4, -h / 2 + 5, w / 2 - 4, -h / 2 + 5], 5, { ends: [1, 1] });
    p.solid(ell(0, 2, 23, 22), TOMATO, 5.5, { shade: 0.5 }).fill([-11, 9, -12, -3, -8, -9, 3, -9, 10, -2, 12, 2, 12, 9, 12, 9], PAPER, { slip: 0 }).blot(ell(-5, 9, 4)).blot(ell(7, 9, 4));
    p.line(s, 6.5, { closed: true });
  }, 1.2);
  // The licence, already torn in two; whole, the halves lie edge to edge.
  const { w, h } = V.licence;
  const up = [...RIP];
  const down: number[] = [];
  for (let i = RIP.length - 2; i >= 0; i -= 2) down.push(RIP[i]!, RIP[i + 1]!);
  for (const [name, s] of [
    ['licence', poly(-w / 2, -h / 2 + 2, -8, -h / 2 + 1, 0, -h / 2 + 14, 8, -h / 2 + 1, w / 2, -h / 2, w / 2 - 1, h / 2, -w / 2 + 2, h / 2 - 2)],
    ['tearL', sharp([-w / 2, -h / 2 + 2, ...up, -w / 2 + 2, h / 2 - 2])],
    ['tearR', sharp([...down, w / 2, -h / 2, w / 2 - 1, h / 2])],
  ] as const) at.add(name, [-w / 2 - 14, -h / 2 - 12, w / 2 + 18, h / 2 + 18], (p) => {
    p.blot(put(s, 6, 9), mix(TURQUOISE, INK, 0.5)).fill(s, PAPER);
    inside(p, s, () => {
      const band = poly(-w / 2, -h / 2, w / 2, -h / 2, w / 2, -h / 2 + 46, -w / 2, -h / 2 + 46);
      p.fill(band, TOMATO, { slip: 0.6 }).tone(band, toned(TOMATO), (x) => 0.5 * Math.max(0, x / 150), { slip: 0.6 });
      p.text('LICENCE', 0, -h / 2 + 35, 34, PAPER);
      p.tone(poly(-w / 2, 40, w / 2, 40, w / 2, h / 2, -w / 2, h / 2), mix(PAPER, PINK, 0.8), (_x, y) => 0.6 * Math.max(0, (y - 30) / 90), { slip: 0 });
      p.text(W.over, 0, 6, 40, INK);
      p.text('Hold to tear up', 0, 40, 26, INK, { font: text });
      for (const [x0, x1] of [[-118, -30], [34, 116]] as const) p.line([x0, 72, (x0 + x1) / 2, 66, x1, 73], 3.4, { color: mix(PAPER, INK, 0.45), ends: [0.4, 0.3], uneven: 0.7 });
    });
    p.line(s, 5.5, { closed: true, press: 0.1 });
  }, 1.2);
  // The photo: what is behind the people, and what is in front of them.
  const f = V.photo;
  at.add('photoBack', [-f.w / 2 - 14, -f.h / 2 - 12, f.w / 2 + 18, f.h / 2 + 18], (p) => {
    card(p, f.w, f.h, PAPER);
    const v = poly(-f.w / 2 + 16, -f.h / 2 + 16, f.w / 2 - 16, -f.h / 2 + 16, f.w / 2 - 16, f.h / 2 - 66, -f.w / 2 + 16, f.h / 2 - 66);
    p.fill(v, mix(TURQUOISE, PAPER, 0.35), { slip: 0 });
    inside(p, v, () => {
      p.fill([-160, 40, -80, 10, 0, 34, 90, 4, 160, 30, 160, 120, -160, 120], mix(TURQUOISE, PAPER, 0.05), { slip: 0 }).fill(ell(94, -92, 30), SUNFLOWER, { slip: 0 }).tone(v, mix(TURQUOISE, INK, 0.2), (_x, y) => 0.5 * Math.max(0, -(y + 40) / 120), { slip: 0 });
    });
  }, 1.1);
  at.add('photoFrame', [-f.w / 2 - 34, -f.h / 2 - 34, f.w / 2 + 34, f.h / 2 + 18], (p) => {
    const v = poly(-f.w / 2 + 16, -f.h / 2 + 16, f.w / 2 - 16, -f.h / 2 + 16, f.w / 2 - 16, f.h / 2 - 66, -f.w / 2 + 16, f.h / 2 - 66);
    const s = poly(-f.w / 2, -f.h / 2 + 2, f.w / 2, -f.h / 2, f.w / 2 - 1, f.h / 2, -f.w / 2 + 2, f.h / 2 - 2);
    p.fill(s, PAPER);
    p.g.save();
    p.g.globalCompositeOperation = 'destination-out';
    p.g.fill(pathOf(v));
    p.g.restore();
    p.line(v, 4.4, { closed: true, press: 0 }).line(s, 6.5, { closed: true });
    p.text(W.photo, 5, f.h / 2 - 23, 26, INK, { font: text });
    // Tape.
    for (const [x, y, a] of [[-f.w / 2 + 14, -f.h / 2 + 8, -0.75], [f.w / 2 - 16, -f.h / 2 + 8, 0.7]] as const) p.solid(put(poly(-36, -13, 36, -13, 36, 13, -36, 13), x, y, a), mix(SUNFLOWER, PAPER, 0.35), 4, { shade: 0.3, slip: 0.3 });
  }, 1.1);
  const k = V.ticket;
  at.add('ticket', [-k.w / 2 - 14, -k.h / 2 - 12, k.w / 2 + 18, k.h / 2 + 18], (p) => {
    // Punched along both edges.
    const s: number[] = [];
    const n = 7;
    const [a, b] = [k.w / 2, k.h / 2];
    for (let i = 0; i < n; i++) {
      const y = -b + ((i + 0.5) * k.h) / n;
      s.push(a, y - 9, a, y - 9, a - 9, y, a, y + 9, a, y + 9);
    }
    s.push(a, b, a, b, -a, b, -a, b);
    for (let i = n - 1; i >= 0; i--) {
      const y = -b + ((i + 0.5) * k.h) / n;
      s.push(-a, y + 9, -a, y + 9, -a + 9, y, -a, y - 9, -a, y - 9);
    }
    s.push(-a, -b, -a, -b, a, -b, a, -b);
    p.blot(put(s, 6, 9), mix(TURQUOISE, INK, 0.5)).fill(s, mix(SUNFLOWER, PAPER, 0.5)).tone(s, SUNFLOWER, (x, y) => 0.6 * Math.max(0, (x + y) / 260));
    for (const y of [-42, 42]) p.line([-a + 24, y, 0, y + 1, a - 24, y], 3, { color: mix(SUNFLOWER, INK, 0.5), ends: [0.6, 0.6] });
    p.line(s, 6, { closed: true });
  }, 1.1);
  // The sheet for the texts of the saves.
  at.add('sheet', [-SHEET.w / 2 - 20, -SHEET.h / 2 - 20, SHEET.w / 2 + 26, SHEET.h / 2 + 30], (p) => {
    const [a, b] = [SHEET.w / 2, SHEET.h / 2];
    const s = [-a, -b + 4, -a, -b + 4, 0, -b - 2, a, -b, a, -b, a + 3, 0, a - 2, b, a - 2, b, 0, b + 3, -a + 4, b - 2, -a + 4, b - 2, -a - 2, 0];
    p.blot(put(s, 9, 14), INK).fill(s, PAPER).tone(s, mix(PAPER, PINK, 0.7), (x, y) => 0.5 * Math.max(0, (y - 150) / 200) + 0.3 * Math.max(0, (x - 380) / 120));
    const band = poly(-a + 16, -b + 18, a - 16, -b + 16, a - 16, -b + 122, -a + 16, -b + 124);
    p.fill(band, SUNFLOWER, { slip: 0.6 }).tone(band, mix(SUNFLOWER, TOMATO, 0.5), (x) => 0.5 * Math.max(0, x / a), { slip: 0.6 });
    p.line([-a + 18, -b + 124, 0, -b + 122, a - 18, -b + 122], 5, { ends: [0.8, 0.8] }).line(s, 9, { closed: true }).flecks(-a, -b, SHEET.w, SHEET.h, 0.5, mix(PAPER, SUNFLOWER, 0.4));
  }, 1);
  for (const [name, color] of [['btnGo', TOMATO], ['btnNo', PAPER], ['btnGoHot', mix(TOMATO, SUNFLOWER, 0.24)], ['btnNoHot', mix(PAPER, SUNFLOWER, 0.45)]] as const) at.add(name, [-150, -52, 154, 58], (p) => {
    const s = slab(-136, -38, 272, 76, 20);
    p.blot(put(s, 5, 8), mix(INK, WOOD, 0.1)).solid(s, color, 7, { shade: name.startsWith('btnGo') ? 0.5 : 0.35 });
  }, 1.1);
}
