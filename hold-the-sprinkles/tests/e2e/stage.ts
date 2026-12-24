// Staging helpers shared by the browser specs: buying what a moment needs
// through the rules, worked out from the catalog table so that the specs follow
// every retune.

import type { Page } from '@playwright/test';
import { CATALOG as ROWS, CATALOG_INDEX, priceMc } from '../../src/content/catalog.ts';
import { passProp } from '../../src/content/pass.ts';
import { TICKETS } from '../../src/content/tickets.ts';
import { ZONES } from '../../src/content/zones.ts';
import { STAGE_EASE } from '../../src/render/daylight.ts';
import { DU, DV, EYE_HEIGHT, R_MAJOR, R_TUBE, TOTAL_SPRINKLES, TU, TU_SHIFT, TV, V_MAX } from '../../src/sim/geom.ts';
import { BTN_POUR, BTN_USE } from '../../src/sim/state.ts';

/** Buy through the rules, failing the stage if a purchase is refused. Runs in the page. */
export const BUY = `
  const buy = (id, n = 1) => {
    for (let i = 0; i < n; i++) if (!h.command({ t: 'buy', item: id })) throw new Error('purchase refused: ' + id);
  };
`;

/**
 * The certificate level whose zones, with the first, hold `share` of the donut and a point more (the
 * crew's staging leaves the Pass its own tiles: h.crewRemove).
 */
function certsFor(share: number): number {
  const zones = ROWS[CATALOG_INDEX.get('paper.cert')!].zones ?? [];
  const shareOf = (id: number): number => ZONES.find((z) => z.id === id)!.share;
  let held = shareOf(1);
  for (let l = 0; l < zones.length; l++) {
    if (held >= share + 0.01) return l;
    held += shareOf(zones[l]);
  }
  return zones.length;
}

/**
 * Every purchase needed to own each target at its level, requirements first,
 * and what they cost in all (mc), from the levels `owned` already. A row that arrives with the progress
 * (`opensAt`, LG-7) waits for its share of the donut: the certificates for the zones that hold it come
 * first, then a step `clear <share>` that own() turns into the crew clearing it through the rules.
 */
export function plan(targets: readonly (readonly [string, number])[], owned: readonly (readonly [string, number])[] = []): { ids: string[]; mc: number } {
  const have = new Map<string, number>(owned);
  const ids: string[] = [];
  let mc = 0;
  const need = (id: string, level: number): void => {
    const i = CATALOG_INDEX.get(id);
    if (i === undefined) throw new Error('no catalog row ' + id);
    const item = ROWS[i];
    for (const [r, l] of item.requires ?? []) need(r, l);
    if (item.opensAt !== undefined && level > 0 && (have.get(id) ?? 0) === 0) {
      need('paper.cert', certsFor(item.opensAt));
      ids.push(`clear ${item.opensAt}`);
    }
    while ((have.get(id) ?? 0) < level) {
      const next = (have.get(id) ?? 0) + 1;
      for (const [from, [r, l]] of item.needsFrom ?? []) if (next >= from) need(r, l);
      mc += priceMc(item, next);
      have.set(id, next);
      ids.push(id);
    }
  };
  for (const [id, l] of targets) need(id, l);
  return { ids, mc };
}

/** Every zone's certificate: area tools and the crew only work where a zone is certified. */
export const ALL_CERTS = ['paper.cert', ROWS[CATALOG_INDEX.get('paper.cert')!].price.length] as const;

/**
 * In the page: clear `share` of the donut, if it is not clear yet, as the crew would, through the rules
 * (h.crewRemove: whole cells from the far tiles of the certified zones). For the rows that arrive with
 * the progress (`opensAt`).
 */
export const CLEAR_TO = `
  const clearTo = (share) => {
    const goal = Math.ceil(share * ${TOTAL_SPRINKLES});
    const done = ${TOTAL_SPRINKLES} - h.state().remaining;
    if (done < goal) h.crewRemove(goal - done);
  };
`;

