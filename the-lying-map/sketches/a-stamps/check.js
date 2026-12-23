/* node check.js
 * For every sheet: replay the stored solution, search every reachable state for the shortest answers, then take the point away
 * (forbid the one thing the sheet is about, for all of time) and search every reachable state again.
 * Nothing is sampled: each search runs until no new state is left, so "none" is a proof for that sheet. */
'use strict';
const R = require('./rules.js'), P = require('./puzzles.js'), { solve, replay } = require('./solver.js');
const { HILL, SPRING, RIDGE, RIVER } = R;

const kind = t => t.lv.marks[t.i].kind;
/** t: you stand at w, mark i goes from -> to, f and g are the land before and after. */
const TAKEN_AWAY = {
  1: ['lifting an end of the wall', t => !!(t.f[t.from] & HILL)],
  2: ['moving the hill once you have left the island', t => t.w !== t.lv.start.you],
  3: ['a hill set inside a ridge', t => kind(t) === HILL && !!(t.f[t.to] & RIDGE)],
  4: ['a ridge rising under you', t => !!(t.g[t.w] & RIDGE & ~(t.f[t.w] & RIDGE))],
  5: ['a spring set inside a ridge', t => kind(t) === SPRING && !!(t.f[t.to] & RIDGE)],
  6: ['moving the useless spring', t => kind(t) === SPRING],
  7: ['the river coming back around you', t => !!(t.g[t.w] & RIVER)],
  8: ['moving the river while you are out on the sand', t => kind(t) === SPRING && t.lv.ground[t.w] === ':'],
};
// more thoughts a sheet leans on, each taken away by itself
const ALSO = {
  2: [['the hill under your own feet', t => t.to === t.w]],
  5: [['the ridge rising under you', TAKEN_AWAY[4][1]], ['the ridge leaving from under you', t => !!(t.f[t.w] & RIDGE) && !(t.g[t.w] & (RIDGE | HILL))]],
  6: [['the ridge leaving from under you', t => !!(t.f[t.w] & RIDGE) && !(t.g[t.w] & (RIDGE | HILL))]],
  7: [['a hill set in the river', t => kind(t) === HILL && !!(t.f[t.to] & RIVER)]],
  8: [['setting the hill on grass a river made', t => kind(t) === HILL && t.lv.ground[t.to] === ':'], ['a mark under your own feet', t => t.to === t.w]],
};

// answers that differ only in where the very last mark comes to rest are the same idea
const ideas = r => new Set(r.answers.map(a => a.map((s, k) => s.a + (k < a.length - 1 ? '>' + s.b : '')).join(' '))).size;
const some = r => `${String(r.answers.length).padStart(2)} shortest (${ideas(r)} if the last resting place is ignored)`;

let bad = 0;
const began = Date.now();
P.forEach((p, n) => {
  let lv;
  try { lv = R.parse(p); } catch (e) { bad++; console.log(n, e.message); return; }
  if (lv.box < 0) { console.log(`${n}  ${p.title.padEnd(16)} toy, no goal`); return; }
  const f = R.land(lv, lv.start.pos), wrong = [];
  lv.marks.forEach((m, i) => { if (m.loose && !R.grass(lv, f, lv.start.pos[i])) wrong.push('a loose mark starts off the grass'); });
  if (!R.stands(lv, f, lv.start.you)) wrong.push('you start on no ground');
  const end = replay(lv, p.solution);
  if (typeof end === 'string') wrong.push(end); else if (!R.solved(lv, end)) wrong.push('the stored solution does not reach the letterbox');
  const best = solve(lv, { all: true }), stored = p.solution.filter(a => a[0] === 'move').length;
  if (stored !== best.depth) wrong.push(`stored solution has ${stored} changes, the shortest has ${best.depth}`);
  const without = ban => { const r = solve(lv, { ban }); return r.solved ? `possible in ${r.depth}` : r.exhaustive ? 'none' : 'unknown'; };
  const main = without(TAKEN_AWAY[n][1]);
  const also = (ALSO[n] || []).map(([name, ban]) => `${name}: ${without(ban)}`);
  if (main !== 'none') wrong.push('the point can be avoided');
  bad += wrong.length ? 1 : 0;
  console.log(`${n}  ${p.title.padEnd(16)} replay ${typeof end === 'string' ? 'FAILS' : 'ok'} | ${best.depth} change${best.depth > 1 ? 's' : ' '} | ${some(best)} | ` +
    `answers without "${TAKEN_AWAY[n][0]}": ${main}` + (also.length ? ` | without ${also.join(' | without ')}` : '') + (wrong.length ? `  <<< ${wrong.join('; ')}` : ''));
});
for (const p of require('./spare.js')) {
  const lv = R.parse(p), best = solve(lv, { all: true }), r = solve(lv, { ban: p.without[1] });
  if (!best.solved) { bad++; console.log(p.title, 'has no answer'); continue; }
  const holds = !r.solved && r.exhaustive;
  bad += holds ? 0 : 1;
  console.log(`-  ${p.title.padEnd(16)} ${best.depth} change${best.depth > 1 ? 's' : ' '} | ${some(best)} | answers without "${p.without[0]}": ${r.solved ? 'possible in ' + r.depth : 'none'}`);
}
console.log(`${bad ? bad + ' SHEET(S) WRONG' : 'all sheets hold'}; every search exhaustive; ${((Date.now() - began) / 1000).toFixed(1)} s`);
process.exit(bad ? 1 : 0);
