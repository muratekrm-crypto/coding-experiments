// Somebody who reads nothing, has never seen the game and has no ear for music: looks around, pokes at things, presses for any length of
// time, does what the chalk says a good while after it has been written. When do they understand what?
import { dice, expect, sameBus } from './lib.mjs';

export default async (page, h) => {
  const seen = {};
  const mark = (what, s) => (seen[what] ??= Math.round(s.game.time * 10) / 10);
  const d = dice(Number(process.env.SEED ?? 4));
  let last = await h.state();
  const look = async () => {
    const s = await h.state();
    const shoves = s.game.perfect + s.game.good + s.game.dull;
    if (shoves > 0 || s.game.trips + s.game.bursts > 0) mark('first pop', s);
    if (s.game.perfect > 0) mark('first perfect', s);
    if (s.game.perfect > 4) mark('fifth perfect', s);
    if (s.lessons.line) mark(`chalk: ${s.lessons.line}`, s);
    if (s.lessons.guide >= 0) mark('the hand shows how to buy', s);
    if (s.game.scream !== null) mark('first scream', s);
    if (s.game.bursts > 0) mark('first burst', s);
    if (s.game.trips > 0) mark('first fares', s);
    if (Object.keys(s.game.parts).length > 0) mark('first part', s);
    if (s.game.best >= 12) mark('twelve aboard', s);
    if (s.game.best >= 21) mark('21 aboard', s);
    last = s;
    return s;
  };
  const wait = async (ms) => {
    for (let t = 0; t < ms; t += 100) await h.step(Math.min(100, ms - t));
    return look();
  };
  await h.shot('t17/play/newcomer-0.jpg');
  // The eye wanders; then the biggest thing in the picture is poked, and then whoever stands next to the hand.
  await wait(1100);
  await h.mouse.move(1050, 520, { ms: 500 });
  await h.mouse.hold(1050, 520, 90);
  await wait(500);
  await h.shot('t17/play/newcomer-1.jpg');
  const until = Number(process.env.SECONDS ?? 200);
  let shots = 0;
  let cordSince = null;
  let wallSince = null;
  let line = null;
  while (last.game.time < until) {
    let s = await look();
    sameBus(s, `at ${s.game.time.toFixed(1)} s`);
    if (s.game.time > 15 * (shots + 1) && shots < 5) await h.shot(`t17/play/newcomer-${++shots * 15}s.jpg`);
    const now = s.game.time;
    // Something new is written there: the hand stops, mostly.
    if (s.lessons.line && s.lessons.line !== line) {
      line = s.lessons.line;
      console.log(`${now.toFixed(1)} s  chalk: ${line}  (strain ${s.game.strain.toFixed(2)})`);
      if (d.next() < 0.7) await wait(d.range(500, 1000));
      continue;
    }
    line = s.lessons.line;
    // They do what the chalk, or the small hand at the stall, says after they have had the time to read it.
    cordSince = s.lessons.line === 'cord' ? (cordSince ?? now) : null;
    wallSince = s.lessons.guide >= 0 ? (wallSince ?? now) : null;
    if (cordSince !== null && now - cordSince > 1.4) {
      await h.mouse.move(s.hud.cord.x, s.hud.cord.y, { ms: 350 });
      await h.mouse.hold(s.hud.cord.x, s.hud.cord.y, 120);
      await wait(400);
      continue;
    }
    if (wallSince !== null && now - wallSince > 1.8) {
      const tag = s.hud.tags[s.lessons.guide];
      await h.mouse.move(tag.x, tag.y, { ms: 400 });
      await h.mouse.hold(tag.x, tag.y, 90);
      await wait(900);
      continue;
    }
    if (s.game.phase !== 'board') {
      await wait(200);
      continue;
    }
    // Once the cord has been pulled they know it: when it looks full, they go.
    if (s.game.trips > 0 && s.game.strain > d.range(0.72, 1.1) && s.game.shoves > 0) {
      await h.mouse.move(s.hud.cord.x, s.hud.cord.y, { ms: 260 });
      await h.mouse.hold(s.hud.cord.x, s.hud.cord.y, 90);
      await wait(300);
      continue;
    }
    // Pokes at the door, at somebody in the queue, or a little beside.
    const who = s.scene.queue[0] && d.next() < 0.3 ? s.scene.queue[0] : s.scene.door;
    await h.mouse.move(who.x + d.range(-30, 30), who.y + d.range(-30, 30), { ms: d.range(60, 160) });
    const held = s.lessons.line === 'exhale' ? null : d.pick([70, 110, 160, 260, 420, 700]);
    if (held === null) {
      // "Let go when they breathe out": not on the beat, but somewhere near it.
      await h.mouse.down();
      await h.until('(s) => s.game.phase !== "board" || (s.game.breath > 0.66 && s.game.breath < 0.9)', { max: 4000, every: 16 });
      await h.step(d.range(0, 260));
      await h.mouse.up();
    } else {
      await h.mouse.down();
      await wait(held);
      await h.mouse.up();
    }
    await wait(d.range(180, 620));
  }
  console.log(JSON.stringify(seen, null, 1));
  const s = await h.state();
  console.log(`after ${until} s: ${s.game.trips} trips, ${s.game.bursts} bursts, best ${s.game.best}, ${s.game.perfect}/${s.game.good}/${s.game.dull} perfect/good/dull, ${s.lessons.written} lines of chalk, parts ${Object.keys(s.game.parts)}`);
  expect(seen['first pop'] < 15, 'the first pop within 15 s');
  expect((seen['first fares'] ?? 1e9) < 120 || (seen['first burst'] ?? 1e9) < 120, 'the end of a trip within two minutes');
  expect(s.lessons.written <= 8, 'few lines of chalk');
  // Whoever is shown how to buy has bought something soon after.
  const [shown, part] = [seen['the hand shows how to buy'], seen['first part']];
  expect(shown === undefined || part !== undefined, 'a part after the hand has shown how to buy it');
};
