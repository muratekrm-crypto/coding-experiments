import { ACT2 } from '../../../core/data/act2.ts';
import { ACT3 } from '../../../core/data/act3.ts';
import { MOODS, MY_STOP } from '../../../core/data/stops.ts';
import { PicAtlas, type Pts } from '../../ink.ts';
import { ell, Hand, lumps, plate, poly, quad, rrect } from '../kit.ts';
import { inside } from './inside.ts';
import { BUTTER, DEEP, INK, mix, MINT, PAPER, PINK, PLUM, SUNFLOWER, TOMATO, TURQUOISE, WOOD } from '../noon/colors.ts';

// Everything that stands about at a stop where something is going on. One sheet; units are those of the lane. What stands has its origin
// on the ground, what is held has it at the grip.

const W = 5;
const STORM = mix(mix(PAPER, INK, 0.45), TURQUOISE, 0.25);
const GOLD = mix(SUNFLOWER, TOMATO, 0.12);
const STONE = mix(PAPER, mix(PINK, SUNFLOWER, 0.5), 0.42);
/** Colours of umbrellas. */
export const CLOTHS = [[TOMATO, PAPER], [TURQUOISE, SUNFLOWER], [PINK, PLUM]] as const;

const wheel = (o: Hand, x: number, y: number, r: number): void => {
  o.block(ell(x, y, r), PLUM, { w: 5, shade: 0.3 }).block(ell(x, y, r * 0.5), PAPER, { w: 3.5, shade: 0.3 }).flat(ell(x, y, r * 0.14), INK);
};
/** A hole to look through: somebody sits behind it. */
const glass = (o: Hand, s: Pts): void => void o.hole(s).p.line(s, 5, { closed: true });

function vehicles(add: Add): void {
  // Their noses are at x = 0, and they look to the right.
  add('car', [-400, -196, 26, 10], (o) => {
    const body = [-396, -92, -396, -92, -384, -112, -330, -118, -300, -176, -280, -188, -150, -188, -130, -176, -96, -116, -24, -104, -4, -88, 2, -40, 2, -40, -4, -24, -4, -24, -390, -24, -390, -24, -398, -40];
    o.block(body, TOMATO, { shade: 0.5 });
    o.flat(poly(-394, -66, 0, -66, 0, -54, -394, -54), PAPER, 0.6);
    glass(o, [-218, -172, -218, -172, -156, -172, -156, -172, -118, -116, -118, -116, -218, -116, -218, -116]);
    o.block([-292, -172, -292, -172, -234, -172, -234, -172, -234, -118, -234, -118, -316, -118, -316, -118], MINT, { w: 4.4, shade: 0 });
    o.line([-226, -110, -226, -30], 3.6, [1, 1]).line([-206, -88, -188, -88], 5, [1, 1]);
    o.block(quad(-12, -50, 30, 16), PAPER, { w: 4.4, shade: 0.3 }).block(ell(-14, -82, 11, 14), BUTTER, { w: 4.4, shade: 0 });
    wheel(o, -308, -26, 34);
    wheel(o, -76, -26, 34);
  });
  add('van', [-360, -300, 26, 10], (o) => {
    o.block([-356, -286, -356, -286, -346, -294, -110, -294, -96, -288, -34, -168, -8, -150, 0, -128, 0, -28, 0, -28, -352, -28, -352, -28, -358, -60], TURQUOISE, { shade: 0.5 });
    glass(o, [-150, -274, -150, -274, -108, -274, -108, -274, -52, -168, -52, -168, -150, -168, -150, -168]);
    o.board(-338, -262, 164, 108, PAPER, { r: 14, w: 4.6 });
    o.text('SİMİT', -256, -176, 50, 142, TOMATO, { shadow: 3 });
    for (let i = 0; i < 3; i++) o.p.line(ell(-256 + (i - 1) * 46, -243, 11, 8), 5, { closed: true, color: WOOD });
    o.line([-160, -160, -160, -40], 3.6, [1, 1]).line([-140, -128, -122, -128], 5, [1, 1]);
    o.block(quad(-10, -56, 28, 16), PAPER, { w: 4.4, shade: 0.3 }).block(ell(-16, -112, 11, 15), BUTTER, { w: 4.4, shade: 0 });
    wheel(o, -290, -30, 36);
    wheel(o, -78, -30, 36);
  });
  add('lorry', [-346, -408, 26, 10], (o) => {
    // Melons, under the open sky.
    const melons: [number, number, number][] = [[-296, -262, 40], [-230, -270, 44], [-164, -260, 40], [-264, -320, 40], [-198, -326, 42], [-232, -362, 34]];
    for (const [x, y, r] of melons) {
      o.block(ell(x, y, r, r * 0.86), DEEP, { w: 4.6, shade: 0.5 });
      for (const k of [-0.5, 0, 0.5]) o.line([x + k * r * 1.1, y - r * 0.6, x + k * r * 1.5, y, x + k * r * 1.1, y + r * 0.6], 4, [0.3, 0.3], MINT);
    }
    o.block(poly(-338, -244, -126, -244, -126, -86, -338, -86), WOOD, { shade: 0.3 });
    for (const y of [-204, -164, -124]) o.line([-336, y, -128, y], 3.4, [1, 1]);
    o.block([-122, -262, -122, -262, -48, -262, -34, -252, -16, -168, -4, -150, 0, -120, 0, -44, 0, -44, -122, -44, -122, -44], SUNFLOWER, { shade: 0.5 });
    glass(o, [-104, -244, -104, -244, -52, -244, -52, -244, -34, -168, -34, -168, -104, -168, -104, -168]);
    o.block(quad(-340, -86, 340, 34), PLUM, { w: 4.6, shade: 0 }).block(ell(-14, -104, 11, 15), PAPER, { w: 4.4, shade: 0 });
    wheel(o, -272, -34, 40);
    wheel(o, -66, -34, 40);
  });
  // The competition: cut off by the edge of the picture, so nothing is below the windows. Nose at x = 0.
  add('dolmus', [-640, -254, 40, 160], (o) => {
    const s = [-632, 150, -632, 150, -632, -150, -616, -184, -580, -196, -130, -196, -98, -186, -30, -64, 0, -40, 10, -6, 10, 150, 10, 150];
    o.block(s, TURQUOISE, { w: 6, shade: 0.45 });
    o.flat(poly(-628, -36, 0, -36, 6, -14, -628, -14), PAPER, 0.7).flat(poly(-628, 6, 8, 6, 8, 16, -628, 16), SUNFLOWER, 0.7);
    glass(o, [-600, -166, -600, -166, -196, -166, -196, -166, -196, -54, -196, -54, -600, -54, -600, -54]);
    glass(o, [-172, -166, -172, -166, -122, -166, -122, -166, -62, -54, -62, -54, -172, -54, -172, -54]);
    o.block(ell(-14, 0, 15, 21), BUTTER, { w: 5, shade: 0 });
    // Fringe and tassels, better kept than ours.
    for (let i = 0; i < 9; i++) o.flat(poly(-592 + i * 44, -166, -556 + i * 44, -166, -574 + i * 44, -142), i % 2 ? SUNFLOWER : TOMATO, 0.3);
    o.text('HER YERE', -398, 66, 58, 380, PAPER, { shadow: 3.5 });
  });
  add('roof_sign', [-104, -118, 104, 10], (o) => {
    o.line([-60, 6, -60, -20], 8, [1, 1]).line([60, 6, 60, -20], 8, [1, 1]);
    o.board(-96, -112, 192, 98, PLUM, { r: 12, w: 6 });
    o.p.line(plate(-86, -102, 172, 78, 8), 3, { closed: true, color: SUNFLOWER });
  });
}

