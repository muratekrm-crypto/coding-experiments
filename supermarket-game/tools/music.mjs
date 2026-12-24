/**
 * What the music does in the game.
 *
 *     node tools/music.mjs day        a day in the browser, from the title page to the night, eight times as fast:
 *                                     prints every start, fade and end. --off switches the radio off for two hours,
 *                                     --broken takes one song away.
 *     node tools/music.mjs till       the notes of the scanner over every chord of every song, against the tune:
 *                                     art/music/sheets/<song>.till.txt, and a picture of 14 goods over Low Tide Bossa
 *     node tools/music.mjs noon       one minute at the counter at noon, as it is heard: loudness of every bus,
 *                                     .shots/noon/*.wav and noon.png
 *     node tools/music.mjs morning    one minute of Dot's piano as it is heard on the street, at the door, at the counter,
 *                                     at the foot of the stairs and in the yard, against fridge, sea, lamps and a tin put
 *                                     down: loudness, and octave by octave; .shots/morning/*.wav and morning.png.
 *                                     --piece the-crate-on-saturday, --from 30
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openGame } from './lib/browser.mjs';
import { ROOT } from './lib/paths.mjs';
import { importGame } from './lib/sim.mjs';
import { findSoundPython } from './lib/sounds.mjs';

const [command, ...options] = process.argv.slice(2);

const read = (path) => JSON.parse(readFileSync(join(ROOT, path), 'utf8'));
const clockText = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** Draws or measures with art/music/look.py. */
function look(what, input, folder) {
  const python = findSoundPython();
  if (!python) {
    console.error('The picture needs FFmpeg and Python with NumPy, SciPy and Pillow: see art/README.md.');
    return false;
  }
  const { status } = spawnSync(python, [join(ROOT, 'art/music/look.py'), what, folder], { input: JSON.stringify(input), stdio: ['pipe', 'inherit', 'inherit'] });
  return status === 0;
}

/* ------------------------------------------------------------------ a day on the air */

async function day() {
  const SPEED = 8;
  const game = await openGame({ query: { test: 1, blind: 1 } });
  const { page } = game;
  try {
    // Songs run faster than they were played; everything else is told to.
    await page.addInitScript((speed) => {
      const Original = window.Audio;
      window.Audio = function fast(...args) {
        const element = new Original(...args);
        element.preservesPitch = false;
        element.defaultPlaybackRate = speed;
        element.playbackRate = speed;
        return element;
      };
    }, SPEED);
    if (options.includes('--broken')) await page.route('**/low-tide-bossa.mp3', (route) => route.fulfill({ status: 200, contentType: 'audio/mpeg', body: 'no music at all' }));
    await page.reload();
    await page.waitForFunction(() => window.__sc);
    await page.evaluate(() => window.__sc.ready);
    await page.mouse.click(300, 300);
    await page.waitForFunction(() => window.__sc.soundState() === 'running');

    /** Lets so many seconds pass, or as many as it takes until something is so. */
    const pass = (most, until = '') =>
      page.evaluate(
        async ([seconds, condition, speed]) => {
          const isOver = condition ? new Function(`return ${condition}`) : () => false;
          const began = performance.now();
          let done = 0;
          while (done < seconds && !isOver()) {
            const due = Math.floor((((performance.now() - began) / 1000) * speed - done) * 10) / 10;
            if (due >= 0.1) {
              await window.__sc.advance(Math.min(due, 2), { fps: 10 });
              done += Math.min(due, 2);
            }
            await new Promise((resolve) => setTimeout(resolve, 12));
          }
          return done;
        },
        [most, until, SPEED],
      );
    const give = (order) => page.evaluate((what) => window.__sc.do(what), order);

    await page.evaluate(() => window.__sc.musicPage('title'));
    await pass(170);
    await page.evaluate(() => window.__sc.musicPage(null));
    // Dot plays one piece, looks for the next, and is in the middle of it when the sign is turned.
    await pass(220);
    await give({ type: 'shop.open' });
    if (options.includes('--off')) {
      await pass(900, '__sc.state().clock.time > 10 * 3600');
      await give({ type: 'radio.switch', on: false });
      await pass(900, '__sc.state().clock.time > 12 * 3600');
      await give({ type: 'radio.switch', on: true });
    } else {
      await pass(900, '__sc.state().clock.time > 11 * 3600');
      const [line] = await page.evaluate(() => window.__sc.state().orders.offered ?? []);
      if (line) await give({ type: 'line.open', line });
      else await page.evaluate(() => window.__sc.sting('pairing'));
    }
    await pass(900, "__sc.state().clock.phase === 'evening'");
    await pass(330);
    await page.evaluate(() => window.__sc.hour(22.5));
    await pass(20);
    await give({ type: 'day.end' });
    await pass(5);

    const { log, errors, unheard } = await page.evaluate(() => ({ log: window.__sc.music().log, errors: window.__sc.errors(), unheard: window.__sc.unheard() }));
    console.log('  real    shop   part      what     song or sting     at     section');
    for (const { time, clock, part, what, id, at, section } of log) {
      console.log(`${clockText(time).padStart(6)}   ${clock}  ${part.padEnd(8)}  ${what.padEnd(7)}  ${id.padEnd(16)}  ${['start', 'part', 'sea', 'signal'].includes(what) ? '    ' : clockText(at)}   ${section}`);
    }
    // With a broken file exactly that must be in the log.
    const isExpected = (text) => options.includes('--broken') && text.includes('Low Tide Bossa does not play');
    const complaints = [...errors, ...unheard.map((name) => `nobody hears ${name}`), ...game.problems];
    for (const text of complaints) console.error(`${isExpected(text) ? ' ' : '✗'} ${text.split('\n')[0]}`);
    return complaints.every(isExpected) && errors.length === (options.includes('--broken') ? 1 : 0);
  } finally {
    await game.close();
  }
}

