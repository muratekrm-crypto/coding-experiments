// HUD layout: where every HUD element goes for a viewport — PFD / engine panel / cockpit data strip,
// the approach pill, the annunciator band, the mission + toast stack, the small map, the FPS counter,
// the touch pause/map buttons and the touch flight controls.
// Pure (unit-tested): desktop HUD ≤ ~18 % of the screen; in cockpit view the 3D panel (lower part of
// the screen) stays uncovered — compact corner PFD on wide screens, a top data strip ≤ 960 px; on
// phones (portrait and landscape) none of these elements overlap.

/** Design sizes (CSS px at scale 1). */
export const PFD_W = 396;
export const PFD_H = 206;
export const ENG_W = 176;
export const ENG_H = 112;
/** Cockpit data strip: one row (tablets / landscape) or two rows (portrait phones). */
export const STRIP_W = 660;
export const STRIP_H = 44;
export const STRIP2_W = 340;
export const STRIP2_H = 86;
/** Smallest strip scale: keeps the 9.8 design-px labels at ≥ 8 CSS px. */
export const STRIP_MIN_SCALE = 0.82;
export const MAP_SMALL = 200;
/** Approach annunciator pill (design px, scaled with the PFD). */
export const PILL_W = 300;
export const PILL_H = 22;
export const PILL_GAP = 6;
/** Touch pause / map buttons (CSS px). */
export const TOUCH_BTN = 44;
const TOUCH_GAP = 8;
const TOUCH_M = 14;
/** FPS counter box (CSS px, conservative). */
export const FPS_W = 64;
export const FPS_H = 22;
/**
 * Typical annunciator width (CSS px) for the layout: the common labels (PULL UP, STALL, GEAR,
 * TERRAIN) sit at the CSS min-width — 104 px with the phone stylesheet (≤ 560 px wide), about 120 px
 * on larger screens. Wider ones (OVERSPEED, SINK RATE, BANK ANGLE: up to ~140 / ~165 px) can wrap
 * the band to another row; the UI then measures the band and moves the stack under it down.
 */
export const ANN_W = 104;
export const ANN_W_DESK = 120;
export const ANN_GAP = 6;
export const ANN_H = 30;
/** Annunciator width the layout plans with at viewport width W (phone CSS at ≤ 560 px). */
export const annWidthFor = (W) => (W <= 560 ? ANN_W : ANN_W_DESK);
/** Vertical budget of the mission pill + one toast used for collision checks of the stack. */
export const STACK_H = 80;
const STACK_MAX_W = 520;
/** Mission pill row (incl. gap) above the toasts, one toast row, and the column width assumed for them. */
export const MISSION_ROW = 50;
export const TOAST_ROW = 36;
export const TOAST_COL_W = 240;

