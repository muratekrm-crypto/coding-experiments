/* node check.js [seconds per sheet = 3] [sheet id] [scale = 4]
 *
 * 1. Replays every stored solution on the real 320 x 240 raster, checks that no paint is lost, and that the tempting answer fails.
 * 2. Attacks each sheet on a coarse copy (scale 4: 80 x 60). A brush stroke has endless variants, so this can never be exhaustive. It is a
 *    beam of random strokes that keeps what brings the walker nearer: wipes, drags, smears, walls between two edges, rings round the walker
 *    or the letterbox, widened and narrowed again; plus bent copies of the stored solution with strokes left out.
 *    Every solution found is stripped of all it does not need, and asked whether it went through the point of the sheet.
 */
'use strict';
const R = require('./rules.js'), { sheets } = require('./puzzles.js');
const secs = +(process.argv[2] || 3), only = process.argv[3] && process.argv[3] !== 'all' ? process.argv[3] : null, SCALE = +process.argv[4];

function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const strokes = acts => acts.filter(a => a.stroke).length;
const trace = (def, sc, acts) => { const t = [R.prepare(def, sc)]; for (const a of acts) t.push(R.act(t[t.length - 1], a)); return t; };

function brushes(def, sc, rnd) {
  const S0 = R.prepare(def, sc), P = S0.P, W = P.W, white = P.open, pick = a => a[Math.floor(rnd() * a.length)];
  const pt = i => [(i % W + 0.5) * sc, (Math.floor(i / W) + 0.5) * sc];
  const circle = (c, r, n) => { const o = [], a0 = rnd() * 6.283; for (let i = 0; i <= n; i++) o.push(c[0] + r * Math.cos(a0 + i / n * 6.6), c[1] + r * Math.sin(a0 + i / n * 6.6)); return o; };
  const free = (x, y) => { const i = R.idx(P, x / sc, y / sc); return x > 0 && y > 0 && x < 320 && y < 240 && P.stoneLab[i] < 0; };
  function stroke(S) {
    const E = []; for (const i of white) if (S.regs[S.lab[i]].k === 1) E.push(i);
    if (!E.length) return null;
    const e = pt(pick(E)), m = rnd(), me = [S.x * sc, S.y * sc];
    const target = () => { const r = rnd(); return r < 0.25 ? me : r < 0.4 ? def.box : r < 0.6 ? pt(pick(E)) : pt(pick(white)); };
    if (m < 0.33) { // a clean line through earth
      const th = rnd() * 6.283, ux = Math.cos(th), uy = Math.sin(th); let a = 0;
      while (a < 160 && R.carries(S, e[0] - ux * a, e[1] - uy * a) === 1) a += sc;
      const l = 6 + rnd() * 70; return [e[0] - ux * a, e[1] - uy * a, e[0] + ux * l, e[1] + uy * l];
    }
    if (m < 0.38) { // the least touch: from the earth nearest the walker to just under the feet
      const n = E.map(pt).reduce((a, b) => Math.hypot(b[0] - me[0], b[1] - me[1]) < Math.hypot(a[0] - me[0], a[1] - me[1]) ? b : a), q = rnd() * 1.2 - 0.4;
      return [n[0] - (me[0] - n[0]) * 0.3, n[1] - (me[1] - n[1]) * 0.3, n[0] + (me[0] - n[0]) * q, n[1] + (me[1] - n[1]) * q];
    }
    if (m < 0.55) { const p = [...e, ...target()]; if (rnd() < 0.4) p.push(...target()); return p; }      // drag earth somewhere
    if (m < 0.68) { let q = e; const p = [...e]; for (let i = 4 + rnd() * 7; i > 0; i--) { q = [q[0] + (rnd() - 0.5) * 90, q[1] + (rnd() - 0.5) * 90]; p.push(...q); } return p; } // smear
    if (m < 0.78) { // a wall from edge to edge, fed from the nearest earth
      const c = pt(pick(white)), th = rnd() * 6.283, ux = Math.cos(th), uy = Math.sin(th); let a = 0, b = 0;
      while (a < 160 && free(c[0] + ux * a, c[1] + uy * a)) a += sc; while (b < 160 && free(c[0] - ux * b, c[1] - uy * b)) b += sc;
      return [...e, ...c, c[0] + ux * a, c[1] + uy * a, c[0] - ux * b, c[1] - uy * b];
    }
    if (m < 0.84) return [...e, ...circle(rnd() < 0.5 ? me : def.box, 10 + rnd() * 18, 10)];              // a ring
    if (m < 0.90) return [me[0] - 6, me[1], ...circle(me, 4 + rnd() * 12, 8)];                            // wipe round the walker
    const p = [-5, -5]; if (rnd() < 0.5) { p.length = 0; p.push(...pt(pick(white))); }                    // squeeze: rub at the rest, off the walker
    for (let i = 2 + rnd() * 6; i > 0; i--) { const q = pt(pick(E)); if (Math.hypot(q[0] - me[0], q[1] - me[1]) > 12) p.push(...q); }
    return p.length > 2 ? p : null;
  }
  function step(S, from) { // walk to some spot, any region in reach as likely as any other
    const by = {}; for (let k = 0; k < 60; k++) { const i = Math.floor(rnd() * P.N); if (from[i] >= 0) (by[S.lab[i]] = by[S.lab[i]] || []).push(i); }
    const ks = Object.keys(by); return ks.length ? pt(pick(by[pick(ks)])) : null;
  }
  function far(S, from) { // how far the letterbox still is, across and up
    const T = R.tops(S), G = R.at(S, def.box[0], def.box[1]).g; let b = 1e9;
    for (let i = 0; i < P.N; i += 2) if (from[i] >= 0) { const q = pt(i), d = Math.hypot(q[0] - def.box[0], q[1] - def.box[1]) / 50 + 1.5 * Math.max(0, Math.abs(T[S.lab[i]] - G) - 1); if (d < b) b = d; }
    return b;
  }
  return { S0, stroke, step, far };
}

