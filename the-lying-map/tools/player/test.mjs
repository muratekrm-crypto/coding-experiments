// Runs the player harness end to end in under a minute: node test.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { decodePng } from './picture.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PLAYER = path.join(HERE, 'player.mjs');
const PAGE = path.join(HERE, 'testpage.html');
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'player-test-'));
const env = { ...process.env, PLAYER_DIR: path.join(DIR, 'sessions') };
const begin = Date.now();
let failures = 0;

function play(...words) {
  const from = performance.now();
  const r = spawnSync(process.execPath, [PLAYER, ...words], { env, cwd: DIR, encoding: 'utf8', timeout: 30000 });
  return { out: r.stdout.trim(), err: r.stderr.trim(), code: r.status, ms: Math.round(performance.now() - from) };
}
function check(name, good, detail = '') {
  if (!good) failures++;
  console.log(`${good ? 'PASS' : 'FAIL'}  ${name}${detail === '' ? '' : `  (${detail})`}`);
}
const state = (name = 'lead') => JSON.parse(play(name, 'eval', 'JSON.stringify(T)').out);
const image = (file) => {
  const { width, height, rgba } = decodePng(fs.readFileSync(file));
  return { width, height, at: (x, y) => [...rgba.subarray((y * width + x) * 4, (y * width + x) * 4 + 3)] };
};
const near = (a, b, by = 12) => a.every((v, i) => Math.abs(v - b[i]) <= by);
const middle = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PAPER = [233, 228, 214];

// Processes that belong to this test: ours have the test folder on their command line.
function leftovers() {
  return fs.readdirSync('/proc').filter((pid) => /^\d+$/.test(pid)).filter((pid) => {
    try {
      return fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes(DIR);
    } catch {
      return false;
    }
  });
}

