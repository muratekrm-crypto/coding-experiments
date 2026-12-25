/**
 * Patching by hand, with a real mouse: each act is one material on one place, done once with care and once in a
 * hurry, photographed close up, and compared by what the rules were told.
 *   node tools/play.mjs tools/plays/patch.mjs --out shots/patch
 *   node tools/play.mjs tools/plays/patch.mjs --query only=tape,wire          those with the word in them
 *   node tools/play.mjs tools/plays/patch.mjs --query steps\&only=tape        with pictures of how it is done
 *   node tools/play.mjs tools/plays/patch.mjs --query only=save               saved in the middle of it, and gone on with
 *   node tools/play.mjs tools/plays/patch.mjs --query only=ages               the same patch at 10, 70 and 100 % of its life
 *   node tools/play.mjs tools/plays/patch.mjs --query only=ends               how six of them give up, from picture to picture
 *
 * And in the shop itself: somebody stands before a car with a split hose, looks round, walks to whatever comes to
 * their mind, takes it along and puts it on. Closed and opened again at the end, it is still there.
 *   node tools/play.mjs tools/plays/patch.mjs --page index.html --query 'scene=shop&visit=hose_split&who=hayri&up&do=tube,wire'
 *   (do=gum;card is two visits, one after the other)
 */
import { begin, legs } from './shop/walker.mjs';

export const options = { page: 'bench/patch.html', size: '1280x720', scale: '0.6' };

const TAU = Math.PI * 2;

/** `does` gets hands (below) and whether somebody takes their time. */
export const ACTS = [
  { name: 'tape-hose', with: 'tape', cause: 'hose_split', slot: 'hose_top', does: (h, neat) => (neat ? h.rounds(5, { along: 80, wide: 85, seconds: 5.5 }) : h.rounds(2.5, { along: 100, wide: 42, seconds: 1.3, shakes: 0.2 })) },
  { name: 'tube-hose', with: 'tube', cause: 'hose_split', slot: 'hose_top', does: (h, neat) => (neat ? h.rounds(4, { along: 70, wide: 95, seconds: 5 }) : h.rounds(1.8, { along: 120, wide: 34, seconds: 1 })) },
  {
    name: 'wire-hose', with: 'wire', cause: 'hose_split', slot: 'hose_top', does: async (h, neat) => {
      await h.rounds(neat ? 2.2 : 1.2, { wide: 70, seconds: neat ? 2.4 : 0.8 });
      await h.lets(0.35);
      await h.rounds(neat ? 2.9 : 0.7, { wide: 45, seconds: neat ? 2.5 : 0.5 });
    },
  },
  { name: 'gum-hose', with: 'gum', cause: 'hose_split', slot: 'hose_top', waits: 3, does: (h, neat) => h.rubs(neat ? 3.2 : 0.7, { wide: 26, high: 9 }) },
  { name: 'putty-manifold', with: 'putty', cause: 'manifold_leak', slot: 'downpipe', at: 'bay_front', does: (h, neat) => h.rubs(neat ? 4 : 0.8, { wide: 26, high: 14 }) },
  { name: 'card-housing', with: 'card', cause: 'none', slot: 'thermostat_housing', does: (h, neat) => h.rubs(neat ? 4.5 : 1.3, { wide: 28, high: 22 }) },
  { name: 'foil-lead', with: 'foil', cause: 'none', slot: 'lead_1', does: (h, neat) => (neat ? h.rounds(4, { along: 40, wide: 60, seconds: 4 }) : h.rounds(1.7, { along: 80, wide: 26, seconds: 0.9 })) },
  {
    name: 'tights-belt', with: 'tights', cause: 'none', off: 'belt', slot: 'belt', from: [0.42, 0.08], does: async (h, neat) => {
      await h.rounds(1.4, { wide: 90, seconds: 2.4 });
      await h.lets(0.35);
      await h.pulls(neat ? 330 : 60, neat ? 0.8 : 0.3);
    },
  },
  {
    name: 'tin-hose', with: 'tin', cause: 'hose_split', slot: 'hose_top', does: async (h, neat) => {
      await h.rubs(2.6, { wide: 40, high: 30 });
      await h.lets(0.2);
      if (!neat) return;
      await h.rounds(2.6, { wide: 28, seconds: 2 });
      for (let i = 0; i < 8; i++) await h.taps([(i % 4) * 14 - 21, i < 4 ? -7 : 7]);
    },
  },
];

