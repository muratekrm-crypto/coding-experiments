// The key: the rules, and nothing about the screen.
// The drawing never changes. Only the key does: a list of rows, each a sign and what it means.
(function (root) {
  'use strict';

  // What each meaning does to feet. Fire is the only one that looks at its neighbours.
  var STOPS = { WATER: true, FIRE: true };

  // A sheet is { map: [strings], points: {sign: [x, y]}, key: [[sign, meaning], ...], loops: [row, ...] }.
  // map: one character per square. ' ' is off the sheet. Every other character is a ground sign with a row in the key.
  // points: signs drawn once, on top of the ground. loops: r means a loop joins row r and row r + 1.
  function compile(sheet) {
    var W = 0, H = sheet.map.length, i;
    sheet.map.forEach(function (r) { W = Math.max(W, r.length); });
    var rowOf = {};
    sheet.key.forEach(function (k, r) { rowOf[k[0]] = r; });
    var N = W * H, ground = new Array(N), near = new Array(N);
    for (i = 0; i < N; i++) {
      var ch = sheet.map[(i / W) | 0][i % W] || ' ';
      ground[i] = ch === ' ' ? -1 : rowOf[ch];
      if (ground[i] === undefined) throw new Error('sign without a row in the key: ' + ch);
    }
    for (i = 0; i < N; i++) {
      near[i] = [];
      if (ground[i] < 0) continue;
      var x = i % W, y = (i / W) | 0;
      if (y > 0 && ground[i - W] >= 0) near[i].push(i - W);
      if (x < W - 1 && ground[i + 1] >= 0) near[i].push(i + 1);
      if (y < H - 1 && ground[i + W] >= 0) near[i].push(i + W);
      if (x > 0 && ground[i - 1] >= 0) near[i].push(i - 1);
    }
    var pointRows = Object.keys(sheet.points).map(function (s) { return rowOf[s]; });
    return { sheet: sheet, W: W, H: H, N: N, rows: sheet.key.length, ground: ground, near: near,
      pointRows: pointRows, signs: sheet.key.map(function (k) { return k[0]; }), loops: sheet.loops.slice() };
  }

  // State: what each row means, where each point sign lies, and in which order the point signs were laid down.
  function start(L) {
    var at = new Array(L.rows).fill(-1);
    Object.keys(L.sheet.points).forEach(function (s) {
      var p = L.sheet.points[s]; at[L.signs.indexOf(s)] = p[1] * L.W + p[0];
    });
    return { means: L.sheet.key.map(function (k) { return k[1]; }), at: at, laid: L.pointRows.slice() };
  }

  function youRow(s) { return s.means.indexOf('YOU'); }
  function here(s) { return s.at[youRow(s)]; }

  // Which row lies on top of a square? Your own sign does not count: you stand on what is under it.
  function topRow(L, s, c) {
    for (var i = s.laid.length - 1; i >= 0; i--) {
      var r = s.laid[i];
      if (s.at[r] === c && s.means[r] !== 'YOU') return r;
    }
    return L.ground[c];
  }

  // What every square of the land is. ASH is fire beside water.
  function land(L, s) {
    var m = new Array(L.N), c;
    for (c = 0; c < L.N; c++) m[c] = L.ground[c] < 0 ? null : s.means[topRow(L, s, c)];
    var out = m.slice();
    for (c = 0; c < L.N; c++) {
      if (m[c] !== 'FIRE') continue;
      if (s.means[L.ground[c]] === 'WATER' || L.near[c].some(function (d) { return m[d] === 'WATER'; })) out[c] = 'ASH';
    }
    return out;
  }

  // Everywhere the walker can get to, as a map from square to the square before it. Where they stand never stops them.
  function reach(L, s, ld) {
    ld = ld || land(L, s);
    var from = new Array(L.N).fill(-2), h = here(s), q = [h];
    from[h] = -1;
    for (var i = 0; i < q.length; i++) {
      L.near[q[i]].forEach(function (d) {
        if (from[d] === -2 && !STOPS[ld[d]]) { from[d] = q[i]; q.push(d); }
      });
    }
    return { from: from, list: q };
  }

  function solved(L, s) { return land(L, s)[here(s)] === 'LETTERBOX'; }

  // The row that is under your feet. It is held: no loop can change it.
  function held(L, s) { return topRow(L, s, here(s)); }

  function canPull(L, s, r) {
    if (L.loops.indexOf(r) < 0) return false;
    var h = held(L, s);
    return h !== r && h !== r + 1;
  }

  function pull(L, s, r) { return canPull(L, s, r) ? swap(L, s, r) : null; }

  function swap(L, s, r) { // the change itself, without asking whether it is allowed
    var n = { means: s.means.slice(), at: s.at.slice(), laid: s.laid.slice() }, you = youRow(s);
    n.means[r] = s.means[r + 1]; n.means[r + 1] = s.means[r];
    if (you === r || you === r + 1) { // the sign you leave behind now lies on top where you stood
      n.laid.splice(n.laid.indexOf(you), 1); n.laid.push(you);
    }
    return n;
  }

  function walk(L, s, c) {
    if (c === here(s)) return s;
    if (reach(L, s).from[c] === -2) return null;
    var n = { means: s.means.slice(), at: s.at.slice(), laid: s.laid.slice() };
    n.at[youRow(s)] = c;
    return n;
  }

  // Actions, as stored in solutions: { walk: [x, y] } or { pull: row }.
  function act(L, s, a) { return a.walk ? walk(L, s, a.walk[1] * L.W + a.walk[0]) : pull(L, s, a.pull); }

  var api = { STOPS: STOPS, compile: compile, start: start, youRow: youRow, here: here, topRow: topRow, land: land, reach: reach,
    solved: solved, held: held, canPull: canPull, pull: pull, swap: swap, walk: walk, act: act };
  if (typeof module !== 'undefined') module.exports = api; else root.Rules = api;
})(this);
