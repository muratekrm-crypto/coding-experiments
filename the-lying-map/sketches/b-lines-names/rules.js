// Lines and names: the rules, with no screen in them.
// Works as a classic <script> (window.Rules) and in Node (module.exports).
//
// A sheet is W x H cells (at most 30). Sets of cells are bit masks. An edge number e means
//   e <  N : the edge on the right of cell e
//   e >= N : the edge below cell e - N
// A state is { r, d, names, at }:
//   r, d   fresh ink lying on right edges / on lower edges (bit masks)
//   names  the left one of the two cells every word lies in
//   at     the cell the postie stands in
// What is not on the paper is in the pen, so ink can never be lost or gained.
(function (root) {
  'use strict';

  // Every word is two cells wide and is known by its left cell.
  const WORDS = { L: 'LAKE', H: 'HIGH' };

  // ---- reading a sheet from its drawing -----------------------------------------------------
  // Corners are + or @ (a spring). Lines: === or |  printed, ooo or o  fresh.
  // In a cell: a the postie, * the letterbox, L the left half of LAKE, H the left half of HIGH (l and h, the right half, are only drawn).
  function parse(puzzle) {
    const m = puzzle.map, H = (m.length - 1) / 2, W = (m[0].length - 1) / 4, N = W * H;
    const s = { W, H, N, full: 2 ** N - 1, printR: 0, printD: 0, frameR: 0, frameD: 0, springs: [], words: [], names0: [],
      r0: 0, d0: 0, pen0: puzzle.pen || 0, start: 0, goal: -1 };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = y * W + x, bit = 1 << c, cell = m[2 * y + 1].substr(4 * x + 1, 3), right = m[2 * y + 1][4 * x + 4], low = m[2 * y + 2].substr(4 * x + 1, 3);
      if (x === W - 1) s.frameR |= bit; else if (right === '|') s.printR |= bit; else if (right === 'o') s.r0 |= bit;
      if (y === H - 1) s.frameD |= bit; else if (low === '===') s.printD |= bit; else if (low === 'ooo') s.d0 |= bit;
      for (const ch of cell) {
        if (ch === 'a') s.start = c;
        if (ch === '*') s.goal = c;
        if (WORDS[ch]) { s.words.push(WORDS[ch]); s.names0.push(c); }
      }
    }
    for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) if (m[2 * y][4 * x] === '@') s.springs.push(y * (W + 1) + x);
    s.ink = s.pen0 + count(s.r0) + count(s.d0);
    s.ends = [];
    for (let e = 0; e < 2 * N; e++) {
      const c = e % N, x = c % W, y = (c - x) / W, V = W + 1;
      s.ends.push(e < N ? [y * V + x + 1, (y + 1) * V + x + 1] : [(y + 1) * V + x, (y + 1) * V + x + 1]);
    }
    return s;
  }
  const initial = s => ({ r: s.r0, d: s.d0, names: s.names0.slice(), at: s.start });

  // ---- small helpers ------------------------------------------------------------------------
  function count(x) { let n = 0; while (x) { x &= x - 1; n++; } return n; }
  const inPen = (s, st) => s.ink - count(st.r) - count(st.d);
  const isFrame = (s, e) => e < s.N ? !!(s.frameR >> e & 1) : !!(s.frameD >> (e - s.N) & 1);
  const isPrinted = (s, e) => e < s.N ? !!(s.printR >> e & 1) : !!(s.printD >> (e - s.N) & 1);
  const isFresh = (s, st, e) => e < s.N ? !!(st.r >> e & 1) : !!(st.d >> (e - s.N) & 1);

  // Everything joined to `from` without crossing a line of (R, D), inside `inside`.
  function flood(s, from, R, D, inside) {
    let x = from, p; const W = s.W;
    do { p = x; x |= ((x & ~R) << 1) | ((x >> 1) & ~R) | ((x & ~D) << W) | ((x >> W) & ~D); x &= inside; } while (x !== p);
    return x;
  }

  // Rivers: every line joined to a spring, line by line, runs with water.
  function running(s, R, D) {
    if (!s.springs.length) return [0, 0];
    const seen = new Set(s.springs), N = s.N; let wr = 0, wd = 0, again = true;
    const lines = []; for (let c = 0; c < N; c++) { if (R >> c & 1) lines.push(c); if (D >> c & 1) lines.push(N + c); }
    while (again) {
      again = false;
      for (let i = 0; i < lines.length; i++) {
        const e = lines[i]; if (e < 0) continue; const [a, b] = s.ends[e];
        if (seen.has(a) || seen.has(b)) { seen.add(a); seen.add(b); if (e < N) wr |= 1 << e; else wd |= 1 << (e - N); lines[i] = -1; again = true; }
      }
    }
    return [wr, wd];
  }

  // ---- the land that a paper describes ------------------------------------------------------
  function look(s, st) {
    const R = s.printR | st.r, D = s.printD | st.d, nR = R | s.frameR, nD = D | s.frameD;
    const v = { R, D, lake: 0, high: 0, wetR: 0, wetD: 0, places: [] };
    st.names.forEach((c, i) => {
      const place = flood(s, 1 << c, nR, nD, s.full); v.places.push(place);
      if (s.words[i] === 'LAKE') v.lake |= place; else v.high |= place;
    });
    [v.wetR, v.wetD] = running(s, R, D);
    const h = v.high;
    v.stopR = s.frameR | v.wetR | ((h ^ (h >> 1)) & ~s.frameR);
    v.stopD = s.frameD | v.wetD | ((h ^ (h >> s.W)) & ~s.frameD);
    return v;
  }
  const placeOf = (s, st, cell) => flood(s, 1 << cell, s.printR | st.r | s.frameR, s.printD | st.d | s.frameD, s.full);

  // Where word i can be slid to. A word and a line never cross, and two words never lie on each other.
  function slots(s, st, i) {
    const R = s.printR | st.r | s.frameR, D = s.printD | st.d | s.frameD, low = D | (D >> 1), W = s.W;
    let free = s.full & ~R;                                  // both halves fit: no line between them
    st.names.forEach((c, k) => { if (k !== i) free &= ~((1 << c) | (1 << (c + 1)) | (c ? 1 << (c - 1) : 0)); });
    let x = 1 << st.names[i], p;
    do { p = x; x |= ((x << 1) | (x >> 1) | ((x & ~low) << W) | ((x >> W) & ~low)) & free; } while (x !== p);
    return x;
  }
  const underWord = (st, e, N) => e < N && st.names.includes(e);

  // ---- feet ---------------------------------------------------------------------------------
  // The cell next to `c` in direction 0 up, 1 right, 2 down, 3 left, or -1; with the reason if feet stop there.
  function step(s, v, c, dir) {
    const W = s.W, x = c % W;
    if ((dir === 1 && x === W - 1) || (dir === 3 && x === 0) || (dir === 0 && c < W) || (dir === 2 && c + W >= s.N)) return { to: -1, why: 'frame' };
    const to = c + [-W, 1, W, -1][dir], a = Math.min(c, to), wet = dir % 2 ? v.wetR : v.wetD;
    if (wet >> a & 1) return { to: -1, why: 'river', cell: to };
    if ((v.high >> c & 1) !== (v.high >> to & 1)) return { to: -1, why: 'cliff', cell: to };
    if (v.lake >> to & 1) return { to: -1, why: 'lake', cell: to };
    return { to, why: '' };
  }
  // All cells the postie can walk to. The spot under the feet is always dry, whatever the paper says.
  function reach(s, v, from) {
    let seen = 1 << from; const todo = [from];
    while (todo.length) { const c = todo.pop(); for (let dir = 0; dir < 4; dir++) { const t = step(s, v, c, dir).to; if (t >= 0 && !(seen >> t & 1)) { seen |= 1 << t; todo.push(t); } } }
    return seen;
  }

  // ---- what the player can do ---------------------------------------------------------------
  // ['rub', edge]  ['draw', edge]  ['slide', word, cell]  ['walk', cell]
  function canDraw(s, st, e) { return e >= 0 && e < 2 * s.N && !isFrame(s, e) && !isPrinted(s, e) && !isFresh(s, st, e) && !underWord(st, e, s.N) && inPen(s, st) > 0; }
  function act(s, st, a) {
    const [what, i, j] = a, n = { r: st.r, d: st.d, names: st.names, at: st.at };
    if (what === 'rub') { if (!isFresh(s, st, i)) return null; if (i < s.N) n.r &= ~(1 << i); else n.d &= ~(1 << (i - s.N)); return n; }
    if (what === 'draw') { if (!canDraw(s, st, i)) return null; if (i < s.N) n.r |= 1 << i; else n.d |= 1 << (i - s.N); return n; }
    if (what === 'slide') {
      if (j === st.names[i] || !(slots(s, st, i) >> j & 1)) return null;
      n.names = st.names.slice(); n.names[i] = j; return n;
    }
    if (what === 'walk') { if (!(reach(s, look(s, st), st.at) >> i & 1)) return null; n.at = i; return n; }
    return null;
  }
  // Every change of the paper that is possible now.
  function changes(s, st) {
    const out = [], pen = inPen(s, st);
    for (let e = 0; e < 2 * s.N; e++) {
      if (isFresh(s, st, e)) out.push(['rub', e]); else if (pen > 0 && canDraw(s, st, e)) out.push(['draw', e]);
    }
    st.names.forEach((c, i) => { const p = slots(s, st, i); for (let j = 0; j < s.N; j++) if ((p >> j & 1) && j !== c) out.push(['slide', i, j]); });
    return out;
  }
  const solved = (s, st) => st.at === s.goal;

  const Rules = { parse, initial, look, placeOf, slots, step, reach, act, changes, canDraw, solved, inPen, isFrame, isPrinted, isFresh, flood, count, running };
  if (typeof module !== 'undefined') module.exports = Rules; else root.Rules = Rules;
})(typeof window !== 'undefined' ? window : globalThis);