const ENDS = [['tape', 'heat'], ['tube', 'pressure'], ['gum', 'heat'], ['wire', 'shaking'], ['soap', 'water'], ['card', 'pressure']];

export default async (play) => {
  const { gan, page: page_, moveTo, press, release, step, state, shot, strip, expect, log, options: { page = '', query = '' } } = play;
  const asked = new URLSearchParams(query);
  const only = asked.get('only')?.split(',') ?? null;
  const wanted = (name) => (only === null ? !['save', 'ages', 'ends'].includes(name) : only.some((word) => name.includes(word)));

  const goes = async (name) => {
    for (const seconds of [0.35, 0.1, 0.08]) {
      const at = await gan('hit', name);
      expect(at !== null, `one sees ${name}`);
      await moveTo([at.x, at.y], seconds);
    }
    return gan('hit', name);
  };
  const takes = async (stuff) => {
    await goes(`on:${stuff}`);
    await press('left');
    await step(0.05);
    await release('left');
    await step(0.6);
    const now = await state();
    const tool = now.tool ?? now.hands?.tool;
    expect(tool === `patch:${stuff}`, `${stuff} is in the hand, not ${tool}`);
  };
  /** Hands on one place. */
  const at = (place, pictures = null) => {
    let n = 0;
    const see = async (t) => {
      if (pictures !== null && t >= n) {
        n += 0.5;
        await shot(`${pictures}-${String(Math.round(n * 2)).padStart(2, '0')}`);
      }
    };
    return {
      rounds: async (turns, { along = 0, wide = 70, seconds = turns, shakes = 0 } = {}) => {
        const { x, y } = await goes(place);
        await press('left');
        await step(0.04);
        const n_ = Math.round(seconds * 30);
        for (let i = 1; i <= n_; i++) {
          const [t, a] = [i / n_, (i / n_) * turns * TAU];
          const r = wide * Math.min(1, a / 1.5) * (1 + shakes * Math.sin(i * 1.4));
          await moveTo([x + along * (t - 0.5) + r * Math.cos(a), y + r * Math.sin(a)], 1 / 30);
          await see((i / n_) * turns);
        }
      },
      rubs: async (seconds, { wide = 26, high = 10 } = {}) => {
        const { x, y } = await goes(place);
        await press('left');
        for (let i = 1; i <= seconds * 30; i++) {
          await moveTo([x + wide * Math.sin((i / 30 / 0.45) * TAU), y + high * Math.sin(i / 5.7)], 1 / 30);
          await see(i / 30);
        }
      },
      pulls: async (far, seconds) => {
        const { x, y } = await goes(place);
        await press('left');
        await moveTo([x + far * 0.94, y - far * 0.34], seconds);
        await see(9);
      },
      taps: async ([right, down]) => {
        const { x, y } = await gan('hit', place);
        await moveTo([x + right, y + down], 0.08);
        await press('left');
        await step(0.05);
        await release('left');
        await step(0.1);
      },
      lets: async (seconds) => {
        await release('left');
        await step(seconds);
      },
    };
  };
  /** Close enough to see how it was done, from where one leans in. The hands are put away first: they'd be in the way. */
  const closeUp = async (slot, name, [high, before] = [0.22, 0.22]) => {
    const { places, tool } = await state();
    if (tool !== null) {
      await goes(`on:${tool.replace('patch:', '')}`);
      await press('left');
      await release('left');
      await step(0.8);
    }
    const { width, height } = page_.viewportSize();
    await moveTo([width * 0.6, height * 0.96], 0.2);
    await step(1.2);
    const [x, y, z] = places[slot].at;
    await gan('cam', { p: [x + 0.06, y + high, z - before], t: [x, y - 0.005, z], fov: 38 });
    await shot(name);
  };

  if (page.startsWith('index')) {
    await inTheShop(play, asked, { goes, takes, at });
    return;
  }

  for (const act of ACTS) {
    if (!wanted(act.name)) continue;
    const cares = [];
    for (const neat of [true, false]) {
      const name = `${act.name}-${neat ? 'neat' : 'hurried'}`;
      await gan('send', { go: act.at ?? 'bay_front', car: new URLSearchParams({ ...(act.cause !== 'none' && { cause: act.cause }), ...(act.off !== undefined && { off: act.off }) }).toString(), lay: act.with });
      await step(1.2);
      await takes(act.with);
      await step(act.waits ?? 0);
      const place = act.cause === 'hose_split' ? `hurt:${act.slot}` : `patch:${act.slot}`;
      const hands = at(place, asked.has('steps') && neat ? name : null);
      await act.does(hands, neat);
      await shot(`${name}-hands`);
      await hands.lets(5);
      const { patches } = await state();
      const patch = patches[act.slot];
      // Whoever is in too much of a hurry has it on the floor, and that is an answer, too.
      expect(patch?.material === act.with || (!neat && patch == null), `${name}: ${act.with} is on it, ${JSON.stringify((await state()).notes.slice(-3))}`);
      cares.push(patch?.care ?? 0);
      log(name, patch?.care.toFixed(2) ?? 'fell off', patch?.place);
      await closeUp(act.slot, name, act.from);
    }
    expect(cares[0] > cares[1] + 0.12, `${act.name}: care shows, ${cares.map((care) => care.toFixed(2)).join(' and ')}`);
  }

  if (wanted('save')) {
    await gan('send', { go: 'bay_front', car: 'cause=hose_split', lay: 'tape' });
    await step(1.2);
    await takes('tape');
    const hands = at('hurt:hose_top');
    await hands.rounds(2.5, { wide: 80, along: 40, seconds: 2.5 });
    await shot('save-before');
    const before = (await state()).patching.work.marks.length;
    await gan('send', { save: true });
    await hands.lets(0.1);
    await gan('send', { back: true });
    await step(1);
    const now = await state();
    expect(now.tool === null && now.begun.hose_top?.marks.length === before, `it hangs there half done: ${before} and ${now.begun.hose_top?.marks.length}`);
    await shot('save-after');
    await gan('send', { lay: 'tape' });
    await step(0.2);
    await takes('tape');
    await hands.rounds(2.5, { wide: 80, along: 40, seconds: 2.5 });
    await shot('save-goes-on');
    await hands.lets(3);
    const { patches, works } = await state();
    expect(patches.hose_top?.material === 'tape' && works.hose_top.marks.length > before + 40, 'one goes on where one was');
    await closeUp('hose_top', 'save-done');
  }

  for (const [stuff, by] of ENDS) {
    if (!wanted('ages')) break;
    for (const life of [0.9, 0.3, 0]) {
      await gan('send', { go: 'bay_front', car: `cause=hose_split&patch=hose_top:${stuff}:0.8&life=${life}&by=${by}` });
      await step(0.4);
      await closeUp('hose_top', `ages-${stuff}-${Math.round((1 - life) * 100)}`);
    }
  }

  for (const [stuff, by] of ENDS) {
    if (!wanted('ends')) break;
    await gan('send', { go: 'bay_front', car: `cause=hose_split&patch=hose_top:${stuff}:0.8&life=0.02&by=${by}` });
    await step(0.4);
    await closeUp('hose_top', `ends-${stuff}-0`);
    await gan('send', { age: ['hose_top', 0, by], fails: ['hose_top', by] });
    await strip(`ends-${stuff}`, 5, { heat: 1.1, pressure: 0.09, water: 0.8, shaking: 0.12 }[by]);
  }
};

