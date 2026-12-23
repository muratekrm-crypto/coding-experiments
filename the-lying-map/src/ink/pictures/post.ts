// What the game is about: the letterbox at the end of every sheet, and the spring at the head of every river.
import { along, blob, clamp, mix, smooth, type Pt } from '../curve.ts';
import { tint } from '../paints.ts';
import { press, type Pen } from '../pen.ts';
import type { Picture } from '../picture.ts';
import { boulder } from './meadow.ts';
import { foot, groundShadow } from './plants.ts';
import { timber } from './works.ts';

/** Red, on a post, with a little flag. Nothing else on a sheet is this red, except the postie. */
const letterbox = (up: boolean): Picture => ({
  box: up ? [-23, -86, 38, 8] : [-23, -75, 37, 8],
  spots: { slot: [-4, -45] },
  draw(pen) {
    const { r } = pen;
    groundShadow(pen, 1, 0, 30, 5.5);
    timber(pen, [0, 1.4], [0.4, -30], 5.4, { pigment: 'bark' });
    // A bracket under the box
    timber(pen, [2, -17], [10, -28.4], 1.9, { pigment: 'bark', dark: 0.4 });
    pen.hatch([[-2.2, -30], [3, -30], [3, -23], [-2.2, -25]], { angle: 0.7, gap: 0.9, w: 0.62, dark: () => 0.85 });

    const L = -17;
    const R = 9;
    const B = -29;
    const [dx, dy] = [20, -10.5];
    const shoulder = -48;
    const crown = -60;
    const mid = (L + R) / 2;
    const arch: Pt[] = [];
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI + (i / 12) * Math.PI;
      arch.push([mid + Math.cos(a) * ((R - L) / 2), shoulder + Math.sin(a) * (shoulder - crown)]);
    }
    const front: Pt[] = [[L, B], ...arch, [R, B]];
    const back = (p: Pt): Pt => [p[0] + dx, p[1] + dy];
    // The body behind the front: from the left end of the crown's rim to the lower right corner
    const from = 5;
    const barrel: Pt[] = [...arch.slice(from), [R, B], back([R, B]), ...arch.slice(from).map(back).reverse()];
    pen.body(barrel, tint('red', 0.95));
    pen.within(barrel, () => {
      pen.wash(barrel, { pigment: 'red', tone: 0.55, rim: 0.5, slip: [0, 0] });
      const shade: Pt[] = [...arch.slice(9), [R, B], back([R, B]), ...arch.slice(9).map(back).reverse()];
      pen.wash(shade, { pigment: 'oxblood', tone: 0.5, rim: 0.4, slip: [0, 0] });
      // Lines round the barrel, from the shade up into the light
      const n = Math.round(22 / pen.least(1.9, 2.8));
      for (let i = 1; i < n; i++) {
        const t = i / n + r.between(-0.012, 0.012);
        const start = clamp(Math.round(6 + r.between(0, 2.4)), 5, 9);
        const rib: Pt[] = [...arch.slice(start), [R, B] as Pt].map(([x, y]) => [x + dx * t, y + dy * t]);
        pen.stroke(rib, { w: 0.6, press: press.gather });
      }
    });
    pen.stroke([arch[from], back(arch[from])], { w: 0.95 });
    pen.stroke([back([R, B]), ...arch.slice(from).map(back).reverse()], { curved: false, w: 1.25, press: press.flat });
    pen.stroke([[R, B], back([R, B])], { w: 1.7 });

    pen.body(front, tint('red', 0.86));
    pen.wash(front, { pigment: 'red', tone: 0.5, rim: 0.6, slip: [0.5, 0.5], bloom: 0.5 });
    // The light on the enamel: a strip that the brush left out
    pen.stroke([[L + 3.4, B - 4], [L + 3, shoulder + 2], [L + 4.6, shoulder - 5], [L + 8, crown + 3.6]], { ink: 'rose', w: 2.1, press: press.swell, tone: 0.8 });
    // The door, a line inside the rim
    const inner = front.map(([x, y]): Pt => [mix(mid, x, 0.8), mix(-43, y, 0.84)]);
    pen.stroke(inner, { closed: true, curved: false, w: 0.7, press: press.flat, light: 0.4 });
    pen.hatch(inner, { angle: 0.85, gap: 1.35, w: 0.56, dark: (x, y) => clamp((x - mid) * 0.045 + (y + 44) * 0.035 - 0.02) });
    // Slot with its flap
    const slot: Pt[] = [[-10.6, -48.6], [2.6, -48.6], [2.6, -45], [-10.6, -45]];
    pen.body(slot, tint('ink', 0.9));
    pen.stroke([[-11.4, -49.4], [3.4, -49.5]], { w: 1.5 });
    pen.stroke([[-10.6, -44.6], [2.8, -44.6]], { w: 0.9, ink: 'rose', tone: 0.9 });
    pen.stroke(slot, { closed: true, curved: false, w: 0.8, press: press.flat });
    // A plate for the times of collection, and a keyhole
    const plate: Pt[] = [[-8.4, -41], [0.4, -41], [0.4, -34.6], [-8.4, -34.6]];
    pen.body(plate, tint('paperShade', 0.15));
    for (const y of [-39.4, -37.8, -36.2]) pen.stroke([[-7, y], [-4.4, y + 0.2], [r.between(-2.4, -1), y]], { w: 0.55, dry: 0.4 });
    pen.stroke(plate, { closed: true, curved: false, w: 0.75, light: 0.4, press: press.flat });
    pen.dot(5, -38, 1.3);
    pen.stroke(front, { closed: true, curved: false, w: 1.3, light: 0.3, press: press.flat });

    flag(pen, up);
    foot(pen, 0, 1.6, 16, 6);
  },
});

