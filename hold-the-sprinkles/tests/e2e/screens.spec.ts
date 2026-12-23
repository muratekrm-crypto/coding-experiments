// Verification layer 7 (screens): fixture moments rendered to images, with
// automated layout checks on the interface around them. The images are written
// to artifacts/screens/ (not committed) for a person (or the agent building the game) to
// open and look at; selected ones are copied into docs/screenshots/.
//
// The fixtures are staged through the test hooks with the display clock frozen:
// the world is set up, the game is ticked with scripted inputs through its own
// path (so effects and sounds fire), and frames are drawn on demand.
//
// The M1 moments (the toy), the M2 moments (the catalog, placing, ants, the
// brush, the scraper, the Time Clock) and the M3 moments (the vac, the Glazier,
// a suction post, busbots, the zipline, a tube ride, the map, the away receipt,
// the break card) at 1280 x 800; the full matrix of sizes, languages and screens
// grows into it as the screens are built.

import { mkdirSync } from 'node:fs';
import { BLOCKS_U, BTN_FORK, BTN_GUST, BTN_POUR, BTN_USE, geom } from '../../src/sim/index.ts';
import { FINDS } from '../../src/content/finds.ts';
import { DRIP_SHOW, MOMENTS } from '../../src/content/moments.ts';
import { DRIP_FALL_TICKS } from '../../src/sim/moments.ts';
import { TICK_HZ } from '../../src/sim/state.ts';
import { SPAWN, passProp } from '../../src/content/pass.ts';
import { TRAVEL } from '../../src/content/travel.ts';
import { STAT_DEFAULTS } from '../../src/content/stats.ts';
import { LOCALES, t, tIn } from '../../src/i18n/index.ts';
import { tilesInRange } from '../../src/sim/crew.ts';
import { CARRY_MAX, CARRY_MIN } from '../../src/render/placed.ts';
import { SEAT } from '../../src/render/customer.ts';
import { ACHIEVEMENTS } from '../../src/content/achievements.ts';
import { PARTY, partyMc } from '../../src/content/party.ts';
import { MILESTONES } from '../../src/content/milestones.ts';
import { PERKS } from '../../src/content/perks.ts';
import { expect, layoutProblems, test } from './fixtures.ts';
import { ALL_CERTS, BUY, COMPASS_CLEAR, IN_ZONE, RAIL_AS, SETTLED, own } from './stage.ts';
import { ZONES } from '../../src/content/zones.ts';

// The world is painted only when a picture is taken (paint.ts): each stage is looked at once, at its end.
test.use({ paint: 'looked at' });

// Not under test-results/: Playwright empties that folder at the start of every run.
const OUT = 'artifacts/screens';

/**
 * Sprinkles the crew's staging removes for the ladder milestones, a star each, to have paid at least the house
 * rule's price, with room to spare: read from the tables, so the stars follow the rule's price (as in
 * perkview.spec.ts; LG-9: a fixed 60,000 paid six stars for rules that cost seven).
 */
function removalForRule(id: string): number {
  const price = PERKS.find((p) => p.id === id)!.price;
  let paid = 0;
  for (const m of MILESTONES) {
    if (m.kind !== 'ladder') continue;
    paid += m.stars;
    if (paid >= price) return m.n + 10_000;
  }
  throw new Error(`the ladder pays fewer than ${price} stars`);
}

/**
 * In the page, after a stage that cleared part of the donut for a row that arrives with the progress: two minutes
 * of the rules, so that the rates panel's minute holds none of the clear. The clear stands for the crew's hours,
 * not for a rate of millions a second (LG-9). A minute is not enough on a young shift: while the rules' history
 * holds less than a minute and a bucket past the clear, the panel's minute reaches back over it.
 */
const RATES_PAST = 'h.stepTicks(122 * 60, {});';

interface Fixture {
  name: string;
  locale?: 'en' | 'tr';
  /** Runs in the page after a fresh house donut is loaded and the clock is frozen. */
  stage: string;
  /** Let the interface settle afterwards (the counter's wheels roll for about 0.4 s); the game idles meanwhile. */
  settle?: boolean;
  /** The quality preset, High unless said (M6-13: Low, where the field is painted from 8.5 m). */
  preset?: 'low' | 'high';
}

const { R_MAJOR, R_TUBE, V_MAX, DU, DV, GU } = geom;
const chute = passProp('chute');

/** Pluck n sprinkles, re-aiming at the nearest one before each. Runs in the page. */
const PLUCK_N = `
  const pluckN = (n) => {
    for (let i = 0; i < n; i++) {
      const t = h.nearestTarget();
      if (!t) break;
      h.look(t.yaw, t.pitch);
      h.play(22, { aimYaw: t.yaw, aimPitch: t.pitch, buttons: ${BTN_USE} }, 0);
    }
  };
`;

/** A few purchases from the first minutes, then the Supply Locker open on its first page. */
const CATALOG = `${BUY}
  h.grant(3_000_000);
  buy('tweezers.speed', 2); buy('carry.apron', 3); buy('carry.funnel'); buy('brush.unlock'); buy('brush.radius');
  h.overlay('none');
  h.screen('catalog');
  h.advance(1.2, 4);`;

/** Stand 7 m out from the Pass and look down the slope. Runs in the page. */
const OUT_THERE = `
  const s0 = h.state();
  const u0 = s0.player.u + 7 / ${R_MAJOR};
  const v0 = s0.player.v + 1.5 / ${R_TUBE};
`;

/** The reference player's shift at two hours, with the map open on the whole placemat. Runs in the page. */
const MAP_OPEN = `
  h.fixture('2h');
  h.overlay('none');
  h.screen('map');
  h.mapZoom(1);
  h.advance(0.3, 3);
  const bot = h.mapFind('bot', 0);
  if (!bot) throw new Error('no busbot at two hours');`;

/** Then zoomed in four times on the first busbot, chosen, with the cursor on the nearest block with work. */
const MAP_ASSIGN = `${MAP_OPEN}
  h.mapPoint(bot.x, bot.y);
  h.mapZoom(4);
  h.mapPoke(false);
  if (h.mapPeek().mode !== 'assign') throw new Error('the busbot was not chosen: ' + JSON.stringify(h.mapPeek()));
  let found = false;
  for (let r = 14; r < 80 && !found; r += 4) {
    for (let a = 0; a < 16 && !found; a++) {
      h.mapPoint(bot.x + r * Math.cos(a * Math.PI / 8), bot.y + r * Math.sin(a * Math.PI / 8));
      if (h.mapPeek().act === 'assign:ok') found = true;
    }
  }
  if (!found) throw new Error('no block with work near the busbot');
  h.advance(0.3, 3);`;

/** The reference player's shift at two hours, with the Time Clock open. Runs in the page. */
const CLOCK_CREW = `
  h.fixture('2h');
  h.overlay('none');
  h.screen('clock');
  h.advance(1.2, 4);
  // the player and the three crews, "Other" only when the flies or a small moment earned in the last minute, then the total
  const who = [...document.querySelectorAll('.clock-who')].map((e) => e.dataset.who ?? 'total');
  const want = ['you', 'ants', 'bots', 'posts', ...(who.includes('other') ? ['other'] : []), 'total'];
  if (JSON.stringify(who) !== JSON.stringify(want)) throw new Error('the Time Clock rows are ' + JSON.stringify(who));`;

// Back from twenty minutes away, two hours in: the receipt of what each crew did meanwhile.
const AWAY = `
  h.fixture('2h');
  h.overlay('none');
  if (!h.command({ t: 'away', ticks: 20 * 3600 })) throw new Error('the absence was refused');
  h.advance(0.5, 4);
  if (h.openScreen() !== 'away') throw new Error('no receipt, the open screen is ' + h.openScreen());
  const rows = document.querySelectorAll('.receipt-row').length;
  if (rows < 5) throw new Error('the receipt has ' + rows + ' rows');`;

// Two hours in, on a break: the pause menu over a world that stands still.
const PAUSE = `
  h.fixture('2h');
  h.overlay('resume');
  h.draw();
  const s = h.state();
  if (s.running || !s.onBreak) throw new Error('the world runs under the break card');
  const shown = [...document.querySelectorAll('.overlay-action')].filter((b) => b.checkVisibility()).length;
  if (shown !== 4) throw new Error('the break card shows ' + shown + ' of its four actions');
  for (const q of ['.reticle', '.hud-prompt'])
    if (document.querySelector(q).checkVisibility({ visibilityProperty: true })) throw new Error(q + ' shows on the break card');`;

// Two hours in, the pointer lost without a break: a click-to-resume prompt alone over a running world.
const PROMPT = `
  h.fixture('2h');
  h.overlay('prompt');
  h.draw();
  const s = h.state();
  if (!s.running || s.onBreak) throw new Error('the world stands still under the prompt');
  const shown = [...document.querySelectorAll('.overlay-title, .overlay-sub, .overlay-action')].filter((e) => e.checkVisibility()).length;
  if (shown !== 0) throw new Error('the prompt shows ' + shown + ' things besides its button');
  for (const q of ['.reticle', '.hud-prompt'])
    if (document.querySelector(q).checkVisibility({ visibilityProperty: true })) throw new Error(q + ' shows under the prompt');`;

/**
 * The reference player's shift just short of Last Call, played on in the page (the crew carry on) until it
 * begins, so that the banner, the bells, the beacons and the glow come on through the game's own path.
 */
const LAST_CALL = `
  h.fixture('lastCall');
  h.overlay('none');
  for (let i = 0; i < 300 && h.state().lastCall < 0; i++) h.advance(0.1, 10);
  if (h.state().lastCall < 0) throw new Error('Last Call did not begin in 30 seconds of play');`;

/** ... standing where the player stood, looking at the nearest patch left that is more than 14 m off. */
const LAST_CALL_VIEW = `${LAST_CALL}
  h.command({ t: 'tool', tool: 0 });
  const left = h.left(40);
  if (left.rows.length === 0) throw new Error('nothing listed in Last Call');
  const far = left.rows.find((r) => r.dist > 14) ?? left.rows[left.rows.length - 1];
  h.lookAt(far.u, far.v, 0.1);
  h.advance(1.2, 12);
  if (h.render().beacons < 1) throw new Error('no beacon drawn in Last Call');
  const banner = document.querySelector('.hud-banner');
  if (!banner.classList.contains('show') || banner.dataset.kind !== 'lastCall') throw new Error('no Last Call banner');
  // the bell at the Pass, three times
  const bells = h.feedback().sounds.bell ?? 0;
  if (bells < 3) throw new Error('the bell rang ' + bells + ' times for Last Call');`;

/** ... and the map open on the whole placemat: the list of what is left, and a ring round each patch. */
const LAST_CALL_MAP = `${LAST_CALL}
  h.screen('map');
  h.mapZoom(1);
  h.advance(0.6, 6);
  const card = document.querySelector('.map-left');
  if (!card || !card.checkVisibility()) throw new Error('no list of what is left on the map');
  const rows = [...card.querySelectorAll('.map-left-row')].filter((e) => e.checkVisibility()).length;
  const want = Math.min(6, h.left(6).rows.length);
  if (rows !== want) throw new Error('the map lists ' + rows + ' patches, not ' + want);`;

/**
 * Last Call with far more than 512 patches left (the casual model player reaches it with 1,244): every zone
 * certified, every tile of zones 1 to 4 thinned to a tenth (well over its Clean Sweep), and the far zones
 * taken by the crew's removal to under Last Call's bound. No crew works on, so nothing changes while the
 * checks read it.
 */
const MANY_LEFT = `${own([ALL_CERTS])}
  h.overlay('none');
  const all = h.tiles(Array.from({ length: ${geom.TILES} }, (_, t) => t));
  for (let t = 0; t < all.length; t++) if (all[t][1] > 0 && all[t][2] === 0 && all[t][3] <= 4) h.thinTile(0.1, t);
  h.crewRemove(h.state().remaining - Math.floor(h.derived().lastCallShare * ${geom.TOTAL_SPRINKLES}) + 1000);
  ${SETTLED}
  h.advance(0.5, 10);
  if (h.state().lastCall < 0) throw new Error('Last Call did not begin');
  const many = h.left(1).tiles;
  if (many <= 512) throw new Error('only ' + many + ' patches left');`;

/** ... seen from the zone beyond them: a beacon over every patch left, every one of them in the one draw. */
const MANY_LEFT_VIEW = `${MANY_LEFT}
  h.teleport(${45 / R_MAJOR}, ${-30 / R_TUBE});
  h.lookAt(0, 0, 0.05);
  h.advance(0.5, 10);
  const drawn = h.render().beacons;
  if (drawn !== many) throw new Error(drawn + ' beacons for ' + many + ' patches left');`;

/** ... and the map on the whole placemat: a mark on every patch left, and the list of the nearest, counting them all. */
const MANY_LEFT_MAP = `${MANY_LEFT}
  h.screen('map');
  h.mapZoom(1);
  h.advance(0.6, 6);
  const marks = h.mapPeek().marks;
  if (marks !== many) throw new Error(marks + ' marks on the map for ' + many + ' patches left');
  const rows = [...document.querySelectorAll('.map-left-row')].filter((e) => e.checkVisibility()).length;
  if (rows !== 6) throw new Error('the map lists ' + rows + ' patches, not 6');
  const note = document.querySelector('.map-left .map-note').textContent;
  if (!note.includes((many - 6).toLocaleString('en-US'))) throw new Error('the list does not count them all: ' + note);`;