function rain(add: Add): void {
  add('cloud', [-250, -96, 250, 96], (o) => {
    const s = lumps(0, 0, 226, 72, 9, 3, 0.18);
    o.block(s, STORM, { w: 6, shade: 0.7 });
    o.line([-150, -6, -110, -34, -60, -22], 5, [0.3, 0.4], mix(STORM, PAPER, 0.5)).line([40, -30, 90, -40, 140, -16], 5, [0.3, 0.4], mix(STORM, PAPER, 0.5));
  }, 0.9);
  CLOTHS.forEach(([a, b], k) => {
    // Open: the grip at the origin, the dome over the head.
    add(`brolly${k}`, [-112, -198, 112, 14], (o) => {
      o.line([0, -170, 0, -10], 7, [1, 1]).p.line([0, -12, 2, 6, -14, 6, -14, -4], 7, {});
      const rib = (i: number): number => -104 + i * 52;
      const lip = (i: number): number[] => [rib(i), -104, rib(i) + 26, -118];
      const dome = [-104, -104, -104, -104, -88, -148, -50, -178, 0, -188, 50, -178, 88, -148, 104, -104, 104, -104, ...[3, 2, 1, 0].flatMap((i) => [rib(i) + 26, -118, rib(i), -104, rib(i), -104])];
      o.block(dome, a, { w: 5.4, shade: 0.5 });
      o.within(dome, () => {
        for (const i of [0, 2]) o.flat([0, -190, 0, -190, rib(i) * 0.86, -152, ...lip(i), rib(i + 1), -104, rib(i + 1), -104, rib(i + 1) * 0.86, -152], b, 0.4);
        for (let i = 1; i < 4; i++) o.line([0, -188, rib(i) * 0.7, -160, rib(i), -104], 3.4, [1, 1]);
      });
      o.edge(dome, 5.4).line([0, -186, 0, -196], 6, [1, 0.6]);
    });
    add(`furled${k}`, [-22, -168, 22, 16], (o) => {
      o.block([0, -164, 12, -130, 16, -60, 6, -36, -6, -36, -16, -60, -12, -130], a, { w: 5, shade: 0.4 }).line([-6, -130, 2, -60], 3, [0.5, 0.5], b).line([5, -140, 10, -70], 3, [0.5, 0.5]);
      o.line([0, -36, 0, -8], 6, [1, 1]).p.line([0, -10, 2, 6, -14, 6, -14, -4], 6, {});
    });
  });
}

