/** Measures views of the game against the promised limits. `node tools/budget.mjs --help` */
import { readFileSync } from 'node:fs';
import { list, pageOptions, readArgs, UsageError } from './lib/args.mjs';
import { main, openPage } from './lib/page.mjs';

const USAGE = `node tools/budget.mjs [view …] [options]     all views when none is named

  --quality high,low    default: both
  --page <file> --cam <a,b> [--light <a,b>] [--query <text>]     a view that isn't in the file
  --budgets <file>      default tools/budgets.json
  --dist <folder>       a finished build instead of the sources
  --size 1920x1080      default. Render targets grow with it
  --who                 also who draws them: the dearest names of each view, and how much of it is shadow

Exits with 1 if anything is over. A view in the file:
  "bay": { "page": "bench/corner.html", "query": "", "cams": ["bay"], "lights": ["noon"],
           "limits": { "high": { "calls": 200 } } }
"limits" is optional and only for a view that may use less than the whole budget.`;

const COLUMNS = [
  ['calls', 'draw calls', 0], ['tris', 'triangles', 0], ['textures', 'textures', 0], ['texMB', 'texture MB', 1],
];

function readViews(values, names, budgets) {
  if (values.page !== undefined) {
    if (names.length > 0) throw new UsageError('Either names of views or --page');
    return [['--page', { page: values.page, query: values.query, cams: list(values.cam ?? ''), lights: list(values.light ?? '') }]];
  }
  for (const own of ['cam', 'light', 'query']) {
    if (values[own] !== undefined) throw new UsageError(`--${own} only goes with --page`);
  }
  for (const name of names) {
    if (budgets.views[name] === undefined) {
      throw new UsageError(`There is no view "${name}", only ${Object.keys(budgets.views).join(', ')}`);
    }
  }
  return names.length > 0 ? names.map((name) => [name, budgets.views[name]]) : Object.entries(budgets.views);
}

await main(USAGE, async () => {
  const { values, positionals } = readArgs({
    quality: { type: 'string' }, cam: { type: 'string' }, light: { type: 'string' }, budgets: { type: 'string' }, who: { type: 'boolean' },
  });
  const budgets = JSON.parse(readFileSync(values.budgets ?? new URL('budgets.json', import.meta.url), 'utf8'));
  const views = readViews(values, positionals, budgets);
  const levels = list(values.quality ?? Object.keys(budgets.limits).join(','));
  for (const level of levels) {
    if (budgets.limits[level] === undefined) throw new UsageError(`There are no limits for quality "${level}"`);
  }

  const problems = [];
  let over = 0;
  for (const [name, view] of views) {
    const options = pageOptions({ size: '1920x1080', ...values, page: view.page, query: view.query ?? '' });
    for (const level of levels) {
      const limits = { ...budgets.limits[level], ...view.limits?.[level] };
      // A fresh page each time, as a player with this quality has it.
      const session = await openPage(options, 'budget');
      await session.gan('quality', level);
      // Nothing is drawn in the new quality until its programs are there, and nothing always fits.
      await session.settled();
      for (const cam of view.cams?.length ? view.cams : [null]) {
        for (const light of view.lights?.length ? view.lights : [null]) {
          if (light !== null) await session.gan('light', light);
          if (cam !== null) await session.gan('cam', cam);
          await session.gan('step', 1 / 60, 2);
          const look = await session.gan('look', values.who === true);
          const cells = COLUMNS.map(([key, title, digits]) => {
            const amount = look[key].toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
            const limit = limits[key];
            if (limit === undefined) return `${title} ${amount}`;
            const bad = look[key] > limit;
            if (bad) over++;
            return `${title} ${amount} of ${limit.toLocaleString('en-US')}${bad ? ' OVER' : ''}`;
          });
          if (look.calls === 0) throw new Error(`${name} ${level} ${cam ?? ''}: nothing was drawn, so nothing was measured`);
          console.log(`${[name, level, cam, light].filter((part) => part !== null).join(' ')}:  ${cells.join('  ')}`);
          for (const { name: whose, calls, tris, shadow } of (look.who ?? []).slice(0, 24)) {
            console.log(`    ${tris.toLocaleString('en-US').padStart(9)}  ${String(calls).padStart(4)} calls  ${shadow > 0 ? `${Math.round((100 * shadow) / tris)} % shadow` : ''}`.padEnd(42) + whose);
          }
        }
      }
      await session.close();
      problems.push(...session.problems);
    }
  }
  if (over > 0) throw new Error(`${over} number(s) over budget`);
  return { problems };
});
