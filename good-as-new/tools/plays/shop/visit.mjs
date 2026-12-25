/**
 * The slice from its first pull at the chain to its last line, honestly, with a mouse and a keyboard and nothing else.
 * Hayri Bey is asked what it does, the belt is pointed at and a price put on it, his hand is shaken, the belt made
 * tight, two slaps on the roof, both listen, one sentence, and he drives home. Then Fikret and a new lead, the evening,
 * a week, and the Monday after it.
 *   node tools/play.mjs tools/plays/shop/visit.mjs [--lock grant] [--dist dist]
 *   FROM=hayri UNTIL=fikret node tools/play.mjs …      one chapter, from where the one before has ended
 */
import { begin } from './walker.mjs';
import { car, chapters, hands, job } from './visit-hands.mjs';

export const options = { page: 'index.html', query: 'scene=shop&quality=low', size: '960x540', timeout: 600 };

/** All of its chapters, for whoever wants to live some of them otherwise. */
export const life = (play) => {
  const { state, step, key, shot, expect } = play;
  const { until, talksTo, lies, reads, opens, closes, uses, picks, toTheChain, lifts, leansIn, shuts, tightens, toTheNose, follow, face, agrees, claims, comes, givesBack, pullsOff, putsOn } = hands(play);

  /** Whoever is the next to come. They tell what it does, and are asked twice. */
  const next = async () => {
    // In the order in which they stand in the gate, and not in that of the calendar.
    const stands = ({ stage }) => stage !== 'gone' && stage !== 'expected';
    const { callers } = await until('somebody comes', (now) => now.callers.some(stands), 90);
    const { who: name, car: id } = callers.find(stands);
    console.log(`${name} comes`);
    await follow([[1.75, 2.8]]);
    await face(Math.PI);
    await comes(name, id);
    for (const one of ['Digit1', 'Digit2']) {
      await talksTo(name);
      await until('there is something to ask', lies('asks'), 2);
      await key(one);
      await until('it is asked', lies(null), 2);
      await step(3);
    }
    return name;
  };

  return {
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
      const { clock: { day: today } } = await until('the calendar is there', lies('leaves'), 12);
      // Each of them lies there for seven seconds, and who knows since when this one does. The next is there in full.
      const { clock: { day } } = await until('the first has fallen', ({ clock }) => clock.day > today, 12);
      for (let i = 0; i < 20 && !await reads('Tear off the day'); i++) await step(0.1);
      await step(0.6);
      await shot('14-leaf');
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
      expect(now.weather.look === 'rain', `and it rains: ${JSON.stringify(now.weather)}`);
    },
    /** Whoever comes first, whatever they have: a look at it, no idea, and the truth. */
    first: async () => {
      const name = await next();
      await toTheNose();
      await face(Math.PI);
      await lifts();
      await claims(null, null, 'I don’t know yet', { picture: '17-no-idea' });
      await step(3);
      await shuts();
      expect(await givesBack(name, car(await state()).id, 'I couldn’t find it', ['18-says', '19-goes']) === 0, 'and that costs nothing');
    },
    /** And the last of all: nothing is wrong with it, whether that is so or not. */
    last: async () => {
      const name = await next();
      const { id } = car(await state());
      await toTheNose();
      await face(Math.PI);
      await claims(null, null, 'There’s nothing wrong with it', { picture: '20-nothing' });
      await step(3);
      await shot('21-believes');
      // Whoever hears that it is quiet takes it as it is. Whoever doesn't wants it back all the same, and without a bill.
      let now = await state();
      for (let i = 0; i < 24 && job(now, name).stage !== 'done'; i++) {
        await step(0.5);
        now = await state();
      }
      console.log(`${name}: ${job(now, name).stage}, ${job(now, name).price}`);
      if (job(now, name).stage !== 'done') await givesBack(name, id, 'No charge');
      else await until('they are gone', ({ cars }) => cars.every((one) => one.id !== id), 120);
      await shot('22-gone');
    },
    /** The shutter comes down for the last time. One line, and the name of the shop. */
    end: async () => {
      await follow([[1.7, 1.2], [1.7, 2.8]]);
      await until('she has gone', ({ people }) => people.every((one) => one.who !== 'bride'), 60);
      // A hand on the chain, and one hears them. Whoever has said that they come past does so first.
      const plays = (scene) => ({ story }) => story.scenes.some((one) => one.startsWith(`${scene}:`));
      await toTheChain();
      await uses('chain');
      await until('they come', plays('they all come past'), 30);
      await step(12);
      await shot('23-past');
      await until('they have gone past', (now) => !plays('they all come past')(now), 120);
      // And one more, for the key. Whoever has a chain before their eyes is turned to him.
      await toTheChain();
      await uses('chain');
      await until('he sets out with it', ({ people }) => people.some(({ who: one, act }) => one === 'sabri' && / key$/.test(act ?? '')), 30);
      await step(2);
      await shot('24-sets-out');
      await until('it is in his hand', ({ people }) => people.some(({ who: one, act, stage }) => one === 'sabri' && / key$/.test(act ?? '') && stage === 'does'), 30);
      await step(2);
      await shot('25-key');
      await closes();
      await until('that was it', ({ stage }) => stage === 'over', 5);
      await shot('26-over');
      await until('everything has been said', ({ visit }) => visit.over, 90);
      await step(4);
      await shot('27-last-line');
      await until('the name of the shop', ({ covered }) => covered, 20);
      await step(1);
      await shot('28-title');
    },
  };
};

export default (play) => chapters(play, life(play));