function flag(pen: Pen, up: boolean): void {
  const pivot: Pt = [17.5, -43];
  if (up) {
    const top: Pt = [18.4, -80];
    const cloth = smooth([[18, -80], [24, -81.4], [29, -79], [34.4, -79.6], [32.6, -74.6], [34, -69.4], [28.4, -69.4], [23, -71], [18.4, -69.6]], true, 4);
    pen.body(cloth, tint('red', 0.92));
    pen.wash(cloth, { pigment: 'red', tone: 0.45, rim: 0.7, slip: [0.6, 0.5] });
    pen.hatch(cloth, { angle: 1.35, gap: 1.25, w: 0.56, dark: (x) => (x > 27 && x < 31 ? 0.62 : x < 21 ? 0.5 : 0) });
    pen.stroke(cloth, { closed: true, w: 1.1, light: 0.4, press: press.flat });
    pen.stroke([pivot, along(pivot, top, 0.5), top], { w: 1.8, press: press.even });
    pen.stroke([[pivot[0] - 0.5, pivot[1]], [top[0] - 0.55, top[1] + 10]], { w: 0.6, ink: 'rose', tone: 0.8 });
  } else {
    // Laid down along the side of the box: the arm points away, the cloth hangs.
    const end: Pt = [33.4, -53.4];
    const cloth = smooth([[26, -48.8], [33, -52.8], [33.6, -47], [32.2, -41.6], [29.6, -43], [26.6, -40.6], [26.4, -45]], true, 4);
    pen.body(cloth, tint('red', 0.92));
    pen.wash(cloth, { pigment: 'red', tone: 0.45, rim: 0.7, slip: [0.6, 0.5] });
    pen.hatch(cloth, { angle: 1.5, gap: 1.25, w: 0.56, dark: (x) => (x > 30 ? 0.6 : 0.2) });
    pen.stroke(cloth, { closed: true, w: 1.05, light: 0.4, press: press.flat });
    pen.stroke([pivot, along(pivot, end, 0.5), end], { w: 1.8, press: press.even });
  }
  pen.dot(pivot[0], pivot[1], 2.6);
  pen.dot(pivot[0] - 0.3, pivot[1] - 0.3, 0.8, { ink: 'rose' });
}