const ZERO = Object.freeze({ t: 0, r: 0, b: 0, l: 0 });
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const rect = (x, y, w, h, scale) => {
  const r = { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
  if (scale != null) r.scale = scale;
  return r;
};
const bottomOf = (r) => r.y + r.h;

/**
 * Touch flight controls (CSS px): virtual stick bottom-left, throttle slider bottom-right with its
 * percentage label above, a 2-column button grid left of the throttle and the brake bar under it.
 * @param {number} W viewport width
 * @param {number} H viewport height
 * @param {{t,r,b,l}} [safe] safe-area insets
 * @param {number} [n] buttons in the grid (flaps up, flaps down, [gear], camera)
 */
export function touchControlsLayout(W, H, safe = ZERO, n = 4) {
  const bottom = H - TOUCH_M - (safe.b ?? 0);
  const stick = rect(TOUCH_M + (safe.l ?? 0) + 4, bottom - 136 - 6, 136, 136);
  const thrX = W - TOUCH_M - (safe.r ?? 0) - 58;
  const throttle = rect(thrX, bottom - 168 - 6, 58, 168);
  const label = rect(thrX, throttle.y - 20, 58, 16);
  const bw = 54;
  const gap = 8;
  const gx = thrX - 12 - (2 * bw + gap);
  const rows = Math.ceil(n / 2);
  const gy = bottom - ((rows + 1) * bw + rows * gap);
  const buttons = [];
  for (let i = 0; i < n; i++) {
    const odd = n % 2 === 1 && i === n - 1;
    buttons.push(rect(gx + (i % 2) * (bw + gap) + (odd ? (bw + gap) / 2 : 0), gy + Math.floor(i / 2) * (bw + gap), bw, bw));
  }
  const brake = rect(gx, gy + rows * (bw + gap), 2 * bw + gap, bw);
  // bounding boxes of the two clusters
  const right = rect(gx, Math.min(label.y, gy), thrX + 58 - gx, bottom - Math.min(label.y, gy));
  return { stick, throttle, label, buttons, brake, right, left: stick, top: Math.min(right.y, stick.y) };
}

/** Pause (rightmost) + map buttons in a row ending at xRight. */
function buttonRow(xRight, y) {
  return {
    pause: rect(xRight - TOUCH_BTN, y, TOUCH_BTN, TOUCH_BTN),
    map: rect(xRight - 2 * TOUCH_BTN - TOUCH_GAP, y, TOUCH_BTN, TOUCH_BTN),
  };
}

/**
 * Free horizontal span for a centred band between y0 and y1 that avoids `obstacles`.
 * Prefers staying centred on cx (symmetric width); when that leaves less than `need` px it centres
 * the band in the free gap instead.
 */
export function freeSpan(y0, y1, cx, obstacles, W, m, need = 0, gap = 8) {
  let lo = m;
  let hi = W - m;
  for (const r of obstacles) {
    if (!r || r.y >= y1 || r.y + r.h <= y0) continue;
    if (r.x + r.w / 2 < cx) lo = Math.max(lo, r.x + r.w + gap);
    else hi = Math.min(hi, r.x - gap);
  }
  if (hi < lo) hi = lo;
  const sym = 2 * Math.min(cx - lo, hi - cx);
  if (sym >= need && sym > 0) return { x: Math.round(cx), maxW: Math.floor(sym) };
  return { x: Math.round((lo + hi) / 2), maxW: Math.floor(hi - lo) };
}

/** How many annunciators of width annW fit side by side in maxW (at least 1). */
export const annunciatorsFor = (maxW, annW = ANN_W) => Math.max(1, Math.floor((maxW + ANN_GAP) / (annW + ANN_GAP)));
/** Rows the layout reserves so that three typical annunciators show without moving anything. */
export const annunciatorRows = (perRow) => (perRow >= 3 ? 1 : 2);
/** Height of `rows` annunciator rows (CSS px). */
export const annBandH = (rows) => rows * ANN_H + (rows - 1) * ANN_GAP;

/**
 * How many toast rows fit in the stack column (from y0 down to the first obstacle under it): 1..3.
 * Sets stack.toasts (no mission pill) and stack.toastsWithPill, plus the height in CSS px the toast
 * column may fill (stack.toastSpace / toastSpaceWithPill): two-line toasts take more than one row,
 * so the UI also caps the stack's measured height.
 */
function toastRows(stack, obstacles, H, m) {
  const cw = Math.min(TOAST_COL_W, stack.maxW);
  const x0 = stack.x - cw / 2;
  let limit = H - m;
  for (const r of obstacles) {
    if (!r || r.x >= x0 + cw || r.x + r.w <= x0 || r.y + r.h <= stack.y) continue;
    limit = Math.min(limit, r.y - 6);
  }
  const rows = (y0) => clamp(Math.floor((limit - y0 + 6) / TOAST_ROW), 1, 3);
  stack.toasts = rows(stack.y);
  stack.toastsWithPill = rows(stack.y + MISSION_ROW);
  stack.toastSpace = Math.max(0, Math.round(limit - stack.y));
  stack.toastSpaceWithPill = Math.max(0, Math.round(limit - stack.y - MISSION_ROW));
}

/**
 * @param {{width:number, height:number, cockpit?:boolean, touch?:boolean, safeTop?:number,
 *   safe?:{t:number,r:number,b:number,l:number}}} v
 * @returns {{mode:'full'|'top'|'corner'|'strip', scale:number,
 *   pfd:null|{x,y,w,h,scale}, engine:null|{x,y,w,h,scale}, strip:null|{x,y,w,h,scale,rows},
 *   pill:null|{x,y,w,h}, pillReserved:boolean, map:{x,y,w,h},
 *   warn:{x,y,dir:'up'|'down',maxW:number,annW:number,perRow:number,rows:number,max:number},
 *   stack:{x,y,maxW,toasts,toastsWithPill,toastSpace,toastSpaceWithPill}, stackUnderWarn:boolean, topY:number,
 *   fps:{x,y,w,h}, buttons:null|{pause,map}, controls:null|object}}
 */
export function computeHudLayout({ width, height, cockpit = false, touch = false, safeTop, safe }) {
  const W = Math.max(1, width);
  const H = Math.max(1, height);
  const S = { t: safe?.t ?? safeTop ?? 0, r: safe?.r ?? 0, b: safe?.b ?? 0, l: safe?.l ?? 0 };
  const m = W < 600 ? 8 : 14;
  const narrow = W <= 960;
  const portrait = H > W;
  const L = {
    mode: 'full',
    scale: 1,
    pfd: null,
    engine: null,
    strip: null,
    pill: null,
    pillReserved: false,
    map: null,
    warn: null,
    stack: null,
    /** true when the stack sits right under the annunciator band (a wrapped band pushes it down) */
    stackUnderWarn: false,
    topY: m + S.t,
    fps: rect(12 + S.l, 10 + S.t, FPS_W, FPS_H),
    buttons: null,
    controls: touch ? touchControlsLayout(W, H, S) : null,
  };
  const ctl = L.controls;
  const ctlRects = ctl ? [ctl.stick, ctl.label, ctl.throttle, ctl.brake, ...ctl.buttons] : [];
  const btnRight = W - TOUCH_M - S.r;
  const btnRowW = 2 * TOUCH_BTN + TOUCH_GAP;
  const top0 = m + S.t;

  const annW = annWidthFor(W);
  /**
   * Annunciator band, then the mission/toast stack under it, avoiding `obstacles`. The band reserves
   * one row when three typical annunciators fit side by side, else two (narrow bands beside the map):
   * every active warning shows (QA: the band used to drop all but the first one or two).
   */
  const bands = (warnY, obstacles, cx = W / 2) => {
    let ws = freeSpan(warnY, warnY + ANN_H, cx, obstacles, W, m, 2 * annW + ANN_GAP);
    let rows = annunciatorRows(annunciatorsFor(ws.maxW, annW));
    // the second row must be clear of the obstacles as well
    if (rows > 1) ws = freeSpan(warnY, warnY + annBandH(rows), cx, obstacles, W, m, 2 * annW + ANN_GAP);
    const perRow = annunciatorsFor(ws.maxW, annW);
    rows = annunciatorRows(perRow);
    L.warn = { x: ws.x, y: Math.round(warnY), dir: 'down', maxW: ws.maxW, annW, perRow, rows, max: perRow * rows };
    const sy = warnY + annBandH(rows) + 6;
    const ss = freeSpan(sy, sy + STACK_H, cx, obstacles, W, m, 240);
    L.stack = { x: ss.x, y: Math.round(sy), maxW: Math.min(STACK_MAX_W, ss.maxW) };
    toastRows(L.stack, obstacles, H, m);
    L.stackUnderWarn = true;
    L.topY = L.stack.y;
  };

  if (cockpit && narrow) {
    // compact data strip across the top; the 3D instrument panel keeps the lower screen
    L.mode = 'strip';
    const full = W - 2 * m - S.l - S.r;
    const besideW = full - btnRowW - 10;
    // first fit wins: one row beside the touch buttons, one row with the buttons in a bar above it
    // (portrait) or under it on the right (landscape), then the same with the two-row strip
    const alt = portrait ? 'bar' : 'under';
    const options = touch
      ? [
          [1, 'beside'],
          [1, alt],
          [2, 'beside'],
          [2, alt],
        ]
      : [
          [1, 'none'],
          [2, 'none'],
        ];
    let pick = null;
    for (const [rows, place] of options) {
      const avail = place === 'beside' ? besideW : full;
      const s = avail / (rows === 1 ? STRIP_W : STRIP2_W);
      if (s >= STRIP_MIN_SCALE) {
        pick = { rows, place, avail, s: Math.min(s, rows === 1 ? 1.05 : 1.15) };
        break;
      }
    }
    if (!pick) pick = { rows: 2, place: touch ? alt : 'none', avail: full, s: Math.max(0.6, full / STRIP2_W) };
    const { rows, place, s } = pick;
    const sw = (rows === 1 ? STRIP_W : STRIP2_W) * s;
    const sh = (rows === 1 ? STRIP_H : STRIP2_H) * s;
    let y = top0;
    let x = (W - sw) / 2;
    if (place === 'beside') {
      L.buttons = buttonRow(btnRight, top0);
      x = m + S.l + (pick.avail - sw) / 2;
    } else if (place === 'bar') {
      L.buttons = buttonRow(btnRight, top0);
      y = top0 + TOUCH_BTN + TOUCH_GAP;
      L.fps = rect(m + S.l + 4, top0 + (TOUCH_BTN - FPS_H) / 2, FPS_W, FPS_H);
    }
    L.scale = s;
    L.strip = rect(x, y, sw, sh, s);
    L.strip.rows = rows;
    if (place === 'under') L.buttons = buttonRow(btnRight, bottomOf(L.strip) + 8);
    const mapY = bottomOf(L.strip) + 8;
    let ms = Math.round(clamp(Math.min(W, H) * 0.26, 96, 150));
    // the map (and the FPS counter under it) stays clear of the touch stick
    if (ctl) ms = Math.max(72, Math.min(ms, ctl.stick.y - 8 - (place === 'bar' ? 0 : FPS_H + 6) - mapY));
    L.map = rect(m + S.l, mapY, ms, ms);
    if (place !== 'bar') L.fps = rect(m + S.l, bottomOf(L.map) + 6, FPS_W, FPS_H);
    bands(bottomOf(L.strip) + 8, [L.map, L.fps, L.buttons?.map, L.buttons?.pause, ...ctlRects]);
    return L;
  }

  if (cockpit) {
    // compact PFD in the top-right corner
    const s = clamp(Math.min(W / 1280, H / 720) * 0.82, 0.62, 1.05);
    L.mode = 'corner';
    L.scale = s;
    L.pfd = rect(W - PFD_W * s - m - S.r, top0, PFD_W * s, PFD_H * s, s);
    const ms = Math.round(clamp(MAP_SMALL * s, 130, 190));
    if (touch) {
      // pause + map buttons top-left, FPS beside them, the map underneath
      L.buttons = buttonRow(TOUCH_M + S.l + btnRowW, top0);
      L.fps = rect(TOUCH_M + S.l + btnRowW + 10, top0 + (TOUCH_BTN - FPS_H) / 2, FPS_W, FPS_H);
      L.map = rect(m + S.l, top0 + TOUCH_BTN + TOUCH_GAP, ms, ms);
    } else {
      L.map = rect(m + S.l, top0 + 34, ms, ms);
    }
    // annunciators under the PFD (kept on screen); the approach pill pushes them down when shown.
    // Three typical ones fit in a row; wider labels wrap into a second row (nothing sits under it).
    const wmax = 3 * annW + 2 * ANN_GAP;
    const wx = Math.min(L.pfd.x + L.pfd.w / 2, W - m - S.r - wmax / 2);
    L.warn = { x: Math.round(wx), y: bottomOf(L.pfd) + 8, dir: 'down', maxW: wmax, annW, perRow: 3, rows: 2, max: 6 };
    const warnBand = rect(wx - wmax / 2, L.warn.y, wmax, annBandH(2) + PILL_H * s + 8);
    const ss = freeSpan(top0, top0 + STACK_H, W / 2, [L.pfd, L.map, L.fps, L.buttons?.map, L.buttons?.pause, warnBand], W, m, 240);
    L.stack = { x: ss.x, y: top0, maxW: Math.min(STACK_MAX_W, ss.maxW) };
    toastRows(L.stack, [L.pfd, L.map, L.fps, L.buttons?.map, L.buttons?.pause, warnBand, ...ctlRects], H, m);
    L.topY = top0;
    return L;
  }

  if (touch || W < 600) {
    // phones / tablets / small windows: PFD at the top (touch controls own the bottom of the screen)
    L.mode = 'top';
    const maxH = H * (portrait ? 0.27 : 0.38);
    const s = clamp(Math.min((W - 2 * m - S.l - S.r) / PFD_W, maxH / PFD_H), 0.5, 1.1);
    L.scale = s;
    let pw = PFD_W * s;
    let px = (W - pw) / 2;
    let y = top0;
    let bar = false;
    if (touch) {
      // pause + map top-right beside the PFD, or in a button bar above it (portrait phones)
      bar = px + pw + 10 > btnRight - btnRowW;
      L.buttons = buttonRow(btnRight, top0);
      if (bar) {
        y = top0 + TOUCH_BTN + TOUCH_GAP;
        L.fps = rect(m + S.l + 4, top0 + (TOUCH_BTN - FPS_H) / 2, FPS_W, FPS_H);
      } else if (ctl) {
        // short landscape screens: keep the PFD + approach pill clear of the throttle / button cluster
        const r = ctl.right;
        const needY = y + (PFD_H + PILL_GAP + PILL_H) * s + 6;
        if (needY > r.y && px + pw > r.x - 8) {
          const lo = 12 + S.l + FPS_W + 8;
          const room = r.x - 8 - lo;
          if (room < pw) {
            L.scale = s * (room / pw);
            pw = room;
          }
          px = Math.max(lo, Math.min(px, r.x - 8 - pw));
        }
      }
    }
    const ps = L.scale;
    L.pfd = rect(px, y, pw, PFD_H * ps, ps);
    // the approach pill always has its row under the PFD: nothing jumps when it appears
    L.pill = rect(L.pfd.x + ((PFD_W - PILL_W) / 2) * ps, bottomOf(L.pfd) + PILL_GAP * ps, PILL_W * ps, PILL_H * ps);
    L.pillReserved = true;
    if (!touch) {
      const es = clamp(s * 0.9, 0.55, 1);
      L.engine = rect(m + S.l, H - ENG_H * es - m - S.b, ENG_W * es, ENG_H * es, es);
    }
    const fpsLeft = !bar && L.pfd.x >= 12 + S.l + FPS_W + 8;
    if (!bar && fpsLeft) L.fps = rect(12 + S.l, 10 + S.t, FPS_W, FPS_H);
    let ms = Math.round(portrait ? clamp(W * 0.3, 96, 150) : clamp(H * 0.3, 96, 150));
    const mapY = top0 + 30;
    // landscape: under the FPS counter, left of the PFD and clear of the touch stick
    if (!portrait && ctl) ms = Math.max(72, Math.min(ms, ctl.stick.y - 8 - mapY));
    const leftFits = !portrait && fpsLeft && m + S.l + ms + 8 <= L.pfd.x && mapY + ms <= (ctl ? ctl.stick.y - 8 : (L.engine?.y ?? H) - 8);
    if (leftFits) {
      L.map = rect(m + S.l, mapY, ms, ms);
    } else if (ctl) {
      // above the stick (the left cluster is lower than the throttle / button cluster)
      L.map = rect(m + S.l, ctl.stick.y - 16 - ms, ms, ms);
    } else {
      L.map = rect(W - ms - m - S.r, H - ms - m - S.b, ms, ms);
    }
    if (!bar && !fpsLeft) L.fps = rect(L.map.x + L.map.w - FPS_W, L.map.y - FPS_H - 6, FPS_W, FPS_H);
    bands(bottomOf(L.pill) + 6, [L.map, L.fps, L.buttons?.map, L.buttons?.pause, ...ctlRects]);
    return L;
  }

  // desktop chase/external views: PFD bottom-centre, engine/systems bottom-left, map bottom-right
  const s = clamp(Math.min(W / 1280, H / 720), 0.62, 1.4);
  L.scale = s;
  L.pfd = rect((W - PFD_W * s) / 2, H - PFD_H * s - m, PFD_W * s, PFD_H * s, s);
  L.engine = rect(m, H - ENG_H * s - m, ENG_W * s, ENG_H * s, s);
  const ms = Math.round(MAP_SMALL * s);
  L.map = rect(W - ms - m, H - ms - m, ms, ms);
  const wmaxD = Math.round(W * 0.92);
  const perRowD = annunciatorsFor(wmaxD, annW);
  L.warn = { x: Math.round(W / 2), y: L.pfd.y - 8, dir: 'up', maxW: wmaxD, annW, perRow: perRowD, rows: 1, max: perRowD };
  // the stack column stays clear of the FPS counter on narrow desktop windows
  const ds = freeSpan(top0, top0 + STACK_H, W / 2, [L.fps], W, m, 240);
  // the toast column may reach down to the annunciator band above the PFD
  const space = Math.max(0, Math.round(L.warn.y - annBandH(2) - 6 - top0));
  L.stack = { x: ds.x, y: top0, maxW: Math.min(STACK_MAX_W, ds.maxW), toasts: 3, toastsWithPill: 3, toastSpace: space, toastSpaceWithPill: Math.max(0, space - MISSION_ROW) };
  L.topY = top0;
  return L;
}

/** Does the box (x, y, w, h) intersect any of the first `n` rects of `rects`? (no allocation) */
export function boxHits(x, y, w, h, rects, n = rects.length) {
  for (let i = 0; i < n; i++) {
    const r = rects[i];
    if (x < r.x + r.w && x + w > r.x && y < r.y + r.h && y + h > r.y) return true;
  }
  return false;
}

/** Is a circle (x, y, rad) clear of the first `n` rects? */
function circleFree(x, y, rad, rects, n) {
  for (let i = 0; i < n; i++) {
    const r = rects[i];
    if (x + rad > r.x && x - rad < r.x + r.w && y + rad > r.y && y - rad < r.y + r.h) return false;
  }
  return true;
}

/**
 * Moves a point (the off-screen mission arrow, radius `rad`) out of the first `n` rects (HUD panels,
 * annunciators, mission pill, toasts, touch controls) to the nearest free spot on screen. Candidate
 * x: the original x or just beside a rect; candidate y in that column: the original y or just above /
 * below a rect that overlaps the column (pruned by distance). Stays put when it is already clear or
 * nothing is free. Mutates and returns `p` {x, y}; no allocation.
 */
export function nudgeOut(p, rad, rects, n, W, H) {
  const x0 = p.x;
  const y0 = p.y;
  if (circleFree(x0, y0, rad, rects, n)) return p;
  let best = Infinity;
  for (let i = -1; i < n; i++) {
    for (let a = 0; a < 2; a++) {
      if (i < 0 && a) continue;
      const x = i < 0 ? x0 : a ? rects[i].x + rects[i].w + rad + 1 : rects[i].x - rad - 1;
      if (x < rad || x > W - rad) continue;
      const dx2 = (x - x0) * (x - x0);
      if (dx2 >= best) continue;
      for (let j = -1; j < n; j++) {
        // only rects in this column constrain y here: their edges are the candidates
        if (j >= 0 && !(x + rad > rects[j].x && x - rad < rects[j].x + rects[j].w)) continue;
        for (let b = 0; b < 2; b++) {
          if (j < 0 && b) continue;
          const y = j < 0 ? y0 : b ? rects[j].y + rects[j].h + rad + 1 : rects[j].y - rad - 1;
          if (y < rad || y > H - rad) continue;
          const d = dx2 + (y - y0) * (y - y0);
          if (d < best && circleFree(x, y, rad, rects, n)) {
            best = d;
            p.x = x;
            p.y = y;
          }
        }
      }
    }
  }
  return p;
}

/** Fraction of the viewport covered by the HUD instrument panels (PFD + engine + strip). */
export function hudCoverage(L, width, height) {
  let a = 0;
  for (const r of [L.pfd, L.engine, L.strip]) if (r) a += r.w * r.h;
  return a / (width * height);
}

/**
 * Screen rectangles of every HUD element for overlap checks (tests, sandbox): panels, pill, map,
 * FPS, touch buttons, the annunciator band (its reserved rows, as wide as the annunciators that fit),
 * the mission pill at the top of the stack and the touch controls.
 * The mission pill is taken as wide as its whole slot (`stack.maxW`, its CSS max-width — the UI
 * shortens its label / drops the distance until it fits) unless `missionPillW` gives a real width.
 * @returns {{name:string, x:number, y:number, w:number, h:number}[]}
 */
export function layoutRects(L, { missionPillW = Infinity } = {}) {
  const out = [];
  const add = (name, r) => r && out.push({ name, x: r.x, y: r.y, w: r.w, h: r.h });
  add('pfd', L.pfd);
  add('engine', L.engine);
  add('strip', L.strip);
  if (L.pillReserved) add('pill', L.pill);
  add('map', L.map);
  add('fps', L.fps);
  add('btnPause', L.buttons?.pause);
  add('btnMap', L.buttons?.map);
  if (L.warn && L.warn.dir === 'down') {
    const aw = L.warn.annW ?? ANN_W;
    const w = Math.min(L.warn.maxW, (L.warn.perRow ?? 3) * (aw + ANN_GAP) - ANN_GAP);
    add('warn', { x: L.warn.x - w / 2, y: L.warn.y, w, h: annBandH(L.warn.rows ?? 1) });
  }
  if (L.stack) {
    const w = Math.min(L.stack.maxW, missionPillW);
    add('mission', { x: L.stack.x - w / 2, y: L.stack.y, w, h: 40 });
    // the toast rows that may show under the mission pill
    const tw = Math.min(L.stack.maxW, TOAST_COL_W);
    for (let i = 0; i < (L.stack.toastsWithPill ?? 0); i++) add(`toast${i}`, { x: L.stack.x - tw / 2, y: L.stack.y + MISSION_ROW + i * TOAST_ROW, w: tw, h: TOAST_ROW - 6 });
  }
  const c = L.controls;
  if (c) {
    add('stick', c.stick);
    add('thrLabel', c.label);
    add('throttle', c.throttle);
    c.buttons.forEach((b, i) => add(`grid${i}`, b));
    add('brake', c.brake);
  }
  return out;
}
