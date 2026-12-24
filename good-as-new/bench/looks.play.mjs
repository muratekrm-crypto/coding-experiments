/**
 * The pictures by which the people one talks to are judged: eight feelings of each on a sheet, each of them by day
 * and in the evening light of the bulb, and all three beside the car, then what they carry, wet and at the end of a day. `WHO=hayri,fikret` and `ONLY=faces|lights|together|things` do less.
 *   node tools/play.mjs bench/looks.play.mjs --out shots/looks
 */
import { join } from 'node:path';
import { contactSheet } from '../tools/lib/sheet.mjs';

export const options = { page: 'bench/puppets.html', query: 'set=corner', size: '640x720' };

const WHO = (process.env.WHO ?? 'sabri,hayri,fikret').split(',');
const ONLY = process.env.ONLY?.split(',');
const FEELINGS = ['calm', 'listening', 'trusting', 'seeing', 'doubting', 'hurt', 'furious', 'amused'];

const at = process.argv.indexOf('--out');
const OUT = at < 0 ? join('shots', 'looks') : process.argv[at + 1];

export default async ({ gan, run, page, state, shot, log }) => {
  let size = [640, 720];
  const picture = async (name) => {
    await shot(name);
    return { file: join(OUT, `${name}.png`), label: name };
  };
  const sheet = async (taken, name, columns) => {
    await contactSheet(taken, { out: join(OUT, `${name}.png`), size, columns });
    log(join(OUT, `${name}.png`));
  };
  const send = async (wish) => {
    await gan('send', wish);
    await run('await gan.ready');
  };
  const wants = (what) => ONLY === undefined || ONLY.includes(what);

  // By day beside the door, in the evening under the bulb with the street behind him.
  const places = {
    noon: { cams: { portrait: 'portrait', shop: 'shop', across: 'across' } },
    evening: { at: [1.25, 1.7], yaw: 0, cams: { portrait: (tall) => ({ p: [0.95, tall - 0.1, 0.62], t: [1.25, tall - 0.18, 1.65], fov: 32 }), shop: () => ({ p: [0.75, 1.55, -1.2], t: [1.3, 0.95, 1.7], fov: 42 }), across: () => ({ p: [2.0, 1.55, -3.4], t: [1.1, 1.0, 1.7], fov: 40 }) } },
  };
  for (const who of WHO) {
    if (wants('faces')) {
      await send({ row: [who], look: 'camera' });
      await gan('light', 'noon');
      await gan('cam', 'portrait');
      const taken = [];
      for (const feel of FEELINGS) {
        await send({ feel, look: 'camera', pass: 2.5 });
        await gan('cam', 'portrait');
        taken.push(await picture(`${who}-${feel}`));
      }
      await sheet(taken, `faces-${who}`, 4);
    }
  }
  size = [960, 540];
  await page.setViewportSize({ width: 960, height: 540 });
  if (wants('lights')) {
    const taken = [];
    for (const who of WHO) {
      for (const [light, { cams, at, yaw }] of Object.entries(places)) {
        await send({ row: [who], look: 'camera', pass: 1 });
        if (at !== undefined) await send({ at, yaw });
        await gan('light', light);
        const { tall } = (await state()).people[0];
        for (const [cam, where] of Object.entries(cams)) {
          await gan('cam', typeof where === 'string' ? where : where(tall));
          await send({ look: 'camera', pass: 1.5 });
          taken.push(await picture(`${who}-${light}-${cam}`));
        }
      }
    }
    await sheet(taken, 'lights', 3);
  }
  if (wants('together')) {
    const taken = [];
    await send({ row: WHO, gap: 0.62, look: 'camera', pass: 1 });
    for (const light of ['morning', 'noon']) {
      await gan('light', light);
      for (const cam of ['talk', 'shop']) {
        await gan('cam', cam);
        taken.push(await picture(`together-${light}-${cam}`));
      }
    }
    await sheet(taken, 'together', 2);
  }
  if (wants('things')) {
    // Two of everybody: how he comes in, and what else he can have with him.
    const full = ({ x = 0.62, near = 2.1, up = 1.25 } = {}) => ({ p: [x - 0.9, up, 3.3 + near], t: [x, 0.92, 3.3], fov: 42 });
    const hands = { p: [0.12, 1.42, 4.35], t: [0.62, 1.2, 3.3], fov: 40 };
    const taken = [];
    for (const [name, row, wish, cam] of [
      ['hat-worn-wet', 'hayri+hat.worn+notebook', { pose: 'behind', grime: { wet: 1 } }, full()],
      ['notebook', 'hayri+notebook.held+pencil.held', { pose: 'notes' }, hands],
      ['hat-held', 'hayri+hat.held+notebook', {}, hands],
      ['tea', 'sabri+tea', { pose: 'tea' }, hands],
      ['after-a-day', 'sabri+chalk', { grime: { oil: 0.55, dust: 0.5 } }, full()],
      ['chalk-held', 'sabri+chalk.held', { pose: 'point' }, full()],
      ['jacket', 'fikret+jacket', {}, full()],
      ['leaning', 'fikret', { pose: 'lean' }, full()],
      ['fikret-wet', 'fikret', { grime: { wet: 1, dust: 0.3 } }, full()],
    ]) {
      await send({ row: [row], look: 'camera', ...wish });
      await gan('light', 'noon');
      await gan('cam', cam);
      await send({ look: 'camera', pass: 2 });
      taken.push(await picture(name));
    }
    await sheet(taken, 'things', 3);
  }
};