function photo(add: Add): void {
  add('ladder', [-70, -300, 70, 8], (o) => {
    for (const s of [-1, 1]) o.line([s * 58, 0, s * 26, -292], 11, [1, 1]).line([s * 58, 0, s * 26, -292], 5, [1, 1], WOOD);
    for (let i = 0; i < 6; i++) o.line([-54 + i * 5.4, -26 - i * 48, 54 - i * 5.4, -26 - i * 48], 10, [1, 1]).line([-54 + i * 5.4, -26 - i * 48, 54 - i * 5.4, -26 - i * 48], 4.6, [1, 1], WOOD);
  });
  // Held before the face; looks to the right.
  add('camera', [-60, -56, 70, 46], (o) => {
    o.block(quad(-50, -36, 74, 66), WOOD, { shade: 0.4 }).block(poly(24, -20, 48, -28, 48, 22, 24, 14), PLUM, { w: 4.4, shade: 0 });
    o.block(ell(52, -3, 11, 27), BUTTER, { w: 4.4, shade: 0.3 }).block(quad(-36, -50, 30, 14), DEEP, { w: 4, shade: 0 });
    o.line([-38, -18, 10, -18], 3.4).line([-38, 12, 10, 12], 3.4);
  });
  // The lamp on its stick, and its light.
  add('lamp', [-30, -98, 30, 10], (o) => {
    o.line([0, 0, 0, -58], 7, [1, 1]).block([-26, -84, -22, -58, 22, -58, 26, -84, 0, -78], PAPER, { w: 4.6, shade: 0.4 });
  });
  add('slate', [-92, -30, 92, 132], (o) => {
    o.line([-54, 4, 0, -26, 54, 4], 4, [1, 1]);
    o.board(-84, 0, 168, 124, WOOD, { r: 10, w: 6 }).flat(plate(-72, 12, 144, 100, 6), PLUM);
  });
  add('slate_on', [-92, -30, 92, 132], (o) => {
    o.line([-54, 4, 0, -26, 54, 4], 4, [1, 1]);
    o.board(-84, 0, 168, 124, TOMATO, { r: 10, w: 6 }).flat(plate(-72, 12, 144, 100, 6), SUNFLOWER);
  });
}

function money(add: Add): void {
  add('sack', [-74, -92, 74, 12], (o) => {
    o.block([-56, 4, -66, -28, -44, -58, -20, -64, 14, -62, 44, -50, 62, -22, 54, 4], mix(WOOD, PAPER, 0.62), { shade: 0.5 });
    o.block([-22, -62, -34, -84, -14, -76, 0, -88, 12, -76, 30, -82, 16, -60], mix(WOOD, PAPER, 0.62), { w: 4.6, shade: 0.2 }).line([-24, -62, 18, -60], 7, [1, 1], TOMATO);
    o.p.line([20, -10, 36, -26, 52, -16, 50, 2], 4.6, {});
  });
  // A heap in five sizes; the largest one first gone.
  for (let n = 1; n <= 5; n++) {
    add(`heap${n}`, [-96, -92, 96, 14], (o) => {
      const rows = [[0], [0], [0, 1], [0, 1, 2], [0, 1, 2, 3], [0, 1, 2, 3, 4]][n]!;
      for (const r of rows) {
        const wide = n + 1 - r;
        for (let i = 0; i < wide; i++) {
          const x = (i - (wide - 1) / 2) * 27 + (r % 2 ? 4 : -3);
          const y = -r * 14 - 2;
          o.block(ell(x, y, 17, 10), SUNFLOWER, { w: 4, shade: 0.4 }).p.line(ell(x, y - 1, 10, 5), 2, { closed: true, color: mix(TOMATO, INK, 0.2) });
        }
      }
    });
  }
  add('coin', [-20, -20, 20, 20], (o) => void o.block(ell(0, 0, 15), SUNFLOWER, { w: 4, shade: 0.45 }).p.line(ell(0, 0, 9), 2.2, { closed: true, color: mix(TOMATO, INK, 0.2) }));
  // The pot of gold: the number goes on its belly.
  for (const [name, c, band] of [['pot', GOLD, TOMATO], ['pot_dim', mix(mix(PAPER, INK, 0.3), SUNFLOWER, 0.2), PLUM]] as const) {
    add(name, [-84, -92, 84, 66], (o) => {
      o.block([-26, -46, -38, -74, -18, -64, 0, -78, 18, -64, 38, -74, 26, -46], c, { w: 5, shade: 0.2 });
      o.block([-22, -50, -54, -26, -74, 10, -62, 44, -26, 56, 26, 56, 62, 44, 74, 10, 54, -26, 22, -50], c, { w: 6, shade: 0.4 });
      o.line([-30, -46, 0, -40, 30, -46], 8, [1, 1], band);
    });
  }
}