/**
 * Everything gone but the protected sprinkle: Last Call played into in the page, then the crew take the
 * rest through the rules' own removal, and the end begins in the game's own path (the banner, the
 * register, the waypoint home).
 */
const LAST_ONE = `${LAST_CALL}
  h.crewRemove(h.state().remaining - 1);
  h.advance(0.5, 10);
  const s1 = h.state();
  if (s1.remaining !== 1 || s1.lastOne < 0) throw new Error('the end did not begin with one left: ' + s1.remaining);`;

/** ... the call home, out where the player was: the banner, the prompt to ride home, the waypoint on the compass. */
const CALL_HOME = `${LAST_ONE}
  h.command({ t: 'tool', tool: 0 });
  h.advance(1.0, 10);
  const banner = document.querySelector('.hud-banner');
  if (!banner.classList.contains('show') || banner.dataset.kind !== 'lastOne') throw new Error('no call home');
  const prompt = document.querySelector('.hud-prompt').textContent;
  if (!prompt.includes(${JSON.stringify(t('hud.home', { key: '' }).trim())})) throw new Error('the prompt says ' + prompt);
  if (!h.mapPeek().waypoint) throw new Error('no waypoint home');`;

/** One left (the reference shift), the ride home taken, standing at the Pass with the light narrowed on it. */
const spotlit = (every = 1): string => `
  h.fixture('last');
  h.overlay('none');
  h.command({ t: 'tool', tool: 0 });
  if (h.state().chuteDistance > 6) {
    if (!h.command({ t: 'home' })) throw new Error('the ride home was refused');
    for (let i = 0; i < 100 && h.state().travel.t > 0; i++) h.advance(0.25, 10, { drawEvery: ${every} });
  }
  const at = h.state().lastAt;
  h.lookAt(at[0], at[1], 0.12);
  h.advance(2.2, ${every > 1 ? 6 : 22});
  if (h.render().spot < 0.999) throw new Error('the light has not narrowed: ' + h.render().spot);
  const shown = h.feedback().counterText.replace(/[^0-9]/g, '');
  if (Number(shown) !== 1) throw new Error('the counter reads ' + h.feedback().counterText);
  // everything else has stopped: the flies have left
  const flies = h.feedback().swarm;
  if (flies[0] + flies[1] !== 0) throw new Error('flies still drawn: ' + flies);`;
const SPOTLIT = spotlit();

/** ... the last one plucked: 1.2 s of silence, then the bell, and the call to ring it. */
const plucked = (every = 1): string => `${spotlit(every)}
  const tg = h.nearestTarget();
  if (!tg) throw new Error('the last one is not within reach of the tweezers');
  h.look(tg.yaw, tg.pitch);
  h.advance(0.2, 10, { drawEvery: ${every} });
  const say = document.querySelector('.hud-prompt').textContent;
  if (!${JSON.stringify(LOCALES.map((l) => tIn(l, 'hud.pluckLast', { key: '' }).trim()))}.some((w) => say.includes(w))) throw new Error('the prompt says ' + say);
  const bells0 = h.feedback().sounds.bell ?? 0;
  h.play(30, { aimYaw: tg.yaw, aimPitch: tg.pitch, buttons: ${BTN_USE} }, 1 / 60);
  if (h.state().remaining !== 0) throw new Error('the last one is still there');
  h.advance(0.6, 12, { drawEvery: ${every} });
  if ((h.feedback().sounds.bell ?? 0) !== bells0) throw new Error('the bell rang in the silence');
  if (h.state().hush <= 0) throw new Error('no silence after the pluck');
  h.advance(0.9, 18, { drawEvery: ${every} });
  if ((h.feedback().sounds.bell ?? 0) !== bells0 + 1) throw new Error('the bell did not ring after the silence');
  if (!h.state().bellDue) throw new Error('the bell is not due');`;
const PLUCKED = plucked();

/**
 * ... the brush taken in hand instead (the reference shift owns every tool): the prompt names the tweezers
 * and their key, also a step from the Time Clock, whose reach takes in the last one; and the brush held on
 * it says, once, that only the tweezers take it.
 */
const TWEEZERS_ONLY = `${SPOTLIT}
  const say = () => document.querySelector('.hud-prompt').textContent;
  const pluck = ${JSON.stringify(LOCALES.map((l) => tIn(l, 'hud.pluckLast', { key: '' }).trim()))};
  const swap = ${JSON.stringify(LOCALES.map((l) => tIn(l, 'hud.pluckLastSwitch', { key: '' }).trim()))};
  const tg = h.nearestTarget();
  if (!tg) throw new Error('the last one is not within reach of the tweezers');
  h.look(tg.yaw, tg.pitch);
  h.advance(0.2, 10);
  if (!pluck.some((w) => say().includes(w))) throw new Error('with the tweezers the prompt says ' + say());
  if (!h.command({ t: 'tool', tool: 1 })) throw new Error('the brush was refused');
  h.advance(0.2, 10);
  if (!swap.some((w) => say().includes(w))) throw new Error('with the brush the prompt says ' + say());
  const cap = document.querySelector('.hud-prompt .keycap')?.textContent;
  if (cap !== '1') throw new Error('the prompt names the key ' + cap);
  // a step from the Time Clock (at: where the last one lies, as above), looking at it: the tweezers still, not the clock
  const stood = h.state().player;
  const cu = ${passProp('clock').x / R_MAJOR}, cv = ${passProp('clock').y / R_TUBE};
  h.teleport(cu + (at[0] - cu) * 0.45, cv + (at[1] - cv) * 0.45);
  h.lookAt(cu, cv, 0.9);
  h.advance(0.2, 10);
  if (!swap.some((w) => say().includes(w))) throw new Error('by the Time Clock the prompt says ' + say());
  // back where it is plucked from, the brush held on it through its strokes: said once
  h.teleport(stood.u, stood.v);
  h.look(tg.yaw, tg.pitch);
  h.advance(0.2, 10);
  const dull0 = h.feedback().sounds.dull ?? 0;
  h.play(150, { aimYaw: tg.yaw, aimPitch: tg.pitch, buttons: ${BTN_USE} }, 1 / 60);
  if (h.state().remaining !== 1) throw new Error('the brush took the last one');
  const dull = (h.feedback().sounds.dull ?? 0) - dull0;
  if (dull !== 1) throw new Error('the dull sound played ' + dull + ' times');
  const hint = document.querySelector('.hint.show')?.textContent;
  if (!${JSON.stringify(LOCALES.map((l) => tIn(l, 'hud.tweezersOnly')))}.includes(hint)) throw new Error('the hint says ' + hint);
  if (!swap.some((w) => say().includes(w))) throw new Error('after the brush the prompt says ' + say());`;

/**
 * ... and the bell rung from in front of it, facing it (`facing` turns away from it), so that the hand
 * comes down to the rim that way: across the hole, or out over the donut from the Pass (render/ending.ts);
 * then `view` sets the camera and the ending plays on to `secs` seconds from the bell (content/ending.ts).
 */
/**
 * Frames cost the time here: a software-drawn frame of the High preset takes most of a second, and the
 * stagings built on RUNG drew about 340 of them (job M6-33). The simulation steps through every frame all the
 * same; only the drawing is thinned, one frame in `RUNG_DRAW_EVERY`, and the last always drawn. What the
 * renderer eases by the time it is shown (the camera's turn, the hand, the mirror ball, the confetti) needs
 * drawn frames to settle, so the last `RUNG_TAIL` seconds before the picture are drawn in full (more
 * thinning showed in the pictures; each is within 4% of its pixels and 2% RMSE of the full-draw one). The
 * narrowing of the spotlight is eased by drawn time too, so there it is a few big frames (`spotlit`).
 */
const RUNG_DRAW_EVERY = 10;
const PRE_EVERY = 10;
const RUNG_TAIL = 3;
const RUNG = (secs: number, view = '', facing = 0): string => `${plucked(PRE_EVERY)}
  h.teleport(${0.75 / R_MAJOR}, ${-0.6 / R_TUBE});
  h.look(${-Math.PI / 2 + facing}, 0.1);
  h.draw();
  if (!h.command({ t: 'bell' })) throw new Error('the bell was refused');
  h.advance(0.1, 20, { drawEvery: ${RUNG_DRAW_EVERY} });
  const rung = h.state();
  if (rung.endTick < 0 || !(rung.ending > 0)) throw new Error('the bell did not end the shift: ' + rung.endTick + ', ' + rung.ending);
  ${view}
  h.advance(${Math.max(0, secs - 0.1 - RUNG_TAIL)}, 20, { drawEvery: ${RUNG_DRAW_EVERY} });
  h.advance(${Math.min(secs - 0.1, RUNG_TAIL)}, 20);`;

/** ... the receipt of a shift whose fund paid for every decoration, scrolled to them. */
const PARTY_RECEIPT = `${RUNG(11, `h.grant(${partyMc(PARTY.length - 1)});`)}
  if (h.openScreen() !== 'ending') throw new Error('no receipt after the ending: ' + h.openScreen());
  if (document.querySelectorAll('.receipt-party').length !== ${PARTY.length}) throw new Error('the receipt lists ' + document.querySelectorAll('.receipt-party').length + ' decorations');
  if (document.querySelector('.ending-seconds').classList.contains('hidden')) throw new Error('no Second Helping offered');
  document.querySelector('.receipt-party').scrollIntoView({ block: 'start' });
  h.advance(0.1, 10);`;

/** ... the receipt, come up by itself; `at` names a part of it to scroll to. */
const RECEIPT = (at = ''): string => `${RUNG(11)}
  if (h.openScreen() !== 'ending') throw new Error('no receipt after the ending: ' + h.openScreen());
  ${at ? `document.querySelector(${JSON.stringify(at)}).scrollIntoView({ block: 'start' });` : ''}
  h.advance(0.1, 10);`;

/**
 * Two hours into the reference shift, played on until the next ticket prints:
 * the reference player fills each within minutes, so the rail is as often
 * empty as not.
 */
const TICKET_WAITING = `h.fixture('2h', undefined, { ticket: true });`;

/** ... and the order tickets screen open on it. */
const TICKETS_OPEN = `${TICKET_WAITING}
  h.overlay('none');
  h.screen('tickets');
  h.advance(0.5, 3);
  const st = h.state();
  const cards = document.querySelectorAll('.ticket-card').length;
  const filled = document.querySelectorAll('.spindle-row').length;
  if (cards !== st.rail.length || filled !== st.filled) throw new Error('the screen shows ' + cards + ' tickets on the rail and ' + filled + ' on the spindle, not ' + st.rail.length + ' and ' + st.filled);`;

/** A new shift, the Employee Handbook open: its controls page, a row for every control. */
const HANDBOOK_CONTROLS = `
  h.overlay('none');
  h.screen('handbook');
  h.advance(0.3, 3);
  const v = h.handbook();
  if (v.page !== 'controls') throw new Error('the handbook opened on ' + v.page);
  const rows = document.querySelectorAll('.hb-controls tbody tr').length;
  if (rows < 17) throw new Error('the controls page has ' + rows + ' rows');`;

/**
 * Two hours in, the handbook turned to the busbots' page: every page issued so far has been read
 * but the two issued last, which keep their dot in the index (scrolled to its end to show them).
 */
const HANDBOOK_PAGE = `
  h.fixture('2h');
  h.overlay('none');
  h.screen('handbook');
  h.advance(0.2, 2);
  const issued = h.handbook().issued;
  for (const id of issued.slice(0, -2)) if (!h.handbookTurn(id)) throw new Error('could not turn to ' + id);
  if (!h.handbookTurn('bots')) throw new Error('the busbots page is not issued two hours in');
  h.advance(0.3, 3);
  document.querySelector('.hb-index').scrollTop = 1e6;
  const v = h.handbook();
  if (v.page !== 'bots' || v.unread.length !== 2) throw new Error('on ' + v.page + ', new: ' + v.unread.join(', '));
  if (document.querySelectorAll('.hb-tab .hb-tab-new').length !== 2) throw new Error('the index does not mark the two new pages');
  if (!document.querySelector('.hb-sheet .hb-rule')) throw new Error('no rule on the page');`;

/** Two hours in, at the Pass, the house rules screen open: stars earned, rules in force and on offer. */
const PERKS_OPEN = `${TICKET_WAITING}
  if (!h.command({ t: 'tool', tool: 0 })) throw new Error('could not put the Glazier away');
  h.teleport(0, ${0.6 / R_TUBE});
  h.overlay('none');
  h.screen('perks');
  h.advance(0.5, 10);
  const st = h.state();
  const held = document.querySelectorAll('.perk-card.held').length;
  if (held !== st.perks.length) throw new Error('the screen shows ' + held + ' rules in force, not ' + st.perks.length);
  if (st.stars.earned === 0) throw new Error('no stars two hours in');`;

