import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import words from '../../strings/en/test.json' with { type: 'json' };
import { makeStrings } from '../../src/core/strings.ts';
import { lintStory } from '../../src/story/lint.ts';
import { jump } from '../../src/story/tidy.ts';
import type { Book, Case, Day, FindLine } from '../../src/story/types.ts';

test('the example in docs/engine/story.md is right as it stands', async () => {
  const doc = fs.readFileSync(path.resolve(import.meta.dirname, '../../docs/engine/story.md'), 'utf8');
  const block = (lang: string): string => new RegExp('```' + lang + '\\n([\\s\\S]*?)\\n```').exec(doc)![1]!;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'story-')), file = path.join(dir, 'case.ts');
  fs.writeFileSync(file, block('ts'));
  const { x01, collar, dx1 } = await import(pathToFileURL(file).href) as { x01: Case; collar: FindLine; dx1: Day };
  fs.rmSync(dir, { recursive: true });
  const day2: Day = { id: 'dx2', n: 2, date: '1926-11-02', weather: 'rain', open: [], run: [], close: [] };
  const book: Book = {
    id: 'example', year: 1926, cases: [x01], finds: [collar], days: [dx1, day2], people: [{ id: 'pell' }, { id: 'quill' }], shelf: [],
    strings: makeStrings(JSON.parse(block('json')) as typeof words, { registry: words.registry }),
  };
  const unused = /registry\.(notall|allcorrect|letter)/;
  assert.deepEqual(lintStory(book).filter(p => !unused.test(p.where)), []);
  for (const how of ['right', 'weak', 'wrong'] as const) assert.equal(jump(book, 'dx2', () => how).q.outcome('x01'), { right: 'good', weak: 'weak', wrong: 'wrong' }[how]);
});
