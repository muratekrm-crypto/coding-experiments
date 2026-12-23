/** Proves the tools with the stand-in in tests/play/fixture. node --test "tests/play/*.test.mjs" */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { after, describe, test } from 'node:test';
import { scenario } from '../../tools/lib/scenario.mjs';
import { read, write } from '../../tools/lib/png.mjs';
import { check } from '../../tools/bundle.mjs';
import { buildGame } from '../../tools/build.mjs';
import { dev } from '../../tools/serve.mjs';
import { launch } from '../../tools/lib/browser.mjs';
import { alive, root } from '../../tools/lib/files.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tools-')), A = `test-a-${process.pid}`, B = `test-b-${process.pid}`, home = path.join(root, '.play/sessions');
const tool = (name, ...args) => { const r = spawnSync(process.execPath, [path.join(root, 'tools', name), ...args.map(String)], { encoding: 'utf8', cwd: tmp }); return { code: r.status, out: r.stdout, err: r.stderr, all: r.stdout + r.stderr, picture: /^picture: (.+)$/m.exec(r.stdout)?.[1] }; };
const play = (session, ...args) => { const r = tool('play.mjs', ...args, '--session', session); return r; };
const good = r => { assert.equal(r.code, 0, r.all); return r; };
const put = (file, text) => { const f = path.join(tmp, file); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); return f; };
const bell = s => Number(/Bell (-?\d+)/.exec(good(play(s, 'text')).out)[1]);
after(() => { for (const s of [A, B]) { play(s, 'stop'); fs.rmSync(path.join(home, s), { recursive: true, force: true }); } fs.rmSync(tmp, { recursive: true, force: true }); });

describe('play from the command line', () => {
  test('start, click, drag, type, zoom, save, load, stop', () => {
    const first = good(play(A, 'start', '--fixture')); assert.equal(read(first.picture).w, 1920);
    good(play(A, 'click', 200, 640)); assert.equal(bell(A), 1);
    good(play(A, 'click', 200, 640)); assert.equal(bell(A), 2);
    good(play(A, 'type', 'two', 'words', '--x')); assert.match(play(A, 'text').out, /two words --x/); good(play(A, 'key', 'backspace')); assert.match(play(A, 'text').out, /two words --\n/);
    const before = JSON.parse(good(play(A, 'state')).out); good(play(A, 'drag', 960, 640, 1000, 700, 1200, 800)); const now = JSON.parse(play(A, 'state').out);
    assert.deepEqual([now.x - before.x, now.y - before.y], [240, 160]);
    good(play(A, 'click', 1200, 800)); good(play(A, 'click', 1200, 800)); assert.match(play(A, 'text').out, /shows its front/); good(play(A, 'dbl', 1200, 800)); assert.match(play(A, 'text').out, /shows its back/); good(play(A, 'right', 1200, 800)); good(play(A, 'wheel', 960, 200, 120)); assert.equal(bell(A), 3);
    assert.match(good(play(A, 'hold', 1200, 800)).out, /held/); good(play(A, 'move', 1100, 700)); assert.equal(play(A, 'click', 1, 1).code, 1); good(play(A, 'release')); assert.equal(JSON.parse(play(A, 'state').out).x, 1100);
    const z = read(good(play(A, 'look', '--zoom', 100, 600, 260, 90)).picture); assert.deepEqual([z.w, z.h], [520, 180]);
    good(play(A, 'save', 'one.json')); good(play(A, 'click', 200, 640)); assert.equal(bell(A), 4); good(play(A, 'load', 'one.json')); assert.equal(bell(A), 3);
    good(play(A, 'reload')); assert.equal(bell(A), 3); good(play(A, 'jump', 'd03')); assert.match(play(A, 'text').out, /Day d03/); good(play(A, 'wait', 500));
    assert.equal(good(play(A, 'errors')).out.trim(), 'none');
  });
  test('blind, a second session beside the first', () => {
    const r = good(play(B, 'start', '--fixture', '--blind', '--size', '1280x800', '--at', 'd02')); assert.match(r.out, /Blind/); assert.equal(read(r.picture).w, 1280);
    for (const c of [['state'], ['errors'], ['jump', 'd05'], ['eval', '1']]) { const x = play(B, ...c); assert.equal(x.code, 1); assert.match(x.err, /switched off/); assert.equal(x.out, ''); }
    good(play(B, 'click', 200, 640)); assert.equal(bell(B), 1); assert.match(play(B, 'text').out, /Day d02/); assert.equal(bell(A), 0);
    good(play(B, 'save', 'blind.sav')); assert.doesNotMatch(fs.readFileSync(path.join(tmp, 'blind.sav'), 'utf8'), /lamp|count/); good(play(B, 'click', 200, 640)); good(play(B, 'load', 'blind.sav')); assert.equal(bell(B), 1);
    assert.match(tool('play.mjs', 'look').err, /More than one session/); assert.match(play(B, 'start').err, /already open/);
  });
  test('errors are helpful, sessions clean up', () => {
    assert.match(play(A, 'click', 5).err, /2 numbers/); assert.match(play(A, 'click', 'a', 'b').err, /not a number/); assert.match(play(A, 'click', 5000, 5).err, /outside/); assert.match(play(A, 'clik').err, /no command/); assert.match(play(A, 'key', 'nokey').err, /not a key/);
    const a = JSON.parse(fs.readFileSync(path.join(home, A, 'session.json'), 'utf8')); good(play(A, 'stop')); good(play(B, 'stop'));
    assert.equal(fs.existsSync(path.join(home, A, 'site')), false); assert.equal(alive(a.pid), false); assert.match(play(A, 'look').err, /No session/);
  });
});

