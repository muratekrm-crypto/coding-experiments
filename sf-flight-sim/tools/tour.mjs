// End-to-end visual tour: runs the key scenarios one after another and writes screenshots
// to shots/tour/. Used for the final QA pass.  node tools/tour.mjs [--only name1,name2] [--w 1600 --h 900]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const only = opt('only') ? new Set(opt('only').split(',')) : null;
const W = opt('w', '1600'), H = opt('h', '900');
const dist = args.includes('--dist');

const S = (name, url, extra = {}) => ({ name, url, ...extra });
const scenarios = [
  S('menu', '/?test=1', { waitPhase: 'menu' }),
  S('sfo01r-cockpit', '/?autostart=1&test=1&spawn=sfo-01r&aircraft=c172&camera=cockpit&time=17.5&weather=fewClouds'),
  S('sfo01r-chase', '/?autostart=1&test=1&spawn=sfo-01r&aircraft=c172&camera=chase&time=17.5&weather=fewClouds'),
  S('a320-sfo28r', '/?autostart=1&test=1&spawn=sfo-28r&aircraft=a320&camera=chase&time=9&weather=scattered'),
  S('gg-golden-hour', '/?autostart=1&test=1&spawn=goldengate&aircraft=c172&camera=chase&time=18.7&weather=fewClouds'),
  S('downtown-day', '/?autostart=1&test=1&spawn=downtown&aircraft=c172&camera=chase&time=14&weather=clear'),
  S('alcatraz-noon', '/?autostart=1&test=1&spawn=alcatraz&aircraft=c172&camera=chase&time=12.5&weather=fewClouds'),
  S('karl-fog', '/?autostart=1&test=1&spawn=goldengate&aircraft=c172&camera=chase&time=10&weather=karlFog'),
  S('final28l-night', '/?autostart=1&test=1&spawn=sfo-28l-final&aircraft=a320&camera=chase&time=21.3&weather=clear'),
  S('downtown-night', '/?autostart=1&test=1&spawn=downtown&aircraft=c172&camera=chase&time=22&weather=clear'),
  S('f18-bay', '/?autostart=1&test=1&spawn=alcatraz&aircraft=f18&camera=chase&time=16&weather=scattered'),
  S('overview', '/?autostart=1&test=1&spawn=downtown&camera=free&pos=-9000,3200,9000&look=-2000,0,-4000&time=16.5&weather=fewClouds&paused=1'),
];

fs.mkdirSync('shots/tour', { recursive: true });
const results = [];
for (const sc of scenarios) {
  if (only && !only.has(sc.name)) continue;
  const a = ['tools/shot.mjs', '--url', sc.url, '--out', `shots/tour/${sc.name}.png`, '--w', W, '--h', H, '--quiet', '--frames', '8'];
  if (sc.waitPhase) a.push('--wait-phase', sc.waitPhase);
  if (dist) a.push('--dist');
  const t0 = Date.now();
  const r = spawnSync('node', a, { encoding: 'utf8', timeout: 900000 });
  let summary = {};
  try { summary = JSON.parse(r.stdout.slice(r.stdout.indexOf('{'))); } catch { summary = { parseError: true, raw: (r.stdout || '').slice(-400), err: (r.stderr || '').slice(-400) }; }
  results.push({ name: sc.name, secs: Math.round((Date.now() - t0) / 1000), ok: summary.ok, loadErrors: summary.loadErrors, engineErrors: summary.engineErrors?.map((e) => e.where + ': ' + e.message), console: summary.console?.filter((l) => l.startsWith('[error]') || l.startsWith('[pageerror]')).slice(0, 8), calls: summary.render?.calls, tris: summary.render?.triangles, error: summary.error });
  console.log(JSON.stringify(results[results.length - 1]));
}
fs.writeFileSync('shots/tour/summary.json', JSON.stringify(results, null, 2));
