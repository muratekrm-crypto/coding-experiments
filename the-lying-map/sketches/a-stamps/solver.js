/* Exhaustive search over the rules in rules.js. Only changes of the map are counted; walking is free.
 * A node is (where every loose mark is, which patch of land you can walk in). The space is finite, so an
 * unbounded search that finds nothing is a proof that nothing exists. */
'use strict';
const R = require('./rules.js');

/** opts.ban(t) -> true forbids a transition t = {lv, f, g, w, i, from, to, pos, next}: f and g are the land before and after,
 *  w is where you stand, mark i goes from `from` to `to`. This is how "the point" is taken away.
 *  opts.max limits the depth; opts.all counts the different shortest answers. */
function solve(lv, opts = {}) {
  const { N, box } = lv, landCache = new Map(), ban = opts.ban || null, max = opts.max || 99;
  const step = opts.canStep || R.canStep;
  const loose = lv.marks.map((m, i) => i).filter(i => lv.marks[i].loose);
  const keyOf = pos => { let k = 0; for (const i of loose) k = k * N + pos[i]; return k; };
  // two loose marks of a kind are interchangeable, but keeping them apart costs little and keeps the answers readable
  const info = pos => {
    const k = keyOf(pos);
    let e = landCache.get(k);
    if (!e) { e = { k, pos, f: (opts.land || R.land)(lv, pos), comp: new Int16Array(N).fill(-1), cells: [] }; landCache.set(k, e); }
    return e;
  };
  const flood = (e, from) => {
    const seen = new Uint8Array(N), q = [from]; seen[from] = 1;
    for (let i = 0; i < q.length; i++) if (q[i] !== box) for (const b of lv.near[q[i]]) if (!seen[b] && step(lv, e.f, q[i], b)) { seen[b] = 1; q.push(b); }
    return q;
  };
  // patch id: a normal patch is named by its first-found cell, an islet by its own cell + N
  const patch = (e, w) => {
    if (e.comp[w] >= 0) return e.comp[w];
    const cells = flood(e, w);
    const islet = !R.stands(lv, e.f, w);
    const id = islet ? w + N : w;
    e.cells[id] = cells;
    if (islet) e.comp[w] = id; else for (const c of cells) if (c !== box) e.comp[c] = id;
    return id;
  };
  const start = info(lv.start.pos), sp = patch(start, lv.start.you);
  const nodes = new Map(), first = { e: start, p: sp, d: 0, from: [] };
  nodes.set(start.k * 2 * N + sp, first);
  let layer = [first], depth = 0, goals = layer.filter(n => n.e.cells[n.p].includes(box)), count = 1;
  while (!goals.length && layer.length && depth < max) {
    depth++;
    const nextLayer = [];
    for (const n of layer) for (const i of loose) {
      const from = n.e.pos[i], cells = n.e.cells[n.p], air = R.land(lv, R.lift(n.e.pos, i));
      for (let to = 0; to < N; to++) {
        if (to === box || !R.grass(lv, air, to) || n.e.pos.includes(to)) continue;
        const next = n.e.pos.slice(); next[i] = to;
        const e = info(next);
        for (const w of cells) {
          if (w === box || (ban && ban({ lv, f: n.e.f, g: e.f, w, i, from, to, pos: n.e.pos, next }))) continue;
          const p = patch(e, w), key = e.k * 2 * N + p;
          let m = nodes.get(key);
          if (!m) { m = { e, p, d: depth, from: [] }; nodes.set(key, m); nextLayer.push(m); count++; }
          if (m.d === depth && (opts.all || !m.from.length)) m.from.push({ n, w, i, a: from, b: to });
        }
      }
    }
    layer = nextLayer;
    goals = layer.filter(n => n.e.cells[n.p].includes(box));
  }
  if (!goals.length) return { solved: false, nodes: count, depth: layer.length ? '>' + depth : 'never', exhaustive: !layer.length };
  const answers = new Map(), cap = 5000;
  const back = (n, tail) => {
    if (answers.size >= cap) return;
    if (!n.from.length) { const k = tail.map(s => s.a + '>' + s.b).join(' '); if (!answers.has(k)) answers.set(k, tail); return; }
    const seen = new Set();
    for (const s of n.from) { const k = s.a + '>' + s.b + '@' + s.n.p + '/' + s.n.e.k; if (seen.has(k)) continue; seen.add(k); back(s.n, [s, ...tail]); }
  };
  for (const g of goals) back(g, []);
  return { solved: true, depth, nodes: count, answers: [...answers.values()], capped: answers.size >= cap };
}

const xy = (lv, c) => [c % lv.W, (c / lv.W) | 0];
/** An answer from solve() as a list of actions that rules.act understands. */
function toActions(lv, steps) {
  const out = [];
  let state = { pos: lv.start.pos, you: lv.start.you };
  const walk = c => { if (c !== state.you) { out.push(['walk', ...xy(lv, c)]); state = R.walk(lv, state, c); } };
  for (const s of steps) { walk(s.w); out.push(['move', ...xy(lv, s.a), ...xy(lv, s.b)]); state = R.move(lv, state, R.markAt(state, s.a), s.b); }
  walk(lv.box);
  return out;
}
/** Runs a stored solution. Returns the last state, or an error text. */
function replay(lv, actions) {
  let state = lv.start;
  for (let k = 0; k < actions.length; k++) {
    const next = R.act(lv, state, actions[k]);
    if (!next) return `action ${k + 1} (${actions[k].join(' ')}) is not possible`;
    state = next;
  }
  return state;
}
module.exports = { solve, toActions, replay, xy };
