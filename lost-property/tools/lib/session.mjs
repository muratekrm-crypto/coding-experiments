/**
 * The part of play.mjs that stays open in the background: one browser, one game, a private address for commands.
 * Started by play.mjs with the folder of the session. Closes itself after an hour without a command.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { Game } from './game.mjs';
import { run } from './commands.mjs';
import { Problem } from './args.mjs';

const dir = process.argv[2], file = path.join(dir, 'session.json'), info = JSON.parse(fs.readFileSync(file, 'utf8')), o = info.options;
const tell = more => { fs.writeFileSync(file + '.new', JSON.stringify({ ...info, ...more })); fs.renameSync(file + '.new', file); };
let game, timer, queue = Promise.resolve(), closing;

async function close() {
  return closing ??= (async () => {
    clearTimeout(timer); const problems = game ? await game.errors() : [], log = path.join(dir, 'problems.txt');
    if (problems.length) fs.writeFileSync(log, problems.join('\n') + '\n');
    await game?.close(); fs.rmSync(path.join(dir, 'site'), { recursive: true, force: true }); fs.rmSync(file, { force: true });
    return { problems, log };
  })();
}
const rest = () => { clearTimeout(timer); timer = setTimeout(() => close().then(() => process.exit(0)), o.minutes * 60000); };
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => close().then(() => process.exit(0)));

try {
  game = await Game.open({ site: o.site, pictures: path.join(dir, 'pictures'), size: o.size, blind: o.blind, framed: o.framed });
  if (o.save) await game.load(o.save); if (o.at) await game.jump(o.at);
  game.count = 0; const first = await game.look(), token = randomUUID();
  const server = http.createServer((req, res) => {
    if (req.headers.authorization !== token) { res.writeHead(403); return res.end(); }
    let body = ''; req.setEncoding('utf8').on('data', d => body += d).on('end', () => {
      queue = queue.then(async () => {
        rest(); let answer; const { name, words, opt } = JSON.parse(body);
        try { answer = name === 'stop' ? { stopped: await close() } : await run(game, name, words, opt); } catch (e) {
          if (!(e instanceof Problem)) game.problems.push(`${name}: ${e.message}`);
          answer = { problem: e instanceof Problem ? e.message : game.blind ? `${name} did not work. This is not your fault; it was written down for the developers.` : `${name} did not work: ${String(e.message).split('\n')[0]}` };
        }
        res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(answer), () => { if (answer.stopped) process.exit(0); });
      });
    });
  }).listen(0, '127.0.0.1', async () => tell({ ready: true, pid: process.pid, port: server.address().port, token, first: { picture: first.picture, lines: [...first.notes, ...(o.blind ? [] : (await game.errors()).map(e => `ERROR ${e}`))] } }));
  rest();
} catch (e) {
  await game?.close(); fs.writeFileSync(path.join(dir, 'failed.txt'), e instanceof Problem ? e.message : String(e.stack ?? e)); process.exit(1);
}
