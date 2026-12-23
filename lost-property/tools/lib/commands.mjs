/** The commands of a session: what each takes, what it does with a Game, and who may use it. */
import { numbers, Problem } from './args.mjs';

const at = (words, what, n = 2) => { if (words.length !== n) throw new Problem(`${what} takes ${n} numbers, for example: ${what} ${n === 3 ? '960 540 120' : '960 540'}`); return numbers(words, what); };
const maybeAt = (words, what) => words.length ? at(words, what) : [];
const pick = p => ({ picture: p.picture, lines: p.notes });

export const COMMANDS = {
  look: { help: 'look [--zoom x y w h]', about: 'picture of the screen; with --zoom a part of it at double size', run: async (g, w, o) => pick(await g.look({ zoom: o.zoom && numbers(o.zoom, '--zoom') })) },
  click: { help: 'click x y', about: 'left button', run: async (g, w) => pick(await g.click(...at(w, 'click'))) },
  dbl: { help: 'dbl x y', about: 'double click', run: async (g, w) => pick(await g.dbl(...at(w, 'dbl'))) },
  right: { help: 'right x y', about: 'right button', run: async (g, w) => pick(await g.right(...at(w, 'right'))) },
  move: { help: 'move x y', about: 'move the mouse there without pressing', run: async (g, w) => pick(await g.move(...at(w, 'move'))) },
  drag: { help: 'drag x1 y1 x2 y2 [x3 y3 …]', about: 'press, move along these points, let go', run: async (g, w) => pick(await g.drag(...numbers(w, 'drag'))) },
  hold: { help: 'hold [x y]', about: 'press the left button and keep it pressed; go on with move', run: async (g, w) => pick(await g.hold(...maybeAt(w, 'hold'))) },
  release: { help: 'release [x y]', about: 'let go, there or where the mouse is', run: async (g, w) => pick(await g.release(...maybeAt(w, 'release'))) },
  wheel: { help: 'wheel x y dy', about: 'turn the wheel; dy above 0 scrolls down', run: async (g, w) => pick(await g.wheel(...at(w, 'wheel', 3))) },
  key: { help: 'key name', about: 'one key: a, enter, esc, space, tab, left, shift+tab', run: async (g, w) => { if (w.length !== 1) throw new Problem('key takes one name, for example: key enter'); return pick(await g.key(w[0])); } },
  type: { help: 'type text', about: 'write text', run: async (g, w) => { if (!w.length) throw new Problem('type what?'); return pick(await g.type(w.join(' '))); } },
  text: { help: 'text', about: 'everything readable on the screen, in plain words', run: async g => ({ lines: [await g.text() || '(nothing to read)'] }) },
  wait: { help: 'wait ms', about: 'let time pass in the game', run: async (g, w) => pick(await g.wait(...at(w, 'wait', 1))) },
  reload: { help: 'reload', about: 'close the game and open it again, as if you came back later', run: async g => pick(await g.reload()) },
  save: { help: 'save file', about: 'write the state of the game to a file', run: async (g, w) => { if (w.length !== 1) throw new Problem('save takes one file name.'); return { lines: [`saved: ${(await g.save(w[0])).file}${g.blind ? ' (sealed, only for load)' : ''}`] }; } },
  load: { help: 'load file', about: 'go back to a saved state', run: async (g, w) => { if (w.length !== 1) throw new Problem('load takes one file name.'); return pick(await g.load(w[0])); } },
  // Only for developers:
  jump: { dev: true, help: 'jump d03', about: 'to a day or a case', run: async (g, w) => pick(await g.jump(w[0])) },
  state: { dev: true, help: 'state', about: 'the save as JSON', run: async g => ({ lines: [JSON.stringify(await g.hook('state'), null, 1)] }) },
  eval: { dev: true, help: 'eval js', about: 'run something in the page', run: async (g, w) => ({ lines: [JSON.stringify(await g.view.evaluate(w.join(' '))) ?? 'undefined'] }) },
  errors: { dev: true, help: 'errors', about: 'everything that went wrong so far', run: async g => { const e = await g.errors(); return { lines: e.length ? e : ['none'] }; } },
};

export async function run(game, name, words, opt) {
  const c = COMMANDS[name]; if (!c) throw new Problem(`There is no command "${name}". Try: node tools/play.mjs help`);
  if (c.dev && game.blind) throw new Problem(`Blind session: "${name}" is for developers and switched off.`);
  if (['save', 'load'].includes(name) && words[0]) words = [opt.cwd ? (await import('node:path')).resolve(opt.cwd, words[0]) : words[0]];
  const before = game.blind ? 0 : (await game.errors()).length, r = await c.run(game, words, opt);
  if (!game.blind && name !== 'errors') { const now = await game.errors(); for (const e of now.slice(before)) r.lines.push(`ERROR ${e}`); }
  return r;
}
