/** Who says what about which event, and how we say hello. */
import { describe, expect, it } from 'vitest';
import type { Module } from '../../src/app';
import { createRng } from '../../src/shared/rng';
import type { SimEvent } from '../../src/sim/types';
import { startPreset } from '../../src/test/presets';
import { createGreeting, type Greeting } from '../../src/ui/remarks/greet';
import { createIdle } from '../../src/ui/remarks/idle';
import { occasionsOf, type Utterance } from '../../src/ui/remarks/occasions';
import { createWords } from '../../src/ui/remarks/words';
import { startLab } from '../game/lab';
import { must } from '../sim/shop-helpers';

const rng = () => createRng(1, 'occasions');

describe('what the rules tell', () => {
  const sim = startPreset('slice', { bot: false });
  const { id } = must(sim, { type: 'body.place', body: { x: 2, z: -3, heading: 0, look: 'pensioner-0.4', person: 'fenwick' } });
  const { state } = sim;
  const about = (event: object): Utterance[] => occasionsOf(event as SimEvent, state, rng());

  it('a remark is said by who has it, with everything one knows about it', () => {
    const [said] = about({ type: 'shopper.remarked', id, key: 'dear', product: 'bramble_end_plum_jam', group: 'jam', reason: null });
    expect(said).toMatchObject({ id, use: 2, say: { key: 'dear', person: 'fenwick', kind: 'pensioner', product: 'bramble_end_plum_jam', at: 'inside' } });
    expect(said?.say?.price).toBeGreaterThan(0);
  });
  it('what one says of goods comes when the hand is on them', () => {
    const body = state.bodies[id];
    if (!body) throw new Error('Nobody there');
    body.gesture = { kind: 'reach', start: state.tick - 2, duration: 10, target: null };
    expect(about({ type: 'shopper.remarked', id, key: 'cheap', product: 'bramble_end_plum_jam' })[0]?.after).toBeCloseTo(0.8);
    expect(about({ type: 'shopper.remarked', id, key: 'waiting' })[0]?.after).toBeUndefined();
    body.gesture = null;
    expect(about({ type: 'shopper.remarked', id, key: 'cheap', product: 'bramble_end_plum_jam' })[0]?.after).toBeUndefined();
  });
  it('whoever waits for us or has caught us at a mistake is read first', () => {
    expect(about({ type: 'shopper.remarked', id, key: 'waiting' })[0]?.use).toBe(3);
    expect(about({ type: 'till.mistaken', till: 1, by: 0, customer: id, mistake: 'short' })[0]).toMatchObject({ use: 3, say: { key: 'short' } });
    expect(about({ type: 'walk.excused', id, to: 0 })[0]).toMatchObject({ use: 3, say: { key: 'excuse' } });
    expect(about({ type: 'shopper.remarked', id, key: 'cheap', product: 'bramble_end_plum_jam' })[0]?.use).toBe(1);
  });
  it('nobody complains about change that was too much by mistake and kept', () => {
    expect(about({ type: 'till.mistaken', till: 1, by: 0, customer: id, mistake: 'over_kept' })).toEqual([]);
  });
  it('waiting at the till is heard: first a hm, then a sigh, then a tut', () => {
    expect([1, 2, 3].map((sign) => about({ type: 'till.waited', till: 1, customer: id, sign })[0]?.sound)).toEqual(['hm', 'sigh', 'tut']);
  });
  it('whoever steps up to our till says so now and then, and we hum; and so does the next one, after the goodbye', () => {
    const till = Object.values(state.tills)[0]!;
    const often = (event: object) => {
      const dice = rng();
      return Array.from({ length: 200 }, () => occasionsOf(event as SimEvent, state, dice)).filter(({ length }) => length > 0);
    };
    till.operator = 0;
    const all = often({ type: 'till.joined', till: till.id, customer: id, place: 0, units: 3 });
    expect(all.length).toBeGreaterThan(70);
    expect(all.length).toBeLessThan(130);
    expect(all[0]).toMatchObject([{ id, say: { key: 'steps_up', person: 'fenwick' } }, { id: 0, sound: 'mhm' }]);
    // In the line one waits for one's turn.
    expect(often({ type: 'till.joined', till: till.id, customer: id, place: 1, units: 3 })).toEqual([]);
    till.visits.push({ customer: id, stage: 'goods' } as never);
    const [first] = often({ type: 'till.done', till: till.id, customer: 99, outcome: 'gone' });
    expect(first).toMatchObject([{ id, say: { key: 'steps_up' } }, { id: 0 }]);
    till.visits = [];
    // Staff do not hum for us.
    till.operator = null;
    expect(often({ type: 'till.joined', till: till.id, customer: id, place: 0, units: 3 }).every(({ length }) => length === 1)).toBe(true);
  });
  it('we answer whoever asks us, without words', () => {
    expect(about({ type: 'shopper.helped', id, by: 0, knows: true })).toEqual([{ id: 0, sound: 'mhm', use: 0 }]);
    expect(about({ type: 'shopper.helped', id, by: id, knows: false })[0]).toMatchObject({ id, say: { key: 'unsure' } });
  });
  it('somebody who has gone in the meantime is no mistake', () => {
    const [said] = about({ type: 'shopper.remarked', id: 9999, key: 'not_found', group: 'tea', reason: null });
    expect(createWords().choose(said?.say as NonNullable<Utterance['say']>, 1, 1)?.text).toBeTruthy();
  });
});

