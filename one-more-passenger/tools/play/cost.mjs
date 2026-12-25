// What a frame costs the processor, by section, while a bot plays at normal speed: ms of a frame at 60 a second, drawing left out.
// Run it alone, on a quiet machine. SIZES="30 60 100 140" (people aboard at the most), SECONDS=20.
// INSIDE=1 looks at them from the bus inside. And what the graphics card gets in a frame, whatever machine this is: draw calls, triangles, kilobytes of
// new data, and the pixels of the sheets (`engine/app.ts`).
// DISTRICTS="pier high-rise" (or "all") measures at the giants of Act IV instead, and names every frame over 40 ms.
import { bring } from './bots.mjs';
import { citySave, core } from './core.mjs';
import { ready } from './lib.mjs';

export default async (page, h) => {
  const seconds = Number(process.env.SECONDS ?? 20);
  const { DISTRICTS } = process.env;
  const places = DISTRICTS && core.DISTRICTS.filter((d) => DISTRICTS === 'all' || DISTRICTS.split(' ').includes(d.id));
  for (const best of places || (process.env.SIZES ?? '30 60 100').split(' ').map(Number)) {
    if (best.id) {
      await h.do('load', citySave({ at: best.id, aboard: 0, change: (s) => (s.stats.trips = 400) }));
      await h.step(1500);
    } else {
      await h.do('reach', best, 5);
      await ready(h, 15000);
    }
    if (process.env.INSIDE) {
      await h.until('(s) => s.dive.ready[0]', { max: 60000, every: 500 });
      await h.key.press('Tab', 30);
      await h.step(1500);
    } else await bring(h, 'average', 3);
    // The compiler of the browser needs a while until it takes the game seriously.
    await h.step(6000);
    // A full bus is what costs; stops are measured until it leaves.
    const seen = [];
    await h.do('measure', true);
    for (let t = 0; t < seconds; t++) {
      await h.step(1000);
      seen.push((await h.state()).game.people);
    }
    const { cost } = await h.state();
    await h.do('measure', false);
    const draw = await h.eval(() => {
      let all = 0;
      for (let i = 0; i < 12; i++) {
        window.__omp.step(1000 / 60, 1000 / 60, false);
        const a = performance.now();
        window.__omp.step(0, 1000 / 60, true);
        all += performance.now() - a;
      }
      return all / 12;
    });
    const card = await h.eval(() => {
      const P = WebGL2RenderingContext.prototype;
      const n = { draws: 0, triangles: 0, bytes: 0 };
      const old = {};
      const wrap = (name, count) => {
        old[name] = P[name];
        P[name] = function (...a) {
          count(...a);
          return old[name].apply(this, a);
        };
      };
      wrap('drawElements', (_mode, count) => (n.draws++, (n.triangles += count / 3)));
      wrap('drawArrays', (mode, _first, count) => (n.draws++, (n.triangles += mode === 5 ? count - 2 : count / 3)));
      wrap('bufferSubData', (_t, _o, data, _from, length) => (n.bytes += length ? length * data.BYTES_PER_ELEMENT : data.byteLength));
      wrap('bufferData', (_t, data) => (n.bytes += data?.byteLength ?? 0));
      wrap('texSubImage2D', (...a) => (n.bytes += a[8]?.byteLength ?? 0));
      for (let i = 0; i < 20; i++) window.__omp.step(1000 / 60, 1000 / 60, true);
      Object.assign(P, old);
      const { view } = window.__omp.state();
      const css = window.innerWidth * window.innerHeight;
      return `${Math.round(n.draws / 20)} draws, ${Math.round(n.triangles / 20 / 1000)} K triangles, ${Math.round(n.bytes / 20 / 1024)} KB, world ${((css * view.world ** 2) / 1e6).toFixed(1)} and screen ${((css * view.resolution ** 2) / 1e6).toFixed(1)} million pixels`;
    });
    const { all, ...parts } = cost.mean;
    console.log(`${best.id ? `${best.id}: ` : ''}${Math.min(...seen)}-${Math.max(...seen)} aboard: ${all} ms (worst ${cost.worst.all}); ${Object.entries(parts).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v} (${cost.worst[k]})`).join(', ')}; drawing, with a software card: ${draw.toFixed(1)}; ${card}${cost.slow.length > 0 ? `; slow: ${cost.slow.join(', ')}` : ''}`);
  }
};
