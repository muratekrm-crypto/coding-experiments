/** Bundles demo/<name>.ts into a page of its own. */
import fs from 'node:fs';
import path from 'node:path';
import { root, walk } from './files.mjs';
import { Problem } from './args.mjs';
import { bundle, explain } from '../build.mjs';

export async function buildDemo(name, out) {
  const entry = path.join(root, 'demo', `${name}.ts`), worker = path.join(root, 'src/render/worker.ts');
  if (!/^[\w-]+$/.test(name) || !fs.existsSync(entry)) throw new Problem(`There is no demo/${name}.ts. There are: ${walk(path.join(root, 'demo'), f => f.endsWith('.ts')).map(f => path.basename(f, '.ts')).join(', ') || 'none'}`);
  fs.mkdirSync(out, { recursive: true });
  await bundle({ main: entry, ...(fs.existsSync(worker) && { worker }) }, out, { dev: true, sourcemap: 'inline' })
    .catch(e => { throw new Problem(`demo/${name}.ts does not build:\n${explain(e)}`); });
  fs.writeFileSync(path.join(out, 'index.html'), `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>${name}</title><style>html,body{margin:0;height:100%;background:#111}</style><body><script type="module" src="main.js"></script></body></html>`);
}
