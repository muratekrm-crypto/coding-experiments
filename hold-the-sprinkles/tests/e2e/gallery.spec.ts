// The gallery (docs/SPEC.md, "Deliverables"; DEL-013): the moments that show the game at its best, one still each,
// 1920 x 1080 on the High preset, from where a player stands. Only on request:
//
//   HTS_GALLERY_SHOTS=1 npx playwright test tests/e2e/gallery.spec.ts        (-g 07 for one of them)
//
// The pictures are written to artifacts/gallery/ (not committed); the kept ones are in docs/screenshots/gallery/,
// whose README names each moment. Without the variable every test here is skipped before a page is opened, so the
// verification does not wait for them.
//
// Every moment is staged in the real game, as the screens are (screens.spec.ts): the shift is the reference player's
// (h.fixture) or a new one played on, the world is moved by the rules, and the clock is frozen on the frame wanted. A
// stage that does not come to its moment throws: a picture is never of something else.

import { mkdirSync, writeFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { BTN_GUST, BTN_POUR, BTN_USE, geom } from '../../src/sim/index.ts';
import { COLD_OPEN } from '../../src/content/coldopen.ts';
import { DAYLIGHT } from '../../src/content/daylight.ts';
import { ENDING_SHOW } from '../../src/content/ending.ts';
import { FINDS } from '../../src/content/finds.ts';
import { PARTY } from '../../src/content/party.ts';
import { passProp } from '../../src/content/pass.ts';
import { expect, layoutProblems, test } from './fixtures.ts';
import { IN_ZONE, OFF_THE_PASS, TUTORIAL_BUY, own, rideHome } from './stage.ts';

// Not under test-results/: Playwright empties that folder at the start of every run.
const OUT = 'artifacts/gallery';
/** The largest file a picture may be, bytes: it is taken at the best JPEG quality that keeps it under this. */
const MAX_BYTES = 400_000;

const { DU, DV, R_MAJOR, R_TUBE, TOTAL_SPRINKLES, TU, TU_SHIFT, V_MAX } = geom;
const chute = passProp('chute');
const DEG = Math.PI / 180;

interface Moment {
  /** The picture's name, numbered in the order of a shift. */
  file: string;
  /** What it shows. */
  what: string;
  locale?: 'en' | 'tr';
  /** Begun from the title, as a player begins, with the cold open. */
  opening?: boolean;
  /** Taken without the heads-up display: the moment is the world itself. */
  bare?: boolean;
  /** Runs in the page (h is the hooks), after a new shift on the house donut has begun and the clock is frozen. */
  stage: string;
}

/** What every stage has at hand in the page. */
const TOOLS = `
  const must = (ok, what) => { if (!ok) throw new Error(what); };
  // metres round the ring for a radian of u at latitude v
  const ring = (v) => ${R_MAJOR} + ${R_TUBE} * Math.sin(v);
  // play on until nothing hangs in the interface from what the stage did before the moment
  const quiet = () => {
    const busy = () => document.querySelector('.hint.show, .plaque-card.show, .find-card.show, .hud-banner.show');
    h.advance(0.5, 4, { drawEvery: 1000 });
    for (let i = 0; i < 60 && busy(); i++) h.advance(1, 4, { drawEvery: 1000 });
    must(!busy(), 'the interface is still busy: ' + busy()?.textContent);
  };
  // The cards slide on the page's own clock, which runs on while the frames are drawn in software: each is stood
  // where it is \`ms\` after it came.
  const cards = (ms) => {
    for (const a of document.getAnimations()) {
      if (!(a instanceof CSSAnimation) || !/^(plaque|find|banner)-/.test(a.animationName)) continue;
      a.pause();
      a.currentTime = ms;
    }
  };`;

/**
 * A new shift, the button held at the edge of the field: the first sprinkle is down, and the second is on its way to
 * the pouch (a third of a second later, when the plate for the first has slid in).
 */
const FIRST_PLUCK = `
  h.overlay('none');
  h.teleport(${0.3 / R_MAJOR}, ${1.9 / R_TUBE});
  const aim = { yaw: ${33 * DEG}, aimYaw: ${33 * DEG}, aimPitch: -0.76 };
  h.look(aim.yaw, aim.aimPitch);
  h.stepTicks(30, aim);
  h.play(1, aim, 0.3);
  must(h.state().aim.n > 0, 'no sprinkle under the reticle');
  const hold = { ...aim, buttons: ${BTN_USE} };
  h.play(1, hold, 1 / 60);
  must(h.state().remaining === ${TOTAL_SPRINKLES - 1}, 'not the first one: ' + h.state().remaining + ' left');
  h.play(18, hold, 18 / 60);
  let ticks = 18;
  for (; ticks < 60 && h.state().plucked < 2; ticks++) h.play(1, hold, 1 / 60);
  must(h.state().plucked === 2, 'no second one');
  h.play(4, hold, 0.075);
  cards((ticks / 60 + 0.075) * 1000);`;

/**
 * The tutorial played by hand up to its fourth ticket (ten plucked, poured down the chute, the first purchase), then
 * a tile on the way back to the Pass worked down to its last few, and the Clean Sweep that takes them.
 */
const FIRST_TILE = `
  h.overlay('none');
  const onRail = (id) => h.state().rail.includes(id);
  const wait = (id) => {
    for (let i = 0; i < 300 && !onRail(id); i++) h.stepTicks(1, {});
    must(onRail(id), 'the ticket ' + id + ' was not dealt');
  };
  wait('tut.pluck');
  for (let n = 0; n < 40 && onRail('tut.pluck'); n++) {
    const tg = h.nearestTarget();
    h.stepTicks(22, { aimYaw: tg.yaw, aimPitch: tg.pitch, buttons: ${BTN_USE} });
  }
  wait('tut.pour');
  h.teleport(${(chute.x + 1.05) / R_MAJOR}, ${(chute.y + 0.75) / R_TUBE});
  for (let n = 0; n < 20 && onRail('tut.pour'); n++) h.stepTicks(30, { buttons: ${BTN_POUR} });
  wait('tut.buy');
  must(h.command({ t: 'buy', item: '${TUTORIAL_BUY[0]}' }), 'the first purchase was refused');
  wait('tut.tile');
  // 7.6 m out, facing the Pass, the tile 2.5 m ahead
  const a = ${70 * DEG};
  h.teleport(7.6 * Math.cos(a) / ${R_MAJOR}, 7.6 * Math.sin(a) / ${R_TUBE});
  const au = 5.1 * Math.cos(a) / ${R_MAJOR};
  const av = 5.1 * Math.sin(a) / ${R_TUBE};
  const tile = (Math.floor((av + ${V_MAX}) / ${DV} / 8) << ${TU_SHIFT}) | Math.floor(au / ${DU} / 8);
  // as few left as the rules leave before the Clean Sweep
  let left = null;
  for (const share of [0.04, 0.06, 0.08, 0.1, 0.12, 0.15, 0.2, 0.25, 0.3]) {
    try {
      left = h.thinTile(share, tile, 'hand');
      break;
    } catch (e) {
      if (!String(e).includes('Clean Sweep')) throw e;
    }
  }
  must(left, 'the tile was not thinned');
  h.lookAt(((tile & ${TU - 1}) * 8 + 4) * ${DU}, -${V_MAX} + ((tile >> ${TU_SHIFT}) * 8 + 4) * ${DV}, 0.14);
  h.look(h.state().camera.yaw - 0.1, h.state().camera.pitch);
  quiet();
  const done = h.state().tilesDone;
  h.thinTile(0, tile, 'hand');
  h.play(1, {}, 1 / 60);
  h.advance(0.18, 60);
  must(h.state().tilesDone === done + 1, 'the tile is not finished');
  cards(200);`;

/**
 * Five colonies out in the confetti. After 408 seconds the first of them has cleaned the glaze round its box and has
 * begun on a tile beyond: from there, the file of ants that comes back across it, a sprinkle each, and the box.
 */
const ANTS = `${own([
  ['paper.cert', 2],
  ['crew.colonies', 4],
  ['crew.antRate', 2],
])}
  h.overlay('none');
  ${IN_ZONE(3)}
  // boxes at metres ahead and to the left of where the player stands
  const box = (ahead, left) => {
    const c = Math.cos(look.yaw);
    const s = Math.sin(look.yaw);
    const u = zu + (c * ahead - s * left) / ring(zv);
    const v = zv + (s * ahead + c * left) / ${R_TUBE};
    must(h.command({ t: 'place', kind: 'colony', u, v }), 'the colony was refused at ' + ahead + ', ' + left);
    return [u, v];
  };
  const [bu, bv] = [box(4, 0), box(9, 5), box(10, -4), box(15, 1), box(6, 9)][0];
  const start = h.state().tick;
  h.stepTicks(60, {});
  quiet();
  h.stepTicks(start + ${60 * 408} - h.state().tick, {});
  // the cell nearest the first box that loses something in the next half second: that is where its ants are
  const list = [];
  const ti = Math.floor(((bu + 2 * Math.PI) % (2 * Math.PI)) / ${DU} / 8);
  const tj = Math.floor((bv + ${V_MAX}) / ${DV} / 8);
  for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) list.push(((tj + j) << ${TU_SHIFT}) | ((ti + i) & ${TU - 1}));
  const was = list.map((t) => h.tileCells(t));
  h.stepTicks(30, {});
  let at = null;
  list.forEach((t, i) => h.tileCells(t).forEach((bits, c) => {
    if (bits === was[i][c]) return;
    const u = ((t & ${TU - 1}) * 8 + (c & 7) + 0.5) * ${DU};
    const v = -${V_MAX} + ((t >> ${TU_SHIFT}) * 8 + (c >> 3) + 0.5) * ${DV};
    const x = Math.atan2(Math.sin(u - bu), Math.cos(u - bu)) * ring(v);
    const y = (v - bv) * ${R_TUBE};
    if (!at || Math.hypot(x, y) < at.d) at = { u, v, d: Math.hypot(x, y), a: Math.atan2(y, x) };
  }));
  must(at && at.d > 3 && at.d < 4, 'the ants of the first box are not where they were: ' + at?.d);
  h.teleport(at.u + Math.cos(at.a - 0.5) * 1.45 / ring(at.v), at.v + Math.sin(at.a - 0.5) * 1.45 / ${R_TUBE});
  h.lookAt(at.u, at.v, 0.27);
  h.look(h.state().camera.yaw + 0.05, h.state().camera.pitch);
  h.advance(0.6, 10);
  must(h.placed().trails > 0, 'no ants on their way');`;

/** Two hours in, in the crunch: the brush has turned up a marble, and it is on its way to the pocket. */
const MARBLE = FINDS.findIndex((f) => f.id === 'marble');
const FIND = `
  h.fixture('2h');
  h.overlay('none');
  const [fu, fv] = h.findsView(${MARBLE}).lies;
  must(h.state().finds[${MARBLE}] === 0, 'the marble has been found');
  // a tube inlet goes down a little way off, so that the pouch has somewhere to go: a free one, or else the one farthest off
  h.teleport(fu + 14 / ring(fv), fv);
  const here = { kind: 'inlet', u: h.state().player.u, v: h.state().player.v };
  const inlets = h.inletsAt();
  const far = (i) => Math.abs(Math.atan2(Math.sin(i[0] - fu), Math.cos(i[0] - fu)));
  let index = -1;
  for (let k = 0; k < inlets.length; k++) if (inlets[k][2] === 1 && (index < 0 || far(inlets[k]) > far(inlets[index]))) index = k;
  must(h.command({ t: 'place', ...here }) || (index >= 0 && h.command({ t: 'move', index, ...here })), 'the inlet was refused');
  h.teleport(fu + 1.5 / ring(fv), fv);
  must(h.command({ t: 'tool', tool: 1 }), 'no brush');
  // the brush round and round over the spot, wider as it goes, until the marble lies bare and a little longer
  const brush = (n, r) => {
    h.lookAt(fu + r * Math.cos(n * 0.05) / ring(fv), fv + r * Math.sin(n * 0.05) / ${R_TUBE});
    const c = h.state().camera;
    h.stepTicks(6, { yaw: c.yaw, aimYaw: c.yaw, aimPitch: c.pitch, buttons: ${BTN_USE} });
  };
  let n = 0;
  for (; n < 600 && h.state().finds[${MARBLE}] === 0; n += 6) brush(n, 0.35 * Math.min(1, n / 120));
  must(h.state().finds[${MARBLE}] === 1, 'the marble is still covered');
  for (let i = 0; i < 120; i += 6) brush(n + i, 0.35);
  h.lookAt(fu, fv);
  quiet();
  must(h.command({ t: 'takeFind', find: ${MARBLE} }), 'the marble was not picked up');
  h.look(h.state().camera.yaw - 0.14, h.state().camera.pitch + 0.24);
  h.advance(0.45, 40, { drawEvery: 2 });
  must(h.findsView().lifting === 1 && document.querySelector('.find-card.show'), 'nothing rising, or no card');
  cards(450);`;

/** Three hours in, the map on the whole placemat, the pointer on a busbot. */
const MAP = `
  h.fixture('3h');
  h.overlay('none');
  h.screen('map');
  h.mapZoom(1);
  h.advance(1.2, 5);
  const bot = h.mapFind('bot', 0);
  must(bot, 'no busbot on the map');
  h.mapPoint(bot.x, bot.y);
  h.advance(0.3, 3);`;

/** Three hours in, out in the rock candy: the piece at the near end of a long vein of popping candy plucked. */
const CHAIN = `
  h.fixture('3h');
  h.overlay('none');
  h.command({ t: 'tool', tool: 0 });
  const pc = h.candyPiece(1.8104, -0.7496, 100);
  must(pc, 'no vein of popping candy there');
  h.teleport(pc.u - Math.cos(${-75 * DEG}) * 2.3 / ring(pc.v), pc.v - Math.sin(${-75 * DEG}) * 2.3 / ${R_TUBE});
  h.lookAt(pc.u, pc.v);
  quiet();
  const c = h.state().camera;
  const taken = h.state().plucked;
  for (let i = 0; i < 60 && h.state().plucked === taken; i++) h.play(1, { yaw: c.yaw, aimYaw: c.yaw, aimPitch: c.pitch, buttons: ${BTN_USE} }, 1 / 60);
  must(h.state().plucked !== taken, 'the piece was not plucked');
  // a fifth to a half of a second on, fifteen of them bursting, the eyes on the fuse as it runs down the vein
  h.look(c.yaw - 0.2, c.pitch + 0.17);
  h.advance(0.2, 60, { drawEvery: 3 });
  for (let i = 0; i < 6 && h.candyView().bursts < 15; i++) h.advance(0.05, 60, { drawEvery: 3 });
  must(h.candyView().bursts >= 15, 'the chain is out');`;

/** Three hours in, nine seconds of driving in the coconut, the driver's view turned back over the lane. */
const LANE = `
  h.fixture('3h');
  h.overlay('none');
  h.command({ t: 'tool', tool: 0 });
  h.teleport(-1.62, -0.45);
  h.stepTicks(1, { yaw: 0, aimYaw: 0, aimPitch: -0.3 });
  h.look(0, -0.3);
  must(h.command({ t: 'tool', tool: 4 }), 'the Glazier was refused');
  h.stepTicks(${6.5 * 60}, { yaw: 0, aimYaw: 0, aimPitch: -0.3, mf: 1 });
  const cam = ${158 * DEG};
  h.look(cam, -0.22);
  for (let i = 0; i < 5; i++) h.play(30, { yaw: cam, aimYaw: cam, aimPitch: -0.22, mf: 1 }, 0.5);
  must(h.state().context === 'ride' || h.state().tool === 4, 'not on the Glazier');`;

/** Four hours in, in the gold leaf across the hole: a gust on its way out, the flies busy at their flag. */
const FAN = `
  h.fixture('4h');
  h.overlay('none');
  h.command({ t: 'tool', tool: 0 });
  h.teleport(${Math.PI}, 0.1);
  must(h.command({ t: 'place', kind: 'flag', u: ${Math.PI + 9 / R_MAJOR}, v: ${0.1 - 11 / R_TUBE} }), 'the flag was refused');
  h.stepTicks(1, { yaw: ${-90 * DEG}, aimYaw: ${-90 * DEG}, aimPitch: -0.2 });
  must(h.command({ t: 'tool', tool: 5 }), 'no Fan Remote');
  h.lookAt(${Math.PI}, ${0.1 - 4.5 / R_TUBE});
  // the flies settle to their work, and the remote is up
  h.stepTicks(600, {});
  for (let i = 0; i < 6; i++) h.play(1, {}, 0.5);
  const cam = h.state().camera;
  const before = h.state().removed;
  h.play(1, { yaw: cam.yaw, aimYaw: cam.yaw, aimPitch: cam.pitch, buttons: ${BTN_GUST} }, 1 / 60);
  h.look(cam.yaw + 0.1, cam.pitch + 0.2);
  h.advance(0.23, 30, { drawEvery: 2 });
  must(h.state().removed - before > 1000, 'the gust took ' + (h.state().removed - before));`;

/** Four hours in, on the Glazier on clean glaze: the customer at Table 7, and the window's neon in the gloss. */
const DUSK = `
  h.fixture('4h');
  h.overlay('none');
  h.command({ t: 'tool', tool: 0 });
  // the flies kept busy elsewhere
  must(h.command({ t: 'place', kind: 'flag', u: h.state().player.u, v: h.state().player.v }), 'the flag was refused');
  h.teleport(0.25, 0.02);
  const yaw = ${0.25 + Math.PI / 2 - 178 * DEG};
  h.stepTicks(1, { yaw, aimYaw: yaw, aimPitch: 0.03 });
  must(h.command({ t: 'tool', tool: 4 }), 'the Glazier was refused');
  h.look(yaw, 0.03);
  h.advance(1, 5);
  must(h.render().daylight === ${DAYLIGHT.length - 1}, 'not the closing light: ' + h.render().daylight);`;

/** Last Call, come by the crew's own work: five seconds in, on the gold leaf that is left, the customer behind its beacons. */
const LAST_CALL = `
  h.fixture('lastCall');
  h.overlay('none');
  h.command({ t: 'tool', tool: 0 });
  for (let i = 0; i < 300 && h.state().lastCall < 0; i++) h.advance(0.1, 10, { drawEvery: 1000 });
  must(h.state().lastCall >= 0, 'Last Call did not begin');
  must(h.command({ t: 'place', kind: 'flag', u: h.state().player.u, v: h.state().player.v }), 'the flag was refused');
  h.advance(4.5, 10, { drawEvery: 1000 });
  // of the patches still left hereabouts the one with the most on it, six metres ahead
  const patch = h.left(6000).rows.filter((r) => r.zone === 10 && Math.abs(r.u - ${218 * DEG}) < ${7 * DEG} && Math.abs(r.v - ${2 * DEG}) < ${12 * DEG}).sort((a, b) => b.left - a.left)[0];
  must(patch, 'no patch left there');
  h.teleport(patch.u - ${6 * Math.cos(135 * DEG)} / (${R_MAJOR} + ${R_TUBE} * Math.sin(patch.v)), patch.v - ${6 * Math.sin(135 * DEG)} / ${R_TUBE});
  h.look(${135 * DEG}, -0.03);
  h.advance(0.2, 10);
  // the crew goes on eating what is left: this patch is still here now
  const near = h.left(1).rows[0];
  must(near.dist < 5 && near.left > 100, 'nothing left close by: ' + JSON.stringify(near));
  must(h.render().beacons > 100, 'beacons: ' + h.render().beacons);
  const banner = document.querySelector('.hud-banner');
  must(banner.classList.contains('show') && banner.dataset.kind === 'lastCall', 'no Last Call banner');
  cards(5500);`;

/** One left, by the Pass: the flies' flag planted where the shift was (or its prompt would be up here), then the ride home. */
const ONE_LEFT = `
  h.fixture('last');
  h.overlay('none');
  h.command({ t: 'tool', tool: 0 });
  must(h.state().remaining === 1, h.state().remaining + ' left, not one');
  ${OFF_THE_PASS}
  must(h.command({ t: 'place', kind: 'flag', u: h.state().player.u, v: h.state().player.v }), 'the flag was refused');
  ${rideHome(1000)}
  const [lu, lv] = h.state().lastAt;`;

/** ... stood close, where its sign can be read and the time clock beside it is out of the way. */
const LAST_ONE = `${ONE_LEFT}
  h.teleport(lu + 0.8 * Math.cos(${234 * DEG}) / ${R_MAJOR}, lv + 0.8 * Math.sin(${234 * DEG}) / ${R_TUBE});
  h.lookAt(lu, lv);
  h.look(h.state().camera.yaw - 0.2, h.state().camera.pitch + 0.3);
  quiet();
  h.advance(2.2, 6);
  must(h.render().spot > 0.999, 'the light has not narrowed: ' + h.render().spot);
  must(h.nearestTarget(), 'out of reach of the tweezers');`;

/** ... plucked, the bell rung, and the last ticket printed as the hand lets the donut go. */
const ENDING_AT = ENDING_SHOW.ticket + 0.4;
const THE_END = `${ONE_LEFT}
  h.lookAt(lu, lv, 0.12);
  h.advance(2.2, 6);
  const tg = h.nearestTarget();
  must(tg, 'the last one is out of reach');
  h.look(tg.yaw, tg.pitch);
  h.play(30, { aimYaw: tg.yaw, aimPitch: tg.pitch, buttons: ${BTN_USE} }, 1 / 60);
  must(h.state().remaining === 0, 'the last one is still there');
  h.advance(1.5, 20, { drawEvery: 1000 });
  must(h.state().bellDue, 'the bell is not due');
  h.teleport(${0.75 / R_MAJOR}, ${-0.6 / R_TUBE});
  h.look(${-90 * DEG}, 0.1);
  h.draw();
  must(h.command({ t: 'bell' }), 'the bell was refused');
  h.advance(0.1, 20, { drawEvery: 1000 });
  must(h.state().party === ${PARTY.length}, 'the fund paid for ' + h.state().party + ' decorations');
  h.look(${-90 * DEG}, 0.15);
  h.advance(${ENDING_AT - 3.1}, 20, { drawEvery: 10 });
  h.advance(2.9, 20, { drawEvery: 2 });
  h.teleport(${0.35 / R_MAJOR}, ${2.75 / R_TUBE});
  h.look(${-92 * DEG}, 0.16);
  h.advance(0.1, 20);
  must(h.render().endHand === 1, 'no hand');`;

/** The cold open of a new shift: the order for Table 7, just stamped. */
const ORDER = `
  h.advance(${COLD_OPEN.stamp[1] + 0.4}, 60, { drawEvery: 1000 });`;

const MOMENTS: readonly Moment[] = [
  { file: '01-first-pluck', what: 'the first pluck', stage: FIRST_PLUCK },
  { file: '02-first-clean-tile', what: 'the first clean tile', stage: FIRST_TILE },
  { file: '03-ants-at-work', what: 'ants at work', stage: ANTS },
  { file: '04-a-find', what: 'a find picked up', stage: FIND },
  { file: '05-the-map', what: 'the map mid-game', stage: MAP },
  { file: '06-popping-candy', what: 'a popping-candy chain', stage: CHAIN },
  { file: '07-clean-lane', what: 'the ride-on leaving a clean lane', stage: LANE },
  { file: '08-the-fan', what: 'the fan', stage: FAN },
  { file: '09-dusk', what: 'the diner at dusk', bare: true, stage: DUSK },
  { file: '10-last-call', what: "Last Call's beacons", stage: LAST_CALL },
  { file: '11-the-last-sprinkle', what: 'the last sprinkle', stage: LAST_ONE },
  { file: '12-the-ending', what: 'the ending', stage: THE_END },
  { file: '13-in-turkish', what: 'the order the game opens with, in Turkish', locale: 'tr', opening: true, stage: ORDER },
];

/** The picture as it stands, at the best JPEG quality that keeps its file under MAX_BYTES. */
async function still(page: Page, file: string): Promise<string> {
  for (let quality = 90; ; quality -= 3) {
    const jpg = await page.screenshot({ type: 'jpeg', quality });
    if (jpg.length > MAX_BYTES && quality > 60) continue;
    writeFileSync(`${OUT}/${file}.jpg`, jpg);
    return `${Math.round(jpg.length / 1000)} kB at quality ${quality}`;
  }
}

test.describe('the gallery (HTS_GALLERY_SHOTS=1)', () => {
  test.skip(!process.env.HTS_GALLERY_SHOTS, 'pictures only on request');
  test.use({ viewport: { width: 1920, height: 1080 } });

  for (const m of MOMENTS) {
    test(`gallery ${m.file}: ${m.what}`, async ({ page }) => {
      // software-drawn frames of this size take seconds each
      test.setTimeout(600_000);
      mkdirSync(OUT, { recursive: true });
      const locale = m.locale ?? 'en';
      await page.goto(`./?test=1&${m.opening ? 'coldopen' : 'fresh'}&preset=high`);
      await page.waitForFunction(() => window.__hts?.ready === true);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      if (m.opening) {
        await page.waitForFunction(() => window.__hts!.mode() === 'title' && window.__hts!.cards().length === 3);
        await page.evaluate((l) => {
          window.__hts!.freeze(true);
          window.__hts!.locale(l);
        }, locale);
        await page.click('.title-btn.new');
        await page.waitForFunction(() => window.__hts!.mode() === 'play');
      }
      if (m.bare) await page.addStyleTag({ content: '#ui { opacity: 0 !important; }' });
      await page.evaluate(
        ({ stage, locale }) => {
          const h = window.__hts!;
          h.freeze(true);
          h.locale(locale);
          h.draw();
          new Function('h', stage)(h);
        },
        { stage: TOOLS + m.stage, locale },
      );
      // let the page settle, and show each transition where it was going, as the screens do
      await page.waitForTimeout(400);
      await page.evaluate(() => {
        window.__hts!.draw();
        for (const a of document.getAnimations()) if (a instanceof CSSTransition) a.finish();
      });
      console.log(`${m.file}: ${await still(page, m.file)}`);
      expect(await page.evaluate(() => [window.__hts!.render().width, window.__hts!.render().height])).toEqual([1920, 1080]);
      if (!m.bare) expect(await layoutProblems(page)).toEqual([]);
    });
  }
});