/** Where one stands to reach it, and how one walks there from the nose of the car. */
const FETCHES = {
  tube: [[1.7, -3.1], [1.7, -1.25], [1.7, 1.5]],
  gum: [[1.7, -3.1], [1.7, -1.25], [1.6, 0.3]],
  wire: [[1.7, -3.1], [1.7, -2.6]],
  tape: [[1.7, -3.1], [1.7, -2.2]],
  card: [[-0.6, -4.5], [-1.35, -4.6]],
};
/** Where it lies, and how far down one looks. */
const LOOKS = { tube: [[2.44, 1.94], -0.7], gum: [[2.6, 0.76], -0.9], wire: [[2.36, -2.5], -0.7], tape: [[2.4, -1.98], -0.7], card: [[-2.31, -4.24], -0.75] };
const HOSE = 'hurt:hose_top';
/** As somebody does it who has done it before. */
const DOES = {
  tube: (h) => h.rounds(4, { along: 70, wide: 95, seconds: 5 }),
  tape: (h) => h.rounds(5, { along: 80, wide: 85, seconds: 5.5 }),
  wire: async (h) => {
    await h.rounds(2.2, { wide: 70, seconds: 2.4 });
    await h.lets(0.35);
    await h.rounds(2.9, { wide: 45, seconds: 2.5 });
  },
  gum: (h) => h.rubs(3.2, { wide: 26, high: 9 }),
  card: (h) => h.rubs(4, { wide: 28, high: 22 }),
};

