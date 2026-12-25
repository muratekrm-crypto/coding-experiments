// Which frames take long, and what they do. Only measures: the longest (MOST, 25) of all frames over LIMIT ms (16) of our own work, with the functions in which it was spent.
// WHERE=credits | end | night | act3 | act4 | reach:12500 ; SECONDS of game (30), DRAW=1 with the drawing (slow here, and mostly the software card), TOP functions to name (6).
// To read the names: `node tools/build.mjs --names --out /tmp/n.html`, then GAME=/tmp/n.html. Run it alone: others on the machine make every frame long.
import { bring } from './bots.mjs';
import { citySave, core } from './core.mjs';

export default async (page, h) => {
  const { WHERE = 'credits', SECONDS = '30', LIMIT = '16', TOP = '6', DRAW } = process.env;
  const cdp = await page.context().newCDPSession(page);
  // The sounds are made in the first half minute after the page has opened, a piece in every frame. That is not what is looked for here.
  await h.step(Number(process.env.WARM ?? 35) * 1000);
  if (WHERE === 'credits' || WHERE === 'end') {
    await h.do('load', citySave({ at: 'high-rise', aboard: 189700 }));
    await h.step(4000);
    await h.do('ending', WHERE === 'end' ? 'empty' : 'credits', Number(process.env.FROM ?? 0));
  } else if (WHERE === 'night') {
    // Through the shutter, from the last picture of the story: the way that a player takes.
    const game = core.cityScene({ at: 'high-rise', aboard: 189700 });
    core.play(game, new core.SteadyHand(3), { until: (g) => g.city?.stage === 'over', most: 3000 });
    await h.do('load', game.save());
    await h.until("(s) => s.city.last?.part === 'last'", { max: 240000, every: 100 });
    await h.step(2500);
  } else if (WHERE === 'act4') {
    await h.do('load', citySave({ at: process.env.AT ?? 'pier', aboard: 0 }));
    await bring(h, 'average', 3);
  } else {
    await h.do('reach', Number(WHERE.split(':')[1] ?? 12500), 5);
    await bring(h, 'average', 3);
  }
  await h.step(1000);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
  await cdp.send('Profiler.start');
  const seen = await h.eval(([seconds, night, draw]) => {
    const o = window.__omp;
    const wait = (ms) => { const t = performance.now(); while (performance.now() - t < ms); return t; };
    const zero = (function __calibrate() { return wait(12); })();
    const frames = [];
    if (night) o.do('night');
    for (let i = 0; i < seconds * 60; i++) {
      const a = performance.now();
      o.step(1000 / 60, 1000 / 60, draw);
      frames.push([a, performance.now()]);
    }
    return { zero, frames };
  }, [Number(SECONDS), WHERE === 'night', !!DRAW]);
  const { profile } = await cdp.send('Profiler.stop');
  const nodes = new Map(profile.nodes.map((n) => [n.id, n]));
  for (const n of profile.nodes) for (const c of n.children ?? []) nodes.get(c).parent = n;
  const stack = (id) => { const s = []; for (let n = nodes.get(id); n; n = n.parent) s.push(n.callFrame.functionName || `(${n.callFrame.lineNumber}:${n.callFrame.columnNumber})`); return s; };
  // Both clocks tell the same time from different beginnings: the calibration is in both.
  let at = profile.startTime;
  const samples = profile.samples.map((id, i) => ({ id, t: (at += profile.timeDeltas[i]), d: profile.timeDeltas[i] }));
  const mark = samples.find((s) => stack(s.id).includes('__calibrate'));
  const shift = mark.t / 1000 - seen.zero;
  const long = seen.frames.map(([a, b], i) => ({ i, a, b, ms: b - a })).filter((f) => f.ms > Number(LIMIT));
  const all = seen.frames.map(([a, b]) => b - a).sort((a, b) => a - b);
  const at100 = (p) => all[Math.min(all.length - 1, Math.floor(all.length * p))].toFixed(1);
  console.log(`${WHERE}: ${all.length} frames, middle ${at100(0.5)}, 99 % under ${at100(0.99)}, worst ${at100(1)} ms; ${long.length} over ${LIMIT}`);
  for (const f of long.sort((a, b) => b.ms - a.ms).slice(0, Number(process.env.MOST ?? 25)).sort((a, b) => a.i - b.i)) {
    const own = new Map();
    const inc = new Map();
    for (const s of samples) {
      const t = s.t / 1000 - shift;
      if (t < f.a || t > f.b) continue;
      const st = stack(s.id);
      own.set(st[0], (own.get(st[0]) ?? 0) + s.d / 1000);
      for (const name of new Set(st)) inc.set(name, (inc.get(name) ?? 0) + s.d / 1000);
    }
    const best = (m, n) => [...m].filter(([k]) => !/^\(|step|advance|oneFrame|pass|evaluate/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ');
    console.log(`  ${(f.i / 60).toFixed(2)} s: ${f.ms.toFixed(0)} ms\n      in: ${best(inc, Number(TOP) * 2)}\n      own: ${best(own, Number(TOP))}`);
  }
};
