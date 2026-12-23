// Runs the automatic quality control on made-up machines: node tests/quality.test.mjs
// A frame costs `fixed` ms plus a part that shrinks with the pixels, and the screen shows it on its next beat.
import { Tuner } from '../js/core/quality.js';
const at = (v, t) => typeof v === 'function' ? v(t) : v; let bad = 0;
function run(name, { hz = 60, full, fixed = 3, secs = 90, hitch = 0, jitter = 0, eased = 1, start = null }, want) {
  let scale = 1, light = false, t = 0, seed = 1, started = false, changes = 0, sharp = 0, frames = 0, late = 0; const q = new Tuner(k => { if (k !== scale) changes++; scale = k; }, () => { light = true; }); q.pace(1000 / at(hz, 0));
  while (t < secs) {
    if (start !== null && t >= start && !started) { started = true; q.pace(1000 / at(hz, t)); q.n = 0; } // a flight starts: the pace is measured again
    const beat = 1000 / at(hz, t), own = fixed * (light ? eased : 1); seed = seed * 16807 % 2147483647; const cost = (own + (at(full, t) - fixed) * scale ** 2) * (1 + jitter * (seed / 2147483647 - 0.5));
    let ms = Math.max(1, Math.ceil((cost - 1e-6) / beat)) * beat; if (hitch && Math.floor(t / hitch) !== Math.floor((t - ms / 1000) / hitch)) ms += 180;
    q.frame(ms / 1000); t += ms / 1000; sharp += scale * ms / 1000; if (t > secs * 0.6) { frames++; late += ms / 1000; }
  }
  const r = { fps: frames / late, scale, changes, sharp: sharp / t, light }, ok = want(r); if (!ok) bad++;
  console.log(`${ok ? 'ok ' : 'BAD'} ${name.padEnd(48)} ${r.fps.toFixed(0).padStart(3)} kare/sn   çözünürlük ${String(scale).padEnd(4)}  ortalama ${r.sharp.toFixed(2)}${light ? '   ayrıntı azaldı' : ''}`);
}
const untouched = r => r.scale === 1 && r.changes === 0, smooth = r => r.fps > 57, back = r => r.scale === 1;
run('hızlı, 60 Hz', { full: 9 }, untouched); run('hızlı, 120 Hz', { hz: 120, full: 6 }, untouched); run('120 Hz ekran, 12 ms', { hz: 120, full: 12 }, untouched); run('90 Hz telefon', { hz: 90, full: 9 }, untouched);
run('75 Hz ekran', { hz: 75, full: 9 }, untouched); run('50 Hz ekran', { hz: 50, full: 9 }, untouched); run('40 Hz ekran', { hz: 40, full: 9 }, untouched); run('pil tasarrufu, 30 Hz', { hz: 30, full: 9 }, untouched);
run('20 ms', { full: 20 }, smooth); run('24 ms', { full: 24 }, smooth); run('30 ms', { full: 30 }, smooth); run('45 ms', { full: 45 }, r => r.fps > 50); run('80 ms', { full: 80 }, r => r.fps > 28); run('200 ms', { full: 200, fixed: 40 }, r => r.fps > 9 && r.light); run('ekran kartı yok, 900 ms', { full: 900, fixed: 60, secs: 120 }, r => r.scale === 0.54 && r.light);
run('sınırda ve oynak, 17 ms', { full: 17, jitter: 0.3, secs: 400 }, r => r.fps > 55); run('hızlı, 10 saniyede bir takılma', { full: 9, hitch: 10 }, untouched); run('hızlı, 3 saniyede bir takılma', { full: 9, hitch: 3 }, untouched);
run('20-40. saniyede ağır bölge', { full: t => t > 20 && t < 40 ? 30 : 11, secs: 180 }, r => back(r) && smooth(r)); run('aynısı, 50 Hz', { hz: 50, full: t => t > 20 && t < 40 ? 34 : 11, secs: 180 }, back); run('aynısı, 30 Hz', { hz: 30, full: t => t > 20 && t < 40 ? 50 : 11, secs: 180 }, back);
run('işlemci yavaş, ayrıntı azalınca hızlanıyor', { full: 28, fixed: 27, eased: 0.55 }, r => back(r) && smooth(r)); run('işlemci yavaş, hızlanmıyor', { full: 28, fixed: 27, secs: 300 }, r => back(r) && r.sharp > 0.93);
run('menü 30 Hz, uçuş 60 Hz, hızlı', { hz: t => t < 12 ? 30 : 60, full: 9, start: 12 }, untouched); run('menü 30 Hz, uçuş 60 Hz, 30 ms', { hz: t => t < 12 ? 30 : 60, full: 30, start: 12 }, smooth);
run('uçarken pil tasarrufu açılıyor', { hz: t => t < 30 ? 60 : 30, full: 9, secs: 240 }, r => back(r) && r.sharp > 0.9); run('okyanus 30 ms, şehir 60 ms', { full: t => t < 25 ? 30 : 60, secs: 180 }, r => r.fps > 28); run('45 ms, şehir 90 ms, sonra 45 ms', { full: t => t < 25 ? 45 : t < 80 ? 90 : 45, secs: 220 }, r => r.fps > 45);
console.log(bad ? `\n${bad} makinede sonuç kötü` : '\nHepsi tamam'); process.exit(bad ? 1 : 0);
