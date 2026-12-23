// node check.js            replays every stored solution, finds all shortest ones, and looks for any that avoid the point
// node check.js 4 show     also draws every shortest solution of sheet 4
'use strict';
const R = require('./rules.js'), PUZZLES = require('./puzzles.js');

// One change of the paper costs 1; walking is free. The postie may stand anywhere they can walk to when a change is made, so a search
// state is a paper plus a set of cells the postie can move between (`allow` may forbid single cells, papers or changes).
function search(puzzle, allow, limit) {
  const s = R.parse(puzzle), first = R.initial(s), papers = new Map(), cells = [];
  for (let c = 0; c < s.N; c++) cells.push(c);
  const key = st => st.r + ',' + st.d + ',' + st.names.join(',');
  const paper = st => { const k = key(st); let p = papers.get(k); if (!p) { p = { k, st: { r: st.r, d: st.d, names: st.names }, v: R.look(s, st), next: null, seen: new Map() }; papers.set(k, p); } return p; };
  const nexts = p => p.next || (p.next = R.changes(s, p.st).map(a => ({ a, p: paper(R.act(s, p.st, a)) })));
  const start = paper(first), out = { s, states: 0, depth: -1, ends: [], cut: false };
  const enter = (p, c, d, from, a) => {            // the postie stands in cell c of paper p after d changes
    const zone = R.reach(s, p.v, c); let node = p.seen.get(zone);
    if (!node) { node = { p, zone, d, from: [] }; p.seen.set(zone, node); queue.push(node); out.states++; }
    if (node.d === d && from && !node.from.some(f => f.n === from && f.a === a)) node.from.push({ n: from, a, c });
    return node;
  };
  const queue = []; enter(start, first.at, 0, null, null);
  for (let i = 0; i < queue.length; i++) {
    const n = queue[i]; if (out.depth >= 0 && n.d > out.depth) break;
    if (n.zone >> s.goal & 1) { out.depth = n.d; out.ends.push(n); continue; }
    if (out.depth >= 0) continue;
    if (out.states > (limit || 400000)) { out.cut = true; break; }
    for (const { a, p } of nexts(n.p)) for (const c of cells) if ((n.zone >> c & 1) && (!allow || allow({ s, before: n.p, after: p, a, c }))) enter(p, c, n.d + 1, n, a);
  }
  // number of different shortest sequences of changes
  const memo = new Map(), ways = n => { if (!n.from.length) return 1; if (!memo.has(n)) memo.set(n, n.from.reduce((t, f) => t + ways(f.n), 0)); return memo.get(n); };
  out.ways = out.ends.reduce((t, n) => t + ways(n), 0);
  out.list = max => { const res = []; const go = (n, tail) => { if (res.length >= max) return; if (!n.from.length) { res.push(tail); return; } for (const f of n.from) go(f.n, [f.a, ...tail]); }; out.ends.forEach(n => go(n, [])); return res; };
  return out;
}

// Ways to forbid a point. Each says which single steps are still allowed: `before` and `after` are papers with their land, `c` is where the postie stands.
const has = (m, c) => !!(m >> c & 1);
const AVOID = {
  'crossing a dry bed': null,                                                                     // see below: changes the feet, not the steps
  'sliding a word': o => o.a[0] !== 'slide',
  'drawing': o => o.a[0] !== 'draw',
  'letting water over your own spot': o => !has(o.after.v.lake, o.c),
  'flooding the letterbox': o => has(o.before.v.lake, o.s.goal) || !has(o.after.v.lake, o.s.goal),
  'sinking with the ground': o => !(has(o.before.v.high, o.c) && !has(o.after.v.high, o.c)),
  'rising with the ground': o => !(!has(o.before.v.high, o.c) && has(o.after.v.high, o.c)),
  'sliding a word that fills your own place': o => !(o.a[0] === 'slide' && has(o.before.v.places[o.a[1]], o.c)),
  'drawing a line that runs': o => !(o.a[0] === 'draw' && has(o.a[1] < o.s.N ? o.after.v.wetR : o.after.v.wetD, o.a[1] % o.s.N)),
  'rising while you stand in water': o => !(!has(o.before.v.high, o.c) && has(o.after.v.high, o.c) && has(o.after.v.lake, o.c)),
};
function avoids(puzzle, what) {
  if (what !== 'crossing a dry bed') return search(puzzle, AVOID[what]);
  const step = R.step; const p = Object.assign({}, puzzle);                                        // feet that refuse every line
  const reach = R.reach; R.reach = (s, v, from) => { const w = Object.assign({}, v, { wetR: v.R, wetD: v.D }); return reach(s, w, from); };
  try { return search(p); } finally { R.reach = reach; R.step = step; }
}

module.exports = { search, avoids, AVOID };
if (require.main === module) {
  const only = process.argv[2] === undefined ? -1 : +process.argv[2], t0 = Date.now(); let bad = 0;
  PUZZLES.forEach((puz, i) => {
    if ((only >= 0 && i !== only) || !puz.solution) return;
    const s = R.parse(puz); let st = R.initial(s), ok = true, n = 0;
    for (const a of puz.solution) { const next = R.act(s, st, a); if (!next) { ok = false; console.log('  illegal step', JSON.stringify(a)); break; } st = next; if (a[0] !== 'walk') n++; if (R.count(st.r) + R.count(st.d) + R.inPen(s, st) !== s.ink) { ok = false; console.log('  ink changed'); } }
    ok = ok && R.solved(s, st); const r = search(puz);
    const points = (puz.avoid || []).map(w => { const q = avoids(puz, w); const res = q.cut ? 'not finished' : q.depth < 0 ? 'impossible' : `possible in ${q.depth}`; if (res !== 'impossible') bad++; return `without ${w}: ${res} (${q.states} states)`; });
    let w = R.initial(s), trap = !!puz.wrong; for (const a of puz.wrong || []) { w = w && R.act(s, w, a); } trap = trap && !!w && !(R.reach(s, R.look(s, w), w.at) >> s.goal & 1);
    if (!ok || !trap || r.depth !== n) bad++;
    console.log(`${i} ${puz.title}: solution ${ok ? 'works' : 'FAILS'}, ${n} changes; shortest ${r.depth}${r.cut ? ' (search cut)' : ''}, ${r.ways} different shortest; tempting answer ${trap ? 'can be done and fails' : 'IS WRONG'}; ${points.join('; ')}`);
    if (process.argv[3] === 'show') for (const l of r.list(12)) console.log('   ', l.map(a => a.join(' ')).join(', '));
  });
  console.log(`${bad ? bad + ' PROBLEMS' : 'all good'}; every search above ran until no state was left, unless it says otherwise; ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  process.exitCode = bad ? 1 : 0;
}