/**
 * In the page: the light is the time of day the share removed brings (D168), eased in long since, as a player sees
 * it once the ease's display seconds have gone by: one frame that long, with no time in the world. The whole ease:
 * the frame that finishes it hands the stage's own light to the shaders (M6-27). Without it a staged clear was
 * caught a second or two into the six-second ease from the morning, and a shift two thirds cleared stood in the
 * morning light.
 */
export const SETTLED = `h.play(0, {}, ${STAGE_EASE});`;

/**
 * In the page: a clear stands for hours of work, and the player stands after them, as one who saw them go by
 * (LG-9). What they left in the rules' event list (tens of thousands of finished tiles, and the certificates and
 * purchases before them) is past: one tick of the rules takes it (h.stepTicks drops the events it stepped over),
 * so that what is bought next reaches the game as it happens. Without it the rules let go of a backlog of over
 * 8,192 events all at once on the first tick of play, the next purchase's own with it, and the Fan Remote's
 * purchase hint was never shown. And the pages the Employee Handbook issued on the way were read as they came,
 * and the light has settled into the time of day the clear brought (SETTLED).
 */
export const PAST = `
  const past = () => {
    h.stepTicks(1, {});
    for (const id of h.handbook().unread) h.handbookTurn(id);
    ${SETTLED}
  };
`;

/** What the tutorial buys: the reference player's first purchase (docs/BALANCE.md: the tweezers' speed, 0:12 into its shift). */
export const TUTORIAL_BUY = ['tweezers.speed', 1] as const;

const chute = passProp('chute');

/**
 * In the page, on a new shift: `tutorial()` plays the tutorial through the rules as a player does in a shift's
 * first minutes, so that a stage that stands for a later point stands where a played shift would (M5-13): its
 * tickets (the rows marked tutorial in content/tickets.ts) come one at a time and each is filled by the
 * player's own work. Ten plucked by hand where the shift begins; poured down the chute; the tweezers' first
 * level bought with what they paid (TUTORIAL_BUY); the open tile nearest the player finished by hand (the hooks'
 * thinTile credits the tweezers, so its Clean Sweep is the player's). The rules' events of those seconds are
 * past (h.stepTicks drops them), as are the pages the handbook issued. Then the interface has a few seconds of
 * play, as the player gave it: it sees the stars, and the first Gold Star's hint ("A Gold Star. Trade it for a
 * house rule...") shows and goes, with whatever waited behind it. The player is back where the shift began,
 * looking the same way, the pouch empty.
 */
export const TUTORIAL = `
  const tutorial = () => {
    const begun = h.state();
    const home = begun.player;
    const view = begun.camera;
    const onRail = (id) => h.state().rail.includes(id);
    for (const [id, kind] of ${JSON.stringify(TICKETS.filter((d) => d.tutorial).map((d) => [d.id, d.kind]))}) {
      // dealt once a second, once the one before it is filled
      for (let i = 0; i < 120 && !onRail(id); i++) h.stepTicks(1, { buttons: 0 });
      if (!onRail(id)) throw new Error('the tutorial ticket ' + id + ' was not dealt');
      for (let n = 0; n < 40 && onRail(id); n++) {
        if (kind === 'pluck') {
          const tg = h.nearestTarget();
          if (!tg) throw new Error('nothing within reach to pluck');
          h.stepTicks(22, { aimYaw: tg.yaw, aimPitch: tg.pitch, buttons: ${BTN_USE} });
        } else if (kind === 'pour') {
          h.teleport(${(chute.x + 1.05) / R_MAJOR}, ${(chute.y + 0.75) / R_TUBE});
          h.stepTicks(30, { buttons: ${BTN_POUR} });
        } else if (kind === 'buy') {
          if (!h.command({ t: 'buy', item: '${TUTORIAL_BUY[0]}' })) throw new Error('the tutorial purchase was refused, with ' + h.state().money + ' mc');
          h.stepTicks(1, { buttons: 0 });
        } else if (kind === 'tiles') {
          h.teleport(home.u, home.v);
          h.thinTile(0, -1, 'hand');
          h.stepTicks(1, { buttons: 0 });
        } else throw new Error('no staging for a tutorial ticket of kind ' + kind);
      }
      if (onRail(id)) throw new Error('the tutorial ticket ' + id + ' was not filled');
    }
    if (h.state().pouchN !== 0) throw new Error('the pouch holds ' + h.state().pouchN + ' after the tutorial');
    h.teleport(home.u, home.v);
    h.look(view.yaw, view.pitch);
    for (const id of h.handbook().unread) h.handbookTurn(id);
    h.advance(1, 4, { drawEvery: 4 });
    for (let i = 0; i < 30 && document.querySelector('.hint.show'); i++) h.advance(1, 4, { drawEvery: 4 });
    if (document.querySelector('.hint.show')) throw new Error('the hint line is still busy after the tutorial: ' + document.querySelector('.hint.show').textContent);
  };
`;