/** Two hours in, at the Pass, the Lost & Found screen open: what has turned up, zone by zone, and the bonuses in effect. */
const LOSTFOUND_OPEN = `${TICKET_WAITING}
  if (!h.command({ t: 'tool', tool: 0 })) throw new Error('could not put the Glazier away');
  h.teleport(0, ${0.6 / R_TUBE});
  h.overlay('none');
  h.screen('lostfound');
  h.advance(0.5, 10);
  const st = h.state();
  const listed = st.finds.slice(0, -1);
  const taken = listed.filter((f) => f === 2).length;
  const shown = document.querySelectorAll('.lf-zone:not(.lf-unlisted) .lf-tag.taken').length;
  if (shown !== taken) throw new Error('the screen shows ' + shown + ' finds picked up, not ' + taken);
  if (taken === 0) throw new Error('nothing found two hours in');`;

/** Two hours in, at the Pass, the board of commendations open. */
const PLAQUES_OPEN = `${TICKET_WAITING}
  if (!h.command({ t: 'tool', tool: 0 })) throw new Error('could not put the Glazier away');
  h.teleport(0, ${0.6 / geom.R_TUBE});
  h.overlay('none');
  h.screen('plaques');
  h.advance(0.5, 10);
  const badges = ${JSON.stringify(ACHIEVEMENTS.flatMap((a) => (a.badge ? [a.id] : [])))};
  const up = h.state().ach.filter((id) => !badges.includes(id)).length;
  const shown = document.querySelectorAll('.plq-grid .plq-plate.earned').length;
  if (shown !== up) throw new Error('the board shows ' + shown + ' plaques up, not ' + up);
  if (up < 10) throw new Error('only ' + up + ' plaques two hours in');`;

/**
 * The Fan Remote aimed (in hand on foot, or from the Glazier's seat with the camera behind it), 14 m out
 * from the Pass, the camera pointed at the glaze `along` metres ahead and `across` metres to the left:
 * the strip a gust would take shows there. Then `then` runs, with `aim` the input that points the remote
 * the same way. Runs in the page.
 */
const FAN_AIMED = (seat: boolean, along: number, across: number, then = ''): string => `${own([['fan.unlock', 1], ALL_CERTS])}
  const s0 = h.state();
  h.teleport(s0.player.u + 14 / ${R_MAJOR}, s0.player.v + 4 / ${R_TUBE});
  h.play(1, { yaw: 0, aimYaw: 0, aimPitch: -0.2 }, 0);
  if (!h.command({ t: 'tool', tool: ${seat ? 4 : 5} })) throw new Error('tool refused');
  h.overlay('none');
  // the camera swings round behind the Glazier
  for (let i = 0; i < 5; i++) h.play(1, {}, 0.1);
  const p = h.state().player;
  h.lookAt(p.u + ${along} / (${R_MAJOR} + ${R_TUBE} * Math.sin(p.v)), p.v + ${across} / ${R_TUBE});
  h.play(1, {}, 0.05);
  const foot = h.feedback().gustFoot;
  if (foot.shown !== 1 || foot.fill < 1) throw new Error('no strip shown: ' + JSON.stringify(foot));
  const cam = h.state().camera;
  const aim = { yaw: h.state().player.yaw, aimYaw: cam.yaw, aimPitch: cam.pitch };
  ${then}`;

/** ... and a gust called there, a little under half a second on: it lands away from the player. */
const GUST_AWAY = `
  h.play(1, { ...aim, buttons: ${BTN_GUST} }, 0.05);
  for (let i = 0; i < 9; i++) h.play(3, aim, 0.05);
  const f = h.feedback();
  if (f.gustFoot.shown !== 2 || f.winds < 10 || f.gusted < 20) throw new Error('no gust drawn: ' + JSON.stringify(f));`;

/** ... and the staff figure at the wheel gives way round the point the gust would land on (M6-6). */
const STAFF_GIVES_WAY = `
  const seen = h.render();
  if (seen.staffSee !== 1 || !(seen.camAway > 4)) throw new Error('the figure does not give way behind the Glazier: ' + JSON.stringify(seen));`;

/** Pointed far beyond the fan's reach, a press: the reach is drawn round the feet and the hint says why. */
const GUST_FAR = `
  const q = h.state().player;
  h.lookAt(q.u + 34 / (${R_MAJOR} + ${R_TUBE} * Math.sin(q.v)), q.v + 3 / ${R_TUBE});
  const c2 = h.state().camera;
  const far = { yaw: q.yaw, aimYaw: c2.yaw, aimPitch: c2.pitch };
  h.play(1, { ...far, buttons: ${BTN_GUST} }, 0.05);
  h.play(2, far, 0.05);
  const g = h.feedback().gustFoot;
  if (g.reach !== 1 || h.state().fan.gusts !== 0) throw new Error('no reach drawn: ' + JSON.stringify(g));`;

/** A find of zone 3, away from the Pass. */
const FIND_A = FINDS.findIndex((f) => f.id === 'fortuneSlip');
/** The Hair: the last finds row, somewhere in zones 6 to 9. */
const HAIR = FINDS.findIndex((f) => f.hair === true);

/**
 * Every zone certified (bought at the Pass), `prep` run, enough sprinkles gone for the small moments'
 * clocks to have started, the first stars' hints gone, and moment `id` brought due and started (`settle`
 * seconds on: the drip's clock picks it up a few ticks after the rules start it). Then the player is stood
 * `metres` off the spot the moment chose (the drip's, or where the fly came down), on the line back to
 * where they were turned `turn` radians about the spot, looking at it. The mug keeps the bearing it came
 * in on from where the player was when the drip began. Runs in the page.
 */
/**
 * The straggler glow staged: the player 45 m round from the Pass looking back at it, at the edge of a
 * block of tiles cleared ahead (7 tiles deep, 5 across), four of them left with a tenth or less of
 * their sprinkles (share left; 0 is swept clean).
 */
const GLOW_AT = [45 / geom.ringAt(0.05), 0.05] as const;
/** The find the ticket radar's shot points a find ticket at: the tiny screw, 39 m out in zone 4. */
const FIND_SCREW = FINDS.findIndex((f) => f.id === 'tinyScrew');
const GLOW_LEFT: Readonly<Record<string, number>> = { '1,0': 0.06, '3,1': 0.09, '4,-1': 0.05, '6,0': 0.08 };
const GLOW_TILES = Array.from({ length: 7 * 5 }, (_, k) => {
  const [ahead, side] = [Math.floor(k / 5), (k % 5) - 2];
  // tiles are 8 cells each way: step a tile along u (ahead) and across v
  const u = GLOW_AT[0] - (ahead * 8 + 4) * DU;
  const v = GLOW_AT[1] + side * 8 * DV;
  return [geom.tileAt(u, v), GLOW_LEFT[`${ahead},${side}`] ?? 0] as const;
});
const GLOW_NEAREST = GLOW_TILES.find(([, share]) => share > 0)![0];
const GLOW_COUNT = GLOW_TILES.filter(([, share]) => share > 0).length;
/** A colony on the move staged: placed 30 m round from the Pass; every tile in its first reach is swept clean. */
const COLONY_AT = [30 / geom.ringAt(0.05), 0.05] as const;
const COLONY_REACH = [...tilesInRange(COLONY_AT[0], COLONY_AT[1], STAT_DEFAULTS.antRange)];

const momentStage = (id: string, settle: number, metres: number, prep = '', turn = 0): string => `${own([ALL_CERTS])}
  h.overlay('none');
  ${prep}
  h.crewRemove(${Math.max(...MOMENTS.map((m) => m.from)) + 1_000});
  h.advance(9, 2);
  h.momentNow('${id}');
  h.advance(${settle}, 20);
  const mv = h.momentsView();
  ${id === 'mugDrip' ? "if (mv.since < 0) throw new Error('the drip has not begun');" : "if (mv.fly.on === 0) throw new Error('no fly has come down');"}
  const [mu, mvv] = ${id === 'mugDrip' ? 'mv.dripAt' : '[mv.fly.u, mv.fly.v]'};
  const p0 = h.state().player;
  const rc = ${R_MAJOR} + ${R_TUBE} * Math.sin(mvv);
  const du = (p0.u - mu) - 2 * Math.PI * Math.round((p0.u - mu) / (2 * Math.PI));
  const dx = du * rc, dy = (p0.v - mvv) * ${R_TUBE};
  const d = Math.hypot(dx, dy);
  if (d < 0.01) throw new Error('the player is standing on it');
  const tx = dx * Math.cos(${turn}) - dy * Math.sin(${turn}), ty = dx * Math.sin(${turn}) + dy * Math.cos(${turn});
  h.teleport(mu + (tx / d) * ${metres} / rc, mvv + (ty / d) * ${metres} / ${R_TUBE});
  h.lookAt(mu, mvv);`;
/**
 * Every zone certified and the fork fully upgraded; the nine tiles nearest the Hair swept clean by the
 * crew (which uncovers it, unreported), the milestone ceremonies of the sweep let pass; the player `d`
 * metres off it, looking at it, the fork held out if `fork` (every other find marked, so it feels the Hair).
 */
const hairStage = (d: number, fork: boolean): string => `${own([ALL_CERTS, ['fork.range', 3], ['fork.needle', 1], ['fork.readout', 1]])}
  h.overlay('none');
  const [fu, fv] = h.findsView(${HAIR}).lies;
  h.teleport(fu, fv);
  for (let i = 0; i < 9; i++) h.thinTile(0);
  let st = h.state();
  if (st.finds[${HAIR}] !== 1) throw new Error('the sweep left the Hair covered');
  if (st.findMarks[${HAIR}] !== 0) throw new Error('the crew marked the Hair');
  h.advance(12, 2);
  ${fork ? `for (let k = 0; k < st.finds.length; k++) if (k !== ${HAIR}) h.markFind(k);` : ''}
  h.teleport(fu + ${d} / (${R_MAJOR} + ${R_TUBE} * Math.sin(fv)), fv);
  h.lookAt(fu, fv);
  h.advance(0.3, 10);
  ${fork ? `for (let i = 0; i < 4; i++) h.play(10, { buttons: ${BTN_FORK} }, 0.25);` : ''}
  const view = h.findsView(${HAIR});
  if (!view.at) throw new Error('the Hair is not drawn');
  st = h.state();
  if (st.findMarks[${HAIR}] !== 0) throw new Error('the Hair got a marker');
  const others = st.finds.filter((f, k) => f === 1 && k !== ${HAIR}).length;
  if (view.glints !== 0 && others === 0) throw new Error(view.glints + ' glints with only the Hair out');
  ${fork ? `if (!st.fork.out || st.fork.target !== ${HAIR}) throw new Error('the fork does not feel the Hair');
  if (!document.querySelector('.hud-fork.show')) throw new Error('no gauge');` : ''}`;
/** Uncover find A and stand `d` metres from it, looking at it, the world drawn on. */
const BY_FIND_A = (d: number): string => `
  h.uncoverFind(${FIND_A});
  const [fu, fv] = h.findsView(${FIND_A}).lies;
  h.teleport(fu + ${d} / (${R_MAJOR} + ${R_TUBE} * Math.sin(fv)), fv);
  h.lookAt(fu, fv);
  h.advance(0.3, 10);`;

/**
 * The dowsing fork, fully upgraded but for its reach, held out nine metres from find A with the find off to the
 * right (every other find marked, so it feels A). Runs in the page.
 */
const FORK_OUT = `${own([ALL_CERTS, ['fork.range', 1], ['fork.needle', 1], ['fork.readout', 1]])}
  h.overlay('none');
  const n = h.state().finds.length;
  for (let k = 0; k < n; k++) if (k !== ${FIND_A}) h.markFind(k);
  const [fu, fv] = h.findsView(${FIND_A}).lies;
  h.teleport(fu + 9 / (${R_MAJOR} + ${R_TUBE} * Math.sin(fv)), fv);
  h.lookAt(fu, fv);
  const c = h.state().camera;
  h.look(c.yaw + 0.6, -0.3);
  h.advance(0.3, 10);
  for (let i = 0; i < 4; i++) h.play(10, { buttons: ${BTN_FORK} }, 0.25);
  const st = h.state();
  if (!st.fork.out || st.fork.target !== ${FIND_A}) throw new Error('the fork feels nothing');
  if (!document.querySelector('.hud-fork.show')) throw new Error('no gauge');
  if (!document.querySelector('.hud-tool .tool-foot .keycap')) throw new Error('the tool card does not show the fork');`;

/** On foot near the Pass, facing the diner's window and its neon sign: what the time of day changes. Runs in the page. */
const DAY_VIEW = `
  h.overlay('none');
  h.command({ t: 'tool', tool: 0 });
  h.teleport(0.25, 0.02);
  h.look(${(3 * Math.PI) / 2}, 0.1);
  h.draw();`;

/**
 * The diner complete (M6-18): from the spot of DAY_VIEW, turned to the customer at Table 7 across the hole
 * (render/customer.ts; their chest is at azimuth 164 degrees from here, the window's left edge at 181: the view
 * is centred on 172), a little up. Runs in the page.
 */