/* ------------------------------------------------------------------ the scanner against the tune */

async function till() {
  const { createMelody, rangeOf, createRng, allSongs } = await importGame('src/audio/notes.ts', 'src/audio/takes.ts', 'src/shared/rng.ts', 'src/data/songs.ts');
  const NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
  const nameOf = (note) => `${NAMES[note % 12]}${Math.floor(note / 12) - 1}`;
  const range = rangeOf('scan');
  let wrong = 0;
  for (const { id: song } of allSongs) {
    const { title, chords } = read(`public/audio/music/${song}.json`);
    const { beat, notes } = read(`art/music/sheets/${song}.tune.json`);
    const rows = chords.map(({ t, end, name, tones, scale }) => {
      const reach = Array.from({ length: Math.floor(range[1]) - Math.ceil(range[0]) + 1 }, (_, i) => Math.ceil(range[0]) + i).filter((note) => [...tones, ...scale].includes(note % 12));
      const held = notes.filter((note) => Math.min(end, note.end) - Math.max(t, note.t) > beat / 2);
      const rubs = reach.filter((note) => held.some(({ p }) => [1, 11].includes(Math.abs(note - p) % 12)));
      wrong += rubs.length;
      const rests = reach.map((note) => (tones.includes(note % 12) ? nameOf(note) : nameOf(note).toLowerCase()));
      return `${clockText(t).padStart(5)}.${Math.floor((t % 1) * 10)}  ${name.padEnd(9)} ${rests.join(' ').padEnd(56)} ${[...new Set(held.map(({ p }) => nameOf(p)))].join(' ').padEnd(24)} ${rubs.length > 0 ? `RUBS: ${rubs.map(nameOf).join(' ')}` : ''}`.trimEnd();
    });
    const head = [
      `${title.toUpperCase()}: the till over every chord`, '',
      'Notes the scanner may play (small letters: only in passing), and the notes of the tune that are held for longer than half a',
      'beat. None of the first lies a semitone beside one of the second. Written by `node tools/music.mjs till`.', '',
      `${'at'.padStart(7)}  ${'chord'.padEnd(9)} ${'scanner'.padEnd(56)} tune, held`,
    ];
    writeFileSync(join(ROOT, `art/music/sheets/${song}.till.txt`), `${[...head, ...rows].join('\n')}\n`);
    console.log(`${title}: ${chords.length} chords, ${rows.filter((row) => row.includes('RUBS')).length} of them rub`);
  }

  // Fourteen goods over the first tune of the bossa, as somebody rings them up who has done it before.
  const track = read('public/audio/music/low-tide-bossa.json');
  const { notes: tune } = read('art/music/sheets/low-tide-bossa.tune.json');
  const rng = createRng(4, 'basket');
  const melody = createMelody(rng);
  let time = 14.2;
  const scans = Array.from({ length: 14 }, (_, i) => {
    time += [0.62, 0.55, 0.7, 0.58, 1.05, 0.6, 0.52, 0.66, 0.9, 0.56, 0.6, 1.3, 0.64, 0.58][i];
    const chord = track.chords.findLast(({ t }) => t <= time);
    return { t: time, p: melody.next(chord, range, time, i === 13), chord: chord.name };
  });
  const isDrawn = look('till', { title: track.title, from: 7.97, to: 37.97, tune, chords: track.chords, scans, sections: track.sections }, join(ROOT, 'art/music/sheets'));
  return wrong === 0 && isDrawn;
}