/**
 * Buy everything the targets need, in order, with the money for it granted first, on a shift that has been
 * through its tutorial (a stage that buys stands for a point past it). With `tutorial` false, on a new shift
 * that has not: for a test whose subject comes before it (a find's stars as the shift's first). Runs in the page
 * (h is the hooks).
 */
export function own(targets: readonly (readonly [string, number])[], opts: { tutorial?: boolean } = {}): string {
  const tutorial = opts.tutorial ?? true;
  const p = plan(targets, tutorial ? [TUTORIAL_BUY] : []);
  return `${BUY}${CLEAR_TO}${PAST}${tutorial ? `${TUTORIAL}\n  tutorial();` : ''}
  h.grant(${p.mc + 10_000_000});
  for (const id of ${JSON.stringify(p.ids)}) {
    if (id.startsWith('clear ')) {
      clearTo(Number(id.slice(6)));
      past();
    } else buy(id);
  }`;
}

/**
 * Defines `railAs(ids)` in the page: order tickets `ids` on the rail, the first in slot 0 and so on, each printed
 * out of the deck (h.dealTicket: the ticket its slot held goes back into the deck). The deck deals what it holds
 * as the progress comes, so the rail can already hold one of them in another slot (past the tutorial, 210,000
 * removed deals hand50 and red200): that slot is printed over first, which puts it back into the deck before its
 * own turn comes. Then the rail is checked.
 */
export const RAIL_AS = `
  const railAs = (ids) => {
    const rail = () => h.state().rail;
    const r0 = rail();
    const misplaced = ids.map((id, i) => i < r0.length && r0[i] !== id && ids.includes(r0[i]));
    const order = ids.map((_, i) => i).sort((a, b) => Number(misplaced[b]) - Number(misplaced[a]) || a - b);
    for (const i of order) if (rail()[i] !== ids[i]) h.dealTicket(ids[i], i);
    if (JSON.stringify(rail().slice(0, ids.length)) !== JSON.stringify(ids)) throw new Error('the rail holds ' + rail().join(', '));
  };
`;

/**
 * Defines `compassClash()` in the page: '' when every label shown on the compass strip lies on the
 * strip and clear of every other label and of every other mark's icon, else what runs into what.
 */
export const COMPASS_CLEAR = `
  const compassClash = () => {
    const strip = document.querySelector('.hud-compass').getBoundingClientRect();
    const shown = [...document.querySelectorAll('.compass-mark:not(.hidden)')];
    const labelled = shown.filter((m) => !m.classList.contains('bare') && !m.classList.contains('plain'));
    const over = (a, b) => a.left < b.right && b.left < a.right;
    for (const a of labelled) {
      const ra = a.querySelector('.compass-label').getBoundingClientRect();
      if (ra.left < strip.left - 0.5 || ra.right > strip.right + 0.5) return 'a label runs off the strip: ' + a.textContent;
      for (const b of shown) {
        if (b === a) continue;
        if (labelled.includes(b) && over(ra, b.querySelector('.compass-label').getBoundingClientRect()))
          return 'two labels overlap: ' + a.textContent + ' and ' + b.textContent;
        if (over(ra, b.querySelector('.compass-icon').getBoundingClientRect()))
          return 'a label runs over another mark: ' + a.textContent + ' over ' + (b.textContent || b.className);
      }
    }
    return '';
  };
`;

