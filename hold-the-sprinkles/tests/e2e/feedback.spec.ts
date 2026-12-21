// Every row of the feedback table fired and recorded (job M6-16; docs/SPEC.md, "Verification", layer 10: "For
// every row of the feedback table, trigger the event and check through recording interfaces that its visual cue
// and its sound cue both fired, and that merging and caps hold at late-game event rates").
//
// The rows are read from the table (src/content/feedback.ts). Each row names its sight by the names the
// presentation records it under as it plays (`seen`: platform/sights.ts, counted wherever the sight is drawn) and
// its sound by the names in the sound bank (`sound`: counted by the engine as it is asked to play). A case triggers
// rows in the real game, through the test hooks' commands and fixtures and, where the player would, the page's own
// input, and reads what the probe counted over its window: each of its rows' events reached the presentation, each
// sight and each sound the row names fired, a sight that is drawn once per event no more often than its events, and
// a row that has nothing of its own (`none`, an empty `seen` or `sound`) added nothing that no other event of the
// window explains.
//
// A new row with no case fails the first test, which says what to add.

import type { Page } from '@playwright/test';
import { soundKind } from '../../src/audio/cues.ts';
import { CREW_SOURCES, POPS_PER_FRAME } from '../../src/audio/sfx.ts';
import { CATALOG, CATALOG_INDEX, priceMc } from '../../src/content/catalog.ts';
import { ENDING_SHOW } from '../../src/content/ending.ts';
import { FINDS, HAIR_INDEX } from '../../src/content/finds.ts';
import { partyMc } from '../../src/content/party.ts';
import { t } from '../../src/i18n/index.ts';
import { FEEDBACK, FEEDBACK_CAPS, SIGHTS, type NoticeRow, type Sight } from '../../src/content/feedback.ts';
import { passProp } from '../../src/content/pass.ts';
import { BOT_TUNING } from '../../src/content/crew.ts';
import { TOOL_BRUSH, TOOL_RIDE, TOOL_SCRAPER, TOOL_TUNING, TOOL_TWEEZERS, TOOL_VAC } from '../../src/content/tools.ts';
import { TRAVEL } from '../../src/content/travel.ts';
import { MILESTONE_ORDER } from '../../src/sim/stars.ts';
import { DU, DV, EYE_HEIGHT, R_MAJOR, R_TUBE, TOTAL_SPRINKLES, TU, TU_SHIFT, TV, V_MAX } from '../../src/sim/geom.ts';
import { BTN_HOP, BTN_POUR, BTN_SPRINT, BTN_USE } from '../../src/sim/state.ts';
import { BLAST_RATE, BURST_RATE, SPARK_RATE } from '../../src/render/pops.ts';
import { GUST_PIECES_PER_FRAME, WIND_PER_FRAME } from '../../src/render/renderer.ts';
import { SWARM_CAP } from '../../src/render/swarm.ts';
import { expect, test } from './fixtures.ts';
import { ALL_CERTS, IN_ZONE, SETTLED, own } from './stage.ts';

type Row = keyof typeof FEEDBACK;
const ROWS = Object.keys(FEEDBACK) as Row[];
const NOTICE: ReadonlySet<Row> = new Set<NoticeRow>(['areaTools', 'pouchNear']);

/**
 * Sounds that belong to no row: the room tone and the hums of what is at work (the crew, the swarm, the vac's
 * motor, the Glazier's engine), the dowsing fork's tick and the interface's own click. A row with no sound of its
 * own may be heard over them.
 */
const AMBIENT = new Set(['room', 'crew', 'swarm', 'vacMotor', 'engine', 'dowse', 'ui']);
/**
 * Sights drawn once per event that more than one thing may show: the hint line (it also carries the handbook's
 * notices and waits its turn), and the shake. These are only checked to have fired.
 */
const LOOSE = new Set<Sight>(['hint', 'shake']);

/** What a case expects of a row when it is less than the whole row, and why (the row's other parts fire elsewhere). */
interface Narrow {
  seen?: readonly Sight[];
  sound?: readonly string[];
  why: string;
}

interface Case {
  /** How the case triggers its rows, in words (the evidence table). */
  how: string;
  rows: readonly Row[];
  narrow?: Partial<Record<Row, Narrow>>;
  /** Sights or sounds a case may show besides its rows' (a backdrop it cannot avoid), with why. */
  backdrop?: { sights?: readonly Sight[]; sounds?: readonly string[]; why: string };
  /** Staging before the case's window opens. */
  before?: (page: Page) => Promise<unknown>;
  act: (page: Page) => Promise<unknown>;
}

interface Counts {
  sights: Record<string, number>;
  sounds: Record<string, number>;
  events: Record<string, number>;
}

/** Every case of the browser tests below, by group, for the coverage check (the act is only run by its group). */
const GROUPS: Record<string, Case[]> = {};

const counts = (page: Page): Promise<Counts> =>
  page.evaluate(() => {
    const f = window.__hts!.feedback() as unknown as Counts;
    return { sights: { ...f.sights }, sounds: { ...f.sounds }, events: { ...f.events } };
  });

const minus = (a: Record<string, number>, b: Record<string, number>): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(a)) if (v - (b[k] ?? 0) > 0) out[k] = v - (b[k] ?? 0);
  return out;
};

/** Run code in the page with the hooks as `h` and `window.__fb` as `fb` (what the cases of a group share). */
const inPage = (page: Page, code: string): Promise<unknown> =>
  page.evaluate((c) => {
    const w = window as unknown as { __fb?: Record<string, unknown> };
    w.__fb ??= {};
    return new Function('h', 'fb', c)(window.__hts!, w.__fb) as unknown;
  }, code);

/** What a row expects in a case: the whole row, or the part the case names. */
function expected(c: Case, r: Row): { seen: readonly Sight[]; sound: readonly string[] } {
  const n = c.narrow?.[r];
  return { seen: n?.seen ?? FEEDBACK[r].seen, sound: n?.sound ?? FEEDBACK[r].sound };
}

/** The problems with a case's window, in words; empty when every row fired as the table says. */
function judge(c: Case, d: Counts): string[] {
  const bad: string[] = [];
  const fired = new Set(ROWS.filter((r) => (d.events[r] ?? 0) > 0 || (NOTICE.has(r) && c.rows.includes(r))));
  for (const r of c.rows) {
    const e = expected(c, r);
    if (!NOTICE.has(r) && !((d.events[r] ?? 0) > 0)) bad.push(`${r}: its event did not reach the presentation`);
    for (const s of e.seen) {
      const n = d.sights[s] ?? 0;
      if (n === 0) bad.push(`${r}: its sight '${s}' was not recorded`);
      if (SIGHTS[s].per === 'event' && !LOOSE.has(s)) {
        // drawn once per event: no more often than the events of the rows that draw it
        let budget = 0;
        for (const q of ROWS) if (FEEDBACK[q].seen.includes(s)) budget += NOTICE.has(q) ? (fired.has(q) ? Infinity : 0) : (d.events[q] ?? 0);
        if (n > budget) bad.push(`${r}: its sight '${s}' was recorded ${n} times for ${budget} events that draw it`);
      }
    }
    for (const s of e.sound) if (!((d.sounds[s] ?? 0) > 0)) bad.push(`${r}: its sound '${s}' was not played`);
    // a row with nothing of its own adds nothing: what fired is another row's of the same window
    if (FEEDBACK[r].seen.length === 0) {
      const ok = new Set<string>(c.backdrop?.sights ?? []);
      for (const q of fired) for (const s of FEEDBACK[q].seen) ok.add(s);
      for (const s of Object.keys(d.sights)) if (!ok.has(s)) bad.push(`${r}: has no sight, but '${s}' was recorded and no other event of the window draws it`);
    }
    if (FEEDBACK[r].sound.length === 0) {
      // by kind: a row names the first of a run of variants (tick0, pop0), the rest are the same sound
      const ok = new Set<string>([...AMBIENT, ...(c.backdrop?.sounds ?? [])].map(soundKind));
      for (const q of fired) for (const s of FEEDBACK[q].sound) ok.add(soundKind(s));
      for (const s of Object.keys(d.sounds)) if (!ok.has(soundKind(s))) bad.push(`${r}: has no sound, but '${s}' was played and no other event of the window plays it`);
    }
  }
  return bad;
}

const list = (o: Record<string, number>): string =>
  Object.entries(o)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([k, v]) => (v === 1 ? k : `${k} x${v}`))
    .join(', ') || '-';

