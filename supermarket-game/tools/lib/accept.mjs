/** What tools/accept.mjs runs, and how it reads the results. */
import { relative } from 'node:path';

/** The folders that make up a day in the page. */
const DAY = ['src/sim', 'src/shared', 'src/game', 'src/audio', 'src/save', 'src/data', 'src/app.ts', 'src/main.ts', 'tools/bots', 'tools/day.mjs', 'tools/lib/film.mjs'];
const NAMES = { types: 'types', lint: 'lint', content: 'content', test: 'tests' };

/**
 * `check` is that script of package.json, taken apart. Each step has a lane, the lanes run beside each other.
 * `needs`: folders that make it worth its time; without it, a step always runs.
 */
export function stepsOf(check, report) {
  const parts = check.split('&&').map((part) => part.trim());
  return [
    ...parts.map((command) => {
      const name = NAMES[command.split(' ').at(-1)] ?? command.replace(/\W+/g, '-');
      return { name, lane: 0, command: name === 'tests' ? `${command} -- --reporter=default --reporter=json --outputFile.json=${JSON.stringify(report)}` : command };
    }),
    { name: 'publish', lane: 1, command: 'node tools/publish-check.mjs' },
    { name: 'day', lane: 1, command: 'node tools/day.mjs --blind', needs: DAY },
    { name: 'week2', lane: 1, command: 'node tools/day.mjs --blind --preset week2', needs: DAY },
    { name: 'bots', lane: 1, command: 'node tools/bots.mjs --days 3 --seeds 2 --layout 0 --threads 1 --no-chart', needs: ['src/sim', 'src/data', 'src/shared', 'tools/bots', 'tools/bots.mjs'] },
    { name: 'render', lane: 1, command: 'node tests/render/browser.mjs', needs: ['src/render', 'src/stages', 'public/packs', 'public/tex', 'tests/render'] },
    { name: 'goods', lane: 1, command: 'node tests/goods/browser.mjs', needs: ['src/render', 'src/label', 'public/labels', 'public/packs', 'tests/goods'] },
  ];
}

/** Those that fit the changed files; all of them for null. */
export function fitting(steps, changed) {
  const isBelow = (file, folder) => file === folder || file.startsWith(`${folder}/`);
  return steps.filter(({ needs }) => !needs || !changed || changed.some((file) => needs.some((folder) => isBelow(file, folder))));
}

/** From the JSON of vitest: files and names of what failed. A file that could not even be loaded counts as well. */
export function failedTests(report, root) {
  const results = (report?.testResults ?? []).filter(({ status }) => status === 'failed');
  return {
    files: results.map(({ name }) => relative(root, name)),
    names: results.flatMap(({ name, assertionResults, message }) => {
      const failed = assertionResults.filter(({ status }) => status === 'failed');
      const file = relative(root, name);
      if (failed.length === 0) return [`${file}: ${String(message).split('\n')[0].slice(0, 140)}`];
      return failed.map(({ fullName, failureMessages }) => `${file}: ${fullName}: ${String(failureMessages[0]).split('\n')[0].slice(0, 140)}`);
    }),
  };
}