const DINER_VIEW = `
  h.overlay('none');
  h.command({ t: 'tool', tool: 0 });
  h.teleport(0.25, 0.02);
  h.look(${0.25 + Math.PI / 2 - (172 * Math.PI) / 180}, 0.12);
  h.draw();`;

/**
 * ... and up close: on the outer slope across from Table 7 (9 degrees round from the customer's seat), looking
 * out and up at the mug in front of the customer's right hand and the napkin dispenser beside it. Runs in the page.
 */
const TABLE_VIEW = `
  h.overlay('none');
  h.command({ t: 'tool', tool: 0 });
  h.teleport(${SEAT.az - 0.17}, 0.9);
  h.look(${Math.PI / 2}, 1.05);
  h.draw();`;

/** ... the customer `secs` seconds into a lift of the mug, from close up. Runs in the page. */
const SIP_VIEW = (secs: number, k0: number, k1: number): string => `${TABLE_VIEW}
  h.sip();
  h.advance(${secs}, 20);
  const dv = h.dinerView();
  if (!(dv.lift >= ${k0} && dv.lift <= ${k1})) throw new Error('the mug is not where it should be: ' + JSON.stringify(dv));`;

/**
 * ... during the drip (the small moment): the mug has left the table for the giant hand over the donut, and the
 * customer's right arm has gone out over the counter with it. Runs in the page.
 */
const DRIP_TABLE = `${own([ALL_CERTS])}
  h.crewRemove(${Math.max(...MOMENTS.map((m) => m.from)) + 1_000});
  h.advance(9, 2);
  h.momentNow('mugDrip');
  h.advance(${DRIP_SHOW.mugIn}, 20);
  ${TABLE_VIEW}
  h.advance(0.5, 20);
  const dm = h.momentsView();
  const dd = h.dinerView();
  if (!dm.mug || dd.mug !== 0 || dd.out !== 1) throw new Error('the mug is on the table during the drip: ' + JSON.stringify(dd));`;

/**
 * The art pass (M6-17): two scraper lanes cut beside the Pass, one along +u and one back beside it, a few
 * metres apart from the sprinkled ground round them; then the view from `back` metres behind their start,
 * `side` metres across. Close up, the bead of glaze along the edge of the last pass; far off, the same
 * edge still read as a line. Runs in the page.
 */
const ART_LANES = (back: number, side: number, look: (u0: string, v0: string) => string): string => `${own([['scraper.unlock', 1], ['carry.tub', 4]])}
  if (!h.command({ t: 'tool', tool: 2 })) throw new Error('scraper refused');
  const s0 = h.state();
  const u0 = s0.player.u + 6 / ${R_MAJOR};
  const v0 = s0.player.v + 4 / ${R_TUBE};
  h.teleport(u0, v0);
  h.overlay('none');
  const push = { yaw: 0, aimYaw: 0, aimPitch: -0.5, mf: 1, buttons: ${BTN_USE} };
  for (let i = 0; i < 3; i++) h.play(56, push, 0);
  h.play(20, { yaw: 0, aimYaw: 0, aimPitch: -0.5 }, 0);
  const s1 = h.state();
  h.teleport(s1.player.u, s1.player.v + 1.0 / ${R_TUBE});
  for (let i = 0; i < 2; i++) h.play(40, { yaw: Math.PI, aimYaw: Math.PI, aimPitch: -0.5, mf: 1, buttons: ${BTN_USE} }, 0);
  h.play(20, { yaw: Math.PI, aimYaw: Math.PI, aimPitch: -0.5 }, 0);
  if (!h.command({ t: 'tool', tool: 0 })) throw new Error('tweezers refused');
  h.teleport(u0 - ${back} / ${R_MAJOR}, v0 + ${side} / ${R_TUBE});
  ${look('u0', 'v0')}
  ${SETTLED}`;

/** On the Pass's pad, the cleaned glaze about it and the sprinkled ground beyond: what the glaze reflects. */
const ART_PAD = (yaw: number, pitch: number): string => `h.overlay('none');
  h.command({ t: 'tool', tool: 0 });
  h.teleport(${0.4 / R_MAJOR}, ${1.6 / R_TUBE});
  h.look(${yaw}, ${pitch});
  h.draw();`;

/**
 * The tools in the hand (M6-5): every tool owned, all from one spot 6 m out from the Pass, looking a little down
 * at the sprinkled glaze, so the pictures compare. `tool` is chosen (4, the Glazier, with the first-person
 * camera); the swap settles; then `then` runs, with `look` the input that keeps the view. Runs in the page.
 */
const TOOL_VIEW = (tool: number, then = ''): string => `${own([['fan.unlock', 1], ['fork.unlock', 1], ALL_CERTS])}
  ${tool === 4 ? `h.settings({ rideCamera: 'first' });` : ''}
  const s0 = h.state();
  h.teleport(s0.player.u + 6 / ${R_MAJOR}, s0.player.v + 4 / ${R_TUBE});
  const look = { yaw: 0, aimYaw: 0, aimPitch: -0.35 };
  h.play(1, look, 0);
  if (!h.command({ t: 'tool', tool: ${tool} })) throw new Error('tool ${tool} refused');
  h.look(0, -0.35);
  h.overlay('none');
  for (let i = 0; i < 4; i++) h.play(6, look, 0.1);
  ${then}
  h.play(0, look, 0);`;

/** The fork held out (F) for a second and a half, from TOOL_VIEW. */
const FORK_HELD = `for (let i = 0; i < 6; i++) h.play(15, { ...look, buttons: ${BTN_FORK} }, 0.25);
  if (!h.state().fork.out) throw new Error('the fork is not out');`;

/** Each tool at rest, then caught in its use animation. */
const TOOL_PICTURES: Fixture[] = [
  { name: 'tool-tweezers', stage: TOOL_VIEW(0) },
  {
    name: 'tool-tweezers-use',
    stage: TOOL_VIEW(
      0,
      `const t = h.nearestTarget();
      if (!t) throw new Error('nothing in reach');
      h.look(t.yaw, t.pitch);
      h.play(1, { ...look, aimYaw: t.yaw, aimPitch: t.pitch, buttons: ${BTN_USE} }, 0.04);
      look.aimYaw = t.yaw; look.aimPitch = t.pitch;`,
    ),
  },
  { name: 'tool-brush', stage: TOOL_VIEW(1) },
  {
    // aimed at the glaze within reach, held down until a stroke lands, then 60 ms into its dab
    name: 'tool-brush-use',
    stage: TOOL_VIEW(
      1,
      `h.look(0, -0.62);
      look.aimPitch = -0.62;
      const j0 = h.feedback().jabs;
      for (let i = 0; i < 120 && h.feedback().jabs === j0; i++) h.play(1, { ...look, buttons: ${BTN_USE} }, 1 / 60);
      if (h.feedback().jabs === j0) throw new Error('no stroke');
      h.play(0, { ...look, buttons: ${BTN_USE} }, 0.06);`,
    ),
  },
  { name: 'tool-scraper', stage: TOOL_VIEW(2) },
  { name: 'tool-scraper-use', stage: TOOL_VIEW(2, `for (let i = 0; i < 4; i++) h.play(15, { ...look, mf: 1, buttons: ${BTN_USE} }, 0.25);`) },
  {
    // looking down at the blade as it pushes: the steel and its aqua rail on the glaze
    name: 'tool-scraper-blade',
    stage: TOOL_VIEW(
      2,
      `h.look(0, -0.95);
      look.aimPitch = -0.95;
      for (let i = 0; i < 4; i++) h.play(15, { ...look, mf: 1, buttons: ${BTN_USE} }, 0.25);`,
    ),
  },
  { name: 'tool-vac', stage: TOOL_VIEW(3) },
  { name: 'tool-vac-use', stage: TOOL_VIEW(3, `for (let i = 0; i < 4; i++) h.play(10, { ...look, buttons: ${BTN_USE} }, 1 / 6);`) },
  { name: 'tool-fan', stage: TOOL_VIEW(5) },
  { name: 'tool-fan-use', stage: TOOL_VIEW(5, `h.play(1, { ...look, buttons: ${BTN_GUST} }, 0.06);`) },
  { name: 'tool-fork', stage: TOOL_VIEW(0, FORK_HELD) },
  { name: 'tool-seat-fork', stage: TOOL_VIEW(4, FORK_HELD) },
];

/**
 * Colour-blind mode (M6-13): in each zone, the tweezers on a piece 2.3 m ahead, the pieces as models in the lower
 * half and out to 11 m at the top; the option on or off, the high-contrast reticle on or off. The reticle names the
 * piece the tweezers are on (src/ui/reticledata.ts), in every picture.
 */
const CB_VIEW = (zone: number, cb: boolean, hc = false): string => `${own([ALL_CERTS])}
  h.settings({ colourBlind: ${cb}, highContrastReticle: ${hc} });
  ${IN_ZONE(zone)}
  ${SETTLED}
  h.play(0, look, 0.6);`;

const COLOUR_BLIND: Fixture[] = [
  ...ZONES.flatMap((z) => [
    { name: `cb-zone-${z.id}`, stage: CB_VIEW(z.id, true) },
    { name: `cb-zone-${z.id}-off`, stage: CB_VIEW(z.id, false) },
  ]),
  // Turkish: the reticle's name in the other language
  { name: 'cb-zone-3', locale: 'tr', stage: CB_VIEW(3, true) },
  // Low: pieces are models within 8.5 m, and the painted field draws the patterns beyond
  { name: 'cb-zone-1-low', preset: 'low', stage: CB_VIEW(1, true) },
  { name: 'cb-zone-1-low-off', preset: 'low', stage: CB_VIEW(1, false) },
  // the high-contrast reticle on the palest frosting and on the darkest (the plain one: cb-zone-7-off, cb-zone-10-off)
  { name: 'reticle-contrast-pale', stage: CB_VIEW(7, false, true) },
  { name: 'reticle-contrast-dark', stage: CB_VIEW(10, false, true) },
];

