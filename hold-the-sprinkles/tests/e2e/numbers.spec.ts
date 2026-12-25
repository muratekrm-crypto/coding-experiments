// No shader asks for what has no answer (D481; strict.ts says what that is and why no picture taken here would show it).
//
// The page is opened with every shader made to note such a question. First their text is read: no difference between
// pixels where one of them may have left the shader, no power but through power() and pow5() (src/render/glsl.ts), and,
// while they are read, nothing passed on `flat`: WebGL takes that from a triangle's last corner, Direct3D 11 and Metal
// from the first, and Chrome makes up for it with a geometry shader or with index lists written anew for every such draw.
// Then a shift is staged from its first minutes to the party, everything the game draws somewhere in it, and in one
// frame of each scene every draw call must come without a note. Every shader has to have been drawn by the end: a new
// kind of thing on screen needs its place in a scene here.
//
// With HTS_STRICT_OUT=<folder> the shaders that asked are written there, by their numbers.

import { mkdirSync, writeFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { ENDING_SHOW } from '../../src/content/ending.ts';
import { DRIP_SHOW, MOMENTS } from '../../src/content/moments.ts';
import { PARTY, partyMc } from '../../src/content/party.ts';
import { R_MAJOR, R_TUBE } from '../../src/sim/geom.ts';
import { BTN_GUST, BTN_POUR, BTN_USE } from '../../src/sim/state.ts';
import { expect, test } from './fixtures.ts';
import { noPainting } from './paint.ts';
import { ALL_CERTS, IN_ZONE, LAST_ONE, PLUCK, own } from './stage.ts';
import { barePowers, strayDifferences, strictShaders } from './strict.ts';

/** (`plate`: every shift staged is served as this one, content/plates.ts) */
const help = (plate: number): string => `
  const plate = ${plate};
  const USE = ${BTN_USE}, POUR = ${BTN_POUR}, GUST = ${BTN_GUST}, R = ${R_MAJOR}, r = ${R_TUBE};
  // n frames of a sixtieth of a second with these buttons held
  const hold = (n, buttons, mf = 0, turn = 0) => {
    for (let i = 0; i < n; i++) {
      const c = h.state().camera;
      h.play(1, { mf, yaw: c.yaw + turn, aimYaw: c.yaw + turn, aimPitch: c.pitch, buttons }, 1 / 60);
    }
  };
  const from = (name) => { h.fixture(name); h.plate(plate); h.overlay('none'); };
  const tool = (n) => h.command({ t: 'tool', tool: n });
  // the nearest piece in reach under the reticle
  const aim = () => {
    const t = h.nearestTarget();
    if (!t) throw new Error('nothing within reach');
    h.look(t.yaw, t.pitch);
    h.advance(0.2, 10);
  };
`;

/** What is on screen, and how it comes there; each goes on from the one before it. */
const SCENES: readonly (readonly [string, string])[] = [
  ['the first look at the Pass', ''],
  ['a find on the glaze', `h.uncoverFind(0, 'crew'); const at = h.findsView(0).lies; h.teleport(at[0] + 1.5 / R, at[1]); h.lookAt(at[0], at[1], 0.1); h.advance(1, 10);`],
  // (a kind of several models in one: a piece of it outlined, then in the air)
  ['the nuts close by', `h.newGame(7); h.plate(plate); h.overlay('none'); ${own([ALL_CERTS], { tutorial: false })} ${IN_ZONE(7)}`],
  ['one of them plucked', `hold(4, USE);`],
  ['a sprinkle plucked', `from('5min'); tool(0); aim(); hold(4, USE);`],
  ['brushed', `from('30min'); tool(1); aim(); hold(20, USE, 0, 0.01);`],
  ['poured out at the Pass', `hold(90, USE, 0.6, 0.02); h.teleport(-0.7 / R, 0.7 / r); h.lookAt(-1.6 / R, -0.5 / r, 0.55); h.advance(0.5, 10); hold(20, POUR);`],
  ['a drip from the mug on its way', `h.momentNow('mugDrip'); h.advance(1 / 60, 60); const at = h.momentsView().dripAt; h.lookAt(at[0], at[1]); h.advance(${DRIP_SHOW.detach}, 10);`],
  ['the coffee spilt', `h.advance(${MOMENTS.find((m) => m.id === 'mugDrip')!.params.landSecs - DRIP_SHOW.detach + 0.2}, 20);`],
  ['the housefly on its way in', `h.momentNow('housefly'); h.advance(0.25, 60); const f = h.momentsView().fly; h.lookAt(f.u, f.v); h.look(h.state().camera.yaw, 0); h.advance(1 / 60, 60);`],
  ['the housefly on the glaze', `for (let i = 0; i < 80 && h.momentsView().flying; i++) h.advance(0.1, 10); { const v = h.momentsView(); if (!v.drawn || v.flying) throw new Error('no housefly on the glaze'); h.teleport(v.fly.u - 0.9 / R, v.fly.v); h.lookAt(v.fly.u, v.fly.v, 0.05); }`],
  // (lying there, then in the air on its way to the pouch, a sixth of a second: the pieces that fly have a shader of their own; then the vein it sets off)
  ['popping candy close by, with the patterns on', `from('2h'); h.settings({ colourBlind: true }); tool(0); const c = h.candyPiece(0, 0, 30); h.teleport(c.u + 1.3 / R, c.v); h.lookAt(c.u, c.v); h.advance(0.5, 10);`],
  ['a popping candy plucked', `const n = h.feedback().flyers; for (let i = 0; i < 60 && h.feedback().flyers === n; i++) hold(1, USE); if (h.feedback().flyers === n) throw new Error('nothing plucked'); hold(3, 0);`],
  ['popping candy set off', `const n = h.candyView().bursts; hold(8, 0); if (h.candyView().bursts === n) throw new Error('nothing pops');`],
  // (the shift may have no inlet left to put down: the one placed last is taken up again)
  ['an inlet in the hand', `h.settings({ colourBlind: false }); if (!h.command({ t: 'pickup', kind: 'inlet', index: h.inletsAt().map((x) => x[2]).lastIndexOf(1) })) throw new Error('no placed inlet to take up'); h.teleport(7 / R, 1.5 / r); h.look(0, -0.55); h.startPlacing('inlet'); h.advance(0.3, 6); if (!h.placed().ghost) throw new Error('no inlet in the hand');`],
  // (the pipe's mouth coming up over the glaze, then nothing but pipe, then its far mouth open on where the ride goes)
  ['setting off down a tube', `from('2h'); const at = h.inletsAt(); h.teleport(at[0][0] + 1.3 / R, at[0][1] + 0.4 / r); h.look(0.4, -0.2); h.advance(0.5, 10); if (!h.command({ t: 'tube', to: at.length - 1 })) throw new Error('the ride was refused'); h.advance(0.2, 60); const v = h.rideView(); if (!v.shown || v.whole) throw new Error('not at the mouth: ' + JSON.stringify(v));`],
  ['in the pipe', `h.look(0.5, -0.1); h.advance(0.5, 60); if (!h.rideView().whole) throw new Error('not in the pipe');`],
  ['the far mouth open', `h.advance(0.75, 60); const v = h.rideView(); if (!v.shown || v.whole) throw new Error('not at the far mouth: ' + JSON.stringify(v));`],
  ['the vac at work', `from('2h'); tool(3); h.look(0.4, -0.45); hold(30, USE, 0.5);`],
  ['on the Glazier, seen from behind', `from('3h'); tool(4); h.advance(1, 10); hold(20, USE, 1);`],
  // (photo mode's camera, put past the farthest it goes, from where a step brings it back: high up, wide, looking back; down by the pieces at the frosting's edge, near and then far through the narrowest picture; and round the figure at the wheel)
  ['photo mode, as high and as wide as it goes', `h.screen('photo'); const p = h.state().player; h.photoPut({ u: p.u + 60 / R, v: p.v, h: 7.5, yaw: Math.PI, pitch: -0.4, hfov: 110 }); h.advance(1 / 60, 60); if (h.photo().away < 38) throw new Error('not far out');`],
  ['photo mode, low at the edge of the frosting', `const p = h.state().player; h.photoPut({ u: p.u, v: p.v + (p.v > 0 ? -60 : 60) / r, h: 0.25, yaw: 0.6, pitch: -0.15, hfov: 80 }); h.advance(1 / 60, 60); if (h.photo().away < 38) throw new Error('not far out');`],
  ['the same, through its narrowest picture', `h.photoPut({ hfov: 20, pitch: 0.05 }); h.advance(1 / 60, 60);`],
  ['photo mode, the figure at the wheel close by', `const p = h.state().player; h.photoPut({ u: p.u + 1.6 / R, v: p.v + 0.6 / r, h: 1.6, yaw: Math.PI + 0.35, pitch: -0.1, hfov: 60 }); h.advance(1 / 60, 60); if (!h.photo().driver) throw new Error('nobody at the wheel');`],
  ['an inlet close by', `h.screen(null); h.overlay('none'); tool(0); { const i = h.inletsAt().find((x) => x[2] === 1); h.teleport(i[0] + 1.6 / R, i[1] + 0.9 / r); h.lookAt(i[0], i[1], 0.12); h.advance(0.5, 10); }`],
  ['a fan post close by', `{ const i = h.inletsAt().find((x) => x[2] === 2); h.teleport(i[0] + 1.6 / R, i[1] + 0.9 / r); h.lookAt(i[0], i[1], 0.12); h.advance(0.5, 10); }`],
  ['a busbot close by', `{ const at = h.crew().bots[0].at; if (!at) throw new Error('no busbot'); h.teleport(at.u + 1.5 / R, at.v + 0.9 / r); h.lookAt(at.u, at.v, 0.03); h.advance(1 / 60, 60); }`],
  ['ants close by', `from('2h'); tool(0); { let n = 0; for (const c of h.state().colonies) { h.teleport(c.u - 1.1 / R, c.v - 0.35 / r); h.lookAt(c.u, c.v, 0); h.advance(0.5, 10); n = h.placed().ants; if (n > 0) break; } if (n === 0) throw new Error('no ants close by'); }`],
  ['the Glazier again', `from('3h'); tool(4); h.advance(1, 10);`],
  ['a zone finished', `for (let i = 0; i < 1200 && h.feedback().confettiAlive === 0; i++) h.drive(1, { fps: 2 }); if (!h.feedback().confettiAlive) throw new Error('no zone finished in twenty minutes');`],
  ['a gust of the fan', `from('4h'); tool(5); h.teleport(h.state().player.u, 0.5); h.look(0, -0.2); h.advance(0.5, 10); hold(1, GUST); hold(12, 0); if (!h.state().fan.going) throw new Error('no gust: ' + h.state().fan.plan.why);`],
  // (clear sugar, which light goes through, on the glaze and in the air)
  ['rock candy close by', IN_ZONE(9)],
  ['a piece of it plucked', `hold(6, USE);`],
  ["at the frosting's edge", `h.teleport(0.4, 1.95); h.look(1.2, -0.35); h.advance(0.5, 10);`],
  ['Last Call', `from('lastCall'); for (let i = 0; i < 300 && h.state().lastCall < 0; i++) h.advance(0.1, 10); h.advance(1, 10); if (h.render().beacons < 1) throw new Error('no beacons');`],
  ['the last one, with every decoration paid for', `${LAST_ONE}; h.grant(${partyMc(PARTY.length - 1)});`],
  ['the bell is due', PLUCK],
  ['the plate lifted, the party under way', `h.command({ t: 'bell' }); h.advance(${(ENDING_SHOW.up + ENDING_SHOW.lower) / 2}, 10);`],
  ['the party after it', `h.advance(${ENDING_SHOW.ticket - ENDING_SHOW.lower}, 10);`],
];

/**
 * The scenes in which something of the second order's own is drawn (its ground, its pieces, the crust the tubes run through), which are staged for it
 * too. What the others are about is the same whatever is on the plate.
 */
const OF_THE_PLATE: readonly string[] = [
  'the nuts close by', 'one of them plucked', 'a sprinkle plucked', 'brushed', 'poured out at the Pass',
  'popping candy close by, with the patterns on', 'a popping candy plucked', 'popping candy set off',
  'setting off down a tube', 'in the pipe', 'the far mouth open', 'the vac at work',
  'on the Glazier, seen from behind', 'photo mode, as high and as wide as it goes', 'photo mode, low at the edge of the frosting', 'the same, through its narrowest picture',
  'ants close by', 'a gust of the fan', 'rock candy close by', 'a piece of it plucked', "at the frosting's edge",
  'Last Call', 'the last one, with every decoration paid for', 'the bell is due', 'the plate lifted, the party under way',
];

/** What is wrong with the text of shaders, before any of them has drawn. */
function readThem(sources: readonly string[], plain: readonly string[]): void {
  expect(plain.map(nameOf), 'shaders that could not be made to note anything').toEqual([]);
  for (const s of sources) {
    expect(strayDifferences(s), `differences between pixels that may have parted: ${nameOf(s)}`).toEqual([]);
    expect(barePowers(s), `powers of their own: ${nameOf(s)}`).toEqual([]);
    expect(s.match(/^\s*flat\s.*/gm) ?? [], `passed on flat: ${nameOf(s)}`).toEqual([]);
  }
}

/** A shader by what comes into it. */
const nameOf = (source: string): string => (source.match(/^in [^;]+/gm) ?? []).join(', ') + ' ... ' + (source.match(/^uniform \w+ \w+/gm) ?? []).slice(-3).join(', ') + ' ... ' + (source.match(/^#define [A-Z_]+ 1$/gm) ?? []).join(', ');

async function look(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as { __noPaint: boolean };
    w.__noPaint = false;
    window.__strict.on = true;
    window.__hts!.draw();
    // what the game draws for itself, the diner's picture and Table 7's (src/render/room.ts, seven.ts), was made in frames
    // that painted nothing: once more, painted
    window.__hts!.repaint();
    window.__strict.on = false;
    w.__noPaint = true;
  });
}

for (const [preset, plate, what] of [['high', 0, ''], ['low', 0, ''], ['high', 1, ', of the second order'], ['low', 1, ', of the second order']] as const)
  test(`every draw call of a shift, from the first look to the party, asks its shader only what has an answer (${preset}${what})`, async ({ page }) => {
    test.setTimeout(1_200_000);
    await noPainting(page, { fromTheStart: true });
    await page.addInitScript(strictShaders);
    await page.goto(`./?test=1&fresh&preset=${preset}`);
    await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.compiled(), null, { timeout: 180_000 });
    let { sources, plain } = await page.evaluate(() => window.__strict);
    expect(sources.length, 'shaders').toBeGreaterThan(12);
    // (of the second order only what is made for it: the rest is the first's, read and drawn in its own run)
    const before = plate ? sources.length : 0;
    await page.evaluate(() => window.__hts!.freeze(true));
    if (plate) {
      await page.evaluate((plate) => window.__hts!.plate(plate), plate);
      await page.waitForFunction(() => window.__hts!.compiled(), null, { timeout: 180_000 });
      ({ sources, plain } = await page.evaluate(() => window.__strict));
      expect(sources.length - before, 'shaders made for the second order').toBeGreaterThan(2);
    }
    readThem(sources.slice(before), plain);

    const faults: string[] = [];
    for (const name of plate ? OF_THE_PLATE : []) expect(SCENES.map(([what]) => what), 'the scenes staged for the second order').toContain(name);
    for (const [what, code] of SCENES) {
      if (plate && !OF_THE_PLATE.includes(what)) continue;
      await page.evaluate(([help, code]) => new Function('h', help + code)(window.__hts!), [help(plate), code]);
      await look(page);
      const found = await page.evaluate(() => window.__strict.found.splice(0));
      for (const f of found) {
        faults.push(`${what}: ${f.asked.join(', ')}; ${f.pixels} pixels, the first at ${f.at.join(' and ')}; shader ${f.shader}: ${nameOf(sources[f.shader] ?? '')}`);
        const out = process.env.HTS_STRICT_OUT;
        if (out) {
          mkdirSync(out, { recursive: true });
          writeFileSync(`${out}/${preset}-${f.shader}.frag`, sources[f.shader] ?? '');
        }
      }
    }
    expect(faults).toEqual([]);
    const drawn = await page.evaluate(() => window.__strict.drawn);
    expect(sources.filter((_, k) => k >= before && !drawn.includes(k)).map(nameOf), 'shaders that no scene here drew').toEqual([]);
  });

