// HUD layout: where the PFD, engine panel, data strip, map and annunciators go for a viewport.
// Pure (unit-tested): desktop HUD ≤ ~18 % of the screen; in cockpit view the 3D panel (lower part
// of the screen) stays uncovered — compact corner PFD on wide screens, a top data strip ≤ 960 px.

/** Design sizes (CSS px at scale 1). */
export const PFD_W = 396;
export const PFD_H = 206;
export const ENG_W = 176;
export const ENG_H = 112;
export const STRIP_W = 660;
export const STRIP_H = 44;
export const MAP_SMALL = 200;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/**
 * @param {{width:number, height:number, cockpit?:boolean, touch?:boolean, safeTop?:number}} v
 * @returns {{mode:'full'|'top'|'corner'|'strip', scale:number,
 *   pfd:null|{x,y,w,h,scale}, engine:null|{x,y,w,h,scale}, strip:null|{x,y,w,h,scale},
 *   map:{x,y,w,h}, warn:{x,y,dir:'up'|'down'}, topY:number}}
 */
export function computeHudLayout({ width, height, cockpit = false, touch = false, safeTop = 0 }) {
  const W = Math.max(1, width);
  const H = Math.max(1, height);
  const m = W < 600 ? 8 : 14;
  const narrow = W <= 960;
  const portrait = H > W;
  const L = { mode: 'full', scale: 1, pfd: null, engine: null, strip: null, map: null, warn: null, topY: m + safeTop };
  const rect = (x, y, w, h, scale) => ({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), scale });

  if (cockpit && narrow) {
    // compact data strip across the top; the 3D instrument panel keeps the lower screen
    L.mode = 'strip';
    const s = clamp((W - 2 * m) / STRIP_W, 0.55, 1.05);
    const w = Math.min(W - 2 * m, STRIP_W * s);
    L.scale = s;
    L.strip = rect((W - w) / 2, m + safeTop, w, STRIP_H * s, s);
    const ms = Math.round(clamp(Math.min(W, H) * 0.26, 96, 150));
    L.map = rect(m, L.strip.y + L.strip.h + 8, ms, ms);
    L.warn = { x: W / 2, y: L.strip.y + L.strip.h + 8, dir: 'down' };
    L.topY = L.strip.y + L.strip.h + 8;
    return L;
  }
  if (cockpit) {
    // compact PFD in the top-right corner
    const s = clamp(Math.min(W / 1280, H / 720) * 0.82, 0.62, 1.05);
    L.mode = 'corner';
    L.scale = s;
    L.pfd = rect(W - PFD_W * s - m, m + safeTop, PFD_W * s, PFD_H * s, s);
    const ms = Math.round(clamp(MAP_SMALL * s, 130, 190));
    L.map = rect(m, m + safeTop + 34, ms, ms);
    L.warn = { x: L.pfd.x + L.pfd.w / 2, y: L.pfd.y + L.pfd.h + 8, dir: 'down' };
    L.topY = m + safeTop;
    return L;
  }
  if (touch || W < 600) {
    // phones / tablets / small windows: PFD at the top (touch controls own the bottom of the screen)
    L.mode = 'top';
    const maxH = H * (portrait ? 0.27 : 0.38);
    const s = clamp(Math.min((W - 2 * m) / PFD_W, maxH / PFD_H), 0.5, 1.1);
    L.scale = s;
    L.pfd = rect((W - PFD_W * s) / 2, m + safeTop, PFD_W * s, PFD_H * s, s);
    if (!touch) {
      const es = clamp(s * 0.9, 0.55, 1);
      L.engine = rect(m, H - ENG_H * es - m, ENG_W * es, ENG_H * es, es);
    }
    const below = L.pfd.y + L.pfd.h + 8;
    if (portrait) {
      const ms = Math.round(clamp(W * 0.32, 100, 150));
      L.map = rect(W - ms - m, below + 34, ms, ms);
    } else {
      const ms = Math.round(clamp(H * 0.3, 96, 150));
      L.map = rect(m, m + safeTop + 30, ms, ms);
      if (L.map.x + ms > L.pfd.x - 4) L.map = rect(W - ms - m, H - ms - m - (touch ? 150 : 0), ms, ms);
    }
    L.warn = { x: W / 2, y: below, dir: 'down' };
    L.topY = below + 30;
    return L;
  }
  // desktop chase/external views: PFD bottom-centre, engine/systems bottom-left, map bottom-right
  const s = clamp(Math.min(W / 1280, H / 720), 0.62, 1.4);
  L.scale = s;
  L.pfd = rect((W - PFD_W * s) / 2, H - PFD_H * s - m, PFD_W * s, PFD_H * s, s);
  L.engine = rect(m, H - ENG_H * s - m, ENG_W * s, ENG_H * s, s);
  const ms = Math.round(MAP_SMALL * s);
  L.map = rect(W - ms - m, H - ms - m, ms, ms);
  L.warn = { x: W / 2, y: L.pfd.y - 8, dir: 'up' };
  L.topY = m + safeTop;
  return L;
}

/** Fraction of the viewport covered by the HUD instrument panels (PFD + engine + strip). */
export function hudCoverage(L, width, height) {
  let a = 0;
  for (const r of [L.pfd, L.engine, L.strip]) if (r) a += r.w * r.h;
  return a / (width * height);
}
