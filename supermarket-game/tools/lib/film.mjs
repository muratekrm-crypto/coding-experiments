/** Shows a film of tools/bots/film.ts in the page, and notes what goes wrong. */

/** Ticks after which the diary of sounds is read: it keeps only the last few hundred. */
const LISTEN = 100;
/** What the page does by itself as soon as it can: a player who does it a moment later comes too late, and that is no mistake. */
const BY_ITSELF = ['till.tearSlip'];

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
 * Returns the commands that were refused, and for each kind of command the events it caused and whether a sound was
 * ever asked for because of them. A sound that a browser without a click may not play yet counts.
 */
export function replay(page, commands, { until, fps = 0, draw = LISTEN }) {
  return page.evaluate(async ([list, last, rate, every, byItself]) => {
    const api = window.__sc;
    const refused = [];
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
    for (const [tick, command] of list) {
      if (tick > last) break;
      await goOn(tick);
      const before = command.type === 'player.pose' ? 0 : api.events(tick).length;
      const result = api.do(command);
      if (!result.ok) {
        if (result.reason !== 'wrong_step' || !byItself.includes(command.type)) refused.push(`${JSON.stringify(command)} at tick ${tick}: ${result.reason}`);
      } else if (command.type !== 'player.pose') {
        actions[command.type] ??= [];
        for (const { type } of api.events(tick).slice(before)) if (!actions[command.type].includes(type)) actions[command.type].push(type);
      }
    }
    await goOn(last);
    listen();
    return { refused, actions, played: [...played] };
  }, [commands, until, fps, Math.min(LISTEN, draw), BY_ITSELF]);
}

/** Ticks after which a long film is compared with the world in Node and put right: two minutes. */
export const STRETCH = 1200;
/** Node and the browser do not agree on the last digit of a sine. */
export const DIGITS = 1e-6;

/**
 * Plays a whole film, beginning with its shop. In a full shop the last digit of a sine sends people another way after
 * some seven minutes, and hands then reach for what is not there. So every two minutes the world of the page is compared
 * with that of Node, and replaced by it. `apart`: what was different by more than that digit, one line for each time;
 * `parts`: how often it was compared. `unheard`: events for which nobody has thought of a sound.
 */
export async function playFilm(page, { commands, start, stills }, { end, draw }) {
  const all = { refused: [], actions: {}, played: new Set(), unheard: new Set(), apart: [] };
  const starts = Array.from({ length: Math.ceil((end - start) / STRETCH) }, (_, i) => start + i * STRETCH);
  const worlds = stills(starts);
  for (const [i, from] of starts.entries()) {
    const difference = firstDifference(JSON.parse(await page.evaluate(() => window.__sc.save())), JSON.parse(worlds[i]), DIGITS);
    if (difference) all.apart.push(`${difference} (tick ${from})`);
    await page.evaluate((json) => {
      window.__sc.load(json);
      window.__sc.camera?.(null);
    }, worlds[i]);
    const until = Math.min(end, from + STRETCH);
    const isLast = until === end;
    const { refused, actions, played } = await replay(page, commands.filter(([tick]) => tick >= from && (isLast || tick < until)), { until, draw });
    all.refused.push(...refused);
    for (const [type, events] of Object.entries(actions)) all.actions[type] = [...new Set([...(all.actions[type] ?? []), ...events])];
    for (const why of played) all.played.add(why);
    for (const event of await page.evaluate(() => window.__sc.unheard())) all.unheard.add(event);
  }
  return { ...all, played: [...all.played], unheard: [...all.unheard], parts: starts.length };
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

/**
 * Where two worlds differ first, in words, or null. `within`: how far apart two numbers may be. Node and the browser do
 * not agree on the last digit of a sine, and a walk across the shop is made of thousands of them.
 */
export function firstDifference(a, b, within = 0, path = '') {
  if (Object.is(a, b) || (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= within)) return null;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return `${path || 'state'} is ${JSON.stringify(a)?.slice(0, 60)}, not ${JSON.stringify(b)?.slice(0, 60)}`;
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const difference = firstDifference(a[key], b[key], within, path ? `${path}.${key}` : key);
    if (difference) return difference;
  }
  return null;
}
