// node check.js [sheet]   Replays every stored solution, then searches every reachable state of every sheet.
// A state is (which edges carry brown ink, where you can walk). The search is exhaustive: all ways to lay out at most K brown lines
// on all blank edges, all walkable regions. Moves cost nothing, changing one edge costs one. All facts come from rules.js.
const R = require('./rules.js'), P = require('./puzzles.js'), D = require('./drawer.js');
const t0 = Date.now(); let bad = 0;

function explore(s) {
  const n = s.n, K = s.total, free = s.edges.map((_, i) => i).filter(i => !s.printed[i]), key = a => a.reduce((k, e) => k * 128 + e + 1, 0);
  const cfg = [[]], index = new Map([[0, 0]]);
  for (let i = 0; i < cfg.length; i++) if (cfg[i].length < K) for (const e of free) if (!cfg[i].length || e > cfg[i][cfg[i].length - 1]) { const b = cfg[i].concat(e); index.set(key(b), cfg.length); cfg.push(b); }
  const h = [], wet = [], room = [], next = cfg.map(() => []), ink = new Uint8Array(s.edges.length);
  cfg.forEach((a, i) => {
    for (const e of a) ink[e] = 1; const l = R.land(s, ink); for (const e of a) ink[e] = 0;
    const r = new Int16Array(n).fill(-1);
    for (let c = 0; c < n; c++) if (r[c] < 0) { const seen = R.reach(s, l, c); for (let o = 0; o < n; o++) if (seen[o] >= 0) r[o] = c; }
    h.push(l.h); wet.push(l.wet); room.push(r);
    a.forEach((e, j) => { const o = index.get(key(a.filter((_, q) => q !== j))); next[i].push([o, e, -1]); next[o].push([i, e, 1]); });
  });
  const first = []; s.first.ink.forEach((v, e) => { if (v) first.push(e); });
  return { s, n, cfg, h, wet, room, next, c0: index.get(key(first)) };
}
// fewest changes from start to goal; ban(m) forbids a change. m: x, c -> c2 (layouts), k (cell you stand on), e (edge), d (+1 draws, -1 rubs)
function search(x, ban, count) {
  const { s, n, room, next } = x, id = (c, k) => c * n + room[c][k], start = id(x.c0, s.start), dist = new Map([[start, 0]]);
  if (room[x.c0][s.goal] === start % n) return { len: 0, states: 1 };
  let q = [start], len = -1, d = 0, spread = 0;
  while (q.length && len < 0) {
    d++; const nq = [];
    for (const t of q) { const c = Math.floor(t / n), w = t % n;
      for (const [c2, e, dir] of next[c]) for (let k = 0; k < n; k++) if (room[c][k] === w) {
        const t2 = id(c2, k); if (dist.has(t2) || (ban && ban({ x, c, c2, k, e: s.edges[e], d: dir }))) continue;
        dist.set(t2, d); nq.push(t2); if (room[c2][s.goal] === t2 % n) len = d;
      } }
    q = nq;
  }
  if (len < 0) return { len: -1, states: dist.size };
  if (!count) return { len };
  const seqs = new Set();                                                 // distinct shortest sequences of changes
  (function go(t, d, seq) {
    const c = Math.floor(t / n), w = t % n; if (room[c][s.goal] === w) { seqs.add(seq); return; } if (d === len || seqs.size > 999) return;
    for (const [c2, e, dir] of next[c]) { const seen = new Set(); for (let k = 0; k < n; k++) if (room[c][k] === w) seen.add(id(c2, k)); for (const t2 of seen) if (dist.get(t2) === d + 1) go(t2, d + 1, seq + (dir > 0 ? ' +' : ' -') + s.edges[e].name); }
  })(start, 0, '');
  return { len, ways: seqs.size, seqs: [...seqs] };
}
// everything reachable from the start; throws if any single change cannot be taken back from where it leaves you (nobody is ever trapped)
function whole(x) {
  const { s, n, room, next } = x, id = (c, k) => c * n + room[c][k]; const go = from => { const seen = new Set([from]), q = [from]; for (let i = 0; i < q.length; i++) { const c = Math.floor(q[i] / n), w = q[i] % n; for (const [c2] of next[c]) for (let k = 0; k < n; k++) if (room[c][k] === w) { const t = id(c2, k); if (!next[c2].some(([b]) => b === c) || id(c, k) !== q[i]) throw new Error('one-way change'); if (!seen.has(t)) { seen.add(t); q.push(t); } } } return seen; };
  return go(id(x.c0, s.start)).size;
}
const rises = (m, k) => m.x.h[m.c2][k] - m.x.h[m.c][k], cell = (m, x, y) => y * m.x.s.W + x;
// The point of each sheet, turned into something forbidden. If the sheet can still be solved, the point was not needed.
const without = {
  'The Long Valley': ['the ground under you never moves', m => rises(m, m.k) !== 0],
  'Over the Ridge': ['you never let ground down while standing on it', m => rises(m, m.k) < 0],
  'Steep Ground': ['the ground at the foot of the cliff is never raised', m => [0, 1, 2, 3, 4, 5].some(i => rises(m, cell(m, i, 4)) > 0)],
  'Little Summit': ['the line is never drawn twice in the gate', null],
  'The Wet Valley': ['you never stand higher than the spring', m => m.x.h[m.c2][m.k] > m.x.h[m.c2][m.x.s.springs[0]]],
  'Two Ridges': ['the gap never becomes a hill', m => m.x.h[m.c2][cell(m, 3, 2)] > 0],
  'The High Lake': ['the great shore is never touched', m => m.e.name === 'h4,4'],
  'The Long Dam': ['you never let the water reach you', m => m.x.wet[m.c2][m.k] === 1]
};
function gateOnce(x) {                                                    // Little Summit: search with a memory of whether the gate was already closed once
  const { s, n, room, next } = x, id = (c, k, g) => (c * n + room[c][k]) * 2 + g, seen = new Set([id(x.c0, s.start, 0)]), q = [...seen];
  for (let i = 0; i < q.length; i++) { const g = q[i] % 2, t = (q[i] - g) / 2, c = Math.floor(t / n), w = t % n; if (room[c][s.goal] === w) return true;
    for (const [c2, e, d] of next[c]) { const shut = d > 0 && ['v4,4', 'v3,4'].includes(s.edges[e].name) ? 1 : 0; if (shut && g) continue; for (let k = 0; k < n; k++) if (room[c][k] === w) { const u = id(c2, k, g || shut); if (!seen.has(u)) { seen.add(u); q.push(u); } } } }
  return false;
}
function replay(s, solution) { let st = R.begin(s), changes = 0; for (const a of solution) { st = R.act(s, st, typeof a === 'string' ? { line: a } : { walk: a }); if (!st) return -1; if (typeof a === 'string') changes++; } return R.solved(s, st) ? changes : -1; }