/** A pigeon of the other sort: in a striped shirt and a mask. Feet at the origin; it looks to the right. */
function thieves(add: Add): void {
  const FEATHER = mix(mix(PAPER, INK, 0.42), TURQUOISE, 0.2);
  const NECK = mix(FEATHER, PINK, 0.5);
  const head = (o: Hand, x: number, y: number): void => {
    o.block(poly(x + 17, y - 9, x + 42, y + 4, x + 17, y + 9), SUNFLOWER, { w: 4, shade: 0 });
    o.block(ell(x, y, 25, 24), NECK, { w: 5, shade: 0.3 });
    // The mask, with its knot at the back.
    o.flat([x - 24, y - 12, x + 24, y - 12, x + 25, y + 6, x - 2, y + 9, x - 25, y + 5], INK).flat(poly(x - 20, y - 6, x - 42, y - 16, x - 34, y - 2), INK).flat(poly(x - 20, y - 2, x - 38, y + 10, x - 26, y + 8), INK);
    o.flat(ell(x + 9, y - 3, 9.5, 8), PAPER).flat(ell(x + 12, y - 2, 4.4), INK);
  };
  const legs = (o: Hand): void => {
    for (const x of [-10, 14]) o.line([x, -24, x - 2, -2, x + 16, 2], 11, [1, 0.8]).line([x, -24, x - 2, -2, x + 16, 2], 5, [1, 0.8], TOMATO);
  };
  const body = (o: Hand): void => {
    o.block([-42, -44, -96, -50, -96, -34, -50, -22], FEATHER, { w: 5, shade: 0.4 });
    const s = [-60, -48, -30, -78, 14, -84, 42, -62, 38, -30, 4, -14, -40, -20];
    o.block(s, PAPER, { w: 5.4, shade: 0.4 });
    o.within(s, () => { for (let i = 0; i < 5; i++) o.line([-62 + i * 23, -10, -50 + i * 23, -50, -48 + i * 25, -96], 9, [1, 1]); });
    o.edge(s, 5.4);
    o.block([-52, -56, -20, -66, 8, -56, 0, -38, -30, -32, -74, -36], FEATHER, { w: 4.6, shade: 0.4 }).line([-52, -46, -14, -44], 4, [0.4, 0.4]);
  };
  add('thief', [-104, -152, 90, 10], (o) => { legs(o); body(o); o.block([14, -70, 24, -104, 50, -104, 46, -60], NECK, { w: 5, shade: 0.2 }); head(o, 38, -118); });
  add('thief_peck', [-104, -100, 118, 12], (o) => { legs(o); body(o); o.block([20, -72, 48, -62, 70, -36, 50, -24, 22, -40], NECK, { w: 5, shade: 0.2 }); head(o, 66, -30); });
  add('thief_fly', [-108, -70, 112, 66], (o) => {
    o.block([-46, -4, -100, -22, -100, 14, -46, 18], FEATHER, { w: 5, shade: 0.3 });
    const s = [-62, 6, -30, -24, 20, -28, 48, -8, 36, 20, -4, 32, -44, 24];
    o.block(s, PAPER, { w: 5.4, shade: 0.4 });
    o.within(s, () => { for (let i = 0; i < 5; i++) o.line([-66 + i * 24, 40, -56 + i * 24, 0, -54 + i * 26, -40], 9, [1, 1]); });
    o.edge(s, 5.4);
    head(o, 58, -20);
  });
  // One wing, joined at the origin, stretched up.
  add('thief_wing', [-70, -122, 54, 14], (o) => {
    o.block([24, 4, 32, -44, 10, -108, -10, -112, -22, -90, -38, -86, -42, -58, -58, -48, -48, -18, -24, 8], mix(FEATHER, PAPER, 0.3), { w: 5, shade: 0.35 }).line([-14, -80, 0, -24], 4, [0.4, 0.6]).line([-34, -52, -10, -10], 4, [0.4, 0.6]);
  });
}

/** A hen on her way across. Feet at the origin; she looks to the right. */
function hens(add: Add): void {
  const hen = (o: Hand, flap: boolean): void => {
    for (const x of [-8, 10]) o.line([x, -22, x - 2, -2, x + 12, 0], 7, [1, 0.8]).line([x, -22, x - 2, -2, x + 12, 0], 3, [1, 0.8], SUNFLOWER);
    if (flap) o.block([-10, -46, -34, -92, -52, -98, -48, -76, -60, -70, -46, -52, -20, -34], PAPER, { w: 4.6, shade: 0.4 });
    o.block([-54, -74, -40, -82, -34, -58, -10, -56, 14, -62, 24, -92, 40, -96, 48, -82, 40, -46, 18, -20, -14, -16, -40, -30], PAPER, { w: 5, shade: 0.45 });
    o.block([24, -94, 22, -110, 31, -102, 36, -114, 41, -101, 50, -108, 46, -90], TOMATO, { w: 4, shade: 0 }).block(poly(47, -88, 64, -80, 47, -76), SUNFLOWER, { w: 4, shade: 0 }).flat(ell(48, -68, 5, 8), TOMATO);
    o.flat(ell(38, -84, 6), INK).flat(ell(40, -86, 2), PAPER);
    if (flap) o.block([-4, -44, 4, -96, 20, -112, 24, -90, 36, -88, 28, -64, 14, -38], PAPER, { w: 4.6, shade: 0.4 });
    else o.block([-26, -48, -4, -52, 12, -44, 2, -30, -18, -30], PAPER, { w: 4.4, shade: 0.5 });
  };
  add('hen', [-66, -122, 72, 8], (o) => hen(o, false));
  add('hen_flap', [-66, -122, 72, 8], (o) => hen(o, true));
}

