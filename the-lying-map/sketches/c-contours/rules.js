// Contours: the rules, as pure functions. No screen code. Browser (window.Rules) and Node (require).
//
//   1. A closed line lifts everything inside it by one step. A gap lets it sink back.
//      Exactly: the height of a place is the number of lines you must cross to leave the sheet, by the way that crosses fewest.
//      So one line can never hold up more than one step. Whatever stands on the ground rides with it.
//   2. You walk on the level. You climb nothing and you jump off nothing.
//   3. Water runs from its spring over everything level or lower. In water you float, and cannot walk.
//   4. Brown lines are ink: rub one out and you hold it, draw it anywhere. Black lines are printed and stay.
(function () {
  'use strict';

  // ---- the sheet -------------------------------------------------------------------------------------------------
  // map: rows of text, 4 characters per cell. '---' and '|' printed, '~~~' and '!' brown ink, '@' you, 'X' letterbox, 'S' spring.
  function sheet(def) {
    const rows = def.map, H = (rows.length - 1) / 2, W = def.width, n = W * H, OUT = n;
    const edges = [], id = {}, springs = [];
    let start = -1, goal = -1;
    const cell = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? OUT : y * W + x);
    for (let y = 0; y <= H; y++) for (let x = 0; x < W; x++) { id['h' + x + ',' + y] = edges.length; edges.push({ name: 'h' + x + ',' + y, k: 'h', x, y, a: cell(x, y - 1), b: cell(x, y) }); }
    for (let y = 0; y < H; y++) for (let x = 0; x <= W; x++) { id['v' + x + ',' + y] = edges.length; edges.push({ name: 'v' + x + ',' + y, k: 'v', x, y, a: cell(x - 1, y), b: cell(x, y) }); }
    const printed = new Uint8Array(edges.length), ink = new Uint8Array(edges.length), at = (r, c) => (rows[r] || '')[c] || ' ';
    let drawn = 0;
    const put = (e, ch) => { if (ch === '-' || ch === '|') printed[e] = 1; else if (ch === '~' || ch === '!') { ink[e] = 1; drawn++; } };
    for (let y = 0; y <= H; y++) for (let x = 0; x < W; x++) put(id['h' + x + ',' + y], at(2 * y, 4 * x + 2));
    for (let y = 0; y < H; y++) for (let x = 0; x <= W; x++) {
      put(id['v' + x + ',' + y], at(2 * y + 1, 4 * x));
      for (let i = 1; i < 4 && x < W; i++) { const ch = at(2 * y + 1, 4 * x + i), c = cell(x, y); if (ch === '@') start = c; if (ch === 'X') goal = c; if (ch === 'S') springs.push(c); }
    }
    const beside = Array.from({ length: n + 1 }, () => []);            // cell -> [edge, neighbour, edge, neighbour, ...]
    edges.forEach((e, i) => { if (e.a !== e.b) { beside[e.a].push(i, e.b); beside[e.b].push(i, e.a); } });
    return { title: def.title, W, H, n, OUT, edges, id, printed, springs, start, goal, beside, first: { ink, pen: def.pen || 0, at: start }, total: drawn + (def.pen || 0) };
  }

  const begin = s => ({ ink: s.first.ink.slice(), pen: s.first.pen, at: s.first.at });

  // ---- the land that a set of lines describes --------------------------------------------------------------------
  function heights(s, ink, out) {
    const h = out || new Int8Array(s.n + 1); h.fill(-1); h[s.OUT] = 0;
    let layer = [s.OUT], d = 0;
    while (layer.length) {
      const next = [];
      for (let i = 0; i < layer.length; i++) {                          // layer grows while we read it: open ground is level
        const near = s.beside[layer[i]];
        for (let j = 0; j < near.length; j += 2) {
          const o = near[j + 1]; if (h[o] >= 0) continue;
          if (s.printed[near[j]] || ink[near[j]]) next.push(o); else { h[o] = d; layer.push(o); }
        }
      }
      d++; layer = [];
      for (const o of next) if (h[o] < 0) { h[o] = d; layer.push(o); }
    }
    return h;
  }

  function water(s, h, out) {
    const wet = out || new Uint8Array(s.n); wet.fill(0); const todo = [];
    for (const c of s.springs) { wet[c] = 1; todo.push(c); }
    while (todo.length) { const c = todo.pop(), near = s.beside[c]; for (let j = 1; j < near.length; j += 2) { const o = near[j]; if (o !== s.OUT && !wet[o] && h[o] <= h[c]) { wet[o] = 1; todo.push(o); } } }
    return wet;
  }

  function land(s, ink) { const h = heights(s, ink); return { h, wet: water(s, h) }; }

  // every cell you can walk to: level ground, dry
  function reach(s, l, from) {
    const seen = new Int16Array(s.n).fill(-1); seen[from] = from; if (l.wet[from]) return seen;
    const q = [from];
    for (let i = 0; i < q.length; i++) { const near = s.beside[q[i]]; for (let j = 1; j < near.length; j += 2) { const o = near[j]; if (o !== s.OUT && seen[o] < 0 && l.h[o] === l.h[from] && !l.wet[o]) { seen[o] = q[i]; q.push(o); } } }
    return seen;                                                          // seen[c] = the cell you came from, or -1
  }
  function path(s, l, from, to) { const seen = reach(s, l, from); if (seen[to] < 0) return null; const p = []; for (let c = to; c !== from; c = seen[c]) p.unshift(c); return p; }

  // ---- acting ----------------------------------------------------------------------------------------------------
  // An action is { line: 'v3,2' } (draw it if blank, rub it out if brown) or { walk: [x, y] }.
  function act(s, state, a) {
    if (a.line !== undefined) {
      const e = s.id[a.line]; if (e === undefined || s.printed[e]) return null;
      if (!state.ink[e] && state.pen < 1) return null;
      const ink = state.ink.slice(); ink[e] ^= 1;
      return { ink, pen: state.pen + (ink[e] ? -1 : 1), at: state.at };
    }
    const to = a.walk[1] * s.W + a.walk[0];
    if (reach(s, land(s, state.ink), state.at)[to] < 0) return null;
    return { ink: state.ink, pen: state.pen, at: to };
  }
  const solved = (s, state) => s.goal >= 0 && state.at === s.goal;

  const Rules = { sheet, begin, heights, water, land, reach, path, act, solved };
  if (typeof module !== 'undefined') module.exports = Rules; else window.Rules = Rules;
})();
