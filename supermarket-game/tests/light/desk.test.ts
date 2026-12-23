/** Orders for light: one after the other, and what is no longer wanted is not worked out. */
import { describe, expect, it } from 'vitest';
import { createDesk, type Answer, type Job } from '../../src/render/light/desk';
import { ball, closedRooms, skyAt } from './lab';

const plan = closedRooms([0, 3]);
const job = (name: string, care: Job['care'] = 'quick', stamp = '1'): Job => ({ name, stamp, care, light: name === 'lamps' ? { lamps: [ball(1, 2, -1)] } : { sky: skyAt(Number(name)) } });

/** Waits until so many answers are there, and a moment longer. */
async function answersTo(count: number, tell: (answers: Answer[]) => void): Promise<string[]> {
  const answers: Answer[] = [];
  tell(answers);
  while (answers.length < count) await new Promise((resolve) => setTimeout(resolve, 2));
  await new Promise((resolve) => setTimeout(resolve, 20));
  return answers.map(({ name, care, stamp }) => `${name} ${care} ${stamp}`);
}

describe('the desk', () => {
  it('answers in the order of importance', async () => {
    const done = await answersTo(3, (answers) => createDesk((answer) => answers.push(answer)).take({ plan, jobs: [job('9'), job('lamps'), job('9', 'fine')] }));
    expect(done).toEqual(['9 quick 1', 'lamps quick 1', '9 fine 1']);
  });

  it('forgets the rest of an order when the next one comes, and does nothing twice', async () => {
    const done = await answersTo(2, (answers) => {
      const desk = createDesk((answer) => answers.push(answer));
      desk.take({ plan, jobs: [job('9'), job('10'), job('11')] });
      // The first hour was already being worked out when this was written.
      desk.take({ jobs: [job('9'), job('12')] });
    });
    expect(done).toEqual(['9 quick 1', '12 quick 1']);
  });
});