function people(add: Add): void {
  // What the officer stands on.
  add('pedestal', [-86, -250, 86, 10], (o) => {
    const s = poly(-52, 0, 52, 0, 44, -214, -44, -214);
    o.block(s, PAPER, { shade: 0.35 });
    o.within(s, () => { for (let i = 0; i < 6; i++) o.flat(poly(-80, -10 - i * 74, 80, -60 - i * 74, 80, -24 - i * 74, -80, 26 - i * 74), TOMATO); });
    o.edge(s).block(rrect(-74, -240, 148, 30, 8), PAPER, { shade: 0.3 }).block(rrect(-66, -14, 132, 18, 6), PAPER, { shade: 0.3 });
  });
  add('paddle_stop', [-48, -112, 48, 10], (o) => {
    o.line([0, 4, 0, -30], 10, [1, 1]).line([0, 4, 0, -30], 4.6, [1, 1], WOOD);
    o.block(ell(0, -66, 42), TOMATO, { w: 5.4, shade: 0.3 }).p.line(ell(0, -66, 34), 3, { closed: true, color: PAPER });
    o.text('DUR', 0, -53, 36, 62, PAPER);
  });
  add('paddle_back', [-48, -112, 48, 10], (o) => {
    o.line([0, 4, 0, -30], 10, [1, 1]).line([0, 4, 0, -30], 4.6, [1, 1], WOOD);
    o.block(ell(0, -66, 42), MINT, { w: 5.4, shade: 0.3 });
  });
  add('cap_white', [-52, -40, 58, 14], (o) => {
    o.block([-44, 0, -48, -20, -30, -34, 4, -36, 36, -30, 46, -14, 42, 0], PAPER, { w: 5, shade: 0.35 }).block([-44, 2, -44, -8, 42, -8, 42, 2, 0, 6], TOMATO, { w: 4.4, shade: 0 });
    o.block([10, 0, 36, -4, 56, 6, 40, 11, 14, 8], PLUM, { w: 4.4, shade: 0 }).block(ell(2, -20, 7), SUNFLOWER, { w: 3.4, shade: 0 });
  });

  // The uncle's table: half a barrel, and the die for luck.
  add('barrel', [-80, -252, 80, 10], (o) => {
    for (const [y, c] of [[-122, WOOD], [0, mix(WOOD, TOMATO, 0.3)]] as const) {
      o.block([-54, y, -54, y, -66, y - 40, -66, y - 80, -54, y - 120, -54, y - 120, 54, y - 120, 54, y - 120, 66, y - 80, 66, y - 40, 54, y, 54, y], c, { shade: 0.5 });
      for (const k of [30, 90]) o.line([-64, y - k, 0, y - k + 6, 64, y - k], 7, [1, 1], DEEP);
    }
  });
  // What the bet is: so many more, and it doubles.
  for (const twice of [false, true]) add(twice ? 'bet_twice' : 'bet', [-106, -218, 106, 10], (o) => {
    o.line([0, 6, 0, -40], 12, [1, 1]).line([0, 6, 0, -40], 5.4, [1, 1], WOOD);
    o.board(-96, -210, 192, 176, PLUM, { r: 12, w: 6 }).flat(plate(-86, -116, 172, 72, 8), SUNFLOWER).p.line(plate(-86, -200, 172, 156, 8), 3, { closed: true, color: SUNFLOWER });
    // What it brings: some coins at first, then twice as much each time.
    if (twice) o.text('×2', 0, -58, 74, 150, TOMATO, { shadow: 4 });
    else for (const [x, y] of [[-34, -66], [0, -66], [34, -66], [-17, -84], [17, -84], [0, -101]] as const) o.block(ell(x, y, 21, 12), GOLD, { w: 4, shade: 0.4 }).p.line(ell(x, y - 1, 12, 6), 2, { closed: true, color: mix(TOMATO, INK, 0.2) });
  });
  add('gold_tooth', [-12, -10, 12, 14], (o) => void o.block(quad(-7, -5, 14, 14), GOLD, { w: 3.6, shade: 0.3 }));
  add('glint', [-34, -34, 34, 34], (o) => void o.block([0, -30, 0, -30, 5, -5, 30, 0, 30, 0, 5, 5, 0, 30, 0, 30, -5, 5, -30, 0, -30, 0, -5, -5], PAPER, { w: 3.6, shade: 0 }));

  // The wedding.
  add('drum', [-62, -58, 62, 58], (o) => {
    o.block(quad(-30, -50, 60, 100), TOMATO, { shade: 0.3 });
    for (let i = 0; i < 4; i++) o.line([-28, -46 + i * 26, 28, -34 + i * 26, -28, -20 + i * 26], 3, [1, 1], PAPER);
    for (const s of [-1, 1]) o.block(ell(s * 32, 0, 20, 52), BUTTER, { w: 5, shade: 0.3 });
  });
  add('stick', [-14, -70, 16, 8], (o) => void o.line([0, 0, 2, -52], 9, [1, 1]).line([0, 0, 2, -52], 4, [1, 1], WOOD).block(ell(2, -54, 8), PAPER, { w: 3.6, shade: 0 }));
  add('zurna', [-12, -16, 108, 16], (o) => void o.block([0, -5, 60, -7, 88, -14, 102, -14, 102, 14, 88, 14, 60, 7, 0, 5], WOOD, { w: 4.6, shade: 0.3 }).line([20, 0, 56, 0], 3.4, [1, 1], SUNFLOWER));
  add('bunting', [-330, -14, 330, 66], (o) => {
    o.line([-326, 0, -160, 18, 0, 24, 160, 18, 326, 0], 4, [1, 1]);
    for (let i = 0; i < 13; i++) {
      const x = -300 + i * 50;
      const y = 24 - 24 * (x / 326) ** 2;
      o.block(poly(x - 17, y, x + 17, y, x, y + 34), [TOMATO, SUNFLOWER, TURQUOISE, PAPER, PINK][i % 5]!, { w: 3.6, shade: 0 });
    }
  }, 0.9);
  add('bouquet', [-34, -44, 34, 26], (o) => {
    o.block(poly(-8, 0, 8, 0, 4, 22, -4, 22), TURQUOISE, { w: 3.6, shade: 0 });
    ([[-16, -10, PINK], [14, -12, TOMATO], [0, -26, PAPER], [-2, -6, SUNFLOWER]] as const).forEach(([x, y, c]) => void o.block(lumps(x, y, 14, 13, 5, x + 20, 0.2), c, { w: 3.6, shade: 0.3 }));
  });

  // The school: a bell on a post, and its sign.
  add('school', [-128, -470, 128, 10], (o) => {
    o.line([0, 0, 0, -440], 15, [1, 1]).line([0, 0, 0, -440], 7, [1, 1], TURQUOISE);
    o.board(-112, -404, 224, 92, SUNFLOWER, { r: 14, w: 6, shade: 0.3 });
    o.text('OKUL', 0, -336, 74, 190, TOMATO, { shadow: 3.5 });
    o.line([0, -440, 62, -440, 62, -452], 9, [1, 1]);
  });
  add('bell', [-40, -6, 40, 76], (o) => {
    o.line([0, 0, 0, 14], 6, [1, 1]).block(ell(0, 62, 9), PLUM, { w: 4, shade: 0 });
    o.block([-10, 8, 10, 8, 22, 26, 26, 50, 36, 60, -36, 60, -26, 50, -22, 26], GOLD, { w: 5, shade: 0.45 });
  });
}

