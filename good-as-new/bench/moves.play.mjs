/**
 * Strips of what people do, one picture a pose or fewer, a sheet for each.
 *
 *   node tools/play.mjs bench/moves.play.mjs --query "set=car&show=key"      owners turn their own key and hear what comes
 *   …"set=car&show=gets_in"    through the door, and shut it
 *   …"set=car&show=wing"       beside the open engine            …"show=walks"     the way they feel, as shadows
 *   …"show=habits"             what they do while they wait      …"set=car&show=noises"    a car with the whole body
 *   …"show=talks"              talking, listening, no            …"show=signs"     one hand, for somebody who can't hear
 *   …"show=basics"             sit, take, pay, drink             …"set=shop&show=shop"  in the shop, round things and each other
 *   … --size 200x240 "show=all" and "set=car&show=all_car"   every clip from its beginning to its end, eight to a sheet
 *   …"show=guess&blind=1"     twelve for somebody who has read nothing; the tyre needs a car: "set=car&show=guess&blind=1&only=tyre"
 *   …"show=second&blind=1&into=blind-2"     what was read wrong the first time, in a folder of its own: "&only=sits,stands" with set=studio, "&only=car" with set=car
 *   …&only=hayri               those with this, or this,that, in their name     …&blind=1         numbers instead of names, and the key in guess-key.txt
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { contactSheet } from '../tools/lib/sheet.mjs';

export const options = { page: 'bench/moves.html', size: '400x460' };
/** Where `shot` puts them. */
const SHOTS = 'shots/moves';
const THREE = ['hayri', 'fikret', 'sabri'];

/** One strip: who, from where, what is sent first, seconds until the first picture, pictures, poses from one to the next. */
const strip = (name, cam, send, { from = 0, n = 16, every = 3 } = {}) => ({ name, cam, send, from, n, every });
/** So many pictures from its beginning to its end, however long that is. */
const whole = (name, cam, send, n = 10) => ({ ...strip(name, cam, send, { n }), all: true });
const alone = (who, more) => [{ cast: [who] }, { pass: 1.5 }, more];
/** On a stool. */
const seated = (who, clip) => [{ cast: [who] }, { sit: 'stool' }, { pass: 1.5 }, { do: clip }];
const wing = (who, clip, x = -1.4) => [{ cast: [who] }, { at: [x, 0, -1.2], yaw: -80, bonnet: 1 }, { pass: 1 }, { do: clip }];
/**
 * Doing the noise of a car that stands behind him, as whoever plays sees it: chest up, from a metre
 * and forty, at the height of a standing person's eyes.
 */
const noisy = (who, kind, every) => strip(`car: ${who} ${kind}`, { p: [-2.75, 1.6, -1], t: [-1.35, who === 'hayri' ? 1.34 : 1.3, -1.35], fov: 40 },
  [{ cast: [who], bonnet: 0, door: 0, window: 0 }, { at: [-1.35, 0, -1.35], yaw: 90 }, { pass: 1.5 }, kind === 'starter' ? { do: { clip: 'noise', how: kind } } : { noise: { kind, ...NOISES[kind] } }], { n: 12, every });
/** What an owner has heard of each. Whatever growls or hums does it too fast to be counted, and what drops only does so once. */
const NOISES = { tick: {}, knock: {}, squeal: {}, growl: { rate: 14 }, hiss: {}, hum: { rate: 14 }, whine: { rate: 14 }, clunk: { rhythm: 'once' }, rattle: { rate: 9 }, scrape: {}, pop: {}, miss: { rhythm: 'gap' }, starter: {} };
const beside = { p: [-6, 1.6, 0], t: [0, 0.85, 0], fov: 17 };

const SAID = 'It was perfectly all right on the hill. Then this morning it began, all by itself.';

