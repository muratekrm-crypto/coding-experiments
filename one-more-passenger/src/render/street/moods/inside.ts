import { INK, mix, PAPER, PINK, PLUM, SUNFLOWER, TOMATO, TURQUOISE } from '../noon/colors.ts';
import { ell, type Hand, poly, quad } from '../kit.ts';

type Box = readonly [number, number, number, number];
type Add = (name: string, box: Box, draw: (o: Hand) => void, scale?: number) => void;

const BRASS = mix(SUNFLOWER, TOMATO, 0.18);
const FUR = mix(SUNFLOWER, TOMATO, 0.45);
const GLASS = mix(TURQUOISE, PAPER, 0.62);

/** What people leave behind in the small bus, in the order in which it falls out of them. Origin: middle of the foot; about 110 high. */
export const LOST = ['lost_umbrella', 'lost_teeth', 'lost_trombone', 'lost_fish', 'lost_duck', 'lost_gnome'] as const;

/** The stops of Act III: what lies in the door, and who. */
export function inside(add: Add): void {
  add('lost_umbrella', [-84, -122, 84, 10], (o) => {
    o.line([-62, -8, 40, -92], 11, [1, 1]).line([-62, -8, 40, -92], 5, [1, 1], BRASS);
    o.line([-62, -8, -76, -6, -78, -22, -66, -30], 12, [1, 1]).line([-62, -8, -76, -6, -78, -22, -66, -30], 5.4, [1, 1], PLUM);
    const s = [-30, -20, -30, -20, -8, -60, 34, -100, 62, -112, 62, -112, 56, -84, 26, -44, -12, -10, -12, -10, -14, -22];
    o.block(s, TOMATO, { shade: 0.45 }).line([-20, -16, 22, -60, 60, -110], 4, [1, 0.4]).line([-26, -20, 6, -66, 60, -110], 4, [1, 0.4]);
    o.line([-24, -34, -6, -16], 7, [1, 1], SUNFLOWER);
  });
  add('lost_teeth', [-74, -96, 74, 8], (o) => {
    for (const [y, f] of [[-26, 1], [-58, -1]] as const) {
      const gum = [-60, y, -52, y + f * 24, 0, y + f * 30, 52, y + f * 24, 60, y, 34, y - f * 6, 0, y - f * 4, -34, y - f * 6];
      o.block(gum, PINK, { shade: 0.4 });
      for (let i = 0; i < 6; i++) {
        const x = -44 + i * 17.6;
        const long = 15 + 3 * Math.sin(i * 1.7);
        o.block([x - 8, y + f * 2, x - 7, y - f * long, x + 7, y - f * long, x + 8, y + f * 2], i === 1 && f < 0 ? BRASS : PAPER, { w: 3.4, shade: 0.15 });
      }
    }
    o.line([-66, -18, -72, -42, -66, -66], 5, [0.4, 0.4]).line([66, -18, 72, -42, 66, -66], 5, [0.4, 0.4]);
  });
  add('lost_trombone', [-104, -118, 100, 10], (o) => {
    // Half of it. The bell half.
    const tube = [-96, -30, 30, -52, 52, -74, 34, -92, -40, -78];
    o.line(tube, 15, [1, 1]).line(tube, 8, [1, 1], BRASS);
    o.block([-46, -92, -46, -92, -34, -64, -34, -64, -78, -58, -98, -34, -98, -34, -92, -116, -92, -116, -76, -96], BRASS, { shade: 0.5 });
    o.flat(ell(-95, -75, 7, 36), INK).line([-90, -108, -88, -78, -92, -44], 4, [0.5, 0.5], PAPER);
    o.line([86, -44, 96, -56, 80, -62, 92, -74], 5, [1, 1]).line([24, -51, 78, -58], 5, [1, 0.3]);
    o.block(quad(58, -10, 28, 10), TOMATO, { w: 4 });
  });
  add('lost_fish', [-70, -124, 70, 8], (o) => {
    const bowl = [-30, -106, -30, -106, -58, -74, -58, -30, -30, -2, 30, -2, 58, -30, 58, -74, 30, -106, 30, -106];
    o.block(bowl, GLASS, { shade: 0.15 }).within(bowl, () => {
      o.flat(quad(0, -36, 130, 90), mix(TURQUOISE, PAPER, 0.25));
      o.line([-60, -80, -24, -76, 10, -82, 60, -77], 5, [1, 1], PAPER);
      o.flat(ell(0, 0, 50, 12), SUNFLOWER);
    }).edge(bowl);
    o.block([-26, -46, -8, -62, 18, -54, 36, -68, 36, -68, 34, -44, 38, -26, 38, -26, 18, -38, -8, -30], TOMATO, { w: 5, shade: 0.3 });
    o.block(ell(-10, -50, 8), PAPER, { w: 3.4, shade: 0 }).flat(ell(-12, -50, 3.4), INK);
    o.line([-24, -108, 24, -108], 8, [1, 1]).line([-42, -76, -46, -46], 6, [1, 0.4], PAPER);
  });
  add('lost_duck', [-72, -112, 76, 8], (o) => {
    o.block([-58, -40, -58, -40, -34, -48, 0, -46, 30, -52, 48, -30, 38, -4, -28, -2, -52, -16], SUNFLOWER, { shade: 0.45 });
    o.block(ell(24, -72, 30, 28), SUNFLOWER, { shade: 0.35 }).block([48, -78, 74, -72, 70, -62, 46, -60], TOMATO, { w: 4.6 });
    o.block(ell(30, -80, 8), PAPER, { w: 3.6, shade: 0 }).flat(ell(33, -79, 3.6), INK).line([-26, -34, -8, -20, 14, -30], 5.4, [1, 0.5]);
    for (const x of [-18, 4]) o.line([x, -102, x + 4, -112], 4, [1, 0.4]);
  });
  add('lost_gnome', [-56, -132, 56, 8], (o) => {
    o.block([-34, -4, -40, -40, -22, -62, 22, -62, 40, -40, 34, -4], TURQUOISE, { shade: 0.4 }).line([-36, -26, 36, -26], 9, [1, 1]).block(quad(0, -20, 18, 14), BRASS, { w: 3.6 });
    o.block([-32, -72, -26, -40, 0, -24, 26, -40, 32, -72], PAPER, { shade: 0.2 }).block(ell(0, -70, 11, 9), PINK, { w: 4.4 });
    for (const s of [-1, 1]) o.flat(ell(s * 13, -80, 4.4, 5), INK);
    o.block([-36, -84, -36, -84, 0, -92, 36, -84, 36, -84, 12, -112, -8, -130, -8, -130, -16, -108], TOMATO, { shade: 0.45 });
    for (const s of [-1, 1]) o.block(ell(s * 18, -4, 17, 8), PLUM, { w: 4.4 });
  });

  // She has lain down. Origin: the middle of what she lies on.
  const cat = (awake: boolean) => (o: Hand): void => {
    const back = awake ? [-108, -6, -104, -64, -64, -112, 0, -122, 58, -92, 82, -40, 84, -4] : [-108, -4, -106, -44, -68, -76, 0, -84, 62, -66, 88, -28, 88, -2];
    const tail = awake ? [-92, -16, -134, -30, -138, -86, -120, -122] : [-88, -10, -128, -6, -126, 14, -60, 14, -20, 10];
    o.line(tail, 28, [1, 1]).line(tail, 19, [1, 0.8], FUR);
    o.block(back, FUR, { shade: 0.5 });
    for (let i = 0; i < 4; i++) o.line([-70 + i * 26, awake ? -106 : -76, -64 + i * 26, awake ? -78 : -50], 8, [1, 0.3], mix(FUR, INK, 0.45));
    const [hx, hy] = awake ? [66, -92] : [60, -42];
    if (awake) for (let i = 0; i < 5; i++) o.line([-80 + i * 26, -108 - 10 * Math.sin(i), -86 + i * 26, -132 - 8 * Math.sin(i + 1)], 5, [1, 0.3]);
    o.block([hx - 44, hy - 8, hx - 44, hy - 8, hx - 42, hy - 52, hx - 42, hy - 52, hx - 16, hy - 34, hx + 16, hy - 34, hx + 42, hy - 52, hx + 42, hy - 52, hx + 44, hy - 8, hx + 30, hy + 26, hx, hy + 32, hx - 30, hy + 26], FUR, { shade: 0.35 });
    for (const s of [-1, 1]) o.flat(poly(hx + s * 36, hy - 42, hx + s * 38, hy - 22, hx + s * 22, hy - 32), PINK);
    o.flat(ell(hx, hy + 14, 22, 14), PAPER).flat(poly(hx - 7, hy + 2, hx + 7, hy + 2, hx, hy + 10), TOMATO);
    for (const s of [-1, 1]) {
      if (awake) o.block(ell(hx + s * 19, hy - 9, 13), PAPER, { w: 4, shade: 0 }).flat(ell(hx + s * 19, hy - 9, 3, 9), INK);
      else o.line([hx + s * 8, hy - 8, hx + s * 19, hy - 3, hx + s * 30, hy - 9], 5.4, [1, 1]);
      for (const k of [0, 1]) o.line([hx + s * 22, hy + 12 + k * 7, hx + s * 58, hy + 6 + k * 16], 3, [1, 0.3]);
    }
    if (awake) o.block([hx - 12, hy + 14, hx + 12, hy + 14, hx + 8, hy + 30, hx - 8, hy + 30], TOMATO, { w: 4, shade: 0 });
    else o.line([hx - 9, hy + 17, hx, hy + 12, hx + 9, hy + 17], 4, [1, 1]);
    for (const x of awake ? [30, 62] : [22, 78]) o.block(ell(x, -2, 17, 10), PAPER, { w: 4.6, shade: 0.2 });
  };
  add('cat_sleeps', [-142, -110, 122, 30], cat(false));
  add('cat_wakes', [-150, -156, 134, 18], cat(true));
  add('zed', [-24, -40, 24, 8], (o) => void o.p.text('Z', 0, 0, 44, PAPER, { outline: 7, slip: 0 }));
  add('heart', [-26, -44, 26, 8], (o) => void o.block([0, 2, -20, -18, -20, -34, -8, -38, 0, -28, 0, -28, 8, -38, 20, -34, 20, -18], TOMATO, { w: 5, shade: 0.2 }));
}