// The two pictures whose camera is not the player's, and in which the frosting draws candy far larger than life (src/render/afar.ts):
// the flight at every size of it, with patterns on the pieces, and the title.
for (const [preset, plate, what] of [['high', 0, ''], ['low', 0, ''], ['high', 1, ', of the second order'], ['low', 1, ', of the second order']] as const)
  test(`the cold open's flight and the title ask their shaders only what has an answer (${preset}${what})`, async ({ page }) => {
    test.setTimeout(600_000);
    await noPainting(page, { fromTheStart: true });
    await page.addInitScript(strictShaders);
    const faults: string[] = [];
    const seen = async (what: string): Promise<void> => {
      await look(page);
      const { found, sources } = await page.evaluate(() => ({ found: window.__strict.found.splice(0), sources: window.__strict.sources }));
      for (const f of found) faults.push(`${what}: ${f.asked.join(', ')}; ${f.pixels} pixels, the first at ${f.at.join(' and ')}; ${nameOf(sources[f.shader] ?? '')}`);
    };
    await page.goto(`./?test=1&fresh&coldopen&preset=${preset}`);
    await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.compiled(), null, { timeout: 180_000 });
    await page.evaluate(() => window.__hts!.freeze(true));
    await page.evaluate(() => window.__hts!.settings({ colourBlind: true }));
    if (plate) await page.evaluate((plate) => window.__hts!.plate(plate), plate);
    await page.getByText(/clock in/i).first().click();
    let gone = 0;
    for (const t of [1, 5.6, 6.3, 7.2, 8, 8.4, 9.8, 12.6]) {
      await page.evaluate((dt) => window.__hts!.advance(dt, 60, { drawEvery: 100000 }), t - gone);
      gone = t;
      await seen(`${t} s into the cold open`);
    }
    await page.goto(`./?test=1&preset=${preset}`);
    await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.compiled(), null, { timeout: 180_000 });
    await page.evaluate(() => window.__hts!.freeze(true));
    await seen('the title');
    expect(faults).toEqual([]);
  });