try {
  // ---- start, and what a page can do
  const start = play('start', 'lead', PAGE, '--lead', '--fresh');
  check('start returns when the page is ready', start.out === 'ok' && start.code === 0, `${start.ms} ms ${start.err}`);
  check('starting the same name twice is refused', play('start', 'lead', PAGE).code === 1);
  let t = state();
  check('WebGL2 works', t.gl === true);
  check('first visit', t.visits === 1);

  check('modules load, files outside the project do not', play('lead', 'eval',
    "Promise.all(['picture.mjs', '/etc/passwd', '../../../.git/HEAD'].map((u) => fetch(u).then((a) => a.status))).then(String)").out === '200,404,404');

  // ---- pictures and the pointer
  const a = play('lead', 'shot', 'a.png');
  check('shot prints only the absolute path', a.out === path.join(DIR, 'a.png'), a.out);
  let p = image(path.join(DIR, 'a.png'));
  check('shot has the page size', p.width === 1280 && p.height === 720);
  const tri = p.at(1110, 130);
  check('the WebGL triangle is in the picture', !near(tri, [26, 31, 38], 20), tri);
  play('lead', 'do', 'move 700 550; shot b.png; cursor off; shot c.png; cursor on; move 1060 290; shot d.png; move 1060 360; shot e.png; move 1200 290; shot f.png');
  check('the pointer is drawn', near(image(path.join(DIR, 'b.png')).at(702, 556), [255, 255, 255]));
  check('cursor off removes it', near(image(path.join(DIR, 'c.png')).at(702, 556), PAPER));
  check('no pointer where the page hides it', near(image(path.join(DIR, 'd.png')).at(1062, 298), [255, 255, 255], 2) && near(image(path.join(DIR, 'd.png')).at(1060, 291), [255, 255, 255], 2));
  check("the page's own cursor picture is drawn", near(image(path.join(DIR, 'e.png')).at(1060, 360), [0, 192, 64]));
  const hand = image(path.join(DIR, 'f.png'));
  check('a hand over things to click', near(hand.at(1200, 290), [0, 0, 0]) && near(hand.at(1200, 291), [255, 255, 255]) && near(hand.at(1199, 291), [0, 0, 0]));

  // ---- mouse
  check('click says ok', play('lead', 'click', '300', '300').out === 'ok');
  t = state();
  check('click arrives as real input', t.x === 300 && t.y === 300 && t.downs === 1 && t.ups === 1 && t.clicks === 1 && t.trusted, `${t.downs} down, ${t.ups} up, trusted ${t.trusted}`);
  check('sound runs after a click', t.audio === 'running', t.audio);
  play('lead', 'click', '320', '320', 'right');
  play('lead', 'dbl', '340', '340');
  t = state();
  check('right click and double click', t.right === 1 && t.dbl === 1);
  const drag = play('lead', 'drag', '100', '200', '500', '500', '900', '200', '--ms', '600');
  t = state();
  const steps = t.path.slice(1).map((q, i) => Math.hypot(q[0] - t.path[i][0], q[1] - t.path[i][1]));
  check('drag goes through every corner in small steps',
    t.path.length > 20 && Math.max(...steps) < 120 && t.path.some(([x, y]) => x === 500 && y === 500) && t.path.at(-1).join() === '900,200',
    `${t.path.length} points, longest step ${Math.round(Math.max(...steps))} px, ${drag.ms} ms`);
  check('drag let the button go', t.buttons === 0 && t.downs === t.ups);
  play('lead', 'drag', '100', '550', '300', '550', '--hold', '--button', 'right');
  check('drag --hold keeps the button down', state().buttons === 2);
  play('lead', 'do', 'move 400 550; up right');
  t = state();
  check('move and up finish it', t.buttons === 0 && t.path.at(-1).join() === '400,550');
  play('lead', 'drag', '1050', '450', '1200', '450');
  check('native drag and drop works', state().dropped === 'parcel');
  play('lead', 'do', 'move 1100 540; wheel 300; wait 200');
  t = state();
  check('wheel scrolls', t.wheel === 300 && t.scrolled > 0, `scrolled ${t.scrolled}`);

  // ---- keys
  play('lead', 'do', 'key a; key Shift+b; key ArrowUp; key Space');
  t = state();
  check('keys arrive', t.keys.join('|') === 'a|Shift|B|ArrowUp| ', t.keys.join('|'));
  play('lead', 'hold', 'w', '800');
  t = state();
  check('hold keeps a key down for its time', Math.abs(t.lastHold - 800) < 80 && t.repeats > 3, `${t.lastHold} ms, ${t.repeats} repeats`);
  play('lead', 'do', 'click 1100 611; type "hello; map"');
  check('type writes text', play('lead', 'eval', "document.getElementById('field').value").out === 'hello; map');

  // ---- strip: the test page shows the time as black and white cells
  play('lead', 'click', '640', '680');
  await sleep(700);
  const s = play('lead', 'strip', 'strip.png', '--frames', '8', '--every', '100', '--', 'click', '500', '250');
  const [file, times] = s.out.split('\n');
  const ms = (times ?? '').split(' ').slice(1).map(Number);
  check('strip makes a sheet', file === path.join(DIR, 'strip.png') && fs.existsSync(file) && ms.length === 8, times);
  const record = fs.readFileSync(path.join(env.PLAYER_DIR, 'lead/frames.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)).at(-1);
  const zero = Date.parse(record.run) + record.at;
  const clocks = ms.map((_, i) => {
    const jpg = path.join(DIR, 'strip-frames', `0${i}.jpg`);
    const grey = execFileSync('convert', [jpg, '-crop', '640x1+0+20', '+repage', '-colorspace', 'Gray', '-depth', '8', 'gray:-']);
    let bits = 0;
    for (let c = 0; c < 16; c++) bits = bits * 2 + (grey[c * 40 + 20] > 128 ? 1 : 0);
    return (((bits - (zero % 65536)) % 65536) + 98304) % 65536 - 32768;
  });
  const late = ms.map((v, i) => v - clocks[i]).slice(1);
  const off = Math.max(...ms.map((v, i) => Math.abs(v - i * 100)));
  const slack = os.loadavg()[0] > os.cpus().length ? 90 : 40; // a busy machine draws late, whatever we do
  check('strip frames are evenly spaced', off <= slack, `furthest from its place: ${off} ms`);
  check('strip labels tell the time of the picture', Math.max(...late) - Math.min(...late) <= slack && Math.min(...late) >= -5 && Math.max(...late) < 50 + slack,
    `the page drew each frame ${Math.min(...late)} to ${Math.max(...late)} ms before its label`);
  const still = play('lead', 'strip', '--frames', '3', '--every', '50', '--', 'do', 'move 100 100; key x');
  check('strip works around do, and names its own file', still.code === 0 && still.out.split('\n')[0].endsWith('strips/0001.png'), still.err);

  // ---- the rest
  check('errors are told and end with code 1', [['click', '5000', '5'], ['click', 'x', '5'], ['dance'], ['up'], ['key', 'Banana']].every((c) => {
    const r = play('lead', ...c);
    return r.code === 1 && r.err.startsWith('error:') && !r.out;
  }));
  play('lead', 'resize', '1000x700');
  play('lead', 'shot', 'g.png');
  p = image(path.join(DIR, 'g.png'));
  check('resize', p.width === 1000 && p.height === 700);
  play('lead', 'resize', '1280x720');
  check('console shows warnings once', /test warning/.test(play('lead', 'console').out) && play('lead', 'console').out === 'nothing');
  const again = play('lead', 'reload');
  t = state();
  check('reload', t.visits === 2, `visit ${t.visits}, ${again.ms} ms ${again.err}`);
  const tell = play('lead', 'story', 'story.png', '--last', '12');
  check('story makes a sheet', tell.out === path.join(DIR, 'story.png') && fs.existsSync(tell.out), `${tell.ms} ms ${tell.err}`);
  const log = fs.readFileSync(path.join(env.PLAYER_DIR, 'lead/session.log'), 'utf8');
  check('the log holds every command', /click 300 300/.test(log) && /hold w 800/.test(log));
  check('a small picture was kept after each input', fs.readdirSync(path.join(env.PLAYER_DIR, 'lead/auto')).length > 25);

  // ---- speed
  const clicks = [], shots = [];
  for (let i = 0; i < 6; i++) {
    clicks.push(play('lead', 'click', '600', '300').ms);
    shots.push(play('lead', 'shot', 'speed.png').ms);
  }
  check('click and shot are fast', middle(clicks) < 600 && middle(shots) < 600, `whole command: click ${middle(clicks)} ms, shot ${middle(shots)} ms`);

  // ---- persistence, a second session, blindness
  play('lead', 'stop');
  play('start', 'lead', PAGE, '--lead');
  t = state();
  check('saves survive stop and start', t.visits === 3, `visit ${t.visits}`);
  const blind = play('start', 'blind', `${PAGE}?still`, '--size', '800x600', '--nap', '1');
  check('a second session with its own profile', blind.out === 'ok');
  const no = play('blind', 'eval', 'document.title');
  check('eval is refused without --lead', no.code === 1 && !no.out, no.err);
  check('list shows both and no address', /^blind .*\nlead /.test(play('list').out) && !/html/.test(play('list').out));
  play('lead', 'stop');
  play('start', 'lead', PAGE, '--lead', '--fresh', '--nap', '1');
  check('--fresh forgets the saves', state().visits === 1);

  // ---- quiet when idle
  await sleep(6500);
  const list = play('list').out;
  check('a page that keeps drawing is paused while idle', /lead .*napping/.test(list) && /blind .*awake/.test(list), list.replace(/\n/g, ' / '));
  check('and wakes for the next command', play('lead', 'click', '200', '200').out === 'ok' && state().clicks === 1);

  // ---- the page that lists the sketches
  const sketches = path.join(HERE, '../../sketches/index.html');
  if (fs.existsSync(sketches)) {
    const site = path.join(DIR, 'site');
    fs.mkdirSync(path.join(site, 'a-stamps'), { recursive: true });
    fs.copyFileSync(sketches, path.join(site, 'index.html'));
    fs.writeFileSync(path.join(site, 'a-stamps/index.html'), '<!DOCTYPE html><title>a</title><p id="k"></p><script>onkeydown = (e) => { k.textContent += e.key; };</script>');
    play('start', 'site', path.join(site, 'index.html'), '--lead');
    const where = JSON.parse(play('site', 'eval', "JSON.stringify([...document.querySelectorAll('#list a')].map((a) => { const b = a.getBoundingClientRect(); return [Math.round(b.x + 40), Math.round(b.y + 20)]; }))").out);
    play('site', 'do', `click ${where[0].join(' ')}; wait 200; key q`);
    check('sketch list: a sketch opens inside the page and has the keys', play('site', 'eval', 'k.textContent', '--frame', '1').out === 'q');
    play('site', 'do', `click 20 15; wait 100; click ${where[2].join(' ')}; wait 300; click 20 15; wait 100`);
    check('sketch list: back works, also from a missing sketch', play('site', 'eval', "String(document.getElementById('view').hidden)").out === 'true');
  }

  // ---- the end
  const live = spawnSync(process.execPath, [PLAYER, 'start', 'short', `${PAGE}?still`], { env: { ...env, PLAYER_IDLE_MINUTES: '0.02' }, encoding: 'utf8' });
  await sleep(2600);
  check('a forgotten session ends by itself', live.status === 0 && play('short', 'shot').code === 1);
  check('stopall', play('stopall').out === 'ok' && play('list').out === '');
  check('no process is left', leftovers().length === 0, leftovers().join(' '));
} catch (e) {
  check('the test ran to its end', false, e.stack);
} finally {
  play('stopall');
  if (failures && process.argv.includes('--keep')) console.log(`files kept in ${DIR}`);
  else fs.rmSync(DIR, { recursive: true, force: true });
}
const seconds = Math.round((Date.now() - begin) / 1000);
check('under a minute', seconds < 60, `${seconds} s`);
console.log(failures ? `FAIL  ${failures} failed` : 'PASS  everything');
process.exit(failures ? 1 : 0);