/** Figures for the sheet's own numbers: paper with an ink edge. Their feet are at y = 0, and they are 72 high. */
export const FIGURES = '0123456789.,KMB×+';
export const FIGURE_WIDTH: Readonly<Record<string, number>> = { '1': 33, '.': 21, ',': 21, M: 66, K: 54, '×': 44, '+': 44 };

/** The stops by the sea. */
function beach(add: Add): void {
  // Looks to the left; its middle is at the origin.
  add('wasp', [-66, -50, 66, 54], (o) => {
    const s = [-20, -30, 14, -34, 44, -16, 60, 8, 40, 26, 8, 28, -20, 18];
    o.block(s, SUNFLOWER, { w: 5, shade: 0.5 });
    o.within(s, () => {
      for (const x of [-2, 18, 37]) o.flat([x, -40, x + 9, -40, x + 12, 0, x + 6, 34, x - 5, 34, x + 1, 0], INK);
    });
    o.edge(s, 5).line([56, 8, 66, 18], 5, [1, 0.2]);
    o.block(ell(-32, -6, 23, 22), SUNFLOWER, { w: 5, shade: 0.4 });
    for (const [x, y] of [[-42, -10], [-26, -12]] as const) o.block(ell(x, y, 9.5, 11), PAPER, { w: 3.6, shade: 0 }).flat(ell(x - 3, y + 2, 4), INK);
    o.line([-52, -24, -35, -17], 5, [1, 1]).line([-32, -19, -17, -27], 5, [1, 1]);
    o.line([-46, 7, -36, 4, -26, 8], 3.6, [1, 1]).line([-38, -27, -46, -46], 3.6, [1, 1]).line([-27, -28, -26, -48], 3.6, [1, 1]);
    for (const x of [-10, 4, 18]) o.line([x, 24, x - 6, 38, x - 1, 48], 3.6, [1, 1]);
  }, 1.3);
  add('wing', [-14, -66, 62, 8], (o) => void o.block([0, 0, 0, 0, 14, -40, 40, -60, 56, -48, 44, -20], mix(PAPER, TURQUOISE, 0.18), { w: 4, shade: 0 }).line([10, -14, 36, -42], 2.6, [1, 0.5]));
  add('jam', [-52, -40, 52, 26], (o) => {
    o.block(quad(-46, -10, 92, 26), BUTTER, { w: 4.6, shade: 0.4 }).block(lumps(0, -10, 44, 11, 8, 4, 0.2), TOMATO, { w: 4, shade: 0 }).block(quad(-44, -34, 88, 22), BUTTER, { w: 4.6, shade: 0.3 });
    o.block([18, -8, 30, -8, 28, 12, 22, 18, 17, 10], TOMATO, { w: 3.4, shade: 0 });
  });
  add('ouch', [-70, -70, 70, 70], (o) => {
    const s: number[] = [];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const k = i % 2 ? 1 : 0.55;
      s.push(Math.cos(a) * 64 * k, Math.sin(a) * 64 * k);
    }
    o.block(poly(...s), TOMATO, { w: 5, shade: 0 }).text('AY!', 0, 14, 44, 84, PAPER, { shadow: 3 });
  });
  // The bridge. Its deck lies on the pillars; the origin is the middle of its lower edge.
  add('deck', [-420, -176, 420, 22], (o) => {
    o.block(quad(-404, -150, 808, 142), STONE, { w: 7, shade: 0.35 });
    for (let r = 0; r < 3; r++) {
      const y = -150 + r * 34;
      if (r) o.line([-400, y, 400, y], 3.4, [1, 1]);
      for (let i = 0; i < 10; i++) o.line([-380 + i * 84 + (r % 2) * 40, y, -380 + i * 84 + (r % 2) * 40, y + 34], 3.4, [1, 1]);
    }
    o.block(quad(-414, -170, 828, 24), BUTTER, { w: 6, shade: 0.3 });
    const edge = quad(-410, -48, 820, 44);
    o.block(edge, SUNFLOWER, { w: 6.5, shade: 0 });
    o.within(edge, () => {
      for (let i = -1; i < 14; i++) o.flat(poly(-410 + i * 62, -4, -380 + i * 62, -4, -350 + i * 62, -48, -380 + i * 62, -48), INK);
    });
    o.edge(edge, 6.5);
  }, 0.9);
  add('pillar', [-74, -560, 74, 12], (o) => {
    o.block(poly(-52, -556, 52, -556, 60, 0, -60, 0), STONE, { w: 6.5, shade: 0.5 });
    for (let r = 1; r < 11; r++) {
      const y = -r * 50;
      o.line([-58, y, 58, y], 3.4, [1, 1]).line([(r % 2 ? -14 : 20), y, (r % 2 ? -14 : 20), y + 50], 3.4, [1, 1]);
    }
  }, 0.8);
  add('height', [-84, -84, 84, 84], (o) => {
    o.block(ell(0, 0, 76, 76, 0, 20), TOMATO, { w: 6.5, shade: 0.3 }).block(ell(0, 0, 57, 57, 0, 20), PAPER, { w: 4.5, shade: 0 });
    o.text('3,20', 0, 17, 52, 96, INK, {});
    for (const s of [-1, 1]) o.flat(poly(-12, s * 30, 12, s * 30, 0, s * 44), INK);
  });
  add('bulb', [-24, -24, 24, 24], (o) => void o.block(ell(0, 0, 18), DEEP, { w: 5, shade: 0.3 }));
  add('bulb_lit', [-40, -40, 40, 40], (o) => {
    for (let i = 0; i < 8; i++) o.line([Math.cos(i * 0.785) * 26, Math.sin(i * 0.785) * 26, Math.cos(i * 0.785) * 36, Math.sin(i * 0.785) * 36], 4.4, [1, 0.4]);
    o.block(ell(0, 0, 19), SUNFLOWER, { w: 5, shade: 0 }).flat(ell(-6, -7, 5, 4), PAPER);
  });
  // In the tunnel.
  add('lantern', [-60, -30, 60, 96], (o) => {
    o.line([0, -28, 0, 4], 7, [1, 1]).block([-30, 10, -18, 0, 18, 0, 30, 10], PLUM, { w: 5, shade: 0 }).block(ell(0, 38, 25, 32), SUNFLOWER, { w: 5, shade: 0 }).flat(ell(-8, 28, 6, 9), PAPER);
    for (const x of [-10, 10]) o.line([x, 10, x * 1.2, 38, x, 68], 3.4, [1, 1]);
    o.line([-25, 38, 25, 38], 3.4, [1, 1]).block(quad(-16, 66, 32, 12), PLUM, { w: 4.4, shade: 0 });
  });
  add('bat', [-52, -34, 52, 30], (o) => {
    o.block([0, -14, 8, -28, 14, -10, 48, -22, 40, 8, 26, 0, 14, 16, 0, 8, -14, 16, -26, 0, -40, 8, -48, -22, -14, -10, -8, -28], PLUM, { w: 4, shade: 0 });
    for (const s of [-1, 1]) o.flat(ell(s * 6, -4, 4, 5), PAPER).flat(ell(s * 6, -3, 2), INK);
  });
}