describe('play from a script', () => {
  scenario('strict frame without storage', { fixture: true, framed: true, blind: true }, async game => { await game.click(200, 640); assert.match(await game.text(), /Bell 1/); assert.equal(game.last.late, undefined); });
  test('a failure keeps its pictures', () => {
    const f = put('fails.test.mjs', `import { scenario } from ${JSON.stringify(path.join(root, 'tools/lib/scenario.mjs'))}; scenario('Bad one', { fixture: true, failed: ${JSON.stringify(path.join(tmp, 'failed'))} }, async g => { await g.click(200, 640); throw new Error('planted'); });`);
    const r = spawnSync(process.execPath, [f], { encoding: 'utf8', env: { ...process.env, NODE_TEST_CONTEXT: '' } }); assert.equal(r.status, 1, r.stdout + r.stderr); const kept = fs.readdirSync(path.join(tmp, 'failed/bad-one')); assert.ok(kept.includes('what.txt') && kept.some(k => k.endsWith('.png')));
  });
});

describe('build, serve and bundle', () => {
  test('a build passes the check, a bad folder does not', async () => {
    const out = path.join(tmp, 'site'), r = await buildGame({ out, fixture: true }); assert.ok(r.standIn); assert.ok(!r.files.some(f => f.name.endsWith('.map'))); assert.deepEqual(check(out).bad, []);
    const small = tool('build.mjs', '--fixture', '--out', path.join(tmp, 'small'), '--limit', 0.001); assert.equal(small.code, 1); assert.match(small.err, /Too big/);
    const list = JSON.parse(good(tool('bundle.mjs', out)).out); assert.ok(list.some(f => f.as === 'index.html' && path.isAbsolute(f.path)));
    put('bad/index.html', '<html><script src="/main.js"></script><script src="https://example.com/x.js"></script>'); put('bad/a.zip', 'x'); put('bad/b.avif', 'x'); put('bad/c.m4a', 'x'); put('bad/d.txt', Buffer.from('PK\x03\x04', 'latin1')); for (let i = 0; i < 256; i++) put(`bad/n/${i}.txt`, 'x');
    const bad = tool('bundle.mjs', path.join(tmp, 'bad')); assert.equal(bad.code, 1); assert.equal(bad.out, ''); for (const m of [/DOCTYPE/, /absolute/, /another host/, /a\.zip/, /b\.avif/, /c\.m4a/, /d\.txt is an archive/, /at most 256/]) assert.match(bad.err, m);
    assert.equal(tool('bundle.mjs', path.join(tmp, 'nothing')).code, 1);
  });
  test('the server builds, builds again after a change and tells the page', { timeout: 20000 }, async () => {
    const s = await dev({ port: 0, fixture: true, out: path.join(tmp, 'dev'), log() {} });
    try { const html = await (await fetch(s.url)).text(); assert.match(html, /__changes/); const news = (await fetch(new URL('__changes', s.url))).body.getReader(); await news.read(); fs.utimesSync(path.join(root, 'tests/play/fixture/worker.ts'), new Date(), new Date()); assert.match(new TextDecoder().decode((await news.read()).value), /now/); await news.cancel(); assert.equal((await fetch(new URL('main.js', s.url))).status, 200); assert.equal((await fetch(new URL('nothing.js', s.url))).status, 404); } finally { s.close(); }
  });
});

