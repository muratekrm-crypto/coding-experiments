/**
 * The slice from its first pull at the chain to its last line, honestly, with a mouse and a keyboard and nothing else.
 * Hayri Bey is asked what it does, the belt is pointed at and a price put on it, his hand is shaken, the belt made
 * tight, two slaps on the roof, both listen, one sentence, and he drives home. Then Fikret and a new lead, the evening,
 * a week, and the Monday after it.
 *   node tools/play.mjs tools/plays/shop/visit.mjs [--lock grant] [--dist dist]
 *   FROM=hayri UNTIL=fikret node tools/play.mjs …      one chapter, from where the one before has ended
 */
import { begin } from './walker.mjs';
import { chapters, hands, job } from './visit-hands.mjs';

export const options = { page: 'index.html', query: 'scene=shop&quality=low', size: '960x540', timeout: 600 };

export default async (play) => {
  const { state, step, key, shot, expect } = play;
  const { until, talksTo, lies, reads, opens, closes, picks, toTheChain, lifts, leansIn, shuts, tightens, toTheNose, follow, face, agrees, claims, comes, givesBack, pullsOff, putsOn } = hands(play);

  await chapters(play, {
    /** The shutter goes up, and he pushes it in. */
    morning: async () => {
      await begin(play);
      await opens();
      await follow([[1.7, 3.2]]);
      await face(Math.PI);
      await comes('hayri', 'cream');
    },
    /** What he says, what it is, and what it costs. */
    word: async () => {
      await talksTo('hayri');
      await until('there is something to ask', lies('asks'), 2);
      await step(0.4);
      await shot('1-asks');
      await key('Digit2');
      await until('it is asked', lies(null), 2);
      await step(1.5);
      await shot('2-answers');
      await toTheNose();
      await face(Math.PI);
      await lifts();
      await claims('run:belt', 'belt', 'It needs setting right', { picture: '3-card' });
      await agrees('hayri', '4-hand');
      await step(1);
      await shot('5-agreed');
    },
    hayri: async () => {
      await leansIn();
      await tightens();
      await key('KeyQ');
      await shuts();
      const paid = await givesBack('hayri', 'cream', 'Good as new', ['6-says', '7-pays']);
      expect(paid > 0 && job(await state(), 'hayri').say === 'new', `he believes it: ${paid}`);
    },
    fikret: async () => {
      await follow([[1.75, 2.8]]);
      await face(Math.PI);
      await comes('fikret', 'taxi');
      await talksTo('fikret');
      await until('there is something to ask', lies('asks'), 2);
      await key('Digit3');
      await step(1.5);
      await toTheNose();
      await face(Math.PI);
      await lifts();
      await claims('lead_2', 'lead_2', 'It needs a new one', { picture: '8-lead' });
      await agrees('fikret', '9-hand');
      await leansIn();
      await until('it is brought', ({ hands: { lies: all } }) => all.includes('new:lead_2'), 3);
      await pullsOff('lead_2');
      await shot('10-both');
      await putsOn('lead_2');
      await shuts();
      expect(await givesBack('fikret', 'taxi', 'Good as new', ['11-says', '12-pays']) > 0, 'he pays');
    },
    /** Nobody else is expected, and the chain is where it was in the morning. */
    evening: async () => {
      await follow([[1.7, 1.2], [1.7, 2.8]]);
      await until('nobody else comes', ({ callers }) => callers.every(({ stage }) => stage === 'gone' || stage === 'in'), 30);
      await shot('13-evening');
      await closes();
      expect((await state()).stage === 'gap', 'and now it is night');
    },
    /** One leaf by hand. The others go by themselves while one looks at them. */
    night: async () => {
      await until('the calendar is there', lies('leaves'), 12);
      // The one that lay there while the shutter came down may be falling just now.
      for (let i = 0; i < 20 && !await reads('Tear off the day'); i++) await step(0.1);
      await step(0.6);
      await shot('14-leaf');
      const { clock: { day } } = await state();
      await picks('Tear off the day');
      await until('it is the day after', ({ clock }) => clock.day === day + 1, 3);
      await until('a week has gone by', ({ stage }) => stage !== 'gap', 120);
      await shot('15-dark');
    },
    /** And up again. */
    monday: async () => {
      await toTheChain();
      await opens();
      const now = await until('it is the second morning', ({ stage, day }) => stage === 'open' && day === 2, 6);
      await step(3);
      await shot('16-monday');
      expect(now.clock.day === 8, `a Monday later: ${JSON.stringify(now.clock)}`);
    },
  });
};