describe('sounds nobody listens to', () => {
  const body = (id: number, x: number, rest = {}) => ({ id, x, z: -3, mood: 0, gesture: null, ...rest }) as never;
  const listen = (bodies: never[], song: boolean) => {
    const [idle, dice] = [createIdle(), rng()];
    return Array.from({ length: 3600 }, () => idle.frame(1, dice, bodies, { x: 0, z: -3 }, song)).filter((each) => each !== null);
  };

  it('are seldom, come from who is near, and a crowd makes few more', () => {
    const [one, crowd] = [listen([body(1, 2)], true), listen(Array.from({ length: 20 }, (_, i) => body(i + 1, i)), true)];
    expect(one.length).toBeGreaterThan(50);
    expect(one.length).toBeLessThan(140);
    expect(crowd.length).toBeLessThan(one.length * 2.6);
    expect(crowd.every(({ id }) => id <= 9)).toBe(true);
  });
  it('nobody whistles without a song, and nobody sighs who is glad', () => {
    expect(listen([body(1, 2)], false).some(({ sound }) => sound === 'whistle')).toBe(false);
    expect(listen([body(1, 2)], true).some(({ sound }) => sound === 'whistle')).toBe(true);
    const share = (mood: number) => listen([body(1, 2, { mood })], true).filter(({ sound }) => sound === 'sigh').length;
    expect(share(-0.6)).toBeGreaterThan(share(0.6) * 2);
  });
  it('an empty shop is silent', () => expect(listen([], true)).toEqual([]));
});

describe('saying hello', () => {
  async function meet() {
    const heard: string[] = [];
    const answers: number[] = [];
    let greeting: Greeting | null = null;
    const module: Module = {
      id: 'greeting',
      init(ctx) {
        ctx.voices = { let: (id, sound) => (heard.push(`${id} ${sound}`), 0.4), say: () => 1, isSpeaking: () => false, mouthOf: () => null, rest() {} };
        greeting = createGreeting(ctx, (id) => void answers.push(id));
      },
      frame: (ctx, dt) => greeting?.frame(ctx, dt),
      reset: (ctx) => greeting?.reset(ctx),
    };
    const lab = await startLab('slice', [module]);
    const { id } = must(lab.app.ctx.sim, { type: 'body.place', body: { x: 2.6, z: -2.6, heading: 0, look: 'commuter-0.3' } });
    lab.place(2.6, -1.2, { x: 2.6, y: 1.3, z: -2.6 });
    lab.run(0.2);
    return { lab, id, heard, answers };
  }

  it('is offered on E, heard in the same picture, seen, and answered', async () => {
    const { lab, id, heard, answers } = await meet();
    expect(lab.offers.map(({ verb }) => verb)).toContain('Greet');
    const before = lab.player.eye.y;
    lab.down('KeyE');
    lab.frame();
    expect(heard).toEqual(['0 mhm']);
    expect(answers).toEqual([id]);
    expect(lab.state.bodies[id]?.gesture).toMatchObject({ kind: 'nod' });
    let lowest = before;
    lab.run(0.4, () => (lowest = Math.min(lowest, lab.player.eye.y)));
    lab.up('KeyE');
    expect(before - lowest).toBeGreaterThan(0.008);
  });
  it('once for each visit; after a new game again', async () => {
    const { lab, heard } = await meet();
    lab.tap('KeyE');
    lab.tap('KeyE');
    expect(heard).toHaveLength(1);
    expect(lab.offers.map(({ verb }) => verb)).not.toContain('Greet');
  });
  it('not to whoever we are serving: they have been looked in the eye', async () => {
    const { lab, id } = await meet();
    const till = Object.values(lab.state.tills)[0]!;
    Object.assign(till, { operator: 0, visits: [{ customer: id, stage: 'goods' }] });
    lab.frame();
    expect(lab.offers.map(({ verb }) => verb)).not.toContain('Greet');
    Object.assign(till, { operator: null, visits: [] });
  });
  it('takes nothing out of anybody\'s hands', async () => {
    const { lab, id } = await meet();
    const reaches = { kind: 'reach', start: lab.state.tick, duration: 30, target: null } as const;
    must(lab.app.ctx.sim, { type: 'body.place', body: { id, gesture: reaches } });
    lab.tap('KeyE');
    expect(lab.state.bodies[id]?.gesture).toMatchObject({ kind: 'reach' });
  });
  it('is for whom one looks at', async () => {
    const { lab, heard } = await meet();
    lab.place(2.6, -1.2, { x: 2.6, y: 1.3, z: 9 });
    lab.run(0.4);
    lab.tap('KeyE');
    expect(heard).toEqual([]);
  });
});