describe('pictures', () => {
  test('compare finds a change and tells a visible mark from an invisible one', () => {
    const plain = { w: 200, h: 200, data: new Uint8Array(160000).fill(255) }; for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) for (let c = 0; c < 3; c++) plain.data[(y * 200 + x) * 4 + c] = y % 4 < 2 ? 90 : 170; // engraving lines
    const marked = { ...plain, data: plain.data.slice() }; for (let i = 70; i < 130; i++) for (let k = -5; k < 6; k++) for (let c = 0; c < 3; c++) marked.data[(i * 200 + i + k) * 4 + c] = 30;
    const a = path.join(tmp, 'a.png'), b = path.join(tmp, 'b.png'); write(a, plain); write(b, marked); assert.deepEqual(read(a).data, plain.data);
    assert.match(good(tool('compare.mjs', a, a, '--max', 0, '--out', path.join(tmp, 'same.png'))).out, /changed: 0\.000 %/); const d = tool('compare.mjs', a, b, '--max', 0.1); assert.equal(d.code, 1); assert.match(d.out, /within x 65 y 70 w 70 h 60/); assert.equal(read(d.picture).w, 200);
    const c = good(tool('compare.mjs', a, b, '--contrast', 60, 60, 80, 80)).out.split('\n'); assert.match(c[0], /a\.png: not visible/); assert.match(c[1], /b\.png: clear/);
  });
  test('contact sheets', async () => {
    const out = path.join(tmp, 'sheet.png'); good(tool('sheet.mjs', 'things', 'test.*', '--fixture', '--out', out, '--cell', 200)); assert.equal(read(out).w, 4 * 208 + 24); assert.match(tool('sheet.mjs', 'people', 'x*', '--fixture').err, /nobody/); assert.match(tool('sheet.mjs', 'list', '--fixture').out, /calm proud/);
  });
});

describe('lint', () => {
  const lint = (...a) => tool('lint.mjs', '--root', path.join(tmp, 'tree'), ...a);
  test('catches planted mistakes', () => {
    put('tree/strings/en/a.json', JSON.stringify({ fine: 'It’s “quite” all right – really. © 1926', gone: '', quote: "It's", dash: 'wait - no', dots: 'well...', gap: 'two  spaces', face: 'well 😀', late: 'Okay then', spoiler: 'The culprit' })); put('tree/strings/en/b.json', '{ "a": "x", }'); put('tree/strings/en/c.json', '{ "same": "one", "same": "two" }'); put('tree/strings/en/d.json', '{ "same": "three" }');
    put('tree/src/ui/a.ts', ["// setTimeout and 'Good morning to you' in a comment", 'const id = "c01.teeth#gold", skin = "#e3b795", brown = "#4d3340", path = "M 10 10 L 20 30";', 'throw new Error(`this ${id} is only for builders`);', 'const bad = "#c01010";', 'const fine = "#c01010"; // red: allowed', 'setTimeout(f, 1);', 'const t = Date.now() + Math.random();', 'say("Good morning, Sir");', 'g.fillText("Sound", 1, 2);', 'alert(1);'].join('\n'));
    put('tree/src/core/clock.ts', 'export const now = () => Date.now();'); put('tree/src/ui/long.ts', '\n'.repeat(1600)); put('tree/src/story/lint.ts', "export const lintStory = () => [{ file: 'c01', message: 'no way out' }, { level: 'warn', message: 'thin' }];");
    const r = lint('--config', put('words.json', '{ "forbidden": ["culprit"] }')); assert.equal(r.code, 1);
    for (const m of [/a\.json:gone +empty/, /a\.json:quote/, /a\.json:dash/, /a\.json:dots/, /a\.json:gap/, /a\.json:face +emoji/, /a\.json:late .*1926/, /a\.json:spoiler +forbidden/, /b\.json +not valid/, /"same" appears twice/, /d\.json:same +this key is also in strings\/en\/c\.json/, /a\.ts:4 +red/, /a\.ts:6 +setTimeout/, /a\.ts:7 +Date\.now/, /a\.ts:7 +Math\.random/, /a\.ts:8 +words/, /a\.ts:9 +words/, /a\.ts:10 +alert/, /long\.ts:1601/, /c01 +no way out/, /note: story +thin/]) assert.match(r.out, m);
    assert.doesNotMatch(r.out, /:fine|a\.ts:[1235] |clock\.ts:\d/); assert.match(r.out, /20 problems/);
  });
  test('passes a clean tree', () => { fs.rmSync(path.join(tmp, 'tree'), { recursive: true }); put('tree/strings/en/a.json', '{ "a": "Quite so." }'); put('tree/src/ui/a.ts', "t('ui.sound');"); const r = lint(); assert.equal(r.code, 0, r.all); });
});

test('a finished build runs from any path and opens in a browser of its own', async () => {
  const { serve } = await import('../../tools/lib/static.mjs'), s = await serve({ dirs: [path.join(tmp, 'site')], base: '/a/deep/path/' }), b = await launch();
  try { const p = await b.newPage(), wrong = []; p.on('console', m => m.type() === 'error' && wrong.push(m.text())); p.on('pageerror', e => wrong.push(e.message)); await p.goto(s.url); await p.waitForSelector('canvas'); assert.equal(await p.evaluate(() => typeof window.__huc), 'undefined'); assert.deepEqual(wrong, []); } finally { await b.close(); s.close(); }
});