function signs(add: Add): void {
  // The edges are pictures of their own: they lie under all figures of a number.
  for (const c of FIGURES) add(`d${c}`, [-6, -84, 72, 22], (o) => void o.p.text(c, 32, 0, 92, PAPER, { slip: 0 }));
  for (const c of FIGURES) add(`e${c}`, [-14, -92, 80, 30], (o) => void o.p.text(c, 32, 0, 92, INK, { outline: 13, slip: 0 }));
  // Honks, as they are written here.
  for (const [name, text, color] of [['dut', 'DÜÜT!', TOMATO], ['daat', 'DAAAT!', DEEP], ['bip', 'Bİ-BİP!', PLUM]] as const) {
    add(name, [-150, -78, 150, 78], (o) => {
      const s: number[] = [];
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2;
        const k = i % 2 ? 1 : 0.76 + 0.06 * Math.sin(i * 7);
        s.push(Math.cos(a) * 144 * k, Math.sin(a) * 72 * k);
      }
      o.block(poly(...s), PAPER, { w: 5.4, shade: 0.3 }).text(text, 0, 18, 60, 190, color, { shadow: 3 });
    }, 0.9);
  }
  add('fine', [-86, -44, 86, 44], (o) => void o.block(poly(-78, -30, 74, -38, 80, 30, -74, 38), PAPER, { w: 5, shade: 0.3 }).text('CEZA', 0, 18, 50, 130, TOMATO, { shadow: 2.6 }));
  add('my_stop', [-104, -40, 104, 50], (o) => {
    const s = plate(-98, -34, 196, 56, 22);
    o.block(poly(-30, 16, 2, 16, -34, 44), PAPER, { w: 4.4, shade: 0 }).flat(s, PAPER).edge(s, 4.4).flat(poly(-26, 10, -2, 10, -26, 28), PAPER);
    o.text(MY_STOP, 0, 6, 34, 170, INK, { font: 'Tabela Text' });
  });
  // The names, on a painted board that swings in; and on a plank below it what to do there.
  const FIELD = [TOMATO, TURQUOISE, PINK, SUNFLOWER, TURQUOISE, SUNFLOWER, PLUM, PAPER, PINK, SUNFLOWER, TOMATO, PLUM] as const;
  [...MOODS, ...ACT2.moods, ...ACT3.moods].filter((m) => m.name !== '').forEach((m, i) => {
    const color = FIELD[i % FIELD.length]!;
    const dark = color === TOMATO || color === TURQUOISE || color === PLUM;
    const wide = nameWidth(m);
    const plank = Math.min(wide - 30, 60 + m.about.length * 21);
    add(`name_${m.id}`, [-wide / 2 - 14, -92, wide / 2 + 14, 142], (o) => {
      for (const s of [-1, 1]) o.line([s * wide * 0.36, -90, s * wide * 0.36, -50], 5, [1, 1]).line([s * plank * 0.4, 56, s * plank * 0.4, 82], 5, [1, 1]);
      o.board(-plank / 2, 78, plank, 56, PAPER, { r: 10, w: 5.4, shade: 0.25 }).text(m.about, 0, 118, 38, plank - 34, INK, { font: 'Tabela Text' });
      o.board(-wide / 2, -54, wide, 116, color, { r: 18, w: 7, shade: 0.35 });
      o.p.line(plate(-wide / 2 + 12, -42, wide - 24, 92, 12), 3, { closed: true, color: dark ? SUNFLOWER : TOMATO });
      o.text(m.name, 0, 30, 82, wide - 56, dark ? PAPER : TOMATO, { shadow: 5 });
    }, 0.95);
  });
}

/** Of the board with the name of a stop. */
export const nameWidth = (m: { name: string; about: string }): number => Math.min(660, Math.max(90 + m.name.length * 40, 90 + m.about.length * 21));

type Box = readonly [number, number, number, number];
type Add = (name: string, box: Box, draw: (o: Hand) => void, scale?: number) => void;

export function paintMoods(at: PicAtlas<string>): void {
  const add: Add = (name, box, draw, scale = 1.1) => at.add(name, box, (p) => draw(new Hand(p, INK, W, 0.8)), scale);
  vehicles(add);
  rain(add);
  photo(add);
  money(add);
  thieves(add);
  hens(add);
  beach(add);
  people(add);
  signs(add);
  inside(add);
}
