import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
// @ts-expect-error A tool without types.
import { changes, filesOf, refused, sizeOf } from '../tools/lib/live.mjs';

test('a release says what has to be sent, what has to go, and why the place would refuse it', () => {
  const folder = mkdtempSync(join(tmpdir(), 'gan-release-'));
  try {
    mkdirSync(join(folder, 'js'));
    writeFileSync(join(folder, 'index.html'), 'new');
    writeFileSync(join(folder, 'js', 'a.js'), 'the same');
    writeFileSync(join(folder, 'js', 'b.js'), 'another name');
    const files = filesOf(folder) as Record<string, { sum: string }>;
    assert.deepEqual(Object.keys(files).sort(), ['index.html', 'js/a.js', 'js/b.js']);
    assert.equal(sizeOf(files), 3 + 8 + 12);
    const live = { 'index.html': 'old', 'js/a.js': files['js/a.js']!.sum, 'js/gone.js': 'x' };
    assert.deepEqual(changes(files, live), { send: ['index.html', 'js/b.js'], remove: ['js/gone.js'] });
    assert.deepEqual(changes(files, Object.fromEntries(Object.entries(files).map(([name, { sum }]) => [name, sum]))), { send: [], remove: [] });

    assert.deepEqual(refused(files), []);
    assert.deepEqual(refused(files, { files: 2, all: 1e6, one: 10 }), ['3 files, and it takes 2', 'js/b.js has 0.0 MB, and one file may have 0.00001']);
    assert.deepEqual(refused({}), ['There is no index.html']);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
