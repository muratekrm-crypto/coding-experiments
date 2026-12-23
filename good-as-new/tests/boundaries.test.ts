/**
 * Keeps the pure parts of the game pure (docs/architecture.md, section 2): they have to give the
 * same result in the browser, in an AudioWorklet and in Node, today and when a save is loaded.
 *
 * Works on the syntax tree, not on text, so a car's `window` slot or a line of dialogue that
 * mentions a date is fine and only real uses count.
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parseSync } from 'vite';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

interface Area {
  dir: string;
  /** Folders this area may take types from, but never code. */
  typesFrom: string[];
}

const SIM: Area = { dir: 'src/sim', typesFrom: [] };
const CONTENT: Area = { dir: 'src/content', typesFrom: ['src/sim'] };
const DSP: Area = { dir: 'src/audio/dsp', typesFrom: [] };

/** Names that reach the clock, the page, the network or chance, with the usual ways round them. */
const FORBIDDEN = new Set([
  'Date', 'performance', 'window', 'document', 'fetch',
  'setTimeout', 'setInterval', 'setImmediate', 'queueMicrotask', 'requestAnimationFrame',
  'globalThis', 'navigator', 'localStorage', 'sessionStorage', 'indexedDB',
  'XMLHttpRequest', 'WebSocket', 'Worker', 'crypto', 'process', 'require', 'eval', 'Function',
]);

interface Node {
  type: string;
  start: number;
  [key: string]: unknown;
}

function isNode(value: unknown): value is Node {
  return typeof value === 'object' && value !== null && typeof (value as Node).type === 'string';
}

/** True where an identifier is only a label for something, not a use of the variable. */
function isLabel(parent: Node | null, key: string): boolean {
  if (parent === null) return false;
  if (key === 'property') return parent.type === 'MemberExpression' && parent.computed === false;
  if (key === 'key') return parent.computed === false;
  if (key === 'right') return parent.type === 'TSQualifiedName';
  return key === 'imported' || key === 'exported' || key === 'label';
}

function literal(node: unknown): string | null {
  return isNode(node) && node.type === 'Literal' && typeof node.value === 'string' ? node.value : null;
}

function isIdentifier(node: unknown, name: string): boolean {
  return isNode(node) && node.type === 'Identifier' && node.name === name;
}

/** Lists everything in one file that its area doesn't allow, as `path:line what`. */
function violations(area: Area, path: string, code: string): string[] {
  const { program, errors } = parseSync(path, code);
  const found: string[] = [];
  const report = (at: number, what: string) => {
    found.push(`${path}:${code.slice(0, at).split('\n').length} ${what}`);
  };
  for (const error of errors) report(0, `does not parse: ${error.message}`);

  const checkImport = (node: Node, source: unknown, typeOnly: boolean) => {
    const target = literal(source);
    if (target === null) return report(node.start, 'imports something computed at run time');
    if (!target.startsWith('.')) return report(node.start, `imports the package '${target}'`);
    const file = relative(ROOT, resolve(ROOT, dirname(path), target)).replaceAll('\\', '/');
    const inside = (dir: string) => file.startsWith(`${dir}/`);
    if (inside(area.dir)) return;
    if (!area.typesFrom.some(inside)) return report(node.start, `imports '${target}' from outside ${area.dir}`);
    // `import { type X }` still loads the module at run time, so only `import type` counts.
    if (!typeOnly) report(node.start, `imports code from '${target}', only 'import type' is allowed`);
  };

  const visit = (node: Node, parent: Node | null, key: string) => {
    switch (node.type) {
      case 'ImportDeclaration':
        checkImport(node, node.source, node.importKind === 'type');
        break;
      case 'ExportNamedDeclaration':
      case 'ExportAllDeclaration':
        if (node.source) checkImport(node, node.source, node.exportKind === 'type');
        break;
      case 'ImportExpression':
        checkImport(node, node.source, false);
        break;
      case 'TSImportType':
        checkImport(node, node.source, true);
        break;
      case 'MemberExpression':
        if (isIdentifier(node.object, 'Math')) {
          const property = node.computed ? literal(node.property) : (node.property as Node).name;
          if (property === 'random') report(node.start, 'uses Math.random');
          if (property === null) report(node.start, 'picks a Math function by a computed name');
        }
        break;
      case 'Identifier':
        if (FORBIDDEN.has(node.name as string) && !isLabel(parent, key)) {
          report(node.start, `uses ${node.name}`);
        }
        // `const { random } = Math` and `const m = Math` would both hide Math.random.
        if (node.name === 'Math' && !isLabel(parent, key)
          && !(parent?.type === 'MemberExpression' && key === 'object')) {
          report(node.start, 'passes Math around instead of calling its functions');
        }
        break;
    }
    for (const [childKey, child] of Object.entries(node)) {
      for (const item of Array.isArray(child) ? child : [child]) {
        if (isNode(item)) visit(item, node, childKey);
      }
    }
  };
  visit(program as unknown as Node, null, '');
  return found;
}

