/* Loose ink: the rules, and nothing about the screen.
 *
 * The sheet is a fine raster. Every spot is stone (printed, never changes), earth (brown) or bare paper; water (blue) lies on top.
 * The state is a label per spot and a short table of regions, because everything inside one region has one height:
 *   lab[i]            region of spot i
 *   regs[r].k         0 bare, 1 earth, 2 stone
 *   regs[r].g         height of the ground of the region
 *   regs[r].a         area in square units (the same unit at every scale)
 *   regs[r].v         water lying on the region (area x depth)
 *   x, y              where the walker stands
 * Earth in a patch is g * a and never changes unless patches touch or part. Water never changes at all.
 */
(function (root) {
  'use strict';

  var NIB = 8;        // radius of the brush
  var WALL = 4;       // earth thinner than about twice this does not hold together
  var CRACK = 2.5;    // a crack thinner than about twice this closes when earth is painted beside it
  var CRUMB = 60;     // a speck smaller than this is no patch of its own
  var DAB = 2;        // distance between two dabs of a stroke
  var HMAX = 10;      // as dark as earth gets
  var HMIN = 0.2;     // as pale as earth gets
  var STEP = 1;       // a step up or down
  var BODY = 3;       // radius of the walker
  var REACH = 8;      // arm's length to the letterbox
  var EPS = 1e-6, SAME = 1e-5;

  // ---------------------------------------------------------------- shapes

  function inside(s, x, y) {
    if (s.rect) return x >= s.rect[0] && y >= s.rect[1] && x < s.rect[0] + s.rect[2] && y < s.rect[1] + s.rect[3];
    if (s.oval) { var dx = (x - s.oval[0]) / s.oval[2], dy = (y - s.oval[1]) / s.oval[3]; return dx * dx + dy * dy < 1; }
    if (s.poly) {
      var p = s.poly, c = false;
      for (var i = 0, j = p.length - 1; i < p.length; j = i++)
        if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
      return c;
    }
    if (s.line) {
      var q = s.line, r = s.width / 2;
      for (var k = 0; k + 3 < q.length; k += 2) if (segDist(x, y, q[k], q[k + 1], q[k + 2], q[k + 3]) < r) return true;
      return false;
    }
    return true; // no shape: the whole sheet
  }
  function segDist(x, y, ax, ay, bx, by) {
    var ux = bx - ax, uy = by - ay, l = ux * ux + uy * uy;
    var t = l ? Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / l)) : 0;
    return Math.hypot(x - ax - t * ux, y - ay - t * uy);
  }
  function disc(r) {
    var o = [], n = Math.ceil(r);
    for (var y = -n; y <= n; y++) for (var x = -n; x <= n; x++) if (x * x + y * y <= r * r + 1e-9) o.push([x, y]);
    return o;
  }

  // ---------------------------------------------------------------- the printed sheet

  /** Rasterise a sheet. scale 1 is the real thing, 2 or 4 a coarser copy for searching. */
  function prepare(def, scale) {
    scale = scale || 1;
    var W = Math.round(320 / scale), H = Math.round(240 / scale), N = W * H;
    var kind = new Uint8Array(N), hgt = new Float64Array(N);
    var layers = def.print || [];
    for (var y = 0, i = 0; y < H; y++) for (var x = 0; x < W; x++, i++) {
      var px = (x + 0.5) * scale, py = (y + 0.5) * scale, k = 0, h = 0;
      for (var n = 0; n < layers.length; n++) {
        var s = layers[n];
        if (!inside(s, px, py)) continue;
        if (s.stone !== undefined) { k = 2; h = s.stone; }
        else if (s.earth !== undefined) { if (k !== 2 || s.over) { k = 1; h = s.earth; } }
        else { k = 0; h = 0; }
      }
      kind[i] = k; hgt[i] = h;
    }
    var P = {
      def: def, scale: scale, W: W, H: H, N: N, cell: scale * scale,
      nib: disc(NIB / scale), wall: disc(Math.max(WALL / scale, 1)), crack: disc(Math.max(CRACK / scale, scale > 2 ? 0 : 1)),
      nibR: NIB / scale, wallR: Math.ceil(Math.max(WALL / scale, 1)), crackR: Math.ceil(CRACK / scale),
      stoneLab: new Int16Array(N), stones: [], stoneAdj: [],
      box: def.box ? def.box.slice() : null,
      kind: new Uint8Array(N).fill(2), next: new Uint8Array(N), stack: new Int32Array(N), seen: new Int32Array(N), stamp: 0, near: null
    };
    // stone plates keep their label for ever
    P.stoneLab.fill(-1);
    for (i = 0; i < N; i++) if (kind[i] === 2 && P.stoneLab[i] < 0) {
      var id = P.stones.length, a = 0, sp = 0; h = hgt[i];
      P.stack[sp++] = i; P.stoneLab[i] = id;
      while (sp) {
        var c = P.stack[--sp], cx = c % W; a++;
        if (cx > 0) sp = tryStone(c - 1); if (cx < W - 1) sp = tryStone(c + 1);
        if (c >= W) sp = tryStone(c - W); if (c < N - W) sp = tryStone(c + W);
      }
      P.stones.push({ k: 2, g: h, a: a * P.cell, v: 0 });
    }
    function tryStone(j) { if (kind[j] === 2 && P.stoneLab[j] < 0 && hgt[j] === h) { P.stoneLab[j] = id; P.stack[sp++] = j; } return sp; }
    P.near = ring(BODY / scale);
    P.open = []; P.stones.forEach(function () { P.stoneAdj.push(new Uint8Array(P.stones.length)); });
    for (i = 0; i < N; i++) {
      var sa = P.stoneLab[i]; if (sa < 0) { P.open.push(i); continue; }
      if (i % W < W - 1) nextTo(sa, P.stoneLab[i + 1]); if (i < N - W) nextTo(sa, P.stoneLab[i + W]);
    }
    P.open = Int32Array.from(P.open);
    function nextTo(p, q) { if (q >= 0 && q !== p) { P.stoneAdj[p][q] = 1; P.stoneAdj[q][p] = 1; } }
    // first state: earth patches take the mean of what was printed on them
    var S = { P: P, lab: new Int16Array(N), regs: [], adj: null, x: def.start[0] / scale, y: def.start[1] / scale };
    var L = label(P, function (j) { return kind[j]; });
    S.lab = L.lab;
    var sum = new Float64Array(L.regs.length);
    for (i = 0; i < N; i++) sum[S.lab[i]] += hgt[i] * P.cell;
    S.regs = L.regs; S.adj = L.adj;
    S.regs.forEach(function (r, n) { if (r.k === 1) r.g = sum[n] / r.a; });
    (def.water || []).forEach(function (w) {
      var s0 = S.lab[idx(P, w.at[0] / scale, w.at[1] / scale)], todo = [s0], got = {}; got[s0] = 1;
      while (todo.length) {
        var r = todo.pop(), R = S.regs[r];
        if (R.g >= w.level) continue;
        R.v = R.a * (w.level - R.g);
        for (var q = 0; q < S.regs.length; q++) if (S.adj[r][q] && !got[q]) { got[q] = 1; todo.push(q); }
      }
    });
    settle(S.regs, S.adj);
    P.first = S;
    return S;
  }
  function ring(r) {
    if (r < 1) return [];
    var o = []; for (var n = 0; n < 12; n++) o.push([Math.round(r * Math.cos(n * Math.PI / 6)), Math.round(r * Math.sin(n * Math.PI / 6))]);
    return o;
  }
  function idx(P, x, y) {
    x = Math.max(0, Math.min(P.W - 1, Math.floor(x))); y = Math.max(0, Math.min(P.H - 1, Math.floor(y)));
    return y * P.W + x;
  }

  // ---------------------------------------------------------------- regions

  /** Give every spot its region. Earth touches at corners too, water does not, so a slanting bank holds. */
  function label(P, kindOf) {
    var W = P.W, N = P.N, lab = new Int16Array(P.stoneLab), st = P.stack, regs = [], kind = P.kind, open = P.open, M = open.length, S0 = P.stones.length, i, n;
    for (n = 0; n < M; n++) kind[open[n]] = kindOf(open[n]);
    for (i = 0; i < S0; i++) { var s = P.stones[i]; regs.push({ k: 2, g: s.g, a: s.a, v: 0 }); }
    for (n = 0; n < M; n++) if (lab[i = open[n]] < 0) {
      var id = regs.length, k = kind[i], a = 0, sp = 0;
      st[sp++] = i; lab[i] = id;
      while (sp) {
        var c = st[--sp], x = c % W, l = x > 0, r = x < W - 1, u = c >= W, d = c < N - W, j; a++;
        if (l && lab[j = c - 1] < 0 && kind[j] === k) { lab[j] = id; st[sp++] = j; }
        if (r && lab[j = c + 1] < 0 && kind[j] === k) { lab[j] = id; st[sp++] = j; }
        if (u && lab[j = c - W] < 0 && kind[j] === k) { lab[j] = id; st[sp++] = j; }
        if (d && lab[j = c + W] < 0 && kind[j] === k) { lab[j] = id; st[sp++] = j; }
        if (k === 1) {
          if (u && l && lab[j = c - W - 1] < 0 && kind[j] === 1) { lab[j] = id; st[sp++] = j; }
          if (u && r && lab[j = c - W + 1] < 0 && kind[j] === 1) { lab[j] = id; st[sp++] = j; }
          if (d && l && lab[j = c + W - 1] < 0 && kind[j] === 1) { lab[j] = id; st[sp++] = j; }
          if (d && r && lab[j = c + W + 1] < 0 && kind[j] === 1) { lab[j] = id; st[sp++] = j; }
        }
      }
      regs.push({ k: k, g: 0, a: a * P.cell, v: 0 });
    }
    var R = regs.length, adj = [], p, q;
    for (i = 0; i < R; i++) { adj.push(new Uint8Array(R)); if (i < S0) adj[i].set(P.stoneAdj[i]); }
    for (n = 0; n < M; n++) {
      i = open[n]; p = lab[i]; x = i % W;
      if (x > 0 && (q = lab[i - 1]) !== p) { adj[p][q] = 1; adj[q][p] = 1; }
      if (x < W - 1 && (q = lab[i + 1]) !== p) { adj[p][q] = 1; adj[q][p] = 1; }
      if (i >= W && (q = lab[i - W]) !== p) { adj[p][q] = 1; adj[q][p] = 1; }
      if (i < N - W && (q = lab[i + W]) !== p) { adj[p][q] = 1; adj[q][p] = 1; }
    }
    return { lab: lab, regs: regs, adj: adj };
  }

  /** Water runs until something stops it, and lies level. Regions are flat, so this is exact arithmetic on a small table. */
  function settle(regs, adj) {
    var n = regs.length, pool = new Int16Array(n), i, j;
    function top(r) { return regs[r].v > EPS * regs[r].a ? regs[r].g + regs[r].v / regs[r].a : regs[r].g; }
    for (var turn = 0; turn < 4000; turn++) {
      var T = [], wet = [], members = [];
      for (i = 0; i < n; i++) { T.push(top(i)); wet.push(regs[i].v > EPS * regs[i].a); pool[i] = -1; }
      for (i = 0; i < n; i++) if (pool[i] < 0) {
        var set = [i]; pool[i] = members.length;
        if (wet[i]) for (var s = 0; s < set.length; s++) for (j = 0; j < n; j++)
          if (adj[set[s]][j] && pool[j] < 0 && wet[j] && Math.abs(T[j] - T[i]) < SAME) { pool[j] = members.length; set.push(j); }
        members.push(set);
      }
      // the lowest pool that can still run somewhere runs first
      var best = null;
      for (var p = 0; p < members.length; p++) {
        if (!wet[members[p][0]]) continue;
        var o = outlet(p, -1, T[members[p][0]] - SAME);
        if (o && (!best || T[members[p][0]] < best.L)) best = { p: p, L: T[members[p][0]], c: o.c, q: o.q };
      }
      if (!best) return;
      var direct = true, Q = best.q, guard = 0;
      while (guard++ < n) { // a pool that stands at its own brim only passes the water on
        var Tq = T[members[Q][0]];
        if (!wet[members[Q][0]]) break;
        var o2 = outlet(Q, best.p, Tq + SAME);
        if (!o2 || o2.q === best.p) break;
        Q = o2.q; direct = false;
      }
      var mp = members[best.p], mq = members[Q], Ap = 0, Aq = 0, floor = best.c, Lq = T[mq[0]], lid = best.L;
      mp.forEach(function (r) { Ap += regs[r].a; floor = Math.max(floor, regs[r].g); });
      mq.forEach(function (r) { Aq += regs[r].a; });
      for (i = 0; i < mq.length; i++) for (j = 0; j < n; j++) if (adj[mq[i]][j] && pool[j] !== Q) {
        var e = Math.max(T[j], regs[mq[i]].g); if (e > Lq + SAME && e < lid) lid = e;
      }
      var x = Math.min(Ap * (best.L - floor), Aq * (lid - Lq));
      if (direct) x = Math.min(x, (best.L - Lq) * Ap * Aq / (Ap + Aq));
      mp.forEach(function (r) { regs[r].v = Math.max(0, regs[r].v - x * regs[r].a / Ap); });
      mq.forEach(function (r) { regs[r].v += x * regs[r].a / Aq; });
    }
    /** where pool p would run over if it stood at level L */
    function outlet(p, not, L) {
      var b = null, set = members[p];
      for (var s = 0; s < set.length; s++) for (var q = 0; q < n; q++) {
        if (!adj[set[s]][q] || pool[q] === p || pool[q] === not) continue;
        var c = Math.max(regs[set[s]].g, regs[q].g);
        if (c < L && T[q] < T[set[0]] - SAME && c < T[set[0]] + SAME && (!b || c < b.c - EPS || (c < b.c + EPS && T[q] < T[members[b.q][0]]))) b = { c: c, q: pool[q] };
      }
      return b;
    }
  }

  // ---------------------------------------------------------------- the brush

  /** What the brush carries if pressed here: 1 earth, 0 clean (it wipes), -1 off the sheet. */
  function carries(S, x, y) {
    var P = S.P, fx = x / P.scale, fy = y / P.scale;
    if (fx < 0 || fy < 0 || fx >= P.W || fy >= P.H) return -1;
    return S.regs[S.lab[idx(P, fx, fy)]].k === 1 ? 1 : 0;
  }

  /** The spots one dab changes. */
  function footprint(S, x, y, kind) {
    var P = S.P, W = P.W, H = P.H, lab = S.lab, regs = S.regs;
    var cx = Math.floor(x / P.scale), cy = Math.floor(y / P.scale), out = [], n, px, py, i;
    var stamp = ++P.stamp, seen = P.seen, m;
    function k(qx, qy) { return qx < 0 || qy < 0 || qx >= W || qy >= H ? 2 : regs[lab[qy * W + qx]].k; }
    if (kind === 1) {
      // only paper the wet earth can reach inside the brush: it does not jump over stone
      var inDisc = {}, st = [];
      for (n = 0; n < P.nib.length; n++) {
        px = cx + P.nib[n][0]; py = cy + P.nib[n][1]; m = k(px, py);
        if (m === 2) continue;
        inDisc[py * W + px] = m; if (m === 1) st.push(py * W + px);
      }
      while (st.length) {
        i = st.pop(); if (seen[i] === stamp) continue; seen[i] = stamp;
        if (inDisc[i] === 0) out.push(i);
        px = i % W;
        if (px > 0 && inDisc[i - 1] !== undefined) st.push(i - 1);
        if (px < W - 1 && inDisc[i + 1] !== undefined) st.push(i + 1);
        if (inDisc[i - W] !== undefined) st.push(i - W);
        if (inDisc[i + W] !== undefined) st.push(i + W);
      }
      if (out.length && P.crackR) tidy(P.crack, P.crackR, 0);
    } else {
      for (n = 0; n < P.nib.length; n++) {
        px = cx + P.nib[n][0]; py = cy + P.nib[n][1];
        if (k(px, py) === 1) { i = py * W + px; seen[i] = stamp; out.push(i); }
      }
      if (out.length) tidy(P.wall, P.wallR, 1);
    }
    return out;

    function beside(i) {
      var bx = i % W, by = (i - bx) / W;
      for (var v = -1; v <= 1; v++) for (var u = -1; u <= 1; u++) { var kk = k(bx + u, by + v); if (kk === 1 || (kk === 0 && seen[(by + v) * W + bx + u] === stamp)) return true; }
      return false;
    }
    /** near the brush: earth too thin to stand falls to the brush, cracks too thin to see close */
    function tidy(d, r, wantKind) {
      var R = Math.ceil(P.nibR) + r * 2 + 1, sz = 2 * (R + r) + 1, full = new Uint8Array(sz * sz), a, b, q, ok;
      var ox = cx - R - r, oy = cy - R - r;
      for (b = 0; b < sz; b++) for (a = 0; a < sz; a++) {
        var qx = ox + a, qy = oy + b, kk = k(qx, qy);
        var touched = kk !== 2 && seen[qy * W + qx] === stamp;   // solid once this dab has landed
        full[b * sz + a] = kk === 2 || (wantKind === 1 ? kk === 1 && !touched : kk === 1 || touched) ? 1 : 0;
      }
      // wantKind 1: opening of what stands; wantKind 0: closing of what stands
      var want = wantKind === 1 ? 1 : 0, core = new Uint8Array(sz * sz), more = [];
      for (b = r; b < sz - r; b++) for (a = r; a < sz - r; a++) {
        ok = 1; for (q = 0; q < d.length; q++) if (full[(b + d[q][1]) * sz + a + d[q][0]] !== want) { ok = 0; break; }
        core[b * sz + a] = ok;
      }
      for (b = 2 * r; b < sz - 2 * r; b++) for (a = 2 * r; a < sz - 2 * r; a++) {
        if (full[b * sz + a] !== want) continue;
        var gx = ox + a, gy = oy + b, kg = k(gx, gy);
        if (kg !== wantKind) continue;
        ok = 0; for (q = 0; q < d.length; q++) if (core[(b + d[q][1]) * sz + a + d[q][0]]) { ok = 1; break; }
        if (!ok) more.push(gy * W + gx);
      }
      if (wantKind === 0) { // a crack closes from the earth outwards, never on its own
        for (var grew = true; grew;) {
          grew = false;
          for (q = more.length - 1; q >= 0; q--) if (beside(more[q])) { seen[more[q]] = stamp; out.push(more[q]); more.splice(q, 1); grew = true; }
        }
        return;
      }
      for (q = 0; q < more.length; q++) { seen[more[q]] = stamp; out.push(more[q]); }
    }
  }

  /** One dab. Returns the new state, or the same state when nothing can move. */
  function dab(S, x, y, kind) {
    var P = S.P, f = footprint(S, x, y, kind);
    if (!f.length) return S;
    var old = S.lab, or = S.regs, mark = P.next, i, n, r, L, more = true;
    for (n = 0; n < f.length; n++) mark[f[n]] = 1;
    while (more) {
      L = label(P, function (j) { return mark[j] ? kind : or[old[j]].k; });
      // a crumb this dab would leave behind goes with the dab: a speck of earth cut off, or a speck of paper shut in
      more = false;
      for (r = P.stones.length; r < L.regs.length; r++) if (L.regs[r].k !== kind && L.regs[r].a < CRUMB) L.regs[r].crumb = more = true;
      if (more) { more = false; for (n = 0; n < P.open.length; n++) if (L.regs[L.lab[i = P.open[n]]].crumb && or[old[i]].a >= CRUMB) { mark[i] = 1; f.push(i); more = true; } }
    }
    for (n = 0; n < f.length; n++) mark[f[n]] = 0;
    var R = L.regs.length, O = or.length, pair = new Float64Array(O * R), lab = L.lab, c = P.cell;
    for (n = 0; n < P.open.length; n++) { i = P.open[n]; pair[old[i] * R + lab[i]] += c; }
    for (n = 0; n < P.stones.length; n++) pair[n * R + n] = or[n].a;
    // water stays on its spot unless earth pushes it aside, earth stays in its patch
    var stay = new Float64Array(O), earth = new Float64Array(R), o;
    for (o = 0; o < O; o++) for (r = 0; r < R; r++) if (pair[o * R + r]) {
      if (or[o].k === L.regs[r].k) stay[o] += pair[o * R + r];
    }
    for (o = 0; o < O; o++) if (or[o].v) for (r = 0; r < R; r++) if (pair[o * R + r]) {
      // earth painted into water pushes it aside, on the side where it was painted
      if (kind === 1 && or[o].k === 0 && stay[o]) { if (L.regs[r].k === 0) L.regs[r].v += or[o].v * pair[o * R + r] / stay[o]; }
      else L.regs[r].v += or[o].v * pair[o * R + r] / or[o].a;
    }
    for (o = 0; o < O; o++) if (or[o].k === 1) {
      if (!stay[o]) return S;                                   // the last crumb of a patch cannot be wiped away
      for (r = 0; r < R; r++) if (L.regs[r].k === 1 && pair[o * R + r]) earth[r] += or[o].g * or[o].a * pair[o * R + r] / stay[o];
    }
    for (r = 0; r < R; r++) if (L.regs[r].k === 1) {
      L.regs[r].g = earth[r] / L.regs[r].a;
      if (kind === 0 && L.regs[r].g > HMAX) { var was = 0; for (o = 0; o < O; o++) if (or[o].k === 1 && pair[o * R + r]) was = Math.max(was, or[o].g); if (L.regs[r].g > was + EPS) return S; }
      if (kind === 1 && L.regs[r].g < HMIN) return S;
    }
    settle(L.regs, L.adj);
    var T = { P: P, lab: lab, regs: L.regs, adj: L.adj, x: S.x, y: S.y, changed: f };
    return T;
  }

  /** A stroke: dabs along a line through the points [x,y,x,y,...]. What the first spot is, the whole stroke is. */
  function stroke(S, pts) {
    var kind = carries(S, pts[0], pts[1]);
    if (kind < 0) return S;
    S = dab(S, pts[0], pts[1], kind);
    var px = pts[0], py = pts[1], step = Math.max(DAB, S.P.scale);
    for (var n = 2; n < pts.length; n += 2) {
      var d = Math.hypot(pts[n] - px, pts[n + 1] - py), m = Math.floor(d / step + 1e-6);
      if (!m) continue;
      var ux = (pts[n] - px) / d * step, uy = (pts[n + 1] - py) / d * step;
      for (var q = 0; q < m; q++) { px += ux; py += uy; S = dab(S, px, py, kind); }
    }
    return S;
  }

  // ---------------------------------------------------------------- the walker

  function topOf(R) { return R.g + R.v / R.a; }
  function tops(S) { return S.regs.map(topOf); }
  function clear(S, T, x, y) {
    var P = S.P, h = T[S.lab[y * P.W + x]], n = P.near;
    for (var q = 0; q < n.length; q++) {
      var qx = x + n[q][0], qy = y + n[q][1];
      if (qx < 0 || qy < 0 || qx >= P.W || qy >= P.H) return false;
      if (T[S.lab[qy * P.W + qx]] > h + STEP + SAME) return false;
    }
    return true;
  }
  /** Everywhere the walker can go now. from[i] is the spot before i, -1 unreached. */
  function reach(S) {
    var P = S.P, W = P.W, N = P.N, T = tops(S), lab = S.lab, from = new Int32Array(N).fill(-1), st = P.stack;
    var s = idx(P, S.x, S.y), sx = s % W, sy = (s - sx) / W, a = 0, b = 0, tight = !clear(S, T, sx, sy), near = 6 / P.scale; from[s] = s; st[b++] = s;
    while (a < b) {
      var c = st[a++], x = c % W, y = (c - x) / W, h = T[lab[c]];
      if (x > 0) go(c - 1, x - 1, y); if (x < W - 1) go(c + 1, x + 1, y);
      if (y > 0) go(c - W, x, y - 1); if (y < P.H - 1) go(c + W, x, y + 1);
    }
    function go(j, qx, qy) {
      if (from[j] >= 0) return;
      var d = T[lab[j]] - h; if (d > STEP + SAME || d < -STEP - SAME) return;
      // the body needs room, but whoever was just walled in may edge out again
      if (!clear(S, T, qx, qy) && !(tight && Math.abs(qx - sx) + Math.abs(qy - sy) <= near && !clear(S, T, x, y))) return;
      from[j] = c; st[b++] = j;
    }
    return from;
  }
  /** Can a hand at spot i touch the letterbox? It stands on the ground, not on the water. */
  function boxGround(S) { var P = S.P; return S.regs[S.lab[idx(P, P.box[0] / P.scale, P.box[1] / P.scale)]].g; }
  function touches(S, i, T) {
    var P = S.P; if (!P.box) return false;
    var x = (i % P.W + 0.5) * P.scale, y = (Math.floor(i / P.W) + 0.5) * P.scale;
    if (Math.hypot(x - P.box[0], y - P.box[1]) > REACH) return false;
    return Math.abs((T || tops(S))[S.lab[i]] - boxGround(S)) <= STEP + SAME;
  }
  /** The spot from which the letterbox can be touched, or -1. */
  function solution(S, from) {
    var P = S.P; if (!P.box) return -1;
    from = from || reach(S);
    var T = tops(S), r = Math.ceil(REACH / P.scale), cx = Math.floor(P.box[0] / P.scale), cy = Math.floor(P.box[1] / P.scale), best = -1, bd = 1e9;
    for (var y = Math.max(0, cy - r); y <= Math.min(P.H - 1, cy + r); y++) for (var x = Math.max(0, cx - r); x <= Math.min(P.W - 1, cx + r); x++) {
      var i = y * P.W + x; if (from[i] < 0) continue;
      var d = (x - cx) * (x - cx) + (y - cy) * (y - cy);
      if (d < bd && touches(S, i, T)) { bd = d; best = i; }
    }
    return best;
  }
  function moved(S, x, y) { return { P: S.P, lab: S.lab, regs: S.regs, adj: S.adj, x: x, y: y }; }
  /** Walk to a point if there is a way; otherwise stay. */
  function walk(S, x, y, from) {
    var P = S.P, i = idx(P, x / P.scale, y / P.scale); from = from || reach(S);
    if (from[i] >= 0) return moved(S, x / P.scale, y / P.scale);
    // the exact spot may be a wall's edge: take the nearest spot within a few paces
    var n = Math.ceil(6 / P.scale), cx = i % P.W, cy = Math.floor(i / P.W), best = -1, bd = 1e9;
    for (var dy = -n; dy <= n; dy++) for (var dx = -n; dx <= n; dx++) {
      var qx = cx + dx, qy = cy + dy; if (qx < 0 || qy < 0 || qx >= P.W || qy >= P.H) continue;
      if (from[qy * P.W + qx] >= 0 && dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; best = qy * P.W + qx; }
    }
    return best < 0 ? S : moved(S, best % P.W + 0.5, Math.floor(best / P.W) + 0.5);
  }
  /** An action is {stroke:[x,y,...]} or {walk:[x,y]}, always in sheet units. */
  function act(S, a) { return a.stroke ? stroke(S, a.stroke) : a.walk ? walk(S, a.walk[0], a.walk[1]) : S; }
  function solved(S) { return solution(S) >= 0; }
  function totals(S) {
    var e = 0, w = 0; S.regs.forEach(function (r) { if (r.k === 1) e += r.g * r.a; w += r.v; }); return { earth: e, water: w };
  }
  function at(S, x, y) { var P = S.P, r = S.regs[S.lab[idx(P, x / P.scale, y / P.scale)]]; return { k: r.k, g: r.g, depth: r.v / r.a, top: topOf(r), a: r.a }; }

  var api = {
    NIB: NIB, HMAX: HMAX, HMIN: HMIN, STEP: STEP, DAB: DAB, BODY: BODY, REACH: REACH,
    prepare: prepare, carries: carries, footprint: footprint, dab: dab, stroke: stroke, reach: reach, walk: walk, act: act, moved: moved,
    solution: solution, solved: solved, touches: touches, tops: tops, clear: clear, totals: totals, at: at, idx: idx
  };
  if (typeof module !== 'undefined') module.exports = api;
  root.Rules = api;
})(typeof window !== 'undefined' ? window : globalThis);
