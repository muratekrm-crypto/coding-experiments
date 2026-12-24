// A straight drag of 500 px across a pocket of air, by mouse: as quick as a flick and as slow as three seconds, for a small, a usual and
// a large pocket, while they breathe in and while they breathe out. Each time it has to go on in that direction, or be out.
import { expect } from './lib.mjs';

export default async (page, h) => {
  await h.do('reach', 330, 2);
  const table = [];
  for (const [at, name] of [[0.06, 'breathing in'], [0.7, 'breathing out']]) for (const share of [0.015, 0.045, 0.1]) {
    const row = [];
    for (const ms of [150, 400, 1000, 3000]) {
      // At an empty stop, so that nothing screams meanwhile.
      const now = await h.state();
      if (now.game.phase !== 'board' || now.game.fill > 0.8 || now.game.scream !== null) {
        await h.key.press('Enter', 60);
        await h.until("(s) => s.game.phase === 'arrive'", { max: 9000, every: 50 });
      }
      await h.until(`(s) => s.game.phase === 'board' && s.game.since > 0.3 && Math.abs(s.game.breath - ${at}) < 0.02`, { max: 14000, every: 16 });
      await h.do('pocket', share, 0.24, 0.45);
      await h.step(16);
      let s = await h.state();
      const p = s.air.pockets[0];
      const dir = Math.sign(p.x - s.scene.door.x);
      await h.mouse.move(p.x + 250 * dir, p.y + 14);
      await h.mouse.down();
      await h.mouse.move(p.x - 250 * dir, p.y - 6, { ms });
      if (ms === 150 && share === 0.045 && at < 0.5) await h.shot('t39/play/swipe.jpg');
      await h.mouse.up();
      await h.step(700);
      s = await h.state();
      const q = s.air.pockets.find((o) => o.id === p.id);
      const far = q ? Math.round((p.x - q.x) * dir) : null;
      expect(far === null || far > (at < 0.5 && ms <= 1000 ? 400 : 200), `${name}, ${share} of the room, ${ms} ms: it has gone ${far} px`);
      row.push(`${ms} ms: ${far === null ? 'out' : `${far} px`}`);
    }
    table.push(`${name}, ${share * 100}% of the room: ${row.join(', ')}`);
  }
  console.log(table.join('\n'));
};
