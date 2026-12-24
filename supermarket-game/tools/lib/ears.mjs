/** One pair of ears for a whole day: what happened, what sounded, and whether the two belong together. Used by tools/ears.mjs. */

import { BY_ITSELF as OF_THE_PAGE, firstDifference, STRETCH } from './film.mjs';

/** Ticks after which the page is asked for what it has written down. */
const PART = 300;

/**
 * Runs in the page, tick by tick: gives each command at its tick and notes every event with the sounds that began in the
 * same tick, and for each of those who stood nearest to it. The diary of the page keeps only the last few hundred.
 * `isCompared`: returns the world, too, as it is once the commands of the first tick are given.
 */
function playInPage([commands, until, isCompared, byItself]) {
  const api = window.__sc;
  const seen = (window.earsSeen ??= new WeakSet());
  const was = (window.earsWas ??= new Map());
  const rows = [];
  const answers = [];
  let next = 0;
  let world = null;
  const near = (state, at) => {
    let best = { id: 0, far: Math.hypot(at.x - state.player.x, at.z - state.player.z), moved: 9 };
    for (const { id, x, z } of Object.values(state.bodies)) {
      const far = Math.hypot(at.x - x, at.z - z);
      if (far < best.far) best = { id, far, moved: was.get(id)?.moved ?? 0 };
    }
    return { ...best, far: Number(best.far.toFixed(2)) };
  };
  const go = async () => {
    while (api.state().tick < until) {
      const from = api.events(api.state().tick).length;
      const { tick } = api.state();
      for (; next < commands.length && commands[next][0] <= tick; next++) {
        const [, command, reason = null] = commands[next];
        const result = api.do(command);
        const answer = result.ok ? null : result.reason;
        if (answer !== reason && !(answer === 'wrong_step' && byItself.includes(command.type))) answers.push(`${JSON.stringify(command)} at tick ${tick}: ${answer ?? 'done'}, in Node: ${reason ?? 'done'}`);
      }
      if (isCompared) world ??= api.save();
      await api.advance(0.1, { fps: 30 });
      const state = api.state();
      for (const { id, x, z } of Object.values(state.bodies)) {
        const before = was.get(id);
        const moved = before ? Math.hypot(x - before.x, z - before.z) : 0;
        was.set(id, { x, z, moved: Math.max(moved, (before?.moved ?? 0) * 0.8) });
      }
      const place = ({ id, by, customer }) => {
        const who = state.bodies[id ?? customer ?? by];
        return who ? { who: who.id, far: Number(Math.hypot(who.x - state.player.x, who.z - state.player.z).toFixed(1)), out: who.z > 0.25 } : null;
      };
      const events = api.events(tick).slice(from).filter(({ type }) => type !== 'player.moved').map((event) => ({ ...event, ...place(event) }));
      const sounds = api.sounds().filter((entry) => !seen.has(entry) && seen.add(entry)).map((entry) => ({ ...entry, ...(entry.at && { source: near(state, entry.at) }) }));
      const { clock, player } = state;
      rows.push({ tick, hour: clock.time / 3600, day: clock.day, phase: clock.phase, inside: Object.values(state.bodies).filter(({ role, z }) => role === 'shopper' && z < 0.25).length, player: [player.x, player.z].map((v) => Number(v.toFixed(1))), events, sounds });
    }
    return { rows, answers, world, unheard: api.unheard() };
  };
  return go();
}

const withoutHead = (json) => {
  const world = JSON.parse(json);
  Object.assign(world.player, { heading: 0, pitch: 0 });
  return world;
};

/**
 * Plays a film of tools/bots/film.ts from its beginning to `until`, and returns a row for each tick. Every two minutes
 * the world of the page is compared with that of Node, as in playFilm. `apart` says where they differ, and there it ends.
 * Only the head of the player is its own here: while pictures go by, the page turns it to the work at the till.
 */
export async function listenTo(page, { commands, start, worldsAfter }, until) {
  const checks = Array.from({ length: Math.ceil((until - start) / STRETCH) }, (_, i) => start + i * STRETCH);
  const worlds = new Map(worldsAfter(checks).map((world, i) => [checks[i], world]));
  const rows = [];
  const answers = [];
  let unheard = [];
  for (let from = start; from < until; from += PART) {
    const to = Math.min(until, from + PART);
    const world = worlds.get(from);
    const part = await page.evaluate(playInPage, [commands.filter(([tick]) => tick >= from && tick < to), to, world !== undefined, OF_THE_PAGE]);
    rows.push(...part.rows);
    answers.push(...part.answers);
    unheard = part.unheard;
    const difference = world && firstDifference(withoutHead(part.world), withoutHead(world));
    if (difference) return { rows, answers, unheard, apart: `${difference} (tick ${from})` };
  }
  return { rows, answers, unheard, apart: null };
}

/** What is not heard by itself if something louder of the same moment is, and what that is. */
const MERGED = { 'slot.faced': /slot\.poured/ };

/** Why something was not heard although a rule had asked for it. 'blocked' and 'loading' are the browser's, not ours. */
const LOST = new Set(['too soon', 'too far', 'no room']);
export const isHeard = ({ not }) => !LOST.has(not);