/** Every clip that needs nothing but a floor, by somebody whom it suits. */
const ON_THE_FLOOR = {
  hayri: ['turns', 'hat_brim', 'hat_dust', 'notebook', 'laces', 'compares', 'bow_tie', 'heels', 'map', 'pays', 'takes', 'nods', 'startled', 'straightens', 'crouches', 'receives', 'nose', 'peers', 'listens', 'gets_up'],
  fikret: ['seeds', 'chain', 'no_watch', 'two_arms', 'stretches', 'greets', 'hair', 'drums', 'shrugs', 'points', 'steps_back', 'puts', 'in_rain', 'kicks', 'shakes', 'lets_pass', 'sighs', 'drinks', 'sits', 'hears'],
  sabri: ['tea_watched', 'works_along', 'moustache', 'chalk', 'fingers', 'nods_off', 'nearer', 'rubs_hands', 'neck', 'wipes', 'hands_over', 'minds', 'signs', 'talks', 'watch'],
};
const SEATED = ['tea_watched', 'works_along', 'moustache', 'chalk', 'fingers', 'nods_off', 'nearer', 'gets_up'];
/** Whoever stands at the left wing, in a picture that is higher than wide. */
const BY_THE_WING = { p: [-3.4, 1.55, -4.2], t: [-1.15, 0.95, -1.1], fov: 34 };
const AT_THE_CAR = [
  ['hayri', 'spot', BY_THE_WING, wing('hayri', 'spot', -1.7)], ['fikret', 'tyre', BY_THE_WING, wing('fikret', 'tyre', -1.7)], ['fikret', 'leans', BY_THE_WING, wing('fikret', { clip: 'leans', much: 5 }, -1.7)],
  ['sabri', 'palm', BY_THE_WING, wing('sabri', 'palm', -1.7)], ['sabri', 'looks_into', BY_THE_WING, wing('sabri', 'looks_into')], ['sabri', 'minds', BY_THE_WING, wing('sabri', 'minds')],
  ['fikret', 'pushes', { p: [-3.6, 1.5, 4.6], t: [-0.1, 0.85, 2.3], fov: 34 }, [{ cast: ['fikret'], bonnet: 0 }, { at: [0, 0, 3], yaw: 0 }, { pass: 1 }, { do: 'pushes' }]],
  ...THREE.flatMap((who) => ['gets_in', 'gets_out'].map((clip) => [who, clip, 'door', [{ cast: [who], door: clip === 'gets_out' ? 1 : 0, window: 0, bonnet: 0 }, clip === 'gets_out' ? { sit: 'car.seat' } : { at: [-1.6, 0, 1.4], yaw: 0 }, { do: clip }]])),
];