function strip(def, sc, acts, until) {
  const ok = a => Date.now() < until && R.solved(trace(def, sc, a).pop());
  for (let again = true; again;) {
    again = false;
    for (let i = 0; i < acts.length && !again; i++) {
      const b = acts.slice(0, i).concat(acts.slice(i + 1)); if (ok(b)) { acts = b; again = true; break; }
      const s = acts[i].stroke; if (s) for (let j = 2; j < s.length && s.length > 4; j += 2) { const c = acts.slice(); c[i] = { stroke: s.slice(0, j).concat(s.slice(j + 2)) }; if (ok(c)) { acts = c; again = true; break; } }
    }
  }
  return acts;
}

function attack(def, ms, sc) {
  const rnd = rng(7), A = brushes(def, sc, rnd), t0 = Date.now(), out = { strokes: 0, found: [], rounds: 0, bent: 0 };
  while (Date.now() - t0 < ms) {
    out.rounds++;
    if (out.rounds % 4 === 0) { // bent copies of the stored solution, a stroke left out here and there
      for (let k = 0; k < 40 && Date.now() - t0 < ms; k++) {
        const j = 3 + rnd() * 20, acts = def.solution.filter(() => rnd() > 0.2).map(a => a.walk ? a : { stroke: a.stroke.map(v => v + (rnd() - 0.5) * j) });
        out.strokes += strokes(acts); if (R.solved(trace(def, sc, acts).pop())) { out.found.push(acts); out.bent++; }
      }
      continue;
    }
    let beam = [{ S: A.S0, acts: [] }];
    for (let d = 0; d < 6 && beam.length && Date.now() - t0 < ms; d++) {
      const next = [], each = Math.ceil((d ? 60 : 40) / beam.length);
      for (const b of beam) for (let k = 0; k < each && Date.now() - t0 < ms; k++) {
        let S = b.S, acts = b.acts;
        if (rnd() < 0.5) { const f = R.reach(S), w = A.step(S, f); if (w) { S = R.walk(S, w[0], w[1], f); acts = acts.concat({ walk: w }); } }
        const s = A.stroke(S); if (!s) continue;
        S = R.stroke(S, s); out.strokes++; acts = acts.concat({ stroke: s });
        const f = R.reach(S); if (R.solution(S, f) >= 0) { out.found.push(acts); continue; }
        next.push({ S, acts, h: A.far(S, f) + rnd() * 0.8 });
      }
      next.sort((a, b) => a.h - b.h); beam = next.slice(0, 8);
    }
  }
  return out;
}

const show = acts => acts.map(a => (a.walk ? 'walk ' + a.walk.map(Math.round) : 'stroke ' + a.stroke.map(Math.round))).join(' | ');
let bad = 0, total = 0;
for (const def of sheets) {
  if (!def.box || (only && def.id !== only)) continue;
  const SC = SCALE || 4, t = trace(def, 1, def.solution), end = t[t.length - 1], a = R.totals(t[0]), b = R.totals(end);
  const kept = Math.abs(a.earth - b.earth) < 1e-3 && Math.abs(a.water - b.water) < 1e-3, ok = R.solved(end), byPoint = def.used(t, R);
  const wrong = R.solved(trace(def, 1, def.wrong).pop());
  if (!ok || !kept || !byPoint || wrong) bad++;
  const t0 = Date.now(), ms = secs * (def.id === 'lake' ? 2000 : 1000), r = attack(def, ms * 0.8, SC), until = t0 + ms; total += r.strokes;
  r.found.sort((x, y) => strokes(x) - strokes(y));
  const every = Math.ceil(r.found.length / 1200), judged = r.found.filter((x, i) => i % every === 0);     // thousands of finds: judge an even sample
  const round = judged.filter(x => !def.used(trace(def, SC, x), R)), list = r.found.slice(0, 40).map(x => strip(def, SC, x, until)), least = list.length ? Math.min(...list.map(strokes)) : 0;
  const real = round.slice(0, 40).filter(x => R.solved(trace(def, 1, x).pop()) && !def.used(trace(def, 1, x), R)).map(x => strip(def, 1, x, until + 500)).sort((x, y) => x.length - y.length);
  console.log(`${def.title.padEnd(12)} stored: ${strokes(def.solution)} strokes, ${def.solution.length - strokes(def.solution)} walks, ${ok ? 'solves' : 'FAILS'}, paint ${kept ? 'kept' : 'LOST'}, tempting answer ${wrong ? 'SOLVES' : 'fails'}` +
    ` | attack at 1:${SC}: ${r.strokes} strokes, ${r.found.length} solutions (${r.found.length - r.bent} blind, ${r.bent} from bent copies)${list.length ? ', shortest ' + least + ' stroke' + (least > 1 ? 's' : '') : ''}, ${round.length} round the point${every > 1 ? ' of ' + judged.length + ' judged' : ''}${round.length ? ` (${real.length} of the first ${Math.min(40, round.length)} hold on the fine sheet)` : ''}`);
  if (real.length) console.log('             e.g. ' + show(real[0]).slice(0, 220));
}
console.log(`${bad ? bad + ' SHEETS BROKEN' : 'all stored solutions replay'}; ${total} random strokes tried on coarse copies: a sample, not a proof.`);
process.exitCode = bad ? 1 : 0;
