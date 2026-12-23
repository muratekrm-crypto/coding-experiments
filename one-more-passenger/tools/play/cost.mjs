// What a frame costs the processor, by section, while a bot plays at normal speed: ms of a frame at 60 a second, drawing left out.
// Run it alone, on a quiet machine. SIZES="30 60 100 140" (people aboard at the most), SECONDS=20.
import { bring } from './bots.mjs';
import { ready } from './lib.mjs';

export default async (page, h) => {
  const seconds = Number(process.env.SECONDS ?? 20);
  for (const best of (process.env.SIZES ?? '30 60 100').split(' ').map(Number)) {
    await h.do('reach', best, 5);
    await ready(h, 15000);
    await bring(h, 'average', 3);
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
    const { all, ...parts } = cost.mean;
    console.log(`${Math.min(...seen)}-${Math.max(...seen)} aboard: ${all} ms (worst ${cost.worst.all}); ${Object.entries(parts).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v} (${cost.worst[k]})`).join(', ')}; drawing, with a software card: ${draw.toFixed(1)}`);
  }
};