/** Water that comes out of the ground inside a ring of stones. */
const spring: Picture = {
  box: [-35, -22, 44, 21],
  spots: { water: [0, -3] },
  draw(pen) {
    const { r } = pen;
    pen.wash(blob(r, 4, 3, 32, 13, { rough: 0.12 }), { pigment: 'shade', tone: 0.2, rim: 0.2, loose: 2 });
    const rx = 23;
    const ry = 11.5;
    const cy = -3;
    const ring: { a: number; w: number; h: number }[] = [];
    const n = 11;
    for (let i = 0; i < n; i++) ring.push({ a: (i / n) * 6.2832 + r.between(-0.09, 0.09), w: r.between(11, 15), h: r.between(6.4, 9) });
    const stone = ({ a, w, h }: (typeof ring)[number]) => {
      const front = Math.sin(a);
      boulder(pen, Math.cos(a) * rx, cy + front * ry + 3.4, w * (1 - 0.14 * Math.abs(Math.cos(a))), h * (0.94 + 0.12 * front), { moss: r.chance(0.3) });
    };
    for (const s of ring.filter((q) => Math.sin(q.a) < 0).sort((p, q) => Math.sin(p.a) - Math.sin(q.a))) stone(s);

    const pool = blob(r, 0, cy + 0.6, rx - 2, ry - 0.4, { points: 12, rough: 0.05 });
    pen.body(pool, tint('water', 0.7));
    pen.within(pool, () => {
      pen.wash(pool, { pigment: 'water', tone: 0.5, rim: 0.9, slip: [0, 0], bloom: 0.7 });
      pen.wash(smooth([[-22, -8], [0, -13], [20, -8], [12, -7], [0, -9], [-12, -6.5]], true), { pigment: 'river', tone: 0.6, rim: 0.3, slip: [0, 0] });
      // Rings that run out from where it wells up, broken like all moving water
      for (const [k, w] of [[0.34, 1.1], [0.56, 0.95], [0.78, 0.85], [0.95, 0.7]]) {
        const circle: Pt[] = Array.from({ length: 26 }, (_, i) => {
          const a = (i / 26) * 6.2832;
          const d = k * (1 + r.between(-0.03, 0.03));
          return [Math.cos(a) * (rx - 2) * d, cy + 1 + Math.sin(a) * (ry - 1) * d];
        });
        const gaps = [r(), r(), r()];
        pen.stroke(circle, { closed: true, ink: 'river', w, press: press.flat, weight: (_x, _y, t) => (gaps.some((g) => Math.abs(((t - g + 1.5) % 1) - 0.5) < 0.055) ? 0 : 0.75 + 0.4 * Math.sin(t * 12.6)) });
      }
    });
    // The water itself, a low dome with threads falling off it
    const dome = smooth([[-7.4, cy + 0.8], [-5.4, cy - 4], [-2, cy - 7.4], [1.8, cy - 7.2], [5.6, cy - 3.8], [7.4, cy + 1], [3, cy + 2.8], [-3.2, cy + 2.6]], true, 5);
    pen.body(dome, tint('frost', 0.35, 'white'));
    pen.wash(dome, { pigment: 'water', tone: 0.34, slip: [1.2, 1.2], rim: 0.7 });
    for (let i = 0; i < 8; i++) {
      const u = (i / 7) * 2 - 1;
      pen.touch(u * 1.8, cy - 6.6 + Math.abs(u), u * 5.4, cy - 5.6, u * 7.2, cy + 1.4 - Math.abs(u) * 0.8, { ink: 'river', w: 0.7 + 0.35 * Math.max(0, u), press: press.taper });
    }
    for (const [x, y, h] of [[-1.6, -7, 4.2], [0.6, -7.4, 6], [2.6, -6.6, 3.4]]) pen.touch(x, cy + y + 1, x + 0.1, cy + y - h * 0.6, x + (x - 0.6) * 0.7, cy + y - h, { ink: 'river', w: 1, press: press.taper });
    for (const [x, y] of [[-3.6, -11.6], [4.4, -11], [0.8, -14.6]]) pen.dot(x + r.between(-0.5, 0.5), cy + y + 1, 1.2, { ink: 'river' });
    for (let i = 0; i < 5; i++) {
      const x = r.between(-15, 11);
      const y = cy + r.between(2, 6.4);
      pen.stroke([[x, y], [x + 2.4, y - 0.4], [x + r.between(4, 6.4), y]], { ink: 'white', w: 1.3, press: press.swell });
    }
    for (const s of ring.filter((q) => Math.sin(q.a) >= 0).sort((p, q) => Math.sin(p.a) - Math.sin(q.a))) stone(s);
    foot(pen, -21, 7, 16, 5);
    foot(pen, 22, 7.6, 16, 5);
    foot(pen, 0, 13.4, 30, 3.6);
  },
};

export const post = { letterbox: letterbox(false), letterboxUp: letterbox(true), spring } satisfies Record<string, Picture>;
