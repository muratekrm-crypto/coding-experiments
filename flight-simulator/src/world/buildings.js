// Building system shared by the city, villages and airport:
//  - a facade texture array (26 styles) drawn at true storey heights and bay widths,
//  - one building shader for walls / shop fronts / parapets / roofs of boxes, octagons and round towers,
//  - pitched-roof prisms, ground planes (lawns, paving) with world-space texturing, merged small props,
//  - spatially batched instancing with per-cell culling and quality-dependent draw distances.
import * as THREE from 'three';
import { scene, MAX_ANISO, quality } from '../core/engine.js';
import { reg } from '../core/materials.js';
import { canvasTex, normalCanvas, texFromCanvas, bake2D } from '../render/textures.js';
import { mulberry32, clamp } from '../core/util.js';

/* ======================= facade styles ======================= */
/* Each style is one 512×1024 layer: 4 bays × 4 storeys at real size (tileW × tileH metres). Ground-floor styles are
   stretched over each building's ground-floor band. Alpha = glazing (1 = window that can light up at night). */
export const FS = {}, FSL = [];
const FW = 512, FH = 1024;
function style(name, o, draw) { o.name = name; o.i = FSL.length; o.tileH = o.tileH || o.storey * 4; o.storey = o.storey || o.tileH; o.draw = draw; FSL.push(o); FS[name] = o; }
{
  const glass = (t = '#5f7a94', b = '#1e2b37') => [t, b];
  const brick = (a, base, mortar) => { a.fill(base, 0, .72); a.noise(9000, .07, 2); for (let y = 0; y < a.tileH; y += .075) a.rm(0, y, a.tileW, y + .013, mortar, 0, .64); };
  const siding = (a, base) => { a.fill(base, 0, .7); a.noise(2500, .03, 3); for (let y = 0; y < a.tileH; y += .18) { a.rm(0, y, a.tileW, y + .03, 'rgba(0,0,0,.13)', 0, .6); a.rm(0, y + .03, a.tileW, y + .06, 'rgba(255,255,255,.14)', 0, .76); } };
  const ribs = (a, base) => { a.fill(base, 0, .7); for (let x = 0; x < a.tileW; x += .25) { a.rm(x, 0, x + .08, a.tileH, 'rgba(0,0,0,.12)', 0, .55); a.rm(x + .08, 0, x + .13, a.tileH, 'rgba(255,255,255,.13)', 0, .82); } a.noise(2500, .04, 3); };
  const DOORS = ['#1f2d4a', '#2b4a34', '#6e1f24', '#1b1b1d', '#3c5a6b', '#5a3a5e', '#7a5a2a'];
  const win = (a, x, y, w, h, frame, gl, bars = true) => { a.rm(x, y, x + w, y + h, frame, 0, .6); a.rm(x + .07, y + .07, x + w - .07, y + h - .07, gl, 1, .36);
    if (bars) { a.rm(x + w / 2 - .03, y + .07, x + w / 2 + .03, y + h - .07, frame, 0, .6); a.rm(x + .07, y + h * .52, x + w - .07, y + h * .52 + .06, frame, 0, .6); } };
  // offices (4.0 / 3.9 m storeys)
  const curtain = (frame, vt, vb, st, sb, pitch = 1.5) => a => { a.fill(frame, 0, .8);
    const nb = Math.round(12 / pitch);
    for (let s = 0; s < 4; s++) { const f = s * 4; for (let c = 0; c < nb; c++) { const x0 = c * pitch + .05, x1 = (c + 1) * pitch - .05;
      a.rm(x0, f + .05, x1, f + 1.05, [st, sb], 0, .6); a.rm(x0, f + 1.12, x1, f + 3.95, [vt, vb], 1, .5); } }
    a.noise(900, .035, 2); };
  style('cw_blue', { tileW: 12, storey: 4, lit: [8, 4], rough: .3, metal: .45, litFrac: .34, warm: .25, wall: '#8e979f' }, curtain('#8d969e', '#6e8fae', '#23374d', '#3b4d5e', '#2a3947'));
  style('cw_dark', { tileW: 12, storey: 4, lit: [8, 4], rough: .28, metal: .4, litFrac: .3, warm: .3, wall: '#34373b' }, curtain('#2f3236', '#5a5c5c', '#15171a', '#2c2d2f', '#1c1d20'));
  style('cw_green', { tileW: 12, storey: 4, lit: [8, 4], rough: .3, metal: .45, litFrac: .34, warm: .25, wall: '#a7b0b3' }, curtain('#aab3b6', '#86a8ab', '#2b4a52', '#5a7577', '#3c5658'));
  style('cw_bronze', { tileW: 12, storey: 4, lit: [4, 4], rough: .3, metal: .5, litFrac: .32, warm: .4, wall: '#5a4a3a' }, curtain('#4d3f31', '#8a7a62', '#2e261d', '#3d3228', '#261f18', 3));
  style('office_ribbon', { tileW: 12, storey: 3.9, lit: [8, 4], rough: .8, metal: 0, litFrac: .3, warm: .3, wall: '#c9c5bc' }, a => {
    a.fill('#cbc7be', 0, .72); a.noise(5000, .06, 3);
    for (let s = 0; s < 4; s++) { const f = s * 3.9; a.rm(0, f + 1, 12, f + 3.05, '#3a4046', 0, .45);
      for (let c = 0; c < 8; c++) a.rm(c * 1.5 + .06, f + 1.06, (c + 1) * 1.5 - .06, f + 3, glass('#627e98', '#1f2d3b'), 1, .38);
      a.rm(0, f + 3.05, 12, f + 3.13, '#e2ded6', 0, .9); } });
  style('office_stone', { tileW: 12, storey: 3.9, lit: [4, 4], rough: .78, metal: 0, litFrac: .3, warm: .45, wall: '#d4ccb8' }, a => {
    a.fill('#d6cfbd', 0, .74); a.noise(6000, .05, 3);
    for (let y = 0; y < 15.6; y += .6) a.rm(0, y, 12, y + .025, 'rgba(0,0,0,.10)', 0, .66);
    for (let s = 0; s < 4; s++) for (let c = 0; c < 4; c++) { const f = s * 3.9, x = c * 3 + .65;
      a.rm(x - .08, f + .82, x + 1.78, f + 3.28, '#8f8878', 0, .55); a.rm(x, f + .9, x + 1.7, f + 3.2, glass('#5d7893', '#1c2a38'), 1, .4);
      a.rm(x + .83, f + .9, x + .87, f + 3.2, '#2b2e31', 0, .5); a.rm(x - .15, f + .78, x + 1.85, f + .86, '#e6e0d2', 0, .9); } });
  style('office_grid', { tileW: 12, storey: 3.9, lit: [6, 4], rough: .82, metal: 0, litFrac: .28, warm: .35, wall: '#bdbab1' }, a => {
    a.fill('#bebab0', 0, .8); a.noise(5000, .06, 3);
    for (let s = 0; s < 4; s++) for (let c = 0; c < 6; c++) { const f = s * 3.9, x = c * 2;
      a.rm(x + .28, f + 1, x + 1.72, f + 3.35, '#6f6c66', 0, .5); a.rm(x + .34, f + 1.04, x + 1.66, f + 3.3, glass('#56708a', '#18242f'), 1, .3); } });
  // flats (3.1 m storeys, 3.4 m bays)
  style('res_brick', { tileW: 13.6, storey: 3.1, lit: [4, 4], rough: .88, metal: 0, litFrac: .42, warm: .8, wall: '#8a4c3a' }, a => {
    brick(a, '#8c4b39', 'rgba(225,215,200,.35)');
    for (let s = 0; s < 4; s++) for (let c = 0; c < 4; c++) { const f = s * 3.1, x = c * 3.4 + 1.05;
      a.rm(x - .12, f + 2.62, x + 1.42, f + 2.8, '#d9d2c3', 0, .88); a.rm(x - .1, f + .78, x + 1.4, f + .86, '#d9d2c3', 0, .9); win(a, x, f + .86, 1.3, 1.74, '#f0ede6', glass()); } });
  style('res_render', { tileW: 13.6, storey: 3.1, lit: [4, 4], rough: .86, metal: 0, litFrac: .45, warm: .85, wall: '#e4ddcf' }, a => {
    a.fill('#e6dfd1', 0, .74); a.noise(7000, .04, 4);
    for (let s = 0; s < 4; s++) { const f = s * 3.1; a.rm(0, f + 3, 13.6, f + 3.1, '#d2cabb', 0, .85);
      for (let c = 0; c < 4; c++) { const x = c * 3.4 + 1.1, sh = ['#3f5a52', '#4a5663', '#6b4a3a', '#556b4a'][(a.r() * 4) | 0];
        a.rm(x - .62, f + .9, x - .02, f + 2.45, sh, 0, .8); a.rm(x + 1.22, f + .9, x + 1.82, f + 2.45, sh, 0, .8);
        win(a, x, f + .9, 1.2, 1.55, '#ece8e0', glass()); a.rm(x - .1, f + .84, x + 1.3, f + .9, '#cfc7b8', 0, .9); } } });
  style('res_modern', { tileW: 13.6, storey: 3.1, lit: [4, 4], rough: .7, metal: 0, litFrac: .48, warm: .75, wall: '#dcdcd8' }, a => {
    a.fill('#dededa', 0, .76); a.noise(4000, .035, 3);
    for (let s = 0; s < 4; s++) { const f = s * 3.1; for (let c = 0; c < 4; c++) { const x = c * 3.4 + .35;
      a.rm(x, f + .12, x + 2.7, f + 2.75, '#3b3f44', 0, .5); a.rm(x + .05, f + .17, x + 2.65, f + 2.7, glass('#6b8599', '#223140'), 1, .36);
      a.rm(x + 1.32, f + .17, x + 1.38, f + 2.7, '#3b3f44', 0, .5);
      if (c % 2 === 0) { a.rm(x - .2, f, x + 6.3, f + .22, '#f2f2ef', 0, .95); a.rm(x - .2, f + .22, x + 6.3, f + 1.15, 'rgba(170,195,205,.55)', 0, .9); } } } });
  style('res_yellow', { tileW: 13.6, storey: 3.1, lit: [4, 4], rough: .88, metal: 0, litFrac: .42, warm: .85, wall: '#b89a68' }, a => {
    brick(a, '#b99a66', 'rgba(235,228,210,.35)');
    for (let s = 0; s < 4; s++) for (let c = 0; c < 4; c++) { const f = s * 3.1, x = c * 3.4 + 1.12;
      a.rm(x - .1, f + 2.72, x + 1.26, f + 2.84, '#e9e2d0', 0, .88); win(a, x, f + .8, 1.16, 1.9, '#f3f0ea', glass()); a.rm(x - .08, f + .72, x + 1.24, f + .8, '#2a2a2a', 0, .9); } });
  // terraces: 3.0 m storeys, a 12.8 m tile = two 6.4 m houses (resized per terrace)
  const rowUpper = wall => a => { wall(a); for (const u of [0, 6.4]) a.rm(u, 0, u + .07, 12, '#3a3a3a', 0, .8);
    for (let s = 0; s < 4; s++) for (let c = 0; c < 4; c++) { const f = s * 3, x = c * 3.2 + 1.05;
      a.rm(x - .1, f + .78, x + 1.2, f + .85, '#dcd5c6', 0, .9); win(a, x, f + .85, 1.1, 1.65, '#f1eee7', glass()); a.rm(x - .1, f + 2.5, x + 1.2, f + 2.64, '#dcd5c6', 0, .88); } };
  const brickWall = a => brick(a, '#8e4d3a', 'rgba(225,215,200,.32)'), stucco = a => { a.fill('#e9e3d6', 0, .74); a.noise(6000, .04, 4); };
  style('row_brick', { tileW: 12.8, storey: 3, lit: [4, 4], rough: .88, metal: 0, litFrac: .45, warm: .85, wall: '#8d4f3b' }, rowUpper(brickWall));
  style('row_paint', { tileW: 12.8, storey: 3, lit: [4, 4], rough: .86, metal: 0, litFrac: .45, warm: .85, wall: '#e6e0d3' }, rowUpper(stucco));
  // detached houses: 2.8 m storeys, 3 m bays
  style('house_siding', { tileW: 12, storey: 2.8, lit: [4, 4], rough: .8, metal: 0, litFrac: .4, warm: .9, wall: '#e6e2da' }, a => {
    siding(a, '#e8e4dc');
    for (let s = 0; s < 4; s++) for (let c = 0; c < 4; c++) { if (c === 2) continue; const f = s * 2.8, x = c * 3 + .95;
      a.rm(x - .1, f + .82, x + 1.2, f + 2.3, '#f7f6f2', 0, .8); win(a, x, f + .92, 1.1, 1.28, '#f7f6f2', glass('#617b92', '#1f2b36')); } });
  // ground floors
  style('gf_shop', { tileW: 12, tileH: 4.5, lit: [2, 1], rough: .6, metal: .1, litFrac: .85, warm: .8, wall: '#bdb6a8' }, a => {
    a.fill('#bab3a5', 0, .8); a.noise(3000, .05, 3);
    for (let k = 0; k < 2; k++) { const x = k * 6, sign = ['#1d3a5a', '#7b1e22', '#23513a', '#e9e4d8', '#2d2d30', '#a4611c'][(a.r() * 6) | 0];
      a.rm(x + .25, 3.55, x + 5.75, 4.3, sign, 0, .86); a.rm(x + 1.2, 3.8, x + 4.8, 4.05, 'rgba(255,255,255,.55)', 0, .86);
      a.rm(x + .25, .45, x + 5.75, 3.45, '#2b2f33', 0, .5); a.rm(x + .33, .5, x + 4.1, 3.38, glass('#8aa2b2', '#26343f'), 1, .4);
      a.rm(x + 4.25, .03, x + 5.65, 3.38, glass('#4c5a66', '#161c22'), 1, .36); a.rm(x + .25, 0, x + 4.15, .45, '#3a3836', 0, .7); } });
  style('gf_lobby', { tileW: 12, tileH: 6, lit: [4, 1], rough: .5, metal: .2, litFrac: .9, warm: .6, wall: '#3c3f43' }, a => {
    a.fill('#3a3d41', 0, .8);
    for (let c = 0; c < 8; c++) a.rm(c * 1.5 + .06, .1, (c + 1) * 1.5 - .06, 5.2, glass('#8eaab8', '#243440'), 1, .4);
    a.rm(0, 5.2, 12, 6, '#2c2f33', 0, .85); for (const x of [0, 6]) a.rm(x, 0, x + .45, 6, '#5b5750', 0, .9); a.rm(4.6, 0, 7.4, 2.6, '#1b2229', 1, .3); });
  style('gf_res', { tileW: 13.6, tileH: 3.6, lit: [4, 1], rough: .85, metal: 0, litFrac: .4, warm: .85, wall: '#c9c2b4' }, a => {
    a.fill('#c8c1b3', 0, .76); a.noise(4000, .05, 3);
    for (let y = .45; y < 3.6; y += .45) a.rm(0, y, 13.6, y + .04, 'rgba(0,0,0,.18)', 0, .6);
    for (let c = 0; c < 4; c++) { const x = c * 3.4 + 1;
      if (c === 1) { a.rm(x - .1, 0, x + 1.6, 2.75, '#4a3a2e', 0, .45); a.rm(x + .05, .05, x + 1.45, 2.2, '#5b3f2c', 0, .5); a.rm(x + .15, 2.22, x + 1.35, 2.62, glass('#8aa2b2', '#2a3842'), 1, .4); }
      else win(a, x, 1, 1.3, 1.7, '#efebe3', glass()); } });
  const rowGround = wall => a => { wall(a);
    for (let k = 0; k < 2; k++) { const x = k * 6.4, door = DOORS[(a.r() * DOORS.length) | 0];
      a.rm(x + .55, .3, x + 1.65, 2.75, '#efeae0', 0, .62); a.rm(x + .65, .35, x + 1.55, 2.25, door, 0, .5);
      a.rm(x + .65, 2.3, x + 1.55, 2.65, glass('#8ca3b3', '#2b3943'), 1, .4); a.rm(x + .4, 0, x + 1.8, .3, '#d7d1c4', 0, .9);
      a.rm(x + 2.9, .75, x + 5.2, 2.55, '#f1eee7', 0, .62); a.rm(x + 2.98, .83, x + 5.12, 2.47, glass(), 1, .38);
      a.rm(x + 3.68, .83, x + 3.74, 2.47, '#f1eee7', 0, .62); a.rm(x + 4.38, .83, x + 4.44, 2.47, '#f1eee7', 0, .62); a.rm(x, 0, x + .07, 3, '#3a3a3a', 0, .8); } };
  style('gf_row_brick', { tileW: 12.8, tileH: 3, lit: [2, 1], rough: .88, metal: 0, litFrac: .55, warm: .9, wall: '#8d4f3b' }, rowGround(brickWall));
  style('gf_row_paint', { tileW: 12.8, tileH: 3, lit: [2, 1], rough: .86, metal: 0, litFrac: .55, warm: .9, wall: '#e6e0d3' }, rowGround(stucco));
  style('gf_house', { tileW: 12, tileH: 3.1, lit: [4, 1], rough: .8, metal: 0, litFrac: .5, warm: .9, wall: '#e6e2da' }, a => {
    siding(a, '#e8e4dc'); a.rm(0, 0, 12, .32, '#9c968c', 0, .85);
    for (let c = 0; c < 4; c++) { const x = c * 3;
      if (c === 1) { const door = DOORS[(a.r() * DOORS.length) | 0]; a.rm(x + .95, .32, x + 2.05, 2.55, '#f7f6f2', 0, .8); a.rm(x + 1.05, .32, x + 1.95, 2.45, door, 0, .55);
        a.rm(x + 1.2, 1.85, x + 1.8, 2.3, glass('#8aa2b2', '#2a3842'), 1, .4); a.rm(x + .6, 2.6, x + 2.4, 2.8, '#f7f6f2', 0, .92); }
      else { a.rm(x + .85, .95, x + 2.15, 2.45, '#f7f6f2', 0, .8); win(a, x + .95, 1.05, 1.1, 1.3, '#f7f6f2', glass('#617b92', '#1f2b36')); } } });
  style('gf_house_side', { tileW: 12, tileH: 3.1, lit: [4, 1], rough: .8, metal: 0, litFrac: .45, warm: .9, wall: '#e6e2da' }, a => {
    siding(a, '#e8e4dc'); a.rm(0, 0, 12, .32, '#9c968c', 0, .85);
    for (const c of [0, 2]) { const x = c * 3; a.rm(x + .85, .95, x + 2.15, 2.45, '#f7f6f2', 0, .8); win(a, x + .95, 1.05, 1.1, 1.3, '#f7f6f2', glass('#617b92', '#1f2b36')); } });
  style('gf_garage', { tileW: 12, tileH: 3, lit: [1, 1], rough: .8, metal: 0, litFrac: 0, warm: .9, wall: '#e6e2da' }, a => {
    siding(a, '#e8e4dc'); a.rm(0, 0, 12, .3, '#9c968c', 0, .85);
    a.rm(2.6, 0, 9.4, 2.45, '#f7f6f2', 0, .8); a.rm(2.8, 0, 9.2, 2.3, '#e4e2dc', 0, .5);
    for (let y = .45; y < 2.3; y += .46) a.rm(2.8, y, 9.2, y + .05, 'rgba(0,0,0,.2)', 0, .42); });
  style('gf_dock', { tileW: 12, tileH: 5, lit: [2, 1], rough: .5, metal: .45, litFrac: .3, warm: .3, wall: '#a9b1b8' }, a => {
    ribs(a, '#aeb6bd');
    for (let k = 0; k < 2; k++) { const x = k * 6 + 1.2;
      a.rm(x - .2, 1, x + 3.2, 4.6, '#555a60', 0, .5); a.rm(x, 1.2, x + 3, 4.4, '#8a9096', 0, .45);
      for (let y = 1.3; y < 4.4; y += .25) a.rm(x, y, x + 3, y + .04, 'rgba(0,0,0,.25)', 0, .4);
      a.rm(x + .2, .9, x + .5, 1.3, '#111', 0, .9); a.rm(x + 2.5, .9, x + 2.8, 1.3, '#111', 0, .9);
      a.rm(x + 3.6, 0, x + 4.5, 2.1, '#6d747a', 0, .5); a.rm(x + 3.2, 4.6, x + 3.5, 4.8, '#fff4c8', 1, .8); } });
  style('ind_metal', { tileW: 12, storey: 6, lit: [4, 4], rough: .45, metal: .55, litFrac: .2, warm: .4, wall: '#aab2b9' }, a => {
    ribs(a, '#aeb6bd');
    for (let s = 0; s < 4; s++) { const f = s * 6; a.rm(0, f + 5.9, 12, f + 6, 'rgba(0,0,0,.2)', 0, .6);
      for (const c of [1, 3]) a.rm(c * 3 + .2, f + 4.5, c * 3 + 2.8, f + 5.3, glass('#8fa5b5', '#34444f'), 1, .45); } });
  style('terminal', { tileW: 12, storey: 4.5, lit: [8, 4], rough: .3, metal: .5, litFrac: .7, warm: .5, wall: '#c5ccd2' }, curtain('#c9d0d6', '#9ab7c9', '#35505f', '#6c8594', '#4d6574', 1.5));
  style('gf_hangar', { tileW: 24, tileH: 20, lit: [12, 1], rough: .5, metal: .5, litFrac: .6, warm: .3, wall: '#9aa3aa' }, a => {
    a.fill('#8e979e', 0, .55);
    for (let x = 0; x < 24; x += 4) { a.rm(x, 0, x + .1, 17.4, 'rgba(0,0,0,.4)', 0, .4); a.rm(x + .1, 0, x + .2, 17.4, 'rgba(255,255,255,.14)', 0, .8); }
    for (let y = .9; y < 17.4; y += .9) a.rm(0, y, 24, y + .05, 'rgba(0,0,0,.12)', 0, .55);
    a.rm(0, 17.4, 24, 20, '#5d646a', 0, .6); a.rm(0, 17.4, 24, 17.6, '#c9a227', 0, .8);
    for (let x = .5; x < 24; x += 2) a.rm(x, 18.1, x + 1.5, 19.4, glass('#9fb3c2', '#3a4a55'), 1, .4);
    a.noise(3000, .04, 3); });
  // flat roofs, 24 m tiles
  style('roof_gravel', { tileW: 24, tileH: 24, lit: [1, 1], rough: .95, metal: 0, litFrac: 0, warm: 0, wall: '#6b6b69' }, a => {
    a.fill('#72726f', 0, .6); a.noise(26000, .09, 2);
    for (let k = 0; k < 6; k++) { const x = a.r() * 22, y = a.r() * 22; a.rm(x, y, x + .45, y + .45, '#2c2c2c', 0, .3); }
    a.rm(0, 11.97, 24, 12.05, 'rgba(0,0,0,.18)', 0, .55); a.rm(11.97, 0, 12.05, 24, 'rgba(0,0,0,.18)', 0, .55); });
  style('roof_light', { tileW: 24, tileH: 24, lit: [1, 1], rough: .85, metal: 0, litFrac: 0, warm: 0, wall: '#c9ccca' }, a => {
    a.fill('#b4b7b5', 0, .6); a.noise(12000, .05, 3); for (let y = 0; y < 24; y += 2) a.rm(0, y, 24, y + .05, 'rgba(0,0,0,.09)', 0, .75); });
  style('roof_dark', { tileW: 24, tileH: 24, lit: [1, 1], rough: .9, metal: 0, litFrac: 0, warm: 0, wall: '#3f4042' }, a => {
    a.fill('#434446', 0, .6); a.noise(20000, .08, 3); for (let y = 0; y < 24; y += 1) a.rm(0, y, 24, y + .04, 'rgba(255,255,255,.05)', 0, .72); });

  /* paint every style into colour / glazing / height canvases (one shared seeded sequence so they line up) */
  const gray = v => { const k = Math.round(clamp(v, 0, 1) * 255); return `rgb(${k},${k},${k})`; };
  const paint = L => {
    const cv = [0, 1, 2].map(k => { const c = document.createElement('canvas'); c.width = k === 2 ? FW / 2 : FW; c.height = k === 2 ? FH / 2 : FH; return c; });
    cv.forEach((c, mode) => {
      const g = c.getContext('2d'); if (mode === 2) g.scale(0.5, 0.5);
      const r = mulberry32(1000 + L.i * 77), px = FW / L.tileW, py = FH / L.tileH;
      const fillOf = (col, y0, y1, m, hv) => { if (mode === 1) return gray(m); if (mode === 2) return gray(hv);
        if (Array.isArray(col)) { const gr = g.createLinearGradient(0, FH - y1 * py, 0, FH - y0 * py); gr.addColorStop(0, col[0]); gr.addColorStop(1, col[1]); return gr; } return col; };
      const a = { r, tileW: L.tileW, tileH: L.tileH,
        rm(x0, y0, x1, y1, col, m = 0, hv = .7) { g.fillStyle = fillOf(col, y0, y1, m, hv); g.fillRect(x0 * px, FH - y1 * py, (x1 - x0) * px, (y1 - y0) * py); },
        fill(col, m = 0, hv = .7) { g.fillStyle = fillOf(col, 0, L.tileH, m, hv); g.fillRect(0, 0, FW, FH); },
        noise(n, alpha, s = 3) { for (let i = 0; i < n; i++) { const x = r() * FW, y = r() * FH, w = 1 + r() * s, h = 1 + r() * s, v = (r() * 90) | 0; if (mode !== 1) { g.fillStyle = `rgba(${v},${v},${v},${alpha})`; g.fillRect(x, y, w, h); } } } };
      L.draw(a);
    });
    return cv;
  };
  const NL = FSL.length, dd = new Uint8Array(FW * FH * 4 * NL), nd = new Uint8Array(FW / 2 * FH / 2 * 4 * NL), w2 = FW / 2, h2 = FH / 2;
  for (const L of FSL) {
    const [col, msk, hgt] = paint(L);
    const c = col.getContext('2d').getImageData(0, 0, FW, FH).data, m = msk.getContext('2d').getImageData(0, 0, FW, FH).data, o = L.i * FW * FH * 4;
    for (let y = 0; y < FH; y++) { const s = (FH - 1 - y) * FW * 4, t = o + y * FW * 4; for (let x = 0; x < FW * 4; x += 4) { dd[t + x] = c[s + x]; dd[t + x + 1] = c[s + x + 1]; dd[t + x + 2] = c[s + x + 2]; dd[t + x + 3] = m[s + x]; } }
    const hd = hgt.getContext('2d').getImageData(0, 0, w2, h2).data, on = L.i * w2 * h2 * 4, k = 2.4;
    const Hh = (x, y) => hd[((((y + h2) % h2) * w2) + ((x + w2) % w2)) * 4];
    for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) {
      const dx = (Hh(x + 1, y) - Hh(x - 1, y)) / 255 * k, dy = (Hh(x, y + 1) - Hh(x, y - 1)) / 255 * k, l = Math.hypot(dx, dy, 1), i = on + ((h2 - 1 - y) * w2 + x) * 4;
      nd[i] = (-dx / l * .5 + .5) * 255; nd[i + 1] = (dy / l * .5 + .5) * 255; nd[i + 2] = (1 / l * .5 + .5) * 255; nd[i + 3] = 255; }
  }
  const arr = (data, w, h, srgb) => { const t = new THREE.DataArrayTexture(data, w, h, NL); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = MAX_ANISO; t.needsUpdate = true; return t; };
  FS._diff = arr(dd, FW, FH, true); FS._nrm = arr(nd, w2, h2, false);
}