const FIXTURES: Fixture[] = [
  ...TOOL_PICTURES,
  ...COLOUR_BLIND,
  { name: 'clock-in', stage: `h.overlay('start'); h.draw();` },
  { name: 'spawn', stage: `h.overlay('none'); h.draw();` },
  {
    name: 'pluck',
    stage: `${PLUCK_N}
      h.overlay('none');
      pluckN(6);
      const t = h.nearestTarget();
      h.look(t.yaw, t.pitch);
      // the pluck fires on the first tick; draw 70 ms later, mid-flight
      h.play(1, { aimYaw: t.yaw, aimPitch: t.pitch, buttons: ${BTN_USE} }, 0.07);`,
  },
  {
    name: 'pouch-full',
    stage: `${PLUCK_N}
      h.overlay('none');
      pluckN(20);
      h.draw();`,
    settle: true,
  },
  {
    name: 'pouring',
    stage: `${PLUCK_N}
      h.overlay('none');
      pluckN(20);
      h.teleport(${(chute.x + 1.05) / R_MAJOR}, ${(chute.y + 0.75) / R_TUBE});
      // face the funnel's mouth, a little below eye height
      h.look(${Math.atan2(-0.75, -1.05)}, -0.22);
      // pour in short steps with a frame after each, so the stream is in the air
      for (let i = 0; i < 16; i++) h.play(3, { buttons: ${BTN_POUR} }, 0.05);`,
  },
  {
    name: 'horizon',
    stage: `h.overlay('none');
      h.teleport(0.25, 0.02);
      h.look(0.0, -0.06);
      h.draw();`,
  },
  // time of day follows progress: the same view at the Pass in each stage (the reference player's shift)
  { name: 'day-morning', stage: DAY_VIEW, settle: true },
  { name: 'day-lunch', stage: `h.fixture('2h'); ${DAY_VIEW}`, settle: true },
  { name: 'day-golden', stage: `h.fixture('3h'); ${DAY_VIEW}`, settle: true },
  { name: 'day-closing', stage: `h.fixture('4h'); ${DAY_VIEW}`, settle: true },
  // the diner complete (M6-18): the customer at Table 7 across the room in each time of day; up close, the mug
  // and the napkin dispenser on the table, the customer lifting the mug (half way, at the mouth), and the table
  // while the drip has the mug; the glaze reflecting them; the giant hand at the ending, in the closing light
  { name: 'diner-morning', stage: DINER_VIEW, settle: true },
  { name: 'diner-lunch', stage: `h.fixture('2h'); ${DINER_VIEW}`, settle: true },
  { name: 'diner-golden', stage: `h.fixture('3h'); ${DINER_VIEW}`, settle: true },
  { name: 'diner-closing', stage: `h.fixture('4h'); ${DINER_VIEW}`, settle: true },
  { name: 'diner-table', stage: TABLE_VIEW, settle: true },
  { name: 'diner-lift', stage: SIP_VIEW(1.5, 0.3, 0.7) },
  { name: 'diner-sip', stage: SIP_VIEW(4.0, 1, 1) },
  { name: 'diner-drip', stage: DRIP_TABLE },
  {
    name: 'diner-reflection',
    stage: `h.fixture('last'); h.overlay('none'); h.command({ t: 'tool', tool: 0 });
      h.teleport(${SEAT.az - 0.09}, 0);
      h.look(${Math.PI / 2}, -0.35);
      h.draw();`,
    settle: true,
  },
  { name: 'diner-hand', stage: RUNG(2.0, 'h.look(-Math.PI / 2, 0.15);') },
  // the art pass (M6-17): the edge of the last pass close up and from across the zone, cleaned zones meeting
  // at their boundaries, the cleaned glaze at the Pass and the room it reflects
  { name: 'art-edge', stage: ART_LANES(2.5, 0.5, () => 'h.look(0, -0.38);') },
  { name: 'art-edge-far', stage: ART_LANES(9, 0.5, (u0, v0) => `h.lookAt(${u0} + 3 / ${R_MAJOR}, ${v0} + 0.5 / ${R_TUBE}, 0.04);`) },
  { name: 'art-zones', stage: `h.fixture('2h'); h.overlay('none'); h.command({ t: 'tool', tool: 0 }); h.look(Math.PI, -0.1); ${SETTLED}` },
  { name: 'art-glaze', stage: ART_PAD(0, -0.6) },
  { name: 'art-room', stage: ART_PAD(Math.PI / 2, 0.5) },
  // Last Call: a beacon over every patch left, every patch glowing, the banner; the map lists them, nearest first
  { name: 'last-call', stage: LAST_CALL_VIEW, settle: true },
  { name: 'last-call-map', stage: LAST_CALL_MAP, settle: true },
  { name: 'last-call-map-tr', locale: 'tr', stage: LAST_CALL_MAP, settle: true },
  // ... with far more than 512 patches left: a beacon over every one, a mark on the map for every one
  { name: 'last-call-many', stage: MANY_LEFT_VIEW, settle: true },
  { name: 'last-call-many-map', stage: MANY_LEFT_MAP, settle: true },
  // the last sprinkle: called home; the light narrowed to a spotlight and the counter at 1; plucked, the silence, the bell
  // the protected sprinkle and its sign, there from the first minute of a new shift
  {
    name: 'last-sign',
    stage: `h.overlay('none');
      const at = h.state().lastAt;
      h.lookAt(at[0], at[1], 0.04);
      h.advance(0.5, 10);
      if (h.state().tick > 60 * ${TICK_HZ}) throw new Error('not in the first minute: tick ' + h.state().tick);
      if (h.state().remaining !== ${geom.TOTAL_SPRINKLES}) throw new Error('not a new shift');`,
    settle: true,
  },
  { name: 'last-one', stage: CALL_HOME, settle: true },
  { name: 'last-spot', stage: SPOTLIT, settle: true },
  // another tool in hand by the last one: the prompt names the tweezers, and using it says only they take it
  { name: 'last-tweezers', stage: TWEEZERS_ONLY, settle: true },
  { name: 'last-tweezers-tr', locale: 'tr', stage: TWEEZERS_ONLY, settle: true },
  { name: 'last-plucked', stage: PLUCKED, settle: true },
  // the ending: the hand comes down to the rim, the plate goes up (the room drops away round it), the last
  // ticket prints, and the receipt comes up with the credits on it
  { name: 'ending-reach', stage: RUNG(1.6, 'h.look(-Math.PI / 2, 0.15);') },
  { name: 'ending-held', stage: RUNG(4.0, 'h.look(-Math.PI / 2, 0.1);') },
  { name: 'ending-lift', stage: RUNG(5.5, 'h.look(-Math.PI / 2 + 0.25, 0.1);') },
  { name: 'ending-letgo', stage: RUNG(9.0, 'h.look(-Math.PI / 2, 0.25);') },
  // rung facing out over the donut: the rim is close, and the hand is drawn smaller to look the same size
  { name: 'ending-near', stage: RUNG(2.0, 'h.look(Math.PI / 2, 0.25);', Math.PI) },
  { name: 'ending-ticket', stage: RUNG(9.4, 'h.look(-Math.PI / 2 + 0.05, -0.3);') },
  { name: 'ending-ticket-tr', locale: 'tr', stage: RUNG(9.4, 'h.look(-Math.PI / 2 + 0.05, -0.3);') },
  { name: 'ending-receipt', stage: RECEIPT() },
  { name: 'ending-receipt-tr', locale: 'tr', stage: RECEIPT() },
  { name: 'ending-graph', stage: RECEIPT('.receipt-graph') },
  { name: 'ending-credits', stage: RECEIPT('.receipt-credit-maker') },
  // The bell rung with every decoration the Staff Party Fund pays for up: bunting, balloons on the bell,
  // lights along the rail, the banner and the mirror ball on their gantry, the cake on the Time Clock,
  // records in the jukebox, and the confetti thrown, seen from the open side of the Pass (the bell rung
  // facing away, so the hand comes down behind the camera).
  {
    name: 'ending-party',
    stage: RUNG(
      1.5,
      `h.grant(${partyMc(PARTY.length - 1)});
      h.teleport(${-0.3 / geom.R_MAJOR}, ${1.9 / geom.R_TUBE});
      h.look(-Math.PI / 2 + 0.1, 0.22);`,
      Math.PI,
    ),
  },
  // ... and rung facing the bell with every decoration up, the plate lifted: the party stands clear of the
  // way across the hole that the hand comes down (render/party.ts), so the hand and the plate stay in view.
  {
    name: 'ending-lift-party',
    stage: `${RUNG(
      5.5,
      `h.grant(${partyMc(PARTY.length - 1)});
      h.look(-Math.PI / 2 + 0.1, 0.1);`,
    )}
  if (h.state().party !== ${PARTY.length}) throw new Error('decorations up: ' + h.state().party);
  // every decoration drawn (the confetti is counted apart), and the hand
  const drawn = h.render();
  if (drawn.partyShown !== ${PARTY.length - 1} || drawn.confetti !== 1 || drawn.endHand !== 1) throw new Error('drawn: ' + drawn.partyShown + ' decorations, confetti ' + drawn.confetti + ', the hand ' + drawn.endHand);`,
  },
  // ... and the receipt: the decorations listed under the fund, the plaques, and a Second Helping offered.
  { name: 'ending-receipt-party', stage: PARTY_RECEIPT },
  { name: 'ending-receipt-party-tr', locale: 'tr', stage: PARTY_RECEIPT },
  {
    name: 'edge',
    stage: `h.overlay('none');
      const v0 = ${V_MAX} - 4.5 / ${R_TUBE};
      const ring = ${R_MAJOR} + ${R_TUBE} * Math.sin(${V_MAX});
      const count = Math.round((2 * Math.PI * ring) / 45);
      h.teleport((0.5 / count) * 2 * Math.PI + 1.2 / ring, v0);
      h.look(Math.PI / 2 + 0.15, -0.12);
      h.draw();`,
  },
  {
    name: 'shift-tr',
    locale: 'tr',
    stage: `${PLUCK_N}
      h.overlay('none');
      pluckN(20);
      h.teleport(${(chute.x + 1.0) / R_MAJOR}, ${(chute.y + 0.7) / R_TUBE});
      h.play(200, { buttons: ${BTN_POUR} }, 0);
      pluckN(4);
      h.look(-2.4, -0.25);
      h.draw();`,
    settle: true,
  },
  // --- M2: the economy ---------------------------------------------------------
  { name: 'catalog', stage: CATALOG },
  { name: 'catalog-tr', locale: 'tr', stage: CATALOG },
  {
    name: 'placing',
    stage: `${BUY}${OUT_THERE}
      h.grant(5_000_000);
      buy('carry.apron', 4); buy('legs.permits');
      h.teleport(u0, v0);
      h.look(0, -0.55);
      h.overlay('none');
      h.startPlacing('inlet');
      h.advance(0.3, 6);
      if (!h.placed().ghost) throw new Error('no placement ghost');`,
  },
  {
    name: 'inlet',
    stage: `${BUY}${OUT_THERE}
      h.grant(5_000_000);
      buy('carry.apron', 4); buy('legs.permits');
      if (!h.command({ t: 'place', kind: 'inlet', u: u0 + 3 / ${R_MAJOR}, v: v0 })) throw new Error('inlet refused');
      h.teleport(u0, v0);
      h.look(0, -0.3);
      h.overlay('none');
      h.advance(0.3, 6);`,
  },
  {
    name: 'ants',
    stage: `${BUY}
      h.grant(50_000_000);
      buy('paper.cert'); buy('crew.ants');
      const s0 = h.state();
      const u0 = s0.player.u + 5 / ${R_MAJOR};
      const v0 = s0.player.v - 3 / ${R_TUBE};
      if (!h.command({ t: 'place', kind: 'colony', u: u0, v: v0 })) throw new Error('colony refused');
      h.stepTicks(600, {});
      h.teleport(u0 - 3 / ${R_MAJOR}, v0 + 0.6 / ${R_TUBE});
      h.look(-0.2, -0.45);
      h.overlay('none');
      // past one refresh of the heads-up rates panel (once a second), which shows once there is a crew
      h.advance(1.2, 5);
      if (h.placed().trails < 1) throw new Error('no ant trail drawn');
      if (document.querySelector('.hud-panel')?.classList.contains('hidden') !== false) throw new Error('no rates panel');`,
  },
  {
    name: 'brush',
    stage: `${BUY}
      h.grant(3_000_000);
      buy('tweezers.speed'); buy('carry.apron'); buy('brush.unlock');
      if (!h.command({ t: 'tool', tool: 1 })) throw new Error('brush refused');
      h.look(0.3, -0.62);
      h.overlay('none');
      for (let i = 0; i < 4; i++) h.play(10, { aimYaw: 0.3, aimPitch: -0.62, buttons: ${BTN_USE} }, 1 / 6);
      h.play(1, { aimYaw: 0.3, aimPitch: -0.62, buttons: ${BTN_USE} }, 0.05);`,
  },
  {
    name: 'scraper',
    stage: `${BUY}
      h.grant(900_000_000);
      buy('paper.cert'); buy('carry.apron', 5); buy('carry.tub', 4); buy('tweezers.speed');
      buy('brush.unlock'); buy('brush.radius', 4); buy('scraper.unlock');
      if (!h.command({ t: 'tool', tool: 2 })) throw new Error('scraper refused');
      const s0 = h.state();
      h.teleport(s0.player.u + 6 / ${R_MAJOR}, s0.player.v + 4 / ${R_TUBE});
      h.overlay('none');
      // one lane along +u (a frame at the start, two on the way, one at the end) ...
      const push = { yaw: 0, aimYaw: 0, aimPitch: -0.5, mf: 1, buttons: ${BTN_USE} };
      h.play(1, push, 0.05);
      for (let i = 0; i < 3; i++) h.play(56, push, 0.2);
      h.play(20, { yaw: 0, aimYaw: 0, aimPitch: -0.5 }, 0.05);
      if (h.placed().lane < 3) throw new Error('the lane guide remembers no lane');
      // ... then a step across and back the other way, looking down at the blade
      const s1 = h.state();
      h.teleport(s1.player.u, s1.player.v + 1.0 / ${R_TUBE});
      h.look(Math.PI, -0.95);
      for (let i = 0; i < 3; i++) h.play(6, { yaw: Math.PI, aimYaw: Math.PI, aimPitch: -0.95, mf: 1, buttons: ${BTN_USE} }, 0.1);`,
  },
  {
    // Two minutes that differ: the player plucks a pouchful and stops, the ants
    // start a minute in. Both trend arrows show (you down, ants up).
    name: 'timeclock',
    stage: `${PLUCK_N}${BUY}
      h.grant(50_000_000);
      buy('paper.cert'); buy('crew.ants');
      const s0 = h.state();
      pluckN(20);
      h.stepTicks(65 * 60 - (h.state().tick - s0.tick), {});
      if (!h.command({ t: 'place', kind: 'colony', u: s0.player.u + 5 / ${R_MAJOR}, v: s0.player.v - 3 / ${R_TUBE} })) throw new Error('colony refused');
      h.stepTicks(60 * 60, {});
      h.overlay('none');
      h.screen('clock');
      h.advance(1.2, 4);
      if (document.querySelectorAll('.clock-trend.trend-up svg, .clock-trend.trend-down svg').length !== 2) throw new Error('no trend arrows');`,
  },
  // --- M3: logistics and crew --------------------------------------------------
  {
    // The vac held down for two thirds of a second: the cone on the glaze, the
    // nearest sprinkles gone, pieces in the air on their way into the nozzle.
    name: 'vac',
    stage: `${own([['vac.unlock', 1]])}
      const s0 = h.state();
      h.teleport(s0.player.u + 6 / ${R_MAJOR}, s0.player.v + 4 / ${R_TUBE});
      h.play(1, { yaw: 0, aimYaw: 0, aimPitch: -0.42 }, 0);
      if (!h.command({ t: 'tool', tool: 3 })) throw new Error('vac refused');
      h.look(0, -0.42);
      h.overlay('none');
      const pull = { yaw: 0, aimYaw: 0, aimPitch: -0.42, buttons: ${BTN_USE} };
      for (let i = 0; i < 4; i++) h.play(10, pull, 1 / 6);
      h.play(1, pull, 0.06);
      if (h.feedback().pulls < 8) throw new Error('no pulled pieces drawn');`,
  },
  {
    // The Glazier after two seconds of driving, seen from behind (the default camera).
    name: 'glazier',
    stage: `${own([['ride.unlock', 1], ALL_CERTS])}
      const s0 = h.state();
      h.teleport(s0.player.u + 8 / ${R_MAJOR}, s0.player.v + 5 / ${R_TUBE});
      h.play(1, { yaw: 0.25, aimYaw: 0.25, aimPitch: -0.3 }, 0);
      if (!h.command({ t: 'tool', tool: 4 })) throw new Error('ride refused');
      h.look(0.25, -0.3);
      h.overlay('none');
      const drive = { yaw: 0.25, aimYaw: 0.25, aimPitch: -0.3, mf: 1 };
      for (let i = 0; i < 6; i++) h.play(20, drive, 1 / 3);
      h.play(1, drive, 0.05);`,
  },
  {
    // The same from the seat, with the first-person camera chosen in settings.
    name: 'glazier-seat',
    stage: `${own([['ride.unlock', 1], ALL_CERTS])}
      h.settings({ rideCamera: 'first' });
      const s0 = h.state();
      h.teleport(s0.player.u + 8 / ${R_MAJOR}, s0.player.v + 5 / ${R_TUBE});
      h.play(1, { yaw: 0.25, aimYaw: 0.25, aimPitch: -0.45 }, 0);
      if (!h.command({ t: 'tool', tool: 4 })) throw new Error('ride refused');
      h.look(0.25, -0.45);
      h.overlay('none');
      const drive = { yaw: 0.25, aimYaw: 0.25, aimPitch: -0.45, mf: 1 };
      for (let i = 0; i < 6; i++) h.play(20, drive, 1 / 3);
      h.play(1, drive, 0.05);`,
  },
  {
    // The staff figure at the wheel from the side (M6-6): the Glazier driven two seconds, then the camera
    // turned a quarter round to look across it from its right.
    name: 'staff-side',
    stage: `${own([['ride.unlock', 1], ALL_CERTS])}
      const s0 = h.state();
      h.teleport(s0.player.u + 8 / ${R_MAJOR}, s0.player.v + 5 / ${R_TUBE});
      h.play(1, { yaw: 0.25, aimYaw: 0.25, aimPitch: -0.3 }, 0);
      if (!h.command({ t: 'tool', tool: 4 })) throw new Error('ride refused');
      h.look(0.25, -0.3);
      h.overlay('none');
      const drive = { yaw: 0.25, aimYaw: 0.25, aimPitch: -0.3, mf: 1 };
      for (let i = 0; i < 6; i++) h.play(20, drive, 1 / 3);
      const side = { yaw: 0.25 + Math.PI / 2, aimYaw: 0.25 + Math.PI / 2, aimPitch: -0.22, mf: 1 };
      h.look(side.yaw, side.aimPitch);
      h.play(1, side, 0.05);`,
  },
  // From the Glazier's seat, the camera behind it, the Fan Remote pointed at the glaze 15 m straight ahead (M6-6):
  // the reticle, and the gust's landing point under it, just over the driver's paper hat.
  // The figure gives way round that point (render/vehicles.ts, STAFF_SEE): the head keeps its outline, the glaze shows
  // through the reticle (measured in tests/rules/staff.test.ts).
  { name: 'staff-aim', stage: FAN_AIMED(true, 15, 0, STAFF_GIVES_WAY) },
  // ... and 12 m ahead, 5 m to the left: the camera a little round to the side.
  { name: 'staff-aim-left', stage: FAN_AIMED(true, 12, 5, STAFF_GIVES_WAY) },
  {
    // The ending watched from the Glazier's seat (M6-6): the reference shift's last one plucked, the Glazier
    // chosen in front of the bell and the bell rung from the seat, the camera behind it; the plate up at
    // 5.5 s, the staff figure at the wheel in front of the hand across the hole. Drawn as thinly as RUNG's
    // stagings, and for the same reason (above it).
    name: 'staff-ending',
    stage: `${plucked(PRE_EVERY)}
      h.teleport(${0.75 / R_MAJOR}, ${-0.6 / R_TUBE});
      const face = { yaw: ${-Math.PI / 2}, aimYaw: ${-Math.PI / 2}, aimPitch: 0.1 };
      h.look(face.yaw, face.aimPitch);
      h.play(1, face, 0);
      if (!h.command({ t: 'tool', tool: 4 })) throw new Error('ride refused');
      for (let i = 0; i < 5; i++) h.play(1, face, 0.1);
      if (!h.command({ t: 'bell' })) throw new Error('the bell was refused from the seat');
      h.advance(0.1, 20, { drawEvery: ${RUNG_DRAW_EVERY} });
      const rung = h.state();
      if (rung.endTick < 0 || !(rung.ending > 0)) throw new Error('the bell did not end the shift: ' + rung.endTick + ', ' + rung.ending);
      h.look(${-Math.PI / 2 + 0.2}, 0.12);
      h.advance(${5.4 - RUNG_TAIL}, 20, { drawEvery: ${RUNG_DRAW_EVERY} });
      h.advance(${RUNG_TAIL}, 20);
      const r = h.render();
      if (r.endHand !== 1 || !(r.camAway > 4)) throw new Error('not the hand from behind the Glazier: ' + JSON.stringify(r));`,
  },
  {
    // A suction post half a minute after it was set down: the cleared circle
    // growing round it, pieces skidding in to its intake.
    name: 'post',
    stage: `${own([['crew.posts', 1]])}
      ${RATES_PAST}
      const s0 = h.state();
      const u0 = s0.player.u + 9 / ${R_MAJOR};
      const v0 = s0.player.v + 3 / ${R_TUBE};
      if (!h.command({ t: 'place', kind: 'post', u: u0, v: v0 })) throw new Error('post refused');
      h.stepTicks(1800, {});
      h.teleport(u0 - 4 / ${R_MAJOR}, v0 - 2.5 / ${R_TUBE});
      h.look(Math.atan2(2.5, 4), -0.25);
      h.overlay('none');
      for (let i = 0; i < 8; i++) h.play(4, {}, 1 / 15);
      if (h.feedback().pulls < 3) throw new Error('no pieces pulled into the post');`,
  },
  {
    // Two busbots put on the blocks just out from the Pass, sixteen seconds in.
    name: 'busbots',
    stage: `${own([['crew.fleet', 2], ALL_CERTS])}
      const s0 = h.state();
      const u1 = s0.player.u + 30 / ${R_MAJOR};
      const col = ((Math.floor(u1 / ${DU}) % ${GU}) + ${GU}) % ${GU};
      const row = Math.floor((s0.player.v + ${V_MAX}) / ${DV});
      const b = Math.floor(row / 64) * ${BLOCKS_U} + Math.floor(col / 64);
      if (!h.command({ t: 'assign', bot: 0, block: b })) throw new Error('assign refused');
      if (!h.command({ t: 'assign', bot: 1, block: b + 1 })) throw new Error('assign refused');
      // sixteen seconds in: the hopper is not full yet, so the bot is still on its first lane
      h.stepTicks(960, {});
      h.draw();
      const at = h.crew().bots[0].at;
      if (!at) throw new Error('bot 0 not drawn');
      if (h.crew().bots[0].trip > 0) throw new Error('bot 0 already on its way to unload');
      // stand a few metres ahead of it, looking back down the lane it has swept
      h.teleport(at.u + 4.5 / ${R_MAJOR}, at.v - 1.6 / ${R_TUBE});
      h.look(Math.atan2(1.6, -4.5), -0.32);
      h.overlay('none');
      for (let i = 0; i < 3; i++) h.play(6, {}, 0.1);`,
  },
  {
    // The zipline's tower on the inner equator, its cable running off across the hole.
    name: 'zipline',
    stage: `${own([['legs.zipline', 1]])}
      const va = ${(TRAVEL.zipAnchors[0].vDeg * Math.PI) / 180};
      const ua = ${(TRAVEL.zipAnchors[0].uDeg * Math.PI) / 180};
      const ring = ${R_MAJOR} + ${R_TUBE} * Math.sin(va);
      h.teleport(ua + 9 / ring, va + 3 / ${R_TUBE});
      h.look(Math.atan2(-3, -9), 0.16);
      h.overlay('none');
      h.advance(0.3, 6);`,
  },
  {
    // Forty per cent of the way across the hole on the zipline.
    name: 'zip-ride',
    stage: `${own([['legs.zipline', 1]])}
      const va = ${(TRAVEL.zipAnchors[0].vDeg * Math.PI) / 180};
      const ua = ${(TRAVEL.zipAnchors[0].uDeg * Math.PI) / 180};
      const ring = ${R_MAJOR} + ${R_TUBE} * Math.sin(va);
      h.teleport(ua + 1.5 / ring, va);
      h.look(Math.PI, 0.1);
      if (!h.command({ t: 'zip' })) throw new Error('zip refused');
      h.overlay('none');
      for (let i = 0; i < 4; i++) h.play(24, {}, 0.4);`,
  },
  {
    // The map two hours into the reference shift: the whole placemat, the cursor on the first busbot.
    name: 'map',
    stage: `${MAP_OPEN}
      h.mapPoint(bot.x, bot.y);
      h.advance(0.3, 3);`,
  },
  // Zoomed in, the first busbot being given a block.
  { name: 'map-assign', stage: MAP_ASSIGN },
  { name: 'map-assign-tr', locale: 'tr', stage: MAP_ASSIGN },
  // The Time Clock two hours in: a row for the player and one for each crew at work.
  { name: 'timeclock-crew', stage: CLOCK_CREW },
  { name: 'timeclock-crew-tr', locale: 'tr', stage: CLOCK_CREW },
  { name: 'away', stage: AWAY },
  { name: 'away-tr', locale: 'tr', stage: AWAY },
  // At work two hours in: the heads-up panel with every crew's rate.
  {
    name: 'hud-crew',
    stage: `h.fixture('2h');
      h.overlay('none');
      h.advance(1.2, 4);
      // the player and the three crews, and "Other" only when the flies or a small moment earned in the last minute
      const who = [...document.querySelectorAll('.panel-row')].map((e) => e.dataset.who);
      const want = ['you', 'ants', 'bots', 'posts', ...(who.includes('other') ? ['other'] : [])];
      if (JSON.stringify(who) !== JSON.stringify(want)) throw new Error('the panel rows are ' + JSON.stringify(who));`,
  },
  // The break card two hours in: the pause menu, and the world standing still under it (D123).
  { name: 'pause', stage: PAUSE, settle: true },
  { name: 'pause-tr', locale: 'tr', stage: PAUSE, settle: true },
  // The click-to-resume prompt alone: the pointer lost without a break, the world running.
  { name: 'prompt', stage: PROMPT, settle: true },
  // --- M4: systems ---------------------------------------------------------------
  // The first seconds of a shift: the tutorial's first ticket on the rail, and its prompt.
  {
    name: 'rail',
    stage: `h.overlay('none');
      h.play(2, {}, 0);
      h.advance(0.6, 4);
      const checks = document.querySelectorAll('.hud-rail .check').length;
      if (checks !== 1) throw new Error('the rail shows ' + checks + ' tickets, not the first one');
      const prompt = document.querySelector('.hud-prompt');
      if (!prompt.checkVisibility({ visibilityProperty: true }) || !/pluck/.test(prompt.textContent)) throw new Error('no prompt for the first ticket: ' + prompt.textContent);`,
  },
  // Two hours in: the rail as it stands, a swap button on each ticket, the spindle below.
  { name: 'tickets', stage: TICKETS_OPEN },
  { name: 'tickets-tr', locale: 'tr', stage: TICKETS_OPEN },
  // The checks hanging at the Pass two hours in: the order that started it all, then the rail.
  {
    name: 'pass-rail',
    stage: `${TICKET_WAITING}
      // off the Glazier, on foot in front of the rail
      if (!h.command({ t: 'tool', tool: 0 })) throw new Error('could not put the Glazier away');
      h.overlay('none');
      h.teleport(0, ${-0.7 / R_TUBE});
      h.look(${-Math.PI / 2}, -0.12);
      // ten frames a second, as the game's own longest frame: at three, the hand's change of tool never ends
      h.advance(0.5, 10);`,
  },
  // The house rules screen two hours in: the stars to spend, the rules in force, on offer and still to come.
  { name: 'perks', stage: PERKS_OPEN },
  { name: 'perks-tr', locale: 'tr', stage: PERKS_OPEN },
  // The first milestone: the ticket banner under the counter, the first star beside the wages, and the
  // hint about the chalkboard waiting below the banner.
  {
    name: 'milestone',
    stage: `h.overlay('none');
      h.crewRemove(1000);
      h.advance(0.6, 10);
      const banner = document.querySelector('.hud-banner');
      if (!banner.checkVisibility({ visibilityProperty: true })) throw new Error('no banner');
      const hint = document.querySelector('.hint.show');
      if (!hint) throw new Error('no hint about the first star');
      const b = banner.getBoundingClientRect();
      const k = hint.getBoundingClientRect();
      if (k.top < b.bottom) throw new Error('the hint is under the banner');`,
  },
  // The house rules chalkboard at the Pass two hours in: the stars to spend and the rules in force, chalked.
  {
    name: 'pass-board',
    stage: `${TICKET_WAITING}
      if (!h.command({ t: 'tool', tool: 0 })) throw new Error('could not put the Glazier away');
      h.overlay('none');
      // just out of its reach (no prompt over it), looking down at the slate
      h.teleport(${(passProp('board').x + 2.0 * Math.cos(passProp('board').facing)) / R_MAJOR}, ${(passProp('board').y + 2.0 * Math.sin(passProp('board').facing)) / R_TUBE});
      h.look(${passProp('board').facing + Math.PI}, -0.42);
      h.advance(0.5, 10);`,
  },
  // A find just picked up: the Lost & Found card sliding in, the find rising toward the eye and turning.
  {
    name: 'find-card',
    stage: `${own([ALL_CERTS])}
      h.overlay('none');
      ${BY_FIND_A(1.2)}
      if (!h.command({ t: 'takeFind', find: ${FIND_A} })) throw new Error('could not pick it up');
      h.advance(0.45, 20);
      if (!document.querySelector('.find-card.show')) throw new Error('no card');
      if (h.findsView().lifting !== 1) throw new Error('nothing rising');`,
  },
  // Two hours in, the Lost & Found screen: what has turned up so far, zone by zone, the bonuses in effect.
  { name: 'lostfound', stage: LOSTFOUND_OPEN },
  { name: 'lostfound-tr', locale: 'tr', stage: LOSTFOUND_OPEN },
  // The first sprinkle plucked: its plaque slides in at the top right on a brass plate.
  {
    name: 'plaque-card',
    stage: `h.overlay('none');
      for (let i = 0; i < 20 && h.state().removed === 0; i++) {
        const tg = h.nearestTarget();
        if (!tg) throw new Error('nothing within reach');
        h.look(tg.yaw, tg.pitch);
        h.play(22, { aimYaw: tg.yaw, aimPitch: tg.pitch, buttons: ${BTN_USE} }, 1 / 60);
      }
      h.advance(0.5, 20);
      if (!document.querySelector('.plaque-card.show')) throw new Error('no plaque card');`,
  },
  // Two hours in, the board of commendations: the plaques up so far with their lines, the rest saying how.
  { name: 'plaques', stage: PLAQUES_OPEN },
  { name: 'plaques-tr', locale: 'tr', stage: PLAQUES_OPEN },
  // The board at the Pass two hours in: a brass plate for each plaque up, the dull places still waiting.
  {
    name: 'pass-plaques',
    stage: `${TICKET_WAITING}
      if (!h.command({ t: 'tool', tool: 0 })) throw new Error('could not put the Glazier away');
      h.overlay('none');
      // just out of its reach (no prompt over it), looking at the board
      h.teleport(${(passProp('plaques').x + 2.1 * Math.cos(passProp('plaques').facing)) / geom.R_MAJOR}, ${(passProp('plaques').y + 2.1 * Math.sin(passProp('plaques').facing)) / geom.R_TUBE});
      h.look(${passProp('plaques').facing + Math.PI}, 0.02);
      h.advance(0.5, 10);
      const up = h.state().ach.length;
      if (h.render().plates !== up) throw new Error(h.render().plates + ' plates drawn for ' + up + ' plaques');
      if (up < 10) throw new Error('only ' + up + ' plaques two hours in');`,
  },
  // The shelf at the Pass two hours in, with what has been picked up so far standing on it.
  {
    name: 'pass-shelf',
    stage: `${TICKET_WAITING}
      if (!h.command({ t: 'tool', tool: 0 })) throw new Error('could not put the Glazier away');
      h.overlay('none');
      // just out of its reach (no prompt over it), looking at the boards
      h.teleport(${(passProp('shelf').x + 2.0 * Math.cos(passProp('shelf').facing)) / R_MAJOR}, ${(passProp('shelf').y + 2.0 * Math.sin(passProp('shelf').facing)) / R_TUBE});
      h.look(${passProp('shelf').facing + Math.PI}, -0.36);
      h.advance(0.5, 10);
      const fv = h.findsView();
      if (fv.shelved < 5) throw new Error('only ' + fv.shelved + ' finds on the shelf two hours in');`,
  },
  // A new shift, the Employee Handbook open on its first page: every control as it is bound now.
  { name: 'handbook', stage: HANDBOOK_CONTROLS },
  { name: 'handbook-tr', locale: 'tr', stage: HANDBOOK_CONTROLS },
  // Page 3 of a new shift's handbook: the employment contract, its arithmetic from the tables.
  {
    name: 'handbook-contract',
    stage: `h.overlay('none');
      h.screen('handbook');
      h.advance(0.2, 2);
      if (!h.handbookTurn('contract')) throw new Error('no contract page');
      h.advance(0.3, 3);
      if (!document.querySelector('.hb-sheet').textContent.includes('$314,159.26')) throw new Error('the contract does not do its arithmetic');`,
  },
  // Two hours in: a page issued during the shift (the busbots), management's rule set apart below it,
  // and the two pages issued last still marked new in the index.
  { name: 'handbook-page', stage: HANDBOOK_PAGE },
  { name: 'handbook-page-tr', locale: 'tr', stage: HANDBOOK_PAGE },
  // The dowsing fork, fully upgraded but for its reach, held out nine metres from a find with the find
  // off to the right: the gauge warm, the needle pointing, the distance; the fork in the hand, and on the
  // tool card in place of the tweezers it put away, with what its key does. In Turkish too, for the card.
  { name: 'fork', stage: FORK_OUT },
  { name: 'fork-tr', locale: 'tr', stage: FORK_OUT },
  // The Hair as play leaves it: the nine tiles nearest it swept clean by the crew (who never report it),
  // seen from two and a half metres. It is drawn as thin as a hair, with no glint and no marker.
  { name: 'hair', stage: hairStage(2.5, false) },
  // The same from six metres with the fully upgraded fork held out, the only way to feel it: the Hair all
  // but gone into the glaze, the gauge pointing at it and giving the distance.
  { name: 'hair-far', stage: hairStage(6, true) },
  // The map with a find marked on it, as the fork's pin, a sighting or the crew leave it.
  {
    name: 'map-find',
    stage: `${own([ALL_CERTS])}
      h.overlay('none');
      h.markFind(${FIND_A});
      h.screen('map');
      h.advance(0.5, 3);`,
  },
  // A popping-candy chain 0.15 s after the pluck that set it off, two metres away: pieces popping ring
  // by ring with bursts and sparks, the pieces around them blown off, the clean glaze behind the wave.
  {
    name: 'candy-chain',
    stage: `${own([ALL_CERTS])}
      h.overlay('none');
      h.advance(0.3, 10);
      const pc = h.candyPiece(0, 0, 40);
      if (!pc) throw new Error('no vein of popping candy 40 pieces long');
      h.teleport(pc.u + 2 / (${R_MAJOR} + ${R_TUBE} * Math.sin(pc.v)), pc.v);
      h.lookAt(pc.u, pc.v);
      h.advance(0.3, 10);
      const c = h.state().camera;
      const r0 = h.state().removed;
      for (let i = 0; i < 30 && h.state().removed === r0; i++) h.play(1, { aimYaw: c.yaw, aimPitch: c.pitch, buttons: ${BTN_USE} }, 1 / 60);
      if (h.state().removed === r0) throw new Error('the pluck did not land');
      h.look(c.yaw, c.pitch + 0.3);
      h.advance(0.15, 60);
      const v = h.candyView();
      if (v.bursts === 0 || v.blasts === 0) throw new Error('no chain on screen');`,
  },
  // The mug's drip on its way, seen from 35 m off, round on the side of the handle: the giant hand has
  // brought the coffee mug in over a spot, the light has dimmed, and the drop has let go of the rim.
  {
    name: 'drip-fall',
    stage: `${momentStage('mugDrip', 0.1, 35, '', -0.61)}
      const c = h.state().camera;
      h.look(c.yaw - 0.3, c.pitch + 0.42);
      h.advance(${DRIP_SHOW.detach + 0.7} - h.momentsView().since, 12);
      const m = h.momentsView();
      if (!m.mug || !m.drop || m.dim <= 0) throw new Error('no mug or no drop drawn');`,
  },
  // The drip a moment after it lands, from 7 m: the crown of droplets, the coffee puddle over the tiles it
  // took and the money they paid.
  {
    name: 'drip',
    stage: `${momentStage('mugDrip', 0.1, 7)}
      const c = h.state().camera;
      h.look(c.yaw, c.pitch + 0.15);
      h.advance(${DRIP_FALL_TICKS / TICK_HZ + 0.12} - h.momentsView().since, 12);
      const m = h.momentsView();
      if (m.splash <= 0 || m.puddle <= 0.5) throw new Error('no splash drawn');`,
  },
  // A housefly sitting on the frosting a couple of metres off, as long as it takes; walked up to, it
  // leaves a tip. Out on the open frosting, clear of the Pass.
  {
    name: 'fly',
    stage: `${momentStage('housefly', 1.5, 2.3, `h.teleport(${14 / R_MAJOR}, 0);`)}
      h.advance(8, 2);
      const m = h.momentsView();
      if (!m.drawn || m.flying) throw new Error('no fly sitting on screen');
      if (h.state().fly !== 1) throw new Error('the fly left');`,
  },
  // Straggler glow taken at the Pass (stars from the milestones, enough for the rule): in a block of tiles
  // cleared ahead, four left with a tenth or less, their last sprinkles haloed in gold up close, the tiles
  // golden further off; the clean tiles and the full ones beyond plain.
  {
    name: 'straggler-glow',
    stage: `${own([ALL_CERTS])}
      h.overlay('none');
      h.crewRemove(${removalForRule('stragglerGlow')});
      h.advance(6, 4);
      h.teleport(0, ${0.6 / R_TUBE});
      if (!h.command({ t: 'perk', id: 'stragglerGlow', on: true })) throw new Error('could not take the rule');
      for (const [t, share] of ${JSON.stringify(GLOW_TILES)}) h.thinTile(share, t);
      h.teleport(${GLOW_AT[0]}, ${GLOW_AT[1]});
      h.lookAt(${geom.tileCenterU(GLOW_NEAREST)}, ${geom.tileCenterV(GLOW_NEAREST)});
      const c = h.state().camera;
      h.look(c.yaw, c.pitch + 0.16);
      h.advance(0.5, 4);
      const g = h.render().glowing;
      if (g !== ${GLOW_COUNT}) throw new Error(g + ' tiles glow, not ${GLOW_COUNT}');`,
  },
  // Ticket radar taken at the Pass (stars from the milestones to 200,000 removed, which open a second slot
  // on the rail): a colour ticket for zone 1 and a find ticket on the rail, a find (the tiny screw, 39 m
  // out) uncovered and marked. The player stands 10 m to the side of the find, on its side away from the
  // hole, and 2 m beyond it from the Pass, looking half way between the find and the Pass: the find's mark
  // (Table 2) and, around the Pass, zone 1's (Table 3) and the Pass's own, each named, none running into
  // another. (Seen from the find's other side, zone 1's nearest tile lies almost in line with the Pass:
  // two marks too close together for either name. From 4 m beyond, Table 3's name, turned to its left,
  // came 4.6 px from Table 2's once the compass's figures were tabular, under the 6 px names keep apart;
  // from 2 m there are 38 px, D278.)
  {
    name: 'ticket-radar',
    stage: `${own([ALL_CERTS])}${COMPASS_CLEAR}${RAIL_AS}
      h.overlay('none');
      h.crewRemove(210000);
      h.advance(6, 4);
      h.uncoverFind(${FIND_SCREW}, 'crew');
      h.markFind(${FIND_SCREW});
      railAs(['red200', 'find3']);
      h.teleport(0, ${0.6 / R_TUBE});
      if (!h.command({ t: 'perk', id: 'ticketRadar', on: true })) throw new Error('could not take the rule');
      // where to stand: on the frosting unrolled about the Pass
      const ring = (v) => ${R_MAJOR} + ${R_TUBE} * Math.sin(v);
      const [fu, fv] = h.findsView(${FIND_SCREW}).lies;
      const fx = (fu - 2 * Math.PI * Math.round(fu / (2 * Math.PI))) * ring(fv), fy = fv * ${R_TUBE};
      const fd = Math.hypot(fx, fy);
      const ex = -fx / fd, ey = -fy / fd;
      const px = fx - 2 * ex + 10 * ey, py = fy - 2 * ey - 10 * ex;
      h.teleport(px / ring(py / ${R_TUBE}), py / ${R_TUBE});
      // which way to look: half way between where the find and the Pass lie as seen from there, the way
      // the compass takes its bearings (h.lookAt aims as it does)
      h.lookAt(fu, fv);
      const toFind = h.state().camera.yaw;
      h.lookAt(${SPAWN.x / R_MAJOR}, ${SPAWN.y / R_TUBE});
      const toPass = h.state().camera.yaw;
      h.look(toPass + Math.atan2(Math.sin(toFind - toPass), Math.cos(toFind - toPass)) / 2, -0.15);
      h.advance(0.6, 10);
      const marks = [...document.querySelectorAll('.compass-mark.ticket:not(.hidden), .compass-mark.pass:not(.hidden)')];
      if (marks.length !== 3) throw new Error('the compass shows ' + marks.length + ' of the two ticket marks and the Pass');
      const bare = marks.filter((m) => m.classList.contains('bare'));
      if (bare.length) throw new Error('unnamed on the compass: ' + bare.map((m) => m.textContent).join(', '));
      const clash = compassClash();
      if (clash) throw new Error(clash);`,
  },
  // Colonies on the move: every tile within a colony's reach of a spot 30 m round from the Pass swept
  // clean, then a minute and more with nothing happening (so the rates panel's minute holds none of the
  // staging); a colony placed there, with nothing in reach; the rule taken at the Pass. At the rules'
  // next look for new ground the colony moved itself to the nearest open tile, and its box is on its way
  // there, 45% of the carry gone: seen from two metres beside the way, a little ahead, looking at the
  // box and the file of ants behind it.
  {
    name: 'colony-move',
    stage: `${own([ALL_CERTS, ['crew.ants', 1]])}
      h.overlay('none');
      h.crewRemove(${removalForRule('colonyMove')});
      h.advance(6, 4);
      for (const t of ${JSON.stringify(COLONY_REACH)}) h.thinTile(0, t);
      h.stepTicks(${62 * 60}, {});
      if (!h.command({ t: 'place', kind: 'colony', u: ${COLONY_AT[0]}, v: ${COLONY_AT[1]} })) throw new Error('colony refused');
      h.advance(4, 4);
      h.teleport(0, ${0.6 / R_TUBE});
      if (!h.command({ t: 'perk', id: 'colonyMove', on: true })) throw new Error('could not take the rule');
      const st = h.state();
      const from = st.colonies[0];
      const left = 600 - (st.tick % 600);
      if (left > 3) h.stepTicks(left - 3, {});
      let to = null;
      for (let i = 0; i < 8 && !to; i++) {
        h.advance(1 / 60, 60);
        const c = h.state().colonies[0];
        if (c.u !== from.u || c.v !== from.v) to = c;
      }
      if (!to) throw new Error('the colony did not move');
      const rc = (v) => ${R_MAJOR} + ${R_TUBE} * Math.sin(v);
      const du = to.u - from.u - 2 * Math.PI * Math.round((to.u - from.u) / (2 * Math.PI));
      const dx = du * rc(from.v), dy = (to.v - from.v) * ${R_TUBE};
      const d = Math.hypot(dx, dy);
      const dur = Math.min(${CARRY_MAX}, Math.max(${CARRY_MIN}, d * 0.5));
      // on to 45% of the carry, at 20 frames a second
      h.advance(Math.round(0.45 * dur * 20 - 1) / 20, 20);
      const f = h.placed();
      if (f.carried !== 1) throw new Error('no box on the move');
      const e = 0.45 * 0.45 * (3 - 2 * 0.45);
      const bu = from.u + du * e, bv = from.v + (to.v - from.v) * e;
      const ax = dx / d, ay = dy / d;
      h.teleport(bu + (-2.2 * ay + 0.6 * ax) / rc(bv), bv + (2.2 * ax + 0.6 * ay) / ${R_TUBE});
      h.lookAt(bu - (0.35 * ax) / rc(bv), bv - (0.35 * ay) / ${R_TUBE});`,
  },
  // The fork at popping candy taken at the Pass, with the needle and the readout, every find already
  // marked (the fork feels only unmarked ones): three metres from popping candy 40 m round from the
  // Pass, the fork held out, looking half a radian to the left of the piece it points at; the gauge
  // reads "Popping candy" and its needle leans right, toward the piece.
  {
    name: 'fork-candy',
    stage: `${own([ALL_CERTS, ['fork.range', 1], ['fork.needle', 1], ['fork.readout', 1]])}
      h.overlay('none');
      h.crewRemove(60000);
      h.advance(6, 4);
      h.teleport(0, ${0.6 / R_TUBE});
      if (!h.command({ t: 'perk', id: 'forkCandy', on: true })) throw new Error('could not take the rule');
      h.advance(3, 4);
      const n = h.state().finds.length;
      for (let k = 0; k < n; k++) h.markFind(k);
      const p = h.candyPiece(${40 / R_MAJOR}, 0.05);
      if (!p) throw new Error('no popping candy');
      h.teleport(p.u - 3 / (${R_MAJOR} + ${R_TUBE} * Math.sin(p.v)), p.v);
      h.lookAt(p.u, p.v);
      h.advance(0.3, 10);
      for (let i = 0; i < 4; i++) h.play(10, { buttons: ${BTN_FORK} }, 0.25);
      const f0 = h.state().fork;
      if (!f0.out || f0.candy < 0) throw new Error('the fork feels no candy');
      h.lookAt(f0.u, f0.v);
      const c = h.state().camera;
      h.look(c.yaw + 0.5, -0.5);
      // ordinary frames, so the player turns with the view (the scripted ticks keep the player's heading)
      h.advance(0.3, 10);
      for (let i = 0; i < 4; i++) h.play(10, { buttons: ${BTN_FORK} }, 0.25);
      const st = h.state();
      if (!st.fork.out || st.fork.candy < 0) throw new Error('the fork feels no candy');
      if (Math.abs(st.fork.bearing - 0.5) > 0.06) throw new Error('the needle leans ' + st.fork.bearing);
      if (document.querySelector('.hud-fork .fork-word').textContent !== ${JSON.stringify(t('fork.candy'))}) throw new Error('the gauge does not say candy');`,
  },
  {
    // Half way down a tube between two placed inlets.
    name: 'tube-ride',
    stage: `${own([['legs.tubePass', 1]])}
      const s0 = h.state();
      const u0 = s0.player.u + 8 / ${R_MAJOR};
      const v0 = s0.player.v + 3 / ${R_TUBE};
      if (!h.command({ t: 'place', kind: 'inlet', u: u0, v: v0 })) throw new Error('inlet refused');
      if (!h.command({ t: 'place', kind: 'inlet', u: u0 + 60 / ${R_MAJOR}, v: v0 })) throw new Error('inlet refused');
      h.teleport(u0 - 1.5 / ${R_MAJOR}, v0);
      h.look(0, -0.2);
      const to = h.state().inlets - 1;
      if (!h.command({ t: 'tube', to })) throw new Error('tube refused');
      h.overlay('none');
      for (let i = 0; i < 3; i++) h.play(20, {}, 0.33);`,
  },
  {
    // A gust part way down its strip: wind streaks at its front, the glaze it has passed bare, pieces
    // blown on ahead of it; the remote in hand, its window lit.
    name: 'gust',
    stage: `${own([['fan.unlock', 1], ALL_CERTS])}
      const s0 = h.state();
      h.teleport(s0.player.u + 8 / ${R_MAJOR}, s0.player.v + 4 / ${R_TUBE});
      h.play(1, { yaw: 0, aimYaw: 0, aimPitch: -0.2 }, 0);
      if (!h.command({ t: 'tool', tool: 5 })) throw new Error('remote refused');
      h.look(0, -0.2);
      h.overlay('none');
      const look = { yaw: 0, aimYaw: 0, aimPitch: -0.2 };
      h.play(1, { ...look, buttons: ${BTN_GUST} }, 0.05);
      // a little under half a second on, at about twenty frames a second
      for (let i = 0; i < 9; i++) h.play(3, look, 0.05);
      const f = h.feedback();
      if (f.winds < 10 || f.gusted < 20) throw new Error('no gust drawn: ' + JSON.stringify(f));`,
  },
  // The Fan Remote in hand, pointed at the glaze a little to the left: the strip a gust would take,
  // outlined and washed in from where it touches down, chevrons the way it runs on, away from the player.
  { name: 'gust-aim', stage: FAN_AIMED(false, 6, 1.5) },
  { name: 'gust-aim-tr', locale: 'tr', stage: FAN_AIMED(false, 6, 1.5) },
  // From the Glazier's seat, the camera behind it and turned to the Glazier's side: the reticle up, the
  // strip running out from there along the ring.
  { name: 'gust-seat', stage: FAN_AIMED(true, 8, 1) },
  { name: 'gust-seat-tr', locale: 'tr', stage: FAN_AIMED(true, 8, 1) },
  // The gust called there: it lands away from the player and runs on, its front and the ground ahead drawn.
  { name: 'gust-away', stage: FAN_AIMED(false, 9, 2, GUST_AWAY) },
  { name: 'gust-away-tr', locale: 'tr', stage: FAN_AIMED(false, 9, 2, GUST_AWAY) },
  // Pointed beyond the reach and pressed: the reach drawn round the feet, the reticle dimmed, the refusal.
  { name: 'gust-far', stage: FAN_AIMED(false, 6, 1.5, GUST_FAR) },
  { name: 'gust-far-tr', locale: 'tr', stage: FAN_AIMED(false, 6, 1.5, GUST_FAR) },
  {
    // Looking up from the top of the donut: the diner's ceiling fan turning lazily overhead.
    name: 'ceiling-fan',
    stage: `${own([['fan.unlock', 1], ALL_CERTS])}
      const s0 = h.state();
      h.teleport(s0.player.u + 8 / ${R_MAJOR}, 0);
      h.overlay('none');
      h.look(0, 1.42);
      for (let i = 0; i < 3; i++) h.play(6, { yaw: 0, aimYaw: 0, aimPitch: 0 }, 0.1);`,
  },
  {
    // The trained swarm at work: the scraper pushes ahead, the flies take their share from the glaze
    // beside it, and what they take flies up into their cloud.
    name: 'swarm',
    stage: `${own([['scraper.unlock', 1], ['crew.swarm', 3], ALL_CERTS])}
      ${RATES_PAST}
      const s0 = h.state();
      h.teleport(s0.player.u + 8 / ${R_MAJOR}, s0.player.v + 4 / ${R_TUBE});
      h.play(1, { yaw: 0, aimYaw: 0, aimPitch: -0.5 }, 0);
      if (!h.command({ t: 'tool', tool: 2 })) throw new Error('scraper refused');
      h.look(0.45, -0.3);
      h.overlay('none');
      const push = { yaw: 0, aimYaw: 0, aimPitch: -0.5, mf: 0.6, buttons: ${BTN_USE} };
      for (let i = 0; i < 4; i++) h.play(15, push, 0.25);
      // turn to the cloud at work beside the blade (it holds over the ground it takes from)
      const at = h.feedback().swarmAt[0];
      if (!at) throw new Error('the swarm is not drawn');
      h.lookAt(at[0], at[1], 0.3);
      h.play(2, push, 0.06);
      const f = h.feedback();
      if (f.swarm[0] < 10) throw new Error('no swarm drawn: ' + JSON.stringify(f));`,
  },
  {
    // The flies' flag planted on open glaze, and the swarm working the glaze around it.
    name: 'flag',
    stage: `${own([['crew.flag', 1], ALL_CERTS])}
      ${RATES_PAST}
      const s0 = h.state();
      const u0 = s0.player.u + 10 / ${R_MAJOR};
      const v0 = s0.player.v + 4 / ${R_TUBE};
      h.teleport(u0, v0);
      if (!h.command({ t: 'place', kind: 'flag', u: u0 + 6 / ${R_MAJOR}, v: v0 })) throw new Error('flag refused');
      // the pennant at the middle of the view, clear of the milestone cards the swarm's work brings
      h.lookAt(u0 + 6 / ${R_MAJOR}, v0, 0.2);
      h.overlay('none');
      for (let i = 0; i < 6; i++) h.play(30, {}, 0.25);
      const f = h.feedback();
      if (f.swarm[1] < 10) throw new Error('no swarm at the flag: ' + JSON.stringify(f));`,
  },
];

