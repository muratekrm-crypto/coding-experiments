import { away, type PicAtlas, toned } from '../../ink.ts';
import { Rng } from '../../../engine/rng.ts';
import { Hand, lumps, poly, quad, rrect, ell } from '../kit.ts';
import { HILL, HILL2, LIT, mix, PAPER, SKY, SUNFLOWER, TOMATO, TOWN, TOWN2 } from './colors.ts';

/** The city far away: silhouettes in one or two overprints, no ink. Origin of every picture: middle of its foot. */
export function paintCity(at: PicAtlas<string>): void {
  // Hills with houses stacked on them, as far as you can see.
  const hill = (name: string, w: number, h: number, seed: number, crest: (t: number) => number): void =>
    at.add(name, [-w / 2, -h, w / 2, 0], (p) => {
      const rng = new Rng(seed);
      const hand = new Hand(p, mix(HILL2, TOMATO, 0.16), 3, 0);
      const rows = 7;
      for (let r = 0; r < rows; r++) {
        let x = -w / 2 - 20;
        while (x < w / 2) {
          const bw = rng.range(38, 78);
          const t = (x + bw / 2) / w + 0.5;
          const crown = h * Math.max(0.12, crest(Math.max(0, Math.min(1, t))));
          const y = -crown * (1 - r / rows) + rng.range(-8, 8);
          const color = mix(HILL, HILL2, rng.next());
          const bh = 90;
          if (rng.chance(0.24)) hand.flat(poly(x - 3, y, x + bw / 2, y - rng.range(12, 20), x + bw + 3, y), mix(color, TOMATO, 0.1));
          hand.flat(quad(x, y, bw, bh + crown), color);
          hand.line([x, y + 1, x, y + bh], 2, [1, 0.6]).line([x, y + 1, x + bw, y + 1], 2, [1, 1]);
          for (let k = 0; k < Math.floor(bw / 19); k++) for (let j = 0; j < 2; j++) if (rng.chance(0.62)) hand.flat(quad(x + 8 + k * 18, y + 11 + j * 21, 8, 11), LIT);
          if (rng.chance(0.2)) hand.flat(rrect(x + bw * 0.3, y - 13, 20, 11, 4), color).line([x + bw * 0.3 + 4, y, x + bw * 0.3 + 4, y - 4], 2, [1, 1]);
          else if (rng.chance(0.24)) hand.flat(ell(x + bw * 0.6, y - 9, 5, 8, -0.5), color);
          else if (rng.chance(0.2)) hand.line([x + bw * 0.5, y, x + bw * 0.5, y - 20], 2, [1, 1], color);
          x += bw + 1;
        }
      }
      // Trees push up between the houses here and there.
      for (let i = 0; i < 5; i++) {
        const t = rng.range(0.08, 0.92);
        const y = -h * crest(t) * rng.range(0.35, 0.85);
        hand.flat(poly((t - 0.5) * w - 9, y + 20, (t - 0.5) * w, y - 44, (t - 0.5) * w + 9, y + 20), mix(HILL2, TOMATO, 0.14));
      }
      const all = quad(-w / 2, -h, w, h);
      p.g.globalCompositeOperation = 'source-atop';
      p.tone(all, toned(HILL2), (_x, y) => 0.55 * Math.max(0, (y + h * 0.55) / (h * 0.55)), { slip: 0 });
      p.g.globalCompositeOperation = 'source-over';
    });
  hill('hill0', 1040, 430, 3, (t) => 0.28 + 0.6 * Math.sin(Math.PI * t) ** 1.3 + 0.08 * Math.sin(t * 9));
  hill('hill1', 860, 330, 8, (t) => 0.3 + 0.62 * Math.sin(Math.PI * Math.pow(t, 0.75)) ** 1.5);
  hill('hill2', 1180, 380, 14, (t) => 0.34 + 0.34 * Math.sin(Math.PI * t) + 0.24 * Math.sin(Math.PI * Math.min(1, t * 1.9)) ** 2);

  // A great dome with its family, and needles beside it. Nobody's in particular.
  at.add('domes', [-250, -520, 250, 0], (p) => {
    const c = mix(HILL, HILL2, 0.75);
    const dome = (x: number, y: number, r: number, squat = 0.78): number[] => [x - r, y, x - r, y, x - r * 0.93, y - r * squat * 0.5, x - r * 0.55, y - r * squat * 0.9, x, y - r * squat * 1.08, x + r * 0.55, y - r * squat * 0.9, x + r * 0.93, y - r * squat * 0.5, x + r, y, x + r, y];
    const hand = new Hand(p, mix(HILL2, TOMATO, 0.2), 3, 0);
    for (const [x, y, r] of [[-120, -230, 52], [120, -230, 52], [0, -290, 104], [-160, -150, 44], [160, -150, 44], [-68, -196, 50], [68, -196, 50]] as const) {
      hand.flat(dome(x, y, r), c).line([x, y - r * 0.8, x, y - r * 0.8 - 22], 3.4, [1, 0.6], c).flat(quad(x - r, y - 2, r * 2, 26), c);
      hand.line([x - r, y, x + r, y], 2.4, [1, 1]);
      p.tone(dome(x, y, r), toned(c), away(dome(x, y, r), 0.42), { slip: 0 });
    }
    hand.flat(quad(-205, -152, 410, 160), c).flat(quad(-128, -276, 256, 140), c);
    for (let i = 0; i < 7; i++) hand.flat([-108 + i * 34, -200, -108 + i * 34, -200, -108 + i * 34, -226, -101 + i * 34, -234, -94 + i * 34, -226, -94 + i * 34, -200, -94 + i * 34, -200], LIT);
    for (let i = 0; i < 9; i++) hand.flat(ell(-168 + i * 42, -112, 9, 13), LIT);
    for (const [x, h] of [[-226, 430], [226, 400]] as const) {
      hand.flat(quad(x - 7, -h, 14, h), c).flat(poly(x - 9, -h, x, -h - 62, x + 9, -h), c).line([x, -h - 58, x, -h - 78], 3, [1, 0.5], c);
      hand.flat(quad(x - 13, -h * 0.72, 26, 9), c).flat(quad(x - 12, -h * 0.9, 24, 8), c).line([x - 13, -h * 0.72 + 10, x + 13, -h * 0.72 + 10], 2, [1, 1]);
    }
    p.tone(quad(-250, -160, 500, 160), toned(c), (_x, y) => 0.5 * Math.max(0, (y + 150) / 150), { slip: 0 });
  });
  // A lonely stone tower with a hat.
  at.add('tower', [-70, -440, 70, 0], (p) => {
    const c = HILL2;
    const hand = new Hand(p, mix(HILL2, TOMATO, 0.2), 3, 0);
    hand.flat(poly(-34, 0, -30, -270, 30, -270, 34, 0), c).flat(poly(-42, -270, -42, -296, 42, -296, 42, -270), c).flat(poly(-34, -296, -34, -330, 34, -330, 34, -296), c).flat(poly(-44, -330, 0, -420, 44, -330), c).line([0, -414, 0, -440], 3, [1, 0.5], c);
    hand.line([-42, -271, 42, -271], 2.4, [1, 1]).line([-44, -330, 44, -330], 2.4, [1, 1]);
    for (let i = 0; i < 4; i++) hand.flat(rrect(-28 + i * 16, -322, 9, 17, 4), LIT);
    for (const [x, y] of [[-6, -220], [8, -160], [-10, -104]] as const) hand.flat(rrect(x, y, 8, 16, 3), LIT);
    p.g.globalCompositeOperation = 'source-atop';
    p.tone(poly(-50, 0, -50, -440, 50, -440, 50, 0), toned(c), (x, y) => 0.36 * Math.max(0, x / 34) + 0.3 * Math.max(0, (y + 160) / 160), { slip: 0 });
  });

  // Blocks of the town, nearer: bigger windows, balconies, all the things that live on roofs.
  const block = (name: string, w: number, h: number, seed: number, top: 'tank' | 'dish' | 'aerial' | 'roof' | 'shed', tint: number): void =>
    at.add(name, [-w / 2 - 12, -h - 74, w / 2 + 12, 0], (p) => {
      const rng = new Rng(seed);
      const c = mix(TOWN, TOWN2, tint);
      const dark = mix(c, TOMATO, 0.3);
      const hand = new Hand(p, dark, 4, 0);
      const x = -w / 2;
      const y = -h;
      const body = quad(x, y, w, h);
      if (top === 'roof') hand.flat(poly(x - 9, y + 2, x + 20, y - 40, x + w - 20, y - 40, x + w + 9, y + 2), dark);
      else hand.flat(quad(x - 5, y - 7, w + 10, 11), dark);
      if (top === 'tank') hand.flat(rrect(x + w * 0.52, y - 48, 52, 30, 9), c).line([x + w * 0.52 + 10, y - 6, x + w * 0.52 + 10, y - 20], 4, [1, 1], c).line([x + w * 0.52 + 42, y - 6, x + w * 0.52 + 42, y - 20], 4, [1, 1], c);
      if (top === 'dish' || top === 'tank') for (const k of [0.18, 0.34]) hand.line([x + w * k, y - 6, x + w * k, y - 26], 4, [1, 1], c).flat(ell(x + w * k - 4, y - 36, 11, 17, -0.5), c).line([x + w * k - 4, y - 36, x + w * k - 24, y - 42], 3, [1, 1], c);
      if (top === 'aerial') hand.line([x + w * 0.6, y, x + w * 0.6, y - 66], 4, [1, 0.8], c).line([x + w * 0.6 - 22, y - 60, x + w * 0.6 + 22, y - 60], 3, [1, 1], c).line([x + w * 0.6 - 15, y - 48, x + w * 0.6 + 15, y - 48], 3, [1, 1], c);
      if (top === 'shed') hand.flat(quad(x + w * 0.2, y - 38, 64, 36), c).flat(quad(x + w * 0.2 - 5, y - 44, 74, 9), dark).flat(quad(x + w * 0.2 + 22, y - 28, 16, 26), dark);
      hand.flat(body, c);
      p.tone(body, toned(c), (xx, yy) => 0.72 * Math.max(0, (yy + h * 0.72) / (h * 0.72)) + 0.16 * Math.max(0, xx / (w / 2)), { slip: 0 });
      const cols = Math.max(2, Math.floor((w - 16) / 44));
      const step = (w - 16) / cols;
      const balcony = rng.int(cols);
      for (let r = 0; r * 58 < h - 40; r++) {
        for (let k = 0; k < cols; k++) {
          const wx = x + 8 + k * step + (step - 22) / 2;
          const wy = y + 20 + r * 58;
          if (rng.chance(0.14)) continue;
          hand.flat(quad(wx, wy, 22, 29), rng.chance(0.2) ? dark : LIT);
          if (k === balcony) hand.flat(quad(wx - 9, wy + 27, 40, 4), dark).line([wx - 7, wy + 16, wx + 29, wy + 16], 2.6, [1, 1]).line([wx - 2, wy + 16, wx - 2, wy + 28], 2, [1, 1]).line([wx + 11, wy + 16, wx + 11, wy + 28], 2, [1, 1]).line([wx + 24, wy + 16, wx + 24, wy + 28], 2, [1, 1]);
        }
      }
    });
  block('block0', 170, 420, 5, 'tank', 0.1);
  block('block1', 220, 330, 6, 'dish', 0.7);
  block('block2', 140, 480, 7, 'aerial', 0.35);
  block('block3', 250, 280, 9, 'roof', 0.2);
  block('block4', 190, 380, 11, 'shed', 0.9);

  // Clouds that a hand cut out of paper.
  const cloud = (name: string, w: number, h: number, seed: number): void =>
    at.add(name, [-w / 2, -h, w / 2, 14], (p) => {
      const c = mix(SUNFLOWER, PAPER, 0.8);
      const s = lumps(0, -h * 0.46, w * 0.44, h * 0.42, 9, seed, 0.2).map((v, i) => (i % 2 ? Math.min(v, -4) : v));
      p.fill(s, c, { slip: 0, under: null }).tone(s, mix(SKY, TOMATO, 0.22), (_x, y) => 0.5 * Math.max(0, 1 + y / (h * 0.5)), { slip: 0 });
    });
  cloud('cloud0', 300, 104, 5);
  cloud('cloud1', 210, 76, 12);
}