/** Run a group's cases one after the other on the page, each in its own window; fail with every problem found. */
async function runCases(page: Page, group: string): Promise<void> {
  const problems: string[] = [];
  for (const c of GROUPS[group]) {
    await c.before?.(page);
    const t0 = Date.now();
    const a = await counts(page);
    await c.act(page);
    const b = await counts(page);
    // (the page's drawing is finished by the time the second count comes back)
    const secs = ((Date.now() - t0) / 1000).toFixed(1);
    const d: Counts = { sights: minus(b.sights, a.sights), sounds: minus(b.sounds, a.sounds), events: minus(b.events, a.events) };
    const bad = judge(c, d);
    const rows = c.rows.join(' + ');
    const mine = (o: Record<string, number>, names: (r: Row) => readonly string[]): Record<string, number> => {
      const keep = new Set(c.rows.flatMap((r) => names(r)));
      return Object.fromEntries(Object.entries(o).filter(([k]) => keep.has(k)));
    };
    console.log(
      `[feedback] ${group} | ${rows} | ${c.how} | events ${list(mine(d.events, (r) => [r]))} | sights ${list(mine(d.sights, (r) => expected(c, r).seen))} | sounds ${list(mine(d.sounds, (r) => expected(c, r).sound))} | ${secs} s | ${bad.length === 0 ? 'ok' : 'FAILED: ' + bad.join('; ')}`,
    );
    for (const p of bad) problems.push(`${rows} (${c.how}): ${p}`);
  }
  expect(problems, 'rows whose sight or sound did not fire as the table says').toEqual([]);
}