async function inTheShop(play, asked, { goes, takes, at }) {
  const { page, state, step, click, log, reload } = play;
  // Half an hour in the queue is long: whatever goes wrong is told at the end, and the rest is looked at all the same.
  const wrong = [];
  const expect = (ok, what) => {
    if (ok) return;
    wrong.push(what);
    log('WRONG', what);
  };
  const { face, follow } = legs({ ...play, expect });
  let visit = '';
  const shot = (name) => play.shot(`${visit}-${name}`);
  const until = async (what, is, most = 6) => {
    for (let t = 0; t < most && !is(await state()); t += 0.1) await step(0.1);
    const now = await state();
    expect(is(now), `${what}: ${JSON.stringify(now)}`);
  };
  const leansIn = async (name) => {
    await click('engine');
    await until('one leans in', ({ dock, hands }) => dock === 'bay_front' && hands.here);
    await step(1);
    await shot(name);
  };
  /** What the game has written down about the hose: what it is, what ties it, and how well it is done. */
  const written = () => page.evaluate(() => {
    window.dispatchEvent(new Event('pagehide'));
    const all = Object.keys(localStorage).map((key) => localStorage.getItem(key)).join('').replaceAll('\\', '');
    return /"material":"(\w+)","place":"tube","tie":(?:null|\{"material":"(\w+)"[^}]*\}),"care":([\d.]+)/.exec(all)?.slice(1) ?? null;
  });

  /** From looking round to letting go of the finished patch. */
  const patches = async (stuffs) => {
    await leansIn('1-hose');
    await play.key('KeyS');
    await until('one stands there again', ({ dock }) => dock === null);
    for (const [i, turn] of [-1.2, -1.9, -2.6, 0.6, 1.5].entries()) {
      await face(turn, -0.12);
      await shot(`2-looks-round-${i + 1}`);
    }
    for (const stuff of stuffs) {
      await follow(FETCHES[stuff]);
      const { at: { x, z } } = await state();
      const [there, down] = LOOKS[stuff];
      await face(Math.atan2(x - there[0], z - there[1]), down);
      await goes(`take_${stuff}`);
      await until(`${stuff} can be reached`, ({ under }) => under === `take_${stuff}`, 0.5);
      await shot(`3-${stuff}-lies-there`);
      await click();
      expect((await state()).dock === `takes ${stuff}`, `one bends down to it, ${JSON.stringify((await state()).dock)}`);
      for (const [i, wait] of [0.2, 0.3, 0.2].entries()) {
        await step(wait);
        await shot(`3-${stuff}-taken-${i + 1}`);
      }
      await until('one stands there again', ({ dock }) => dock === null);
      await step(0.6);
      await follow([...[...FETCHES[stuff]].reverse(), [0.1, -3.1]]);
      await face(Math.PI, -0.35);
    }
    await leansIn('4-on-the-cloth');
    for (const stuff of stuffs) {
      await takes(stuff);
      await shot(`5-${stuff}-in-hand`);
      await step(stuff === 'gum' ? 3 : 0);
      const hands = at(HOSE, `${visit}-6-${stuff}`);
      await DOES[stuff](hands);
      await hands.lets(4);
      await shot(`7-${stuff}-done`);
    }
  };

  for (const [i, all] of (asked.get('do') ?? 'tube,wire').split(';').entries()) {
    const stuffs = all.split(',');
    visit = stuffs[0];
    if (i > 0) {
      // Back to the title, and nobody has ever been here.
      await reload();
      await page.evaluate(() => localStorage.clear());
      await reload();
    }
    await begin(play);
    await patches(stuffs);
    const now = await written();
    log(visit, 'written down', JSON.stringify(now));
    expect(now !== null && now[0] === visit && (stuffs[1] === undefined || now[1] === stuffs[1]), `on the hose is ${all}: ${JSON.stringify(now)}`);
    await page.waitForTimeout(300);
    await reload();
    await begin(play, 'Continue');
    await step(1);
    await shot('8-still-there');
  }
  play.expect(wrong.length === 0, wrong.join('\n'));
}
