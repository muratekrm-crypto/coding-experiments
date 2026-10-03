// Bundles src/main.js (+ three.js) into a single classic script so index.html also works from file://
import { build, context } from 'esbuild';

const watch = process.argv.includes('--watch');
const entries = {
  game: 'src/main.js',
  // extra dev/test entry points (optional, only built when the file exists)
};
import fs from 'node:fs';
const entryPoints = Object.fromEntries(
  Object.entries(entries).filter(([, p]) => fs.existsSync(p))
);
// Test pages: any src/dev/*.js becomes dist/dev-<name>.js
if (fs.existsSync('src/dev')) {
  for (const f of fs.readdirSync('src/dev')) {
    if (f.endsWith('.js')) entryPoints['dev-' + f.replace(/\.js$/, '')] = 'src/dev/' + f;
  }
}
// `node build.mjs src/dev/foo.js [--nomin]` builds only that entry -> dist/dev-foo.js (so a broken file elsewhere can't block you)
const single = process.argv.slice(2).find((a) => a.endsWith('.js') && !a.startsWith('--'));
if (single) {
  for (const k of Object.keys(entryPoints)) delete entryPoints[k];
  const base = single.split('/').pop().replace(/\.js$/, '');
  entryPoints[single.includes('src/dev/') ? 'dev-' + base : base] = single;
}
const opts = {
  entryPoints,
  outdir: 'dist',
  bundle: true,
  format: 'iife',
  target: 'es2020',
  sourcemap: true,
  minify: !watch && !process.argv.includes('--nomin'),
  logLevel: 'info',
  legalComments: 'none',
};
if (watch) {
  const ctx = await context(opts);
  await ctx.watch();
  console.log('watching…');
} else {
  await build(opts);
}
