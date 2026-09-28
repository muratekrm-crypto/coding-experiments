// End-to-end visual tour -> shots/tour/*.png + summary.json. node tools/tour.mjs [--only a,b] [--w 1600 --h 900] [--dist]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const only = opt('only') ? new Set(opt('only').split(',')) : null, W = opt('w', '1600'), H = opt('h', '900'), dist = args.includes('--dist');
const S = (name, url, extra = {}) => ({ name, url, ...extra });
const scenarios = [
  S('menu', '/?test=1', { waitPhase: 'menu' }),
  S('sfo01r-cockpit', '/?autostart=1&test=1&spawn=sfo-01r&aircraft=c172p&camera=cockpit&time=17.5&weather=fewClouds'),
  S('sfo01r-chase', '/?autostart=1&test=1&spawn=sfo-01r&aircraft=c172p&camera=chase&time=17.5&weather=fewClouds'),
  S('a320-sfo28r', '/?autostart=1&test=1&spawn=sfo-28r&aircraft=a320&camera=chase&time=9&weather=scattered'),
  S('gg-golden-hour', '/?autostart=1&test=1&spawn=goldengate&aircraft=c172p&camera=chase&time=18.7&weather=fewClouds'),
  S('downtown-day', '/?autostart=1&test=1&spawn=downtown&aircraft=c172p&camera=chase&time=14&weather=clear'),
  S('alcatraz-noon', '/?autostart=1&test=1&spawn=alcatraz&aircraft=c172p&camera=chase&time=12.5&weather=fewClouds'),
  S('karl-fog', '/?autostart=1&test=1&spawn=goldengate&aircraft=c172p&camera=chase&time=10&weather=karlFog'),
  S('final28l-night', '/?autostart=1&test=1&spawn=sfo-28l-final&aircraft=a320&camera=chase&time=21.3&weather=clear'),
  S('downtown-night', '/?autostart=1&test=1&spawn=downtown&aircraft=c172p&camera=chase&time=22&weather=clear'),
  S('f16-bay', '/?autostart=1&test=1&spawn=alcatraz&aircraft=f16&camera=chase&time=10&weather=scattered'),
  S('city-low', '/?autostart=1&test=1&spawn=downtown&camera=free&pos=-2500,350,-1500&look=-1200,60,-5200&time=15&weather=fewClouds&paused=1'),
  S('overview', '/?autostart=1&test=1&spawn=downtown&camera=free&pos=-9000,3200,9000&look=-2000,0,-4000&time=13&weather=scattered&paused=1'),
];
fs.mkdirSync('shots/tour', { recursive: true });
const results = [];
for (const sc of scenarios) {
  if (only && !only.has(sc.name)) continue;
  const a = ['tools/shot.mjs', '--url', sc.url, '--out', `shots/tour/${sc.name}.png`, '--w', W, '--h', H, '--quiet', '--frames', opt('frames', '4'), '--timeout', opt('timeout', '1800000'), '--shot-timeout', opt('shot-timeout', '1500000')];
  if (sc.waitPhase) a.push('--wait-phase', sc.waitPhase);
  if (dist) a.push('--dist');
  const t0 = Date.now();
  const r = spawnSync('node', a, { encoding: 'utf8', timeout: Number(opt('proc-timeout', '3600000')) });
  let s = {}; try { s = JSON.parse(r.stdout.slice(r.stdout.indexOf('{'))); } catch { s = { parseError: true, raw: (r.stdout || '').slice(-300) }; }
  results.push({ name: sc.name, secs: Math.round((Date.now() - t0) / 1000), ok: s.ok, loadErrors: s.loadErrors, engineErrors: s.engineErrors?.map((e) => e.where + ': ' + e.message), console: s.console?.filter((l) => l.startsWith('[error]') || l.startsWith('[pageerror]')).slice(0, 6), error: s.error });
  console.log(JSON.stringify(results[results.length - 1]));
}
fs.writeFileSync('shots/tour/summary.json', JSON.stringify(results, null, 2));