const SHOWS = {
  all: Object.entries(ON_THE_FLOOR).flatMap(([who, clips]) => clips.map((clip) =>
    whole(`${who} ${clip}`, 'one', SEATED.includes(clip) ? seated(who, clip) : alone(who, clip === 'talks' ? { say: SAID, mood: 'plain' } : { do: clip === 'sits' ? { clip, at: 'stool' } : clip })))),
  all_car: AT_THE_CAR.map(([who, clip, cam, send]) => whole(`${who} ${clip}`, cam, send)),
  // Hayri needs twenty-three seconds until he asks whether he may, Fikret eight until he has turned it.
  key: [['hayri', 24], ['fikret', 8]].flatMap(([who, from]) => [['quiet', 10], ['chirps', 6], ['screams', 8]].map(([noise, every]) =>
    strip(`${who} ${noise}`, who === 'fikret' ? 'over_door' : 'listens', [{ cast: [who], door: 0, window: 0 }, { at: [-1.6, 0, 1.4], yaw: 0, ears: { noise } }, { do: 'tries' }], { from, n: 24, every }))),
  gets_in: ['hayri', 'fikret', 'stranger:4'].map((who) => strip(`${who} gets in`, 'door', [{ cast: [who], door: 0, window: 0 }, { at: [-1.6, 0, 1.4], yaw: 0 }, { do: 'gets_in' }], { from: 1.5, n: 24, every: 9 })),
  wing: [
    strip('fikret leans', 'engine', wing('fikret', 'leans', -1.7)), strip('hayri spot', 'engine', wing('hayri', 'spot', -1.7), { every: 6 }), strip('sabri palm', 'engine', wing('sabri', 'palm', -1.7), { every: 6 }),
    strip('sabri minds', 'engine', wing('sabri', 'minds'), { every: 8 }), strip('fikret looks into', 'engine', wing('fikret', 'looks_into'), { every: 4 }), strip('fikret tyre', 'engine', wing('fikret', 'tyre', -1.7), { every: 6 }),
  ],
  habits: Object.entries({
    hayri: ['hat_brim', 'hat_dust', 'notebook', 'laces', 'compares', 'bow_tie', 'heels', 'map'],
    fikret: ['seeds', 'chain', 'no_watch', 'two_arms', 'stretches', 'greets', 'hair', 'drums'],
    sabri: ['tea_watched', 'works_along', 'moustache', 'chalk', 'fingers', 'nods_off'],
  }).flatMap(([who, clips]) => clips.map((clip) => strip(`${who} ${clip}`, 'one', who === 'sabri' ? [{ cast: [who] }, { sit: 'stool' }, { pass: 1.5 }, { do: clip }] : alone(who, { do: clip }), { every: clip === 'tea_watched' ? 9 : 4 }))),
  noises: [...THREE, 'stranger:4'].flatMap((who) => Object.keys(NOISES).map((kind) => noisy(who, kind, who === 'fikret' ? 5 : 3))),
  talks: ['hayri', 'fikret', 'stranger:4'].flatMap((who) => [
    strip(`${who} talks`, 'bust', alone(who, { say: SAID, mood: 'plain' })),
    ...['listens', 'shakes', 'shrugs'].map((clip) => strip(`${who} ${clip}`, 'bust', alone(who, { do: clip }))),
  ]),
  signs: ['key', 'off', 'shut', 'nearly', 'not', 'ear', 'two', 'come', 'wait', 'money'].map((how) => strip(`sabri ${how}`, 'front', alone('sabri', { do: { clip: 'signs', how } }), { n: 12 })),
  basics: ['sits', 'steps_back', 'crouches', 'takes', 'hands_over', 'drinks', 'pays', 'in_rain'].flatMap((clip) => THREE.map((who) =>
    strip(`${who} ${clip}`, 'one', alone(who, { do: clip === 'sits' ? { clip, at: 'stool' } : clip }), { every: 4, n: 12 }))),
  walks: THREE.flatMap((who) => ['calm', 'furious', 'hurt', 'amused'].map((feel) =>
    strip(`${who} ${feel}`, beside, [{ cast: [who], black: true }, { at: [0, 0, 1.9], yaw: 0, feel }, { pass: 1 }, { goes: [[0, 0, -4]] }], { from: 1, n: 16, every: 2 }))),
  // Twelve for somebody who has read nothing: what does he do, and how does he feel?
  guess: [
    whole('fikret tyre', BY_THE_WING, wing('fikret', 'tyre', -1.7), 12),
    whole('sabri works_along', 'one', seated('sabri', 'works_along'), 12),
    strip('hayri hurt', { ...beside, fov: 25 }, [{ cast: ['hayri'] }, { at: [0, 0, 1.4], yaw: 0, feel: 'hurt' }, { pass: 1 }, { goes: [[0, 0, -4]] }], { from: 2, n: 12, every: 3 }),
    whole('fikret no_watch', 'one', alone('fikret', { do: 'no_watch' }), 12),
    strip('hayri hat_brim', 'one', alone('hayri', { do: 'hat_brim' }), { n: 12, every: 6 }),
    strip('stranger:4 in_rain', 'one', alone('stranger:4', { do: 'in_rain' }), { n: 12, every: 5 }),
    whole('sabri nods_off', 'one', seated('sabri', 'nods_off'), 12),
    whole('hayri map', 'one', alone('hayri', { do: 'map' }), 12),
    whole('fikret seeds', 'one', alone('fikret', { do: 'seeds' }), 12),
    whole('hayri notebook', 'one', alone('hayri', { do: 'notebook' }), 12),
    strip('fikret squeal', 'one', alone('fikret', { noise: { kind: 'squeal' } }), { n: 12, every: 4 }),
    whole('sabri tea_watched', 'one', seated('sabri', 'tea_watched'), 12),
  ],
  second: [
    noisy('fikret', 'squeal', 7),
    noisy('sabri', 'knock', 4),
    whole('sits: sabri nods_off', 'one', seated('sabri', 'nods_off'), 12),
    noisy('hayri', 'growl', 3),
    whole('car: fikret tyre', BY_THE_WING, wing('fikret', 'tyre', -1.7), 12),
    noisy('hayri', 'starter', 4),
    noisy('sabri', 'rattle', 5),
    whole('stands: fikret no_watch', 'one', alone('fikret', { do: 'no_watch' }), 12),
    noisy('hayri', 'squeal', 3),
    noisy('stranger:9', 'growl', 5),
    strip('stands: stranger:4 in_rain', 'one', alone('stranger:4', { do: 'in_rain' }), { n: 12, every: 7 }),
    noisy('fikret', 'knock', 7),
    whole('sits: sabri tea_watched', 'one', seated('sabri', 'tea_watched'), 12),
    noisy('fikret', 'starter', 4),
    noisy('stranger:2', 'rattle', 5),
  ],
  shop: [
    strip('two meet', { p: [-2.3, 1.7, -3.4], t: [-1.4, 0.9, 0.4], fov: 52 }, [{ cast: ['hayri', 'fikret'] }, { who: 'hayri', at: [-1.4, 0, 3], yaw: 0, do: { clip: 'goes', at: [-1.4, 0, -2.6] } },
      { who: 'fikret', at: [-1.4, 0, -2.6], yaw: 180, do: { clip: 'goes', at: [-1.4, 0, 3] } }], { from: 2, n: 24, every: 7 }),
    strip('sabri wall', 'stool', [{ cast: ['sabri'] }, { sit: 'stool', waits: true }, { pass: 3 }, { notice: 'compressor' }], { every: 5 }),
    strip('hayri calendar', 'office', [{ cast: ['hayri'] }, { at: [1, 0, -5], yaw: 0 }, { pass: 1 }, { do: 'calendar' }], { every: 12 }),
  ],
};

