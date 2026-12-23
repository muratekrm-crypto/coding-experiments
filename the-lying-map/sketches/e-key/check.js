// node check.js   replays every stored solution, then searches every state of every sheet.
'use strict';
const R = require('./rules.js');
const book = require('./puzzles.js');

// Everything that can happen on a sheet, breadth first. Two states are the same when the key is the same, every sign lies in the
// same place and the walker can reach the same squares. Only pulls count as steps; walking is free.
// ban(L, before, row, after): pulls that are not allowed. free: ignore the rule that the sign under your feet is held.
function search(sheet, opt) {
  opt = opt || {};
  const L = R.compile(sheet), max = opt.max || 400000, nodes = [], index = new Map();
  const place = s => {
    const ld = R.land(L, s), h = R.here(s), list = R.reach(L, s, ld).list, you = R.youRow(s);
    let c0 = h; if (!R.STOPS[ld[h]]) for (const c of list) if (c < c0) c0 = c;
    const at = s.at.map((c, r) => r === you ? '' : c), over = s.laid.filter(r => r !== you && s.at.some((c, q) => q !== r && q !== you && c === s.at[r]));
    return { k: s.means.join() + '|' + at.join() + '|' + c0 + '|' + over.join(), list, goal: list.some(c => ld[c] === 'LETTERBOX') };
  };
  const c0key = k => k.split('|')[2];
  const add = (s, d, from, a) => {
    const p = place(s); let i = index.get(p.k);
    if (i === undefined) { i = nodes.length; index.set(p.k, i); nodes.push({ s, d, k: c0key(p.k), list: p.list, goal: p.goal, from: [] }); }
    if (a && nodes[i].d === d) nodes[i].from.push([from, a]);
  };
  add(R.start(L), 0);
  let best = -1, complete = true;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.goal) { if (best < 0) best = n.d; continue; }
    if (best >= 0 && !opt.all) break;
    if (nodes.length > max) { complete = false; break; }
    const you = R.youRow(n.s);
    for (const r of L.loops) for (const c of n.list) {
      const b = { means: n.s.means, at: n.s.at.slice(), laid: n.s.laid }; b.at[you] = c;
      if (!opt.free && !R.canPull(L, b, r)) continue;
      const t = R.swap(L, b, r);
      if (opt.ban && opt.ban(L, b, r, t)) continue;
      add(t, n.d + 1, i, { x: c % L.W, y: (c / L.W) | 0, pull: r });
    }
  }
  const goals = nodes.filter(n => n.goal && n.d === best);
  return { L, nodes, best, goals, complete };
}
// The different orders of pulls among the shortest solutions.
function orders(res) {
  const memo = new Map();
  const back = i => {
    if (!memo.has(i)) { const n = res.nodes[i], o = new Set(n.from.length ? [] : ['']); for (const [j, a] of n.from) for (const q of back(j)) o.add(q + (a.pull + ' ')); memo.set(i, o); }
    return memo.get(i);
  };
  const all = new Set(); for (const g of res.goals) for (const q of back(res.nodes.indexOf(g))) all.add(q); return [...all];
}
function line(res) { // one shortest solution
  const out = []; let n = res.goals[0]; while (n && n.from.length) { const [j, a] = n.from[0]; out.unshift(a); n = res.nodes[j]; } return out;
}
// Someone who does not think: walks to any square within reach, pulls any loop that gives, and so on. Median number of pulls.
function wander(sheet, runs, cap) {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const L = R.compile(sheet), out = [];
  for (let k = 0; k < runs; k++) {
    let s = R.start(L), t = 0;
    for (; t < cap; t++) {
      const ld = R.land(L, s), list = R.reach(L, s, ld).list; if (list.some(c => ld[c] === 'LETTERBOX')) break;
      let p = null; for (let i = 0; i < 40 && !p; i++) p = R.pull(L, R.walk(L, s, list[(rnd() * list.length) | 0]), L.loops[(rnd() * L.loops.length) | 0]);
      if (!p) { t = cap; break; } s = p;
    }
    out.push(t);
  }
  return out.sort((a, b) => a - b)[runs >> 1];
}
function replay(sheet) {
  const L = R.compile(sheet); let s = R.start(L);
  for (const a of sheet.solution) { s = R.act(L, s, a); if (!s) return false; }
  return R.solved(L, s);
}
function pulls(sheet) { return sheet.solution.filter(a => a.pull !== undefined).length; }

module.exports = { search, orders, line, wander, replay };

if (require.main === module) {
  const t0 = Date.now(); let bad = 0;
  const pad = (v, n) => String(v).padEnd(n);
  const CAP = 1000;
  const report = (sheet, name) => {
    const ok = replay(sheet), all = search(sheet, { all: true }), short = search(sheet), without = search(sheet.avoid.without ? sheet.avoid.without(sheet) : sheet, { all: true, ban: sheet.avoid.ban }), free = search(sheet, { all: true, free: true });
    const L = all.L, keys = new Set(all.nodes.map(n => n.s.means.join())).size, w = wander(sheet, 200, CAP);
    const places = new Set(all.nodes.map(n => n.s.means.join() + '|' + n.k)).size;
    // whatever can come to mean YOU must be drawn exactly once
    const youOk = [...new Set(all.nodes.map(n => R.youRow(n.s)))].every(r => L.pointRows.includes(r) && !L.ground.includes(r));
    const good = ok && youOk && all.complete && without.complete && without.best < 0 && short.best > 0 && pulls(sheet) === short.best;
    if (!good) bad++;
    console.log(pad(name, 18) + pad(ok ? 'solved' : 'BROKEN', 8) + pad('shortest ' + short.best + (pulls(sheet) !== short.best ? ' (stored ' + pulls(sheet) + ')' : ''), 12)
      + pad('orders ' + orders(short).length, 11) + pad(without.best < 0 ? 'point needed' : 'POINT AVOIDED in ' + without.best, 22)
      + pad('keys ' + keys, 8) + pad('places ' + places, 12) + pad('states ' + all.nodes.length + (all.complete ? '' : '+'), 14) + pad('wanderer ' + (w >= CAP ? '>' + CAP : w), 15) + 'feet not held: ' + (free.best < 0 ? 'none' : free.best));
  };
  book.forEach((sheet, i) => { if (sheet.toy) console.log(pad(i + ' ' + sheet.title, 18) + 'toy, ' + search(sheet, { all: true, max: 3000 }).nodes.length + '+ states'); else report(sheet, i + ' ' + sheet.title); });
  if (book.spare) { console.log('\nSpare maps: further points, not on the page'); book.spare.forEach((sheet, i) => report(sheet, 'S' + (i + 1) + ' ' + sheet.title)); }
  console.log('\n' + (bad ? bad + ' SHEETS FAIL' : 'all good') + ', every search exhaustive unless marked +, ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  process.exit(bad ? 1 : 0);
}