/* ------------------------------------------------------------------ one minute at noon */

async function noon() {
  const { createMelody, rangeOf, createRng, run, radioSpot, toWorld, createSim, getPreset } = await importGame(
    'src/audio/notes.ts', 'src/audio/takes.ts', 'src/shared/rng.ts', 'src/audio/radio.ts', 'src/shared/grid.ts', 'src/sim/kernel.ts', 'src/test/presets.ts',
  );
  const sim = createSim({ seed: 1, ...getPreset('slice').game });
  const pieces = Object.values(sim.state.shop.furniture);
  const counter = pieces.find(({ kind }) => /counter/.test(kind));
  const fridge = pieces.find(({ kind }) => /fridge|chiller/.test(kind));
  const track = read('public/audio/music/low-tide-bossa.json');
  const FROM = 38;
  const chordAt = (time) => track.chords.findLast(({ t }) => t <= time + FROM) ?? track.chords[0];
  // Behind the counter, looking at the customers.
  const stand = toWorld({ x: 0, z: -0.85 }, counter);
  const front = toWorld({ x: 0, z: 1 }, counter);
  const ear = { ...stand, y: 1.62, heading: Math.atan2(front.x - stand.x, front.z - stand.z) };
  const spot = (x, z, y = 0.95) => ({ ...toWorld({ x, z }, counter), y });
  const rng = createRng(7, 'noon');

  const parts = { music: [], till: [], steps: [], room: [], street: [] };
  parts.music.push({ time: 0, song: { url: './audio/music/low-tide-bossa.mp3', from: FROM }, radio: radioSpot(sim.state) });
  const melody = createMelody(rng);
  const basket = (begin, count, pace) => {
    let time = begin;
    for (let i = 0; i < count; i++) {
      const note = melody.next(chordAt(time), rangeOf('scan'), time, i === count - 1);
      parts.till.push({ time, id: 'scan', options: { at: spot(-0.1, 0), note, gap: 0 } }, { time: time + 0.16, id: 'into_bag', options: { at: spot(0.4, -0.05), db: -5, gap: 0 } });
      time += pace * [1, 0.85, 1.2, 0.95, 1.5][i % 5];
    }
    parts.till.push({ time: time + 0.5, id: 'note', options: { at: spot(0.25, 0.32) } }, { time: time + 1.2, id: 'drawer_open', options: { at: spot(0, -0.3) } });
    for (const [i, note] of run(chordAt(time + 2.2), rangeOf('coin_tray'), 4).entries()) parts.till.push({ time: time + 2.2 + i * 0.085, id: 'coin_tray', options: { at: spot(0.25, 0.32), note, gap: 0 } });
    parts.till.push({ time: time + 3.4, id: 'drawer_close', options: { at: spot(0, -0.3) } });
  };
  basket(4, 14, 0.62);
  basket(27, 9, 0.75);
  basket(44, 12, 0.58);
  // Somebody comes in and walks to the shelves; somebody goes.
  const walk = (begin, from, to, count) => {
    for (let i = 0; i < count; i++) {
      const way = i / (count - 1);
      parts.steps.push({ time: begin + i * 0.52, id: 'step_wood', options: { at: { x: from[0] + (to[0] - from[0]) * way, y: 0.1, z: from[1] + (to[1] - from[1]) * way }, db: -1, gap: 0 } });
    }
  };
  for (const begin of [1.5, 20, 39]) walk(begin, [6.5, -0.4], [2, -4.5], 11);
  for (const begin of [17, 40.5]) walk(begin, [5.5, -3], [6.5, -0.4], 6);
  parts.steps.push({ time: 1, id: 'bell_glad', options: { at: { x: 6.5, y: 2.4, z: 0 }, bell: 89 } }, { time: 19.5, id: 'bell_glad', options: { at: { x: 6.5, y: 2.4, z: 0 }, bell: 89 } });
  parts.room.push({ time: 0, id: 'room_tone', loop: true, options: {} });
  if (fridge) parts.room.push({ time: 0, id: 'fridge', loop: true, options: { at: { x: fridge.x, y: 0.3, z: fridge.z } } });
  parts.street.push({ time: 0, id: 'street', loop: true, options: { at: { x: stand.x, y: 2, z: 1.5 }, db: 11 } }, { time: 0, id: 'sea', loop: true, options: { at: { x: stand.x + 5, y: 2, z: 3 }, db: 14 } });

  const game = await openGame({ query: { test: 1, preset: 'slice', blind: 1 } });
  const folder = join(ROOT, '.shots/noon');
  mkdirSync(folder, { recursive: true });
  try {
    const versions = { all: Object.values(parts).flat(), ...parts, 'all, paused': [...Object.values(parts).flat(), { time: 0, veil: { dialogue: false, glasses: false, paused: true } }] };
    for (const [name, script] of Object.entries(versions)) {
      const list = [{ time: 0, ear }, ...script].toSorted((a, b) => a.time - b.time);
      const { channels, diary } = await game.page.evaluate(([steps, seconds]) => window.__sc.renderSounds(steps, seconds), [list, 60]);
      for (const { id, not } of diary) if (not && not !== 'too soon') console.error(`${name}: ${id} was not heard (${not})`);
      for (const [side, text] of channels.entries()) writeFileSync(join(folder, `${name}.${side}.f32`), Buffer.from(text, 'base64'));
    }
  } finally {
    await game.close();
  }
  return look('noon', { names: ['all', ...Object.keys(parts), 'all, paused'] }, folder);
}