for (const f of FIXTURES) {
  test(`screen: ${f.name} at 1280 x 800${f.locale === 'tr' ? ', Turkish' : ''}`, async ({ page }) => {
    mkdirSync(OUT, { recursive: true });
    await page.goto(`./?test=1&fresh&preset=${f.preset ?? 'high'}`);
    await page.waitForFunction(() => window.__hts?.ready === true);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.evaluate(
      ({ stage, locale }) => {
        const h = window.__hts!;
        h.freeze(true);
        h.locale(locale);
        h.draw();
        new Function('h', stage)(h);
      },
      { stage: f.stage, locale: f.locale ?? 'en' },
    );
    // let the DOM settle (fonts, transitions)
    await page.waitForTimeout(400);
    await page.evaluate((settle) => {
      const h = window.__hts!;
      if (settle) h.advance(0.75, 4);
      else h.draw();
      // A transition the stage set off can still be waiting for its first compositor frame here (the
      // software GPU is busy with the frames just drawn), whatever the wait: show where it was going,
      // as a player sees it a moment later. Keyframe animations (a banner's stay) are left where they are.
      for (const a of document.getAnimations()) if (a instanceof CSSTransition) a.finish();
    }, !!f.settle);
    await page.screenshot({ path: `${OUT}/${f.name}-1280x800${f.locale ? '-' + f.locale : ''}.jpg`, type: 'jpeg', quality: 85 });
    expect(await layoutProblems(page)).toEqual([]);
  });
}
