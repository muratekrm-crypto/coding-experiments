/** The rules for publishing find what the viewer refuses, with the place, and leave harmless words alone. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { changesSince, checkFolder, groupsOf, LIMITS, printsOf } from '../../tools/lib/publish.mjs';

const HEAD = '<!doctype html>\n<html lang="en"><head>\n<title>Small Change</title>\n<meta name="claude:search" content="A game about a small shop by the sea." />\n<link rel="icon" href="data:," />\n';
const GOOD = { 'index.html': `${HEAD}<script type="module" src="./assets/a.js"></script></head></html>`, 'assets/a.js': 'const x = 1;' };
const folders = [];
afterAll(() => folders.forEach((folder) => rmSync(folder, { recursive: true })));

function problemsOf(files) {
  const folder = mkdtempSync(join(tmpdir(), 'publish-'));
  folders.push(folder);
  for (const [path, text] of Object.entries({ ...GOOD, ...files })) {
    if (text === null) continue;
    mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, path), text);
  }
  return checkFolder(folder).problems;
}

describe('what may be published', () => {
  it('a proper folder has no faults', () => {
    expect(problemsOf({})).toEqual([]);
  });

  it.each([
    ['a type that is not served', { 'packs/people.glb': 'x' }, 'packs/people.glb: .glb is not served'],
    ['a map', { 'assets/a.js.map': 'x' }, 'assets/a.js.map: .map is not served'],
    ['a name of such a file', { 'assets/a.js': 'const a = 1;\nload(`packs/${b}.ktx2`);' }, 'assets/a.js:2: names a file the viewer refuses: .ktx2'],
    ['another host', { 'assets/a.js': '\n\nfetch("https://example.com/a.json")' }, 'assets/a.js:3: asks another host: https://example.com/a.json'],
    ['another host in a style', { 'assets/a.css': 'a { background: url(https://example.com/a.png) }' }, 'assets/a.css:1: asks another host: https://example.com/a.png'],
    ['an absolute address', { 'assets/a.js': 'fetch("/assets/b.json")' }, 'assets/a.js:1: the address has to be relative: /assets/b.json'],
    ['a box of the browser', { 'assets/a.js': 'if (confirm("Sure?")) go();' }, 'assets/a.js:1: confirm() is blocked by the viewer'],
    ['a window', { 'assets/a.js': 'window.open("a.html")' }, 'assets/a.js:1: window.open() is blocked by the viewer'],
    ['a service worker', { 'assets/a.js': 'navigator.serviceWorker.register("a.js")' }, 'assets/a.js:1: service workers are blocked by the viewer'],
    ['a file that is not there', { 'index.html': `${HEAD}<img src="b.png">` }, 'index.html:6: there is no b.png'],
    ['no index', { 'index.html': null }, 'index.html: is missing'],
    ['no doctype', { 'index.html': GOOD['index.html'].slice(15) }, 'index.html:1: has to begin with <!DOCTYPE html>'],
    ['words for the search in the wrong place', { 'index.html': GOOD['index.html'].replace(/<meta name.*\n/, '') }, 'index.html:3: right after the title belongs <meta name="claude:search" content="…">'],
    ['pictures in addresses', { 'assets/a.js': `x = [${'"data:image/png;base64,AA",'.repeat(9)}]` }, `9 data: addresses, more than a handful (${LIMITS.dataAddresses}): files should stay files`],
  ])('finds %s', (_, files, words) => {
    expect(problemsOf(files)).toEqual([expect.stringContaining(words)]);
  });

  it('leaves our own words alone', () => {
    const code = 'const ui = { prompt(what) { return what; }, alert: 1 }; ui.prompt(2); event.data; (this.map); "http://www.w3.org/2000/svg"; function confirm(a) { return a; }';
    expect(problemsOf({ 'assets/a.js': code })).toEqual([]);
  });

  it('makes groups that one call takes, index.html in the first', () => {
    const files = [...Array.from({ length: 300 }, (_, i) => ({ path: `a/${i}.webp`, bytes: 1000 })), ...Array.from({ length: 5 }, (_, i) => ({ path: `m/${i}.mp3`, bytes: 30 << 20 })), { path: 'index.html', bytes: 10 }];
    const groups = groupsOf(files);
    expect(groups[0].list[0].path).toBe('index.html');
    expect(groups.flatMap(({ list }) => list)).toHaveLength(files.length);
    for (const { list, bytes } of groups) {
      expect(list.length).toBeLessThanOrEqual(LIMITS.filesInGroup);
      expect(bytes).toBeLessThanOrEqual(LIMITS.group);
    }
    expect(groups).toHaveLength(3);
  });
});

describe('what is sent when a build is live already', () => {
  it('only what is new, and the names nobody asks for any more', () => {
    const folder = mkdtempSync(join(tmpdir(), 'publish-'));
    folders.push(folder);
    for (const name of ['a.js', 'b.js', 'c.js']) writeFileSync(join(folder, name), name);
    const live = printsOf(folder, [{ path: 'a.js' }, { path: 'b.js' }, { path: 'c.js' }]);
    writeFileSync(join(folder, 'b.js'), 'something else');
    writeFileSync(join(folder, 'd.js'), 'd');
    const now = printsOf(folder, [{ path: 'a.js' }, { path: 'b.js' }, { path: 'd.js' }]);
    expect(changesSince(live, now)).toEqual({ changed: ['b.js', 'd.js'], gone: ['c.js'] });
    expect(changesSince({}, now).changed).toEqual(['a.js', 'b.js', 'd.js']);
    expect(changesSince(now, now)).toEqual({ changed: [], gone: [] });
  });
});