/** How many poses until he has done with it, to a fifth; nobody holds on to anything for longer than forty seconds here. */
async function lasts({ gan, state }) {
  let poses = 0;
  while (poses < 480) {
    const more = Math.max(6, Math.round(poses / 5));
    await gan('send', { pass: more / 12 });
    poses += more;
    if ((await state()).people.every(({ doing }) => doing.length === 0)) return poses;
  }
  return 480;
}

export default async (tools) => {
  const { gan, step, shot, page, log } = tools;
  const query = new URL(page.url()).searchParams;
  const show = query.get('show') ?? 'key';
  if (SHOWS[show] === undefined) throw new Error(`There is no show "${show}", only ${Object.keys(SHOWS).join(', ')}`);
  const blind = query.get('blind') === '1';
  const size = tools.options.size;
  const only = (query.get('only') ?? '').split(',');
  const into = query.get('into') ?? '';
  const OUT = join(SHOTS, into);
  // A strip keeps its number, whether the others are drawn or not.
  const strips = SHOWS[show].map((one, i) => ({ ...one, number: String(i + 1).padStart(2, '0') })).filter(({ name }) => only.some((part) => name.includes(part)));
  mkdirSync(OUT, { recursive: true });
  // Every clip there is: small, and eight of them on a sheet.
  const many = show.startsWith('all');
  const together = [];
  for (const [i, { name, number, cam, send, from, n, every: often, all = false }] of strips.entries()) {
    const file = blind ? `guess-${number}` : `${show}-${name.replaceAll(/[ :]/g, '-')}`;
    await gan('cam', cam);
    const begin = async () => { for (const wish of send) await gan('send', wish); };
    await begin();
    let every = often;
    if (all) {
      every = Math.max(1, Math.round((await lasts(tools)) / n));
      await begin();
    }
    if (from > 0) await step(from);
    const pictures = [];
    for (let k = 0; k < n; k++) {
      // In between nobody looks, unless somebody has to be heard: his voice only goes on in a frame.
      const poses = k === 0 ? 1 : every;
      if (all && poses > 1) await gan('send', { pass: (poses - 1) / 12 });
      await step(all ? 1 / 12 : poses / 12);
      await shot(`${into === '' ? '' : `${into}/`}parts/${file}-${String(k).padStart(2, '0')}`);
      pictures.push({ file: join(OUT, `parts/${file}-${String(k).padStart(2, '0')}.png`), label: blind ? '' : `${name}  ${(from + (1 + k * every) / 12).toFixed(1)} s` });
    }
    if (many) together.push(...pictures);
    else await contactSheet(pictures, { out: join(OUT, `${file}.png`), size, columns: Math.ceil(n / 2) });
    if (many && (together.length === n * 8 || i === strips.length - 1)) {
      const sheet = `${show}${only[0] === '' ? '' : '-some'}-${String(Math.floor(i / 8) + 1)}.png`;
      await contactSheet(together.splice(0), { out: join(OUT, sheet), size, columns: n });
      log(sheet);
    } else if (!many) log(`${file}.png`);
  }
  if (blind) writeFileSync(join(OUT, 'guess-key.txt'), SHOWS[show].map(({ name }, i) => `${i + 1}  ${name}\n`).join(''));
};