/**
 * Play on, half a second at a time (in frames of a quarter second), until the
 * hint line under the counter is empty: the hints a stage brought (the first
 * stars', the Employee Handbook's notice of the pages its purchases issued)
 * have had their turn and none is waiting, since one waiting shows as soon as
 * the line is free. For a test that then looks for a hint of its own.
 */
export async function hintsDone(page: Page, maxSecs = 40): Promise<void> {
  const done = await page.evaluate((max) => {
    const h = window.__hts!;
    for (let t = 0; t < max; t += 0.5) {
      h.advance(0.5, 4);
      if (!document.querySelector('.hint.show')) return true;
    }
    return false;
  }, maxSecs);
  if (!done) throw new Error(`the hint line was still busy after ${maxSecs} s`);
}

/**
 * In the page: well away from the Pass, whatever place a shift's last stroke left the player at. A shift can end at
 * the Pass itself, where no ride home is offered and no flag may stand; it goes 40 m round the ring.
 */
export const OFF_THE_PASS = `
  if (h.state().chuteDistance <= 8) h.teleport(${40 / R_MAJOR}, 0);`;

/** In the page, with one sprinkle left: the ride home taken, one frame in `every` drawn. */
export const rideHome = (every = 1): string => `${OFF_THE_PASS}
  if (!h.command({ t: 'home' })) throw new Error('the ride home was refused');
  for (let i = 0; i < 100 && h.state().travel.t > 0; i++) h.advance(0.25, 10, { drawEvery: ${every} });`;

/** The reference shift at its last sprinkle: called home, and the ride home taken. */
export const LAST_ONE = `
  h.freeze(true);
  h.fixture('last');
  h.command({ t: 'tool', tool: 0 });
  if (h.state().remaining !== 1) throw new Error('not one left: ' + h.state().remaining);
  ${rideHome()}`;

/**
 * ... the last one plucked through the rules, the silence and the bell's own call (with its hint, the
 * player being away from the bell); then standing in front of the bell, facing it.
 */
export const PLUCK = `
  const at = h.state().lastAt;
  h.lookAt(at[0], at[1], 0.12);
  h.advance(0.5, 10);
  const tg = h.nearestTarget();
  if (!tg) throw new Error('the last one is not within reach');
  h.look(tg.yaw, tg.pitch);
  h.advance(0.2, 10);
  h.play(30, { aimYaw: tg.yaw, aimPitch: tg.pitch, buttons: ${BTN_USE} }, 1 / 60);
  if (h.state().remaining !== 0) throw new Error('the last one is still there');
  h.advance(1.8, 18);
  if (!h.state().bellDue) throw new Error('the bell is not due');
  h.teleport(${passProp('bell').x / R_MAJOR}, ${(passProp('bell').y + 1.2) / R_TUBE});
  h.look(-Math.PI / 2, 0.1);
  h.advance(0.2, 10);`;

/**
 * In the page (M6-13): stand in zone `zone` on untouched ground, up to three tiles from its edge and from any
 * worked tile, as near the top of the donut as the zone allows and 6 m or more from the Pass, facing away from
 * the Pass, the tweezers in hand and aimed at the glaze `ahead` metres in front, so that the reticle is on the
 * piece their catch takes first and its name shows under it; the instanced pieces fill the lower half of the
 * view and the painted field runs out beyond them. Defines `look`, the input that keeps the view.
 */
