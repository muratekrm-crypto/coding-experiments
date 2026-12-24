/** Shows a film of tools/bots/film.ts in the page, and notes what goes wrong. */

/** Ticks after which the diary of sounds is read: it keeps only the last few hundred. */
const LISTEN = 100;
/** What the page does by itself in the same tick in which the film does it: it was first, and that is no mistake. */
export const BY_ITSELF = ['till.tearSlip'];

/**
 * For openGame({ prepare }): nothing is painted while window.isDrawing is false. Without a graphics card painting takes
 * nearly all of the time; everything else, such as sending geometries and textures there, goes on.
 */
export async function drawSeldom(page) {
  await page.addInitScript(() => {
    for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'clear', 'clearBufferfv', 'clearBufferfi', 'blitFramebuffer', 'invalidateFramebuffer', 'generateMipmap']) {
      const draw = WebGL2RenderingContext.prototype[name];
      WebGL2RenderingContext.prototype[name] = function (...given) {
        if (window.isDrawing !== false) draw.apply(this, given);
      };
    }
  });
}

/**
 * Gives every command at its tick, up to the tick `until`. `fps`: pictures per second on the way; for 0 one
 * after `draw` ticks, if the page was prepared with `drawSeldom`: otherwise every command has one.
 * Returns the commands that got another answer than in Node, and for each kind of command the events it caused and
 * whether a sound was ever asked for because of them. A sound that a browser without a click may not play yet counts.
 */
export function replay(page, commands, { until, fps = 0, draw = LISTEN }) {
  return page.evaluate(async ([list, last, rate, every, byItself]) => {
    const api = window.__sc;
    const answers = [];
    const actions = {};
    const played = new Set();
    let heard = api.state().tick;
    let drawn = heard;
    const listen = () => {
      heard = api.state().tick;
      for (const { why } of api.sounds()) played.add(why);
    };
    const goOn = async (tick) => {
      while (api.state().tick < tick) {
        const step = Math.min(every, tick - api.state().tick);
        window.isDrawing = api.state().tick + step - drawn >= every;
        if (window.isDrawing) drawn = api.state().tick + step;
        await api.advance(step / 10, { fps: rate });
        window.isDrawing = true;
        if (api.state().tick - heard >= every) listen();
      }
    };
    for (const [tick, command, reason = null] of list) {
      if (tick > last) break;
      await goOn(tick);
      const before = command.type === 'player.pose' ? 0 : api.events(tick).length;
      const result = api.do(command);
      const answer = result.ok ? null : result.reason;
      const wasFirst = answer === 'wrong_step' && byItself.includes(command.type);
      if (answer !== reason && !wasFirst) answers.push(`${JSON.stringify(command)} at tick ${tick}: ${answer ?? 'done'}, in Node: ${reason ?? 'done'}`);
      if (result.ok && command.type !== 'player.pose') {
        actions[command.type] ??= [];
        for (const { type } of api.events(tick).slice(before)) if (!actions[command.type].includes(type)) actions[command.type].push(type);
      }
    }
    await goOn(last);
    listen();
    return { answers, actions, played: [...played] };
  }, [commands, until, fps, Math.min(LISTEN, draw), BY_ITSELF]);
}

/** Ticks after which the world of the page is compared with that of Node: two minutes. */
export const STRETCH = 1200;
/** Once they differ, the tick is looked for in steps of so many. */
const SEARCH = 40;

/**
 * Plays a whole film, beginning with a new shop. Page and Node have to live through the same days: every two minutes and
 * at the end both worlds are compared, digit for digit, and the page goes on with its own. `apart` says where they
 * differ first, or is null. The film ends there, because all that follows would only be told of in another shop.
 * `unheard`: events for which nobody has thought of a sound.
 */
export async function playFilm(page, { game, commands, start, worldsAfter }, { end, draw }) {
  const all = { answers: [], actions: {}, played: new Set(), unheard: new Set(), apart: null };
  const marks = [start];
  while (marks.at(-1) < end) marks.push(Math.min(end, marks.at(-1) + STRETCH));
  const worlds = worldsAfter(marks);
  await page.evaluate((wanted) => {
    window.__sc.newGame(wanted);
    window.__sc.camera?.(null);
  }, game);
  for (const [i, until] of marks.entries()) {
    const { answers, actions, played } = await replay(page, between(commands, marks[i - 1] ?? -1, until), { until, draw });
    all.answers.push(...answers);
    for (const [type, events] of Object.entries(actions)) all.actions[type] = [...new Set([...(all.actions[type] ?? []), ...events])];
    for (const why of played) all.played.add(why);
    for (const event of await page.evaluate(() => window.__sc.unheard())) all.unheard.add(event);
    const difference = await differenceTo(page, worlds[i]);
    if (!difference) continue;
    all.apart = i === 0 ? `${difference}, from the beginning` : await firstTickApart(page, { commands, worldsAfter }, { from: marks[i - 1], world: worlds[i - 1], until, difference });
    break;
  }
  return { ...all, played: [...all.played], unheard: [...all.unheard] };
}

/** What is done after the tick `from` up to and in the tick `until`. */
const between = (commands, from, until) => commands.filter(([tick]) => tick > from && tick <= until);

/** Where the world of the page differs from this one. */
const differenceTo = async (page, world) => firstDifference(JSON.parse(await page.evaluate(() => window.__sc.save())), JSON.parse(world));

/** Lives through the last two minutes again, from where both were still the same, in ever smaller steps. */
async function firstTickApart(page, { commands, worldsAfter }, { from, world, until, difference }) {
  let [same, known] = [{ tick: from, world }, { tick: until, difference }];
  for (const step of [SEARCH, 1]) {
    const ticks = Array.from({ length: Math.ceil((known.tick - same.tick) / step) }, (_, i) => Math.min(known.tick, same.tick + (i + 1) * step));
    const worlds = worldsAfter(ticks);
    await page.evaluate((json) => window.__sc.load(json), same.world);
    let isFound = false;
    for (const [i, tick] of ticks.entries()) {
      await replay(page, between(commands, same.tick, tick), { until: tick });
      const now = await differenceTo(page, worlds[i]);
      if (now) {
        [known, isFound] = [{ tick, difference: now }, true];
        break;
      }
      same = { tick, world: worlds[i] };
    }
    if (!isFound) return `${difference} (tick ${until}; it does not happen again if one begins at tick ${from} with the saved shop)`;
  }
  return `${known.difference} (tick ${known.tick})`;
}

/**
 * Actions of the hands that nobody hears: no event of theirs ever asked for a sound, and none has a reason to be quiet
 * in src/audio/map. Who presses a button and hears nothing thinks that nothing has happened.
 */
export function silentActions(actions, played, reasons) {
  const heard = new Set([...played, ...reasons]);
  return Object.entries(actions).flatMap(([type, events]) =>
    (events.length === 0 || events.some((event) => heard.has(event)) ? [] : [`${type} makes no sound (${events.join(', ')})`]));
}

/** Where two worlds differ first, in words, or null. The last digit of a number counts. */
export function firstDifference(a, b, path = '') {
  if (Object.is(a, b)) return null;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return `${path || 'state'} is ${JSON.stringify(a)?.slice(0, 60)}, not ${JSON.stringify(b)?.slice(0, 60)}`;
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const difference = firstDifference(a[key], b[key], path ? `${path}.${key}` : key);
    if (difference) return difference;
  }
  return null;
}
