/**
 * Takes the whole front of the engine apart and puts it back, act by act, as somebody at work would.
 * Now and then it saves and loads: the picture has to stay the same. Then the same with a sick engine
 * in the middle of a turn.
 *   node tools/play.mjs bench/car.play.mjs --query only=engine     apart and together again, a few minutes
 *   node tools/play.mjs bench/car.play.mjs --query only=running    saved in the middle of a turn
 * Without a query it does both.
 */
import { readFile } from 'node:fs/promises';
import { arrive } from '../tools/sim/lab.ts';
import { manage } from '../tools/sim/hands.ts';

export const options = { page: 'bench/car.html', size: '640x440', timeout: 90 };

/** How deep it goes: behind this one is nothing but the block. */
const DEEP = 'head_gasket';
/** Steps after which it saves and loads. */
const EVERY = 14;
/** Seconds until the bonnet has stopped trembling. */
const STILL = 3.5;
/** Of a thousand pixels: that many may differ. Glints on flat steel show it when anything still moves. */
const SAME = 1;

/** Everything somebody does to get there and back, in the order the rules of the game ask for. */
function work(slot) {
  const game = arrive(1);
  const all = [];
  const dispatch = game.dispatch.bind(game);
  game.dispatch = (command) => {
    dispatch(command);
    const { car: _, by: __, ...act } = command;
    all.push(act);
  };
  const drain = game.drain.bind(game);
  game.drain = () => {
    const events = drain();
    if (events.some(({ type }) => type === 'act.blocked')) all.pop();
    return events;
  };
  const undo = manage(game, { type: 'part.off', slot });
  return { off: all, on: [{ type: 'part.on', slot }, ...undo] };
}

export default async (play) => {
  const { gan, run, expect, log, options: { query } } = play;
  const told = process.argv.indexOf('--out');
  const out = told < 0 ? 'shots/car' : process.argv[told + 1];
  const read = async (name) => (await readFile(`${out}/${name}.png`)).toString('base64');
  /** How many of a thousand pixels differ so much that somebody would see it. */
  const apart = async (one, other) => run(`
    const load = async (text) => {
      const image = await createImageBitmap(new Blob([Uint8Array.from(atob(text), (c) => c.charCodeAt(0))], { type: 'image/png' }));
      const paper = new OffscreenCanvas(image.width, image.height).getContext('2d');
      paper.drawImage(image, 0, 0);
      return paper.getImageData(0, 0, image.width, image.height).data;
    };
    const [a, b] = [await load(${JSON.stringify(await read(one))}), await load(${JSON.stringify(await read(other))})];
    let off = 0;
    for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) off++;
    return (4000 * off) / a.length;`);
  const same = async (one, other, most) => {
    const off = await apart(one, other);
    log(`${one} and ${other}: ${off.toFixed(2)} of a thousand pixels differ`);
    expect(off < most, `${other} looks like ${one}, but ${off.toFixed(2)} of a thousand pixels differ`);
  };
  const send = (orders) => gan('send', orders);
  /** With shadows and mirrors as they are now. */
  const shot = async (name) => {
    await send({});
    await play.shot(name);
  };
  const { programs } = await play.state();
  if (!/\bonly=running\b/.test(query)) await engine({ ...play, send, shot, same });
  if (!/\bonly=engine\b/.test(query)) await running({ ...play, send, shot, same });
  const now = (await play.state()).programs;
  log(`${programs} programs before, ${now} after`);
  expect(now === programs, `nothing had to be translated on the way, but there were ${programs} programs and are ${now}`);
};

async function engine({ gan, step, state, expect, send, shot, same }) {
  await send({ cause: null, seed: 1, bonnet: 1, lamp: true });
  await gan('cam', 'hose');
  await step(STILL);
  await shot('whole');

  const { off, on } = work(DEEP);
  let n = 0;
  for (const [way, acts] of [['off', off], ['on', on]]) {
    for (const act of acts) {
      await send({ act, more: true });
      await step(act.type === 'bolt.turn' ? 0.05 : 0.2);
      if (act.type.startsWith('part.')) await shot(`${way}-${String(n).padStart(3, '0')}-${act.slot}`);
      if (++n % EVERY !== 0) continue;
      await step(STILL);
      await shot(`lived-${n}`);
      await send({ save: true, back: true });
      await step(STILL);
      await shot(`loaded-${n}`);
      await same(`lived-${n}`, `loaded-${n}`, SAME);
    }
    if (way === 'off') expect((await state()).off.includes(DEEP), `${DEEP} is off`);
  }
  expect((await state()).off.length === 0, 'everything is on again');
  await step(STILL);
  await shot('again');
  // The water that was in it is all over it now, and that shows: wet iron is dark, an empty hose is soft.
  await send({ act: [
    { type: 'bolt.turn', bolt: 'rad_cap_thread', to: 0 }, { type: 'part.off', slot: 'rad_cap' }, { type: 'fluid.pour', fluid: 'coolant', amount: 1 },
    { type: 'part.on', slot: 'rad_cap' }, { type: 'bolt.turn', bolt: 'rad_cap_thread', to: 1 },
  ] });
  await send({ clean: true });
  await step(STILL);
  await shot('again-clean');
  await same('whole', 'again-clean', SAME);
}

/** With one cylinder dead. What turns is where it was, what swings has only just begun to. */
async function running({ gan, step, send, shot, same }) {
  await gan('cam', 'belt');
  await send({ cause: 'plug_fouled', seed: 3, rpm: 850, hot: true });
  await step(2);
  await shot('running');
  await send({ save: true, back: true });
  await shot('running-loaded');
  await same('running', 'running-loaded', 60);
}