export const IN_ZONE = (zone: number, ahead = 2.3): string => `
  const zTiles = h.tiles(Array.from({ length: ${TU * TV} }, (_, i) => i));
  const zOk = zTiles.map((r) => r[3] === ${zone} && r[0] > 0 && r[0] === r[1]);
  const zOkAt = (ti, tj) => tj >= 0 && tj < ${TV} && zOk[(tj << ${TU_SHIFT}) | ((ti + ${TU}) & ${TU - 1})];
  let zBest = -1;
  let zScore = -1e9;
  for (let i = 0; i < zOk.length; i++) {
    if (!zOk[i]) continue;
    const ti = i & ${TU - 1};
    const tj = i >> ${TU_SHIFT};
    let margin = 0;
    for (let r = 1; r <= 3; r++) {
      let all = true;
      for (let dj = -r; dj <= r && all; dj++) for (let di = -r; di <= r && all; di++) all = zOkAt(ti + di, tj + dj);
      if (!all) break;
      margin = r;
    }
    const u = (ti * 8 + 4) * ${DU};
    const v = -${V_MAX} + (tj * 8 + 4) * ${DV};
    const uw = u > Math.PI ? u - 2 * Math.PI : u;
    const score = margin * 1000 - Math.abs(v) * ${R_TUBE} - (Math.hypot(uw * ${R_MAJOR}, v * ${R_TUBE}) < 6 ? 500 : 0);
    if (score > zScore) {
      zScore = score;
      zBest = i;
    }
  }
  if (zBest < 0) throw new Error('no untouched ground in zone ${zone}');
  const zu = ((zBest & ${TU - 1}) * 8 + 4) * ${DU};
  const zv = -${V_MAX} + ((zBest >> ${TU_SHIFT}) * 8 + 4) * ${DV};
  h.teleport(zu, zv);
  const zAway = Math.atan2(zv * ${R_TUBE}, (zu > Math.PI ? zu - 2 * Math.PI : zu) * ${R_MAJOR});
  const look = { yaw: zAway, aimYaw: zAway, aimPitch: -Math.atan2(${EYE_HEIGHT}, ${ahead}) };
  h.play(1, look, 0);
  if (!h.command({ t: 'tool', tool: 0 })) throw new Error('tweezers refused');
  h.overlay('none');
  // pieces lie further apart in the far zones than the tweezers' catch is wide: step the aim out a few
  // centimetres at a time, and a little to the side, until a piece is in it
  for (let k = 0; k < 60; k++) {
    look.aimPitch = -Math.atan2(${EYE_HEIGHT}, ${ahead} + (k % 12) * 0.02);
    look.aimYaw = zAway + (Math.floor(k / 12) - 2) * 0.02;
    look.yaw = look.aimYaw;
    h.play(1, look, 0);
    if (h.state().aim.n > 0) break;
  }
  h.look(look.yaw, look.aimPitch);
  for (let i = 0; i < 4; i++) h.play(6, look, 0.1);
  if (h.state().aim.n === 0) throw new Error('the tweezers have nothing in their catch in zone ${zone}');`;

/**
 * In the page: the zone-2 tile nearest the player (`near`: its index and middle), and the player stood `back`
 * metres short of it on the line from where they stand, looking at it.
 */
export const BEFORE_ZONE2 = (back: number): string => `
  const all = h.tiles(Array.from({ length: ${TU * TV} }, (_, i) => i));
  const me = h.state().player;
  const mid = (i) => [((i & ${TU - 1}) * 8 + 4) * ${DU}, -${V_MAX} + ((i >> ${TU_SHIFT}) * 8 + 4) * ${DV}];
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  let near = null;
  let bd = 1e9;
  for (let i = 0; i < all.length; i++) {
    if (all[i][3] !== 2 || all[i][1] === 0) continue;
    const [u, v] = mid(i);
    const d = Math.hypot(wrap(u - me.u) * ${R_MAJOR}, (v - me.v) * ${R_TUBE});
    if (d < bd) {
      bd = d;
      near = { tile: i, u, v };
    }
  }
  const ring = ${R_MAJOR} + ${R_TUBE} * Math.sin(near.v);
  const dir = Math.atan2((me.v - near.v) * ${R_TUBE}, wrap(me.u - near.u) * ring);
  h.teleport(near.u + (Math.cos(dir) * ${back}) / ring, near.v + (Math.sin(dir) * ${back}) / ${R_TUBE});
  h.advance(0.2, 10);
  h.lookAt(near.u, near.v, 0.12);
  h.advance(0.3, 10);`;

/**
 * In the page: standing in zone 2, 5 m past its tile nearest the player, looking on across it, 11 degrees down
 * (before it is certified: IN_ZONE needs pieces the tweezers may take).
 */
export const ACROSS_ZONE2 = `${BEFORE_ZONE2(-5)}
  h.look(dir + Math.PI, -0.2);
  h.advance(0.2, 10);`;
