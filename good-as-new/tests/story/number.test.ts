/** A number has been said, and a hand is about to come. Whatever doesn't belong to that can wait. */
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { Stage } from '../../tools/story/stage.ts';
import { OPENS } from './cars.ts';

const COUSIN = 'telling.cousin';
const TARP = 'sabri.evening.6';

/** Hayri Bey still has something on his mind, and you tear off a card with a number on it that he has to swallow. */
function number() {
  const stage = new Stage(3);
  stage.begin();
  for (const line of OPENS) stage.do(line);
  const { game, director } = stage;
  const { id } = game.state.jobs[0]!;
  const said = { type: 'line.said', who: 'hayri', line: COUSIN, facts: { part: 'valve' }, job: id } as const;
  director.story.mouth.turns.push({ who: 'hayri', said, scene: null, run: null, hush: 0 });
  const from = stage.log.length;
  game.dispatch({ type: 'job.claim', job: id, slot: 'belt', action: 'replace', price: 60 });
  assert.equal(game.state.jobs[0]!.stage, 'haggle', 'he doesn\'t just say yes');
  return {
    stage, director,
    lines: () => stage.log.slice(from).flatMap(({ beat }) => (beat.type === 'line' ? [beat.id] : [])),
    agrees: () => {
      for (let i = 0; i < 9 && game.state.jobs[0]!.stage === 'haggle'; i++) game.dispatch({ type: 'job.shake', job: id, move: 'clap', on: 'theirs' });
      assert.equal(game.state.jobs[0]!.stage, 'work');
    },
  };
}

it('they answer the number, and whatever else they had wanted to say comes when hands are shaken', () => {
  const { stage, director, lines, agrees } = number();
  stage.pass(20);
  assert.ok(lines().some((line) => line.startsWith('shake.')), 'they have said something to it');
  assert.ok(!lines().includes(COUSIN), `and nothing else: ${lines().join(', ')}`);
  assert.ok(!director.hasMore('hayri'), 'so their hand can come');
  assert.ok(director.facts.silent > 4, 'and it is quiet');
  agrees();
  stage.pass(24);
  assert.ok(lines().includes(COUSIN), 'and then they get round to it');
});

it('and nobody else begins with something of their own, only because you have looked that way', () => {
  const { stage, lines, agrees } = number();
  stage.you({ type: 'you.looks', at: 'tarp' });
  stage.pass(24);
  assert.ok(!lines().includes(TARP), 'that one is his, but not now');
  agrees();
  stage.you({ type: 'you.looks', at: 'tarp' });
  stage.pass(24);
  assert.ok(lines().includes(TARP), 'and afterwards he says so');
});