/* ------------------------------------------------------------------ one minute in the morning */

async function morning() {
  const { maps, createSim, getPreset, PIANO, mornings } = await importGame('src/audio/maps.ts', 'src/sim/kernel.ts', 'src/test/presets.ts', 'src/audio/upstairs.ts', 'src/data/songs.ts');
  const valueOf = (name, usual) => (options.includes(name) ? options[options.indexOf(name) + 1] : usual);
  const [piece, from, SECONDS] = [valueOf('--piece', 'before-opening'), Number(valueOf('--from', 0)), 60];
  const sim = createSim({ seed: 1, ...getPreset('slice').game });
  // LUFS the piano should have there; null: hardly to be heard.
  const places = {
    street: { x: 3.9, z: 2.2, heading: Math.PI, wanted: -30 }, door: { x: 6.5, z: -0.8, heading: Math.PI }, shop: { x: 4, z: -3, heading: Math.PI, wanted: -31 }, counter: { x: 7.3, z: -3.6, heading: -Math.PI / 2 },
    stairs: { x: 0.8, z: -8, heading: -Math.PI / 2, wanted: -28 }, yard: { x: 4, z: -12, heading: 0 },
  };
  const fridge = { key: 'fridge', sound: 'fridge', at: { x: 7.4, y: 0.3, z: -5.2 } };
  const game = await openGame({ query: { test: 1, preset: 'slice', blind: 1 } });
  const folder = join(ROOT, '.shots/morning');
  mkdirSync(folder, { recursive: true });
  try {
    for (const [place, { x, z, heading }] of Object.entries(places)) {
      Object.assign(sim.state.player, { x, z, heading });
      const loops = [...maps.flatMap((map) => map.loops?.({ sim, music: { sea: 0, aside: 1 } }) ?? []), fridge];
      const start = { time: 0, ear: { x, y: 1.62, z, heading } };
      const piano = { time: 0, song: { url: `./audio/music/${piece}.mp3`, from }, piano: PIANO };
      const tins = [6, 6.4, 7.1, 30, 30.5, 31].map((time) => ({ time, id: 'pour_tin', options: { at: { x: x + Math.sin(heading) * 0.8, y: 1.1, z: z + Math.cos(heading) * 0.8 }, gap: 0, db: -2 } }));
      const versions = { piano: [start, piano], room: [{ ...start, loops }], tins: [start, ...tins], all: [{ ...start, loops }, piano, ...tins] };
      for (const [name, script] of Object.entries(versions)) {
        const { channels } = await game.page.evaluate(([steps, seconds]) => window.__sc.renderSounds(steps, seconds), [script, SECONDS]);
        for (const [side, text] of channels.entries()) writeFileSync(join(folder, `${place}-${name}.${side}.f32`), Buffer.from(text, 'base64'));
      }
    }
  } finally {
    await game.close();
  }
  return look('morning', { title: read(`public/audio/music/${piece}.json`).title, from, first: from === 0 && piece === mornings[1][0], tune: read(`art/music/sheets/${piece}.tune.json`).notes, places: Object.entries(places).map(([name, { wanted = null }]) => ({ name, wanted })), names: ['piano', 'room', 'tins', 'all'] }, folder);
}

/* ------------------------------------------------------------------ */

const commands = { day, till, noon, morning };
if (!commands[command]) {
  console.error(`Say which: ${Object.keys(commands).join(', ')}`);
  process.exit(2);
}
process.exitCode = (await commands[command]()) ? 0 : 1;