/** What a reason to be silent promises: this is to be heard instead, within so many ticks before and after. */
export const INSTEAD = {
  'shopper.entered': [/^bell_/, 15],
  'till.joined': [/^belt_/, 400],
};

/** Causes that need nobody, or that we have caused from a page, or somebody who is gone by now. */
const BY_ITSELF = /^(now and then|loop|hour\.struck|voice|the day sheet|the player at the door|furniture\.bought)/;
/** A leaf begins to move while one still walks towards it, and falls shut behind one: so many ticks after somebody has touched it. */
const DOORS = /^door_/;
const SWINGS = 50;
/** What needs nobody we could see: over the roofs, or under closed lids. */
const ELSEWHERE = /^(school_bell|bus|key_turn|knock)$/;
/** At seven the sign turns with the clock, whoever stands there. */
const CLOCKWORK = /^sign_flip$/;

/**
 * What is wrong with this day, for one who only hears. `reasons`: events that may be silent. `alone`: how far from the
 * nearest person a sound may be, in metres.
 */
export function judgeDay(rows, { reasons, takesOf, alone = 1.8 }) {
  const silent = new Map();
  const nobody = new Map();
  const twice = [];
  const table = new Map();
  const broken = new Map();
  const played = rows.flatMap(({ tick, sounds }) => sounds.filter(isHeard).map((sound) => ({ ...sound, tick })));
  const add = (map, key, tick) => map.set(key, [...(map.get(key) ?? []), tick]);

  let touched = -Infinity;
  for (const [i, { tick, events, sounds }] of rows.entries()) {
    if (events.some(({ type }) => type.startsWith('door.'))) touched = tick;
    for (const event of events) {
      const { type, by, far = 0, out = false } = event;
      const row = table.get(type) ?? { count: 0, heard: 0, near: 0, nearHeard: 0, reason: reasons[type] ?? null };
      table.set(type, row);
      row.count++;
      const heard = sounds.some((sound) => sound.why === type && isHeard(sound));
      const isNear = far < 3.5 && !out;
      if (isNear) row.near++;
      if (heard) row.heard++;
      if (heard && isNear) row.nearHeard++;
      // What we do ourselves is always heard.
      if (by === 0 && !heard && !row.reason && !MERGED[type]?.test(sounds.map(({ why }) => why).join(' '))) add(silent, type, tick);
      const instead = INSTEAD[type];
      if (instead && isNear) {
        const [what, within] = instead;
        const about = rows.slice(Math.max(0, i - within), i + within);
        if (!about.some(({ sounds: list }) => list.some((sound) => what.test(sound.id) && isHeard(sound)))) add(broken, type, tick);
      }
    }
    for (const { id, why, source, not } of sounds) {
      if (LOST.has(not) || !source || BY_ITSELF.test(why) || ELSEWHERE.test(id) || CLOCKWORK.test(id)) continue;
      if (DOORS.test(id)) {
        if (tick - touched > SWINGS) add(nobody, `${id} (${why})`, tick);
      } else if (source.far > alone) add(nobody, `${id} (${why}), ${source.far} m from anybody`, tick);
      else if (why === 'tick' && id.startsWith('tread_') && source.id !== 0 && source.moved < 0.004) add(nobody, `${id} of somebody who stands`, tick);
    }
  }
  // In the order in which they are heard, not in which they were asked for.
  const last = new Map();
  const begins = ({ time, delay }) => Math.round((time + delay) * 1000);
  for (const { id, take, why, tick } of played.toSorted((a, b) => begins(a) - begins(b))) {
    if (why.startsWith('loop') || id.startsWith('voice.') || takesOf(id) < 2) continue;
    if (last.get(id) === take) twice.push(`${id} ${take} at tick ${tick}`);
    last.set(id, take);
  }
  return { silent, nobody, twice, table, broken };
}

/** The day as a text: a line for each tick in which something happened. */
export function writeDay(rows) {
  const clock = (hour) => `${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.floor((hour % 1) * 60)).padStart(2, '0')}`;
  return rows.filter(({ events, sounds }) => events.length + sounds.length > 0).map(({ tick, hour, day, phase, inside, player, events, sounds }) => {
    const happened = events.map(({ type, who, far, by, product, sign, outcome }) => `${type}${who !== undefined ? ` #${who} ${far} m` : by === 0 ? ' we' : ''}${product ? ` ${product}` : ''}${sign ? ` ${sign}` : ''}${outcome ? ` ${outcome}` : ''}`);
    const heard = sounds.map(({ id, take, db, why, not, delay }) => `${isHeard({ not }) ? '' : `(${not}) `}${id}:${take} ${db} dB${delay ? ` +${delay}` : ''}${events.some(({ type }) => type === why) || why === 'tick' ? '' : ` [${why}]`}`);
    return `${tick} ${phase} ${day} ${clock(hour)} ${inside} inside, we ${player.join(' ')}\n${happened.map((line) => `    ! ${line}\n`).join('')}${heard.map((line) => `    ~ ${line}\n`).join('')}`;
  }).join('');
}
