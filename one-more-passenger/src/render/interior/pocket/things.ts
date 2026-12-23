import { type PicAtlas, toned } from '../../ink.ts';
import { ell, type Hand, poly, quad, rrect } from '../../street/kit.ts';
import { thingOf, tube } from '../../street/noon/things.ts';
import { paintParcels } from '../plush/far.ts';
import { BRASS, BUTTER, CRUST, DEEP, GOLD, ICE, INK, LILAC, MINT, mix, PAPER, PLUM, ROSE, SEA, SUNFLOWER, TOMATO, TURQUOISE, WOOD } from './colors.ts';
import { knob } from './far.ts';

/** Left pocket, button square, under the lining. */
export const NAMES = ['SOL CEP', 'DÜĞME MEYDANI', 'ASTAR ALTI'] as const;

/** What stands on the ribbon, in full ink. Origin: middle of the foot. */
export function paintThings(at: PicAtlas<string>): void {
  const thing = thingOf(at);

  // The sign of the stop: a hat pin, and a button nobody misses.
  thing('pole', [-74, -462, 74, 12], (o) => {
    tube(o, [0, 0, 1, -200, 0, -440], 7, ICE);
    o.block([-34, 4, -34, 4, -26, -22, 26, -22, 34, 4, 34, 4], TOMATO, { w: 6, shade: 0.5 });
    o.block(ell(0, -392, 54, 54, 0, 18), SUNFLOWER, { shade: 0.5 }).p.line(ell(0, -392, 43, 43, 0, 18), 4, { closed: true, press: 0, color: INK });
    o.flat(rrect(-25, -412, 44, 34, 8), INK).flat(poly(17, -400, 28, -396, 28, -378, 17, -378), INK);
    for (const x of [-12, 12]) o.flat(ell(x, -376, 7), INK).flat(ell(x, -376, 3), SUNFLOWER);
    for (const x of [-19, -5, 9]) o.flat(rrect(x, -405, 10, 11, 2), SUNFLOWER);
    o.block(ell(0, -450, 9), ICE, { w: 5, shade: 0 });
    o.board(-46, -332, 92, 60, PAPER, { w: 5.5, shade: 0.3 }).text('DURAK', 0, -295, 23, 78, TOMATO);
    for (let i = 0; i < 5; i++) o.line([-34 + i * 15, -283, -25 + i * 15, -283], 3, [1, 1], TOMATO);
  }, 1.1);

  const label = (o: Hand, i: number, y: number): void => {
    const [bg, fg] = [[TURQUOISE, PAPER], [SUNFLOWER, TOMATO], [PAPER, DEEP]][i] as [number, number];
    o.board(20 - 158, y - 27, 316, 52, bg, { w: 6, shade: 0.2, r: 5 });
    for (let k = 0; k < 21; k++) for (const v of [-19, 17]) o.line([20 - 146 + k * 14, y + v, 20 - 138 + k * 14, y + v], 2.6, [1, 1], fg);
    o.text(NAMES[i]!, 20, y + 11, 33, 280, fg, { shadow: 2 });
  };
  const stick = (o: Hand, x: number, y: number, y1: number): void => tube(o, [x, y, x, y1], 12, WOOD);

  // I. A ticket on four matches: whoever waits here has paid.
  thing('shelter0', [-268, -352, 268, 12], (o) => {
    const pane = quad(-206, -240, 412, 210);
    o.flat(pane, mix(LILAC, PAPER, 0.35)).p.tone(pane, PLUM, (_x, y) => 0.5 * Math.max(0, (y + 160) / 140), { slip: 0 });
    for (let i = 0; i < 9; i++) o.line([-196 + i * 49, -238, -196 + i * 49, -34], 2.8, [1, 1], mix(LILAC, PLUM, 0.4));
    o.edge(pane, 5);
    // A bench: two pills and a paper clip.
    o.block(rrect(-160, -82, 320, 26, 13), ICE, { w: 5, shade: 0.4 }).block([-160, -69, -150, -82, 0, -82, 0, -82, 0, -56, 0, -56, -150, -56], TOMATO, { w: 5, shade: 0.4 });
    for (const x of [-120, 120]) o.line([x, -56, x, -4], 8, [1, 1]);
    for (const x of [-222, 222]) stick(o, x, 2, -262);
    const roof: number[] = [-256, -262, -256, -262, -262, -330];
    for (let i = 0; i < 9; i++) roof.push(-256 + i * 64, -330, -224 + i * 64 - 16, i < 8 ? -322 : -330);
    roof.push(262, -330, 256, -262, 256, -262);
    o.block([-256, -262, -256, -262, -262, -332, -262, -332, 262, -332, 262, -332, 256, -262, 256, -262], BUTTER, { shade: 0.4 });
    for (let i = 0; i < 14; i++) o.flat(ell(-247 + i * 38, -332, 7), INK);
    o.line([-250, -270, 250, -270], 2.6, [1, 1], TOMATO).text('BİLET', -206, -318 + 14, 24, 80, TOMATO).text('No 000034', 206, -318 + 12, 20, 90, TOMATO, { font: 'Tabela Text' });
    label(o, 0, -290);
  });
  // II. Half a walnut: the best roof there is, once the inside has been eaten.
  thing('shelter1', [-268, -352, 268, 12], (o) => {
    const pane = quad(-206, -236, 412, 206);
    o.flat(pane, mix(MINT, PAPER, 0.3)).p.tone(pane, SEA, (_x, y) => 0.5 * Math.max(0, (y + 160) / 140), { slip: 0 });
    for (let r = 0; r < 4; r++) for (let i = 0; i < 8; i++) for (const [dx, dy] of [[-5, -5], [5, -5], [-5, 5], [5, 5]] as const) o.flat(ell(-176 + i * 50 + (r % 2) * 24 + dx, -206 + r * 48 + dy, 2.8), SEA);
    o.edge(pane, 5);
    o.box(-186, -84, 372, 16, WOOD, { w: 5, shade: 0.3 });
    for (const x of [-120, 0, 120]) o.block(ell(x, -40, 26, 30), x ? ROSE : SUNFLOWER, { w: 5, shade: 0.5 });
    for (const x of [-222, 222]) stick(o, x, 2, -252);
    const nut = [-262, -244, -262, -244, -250, -296, -170, -332, 0, -344, 170, -332, 250, -296, 262, -244, 262, -244, 0, -236];
    o.block(nut, CRUST, { shade: 0.6 }).within(nut, () => {
      for (let i = 0; i < 13; i++) o.line([-240 + i * 40, -250, -226 + i * 38, -282, -236 + i * 40, -300, -190 + i * 34, -340], 4, [0.6, 0.5], mix(CRUST, INK, 0.45));
    }).edge(nut);
    label(o, 1, -278);
  });
  // III. A handkerchief with somebody's letters.
  thing('shelter2', [-274, -352, 274, 12], (o) => {
    const pane = quad(-206, -240, 412, 210);
    o.flat(pane, mix(ROSE, PAPER, 0.5)).p.tone(pane, ROSE, (_x, y) => 0.6 * Math.max(0, (y + 160) / 140), { slip: 0 });
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) o.line([-180 + i * 66 + (r % 2) * 30, -200 + r * 56, -160 + i * 66 + (r % 2) * 30, -190 + r * 56], 5, [0.6, 0.6], TOMATO);
    o.edge(pane, 5);
    o.line([-190, -58, -206, -70, -190, -82, 190, -82, 206, -70, 190, -58, -150, -58, -164, -68, -150, -74, 150, -74], 9, [1, 1]).line([-190, -58, -206, -70, -190, -82, 190, -82, 206, -70, 190, -58, -150, -58, -164, -68, -150, -74, 150, -74], 4, [1, 1], ICE);
    for (const x of [-140, 140]) o.line([x, -58, x, -4], 8, [1, 1]);
    for (const x of [-222, 222]) stick(o, x, 2, -280);
    const cloth = [-266, -250, -240, -318, -222, -326, 0, -306, 222, -326, 240, -318, 266, -250, 222, -272, 160, -262, 80, -270, 0, -262, -80, -270, -160, -262, -222, -272];
    o.block(cloth, ICE, { shade: 0.45 }).p.line([-250, -266, -222, -286, -80, -284, 0, -276, 80, -284, 222, -286, 250, -266], 3.4, { color: TURQUOISE });
    label(o, 2, -288);
  });

  // ------------------------------------------------------------------------------------------------------ small things
  // A burning match for a lamp: the flame is drawn live, 252 above the foot.
  thing('torch', [-34, -262, 34, 12], (o) => {
    o.block(ell(0, -4, 26, 13), PLUM, { w: 5.5, shade: 0.4 });
    tube(o, [0, -8, 2, -120, 0, -222], 11, WOOD);
    o.line([1, -180, 0, -224], 11, [0.5, 1]).block(ell(0, -232, 14, 18), mix(TOMATO, INK, 0.5), { w: 5, shade: 0 });
  });
  thing('change', [-120, -120, 130, 12], (o) => {
    for (let i = 0; i < 4; i++) o.box(-104 + (i % 2) * 8, -20 - i * 20, 124, 20, i % 2 ? GOLD : BRASS, { w: 5, shade: 0.5 });
    o.block(ell(78, -46, 46, 47, 0, 16), mix(PAPER, TURQUOISE, 0.4), { shade: 0.5 }).text('5', 78, -24, 60, 50, DEEP);
  });
  thing('pin', [-140, -120, 140, 12], (o) => {
    // A safety pin. It is open: be careful.
    const w = [-112, -22, -128, -46, -108, -66, -86, -48, -104, -26, -40, -14, 90, -8];
    o.p.line(w, 15, { ends: [1, 1] }).line([-100, -62, -20, -88, 88, -112], 13, { ends: [1, 0.5] }).line(w, 7, { ends: [1, 1], color: MINT }).line([-100, -62, -20, -88, 84, -110], 6, { ends: [1, 0.4], color: MINT });
    o.block([82, 4, 78, -40, 104, -52, 130, -36, 130, 4], TOMATO, { w: 6, shade: 0.5 });
  });
  thing('crumbs', [-120, -90, 120, 12], (o) => {
    for (const [x, y, r] of [[-66, -30, 42], [30, -24, 34], [92, -12, 18]] as const) {
      o.block([x - r, y + r * 0.7, x - r * 1.1, y - r * 0.2, x - r * 0.3, y - r, x + r * 0.7, y - r * 0.8, x + r * 1.1, y, x + r * 0.8, y + r * 0.8], CRUST, { w: 6, shade: 0.6 });
      o.block(ell(x - r * 0.2, y - r * 0.2, r * 0.26, r * 0.16, 0.5), BUTTER, { w: 3.6, shade: 0 });
    }
  });
  thing('buttons', [-130, -128, 130, 12], (o) => {
    knob(o, -54, -56, 56, ROSE, INK, PAPER);
    knob(o, 60, -40, 40, SUNFLOWER, INK, TOMATO);
  });

  // ------------------------------------------------------------------------------------------------------- close to the eye
  // A loose thread with a sequin.
  thing('tasselNear', [-70, 0, 70, 460], (o) => {
    o.line([0, 0, 12, 160, -8, 300, 0, 380], 13, [1, 1]).line([0, 0, 12, 160, -8, 300, 0, 380], 6, [1, 1], SUNFLOWER);
    o.block(ell(0, 412, 40, 40, 0, 16), TURQUOISE, { w: 9, shade: 0.5 }).block(ell(0, 412, 9), INK, { w: 3, shade: 0 });
  }, 0.6);
  // Lining that has no other place to go.
  thing('pad', [-330, -560, 330, 560], (o) => {
    const s = [-320, -556, -320, -556, -40, -500, 180, -330, 280, -120, 300, 0, 280, 120, 180, 330, -40, 500, -320, 556, -320, 556];
    const c = mix(PLUM, ROSE, 0.2);
    o.block(s, c, { w: 11, shade: 0.3 }).within(s, () => {
      for (let i = 0; i < 9; i++) o.line([-330, -500 + i * 124, 20, -470 + i * 118, 330, -420 + i * 106], 34, [1, 0.5], mix(c, INK, 0.36)).line([-330, -478 + i * 124, 20, -450 + i * 118, 330, -402 + i * 106], 5, [1, 0.5], mix(TURQUOISE, PLUM, 0.3));
      o.p.tone(s, toned(c), (x) => 0.7 * Math.max(0, (x - 20) / 260), { slip: 0 });
      for (let i = 0; i < 17; i++) { const a = -1.2 + i * 0.15; o.line([Math.cos(a) * 268 - 6, Math.sin(a) * 420, Math.cos(a) * 240 - 6, Math.sin(a) * 392], 13, [1, 1], SUNFLOWER); }
    }).edge(s, 11);
  }, 0.55);
  // Fluff.
  for (let k = 0; k < 2; k++) thing(`lint${k}`, [-20, -20, 20, 20], (o) => {
    o.flat(ell(0, 0, 8, 6, 0, 9), k ? LILAC : MINT);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + k * 0.4;
      const r = 10 + ((i * 7 + k * 3) % 5) * 1.6;
      o.p.line([Math.cos(a) * 3, Math.sin(a) * 3, Math.cos(a + 0.5) * r * 0.7, Math.sin(a + 0.5) * r * 0.7, Math.cos(a + 0.9) * r, Math.sin(a + 0.9) * r], 2.6, { color: k ? LILAC : MINT, ends: [1, 0.4] });
    }
  });
  // Numbers for the tape measure.
  for (let i = 0; i < 10; i++) thing(`n${i}`, [-20, -46, 20, 6], (o) => void o.text(String(i), 0, 0, 52, 36, INK));
  paintParcels(at, 2);
}