const only = process.argv[2];
P.forEach((p, i) => {
  if (only && +only !== i) return; const s = R.sheet(p);
  if (!i) { console.log(`0  ${p.title}: toy, ${s.total} lines, no goal`); return; }
  const re = replay(s, p.solution), x = explore(s), r = search(x, null, true), [say, ban] = without[p.title];
  const needed = ban ? search(x, ban).len < 0 : !gateOnce(x), ok = re >= 0 && r.len === re && needed; if (!ok) bad++;
  console.log(`${i}  ${p.title.padEnd(21)} replay ${re < 0 ? 'FAILS' : 'ok'}  shortest ${r.len}  ways ${r.ways}  without "${say}": ${needed ? 'impossible, point needed' : 'STILL SOLVABLE'}  (all ${x.cfg.length} layouts, ${whole(x)} states)${ok ? '' : '  <<<'}`);
  if (only) r.seqs.slice(0, 40).forEach(q => console.log('    ' + q));
});
if (!only || only === 'drawer') {
  console.log('Drawer: further points, each on its smallest sheet');
  D.forEach(p => { const s = R.sheet(p), re = replay(s, p.solution), x = explore(s), r = search(x, null, true), ok = re === r.len; if (!ok) bad++; console.log(`   ${p.title.padEnd(21)} replay ${re < 0 ? 'FAILS' : 'ok'}  shortest ${r.len}  ways ${r.ways}${r.ways < 4 ? ' ' + r.seqs.join(' /') : ''}${ok ? '' : '  <<<'}`); });
}
console.log(`${bad ? bad + ' PROBLEM(S)' : 'all good'}, ${((Date.now() - t0) / 1000).toFixed(1)} s`); process.exitCode = bad ? 1 : 0;
if (typeof module !== 'undefined') module.exports = { explore, search };
