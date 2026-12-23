// Every stop with a mood, played by mouse the way it wants to be played: the bus drives there, somebody looks at the picture, and does
// the one thing that is different. IDS="rain photo", SIZE=30 (most aboard before), STRIPS=1 for the arrival and the end of each.
import { expect, mash, pull, ready, sameBus, shove } from './lib.mjs';

const ALL = ['traffic', 'rain', 'photo', 'pigeons', 'rival', 'school', 'uncle', 'officer', 'wedding', 'wrong-bus'];
const over = (s) => s.game.phase !== 'board' || s.game.scream !== null;
const far = "s.game.phase !== 'board' || s.game.scream !== null";

/** Let go when `phase` comes, after at least `hold` ms: `look(state)` may say no at that moment, and another breath goes by. */
async function press(h, at, phases, hold, look = () => true) {
  await ready(h);
  await h.mouse.move(at.x, at.y, { ms: 60 });
  await h.mouse.down();
  await h.step(hold);
  for (let n = 0; n < 8; n++) {
    await h.until(`(s) => ${far} || ${JSON.stringify(phases)}.some((p) => Math.abs(s.game.breath - p) < 0.012)`, { max: 6000, every: 8 });
    const s = await h.state();
    if (over(s) || look(s)) break;
    await h.step(60);
  }
  await h.mouse.up();
  await h.step(10);
  return h.state();
}

/** What a player does there who has seen what it is about. Ends when it is time to leave. */
const PLAY = {
  async traffic(h) {
    for (let i = 0; i < 4; i++) await shove(h, { late: i % 2 ? 0.2 : 0.02, hold: 200 });
  },
  async rain(h, go) {
    while (go(await shove(h, { hold: 330 }), 0.85));
  },
  async photo(h, go) {
    for (let s = await h.state(); s.game.people < s.mood.glance.exactly && go(s, 9);) {
      const missing = s.mood.glance.exactly - s.game.people;
      // Into full lungs only one gets in, however many hands there are.
      s = missing === 1 && s.game.parts['second-hand'] ? await press(h, s.scene.door, [0.35], 250) : await shove(h);
    }
  },
  async pigeons(h, go) {
    for (let s = await h.state(); go(s, 0.85); s = await shove(h, { hold: 260 })) {
      if (!s.mood.glance.shoo) continue;
      const { x, y } = s.mood.heap;
      await h.mouse.move(x - 40, y - 200, { ms: 120 });
      await h.mouse.move(x, y - 20, { ms: 120 });
      expect(!(await h.state()).mood.glance.shoo, 'a hand over the coins chases them away');
    }
  },
  async rival(h, go) {
    // Away while ahead: before it is full, and before the cord takes too long.
    for (let s = await h.state(); go(s, 0.88) && !(s.mood.glance.pot > 0 && s.mood.glance.left < 2.6);) {
      s = await shove(h, { hold: 160 });
      if (go(s, 0.92)) s = await shove(h, { late: 0.22, hold: 160 });
    }
  },
  async school(h, go) {
    for (let s = await h.state(); go(s, 0.85);) s = await press(h, s.scene.door, [0.7], 1500);
  },
  async uncle(h, go) {
    for (let s = await h.state(); go(s, 0.96) && s.mood.glance.done < 3;) s = await shove(h);
  },
  async officer(h, go) {
    for (let s = await h.state(); go(s, 0.88);) s = await press(h, s.scene.door, [0.7, 0.9], 200, (x) => !x.mood.glance.watched);
  },
  async wedding(h, go) {
    let s = await h.state();
    for (let i = 0; go(s, 0.72) && i < 12; i++) s = await shove(h);
    const her = s.scene.queue.find((p) => p.kind === 'bride');
    expect(her, 'the bride is still waiting');
    s = await press(h, her, [0.7], 300);
    expect(s.mood.glance.guest === undefined && s.mood.glance.pot > 0, 'she is in, with all her gold');
  },
  async 'wrong-bus'(h, go) {
    let s = await h.state();
    while (go(s, 0.95) && s.mood.glance.asks === undefined) s = await shove(h);
    expect(s.mood.glance.asks !== undefined, 'somebody wants to get off');
    await h.until('(s) => s.mood.glance === null || s.mood.glance.pot > 0', { max: 9000 });
  },
};

export default async (page, h) => {
  const ids = (process.env.IDS ?? ALL.join(' ')).split(' ');
  const size = Number(process.env.SIZE ?? 30);
  const tag = process.env.TAG ?? '';
  const strips = !!process.env.STRIPS;
  await h.do('reach', size, Number(process.env.SEED ?? 3));
  await h.step(400);
  const lines = [];
  for (const id of ids) {
    // From the stop before, by the cord.
    let s = await ready(h, 15000);
    // Somebody has to be in before the bus may leave, and the bus in one piece: it may have been about to burst.
    while (s.game.shoves === 0) {
      await mash(h);
      s = await ready(h, 15000);
    }
    await h.do('mood', id);
    const { place } = s.game;
    await pull(h);
    await h.mouse.move(760, 700, { ms: 200 });
    await h.until("(s) => s.game.phase === 'arrive'", { max: 9000 });
    if (strips) await h.strip(`t22/${id}${tag}-comes.jpg`, { frames: 6, every: 420, cols: 3, width: 960 });
    else {
      await h.until("(s) => s.game.phase === 'board'", { max: 9000 });
      await h.step(1200);
      await h.shot(`t22/${id}${tag}.jpg`);
    }
    await h.until("(s) => s.game.phase === 'board'", { max: 9000 });
    s = await h.state();
    expect(s.game.place === place + 1 && s.mood.id === id, `${id} is what comes: ${s.mood.id}`);
    let n = 0;
    const went = (x, most) => {
      sameBus(x, `${id}, shove ${n}`);
      return !over(x) && x.game.fill < most && ++n < 40;
    };
    await PLAY[id](h, went);
    s = await h.state();
    expect(s.game.phase === 'board', `${id}: still at the door (${s.game.phase})`);
    const { pot, stake } = s.mood.glance;
    const { people, fill, money } = s.game;
    if (strips) await h.shot(`t22/${id}${tag}-pot.jpg`);
    await h.mouse.move(s.hud.cord.x, s.hud.cord.y, { ms: 60 });
    await h.mouse.down();
    if (strips) {
      const strip = await h.startStrip({ frames: 6, cols: 3, width: 960 });
      for (const t of [90, 210, 300, 420, 700, 600]) {
        await strip.add();
        await h.step(t);
        await h.mouse.up();
      }
      await strip.save(`t22/${id}${tag}-goes.jpg`);
    } else {
      await h.step(60);
      await h.mouse.up();
    }
    await h.until("(s) => s.game.phase === 'ride' || s.game.phase === 'board'", { max: 9000 });
    s = await h.state();
    expect(pot > 0, `${id} has been won`);
    lines.push(`${id.padEnd(10)} ${String(people).padStart(3)} aboard, ${fill.toFixed(2)} full: ${pot} in the pot, a full load of fares is ${stake}, the trip brought ${s.game.money - money}; "${s.scene.driver}"`);
    console.log(lines.at(-1));
    expect(s.game.money - money >= pot, `${id}: the pot is in the purse`);
  }
};
