/**
 * Somebody whose bus always comes at the wrong moment: the page is closed over every paper of a visit, and opened
 * again. What was said is said, and what was only held is held again. In the end it doesn't even cost anything.
 *   CHAPTERS=… FROM=morning node tools/play.mjs tools/plays/shop/visit-saved.mjs
 */
import { chapters, hands, job } from './visit-hands.mjs';
import { life, options as plain } from './visit.mjs';

export const options = plain;

export default async (play) => {
  const { state, step, key, shot, expect } = play;
  const { until, talksTo, lies, picks, again, goes, toTheNose, lifts, leansIn, tightens, shuts, slaps, face } = hands(play);
  const { morning } = life(play);
  /** Closes the page over it, and finds it where it was. */
  const over = async (is, same = () => true) => {
    const before = await until(`there is ${is}`, lies(is), 24);
    await again();
    const now = await until(`${is} is held again`, lies(is), 3);
    expect(same(before, now), `and it is the same: ${JSON.stringify(before.visit)} ${JSON.stringify(now.visit)}`);
    expect(before.money === now.money && before.clock.minute === now.clock.minute, 'and nothing has happened meanwhile');
    console.log(`${is}: held again`);
  };

  await chapters(play, {
    morning,
    saved: async () => {
      await talksTo('hayri');
      await over('asks');
      await key('Digit2');
      await until('it is asked', lies(null), 2);
      await toTheNose();
      await face(Math.PI);
      await lifts();
      await key('KeyC');
      await until('the card is in the hand', lies('card'), 2);
      for (let i = 0; i < 4 && (await state()).visit.lies.slot !== 'belt'; i++) {
        await goes('run:belt');
        await step(0.4);
        await play.click();
        await step(0.2);
      }
      await picks('It needs setting right');
      await over('card', (before, now) => now.visit.lies.slot === 'belt' && before.visit.lies.slot === 'belt');
      await shot('s1-card');
      await picks('Tear it off');
      await over('hand');
      await shot('s2-hand');
      for (let i = 0; i < 9 && job(await state(), 'hayri').stage === 'haggle'; i++) {
        await until('he says a number', (now) => lies('hand')(now) || job(now, 'hayri').stage !== 'haggle', 24);
        if (job(await state(), 'hayri').stage === 'haggle') await key('Digit2');
        await step(0.5);
      }
      const { price } = job(await state(), 'hayri');
      await again();
      expect(job(await state(), 'hayri').price === price, `what was agreed stands: ${price}`);
      if ((await state()).dock === null) await leansIn();
      await tightens();
      await key('KeyQ');
      await shuts();
      await slaps();
      await step(1.5);
      expect((await state()).visit.giving, 'both listen');
      await again();
      await over('says');
      await shot('s3-says');
      // In a week he needs it himself. That was a question, and there is another sentence after it.
      await picks('Can you leave it till tomorrow');
      await step(3);
      expect(job(await state(), 'hayri').stage === 'work', 'it still stands there');
      if (!lies('says')(await state())) {
        await slaps();
        await until('both listen once more', lies('says'), 12);
      }
      const { money } = await state();
      await picks('No charge');
      await until('he takes it', (now) => job(now, 'hayri').stage === 'done', 9);
      expect((await state()).money === money, 'and nobody has paid for anything');
      await again();
      await until('and he drives home all the same', ({ cars }) => cars.every(({ id }) => id !== 'cream'), 120);
    },
  });
};