/** Load a new shift and run the staging code with the world frozen, at work without the clock-in card. */
async function stage(page: Page, body: string, opts: { keys?: boolean } = {}): Promise<void> {
  const t0 = Date.now();
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(([code, keys]) => {
    const h = window.__hts!;
    h.freeze(true);
    const w = window as unknown as { __fb?: Record<string, unknown> };
    w.__fb = {};
    // drawn at a quarter of the window's resolution: what is recorded does not depend on the pixels, and the
    // software renderer draws a frame several times faster
    h.settings({ renderScale: 25 });
    new Function('h', 'fb', code)(h, w.__fb);
    if (!keys) h.overlay('none');
    h.play(0, {}, 0.6);
  }, [body, opts.keys ?? false] as const);
  if (opts.keys) {
    // the clock-in card clicked: at work, the world takes the keys and the mouse (in the headless shell the game
    // looks around by dragging, D120)
    await page.click('.overlay');
    await expect.poll(() => page.evaluate(() => window.__hts!.state().context)).toBe('play');
  }
  console.log(`[feedback] staged in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

/** In the page: play on, half a second at a time, until the hint line is free (what earlier hints left has gone). */
const HINTS_DONE = `
  for (let t = 0; t < 40 && document.querySelector('.hint.show'); t += 0.5) h.advance(0.5, 4);
  if (document.querySelector('.hint.show')) throw new Error('the hint line is still busy');`;

const chute = passProp('chute');
const bell = passProp('bell');

/** In the page: at the chute, a step back from its mouth, looking at it. */
const AT_CHUTE = `
  h.teleport(${(chute.x + 1.3 * Math.cos(chute.facing)) / R_MAJOR}, ${(chute.y + 1.3 * Math.sin(chute.facing)) / R_TUBE});
  h.lookAt(${(chute.x + 0.262 * Math.cos(chute.facing)) / R_MAJOR}, ${(chute.y + 0.262 * Math.sin(chute.facing)) / R_TUBE}, 0.3);
  h.advance(0.1, 10);`;

/** In the page: back where the group's staging stood the player (fb.z, fb.look), facing the same way. */
const BACK = `
  h.teleport(fb.z[0], fb.z[1]);
  h.look(fb.look.yaw, fb.look.aimPitch);
  h.advance(0.2, 10);`;

/** In the page: the tool's button held for `n` display frames of a sixtieth of a second, the aim turning `turn` a frame, walking `walk`. */
const HOLD = (n: number, turn = 0, walk = 0, until = 'false'): string => `
  {
    const cam = h.state().camera;
    let yaw = cam.yaw;
    for (let k = 0; k < ${n}; k++) {
      if (${until}) break;
      yaw += ${turn};
      h.look(yaw, cam.pitch);
      h.play(1, { mf: ${walk}, yaw, aimYaw: yaw, aimPitch: cam.pitch, buttons: ${BTN_USE} }, 1 / 60);
    }
  }`;

/**
 * In the page, without drawing: the scraper walked along a wide curve until the pouch holds `share` of its room
 * (the events of these ticks are dropped), a tick at a time near it so as not to pass it by much.
 */
const SCRAPE_TO = (share: number): string => `
  {
    const sc = h.state().camera;
    let sy = sc.yaw;
    for (let k = 0; k < 3000 && h.state().pouchN < ${share} * h.state().pouchCap; k++) {
      const far = h.state().pouchN < ${share - 0.08} * h.state().pouchCap;
      sy += far ? 0.03 : 0.0015;
      h.stepTicks(far ? 20 : 1, { mf: 1, yaw: sy, aimYaw: sy, aimPitch: sc.pitch, buttons: ${BTN_USE} });
    }
    if (h.state().pouchN < ${share} * h.state().pouchCap) throw new Error('the scraper filled the pouch only to ' + h.state().pouchN);
    h.look(sy, sc.pitch);
    h.advance(0.1, 10);
  }`;

/** In the page: the next milestone passed through the rules (the crew's removal), with a second of play to show it. */
const NEXT_MILESTONE = `
  {
    const removed = ${TOTAL_SPRINKLES} - h.state().remaining;
    const next = ${JSON.stringify(MILESTONE_ORDER.map((m) => m.at))}.find((at) => at > removed);
    h.crewRemove(next - removed);
    h.advance(1, 10);
  }`;

/** In the page: an open tile `ahead` metres in front of the player thinned by hand to just over its Clean Sweep, and the eye on it; returns its index. */
const AHEAD_TILE = (ahead: number): string => `
  {
    const zu = fb.z[0];
    const zv = fb.z[1];
    const zAway = fb.look.yaw;
    const zRing = ${R_MAJOR} + ${R_TUBE} * Math.sin(zv);
    const au = (((zu + (Math.cos(zAway) * ${ahead}) / zRing) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const av = zv + (Math.sin(zAway) * ${ahead}) / ${R_TUBE};
    const target = (Math.floor((av + ${V_MAX}) / ${DV} / 8) << ${TU_SHIFT}) | Math.floor(au / ${DU} / 8);
    let thin = null;
    for (const share of [0.06, 0.08, 0.1, 0.12, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5]) {
      try {
        thin = h.thinTile(share, target, 'hand');
        break;
      } catch (e) {
        if (!String(e).includes('Clean Sweep')) throw e;
      }
    }
    if (!thin) throw new Error('no tile to thin');
    h.lookAt(((thin.tile & ${TU - 1}) * 8 + 4) * ${DU}, -${V_MAX} + ((thin.tile >> ${TU_SHIFT}) * 8 + 4) * ${DV});
    h.stepTicks(1, {});
    h.advance(0.2, 10);
    fb.tile = thin.tile;
  }`;

/**
 * In the page: the crew take all but the protected last one, and the call home is taken (the free ride back to
 * the Pass, where the last one lies near): the spotlight narrows on it as the player comes near.
 */
const LAST_ONE_CALL = `
  h.crewRemove(h.state().remaining - 1);
  h.advance(0.5, 10);
  if (h.state().lastOne < 0) throw new Error('not the last one');
  if (h.state().chuteDistance > 6) {
    if (!h.command({ t: 'home' })) throw new Error('the ride home was refused');
    for (let i = 0; i < 100 && h.state().travel.t > 0; i++) h.advance(0.25, 10);
  }
  const at = h.state().lastAt;
  h.lookAt(at[0], at[1], 0.12);
  h.advance(1.5, 10);`;

/** Open the Supply Locker and click the Buy button of the first row that matches `rowSel` among `ids` (its tab first); returns the item. */
async function clickBuy(page: Page, ids: readonly string[], rowSel: string): Promise<string> {
  await inPage(page, `h.screen('catalog'); h.advance(0.2, 10);`);
  for (const id of ids) {
    const row = page.locator(`.screen.catalog .cat-row${rowSel}[data-item="${id}"]`);
    if ((await row.count()) === 0) continue;
    const branch = CATALOG[CATALOG_INDEX.get(id)!].branch;
    await page.locator(`.screen.catalog .menu-tab[data-branch="${branch}"]`).click();
    await inPage(page, `h.advance(0.1, 10);`);
    await row.locator('.cat-buy').click();
    return id;
  }
  throw new Error(`no row of the Supply Locker is ${rowSel}`);
}

// ---- A: the verb and the money ----------------------------------------------------------------------------

GROUPS.verb = [
  {
    how: 'the tweezers held on the piece in their catch for half a second',
    rows: ['pluck'],
    act: (p) => inPage(p, `h.play(30, { ...fb.look, buttons: ${BTN_USE} }, 1 / 60); h.advance(0.3, 10);`),
  },
  {
    how: 'the brush chosen (the tool command), the hand lowered and raised with it',
    rows: ['tool'],
    act: (p) => inPage(p, `${BACK} h.command({ t: 'tool', tool: ${TOOL_BRUSH} }); h.advance(0.6, 10);`),
  },
  {
    how: 'the brush held down for 20 frames on untouched glaze',
    rows: ['stroke', 'areaTools'],
    narrow: { areaTools: { seen: ['skitter', 'trail'], sound: ['brush'], why: "the brush's part of the row; the scraper's and the vac's follow" } },
    act: (p) => inPage(p, `${HOLD(20, 0.01)} h.play(1, {}, 1 / 60); h.advance(0.3, 10);`),
  },
  {
    how: 'at the chute, what the brush took poured as the player stands there (pouring at an inlet is the default input)',
    rows: ['pourStart', 'pourEnd'],
    act: (p) =>
      inPage(
        p,
        `if (h.state().pouchN === 0) throw new Error('nothing in the pouch to pour');
        ${AT_CHUTE}
        for (let i = 0; i < 400 && (h.state().pouchN > 0 || h.state().pouring); i++) h.advance(0.1, 10);
        h.advance(0.5, 10);`,
      ),
  },
  {
    how: 'the scraper chosen and walked ahead with the button held for 30 frames',
    rows: ['areaTools'],
    narrow: { areaTools: { seen: ['skitter', 'trail'], sound: ['scrape'], why: "the scraper's part of the row" } },
    act: (p) => inPage(p, `${BACK} h.command({ t: 'tool', tool: ${TOOL_SCRAPER} }); h.advance(0.6, 10); ${HOLD(30, 0.004, 1)} h.play(1, {}, 1 / 60);`),
  },
  {
    how: 'the crumb vac chosen, turned to untouched glaze to the side and held for 40 frames',
    rows: ['areaTools'],
    narrow: { areaTools: { seen: ['skid'], sound: ['vac'], why: "the vac's part of the row: its pieces skid to the nozzle (JUICE-003)" } },
    act: (p) =>
      inPage(
        p,
        `h.command({ t: 'tool', tool: ${TOOL_VAC} });
        h.look(fb.look.yaw + 1.6, -0.5);
        h.advance(0.6, 10);
        const v0 = h.state().removedBy[${TOOL_VAC}];
        ${HOLD(40, 0.01)}
        h.play(1, {}, 1 / 60);
        if (h.state().removedBy[${TOOL_VAC}] === v0) throw new Error('the vac took nothing');`,
      ),
  },
  {
    how: 'a tile 4.5 m ahead thinned to just over its Clean Sweep, then finished by hand in view',
    rows: ['tileDone'],
    narrow: { tileDone: { sound: ['tile'], why: 'one tile: its own sound; the shimmer is for more than four a second (the late-game case)' } },
    act: (p) => inPage(p, `${BACK} h.command({ t: 'tool', tool: ${TOOL_TWEEZERS} }); ${AHEAD_TILE(4.5)} h.thinTile(0, fb.tile, 'hand'); h.advance(0.6, 30);`),
  },
  {
    how: "an order ticket (four tiles) printed onto the rail's first slot from the deck",
    rows: ['ticketPrinted'],
    act: (p) => inPage(p, `h.dealTicket('tiles4', 0); h.advance(0.5, 10);`),
  },
  {
    how: 'four tiles finished by hand near the player: the ticket is filled',
    rows: ['ticketDone', 'stars'],
    act: (p) => inPage(p, `for (let i = 0; i < 4; i++) h.thinTile(0, -1, 'hand'); h.advance(1.5, 10);`),
  },
  {
    how: 'eight tiles nearest the player finished by the crew at once (the hooks\' tile thinning): more than four a second',
    rows: ['tileDone'],
    narrow: { tileDone: { sound: ['shimmer'], why: 'more than four tiles a second: the figures merge into one shimmer (the single tile is the case before)' } },
    act: (p) => inPage(p, `for (let i = 0; i < 8; i++) h.thinTile(0, -1, 'crew'); h.advance(1, 10);`),
  },
  {
    how: 'a minute of play gone by (not drawn), then the next milestone passed by the crew: the full ceremony',
    rows: ['milestone', 'stars'],
    narrow: { milestone: { sound: ['fanfare'], why: 'the full ceremony: the fanfare; the ratchet is the flourish, next' } },
    act: (p) => inPage(p, `h.stepTicks(3700, {}); ${NEXT_MILESTONE}`),
  },
  {
    how: 'the milestone after it within the minute: the flourish',
    rows: ['milestone', 'stars'],
    narrow: { milestone: { seen: ['flip'], sound: ['ratchet'], why: 'a second ceremony within a minute is only the flourish: the flip and the ratchet (D139)' } },
    act: (p) => inPage(p, NEXT_MILESTONE),
  },
  {
    how: 'the hop button pressed once, then 50 frames',
    rows: ['hop', 'land'],
    act: (p) => inPage(p, `h.play(1, { buttons: ${BTN_HOP} }, 1 / 60); for (let i = 0; i < 50; i++) h.play(1, {}, 1 / 60);`),
  },
  {
    how: 'running at the frosting edge, a metre and a half short of it',
    rows: ['edge'],
    act: (p) =>
      inPage(
        p,
        `const lim = ${V_MAX} - ${TOOL_TUNING.edgeMargin} / ${R_TUBE};
        h.teleport(fb.z[0], lim - 1.5 / ${R_TUBE});
        h.look(Math.PI / 2, 0);
        h.advance(0.2, 10);
        for (let i = 0; i < 40; i++) h.play(1, { mf: 1, yaw: Math.PI / 2, aimYaw: Math.PI / 2, buttons: ${BTN_SPRINT} }, 1 / 60);
        h.advance(0.3, 10);`,
      ),
  },
  {
    how: "the Supply Locker opened (the pager) and an affordable row's Buy button clicked",
    rows: ['buy'],
    act: async (p) => {
      await inPage(p, `${BACK}`);
      await clickBuy(p, ['tweezers.speed', 'tweezers.reach', 'carry.apron', ...CATALOG.map((c) => c.id)], '.affordable');
      await inPage(p, `h.advance(0.5, 10);`);
    },
  },
  {
    how: "in the Supply Locker, the Buy button of a row the money does not reach clicked",
    rows: ['refused'],
    act: async (p) => {
      await clickBuy(p, CATALOG.map((c) => c.id).reverse(), '.short');
      await inPage(p, `h.advance(0.5, 10); h.screen(null); h.advance(0.2, 10);`);
    },
  },
  {
    how: 'at the Pass, a perk taken with the first stars (the first perk: its plaque)',
    rows: ['perk', 'achievement'],
    narrow: { perk: { sound: ['chalk'], why: 'taken: chalk; put back: the eraser, next' } },
    act: (p) =>
      inPage(
        p,
        `${AT_CHUTE}
        // the cheapest perks first: the shift's first stars buy one
        fb.perk = ['swapAnytime', 'ticketRadar', 'wideChute', 'stragglerGlow'].find((id) => h.command({ t: 'perk', id, on: true }));
        if (!fb.perk) throw new Error('no perk could be taken: ' + JSON.stringify(h.state().stars));
        h.advance(1.5, 10);`,
      ),
  },
  {
    how: 'the same perk put back',
    rows: ['perk'],
    narrow: { perk: { sound: ['erase'], why: 'put back: the eraser' } },
    act: (p) => inPage(p, `if (!h.command({ t: 'perk', id: fb.perk, on: false })) throw new Error('the perk was not put back'); h.advance(0.6, 10);`),
  },
  {
    how: 'at the service bell, rung by hand with sprinkles still on the donut',
    rows: ['bell'],
    act: (p) =>
      inPage(
        p,
        `h.teleport(${bell.x / R_MAJOR}, ${(bell.y + 1.2) / R_TUBE});
        h.look(-Math.PI / 2, 0.1);
        h.advance(0.2, 10);
        if (!h.command({ t: 'bell' })) throw new Error('the bell was refused');
        h.advance(0.5, 10);`,
      ),
  },
  {
    how: 'back on open glaze with the scraper: walked until the pouch holds 76% (not drawn), then on, drawn, past 80%',
    rows: ['pouchNear'],
    act: (p) =>
      inPage(
        p,
        `${BACK}
        h.command({ t: 'tool', tool: ${TOOL_SCRAPER} });
        h.advance(0.6, 10);
        ${SCRAPE_TO(0.76)}
        ${HOLD(400, 0.0015, 1, 'h.state().pouchN >= 0.8 * h.state().pouchCap')}
        h.advance(0.3, 10);`,
      ),
  },
  {
    how: 'on until the pouch is full (the last 3% drawn)',
    rows: ['pouchFull'],
    // a Clean Sweep can fill the pouch at a stroke: if it filled before this window, poured out first (not drawn)
    before: (p) =>
      inPage(
        p,
        `if (h.state().pouchN >= h.state().pouchCap) {
          ${AT_CHUTE}
          for (let i = 0; i < 400 && (h.state().pouchN > 0 || h.state().pouring); i++) h.stepTicks(30, { buttons: ${BTN_POUR} });
          ${BACK}
        }`,
      ),
    act: (p) => inPage(p, `${SCRAPE_TO(0.97)} ${HOLD(400, 0.0015, 1, 'h.state().pouchN >= h.state().pouchCap')} h.advance(0.2, 10);`),
  },
  {
    how: 'the button held on against the full pouch, standing, for 1.5 s',
    rows: ['blocked'],
    act: (p) => inPage(p, HOLD(90)),
  },
  {
    how: 'the pouch still full, the crew take all but the protected last one (all but 3,000 first, and that backlog stepped over); the call home taken (the home command), back by the last one',
    rows: ['lastOne'],
    before: (p) => inPage(p, `h.crewRemove(h.state().remaining - 3000); h.stepTicks(1, {});`),
    act: (p) => inPage(p, LAST_ONE_CALL),
  },
];

test('the verb and the money: every row fired and recorded, its sight and its sound (feedback table)', async ({ page }) => {
  test.setTimeout(600_000);
  await stage(
    page,
    `${own([['vac.unlock', 1], ['scraper.unlock', 1], ['legs.pager', 1], ALL_CERTS])}
    past();
    ${IN_ZONE(2, 1.5)}
    ${SETTLED}
    fb.look = look;
    fb.z = [zu, zv];`,
  );
  await inPage(page, HINTS_DONE);
  await runCases(page, 'verb');
});

// ---- B: a certificate on credit, the crew, the map, the rides --------------------------------------------

GROUPS.credit = [
  {
    how: "a new shift, no money, the red ticket for the first zone on the rail: the crew clears that zone (the hooks' crew removal), its reds run out and the ticket goes back in the deck; the next certificate comes on credit; then the map opened",
    rows: ['zoneDone', 'cert', 'ticketBack'],
    before: (p) => inPage(p, `h.dealTicket('red200', 0); h.advance(1, 10); ${HINTS_DONE}`),
    act: (p) =>
      inPage(
        p,
        `try {
          h.crewRemove(${TOTAL_SPRINKLES});
        } catch (e) {
          if (!String(e).includes('not that many')) throw e;
        }
        h.advance(1, 10);
        if (h.state().levels['paper.cert'] !== 1) throw new Error('no certificate on credit: ' + JSON.stringify(h.state().levels['paper.cert']));
        h.screen('map');
        h.advance(1.6, 10);
        h.screen(null);
        h.advance(0.5, 10);`,
      ),
  },
];

test('a zone finished and the certificate it brings on credit: recorded, sight and sound (feedback table)', async ({ page }) => {
  await stage(page, `h.command({ t: 'tool', tool: ${TOOL_TWEEZERS} });`);
  await runCases(page, 'credit');
});

const zip = TRAVEL.zipAnchors[0];
const zipV = (zip.vDeg * Math.PI) / 180;

/** Page coordinates of a point of the frosting, or of a thing ('inlet', 'bot', ...), on the open map. */
const onMap = (page: Page, u: number, v: number): Promise<[number, number]> =>
  page.evaluate(([uu, vv]) => {
    const h = window.__hts!;
    const [x, y] = h.mapPixel(uu, vv);
    return h.mapClient(x, y);
  }, [u, v] as const);
const thing = (page: Page, kind: string, index: number): Promise<[number, number]> =>
  page.evaluate(([k, i]) => {
    const h = window.__hts!;
    const q = h.mapFind(k as string, i as number);
    if (!q) throw new Error(`no ${k} ${i} on the map`);
    return h.mapClient(q.x, q.y);
  }, [kind, index] as const);
const ringAtV = (v: number): number => R_MAJOR + R_TUBE * Math.sin(v);
/** A key pressed as the player would, with a frame of a tenth of a second on each side of letting go. */
async function key(page: Page, code: string): Promise<void> {
  await page.keyboard.down(code);
  await inPage(page, 'h.advance(0.1, 10);');
  await page.keyboard.up(code);
  await inPage(page, 'h.advance(0.1, 10);');
}

GROUPS.crew = [
  {
    how: "a colony set down 5 m ahead by the rules' place command",
    rows: ['place'],
    act: (p) =>
      inPage(
        p,
        `${HINTS_DONE}
        const me = h.state().player;
        fb.colony = [me.u - 5 / (${R_MAJOR} + ${R_TUBE} * Math.sin(me.v)), me.v + 3 / ${R_TUBE}];
        if (!h.command({ t: 'place', kind: 'colony', u: fb.colony[0], v: fb.colony[1] })) throw new Error('the colony was refused');
        h.advance(1, 10);`,
      ),
  },
  {
    how: 'two metres from the colony, looking at it, Interact (the E key) pressed: it is picked up and carried',
    rows: ['pickup'],
    act: async (p) => {
      await inPage(p, `h.teleport(fb.colony[0] + 2 / (${R_MAJOR} + ${R_TUBE} * Math.sin(fb.colony[1])), fb.colony[1]); h.lookAt(fb.colony[0], fb.colony[1]); h.advance(0.3, 10);`);
      await key(p, 'KeyE');
      await inPage(p, `h.advance(0.5, 10); if (h.state().colonies.length !== 0) throw new Error('the colony was not picked up');`);
    },
  },
  {
    how: 'the left mouse button (Use) pressed: the colony carried is set down where its ghost stands',
    rows: ['place'],
    act: async (p) => {
      await inPage(p, `h.look(h.state().camera.yaw, -0.45); h.advance(0.3, 10);`);
      await p.mouse.move(640, 400);
      await p.mouse.down();
      await inPage(p, 'h.advance(0.1, 10);');
      await p.mouse.up();
      await inPage(p, `h.advance(1, 10); if (h.state().colonies.length !== 1) throw new Error('the colony was not set down');`);
    },
  },
  {
    how: 'the map opened with M; inlet B taken up with a right-click and put down 10 m further out with a click',
    rows: ['move'],
    act: async (p) => {
      await inPage(p, `h.teleport(fb.at.uA - 1.2 / fb.at.ring, fb.at.v); h.look(Math.PI, -0.3); h.advance(0.3, 10);`);
      await key(p, 'KeyM');
      const b = (await inPage(p, 'return fb.at.b;')) as number;
      let [x, y] = await thing(p, 'inlet', b);
      await p.mouse.click(x, y, { button: 'right' });
      const at = (await p.evaluate((k) => window.__hts!.mapFind('inlet', k), b))!;
      [x, y] = await onMap(p, at.u, at.v + 10 / R_TUBE);
      await p.mouse.click(x, y);
      await inPage(p, 'h.advance(0.5, 10);');
    },
  },
  {
    how: "on the map, the busbot clicked, then a block of open frosting 25 m away: the player's order",
    rows: ['assign'],
    act: async (p) => {
      let [x, y] = await thing(p, 'bot', 0);
      await p.mouse.click(x, y);
      const at = (await inPage(p, 'return fb.at;')) as { u: number; v: number };
      [x, y] = await onMap(p, at.u - 25 / ringAtV(at.v), at.v - 12 / R_TUBE);
      await p.mouse.click(x, y);
      await inPage(p, 'h.advance(0.3, 10);');
      await key(p, 'KeyM');
      await inPage(p, `h.advance(0.5, 10); if (h.crew().bots[0].block < 0) throw new Error('the busbot has no block');`);
    },
  },
  {
    how: "the busbot's block finished around it (the hooks' tile thinning, as the crew would), and the bot plays on until it is done",
    rows: ['botDone'],
    act: (p) =>
      inPage(
        p,
        `const b = h.crew().bots[0].block;
        const bu = b % ${TU / BOT_TUNING.blockTiles};
        const bv = Math.floor(b / ${TU / BOT_TUNING.blockTiles});
        for (let j = 0; j < ${BOT_TUNING.blockTiles}; j++)
          for (let i = 0; i < ${BOT_TUNING.blockTiles}; i++) {
            const t = ((bv * ${BOT_TUNING.blockTiles} + j) << ${TU_SHIFT}) | (bu * ${BOT_TUNING.blockTiles} + i);
            try {
              h.thinTile(0, t, 'crew');
            } catch (e) {
              if (!/swept|not swept|kept/.test(String(e))) throw e;
            }
          }
        for (let i = 0; i < 60 && h.crew().bots[0].block >= 0 && h.crew().bots[0].k < ${64 * BOT_TUNING.blockTiles * BOT_TUNING.blockTiles}; i++) h.advance(0.1, 10);
        h.advance(0.5, 10);`,
      ),
  },
  {
    how: 'at inlet A with the tube pass, Interact opens the map, and a click on inlet B rides the tube there',
    rows: ['travelStart', 'travelEnd'],
    narrow: { travelStart: { sound: ['whoosh'], why: 'the tube: its whoosh; the zipline\'s pulley is the next case' } },
    act: async (p) => {
      await inPage(p, `h.teleport(fb.at.uA - 1.2 / fb.at.ring, fb.at.v); h.look(Math.PI, -0.3); h.advance(0.3, 10);`);
      await key(p, 'KeyE');
      if ((await inPage(p, 'return h.openScreen();')) !== 'map') throw new Error('Interact at the inlet did not open the map');
      const [x, y] = await thing(p, 'inlet', (await inPage(p, 'return fb.at.b;')) as number);
      await p.mouse.click(x, y);
      await inPage(p, `h.advance(${TRAVEL.tubeTicks / 60 + 0.6}, 10); if (h.state().travel.t !== 0) throw new Error('still in the tube');`);
    },
  },
  {
    how: "at the zipline's tower, Interact: across the hole (the middle of the ride stepped, not drawn)",
    rows: ['travelStart', 'travelEnd'],
    narrow: { travelStart: { sound: ['zip'], why: "the zipline: its pulley's hum" } },
    act: async (p) => {
      await inPage(p, `h.teleport(${(zip.uDeg * Math.PI) / 180 + 1 / ringAtV(zipV)}, ${zipV}); h.advance(0.3, 10);`);
      await key(p, 'KeyE');
      await inPage(
        p,
        `h.advance(0.5, 10);
        const t = h.state().travel.t;
        if (!(t > 0)) throw new Error('not on the zipline');
        if (t > 12) h.stepTicks(t - 6, {});
        h.advance(0.6, 10);
        if (h.state().travel.t !== 0) throw new Error('still on the zipline');`,
      );
    },
  },
  {
    how: "on the Glazier, driven over open frosting until its hopper is nearly full (not drawn), then on, drawn, until it is",
    rows: ['hopperFull'],
    act: (p) =>
      inPage(
        p,
        `h.teleport(fb.at.u, fb.at.v + 14 / ${R_TUBE});
        if (!h.command({ t: 'tool', tool: ${TOOL_RIDE} })) throw new Error('no Glazier');
        h.look(0, -0.3);
        h.advance(0.5, 10);
        const cap = h.derived().hopperCap;
        const r0 = h.state().removedBy[${TOOL_RIDE}];
        let yaw = 0;
        for (let k = 0; k < 600 && h.state().removedBy[${TOOL_RIDE}] - r0 < cap - 400; k++) {
          yaw = h.state().player.rideYaw;
          h.stepTicks(30, { mf: 1, ms: 0.15, yaw, aimYaw: yaw, aimPitch: -0.3 });
        }
        const full = () => (h.feedback().events.hopperFull ?? 0) > fb.full0;
        fb.full0 = h.feedback().events.hopperFull ?? 0;
        for (let k = 0; k < 300 && !full(); k++) h.play(3, { mf: 1, ms: 0.15, yaw: h.state().player.rideYaw, aimPitch: -0.3 }, 0.05);
        if (!full()) throw new Error('the hopper did not fill: ' + (h.state().removedBy[${TOOL_RIDE}] - r0) + ' of ' + cap);
        h.advance(0.5, 10);`,
      ),
  },
  {
    how: 'the full Glazier driven up to inlet A: it unloads itself, nobody pressing anything',
    rows: ['unloadStart', 'unloadEnd'],
    act: (p) =>
      inPage(
        p,
        `h.teleport(fb.at.uA + 1.5 / fb.at.ring, fb.at.v);
        h.advance(0.2, 10);
        const end0 = h.feedback().events.unloadEnd ?? 0;
        for (let k = 0; k < 300 && (h.feedback().events.unloadEnd ?? 0) === end0; k++) h.advance(0.1, 10);
        h.advance(0.5, 10);`,
      ),
  },
];

test('the crew, the map and the rides: every row fired and recorded, its sight and its sound (feedback table)', async ({ page }) => {
  test.setTimeout(300_000);
  await stage(
    page,
    `${own([['legs.tubePass', 1], ['legs.zipline', 1], ['crew.bots', 1], ['crew.ants', 1], ['ride.unlock', 1], ['legs.pager', 1], ALL_CERTS])}
    const s0 = h.state();
    const v0 = s0.player.v;
    const ring = ${R_MAJOR} + ${R_TUBE} * Math.sin(v0);
    const uA = s0.player.u + 8 / ring;
    if (!h.command({ t: 'place', kind: 'inlet', u: uA, v: v0 })) throw new Error('inlet A refused');
    if (!h.command({ t: 'place', kind: 'inlet', u: uA + 60 / ring, v: v0 })) throw new Error('inlet B refused');
    fb.at = { u: s0.player.u, v: v0, uA, ring, b: h.state().inlets - 1 };
    h.advance(0.5, 10);`,
    { keys: true },
  );
  await runCases(page, 'crew');
});

// ---- C: the small moments, the fan, popping candy, the finds, the tickets, time away, the party -------------

const HAND_FINDS = FINDS.map((_, k) => k).filter((k) => k !== HAIR_INDEX);
/** Every catalog item and how many levels it has: bought out, the Staff Party Fund opens. */
const LEVELS = CATALOG.map((c) => [c.id, c.price.length, c.price.map((_, i) => priceMc(c, i + 1))] as const);

GROUPS.moments = [
  {
    how: "the first ticket on the rail swapped (the swapTicket command; the rule that swaps with no wait is taken)",
    rows: ['ticketSwapped'],
    act: (p) => inPage(p, `if (!h.command({ t: 'swapTicket', slot: 0 })) throw new Error('the swap was refused: ' + h.state().rail.join(', ')); h.advance(0.6, 10);`),
  },
  {
    how: "the lunch rush brought due (the hooks' moment clock run out)",
    rows: ['lunchRush'],
    act: (p) => inPage(p, `${HINTS_DONE} h.momentNow('lunchRush'); h.advance(0.6, 10);`),
  },
  {
    how: 'the next ticket printed (a swap): it is the rush, stamped',
    rows: ['ticketSwapped', 'rushServed'],
    act: (p) => inPage(p, `if (!h.command({ t: 'swapTicket', slot: 0 })) throw new Error('the swap was refused'); h.advance(0.6, 10);`),
  },
  {
    how: "the drip brought due: the mug is lifted over a spot near the player, who looks at it",
    rows: ['mugLifted'],
    act: (p) => inPage(p, `h.momentNow('mugDrip'); h.advance(1 / 60, 60); h.lookAt(...h.momentsView().dripAt); h.advance(0.2, 10);`),
  },
  {
    how: 'on until the drop lands',
    rows: ['drip'],
    act: (p) =>
      inPage(
        p,
        `const d0 = h.feedback().events.drip ?? 0;
        for (let i = 0; i < 100 && (h.feedback().events.drip ?? 0) === d0; i++) h.advance(0.1, 10);
        h.advance(0.6, 10);`,
      ),
  },
  {
    how: 'out on open frosting, the housefly brought due: it flies in and lands (1.6 s more for the flight in)',
    rows: ['flyLanded'],
    act: (p) =>
      inPage(
        p,
        `h.teleport(${14 / R_MAJOR}, 0);
        h.advance(0.2, 10);
        h.momentNow('housefly');
        const f0 = h.feedback().events.flyLanded ?? 0;
        for (let i = 0; i < 60 && (h.feedback().events.flyLanded ?? 0) === f0; i++) h.advance(0.1, 10);
        // the rules have it down at once; the presentation flies it in, a second or so
        h.advance(1.6, 10);`,
      ),
  },
  {
    how: 'walked up to with the W key held: it takes off and leaves its tip',
    rows: ['flyShooed'],
    act: async (p) => {
      await inPage(p, `const f = h.momentsView().fly; h.lookAt(f.u, f.v); h.look(h.state().camera.yaw, 0); h.advance(0.1, 10);`);
      await p.keyboard.down('KeyW');
      await inPage(p, `for (let i = 0; i < 60 && h.state().fly === 1; i++) h.advance(0.1, 10);`);
      await p.keyboard.up('KeyW');
      await inPage(p, `if (h.state().fly === 1) throw new Error('the fly is still there'); h.advance(0.5, 10);`);
    },
  },
  {
    how: "a buried find uncovered (the hooks' removal over it, as the crew would), the player 6 m off looking at it",
    rows: ['findUncovered'],
    act: (p) =>
      inPage(
        p,
        `fb.find = ${JSON.stringify(HAND_FINDS)}.find((k) => h.state().finds[k] === 0 && (() => { try { h.uncoverFind(k, 'crew'); return true; } catch { return false; } })());
        if (fb.find === undefined) throw new Error('no buried find in a certified zone');
        const [u, v] = h.findsView(fb.find).lies;
        h.teleport(u + 6 / (${R_MAJOR} + ${R_TUBE} * Math.sin(v)), v);
        h.lookAt(u, v);
        h.advance(0.6, 10);`,
      ),
  },
  {
    how: 'walked to 2.5 m of it: the player has seen it; then the map opened, which marks it',
    rows: ['findMarked'],
    act: (p) =>
      inPage(
        p,
        `${HINTS_DONE}
        const [u, v] = h.findsView(fb.find).lies;
        h.teleport(u + 2.5 / (${R_MAJOR} + ${R_TUBE} * Math.sin(v)), v);
        h.lookAt(u, v);
        h.advance(0.5, 10);
        h.screen('map');
        h.advance(0.5, 10);
        h.screen(null);
        h.advance(0.2, 10);`,
      ),
  },
  {
    how: 'a metre from it, Interact (E): picked up',
    rows: ['find'],
    act: async (p) => {
      await inPage(p, `const [u, v] = h.findsView(fb.find).lies; h.teleport(u + 1 / (${R_MAJOR} + ${R_TUBE} * Math.sin(v)), v); h.lookAt(u, v); h.advance(0.2, 10);`);
      await key(p, 'KeyE');
      await inPage(p, `h.advance(1.5, 10); if (h.state().finds[fb.find] !== 2) throw new Error('the find was not picked up');`);
    },
  },
  {
    how: 'the tweezers on a piece of popping candy whose vein is 30 or more, held until it goes, and the chain played out',
    rows: ['pluck', 'fuse', 'pop', 'chain'],
    act: (p) =>
      inPage(
        p,
        `h.command({ t: 'tool', tool: ${TOOL_TWEEZERS} });
        h.advance(0.3, 10);
        const pc = h.candyPiece(0, 0, 30);
        if (!pc) throw new Error('no vein of popping candy 30 long in the certified zones');
        h.teleport(pc.u + 1.1 / (${R_MAJOR} + ${R_TUBE} * Math.sin(pc.v)), pc.v);
        h.lookAt(pc.u, pc.v);
        h.advance(0.3, 10);
        const r0 = h.state().removed;
        for (let i = 0; i < 60 && h.state().removed === r0; i++) {
          const cam = h.state().camera;
          h.play(1, { aimYaw: cam.yaw, aimPitch: cam.pitch, buttons: ${BTN_USE} }, 1 / 60);
        }
        if (h.state().removed === r0) throw new Error('the pluck did not land');
        for (let i = 0; i < 50; i++) h.advance(0.05, 60);`,
      ),
  },
  {
    how: 'a metre from the frosting edge, facing it, the Fan Remote called with the G key on the glaze just short of the edge (the rule that bounces it is taken)',
    rows: ['gust', 'gustBounce', 'gustEnd'],
    act: async (p) => {
      await inPage(
        p,
        `const lim = ${V_MAX} - ${TOOL_TUNING.edgeMargin} / ${R_TUBE};
        h.teleport(${8 / R_MAJOR}, lim - 0.3 / ${R_TUBE});
        h.look(Math.PI / 2, -Math.atan2(${EYE_HEIGHT}, 0.9));
        h.advance(0.3, 10);`,
      );
      await key(p, 'KeyG');
      await inPage(p, `const e0 = h.feedback().events.gustEnd ?? 0; for (let i = 0; i < 80 && (h.feedback().events.gustEnd ?? 0) === e0; i++) h.advance(0.1, 10); h.advance(0.6, 10);`);
    },
  },
  {
    how: 'ten minutes away (the away command, as the page does when it is shown again): the crew worked, the receipt',
    rows: ['away'],
    act: (p) => inPage(p, `h.command({ t: 'away', ticks: 36000 }); h.advance(0.6, 10); if (h.openScreen() !== 'away') throw new Error('no receipt: ' + h.openScreen()); h.screen(null); h.advance(0.2, 10);`),
  },
  {
    how: 'every item of the Supply Locker bought out but the last level of one (not drawn), then that one bought',
    rows: ['fundOpen'],
    before: (p) =>
      inPage(
        p,
        `${AT_CHUTE}
        const levels = ${JSON.stringify(LEVELS)};
        // the money for every level left, and no more: what is left over at the end would go to the party
        let need = 0;
        for (const [id, max, mc] of levels) for (let l = h.state().levels[id] ?? 0; l < max; l++) need += mc[l];
        h.grant(Math.max(0, need - h.state().money));
        fb.last = null;
        for (let pass = 0; pass < 12; pass++)
          for (const [id, max] of levels)
            while ((h.state().levels[id] ?? 0) < max) {
              if (fb.last === null && (h.state().levels[id] ?? 0) === max - 1 && id !== 'paper.cert') {
                fb.last = id;
                break;
              }
              if (fb.last === id && (h.state().levels[id] ?? 0) === max - 1) break;
              if (!h.command({ t: 'buy', item: id })) break;
            }
        h.stepTicks(1, {});
        for (const [id, max] of levels) if ((h.state().levels[id] ?? 0) < max && id !== fb.last) throw new Error('not bought out: ' + id);
        // what the purchases changed has had its turn on the display
        h.advance(0.5, 10);
        ${HINTS_DONE}`,
      ),
    act: (p) => inPage(p, `if (!h.command({ t: 'buy', item: fb.last })) throw new Error('the last purchase was refused'); h.advance(1.5, 10);`),
  },
  {
    how: "the first decoration's money in the fund (the hooks' grant)",
    rows: ['party'],
    act: (p) => inPage(p, `${HINTS_DONE} h.grant(${partyMc(0)}); h.advance(1.5, 10);`),
  },
  {
    how: "a chain ticket on the rail, then every tile that holds popping candy cleared (not drawn; the hooks' tile thinning, as the crew would): no chain can ever be set off again, and the ticket is taken down for good",
    rows: ['ticketGone'],
    before: (p) =>
      inPage(
        p,
        `fb.chain = null;
        for (const id of ['chain30', 'chain40', 'chain60', 'chain90', 'chain150']) {
          try {
            h.dealTicket(id, 0);
            fb.chain = id;
            break;
          } catch (e) {
            if (!String(e).includes('could not print')) throw e;
          }
        }
        if (!fb.chain) throw new Error('no chain ticket to deal');
        h.advance(1, 10);
        ${HINTS_DONE}
        // just past the rail's once-a-second check (not drawn), so that the next one comes in the window
        h.stepTicks((70 - (h.state().tick % 60)) % 60, {});
        let last = -1;
        for (let n = 0; n < 20000; n++) {
          const c = h.candyPiece(0, 0);
          if (!c) break;
          if (c.cell === last) throw new Error('a piece of candy stays after its tile was cleared');
          last = c.cell;
          h.thinTile(0, (Math.floor((c.v + ${V_MAX}) / ${DV} / 8) << ${TU_SHIFT}) | Math.floor(c.u / ${DU} / 8), 'crew');
        }
        if (h.candyPiece(0, 0)) throw new Error('candy left');
        // what that cleared is stepped over (not drawn, and its events dropped), short of the rail's once-a-second check
        h.stepTicks(1, {});
        if (h.state().rail[0] !== fb.chain) throw new Error('the chain ticket left early: ' + h.state().rail.join(', '));`,
      ),
    act: (p) => inPage(p, `h.advance(1.5, 10); if (h.state().rail.includes(fb.chain)) throw new Error('the chain ticket is still up');`),
  },
];

test('the small moments, the fan, popping candy, the finds, the tickets, time away and the party: every row fired and recorded (feedback table)', async ({ page }) => {
  test.setTimeout(400_000);
  await stage(
    page,
    `${own([['fan.unlock', 1], ['crew.ants', 1], ALL_CERTS])}
    past();
    ${AT_CHUTE}
    for (const id of ['swapAnytime', 'fanBounce']) if (!h.command({ t: 'perk', id, on: true })) throw new Error('the rule ' + id + ' was refused: ' + JSON.stringify(h.state().stars));
    const me = h.state().player;
    if (!h.command({ t: 'place', kind: 'colony', u: me.u + 12 / ${R_MAJOR}, v: me.v })) throw new Error('the colony was refused');
    h.command({ t: 'tool', tool: ${TOOL_TWEEZERS} });
    h.advance(0.5, 10);`,
    { keys: true },
  );
  await inPage(page, HINTS_DONE);
  await runCases(page, 'moments');
});

// ---- D: the end -------------------------------------------------------------------------------------------

GROUPS.end = [
  {
    how: "the reference shift just short of Last Call (the 'lastCall' fixture), every colony taken up, one colony and the flag set down on finished glaze 3 m from the player; played on until Last Call comes and both move themselves to where work is left",
    rows: ['lastCall', 'colonyMoved', 'flagMoved'],
    act: (p) =>
      inPage(
        p,
        `const ev = () => h.feedback().events;
        const e0 = { ...ev() };
        const done = () => ['lastCall', 'colonyMoved', 'flagMoved'].every((k) => (ev()[k] ?? 0) > (e0[k] ?? 0));
        for (let i = 0; i < 300 && !done(); i++) h.advance(0.1, 10);
        h.advance(0.5, 10);
        fb.left = h.state().remaining;`,
      ),
  },
  {
    how: 'the crew take all but the protected last one (all but 3,000 first, and that backlog stepped over); the call home taken (the home command), back by the last one',
    rows: ['lastOne'],
    narrow: { lastOne: { seen: ['banner', 'spotlight'], sound: [], why: "the catalog bought out, the pouch pays as it goes: nothing is held at the last one, so no register (heard in the verb group's case, with the pouch full)" } },
    before: (p) =>
      inPage(
        p,
        `if (h.state().lastOne >= 0) throw new Error('the crew reached the last one first: ' + fb.left + ' were left after the moves');
        h.crewRemove(h.state().remaining - 3000);
        h.stepTicks(1, {});`,
      ),
    act: (p) => inPage(p, LAST_ONE_CALL),
  },
  {
    how: 'at the last one, plucked: the silence, 1.1 s of it',
    rows: ['pluck', 'cleared'],
    before: (p) =>
      inPage(
        p,
        `if (h.state().chuteDistance > 6) {
          if (!h.command({ t: 'home' })) throw new Error('the ride home was refused');
          for (let i = 0; i < 100 && h.state().travel.t > 0; i++) h.advance(0.25, 10);
        }
        const at = h.state().lastAt;
        h.lookAt(at[0], at[1], 0.12);
        h.advance(0.5, 10);
        fb.tg = h.nearestTarget();
        if (!fb.tg) throw new Error('the last one is not within reach');
        h.look(fb.tg.yaw, fb.tg.pitch);
        h.advance(0.2, 10);`,
      ),
    act: (p) =>
      inPage(
        p,
        `h.play(30, { aimYaw: fb.tg.yaw, aimPitch: fb.tg.pitch, buttons: ${BTN_USE} }, 1 / 60);
        if (h.state().remaining !== 0) throw new Error('the last one is still there');
        h.advance(1.1 - 0.5, 20);`,
      ),
  },
  {
    how: 'after the bell has called, at the service bell, Interact (E): order up',
    rows: ['ending'],
    before: (p) =>
      inPage(
        p,
        `h.advance(1.2, 10);
        h.teleport(${bell.x / R_MAJOR}, ${(bell.y + 1.2) / R_TUBE});
        h.look(-Math.PI / 2, 0.1);
        h.advance(0.2, 10);`,
      ),
    act: async (p) => {
      await key(p, 'KeyE');
      await inPage(p, `if (h.state().endTick < 0) throw new Error('the bell did not end the shift'); h.advance(${ENDING_SHOW.reachIn + 1}, 10);`);
    },
  },
  {
    how: 'the receipt put away; the Hair uncovered and picked up after the ending (the takeFind command)',
    rows: ['find', 'reviewAmended'],
    before: (p) =>
      inPage(
        p,
        `for (let i = 0; i < 40 && h.openScreen() !== 'ending'; i++) h.advance(0.5, 4);
        h.screen(null);
        h.advance(0.2, 10);
        if (!h.findsView(${HAIR_INDEX}).lies) h.uncoverFind(${HAIR_INDEX});
        const [u, v] = h.findsView(${HAIR_INDEX}).lies;
        h.teleport(u + 1 / (${R_MAJOR} + ${R_TUBE} * Math.sin(v)), v);
        h.lookAt(u, v);
        h.advance(0.3, 10);`,
      ),
    act: (p) =>
      inPage(
        p,
        `if (!h.command({ t: 'takeFind', find: ${HAIR_INDEX} })) throw new Error('the Hair was not picked up');
        const said = () => (document.querySelector('.hint.show')?.textContent ?? '').includes(${JSON.stringify(t('hud.reviewAmended'))});
        for (let i = 0; i < 60 && !said(); i++) h.advance(0.5, 4);
        if (!said()) throw new Error('the amended review was not said');`,
      ),
  },
];

test('the end: Last Call, the last one, the silence, the bell, the Hair after: every row fired and recorded (feedback table)', async ({ page }) => {
  test.setTimeout(300_000);
  await stage(
    page,
    `h.fixture('lastCall');
    h.command({ t: 'tool', tool: ${TOOL_TWEEZERS} });
    while (h.state().colonies.length > 0) if (!h.command({ t: 'pickup', kind: 'colony', index: 0 })) throw new Error('a colony was not taken up');
    // the finished tile nearest the player, away from the Pass's furniture
    const me = h.state().player;
    const all = h.tiles(Array.from({ length: ${TU * TV} }, (_, i) => i));
    const mid = (i) => [((i & ${TU - 1}) * 8 + 4) * ${DU}, -${V_MAX} + ((i >> ${TU_SHIFT}) * 8 + 4) * ${DV}];
    let best = -1;
    let bd = 1e9;
    for (let i = 0; i < all.length; i++) {
      if (all[i][1] === 0 || all[i][0] !== 0) continue;
      const [u, v] = mid(i);
      const d = Math.hypot(Math.atan2(Math.sin(u - me.u), Math.cos(u - me.u)) * ${R_MAJOR}, (v - me.v) * ${R_TUBE});
      if (d > 12 && d < bd) {
        bd = d;
        best = i;
      }
    }
    if (best < 0) throw new Error('no finished tile');
    const [cu, cv] = mid(best);
    const ring = ${R_MAJOR} + ${R_TUBE} * Math.sin(cv);
    if (!h.command({ t: 'place', kind: 'colony', u: cu, v: cv })) throw new Error('the colony was refused');
    h.teleport(cu + 3 / ring, cv);
    h.lookAt(cu, cv);
    h.advance(0.2, 10);
    if (!h.command({ t: 'place', kind: 'flag', u: cu - 3 / ring, v: cv })) throw new Error('the flag was refused');
    h.advance(0.5, 10);`,
    { keys: true },
  );
  await runCases(page, 'end');
});

// ---- the coverage: every row has a case ---------------------------------------------------------------------

// ---- the caps at late-game rates, sight and sound together ------------------------------------------------

/** Most of each figure in one frame of the late-game window, and the totals over it. */
interface LatePeek {
  frames: number;
  secs: number;
  most: Record<string, number>;
  d: Record<string, number>;
  loops: Record<string, number>;
  cut: Record<string, number>;
  sounds: Record<string, number>;
  events: Record<string, number>;
  audio: Record<string, unknown>;
}

test('caps at late-game rates, sight and sound together (the 4h fixture: the crew, busbots, posts and flies at work, a gust and a popping-candy chain at once, the scraper held): every cap holds and merges, nothing is cut short or dropped', async ({ page }) => {
  test.setTimeout(400_000);
  await stage(
    page,
    `h.fixture('4h');
    if (!((h.state().levels['fan.unlock'] ?? 0) > 0)) {
      h.grant(${priceMc(CATALOG[CATALOG_INDEX.get('fan.unlock')!], 1)});
      if (!h.command({ t: 'buy', item: 'fan.unlock' })) throw new Error('no Fan Remote at four hours');
    }
    h.advance(1, 10);`,
    { keys: true },
  );
  await expect.poll(() => page.evaluate(() => window.__hts!.audio().state)).toBe('running');
  // the tweezers on a piece of popping candy with a long vein, held until it goes: the chain is lit
  await inPage(
    page,
    `h.command({ t: 'tool', tool: ${TOOL_TWEEZERS} });
    h.advance(0.2, 10);
    const pc = h.candyPiece(0, 0, 40);
    if (!pc) throw new Error('no vein of popping candy 40 long at four hours');
    h.teleport(pc.u + 1.1 / (${R_MAJOR} + ${R_TUBE} * Math.sin(pc.v)), pc.v);
    h.lookAt(pc.u, pc.v);
    h.advance(0.2, 10);
    const r0 = h.state().removed;
    for (let i = 0; i < 60 && h.state().removed === r0; i++) {
      const cam = h.state().camera;
      h.play(1, { aimYaw: cam.yaw, aimPitch: cam.pitch, buttons: ${BTN_USE} }, 1 / 60);
    }
    if (h.state().removed === r0) throw new Error('the pluck did not land');
    if (!h.command({ t: 'tool', tool: ${TOOL_SCRAPER} })) throw new Error('no scraper at four hours');
    h.advance(0.1, 10);
    h.audioDo('resetPeak');
    const f = h.feedback();
    fb.a = { f, audio: h.audio(), cand: h.candyView(), removed: h.state().removed, tiles: h.state().tilesDone, crew: h.state().removedBy };`,
  );
  // the player at work as they would be: the scraper held down (Use, the left button), walking on (W), and the
  // Fan Remote called (G) into the glaze ahead, while the chain burns and the crew works
  await page.mouse.move(640, 360);
  await page.mouse.down();
  await page.keyboard.down('KeyW');
  await key(page, 'KeyG');
  const r = (await inPage(
    page,
    `const most = {};
    const top = (k, x) => { most[k] = Math.max(most[k] ?? 0, x); };
    const loops = {};
    let last = h.feedback();
    let frames = 0;
    for (let i = 0; i < 90; i++) {
      h.advance(1 / 30, 30);
      frames++;
      const f = h.feedback();
      const au = h.audio();
      top('leaps', f.leaps - last.leaps);
      top('skitter', f.skitter - last.skitter);
      top('winds', f.winds - last.winds);
      top('gusted', f.gusted - last.gusted);
      top('blown', f.gusted - last.gusted + f.leaps - last.leaps);
      top('sheens', f.sheens.now.rect + f.sheens.now.zone + f.sheens.now.wave);
      top('counters', f.counters.length);
      top('flies', f.swarm[0] + f.swarm[1]);
      top('voices', au.voices);
      let pops = 0;
      for (const [k, n] of Object.entries(f.sounds)) if (/^pop\\d+$/.test(k)) pops += n - (last.sounds[k] ?? 0);
      top('pops', pops);
      for (const [k, n] of Object.entries(au.loops)) loops[k] = Math.max(loops[k] ?? 0, n);
      last = f;
    }
    const a = fb.a;
    const b = { f: last, audio: h.audio(), cand: h.candyView(), removed: h.state().removed, tiles: h.state().tilesDone, crew: h.state().removedBy };
    const minus = (x, y) => Object.fromEntries(Object.keys(x).map((k) => [k, x[k] - (y[k] ?? 0)]));
    const d = {
      removed: b.removed - a.removed,
      tiles: b.tiles - a.tiles,
      crew: ${JSON.stringify(CREW_SOURCES)}.reduce((s, i) => s + b.crew[i] - a.crew[i], 0),
      sparks: b.cand.sparks - a.cand.sparks,
      bursts: b.cand.bursts - a.cand.bursts,
      blasts: b.cand.blasts - a.cand.blasts,
      winds: b.f.winds - a.f.winds,
      gusted: b.f.gusted - a.f.gusted,
      skitter: b.f.skitter - a.f.skitter,
      leaps: b.f.leaps - a.f.leaps,
      puffs: b.f.puffs - a.f.puffs,
      merged: b.audio.merged - a.audio.merged,
      gaveWay: b.audio.gaveWay - a.audio.gaveWay,
      dropped: b.audio.dropped - a.audio.dropped,
      sheensMerged: b.f.sheens.merged - a.f.sheens.merged,
      ...Object.fromEntries(Object.entries(minus(b.f.juice, a.f.juice)).map(([k, v]) => ['juice.' + k, v])),
    };
    return { frames, secs: frames / 30, most, d, loops, cut: minus(b.f.cutShort, a.f.cutShort), sounds: minus(b.f.sounds, a.f.sounds), events: minus(b.f.events, a.f.events), audio: b.audio };`,
  )) as LatePeek;
  await page.keyboard.up('KeyW');
  await page.mouse.up();
  const nz = (o: Record<string, number>): string => list(Object.fromEntries(Object.entries(o).filter(([, v]) => v !== 0)));
  console.log(
    `[feedback] late game, ${r.secs.toFixed(1)} s of the 4h fixture drawn: ${r.d.removed} sprinkles (${r.d.crew} by the crew), ${r.d.tiles} tiles; ` +
      `events ${nz(r.events)}; most in a frame ${nz(r.most)}; over the window ${nz(r.d)}; loops at most ${nz(r.loops)}; pieces cut short ${nz(r.cut) || 'none'}; ` +
      `sounds ${nz(r.sounds)}; voices at most ${String(r.audio.peakVoices)} of ${String(r.audio.cap)}`,
  );
  // the scene is the one the brief names: everything at work at once
  expect(r.audio.state).toBe('running');
  expect(r.d.crew, 'the crew at work').toBeGreaterThan(0);
  expect(r.d.tiles, 'tiles finished').toBeGreaterThan(0);
  expect(r.events.pop ?? 0, 'the chain popping').toBeGreaterThan(20);
  expect(r.events.gust ?? 0, 'the gust').toBe(1);
  expect(r.d.skitter, "the scraper's pieces").toBeGreaterThan(0);
  expect(r.d.winds, "the gust's streaks").toBeGreaterThan(0);
  // sight: each per-frame cap held; what was over it merged (puffs, larger sparks, one wipe), and no pool wrote over a piece in the air
  expect(r.most.leaps, 'leaping pieces a frame').toBeLessThanOrEqual(FEEDBACK_CAPS.leapsPerFrame);
  expect(r.most.skitter, 'skittering pieces a frame').toBeLessThanOrEqual(FEEDBACK_CAPS.skitterPerFrame);
  expect(r.most.winds, 'wind streaks a frame').toBeLessThanOrEqual(WIND_PER_FRAME);
  // the gust's own 48, and the stragglers of the tiles it finished, which it blows off within the 24 leaps a frame
  expect(r.most.blown, 'blown and leaping pieces a frame').toBeLessThanOrEqual(GUST_PIECES_PER_FRAME + FEEDBACK_CAPS.leapsPerFrame);
  expect(r.most.sheens, 'sheens at once').toBeLessThanOrEqual(FEEDBACK_CAPS.sheens);
  expect(r.most.counters, "inlets' counters drawn").toBeLessThanOrEqual(FEEDBACK_CAPS.counters);
  expect(r.most.flies, 'flies drawn').toBeLessThanOrEqual(SWARM_CAP);
  // the effects' clock runs with the frames: their rates over the window, with a frame's worth of slack
  const fxSecs = r.secs + 1 / 30;
  expect(r.d.sparks, 'sparks a second').toBeLessThanOrEqual(SPARK_RATE * fxSecs + 1);
  expect(r.d.bursts, 'bursts a second').toBeLessThanOrEqual(BURST_RATE * fxSecs + 1);
  expect(r.d.blasts, 'blown pieces a second').toBeLessThanOrEqual(BLAST_RATE * fxSecs + 1);
  // (a gust's pieces past their pool are not drawn: a sample of what it took, logged as gustFull)
  for (const [pool, n] of Object.entries(r.cut)) if (pool !== 'gustFull') expect(n, pool === 'blastFull' ? 'pieces blown off by the candy not drawn' : `pieces of the ${pool} pool written over while in the air`).toBe(0);
  expect(r.d['juice.fxFull'], "frames whose list of pieces from the rules came full").toBe(0);
  expect(r.d['juice.leapOver'], 'tiles past the leap queue').toBe(0);
  expect(r.d['juice.areaPieces']).toBe(r.d['juice.areaSkitter'] + r.d['juice.areaPuffed'] + r.d['juice.areaVac']);
  expect(r.d['juice.leapt'] + r.d['juice.leapPuffed'] + r.d['juice.leapUnseen']).toBeGreaterThanOrEqual(r.d['juice.stragglers']);
  // sound: the voices held to the cap, the rest merged or gave way, none dropped; each texture one loop; the pops
  // two a frame at most and, above twelve a second, one crackle
  expect(r.audio.peakVoices as number).toBeLessThanOrEqual(r.audio.cap as number);
  expect(r.d.dropped, 'sounds dropped').toBe(0);
  for (const [name, n] of Object.entries(r.loops)) expect(n, `voices of the ${name} loop`).toBeLessThanOrEqual(1);
  expect(r.most.pops, 'pops a frame').toBeLessThanOrEqual(POPS_PER_FRAME);
  expect(r.sounds.crackle ?? 0, 'the pops merged into a crackle').toBeGreaterThan(0);
  expect(r.sounds.scrape ?? 0, "the scraper's texture").toBeGreaterThan(0);
  expect(r.sounds.gust ?? 0, "the gust's rush").toBe(1);
});

test('every row of the feedback table has a case here, and the cases together fire all of each row @check', async () => {
  const all = Object.values(GROUPS).flat();
  const missing: string[] = [];
  for (const r of ROWS) {
    const cases = all.filter((c) => c.rows.includes(r));
    if (cases.length === 0) {
      missing.push(`the row '${r}' has no case: add one to a group of tests/e2e/feedback.spec.ts that triggers its event in the game and lists '${r}' in its rows`);
      continue;
    }
    // what the row names, all of it, fired in one case or another
    const seen = new Set(cases.flatMap((c) => expected(c, r).seen));
    const sound = new Set(cases.flatMap((c) => expected(c, r).sound));
    for (const s of FEEDBACK[r].seen) if (!seen.has(s)) missing.push(`the row '${r}': no case expects its sight '${s}'`);
    for (const s of FEEDBACK[r].sound) if (!sound.has(s)) missing.push(`the row '${r}': no case expects its sound '${s}'`);
  }
  for (const c of all) for (const r of c.rows) if (!(r in FEEDBACK)) missing.push(`a case names '${r}', which is not a row of the table`);
  expect(missing).toEqual([]);
});
