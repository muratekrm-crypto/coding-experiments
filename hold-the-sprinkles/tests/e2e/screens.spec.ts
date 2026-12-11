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
import { BLOCKS_U, BTN_FORK, BTN_POUR, BTN_USE, geom } from '../../src/sim/index.ts';
import { FINDS } from '../../src/content/finds.ts';
import { DRIP_SHOW, MOMENTS } from '../../src/content/moments.ts';
import { DRIP_FALL_TICKS } from '../../src/sim/moments.ts';
import { TICK_HZ } from '../../src/sim/state.ts';
import { passProp } from '../../src/content/pass.ts';
import { TRAVEL } from '../../src/content/travel.ts';
import { expect, layoutProblems, test } from './fixtures.ts';
import { ALL_CERTS, BUY, own } from './stage.ts';

// Not under test-results/: Playwright empties that folder at the start of every run.
const OUT = 'artifacts/screens';

interface Fixture {
  name: string;
  locale?: 'en' | 'tr';
  /** Runs in the page after a fresh house donut is loaded and the clock is frozen. */
  stage: string;
  /** Let the interface settle afterwards (the counter's wheels roll for about 0.4 s); the game idles meanwhile. */
  settle?: boolean;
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
  const who = [...document.querySelectorAll('.clock-who')].map((e) => e.textContent);
  if (who.length !== 5) throw new Error('the Time Clock rows are ' + JSON.stringify(who));`;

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
  if (shown !== 3) throw new Error('the break card shows ' + shown + ' of its three actions');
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

/** Two hours in, at the Pass, the house rules screen open: stars earned, rules in force and on offer. */
const PERKS_OPEN = `${TICKET_WAITING}
  if (!h.command({ t: 'tool', tool: 0 })) throw new Error('could not put the Glazier away');
  h.teleport(0, ${0.6 / R_TUBE});
  h.overlay('none');
  h.screen('perks');
  h.advance(0.5, 3);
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
  h.advance(0.5, 3);
  const st = h.state();
  const listed = st.finds.slice(0, -1);
  const taken = listed.filter((f) => f === 2).length;
  const shown = document.querySelectorAll('.lf-zone:not(.lf-unlisted) .lf-tag.taken').length;
  if (shown !== taken) throw new Error('the screen shows ' + shown + ' finds picked up, not ' + taken);
  if (taken === 0) throw new Error('nothing found two hours in');`;

/** A find of zone 3, away from the Pass. */
const FIND_A = FINDS.findIndex((f) => f.id === 'fortuneSlip');

/**
 * Every zone certified (bought at the Pass), `prep` run, enough sprinkles gone for the small moments'
 * clocks to have started, the first stars' hints gone, and moment `id` brought due and started (`settle`
 * seconds on: the drip's clock picks it up a few ticks after the rules start it). Then the player is stood
 * `metres` off the spot the moment chose (the drip's, or where the fly came down), on the line back to
 * where they were turned `turn` radians about the spot, looking at it. The mug keeps the bearing it came
 * in on from where the player was when the drip began. Runs in the page.
 */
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
/** Uncover find A and stand `d` metres from it, looking at it, the world drawn on. */
const BY_FIND_A = (d: number): string => `
  h.uncoverFind(${FIND_A});
  const [fu, fv] = h.findsView(${FIND_A}).lies;
  h.teleport(fu + ${d} / (${R_MAJOR} + ${R_TUBE} * Math.sin(fv)), fv);
  h.lookAt(fu, fv);
  h.advance(0.3, 10);`;

const FIXTURES: Fixture[] = [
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
    // A suction post half a minute after it was set down: the cleared circle
    // growing round it, pieces skidding in to its intake.
    name: 'post',
    stage: `${own([['crew.posts', 1]])}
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
      const rows = document.querySelectorAll('.panel-row').length;
      if (rows !== 4) throw new Error('the panel has ' + rows + ' rows, not the player and three crews');`,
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
      h.advance(0.5, 3);`,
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
      h.advance(0.5, 3);`,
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
  // The shelf at the Pass two hours in, with what has been picked up so far standing on it.
  {
    name: 'pass-shelf',
    stage: `${TICKET_WAITING}
      if (!h.command({ t: 'tool', tool: 0 })) throw new Error('could not put the Glazier away');
      h.overlay('none');
      // just out of its reach (no prompt over it), looking at the boards
      h.teleport(${(passProp('shelf').x + 2.0 * Math.cos(passProp('shelf').facing)) / R_MAJOR}, ${(passProp('shelf').y + 2.0 * Math.sin(passProp('shelf').facing)) / R_TUBE});
      h.look(${passProp('shelf').facing + Math.PI}, -0.36);
      h.advance(0.5, 3);
      const fv = h.findsView();
      if (fv.shelved < 5) throw new Error('only ' + fv.shelved + ' finds on the shelf two hours in');`,
  },
  // The dowsing fork, fully upgraded but for its reach, held out nine metres from a find with the find
  // off to the right: the gauge warm, the needle pointing, the distance; the fork in the hand.
  {
    name: 'fork',
    stage: `${own([ALL_CERTS, ['fork.range', 1], ['fork.needle', 1], ['fork.readout', 1]])}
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
      if (!document.querySelector('.hud-fork.show')) throw new Error('no gauge');`,
  },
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
];

for (const f of FIXTURES) {
  test(`screen: ${f.name} at 1280 x 800${f.locale === 'tr' ? ', Turkish' : ''}`, async ({ page }) => {
    mkdirSync(OUT, { recursive: true });
    await page.goto('./?test=1&fresh&preset=high');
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