/* ======================= building material ======================= */
export const FAC_U = { uFacD: { value: FS._diff }, uFacN: { value: FS._nrm }, uNight: { value: 0 },
  uTile: { value: FSL.map(L => new THREE.Vector4(L.tileW, L.tileH, L.lit[0], L.lit[1])) },
  uMat: { value: FSL.map(L => new THREE.Vector4(L.rough, L.metal, L.litFrac, L.warm)) },
  uWall: { value: FSL.map(L => { const c = new THREE.Color(L.wall); return new THREE.Vector3(c.r, c.g, c.b); }) } };
/** shape: 'box' (unit box, base at y=0) or 'prism' (uv.x = distance along the perimeter, uv.y = face width, both per unit scale) */
function buildingMaterial(shape) {
  const m = new THREE.MeshStandardMaterial({ roughness: .8, metalness: 0, envMapIntensity: .8 });
  m.name = 'building-' + shape;
  const NL = FSL.length;
  reg(m, sh => {
    Object.assign(sh.uniforms, FAC_U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aFac; attribute vec4 aFac2; attribute vec2 aFac3;
varying vec3 vFP; varying vec4 vFA; varying vec3 vFB; varying vec2 vF3; varying float vFace; varying vec3 vFT; varying vec3 vFBi;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{ vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vec3 lp = position * sc; float top = step(.5, normal.y);
  vec3 tObj = top > .5 ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), normal));
  vec3 bObj = top > .5 ? vec3(0., 0., -1.) : vec3(0., 1., 0.);
  ${shape === 'box' ? `float onX = step(.5, abs(normal.x));
  float along = onX > .5 ? (normal.x > 0. ? sc.z * .5 - lp.z : lp.z + sc.z * .5) : (normal.z > 0. ? lp.x + sc.x * .5 : sc.x * .5 - lp.x);
  vFace = top > .5 ? 0. : (onX > .5 ? (normal.x > 0. ? 3. : 4.) : (normal.z > 0. ? 1. : 2.));
  vFB = vec3(aFac2.x, aFac2.y, top > .5 ? -1. : (onX > .5 ? aFac2.w : aFac2.z));` : `float along = uv.x * sc.x;
  vFace = 0.; vFB = vec3(aFac2.x, aFac2.y, top > .5 ? -1. : aFac2.z);`}
  vFP = top > .5 ? vec3(lp.x + sc.x * .5, sc.z * .5 - lp.z, sc.y) : vec3(along, lp.y, sc.y);
  vFA = aFac; vF3 = aFac3;
  mat3 im = mat3(instanceMatrix), mv = mat3(modelViewMatrix);
  vFT = normalize(mv * (im * tObj)); vFBi = normalize(mv * (im * bObj)); }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform mediump sampler2DArray uFacD; uniform mediump sampler2DArray uFacN;
uniform vec4 uTile[${NL}]; uniform vec4 uMat[${NL}]; uniform vec3 uWall[${NL}]; uniform float uNight;
varying vec3 vFP; varying vec4 vFA; varying vec3 vFB; varying vec2 vF3; varying float vFace; varying vec3 vFT; varying vec3 vFBi;
float fHash(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }`)
      .replace('#include <map_fragment>', `
float fGlass = 0.; vec3 fEmis = vec3(0.); float fRough = .9, fMetal = 0.; vec3 fNrm = vec3(0., 0., 1.);
{ bool roof = vFB.z < -.5; float gH = vFA.z, par = vFB.x, H = vFP.z;
  bool inG = !roof && vFP.y < gH;
  float gl = abs(vFace - vF3.x) < .5 ? vF3.y : vFA.y;
  float Lf = roof ? vFA.w : (inG ? gl : vFA.x);
  int L = int(Lf + .5); vec4 T = uTile[L];
  float tw = (!roof && vFB.z > 0.) ? vFB.z * 4. : T.x;
  float th = roof ? T.y : (inG ? gH : T.y);
  float y0 = (inG || roof) ? 0. : gH;
  vec2 uv = vec2(vFP.x / tw, (vFP.y - y0) / th), k = vec2(1. / tw, 1. / th);
  vec2 gx = dFdx(vFP.xy) * k, gy = dFdy(vFP.xy) * k;
  vec4 tx = textureGrad(uFacD, vec3(uv, Lf), gx, gy), tn = textureGrad(uFacN, vec3(uv, Lf), gx, gy);
  vec4 M = uMat[L];
  if (!roof && !inG && vFP.y > H - par) { float cop = step(H - .22, vFP.y); tx = vec4(uWall[int(vFA.x + .5)] * (1. + .14 * cop), 0.); tn = vec4(.5, .5, 1., 1.); }
  fGlass = tx.a;
  diffuseColor.rgb = tx.rgb * (roof ? mix(vec3(1.), vColor.rgb, .35) : mix(vColor.rgb, vec3(1.), fGlass)); diffuseColor.a = 1.;
  fRough = mix(M.x, .06, fGlass); fMetal = mix(M.y, .15, fGlass); fNrm = tn.xyz * 2. - 1.;
  vec2 cu = uv * T.zw, cell = floor(cu), fw = fwidth(cu); float far = smoothstep(.3, .8, max(fw.x, fw.y)), seed = vFB.y + Lf * 13.;
  float on = mix(step(fHash(vec3(cell, seed)), M.z * (.35 + 1.3 * fHash(vec3(cell.y, seed, 7.1)))), M.z, far);
  vec3 lamp = mix(fHash(vec3(seed, cell.y, 3.3)) < M.w ? vec3(1., .62, .28) : vec3(.62, .74, 1.), mix(vec3(.62, .74, 1.), vec3(1., .62, .28), M.w), far);
  fEmis = lamp * fGlass * on * uNight * mix(.6 + .6 * fHash(vec3(cell.yx, seed + 5.)), .55, far) * .42; }`)
      .replace('#include <color_fragment>', '')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = fRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = fMetal;')
      .replace('#include <normal_fragment_maps>', '{ vec3 mapN = fNrm; mapN.xy *= 1.15; normal = normalize(normalize(vFT) * mapN.x + normalize(vFBi) * mapN.y + normal * mapN.z); }')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = fEmis;');
  }, 'building-' + shape);
  return m;
}

/* pitched roofs: gable prism with the ridge along local x; slopes take roof tiles, gable ends the wall colour */
function gableGeometry() {
  const P = [], K = [];
  const quad = (a, b, c, d) => { P.push(...a, ...b, ...c, ...a, ...c, ...d); K.push(0, 0, 0, 0, 0, 0); };
  const tri = (a, b, c) => { P.push(...a, ...b, ...c); K.push(1, 1, 1); };
  quad([-.5, 0, .5], [.5, 0, .5], [.5, 1, 0], [-.5, 1, 0]); quad([.5, 0, -.5], [-.5, 0, -.5], [-.5, 1, 0], [.5, 1, 0]);
  tri([.5, 0, .5], [.5, 0, -.5], [.5, 1, 0]); tri([-.5, 0, -.5], [-.5, 0, .5], [-.5, 1, 0]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(P.length / 3 * 2).fill(0), 2)); g.setAttribute('aKind', new THREE.Float32BufferAttribute(K, 1));
  g.computeVertexNormals(); return g;
}
/** hipped roof: four slopes, ridge along local x (length 1 - depth) */
function hipGeometry() {
  const r = 0.5, P = [];
  const t = (a, b, c) => P.push(...a, ...b, ...c);
  const A = [-.5, 0, .5], B = [.5, 0, .5], C = [.5, 0, -.5], D = [-.5, 0, -.5], E = [-.5 + r, 1, 0], F = [.5 - r, 1, 0];
  t(A, B, F); t(A, F, E); t(C, D, E); t(C, E, F); t(B, C, F); t(D, A, E);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(P.length / 3 * 2).fill(0), 2)); g.setAttribute('aKind', new THREE.Float32BufferAttribute(new Array(P.length / 3).fill(0), 1));
  g.computeVertexNormals(); return g;
}
const roofTex = canvasTex(512, 512, (g, w, h) => { const r = mulberry32(4242); g.fillStyle = '#d6d2cc'; g.fillRect(0, 0, w, h); const ch = h / 20, tw = w / 13.33;
  for (let row = 0; row < 20; row++) { const off = (row % 2) * tw / 2; for (let x = -tw; x < w + tw; x += tw) { const v = (200 + r() * 50) | 0; g.fillStyle = `rgb(${v},${v - 4},${v - 8})`; g.fillRect(x + off + 1, row * ch + 1, tw - 2, ch - 2); }
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, row * ch + ch - 3, w, 3); } });
const roofNrm = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), id = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const v = y / 256 * 20 % 1, t = (x / 256 * 13.33 + (Math.floor(y / 256 * 20) % 2) * .5) % 1; const hgt = v * .8 + (t < .04 || t > .96 ? -.25 : 0) + .1, i = (y * 256 + x) * 4;
    id.data[i] = id.data[i + 1] = id.data[i + 2] = clamp(hgt, 0, 1) * 255; id.data[i + 3] = 255; }
  g.putImageData(id, 0, 0); return texFromCanvas(normalCanvas(c, 2.2)); })();
function roofMaterial() {
  const m = new THREE.MeshStandardMaterial({ map: roofTex, normalMap: roofNrm, roughness: .74, metalness: 0, envMapIntensity: .5 });
  m.name = 'pitched-roof';
  reg(m, sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aKind; attribute vec4 aRf; attribute vec3 aWall;\nvarying float vKind; varying vec3 vWallC; varying vec2 vRuv;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{ vec3 rsc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  if (aKind > .5) { transformed.x = sign(position.x) * (.5 - aRf.x / rsc.x); transformed.z = position.z * (1. - 2. * aRf.x / rsc.z); }
  vec3 rlp = transformed * rsc; vKind = aKind; vWallC = aWall;
  vRuv = aKind < .5 ? vec2(rlp.x, (.5 - abs(position.z)) * 2. * sqrt(rsc.z * rsc.z * .25 + rsc.y * rsc.y)) : vec2(rlp.z, rlp.y);
  vMapUv = vRuv / 4.; vNormalMapUv = vMapUv; }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vKind; varying vec3 vWallC; varying vec2 vRuv;')
      .replace('#include <color_fragment>', 'if (vKind > .5) { diffuseColor.rgb = vWallC * (fract(vRuv.y / .18) < .16 ? .86 : 1.); } else diffuseColor.rgb *= vColor.rgb;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (vKind > .5) normal = nonPerturbedNormal;`);
  }, 'pitched-roof');
  return m;
}
/** lawns and paving: flat quads textured in world space so neighbouring pieces join seamlessly */
function groundMaterial(map, nrm, metres, rough, key) {
  const m = new THREE.MeshStandardMaterial({ map, normalMap: nrm || null, roughness: rough, metalness: 0, envMapIntensity: .5 });
  reg(m, sh => { sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
vMapUv = (instanceMatrix * vec4(position, 1.)).xz / ${metres.toFixed(1)};
${nrm ? 'vNormalMapUv = vMapUv;' : ''}`); }, 'ground-' + key);
  return m;
}
/** merged prop geometry with per-vertex colours (multiplied by each instance's colour) */
export function mergedProp(parts) {
  const P = [], N = [], C = [];
  for (const [geo, col] of parts) { const g = geo.index ? geo.toNonIndexed() : geo; const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(col[0], col[1], col[2]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
}
/** prism geometry (n sides) for towers: uv.x = distance along the perimeter, uv.y = face width (unit radius 0.5) */
function prismGeometry(n) {
  const P = [], N = [], U = [], r = 0.5, edge = 2 * r * Math.sin(Math.PI / n);
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, am = (a0 + a1) / 2;
    const x0 = Math.cos(a0) * r, z0 = -Math.sin(a0) * r, x1 = Math.cos(a1) * r, z1 = -Math.sin(a1) * r, nx = Math.cos(am), nz = -Math.sin(am);
    const u0 = i * edge, u1 = (i + 1) * edge;
    // outward face, counter-clockwise seen from outside; the perimeter coordinate runs to the viewer's right
    const v = [[x0, 0, z0, u0], [x1, 0, z1, u1], [x1, 1, z1, u1], [x0, 1, z0, u0]];
    for (const k of [0, 1, 2, 0, 2, 3]) { const q = v[k]; P.push(q[0], q[1], q[2]); N.push(nx, 0, nz); U.push(q[3], edge); }
    P.push(0, 1, 0, x0, 1, z0, x1, 1, z1); N.push(0, 1, 0, 0, 1, 0, 0, 1, 0); U.push(0, 0, 0, 0, 0, 0);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  return g;
}

/* ======================= batching ======================= */
export const BATCHES = [], LOD = [];
export const stats = { meshes: 0, instances: 0 };
export class Batch {
  constructor(name, geo, mat, { cell = 2000, dist = null, cast = true, recv = true, attrs = {}, castDist = null, lo = null, loDist = 0 } = {}) {
    Object.assign(this, { name, geo, mat, cell, dist, cast, recv, attrs, castDist, lo, loDist, cells: new Map(), n: 0 }); BATCHES.push(this);
  }
  add(x, y, z, ry, sx, sy, sz, col, av) {
    const key = Math.floor((x + 1e5) / this.cell) * 8192 + Math.floor((z + 1e5) / this.cell);
    let c = this.cells.get(key); if (!c) { c = { t: [], c: [], a: {} }; for (const k in this.attrs) c.a[k] = []; this.cells.set(key, c); }
    c.t.push(x, y, z, ry, sx, sy, sz); c.c.push(col ? col.r : 1, col ? col.g : 1, col ? col.b : 1);
    for (const k in this.attrs) { const v = av && av[k], n = this.attrs[k]; for (let i = 0; i < n; i++) c.a[k].push(v ? v[i] : 0); }
    this.n++;
  }
  finish() {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
    for (const c of this.cells.values()) {
      const n = c.t.length / 7, geo = Object.keys(this.attrs).length ? this.geo.clone() : this.geo, mesh = new THREE.InstancedMesh(geo, this.mat, n);
      for (let i = 0; i < n; i++) { const o = i * 7; p.set(c.t[o], c.t[o + 1], c.t[o + 2]); s.set(c.t[o + 4], c.t[o + 5], c.t[o + 6]); q.setFromEuler(e.set(0, c.t[o + 3], 0));
        mesh.setMatrixAt(i, m4.compose(p, q, s)); mesh.setColorAt(i, col.setRGB(c.c[i * 3], c.c[i * 3 + 1], c.c[i * 3 + 2])); }
      for (const k in this.attrs) geo.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(c.a[k]), this.attrs[k]));
      mesh.computeBoundingSphere(); mesh.frustumCulled = true;
      mesh.castShadow = this.cast; mesh.receiveShadow = this.recv; mesh.matrixAutoUpdate = false; mesh.name = this.name;
      scene.add(mesh); stats.meshes++; stats.instances += n;
      if (this.dist || this.castDist) LOD.push({ mesh, x: mesh.boundingSphere.center.x, z: mesh.boundingSphere.center.z, r: mesh.boundingSphere.radius, dist: this.dist || 1e9, castDist: this.cast ? this.castDist : null, hi: this.geo, lo: this.lo, loDist: this.loDist });
    }
    this.cells = null;
  }
}
export function finishBatches() { for (const b of BATCHES) if (b.cells) b.finish(); }
export function updateBatchLOD(pos) {
  const f = quality.detail[quality.level];
  for (const e of LOD) { const d = Math.hypot(pos.x - e.x, pos.z - e.z) - e.r; e.mesh.visible = d < e.dist * f; if (e.castDist) e.mesh.castShadow = d < e.castDist * f; if (e.lo) { const g = d < e.loDist * f ? e.hi : e.lo; if (e.mesh.geometry !== g) e.mesh.geometry = g; } }
}

/* ======================= the shared batches ======================= */
const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
const matBox = buildingMaterial('box'), matPrism = buildingMaterial('prism');
const tex = {
  grass: bake2D(512, `vec4 bake(vec2 uv){ float h = fbmP(uv*48., 48., 5)*.6 + (1.-worleyP(uv*70., 70.))*.4; return vec4(mix(vec3(.035,.06,.016), vec3(.09,.135,.035), h), 1.); }`, { srgb: true }),
  paving: bake2D(512, `vec4 bake(vec2 uv){ vec2 g = fract(uv*8.); float j = step(.03, g.x)*step(.03, g.y); float n = fbmP(uv*32., 32., 4); return vec4(vec3(.36,.35,.33)*(.8+.3*n)*(.75+.25*j), 1.); }`, { srgb: true }),
  asphalt: bake2D(512, `vec4 bake(vec2 uv){ float n = fbmP(uv*64., 64., 5); float s = step(.93, h21(floor(uv*512.))); return vec4(vec3(.05,.052,.055)*(.8+.4*n) + s*.04, 1.); }`, { srgb: true }),
};
const attrsB = { aFac: 4, aFac2: 4, aFac3: 2 };
export const B = {
  big: new Batch('buildings', box, matBox, { cell: 2000, attrs: attrsB }),
  small: new Batch('houses', box, matBox, { cell: 1500, dist: 9000, attrs: attrsB, castDist: 2500 }),
  oct: new Batch('octagonal towers', prismGeometry(8), matPrism, { cell: 3000, attrs: attrsB }),
  round: new Batch('round towers', prismGeometry(20), matPrism, { cell: 3000, attrs: attrsB }),
  gable: new Batch('gable roofs', gableGeometry(), roofMaterial(), { cell: 1500, dist: 9000, attrs: { aRf: 4, aWall: 3 }, castDist: 2500 }),
  hip: new Batch('hip roofs', hipGeometry(), null, { cell: 1500, dist: 9000, attrs: { aRf: 4, aWall: 3 }, castDist: 2500 }),
  lawn: new Batch('lawns', new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), groundMaterial(tex.grass, null, 9, .95, 'lawn'), { cell: 1500, dist: 12000, cast: false }),
  pave: new Batch('paving', new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), groundMaterial(tex.paving, null, 12, .88, 'pave'), { cell: 2000, dist: 12000, cast: false }),
  asphalt: new Batch('parking', new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), groundMaterial(tex.asphalt, null, 16, .9, 'asph'), { cell: 2000, dist: 12000, cast: false }),
  plant: new Batch('rooftop plant', box, reg(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .7, metalness: .35 })), { cell: 1000, dist: 3500, castDist: 1200 }),
  mast: new Batch('spires', new THREE.CylinderGeometry(.35, 1, 1, 8).translate(0, .5, 0), reg(new THREE.MeshStandardMaterial({ color: 0xb4b8bd, roughness: .35, metalness: .8 })), { cell: 3000 }),
};
B.hip.mat = B.gable.mat;
