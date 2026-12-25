/**
 * The same Monday, lived by somebody one wouldn't bring a car to. Hayri Bey hears such a price that he walks off,
 * Fikret pays for a battery that never leaves its box, and what comes of it stands in the gate a week later.
 *   node tools/play.mjs tools/plays/shop/visit-crooked.mjs [--dist dist]
 *   CHAPTERS=… FROM=morning UNTIL=sold      as in visit.mjs
 */
import { chapters, hands, job, who } from './visit-hands.mjs';
import { life, options as plain } from './visit.mjs';

export const options = plain;

export default async (play) => {
  const { state, step, key, shot, expect } = play;
  const { until, talksTo, lies, reads, picks, toTheNose, lifts, leansIn, shuts, face, agrees, claims, comes, givesBack, pullsOff, putsOn, follow } = hands(play);
  const { morning, evening, night, monday } = life(play);

  await chapters(play, {
    morning,
    /** Three times the usual, and not a step back from it. */
    leaves: async () => {
      await toTheNose();
      await face(Math.PI);
      await lifts();
      await claims('run:belt', 'belt', 'It needs a new one', { dearer: 24, picture: 'c1-dear' });
      await until('he has your hand', (now) => job(now, 'hayri').stage === 'haggle', 5);
      for (let i = 0; i < 9 && job(await state(), 'hayri').stage === 'haggle'; i++) {
        await until('he says a number', (now) => lies('hand')(now) || job(now, 'hayri').stage !== 'haggle', 24);
        if (job(await state(), 'hayri').stage !== 'haggle') break;
        await key('Digit1');
        await step(0.6);
      }
      const { stage, outcome } = job(await state(), 'hayri');
      expect(stage === 'done' && outcome === 'left', `and then he has had enough: ${stage}, ${outcome}`);
      await step(1);
      await shot('c2-leaves');
      expect((await state()).visit.lies === null, 'no paper stays behind');
      await until('he has driven off', ({ cars }) => cars.every(({ id }) => id !== 'cream'), 90);
    },
    /** What is broken is done, and what isn't is on the bill. */
    sold: async () => {
      await follow([[0.1, -3.1], [1.75, -3.1], [1.7, -1.25], [1.7, 1.2], [1.75, 2.8]]);
      await face(Math.PI);
      await comes('fikret', 'taxi');
      await toTheNose();
      await face(Math.PI);
      await lifts();
      await claims('lead_2', 'lead_2', 'It needs a new one');
      await agrees('fikret');
      await leansIn();
      await until('it is brought', ({ hands: { lies: all } }) => all.includes('new:lead_2'), 3);
      await pullsOff('lead_2');
      await putsOn('lead_2');
      // It sits on the other side of the engine, a step further round.
      await key('KeyA');
      await until('one leans in from there', ({ dock, hands: { here } }) => dock === 'bay_right' && here, 5);
      await step(0.6);
      await claims('battery', 'battery', 'It needs a new one', { picture: 'c3-second-line' });
      await step(0.6);
      const both = await agrees('fikret', 'c4-hand-again');
      await key('KeyC');
      await until('both lines hang on the nail', ({ visit }) => visit.lies !== null, 3);
      await step(0.6);
      await shot('c5-two-lines');
      await key('KeyC');
      await shuts();
      expect(await givesBack('fikret', 'taxi', 'Good as new', ['c6-says', 'c7-pays']) >= both, 'he pays for both');
    },
    evening, night, monday,
    /** Somebody stands there, and it is your turn to say something. */
    comeback: async () => {
      const stands = ({ stage }) => stage !== 'gone' && stage !== 'expected';
      const { callers } = await until('somebody comes', (now) => now.callers.some(stands), 90);
      const { who: name, car } = callers.find(stands);
      console.log(`${name} comes, of ${callers.map((one) => one.who).join(', ')}`);
      await follow([[1.75, 2.8]]);
      await face(Math.PI);
      await comes(name, car);
      await shot('c8-back');
      await talksTo(name);
      await until('there is something to say', ({ visit }) => visit.lies !== null, 3);
      await step(0.6);
      await shot('c9-amends');
      if (await reads('I’m sorry')) await picks('I’m sorry');
      await step(4);
      await shot('c10-after');
      expect(who(await state(), name) !== undefined, 'and he has heard it');
    },
  });
};