function sourceFiles(dir: string): string[] {
  if (!existsSync(join(ROOT, dir))) return [];
  return readdirSync(join(ROOT, dir), { recursive: true, encoding: 'utf8' })
    .filter((name) => /\.[cm]?[jt]sx?$/.test(name))
    .map((name) => `${dir}/${name.replaceAll('\\', '/')}`)
    .sort();
}

for (const area of [SIM, CONTENT, DSP]) {
  test(`${area.dir} stays inside its boundaries`, () => {
    const found = sourceFiles(area.dir).flatMap((path) =>
      violations(area, path, readFileSync(join(ROOT, path), 'utf8')));
    assert.equal(found.length, 0, `\n  ${found.join('\n  ')}\n`);
  });
}

// The rules themselves, on made-up files, so they are proven while the folders are still empty.

const forbidden: [string, Area, string][] = [
  ['Math.random', SIM, 'export const roll = Math.random();'],
  ['Math.random by string', SIM, "export const roll = Math['random']();"],
  ['Math.random by destructuring', SIM, 'const { random } = Math; export { random };'],
  ['Date', SIM, 'export const now = Date.now();'],
  ['new Date', CONTENT, 'export const day = new Date();'],
  ['performance', DSP, 'export const t = performance.now();'],
  ['window', SIM, 'export const w = window.innerWidth;'],
  ['document', CONTENT, 'export const b = document.body;'],
  ['a global by another road', SIM, 'export const d = globalThis.Date;'],
  ['setTimeout', DSP, 'setTimeout(() => {}, 1);'],
  ['fetch', CONTENT, "export const f = fetch('./x.json');"],
  ['a shorthand property', SIM, 'export const o = { document };'],
  ['three', SIM, "import { Vector3 } from 'three'; export const v = new Vector3();"],
  ['three as a type', SIM, "import type { Vector3 } from 'three'; export type V = Vector3;"],
  ['a Node module', DSP, "import { readFileSync } from 'node:fs'; export { readFileSync };"],
  ['sim from content', SIM, "import type { Line } from '../content/lines.ts'; export type L = Line;"],
  ['a neighbour with a similar name', SIM, "import { x } from '../simulator/x.ts'; export { x };"],
  ['sim code from content', CONTENT, "import { rng } from '../sim/rng.ts'; export const r = rng;"],
  ['inline type from sim', CONTENT, "import { type Car } from '../sim/car.ts'; export type C = Car;"],
  ['the audio graph from dsp', DSP, "export { graph } from '../graph.ts';"],
  ['everything from outside', DSP, "export * from '../graph.ts';"],
  ['a dynamic import', SIM, "export const m = import('../world/set.ts');"],
  ['a computed import', SIM, 'export const m = (n: string) => import(n);'],
];

for (const [name, area, code] of forbidden) {
  test(`refuses ${name} in ${area.dir}`, () => {
    assert.notDeepEqual(violations(area, `${area.dir}/made-up.ts`, code), []);
  });
}

const allowed: [string, Area, string][] = [
  ['its own files', SIM, "import { b } from './deep/b.ts'; export { c } from './c.ts'; export const a = b;"],
  ['sim types', CONTENT, "import type { Car } from '../sim/car.ts'; export type { Bolt } from '../sim/bolt.ts'; export type C = Car;"],
  ['the rest of Math', SIM, 'export const x = Math.sin(1) * Math.PI;'],
  ['the words in text and comments', CONTENT, "// Math.random, three, Date\nexport const line = 'The window was open, Date unknown.';"],
  ['the words as names of parts', SIM, "export const car = { window: 1 }; export const w = car.window; export interface P { document: string }"],
];

for (const [name, area, code] of allowed) {
  test(`allows ${name} in ${area.dir}`, () => {
    assert.deepEqual(violations(area, `${area.dir}/made-up.ts`, code), []);
  });
}
